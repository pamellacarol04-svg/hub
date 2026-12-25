import { S, ACTIONS, BINDS, FORMS, hooks, esc, icon, today, fmtLong, rerender, toast, DEMO } from '../core.js';
import { items, addBtn, openEditor } from '../kinds.js';
import { trips, nextTrip } from '../hub.js';
import { photosOf, img } from '../photos.js';
import { GROUPS } from './lightbox.js';

const trip = () => trips().find(t => t.id === S.ui.trip) || nextTrip() || trips().at(-1);
const places = () => items('memoryPlace').filter(p => p.parent_id === trip()?.id);
const valid = (lat,lng) => Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat)<=85 && Math.abs(lng)<=180;
const author = a => a.data?.author || 'Eu';
const point = p => [p.data.lat,p.data.lng];
let map, observer;
function gallery() {
  const pins = places();
  const active = pins.find(p => p.id === S.ui.memoryPin);
  const albums = items('memoryAlbum').filter(a => pins.some(p => p.id === a.parent_id)).sort((a,b) => a.day.localeCompare(b.day));
  const people = [...new Set(albums.map(author))];
  const who = people.includes(S.ui.memoryPerson) ? S.ui.memoryPerson : '';
  const shown = albums.filter(a => (!active || a.parent_id === active.id) && (!who || who === author(a)));
  return {pins,active,people,who,shown};
}
GROUPS.memories = () => gallery().shown.flatMap(a => photosOf(a.id));
BINDS['mm-trip'] = (el,type) => {
  if (type !== 'change') return;
  S.ui.trip = el.value;
  rerender();
};
ACTIONS['mm-person'] = b => { S.ui.memoryPerson = b.dataset.person; rerender(); };
function selectPlace(id) { S.ui.memoryPin = id; rerender(); }
ACTIONS['mm-place'] = b => selectPlace(b.dataset.id);
function newPlace(lat,lng,title='') {
  if (!valid(lat,lng)) return toast('Escolha um ponto dentro do mapa.');
  const t = trip();
  openEditor('memoryPlace',{parent_id:t.id,title,day:t.day || today(),data:{lat:+lat.toFixed(6),lng:+lng.toFixed(6)}},
    {after:p => { S.ui.memoryPerson = ''; selectPlace(p.id); }});
}
ACTIONS['mm-pin'] = () => {
  const el = document.querySelector('.mm-map');
  if (!map) return toast('Aguarde o mapa carregar.');
  const on = el.classList.toggle('placing');
  document.querySelector('.mm-hint').textContent = on ? 'Clique no ponto desejado ou pressione Enter no mapa para marcar o centro.' : '';
  if (on) el.focus();
};
ACTIONS['mm-add'] = () => {
  const {pins,active} = gallery();
  const p = active || pins[0];
  if (!p) return toast('Marque um lugar no mapa primeiro.');
  openEditor('memoryAlbum',{parent_id:p.id,day:p.day,data:{author:S.ui.memoryPerson || ''}},
    {title:'Adicionar fotos',after:a => { S.ui.memoryPerson=''; selectPlace(a.parent_id); }});
};

FORMS['mm-search'] = async form => {
  const q = form.elements.place.value.trim();
  const results = form.nextElementSibling;
  if (!q) return;
  const coords = q.split(',').map(Number);
  if (coords.length === 2 && valid(...coords)) return newPlace(...coords);
  results.textContent = 'Buscando…';
  try {
    const res = await fetch('https://photon.komoot.io/api/?limit=5&q='+encodeURIComponent(q),{signal:AbortSignal.timeout(10000)});
    if (!res.ok) throw Error();
    const {features} = await res.json();
    results.replaceChildren();
    for (const feature of features) {
      const [lng,lat] = feature.geometry.coordinates;
      if (!valid(lat,lng)) continue;
      const {name,city,state,country} = feature.properties;
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = [...new Set([name,city,state,country].filter(Boolean))].join(', ') || q;
      b.onclick = () => {
        results.replaceChildren();
        map?.setView([lat,lng],15,{animate:false});
        newPlace(lat,lng,name || q);
      };
      results.append(b);
    }
    if (!results.children.length) results.textContent = 'Nenhum resultado. Tente incluir a cidade.';
  } catch { results.textContent = 'Busca indisponível. Marque no mapa ou digite latitude, longitude.'; }
};

hooks.after.push(async () => {
  observer?.disconnect();
  map?.remove();
  map = null;
  const el = document.querySelector('.mm-map');
  if (!el) return;
  const hint = document.querySelector('.mm-hint');
  try {
    await import('../../vendor/leaflet/leaflet.js');
    if (!el.isConnected) return;
    const L = window.L;
    map = L.map(el,{scrollWheelZoom:false,worldCopyJump:true});
    const layer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
      maxZoom:19, attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(map);
    let loaded = false;
    layer.on('tileload',()=>{ loaded=true; });
    layer.on('load',()=>{if (!loaded) hint.textContent='Mapa indisponível. Use a busca ou a lista de lugares.';});
    const {pins,active} = gallery();
    const mapped = pins.filter(p => valid(...point(p)));
    if (active && mapped.includes(active)) map.setView(point(active),15);
    else if (mapped.length) map.fitBounds(mapped.map(point),{padding:[44,44],maxZoom:14});
    else map.setView([-14,-51],3);
    mapped.forEach(p => {
      const marker = L.divIcon({className:'mm-marker'+(p===active?' selected':''),html:'<span><b>'+(pins.indexOf(p)+1)+'</b></span>',iconSize:[32,32],iconAnchor:[16,32]});
      const title = document.createElement('span');
      title.textContent = p.title;
      L.marker(point(p),{icon:marker,title:p.title}).addTo(map).bindTooltip(title,{direction:'top',offset:[0,-32]}).on('click',()=>selectPlace(p.id));
    });
    const mark = pos => {
      el.classList.remove('placing');
      hint.textContent='';
      newPlace(pos.lat,pos.wrap().lng);
    };
    map.on('click',e => { if (el.classList.contains('placing')) mark(e.latlng); });
    el.onkeydown = e => {
      if (e.key === 'Escape') { el.classList.remove('placing'); hint.textContent=''; }
      if (e.key === 'Enter' && e.target===el && el.classList.contains('placing')) mark(map.getCenter());
    };
    observer = new ResizeObserver(()=>map?.invalidateSize());
    observer.observe(el);
  } catch { hint.textContent='Não foi possível abrir o mapa. Use a busca ou a lista de lugares.'; }
});

export function memoryMap() {
  const t = trip();
  if (!t) return '<p>Crie uma viagem para começar seu mapa.</p>'+addBtn('trip','Planejar viagem');
  if (S.ui.memoryTrip !== t.id) Object.assign(S.ui,{memoryTrip:t.id,memoryPin:'',memoryPerson:''});
  const {pins,active,people,who,shown} = gallery();
  const total = shown.reduce((n,a)=>n+photosOf(a.id).length,0);
  return `<div class="mm">
    <div class="inline mm-bar">
      <select class="input" data-bind="mm-trip" aria-label="Viagem">${trips().map(x=>`<option value="${esc(x.id)}" ${x===t?'selected':''}>${esc(x.title)}</option>`).join('')}</select>
      <button class="btn solid" data-action="mm-add">${icon('camera')} Adicionar fotos</button>
      <button class="btn" data-action="mm-pin">${icon('mapPin')} Marcar lugar</button>
    </div>
    <div class="mm-layout">
      <section class="mm-panel mm-atlas">
        <header class="mm-heading">${icon('mapPin')}<h3>Lugares da viagem</h3><small>${pins.length} ${pins.length===1?'lugar':'lugares'}</small></header>
        <form data-form="mm-search"><input class="input" name="place" required placeholder="Buscar lugar ou coordenadas" aria-label="Buscar lugar"><button class="btn" aria-label="Buscar no mapa">${icon('search')}</button></form>
        <div class="mm-results" role="status"></div>
        <div class="mm-hint" role="status"></div>
        <div class="mm-pills">${[{id:'',title:'Todos os lugares'},...pins].map((p,i)=>`<button data-action="mm-place" data-id="${esc(p.id)}" aria-pressed="${(active?.id || '')===p.id}">${i?`<i>${i}</i>`:''}${esc(p.title)}</button>`).join('')}</div>
        <div class="mm-map" aria-label="Mapa da viagem"></div>
      </section>
      <section class="mm-reel">
        <div class="mm-panel mm-album"><header class="mm-heading">${icon("camera")}<h3>Álbum da viagem</h3><small>${total} ${total===1?'foto':'fotos'}</small></header>
        <div class="mm-pills">${['',...people].map(person=>`<button data-action="mm-person" data-person="${esc(person)}" aria-pressed="${person===who}">${person?`<i>${esc(person[0].toUpperCase())}</i>`+esc(person):'Todos'}</button>`).join('')}</div>
        ${active?`<button class="link-plain" data-action="edit" data-id="${esc(active.id)}">${icon('mapPin')} ${esc(active.title)} · ${fmtLong(active.day)} ${icon('edit')}</button><p>${esc(active.body||'')}</p>`:''}
        </div>
        ${shown.map((a,i)=>`${shown[i-1]?.day!==a.day?`<h4>${fmtLong(a.day)}</h4>`:''}
          <article class="mm-panel"><div class="mm-images">${photosOf(a.id).map(p=>`<button data-action="photo-view" data-group="memories" data-id="${esc(p.id)}">${img(p,{ratio:false,alt:a.body||author(a)})}</button>`).join('')}</div>
          <button class="link-plain" data-action="mm-place" data-id="${esc(a.parent_id)}">${icon('mapPin')} ${esc(pins.find(p=>p.id===a.parent_id).title)}</button>
          <button class="link-plain" data-action="edit" data-id="${esc(a.id)}">${esc(author(a))} ${icon('edit')}</button>
          ${a.body?`<p>${esc(a.body)}</p>`:''}</article>`).join('') || '<p class="mm-empty">Nenhuma foto por aqui ainda. Escolha um lugar e adicione suas fotos.</p>'}
        ${DEMO?'<small>Na prévia, as fotos são exemplos. Entre na sua conta para enviar as suas.</small>':''}
      </section>
    </div></div>`;
}
