// 10 · Travel & Adventure: a world map you colour in, trips with a day-by-day itinerary builder,
// packing lists and a budget estimator, a bucket list and a travel diary.
import { S, esc, icon, ACTIONS, BINDS, rerender, fail, toast, today, addDays, fmtShort, fmtLong, fmtDay, daysBetween, plural, round2 } from '../core.js';
import { items, byId, patch, dget, sortBy, addBtn, STOP_KINDS, BUCKET_STATUS } from '../kinds.js';
import { photosOf, img } from '../photos.js';
import { GROUPS } from './lightbox.js';
import { MAP_W, MAP_H, SPHERE, COUNTRIES } from '../worldmap.js';
import { D, saveData, card, hubHead, folderTabs, pickTab, emptyNote, photoDrop, label, meter, bigWin, pin, tape, twoCol, amt, storyFrame, postmark } from './common.js?v=knowledge-library-removed-v1';
import * as C from '../hub.js';

// =====================================================================
// 10 · Travel & Adventure
// =====================================================================
import { HUB_TABS } from '../hubs.js?v=itinerary-v1';
import { memoryMap } from './memory-map.js';
import { itinerary } from './itinerary.js';
import { tripVault } from './trip-vault.js';
const TTABS = HUB_TABS.travel;
/** Countries you've been to: ones you tapped, plus past trips and diary entries. */
export const visited = () => { const s = new Set(D().visited || []); for (const t of items('trip')) if (dget(t, 'country') && t.day <= today()) s.add(dget(t, 'country')); for (const x of items('tdiary')) if (dget(x, 'country')) s.add(dget(x, 'country')); return s; };
const wanted = () => new Set(D().wishCountries || []);
ACTIONS['country'] = async (b) => { const n = b.dataset.v; const v = new Set(D().visited || []); const w = new Set(D().wishCountries || []); if (v.has(n)) { v.delete(n); w.add(n); } else if (w.has(n)) w.delete(n); else v.add(n);
  await saveData({ visited: [...v], wishCountries: [...w] }); toast(v.has(n) ? `${n}: visitado.` : w.has(n) ? `${n}: na lista de desejos.` : `${n}: removido.`); rerender(); };
function tabMap() {
  const v = visited(); const w = wanted(); const pins = [...items('tdiary'), ...items('trip').filter(t => t.day > today())].map(x => ({ c: COUNTRIES.find(k => k[0] === dget(x, 'country')), x })).filter(p => p.c);
  return `<div class="tickets">${[['Países visitados', String(v.size), 'c1'], ['Do mundo', `${Math.round(v.size / 195 * 100)}%`, 'c4'], ['Na lista de desejos', String(w.size), 'c2'], ['Viagens este ano', String(C.rollup().trips), 'c3']].map(([a, b, t]) => `<div class="ticket ${t}"><span class="kick">${a}</span><b class="num">${b}</b></div>`).join('')}</div>
  <section class="map-card card">${tape('blue')}<svg class="world" viewBox="0 0 ${MAP_W} ${MAP_H}" role="group" aria-label="Mapa mundial. Toque em um país: visitado, desejo visitar ou limpar."><path class="sphere" d="${SPHERE}"/>
    ${COUNTRIES.map(([n, d]) => `<path class="ctry ${v.has(n) ? 'v' : w.has(n) ? 'w' : ''}" d="${d}" data-action="country" data-v="${esc(n)}" role="button" tabindex="0" aria-label="${esc(n)}${v.has(n) ? ', visitado' : w.has(n) ? ', desejo visitar' : ''}"><title>${esc(n)}</title></path>`).join('')}
    ${pins.map(({ c, x }) => `<g class="mpin ${x.kind}" transform="translate(${c[2]} ${c[3]})" aria-hidden="true"><circle r="5"/><circle r="10" class="halo"/></g>`).join('')}</svg>
    <div class="map-key"><span><i class="v"></i>Já visitei</span><span><i class="w"></i>Quero visitar</span><span><i class="p"></i>Diário e próximas viagens</span><small class="muted">Toque em um país para alternar o status.</small></div></section>
  ${v.size ? `<p class="visited-list">${[...v].sort().map(n => label(n, 'blue')).join('')}</p>` : ''}`;
}
ACTIONS['trip-pick'] = (b) => { S.ui.trip = b.dataset.id; rerender(); };
ACTIONS['pack'] = async (b) => { const id = b.dataset.id; const all = { ...(D().packed || {}) }; const s = new Set(all[id] || []); const k = b.dataset.v; s.has(k) ? s.delete(k) : s.add(k); all[id] = [...s]; await saveData({ packed: all }); rerender(); };
BINDS['bud'] = async (t, type) => { if (type !== 'change') return; const x = byId(t.dataset.id); if (!x) return; const b = { ...(dget(x, 'budget') || {}) }; b[t.dataset.k] = { ...(b[t.dataset.k] || {}), [t.dataset.f]: Math.max(0, Number(t.value) || 0) }; try { await patch(x, { data: { budget: b } }); rerender(); } catch (e) { fail(e); } };
function tabTrips() {
  const l = C.trips(); const cur = (S.ui.trip && byId(S.ui.trip)) || C.nextTrip() || l[l.length - 1];
  if (!cur) return emptyNote('Para onde ir agora?', addBtn('trip', 'Planejar viagem'));
  const n = C.tripDays(cur); const stops = items('stop').filter(s => s.parent_id === cur.id); const packed = new Set((D().packed || {})[cur.id] || []); const pk = dget(cur, 'packing') || []; const bud = C.tripBudget(cur); const stopCost = round2(stops.reduce((a, s) => a + (Number(s.amount) || 0), 0)); const until = daysBetween(today(), cur.day);
  return `<div class="okr-bar"><div class="chips">${l.map(t => `<button class="chip" data-action="trip-pick" data-id="${esc(t.id)}" aria-pressed="${t.id === cur.id}">${esc(t.title)}</button>`).join('')}</div>${addBtn('trip', 'Viagem', { cls: 'sm right' })}</div>
  <section class="boarding">${postmark(`${(dget(cur, 'place') || cur.title).toUpperCase()} · ${String(cur.day).slice(0, 4)} ·`, until > 0 ? `${until}d` : '✈', 'bp-pm')}<div class="bp-main"><span class="kick">Cartão de embarque</span><h2>${esc(cur.title)}</h2><p>${esc(dget(cur, 'place') || '')}</p><dl><div><dt>Saída</dt><dd>${esc(fmtShort(cur.day))}</dd></div><div><dt>Retorno</dt><dd>${esc(fmtShort(dget(cur, 'back') || cur.day))}</dd></div><div><dt>Dias</dt><dd>${n}</dd></div><div><dt>Orçamento</dt><dd>${amt(bud.est)}</dd></div></dl></div>
    <div class="bp-stub"><b class="num">${until > 0 ? until : until === 0 ? 'Hoje' : '—'}</b><small>${until > 0 ? 'dias restantes' : until === 0 ? 'Boa viagem' : 'Concluída'}</small><button class="btn sm ghost" data-action="edit" data-id="${esc(cur.id)}">${icon('edit')} Editar</button></div></section>
  ${card(`O <em>roteiro</em>`, `<div class="itin">${Array.from({ length: Math.min(n, 21) }, (_, i) => { const d = addDays(cur.day, i); const ss = sortBy(stops.filter(s => s.day === d), s => dget(s, 'time') || '99'); return `<section class="it-day"><header><b>Dia ${i + 1}</b><small>${esc(fmtDay(d))}</small></header><ul>${ss.map(s => `<li class="st-${esc(s.cat || 'do')}"><span class="it-t">${esc(dget(s, 'time') || '')}</span><span class="it-k">${esc(STOP_KINDS[s.cat] || '')}</span><button class="link-plain" data-action="edit" data-id="${esc(s.id)}">${esc(s.title)}</button>${s.amount ? `<small>${amt(s.amount)}</small>` : ''}</li>`).join('')}</ul><button class="add-mini" data-action="add" data-kind="stop" data-preset="${esc(JSON.stringify({ parent_id: cur.id, day: d, cat: 'sight' }))}" aria-label="Adicionar ao dia ${i + 1}">${icon('plus')}</button></section>`; }).join('')}</div>`, { cls: 'lined' })}
  ${twoCol(card(`Estimativa do <em>orçamento</em>`, `<table class="bud"><thead><tr><th>Categoria</th><th>Previsto</th><th>Real</th></tr></thead><tbody>${Object.entries(C.BUDGET_LINES).map(([k, l2]) => `<tr><th scope="row">${esc(l2)}</th>${['est', 'act'].map(f => `<td><input class="input sm num" type="number" min="0" value="${Number(bud.lines[k]?.[f]) || ''}" placeholder="0" data-bind="bud" data-id="${esc(cur.id)}" data-k="${k}" data-f="${f}" aria-label="${esc(l2)} ${f === 'est' ? 'previsto' : 'real'}"></td>`).join('')}</tr>`).join('')}</tbody><tfoot><tr><th>Total</th><td>${amt(bud.est)}</td><td>${amt(bud.act)}</td></tr></tfoot></table>${stopCost ? `<p class="small muted">Os passeios somam ${amt(stopCost)}.</p>` : ''}${bud.est ? `<p class="small">${bud.act > bud.est ? `<span class="bad">${amt(bud.act - bud.est)} acima</span>` : `${amt(bud.est - bud.act)} restantes`} · cerca de ${amt(bud.est / n)} por dia.</p>` : ''}`, { pin: true }),
    card(`Lista de <em>bagagem</em>`, pk.length ? `<div class="reset-row">${meter(C.pctOf(pk.filter(p => packed.has(p)).length, pk.length), 'c4')}<small>${pk.filter(p => packed.has(p)).length}/${pk.length}</small></div><ul class="checks two">${pk.map(p => `<li><button class="cb ${packed.has(p) ? 'on' : ''}" data-action="pack" data-id="${esc(cur.id)}" data-v="${esc(p)}" aria-pressed="${packed.has(p)}">${icon('check')}<span>${esc(p)}</span></button></li>`).join('')}</ul>` : `<p class="small muted">Adicione uma lista de bagagem nas configurações da viagem.</p>`, { cls: 'lined', clip: true }))}`;
}
ACTIONS['bucket-done'] = async (b) => { const x = byId(b.dataset.id); if (!x) return; try { await patch(x, { status: 'done', day: today() }); bigWin('Conquistado. Que vida.'); rerender(); } catch (e) { fail(e); } };
function tabBucket() {
  const l = sortBy(items('bucket'), x => ['planned', 'dream', 'done'].indexOf(x.status || 'dream'));
  return `<div class="okr-bar">${addBtn('bucket', 'Sonho', { cls: 'sm', preset: { status: 'dream' } })}<span class="small muted">${l.filter(x => x.status === 'done').length} de ${l.length} concluídos</span></div>
  ${card('', `<ol class="bucket">${l.map(x => `<li class="${x.status === 'done' ? 'done' : ''}"><span class="hilite hl-${x.status === 'done' ? 'butter' : x.status === 'planned' ? 'blue' : 'pink'}">${esc(BUCKET_STATUS[x.status || 'dream'])}</span><button class="link-plain" data-action="edit" data-id="${esc(x.id)}">${x.status === 'done' ? `<s>${esc(x.title)}</s>` : esc(x.title)}</button>${x.status === 'done' && x.day ? `<small>${esc(fmtLong(x.day))}</small>` : `<button class="btn sm ghost" data-action="bucket-done" data-id="${esc(x.id)}">${icon('check')} Concluído</button>`}</li>`).join('') || '<li class="muted">Sonhe alto.</li>'}</ol>`, { cls: 'lined bucket-card', pin: true })}`;
}
GROUPS.tdiary = () => sortBy(items('tdiary'), x => x.day || '', -1).flatMap(x => photosOf(x.id));
function tabDiary() {
  const l = sortBy(items('tdiary'), x => x.day || '', -1);
  return `<div class="okr-bar">${addBtn('tdiary', 'Registro de viagem', { cls: 'sm', preset: { day: today() } })}</div>
  <div class="diary">${l.map((x, i) => { const ps = photosOf(x.id); return `<article class="diary-e ${i % 2 ? 'flip' : ''}">${storyFrame(ps[0], { group: 'tdiary', bars: Math.max(1, Math.min(5, ps.length)), at: 1, alt: x.title, empty: photoDrop({ item: x.id, label: 'Add the hero photo' }) })}
    <div class="diary-note card lined">${pin()}<span class="kick">${esc(fmtLong(x.day))}${dget(x, 'country') ? ` · ${esc(dget(x, 'country'))}` : ''}</span><h3><button class="link-plain" data-action="edit" data-id="${esc(x.id)}">${esc(x.title)}</button></h3>${x.body ? `<p>${esc(x.body)}</p>` : ''}${ps.length > 1 ? `<small class="muted">${icon('images')} ${ps.length} fotos</small>` : ''}</div></article>`; }).join('') || emptyNote('Uma foto principal e algumas linhas de cada viagem.')}</div>`;
}
function viewTravel(r) {
  const tab = pickTab(TTABS, r.tab);
  return `${hubHead(10, 'Viaje Bem', 'Viagens e <em>Aventuras</em>', 'Pinte o mapa, planeje cada dia da próxima viagem, acompanhe o orçamento e preserve as memórias.', addBtn('trip', 'Viagem', { cls: 'sm' }))}${folderTabs('travel', TTABS, tab)}<div class="tab-body">${{ map: tabMap, memories: memoryMap, trips: tabTrips, itinerary, tripvault: tripVault, bucket: tabBucket, diary: tabDiary }[tab]()}</div>`;
}

export const VIEWS_WORLD = { travel: viewTravel };
