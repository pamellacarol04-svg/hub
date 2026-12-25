import { S, ACTIONS, BINDS, hooks, esc, icon, today, fmtDay, fmtShort, rerender } from '../core.js';
import { items, addBtn, openEditor, STOP_KINDS, DEFS, localZone } from '../kinds.js';
import { trips, nextTrip } from '../hub.js';

export const current = () => trips().find(t => t.id === S.ui.trip) || nextTrip() || trips().at(-1);
const tripZone = t => t?.data?.zone || 'America/Sao_Paulo';
const symbols = { sight:'ticket',food:'forkKnife',stay:'bed',move:'train',do:'mapPin',flight:'airplane' };
const formats = new Map();
function wallClock(ms,zone) {
  if (!formats.has(zone)) formats.set(zone,new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}));
  const parts = Object.fromEntries(formats.get(zone).formatToParts(ms).map(p=>[p.type,p.value]));
  return {day:[parts.year,parts.month,parts.day].join('-'),time:parts.hour+':'+parts.minute};
}
// Resolve wall time at the event date, including daylight-saving transitions.
export function instant(day,time,zone) {
  if (!day || !time) return null;
  const target = Date.parse(day+'T'+time.slice(0,5)+':00Z');
  if (!Number.isFinite(target)) return null;
  let ms = target;
  for (let i=0;i<4;i++) {
    const local = wallClock(ms,zone);
    const diff = target - Date.parse(local.day+'T'+local.time+':00Z');
    if (!diff) return ms;
    ms += diff;
  }
  return null;
}
const landing = d => instant(d.arrivalDay,d.arrival,d.arrivalZone);
DEFS.flight.validate = row => {
  const d = row.data, start = instant(row.day,d.time,d.zone), end = landing(d);
  if (start === null || end === null) return 'Confira os horários e os fusos do voo.';
  if (end <= start) return 'A chegada precisa ser depois da partida. Confira as datas e os fusos.';
};
DEFS.stop.validate = row => {
  const t = trips().find(t=>t.id===row.parent_id);
  if (row.data.time && instant(row.day,row.data.time,row.data.zone || tripZone(t))===null) return 'Esse horário não existe no fuso escolhido. Ajuste a hora.';
};
BINDS['it-trip'] = (el,type) => { if (type==='change') { S.ui.trip=el.value; rerender(); } };
ACTIONS['it-clock'] = b => { S.ui.itLocal=b.dataset.clock==='local'; rerender(); };
ACTIONS['it-add'] = b => {
  const t = current(), flight = b.dataset.kind==='flight', day = b.dataset.day || t.day || today();
  openEditor(flight?'flight':'stop',{parent_id:t.id,day,cat:flight?null:'sight',
    data:flight?{passenger:'Eu',legs:1,zone:localZone(),arrivalDay:day,arrivalZone:tripZone(t)}:{zone:tripZone(t)}},
    {title:flight?'Adicionar voo':'Adicionar plano'});
};

export function schedule(t,zone) {
  return [...items('stop'),...items('flight')].filter(x=>x.parent_id===t.id).map(x=>{
    const d=x.data || {}, flight=x.kind==='flight';
    const start=instant(x.day,d.time,d.zone || tripZone(t));
    const end=flight?landing(d):null;
    return {x,d,start,end,flight,...(start===null?{day:x.day,time:''}:wallClock(start,zone)),
      arrival:end===null?null:wallClock(end,zone)};
  }).sort((a,b)=>a.day.localeCompare(b.day) || (a.start??Infinity)-(b.start??Infinity));
}
function duration(ms) {
  const n=Math.ceil(ms/60000), days=Math.floor(n/1440), hours=Math.floor(n%1440/60);
  return [days && days+' d',hours && hours+' h',n%60 && n%60+' min'].filter(Boolean).join(' ') || '0 min';
}
const route = r => r.flight ? r.x.title+' · '+r.d.from+' → '+r.d.to : r.x.title;
const edit = r => 'data-action="edit" data-id="'+esc(r.x.id)+'"';
const symbol = r => icon(r.flight?'airplane':symbols[r.x.cat] || 'mapPin');
function upcoming(rows) {
  const now=Date.now();
  return rows.filter(r=>r.start>now).slice(0,3).map(r=>`<button ${edit(r)}><i>${symbol(r)}</i><span><small>Começa em</small><b>${duration(r.start-now)}</b>${esc(route(r))}</span></button>`).join('');
}
let timer;
hooks.after.push(()=>{
  clearInterval(timer);
  const el=document.querySelector('.it-upcoming');
  if (!el) return;
  const t=current();
  timer=setInterval(()=>{
    if (!el.isConnected) return clearInterval(timer);
    el.innerHTML=upcoming(schedule(t,S.ui.itLocal?localZone():tripZone(t)));
  },30000);
});
function arrivals(rows) {
  const flights=rows.filter(r=>r.arrival).sort((a,b)=>a.end-b.end);
  return `<section class="it-arrivals" aria-label="Quem chega e quando"><header><i aria-hidden="true"></i>Quem chega e quando</header><div>
    ${flights.map(r=>`<button ${edit(r)}><strong><i>${esc(r.d.passenger?.[0] || '?')}</i>${esc(r.d.passenger)}</strong>
      <span><b>${r.arrival.time}</b><small>${fmtShort(r.arrival.day)}</small></span>
      <span>${icon('airplane')} ${esc(route(r))}${r.d.legs>1?' · '+Number(r.d.legs)+' trechos':''}</span></button>`).join('') ||
      `<button class="it-empty" data-action="it-add" data-kind="flight">${icon('plus')} Adicionar o primeiro voo</button>`}
  </div></section>`;
}
function entry(r,t) {
  const d=r.d;
  const detail=r.arrival ? `Chegada às ${r.arrival.time} · ${fmtShort(r.arrival.day)} · Duração de ${duration(r.end-r.start)} · ${esc(d.passenger)}` :
    esc(STOP_KINDS[r.x.cat] || 'Plano');
  const original = r.flight ? `${fmtShort(r.x.day)} ${esc(d.time)} (${esc(d.zone)}) → ${fmtShort(d.arrivalDay)} ${esc(d.arrival)} (${esc(d.arrivalZone)})` :
    d.time && (d.zone || tripZone(t)) !== (S.ui.itLocal?localZone():tripZone(t)) ? `${fmtShort(r.x.day)} ${esc(d.time)} (${esc(d.zone || tripZone(t))})` : '';
  return `<button ${edit(r)}><time>${r.time || 'A definir'}</time><i>${symbol(r)}</i>
    <span><strong>${esc(route(r))}</strong><small>${detail}</small>${original?`<small>Horário de origem · ${original}</small>`:''}
    ${r.x.body?`<small>${esc(r.x.body)}</small>`:''}</span></button>`;
}
export const tripPicker = t => `<select class="input" data-bind="it-trip" aria-label="Viagem">${trips().map(x=>`<option value="${esc(x.id)}" ${x.id===t.id?'selected':''}>${esc(x.title)}</option>`).join('')}</select>`;
export function itinerary() {
  const t=current();
  if (!t) return '<p>Crie uma viagem para montar seu roteiro.</p>'+addBtn('trip','Planejar viagem');
  const local=!!S.ui.itLocal, zone=local?localZone():tripZone(t);
  const rows=schedule(t,zone), days=[...new Set(rows.map(r=>r.day))];
  return `<div class="itinerary">
    <div class="it-toolbar">${tripPicker(t)}
      <div><button data-action="it-clock" data-clock="trip" aria-pressed="${!local}">Hora da viagem</button><button data-action="it-clock" data-clock="local" aria-pressed="${local}">Minha hora</button></div>
      <button class="btn" data-action="it-add" data-kind="flight">${icon('airplane')} Adicionar voo</button>
      <button class="btn solid" data-action="it-add" data-kind="stop">${icon('plus')} Adicionar plano</button></div>
    <div class="it-zone">${icon('clock')} Horários em ${esc(zone.replaceAll('_',' '))} <button class="link-plain" data-action="edit" data-id="${esc(t.id)}">${icon('edit')} Editar viagem e fuso</button></div>
    <div class="it-upcoming" aria-label="Próximos planos">${upcoming(rows)}</div>
    <div class="it-board">
    ${arrivals(rows)}
    <div class="it-days">
    ${days.map(day=>`<section class="it-date"><header>${fmtDay(day)} · ${day.slice(0,4)}<button class="link-plain" data-action="it-add" data-kind="stop" data-day="${esc(day)}" aria-label="Adicionar plano em ${fmtDay(day)}">${icon('plus')}</button></header>
      ${rows.filter(r=>r.day===day).map(r=>entry(r,t)).join('')}</section>`).join('') || `<section class="it-date" aria-label="Programação por dia">
      <div><button class="it-empty" data-action="it-add" data-kind="stop">${icon('plus')} Adicionar o primeiro plano</button></div></section>`}
    </div>
    </div>
  </div>`;
}
