// The planners in Strategic Planning cover daily work and monthly planning. Their dates are
// calculated from today so the views continue to advance with the calendar.
import { S, esc, icon, ACTIONS, FORMS, BINDS, rerender, fail, toast, today, addDays, parseDay, isoDate, DAYS, DAYS_LONG, MONTHS, MONTHS_LONG, fmtShort, fmtLong, plural, hhmm } from '../core.js';
import { items, byId, save, dget, sortBy, addBtn, blockColor } from '../kinds.js';
import { D, saveData, card, emptyNote, label, pin } from './common.js';
import { taskRow } from './home.js?v=plan-quarter-tab-removed-v1';
import * as C from '../hub.js';

// ---------------------------------------------------------------------
// What lands on a day: everything with a date, from every hub
// ---------------------------------------------------------------------
const yearsIn = (a, b) => { const out = []; for (let y = Number(a.slice(0, 4)); y <= Number(b.slice(0, 4)); y++) out.push(y); return out; };
/** Key dates between a and b (inclusive): events, trips, birthdays, deadlines, letters, renewals. */
export function keyDates(a, b) {
  const out = []; const add = (day, t, ic, href, tone = 'c1') => { if (day && day >= a && day <= b) out.push({ day, t, ic, href, tone }); };
  for (const e of items('event')) add(e.day, e.title, 'champagne', '#/social?tab=events', 'c3');
  for (const t of items('trip')) { add(t.day, `${t.title} begins`, 'airplane', '#/travel?tab=trips', 'c1'); if (dget(t, 'back') && dget(t, 'back') !== t.day) add(dget(t, 'back'), `Back from ${t.title}`, 'airplane', '#/travel?tab=trips', 'c1'); }
  for (const p of items('person')) for (const y of yearsIn(a, b)) { if (p.day) add(`${y}${p.day.slice(4, 10)}`, `${p.title}’s birthday`, 'cake', '#/social', 'c2'); if (dget(p, 'anniv')) add(`${y}${dget(p, 'anniv').slice(4, 10)}`, `${p.title}’s anniversary`, 'heart', '#/social', 'c2'); }
  for (const p of items('project').filter(p => p.status !== 'done')) add(p.day, `${p.title} due`, 'briefcase', '#/career', 'c6');
  for (const c of items('course')) add(c.day, `${c.title} ends`, 'graduation', '#/learn', 'c4');
  for (const l of items('letter').filter(l => l.status !== 'opened')) add(dget(l, 'open'), 'A letter to open', 'envelope', '#/archive?tab=letters', 'c3');
  for (const w of items('warranty')) add(dget(w, 'ends'), `${w.title} warranty ends`, 'shieldCheck', '#/home', 'c5');
  for (const s of items('sub').filter(s => C.subActive(s) && s.cat === 'yearly')) add(C.nextCharge(s, a), `${s.title} renews`, 'repeat', '#/money?tab=subs', 'c5');
  for (const m of items('meeting')) add(m.day, m.title, 'users', '#/career?tab=meetings', 'c1');
  return sortBy(out, x => x.day);
}
const tasksDue = (d) => C.tasks().filter(t => (t.status === 'done' ? (dget(t, 'doneOn') || t.day) : C.taskDay(t)) === d);
const blocksOn = (d) => sortBy(items('block').filter(b => b.day === d), b => dget(b, 'start') || '');
/** A small month calendar. Days with key dates or tasks get a dot; every day opens the daily planner. */
export function monthGrid(ym, opts = {}) {
  const first = `${ym}-01`; const ws = Number(S.settings.week_start ?? 1); const lead = (parseDay(first).getDay() - ws + 7) % 7; const dim = new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0).getDate();
  const kd = opts.kd || keyDates(first, `${ym}-${String(dim).padStart(2, '0')}`); const names = Array.from({ length: 7 }, (_, i) => DAYS[(i + ws) % 7][0]); const t = today();
  return `<div class="mcal"><div class="mcal-h"><b>${esc(MONTHS_LONG[Number(ym.slice(5, 7)) - 1])}</b>${opts.year ? `<small>${ym.slice(0, 4)}</small>` : ''}</div><div class="mcal-g">${names.map(n => `<span class="mc-dn">${n}</span>`).join('')}${'<i></i>'.repeat(lead)}
    ${Array.from({ length: dim }, (_, i) => { const d = `${ym}-${String(i + 1).padStart(2, '0')}`; const k = kd.filter(x => x.day === d); const tk = tasksDue(d).length; const tip = [...k.map(x => x.t), tk ? plural(tk, 'task') : ''].filter(Boolean).join(' · ');
      return `<button class="mc-d ${d === t ? 'today' : ''} ${d < t ? 'past' : ''} ${k.length ? 'key' : ''}" data-action="goto-day" data-v="${d}" aria-label="${esc(fmtLong(d))}${tip ? `: ${esc(tip)}` : ''}" ${tip ? `data-tip="${esc(`${fmtShort(d)}: ${tip}`)}"` : ''}>${i + 1}${k.length || tk ? `<i class="${k.length ? esc(k[0].tone) : 'tk'}"></i>` : ''}</button>`; }).join('')}</div></div>`;
}
ACTIONS['goto-day'] = (b) => { S.ui.pday = b.dataset.v; location.hash = '#/plan?tab=day'; };

// ---------------------------------------------------------------------
// The daily planner
// ---------------------------------------------------------------------
ACTIONS['day-nav'] = (b) => { S.ui.pday = b.dataset.v === '0' ? null : addDays(S.ui.pday || today(), Number(b.dataset.v)); rerender(); };
BINDS['day-pick'] = (t, type) => { if (type === 'change' && t.value) { S.ui.pday = t.value === today() ? null : t.value; rerender(); } };
ACTIONS['timeline-night-toggle'] = (b) => {
  S.ui.expandNightTimelineDay = S.ui.expandNightTimelineDay === b.dataset.day ? null : b.dataset.day;
  rerender();
};
BINDS['day-note'] = async (t, type) => { if (type !== 'change') return; await saveData({ dayNotes: { ...(D().dayNotes || {}), [t.dataset.day]: t.value.slice(0, 4000) } }); toast('Saved.'); };
FORMS['day-task'] = async (f) => { const t = f.elements.t.value.trim(); if (!t) return; try { await save({ kind: 'task', title: t.slice(0, 300), day: f.dataset.day, cat: f.elements.p.value || 'med', status: 'todo' }); f.reset(); rerender(); setTimeout(() => document.getElementById('dt-in')?.focus(), 30); } catch (e) { fail(e); } };
const H0 = 0, H1 = 24, SLOT_MINUTES = 30;
const TIMELINE_ROWS = ((H1 - H0) * 60) / SLOT_MINUTES;
const NIGHT_END_MINUTES = 6 * 60;
const NIGHT_ROWS = NIGHT_END_MINUTES / SLOT_MINUTES;
const VISIBLE_DAY_MINUTES = H1 * 60 - NIGHT_END_MINUTES;
const COLLAPSED_TIMELINE_ROWS = TIMELINE_ROWS - NIGHT_ROWS;
const toM = (t) => { const [h, m] = String(t || '0:0').split(':').map(Number); return h * 60 + (m || 0); };
const timelineTop = (minute, nightExpanded) => {
  if (nightExpanded) return (minute / (H1 * 60)) * 100;
  return ((Math.max(NIGHT_END_MINUTES, minute) - NIGHT_END_MINUTES) / VISIBLE_DAY_MINUTES) * 100;
};
const timelineBlockHeight = (start, end, nightExpanded) => nightExpanded
  ? ((end - start) / (H1 * 60)) * 100
  : ((end - start) / VISIBLE_DAY_MINUTES) * 100;
function timelineSlots(day, nightExpanded) {
  const firstSlot = nightExpanded ? 0 : NIGHT_ROWS;
  return Array.from({ length: TIMELINE_ROWS - firstSlot }, (_, index) => {
    const i = firstSlot + index;
    const startMinutes = H0 * 60 + i * SLOT_MINUTES; const h = Math.floor(startMinutes / 60); const minute = startMinutes % 60;
    const start = `${String(h).padStart(2, '0')}:${String(minute).padStart(2, '0')}`; const endMinutes = startMinutes + SLOT_MINUTES;
    const end = endMinutes >= H1 * 60 ? '23:59' : `${String(Math.floor(endMinutes / 60)).padStart(2, '0')}:${String(endMinutes % 60).padStart(2, '0')}`;
    const timeLabel = minute ? `${C.hourLabel(h)}30` : C.hourLabel(h);
    const preset = esc(JSON.stringify({ day, cat: 'sky', data: { start, end } }));
    return `<div class="tl-h${minute ? ' tl-half' : ''}"><span>${timeLabel}</span><button class="tl-slot" data-action="add" data-kind="block" data-preset="${preset}" aria-label="Planejar algo às ${timeLabel}"></button></div>`;
  }).join('');
}
export function tabDay() {
  const d = S.ui.pday || today(); const x = parseDay(d); const isToday = d === today(); const past = d < today();
  const bl = blocksOn(d); const ts = tasksDue(d); const open = sortBy(ts.filter(t => t.status !== 'done'), t => (C.PRIO[t.cat] ?? 1) * 1000 - C.carried(t)); const top = open.slice(0, 3); const rest = [...open.slice(3), ...ts.filter(t => t.status === 'done')];
  const hasNightBlock = bl.some(b => {
    const rawStart = dget(b, 'start'); const rawEnd = dget(b, 'end');
    if (!rawStart) return true;
    const start = toM(rawStart); const end = rawEnd ? toM(rawEnd) : start + 20;
    return start < NIGHT_END_MINUTES || (end < start && end > 0);
  });
  const nightExpanded = hasNightBlock || S.ui.expandNightTimelineDay === d;
  const kd = keyDates(d, d); const plan = C.mealPlan(C.weekOf(d)); const di = C.weekDays(C.weekOf(d)).indexOf(d);
  const meals = Object.entries(C.SLOTS).map(([k, l]) => [l, plan[`${di}${k}`] && byId(plan[`${di}${k}`])]).filter(([, r]) => r);
  const chores = items('chore').filter(c => C.choreNext(c) === d || (isToday && C.choreNext(c) < d)); const plants = items('plant').filter(p => C.plantNext(p) === d || (isToday && C.plantNext(p) < d));
  const now = new Date(); const nowM = now.getHours() * 60 + now.getMinutes();
  const addTimeBlockButton = `<button type="button" class="btn sm ghost" data-action="add" data-kind="block" data-preset="${esc(JSON.stringify({ day: d, cat: 'sky', data: { start: '09:00', end: '10:00' } }))}">${icon('plus')} Bloco de tempo</button>`;
  return `<div class="wk-bar"><button class="icon-btn" data-action="day-nav" data-v="-1" aria-label="Dia anterior">${icon('back')}</button><b>${esc(DAYS_LONG[x.getDay()])}, ${x.getDate()} de ${esc(MONTHS_LONG[x.getMonth()])}</b><button class="icon-btn" data-action="day-nav" data-v="1" aria-label="Próximo dia">${icon('fwd')}</button>
    ${label(`Semana ${C.isoWeek(d)}`, 'blue')}${label(`T${C.quarterOf(d)}`, 'butter')}${isToday ? label('Hoje', 'pink') : `<button class="btn sm ghost" data-action="day-nav" data-v="0">Hoje</button>`}<label class="right sr-only" for="day-pick">Ir para uma data</label><input class="input sm day-pick right" id="day-pick" type="date" value="${d}" data-bind="day-pick">${addTimeBlockButton}</div>
  <div class="day-grid">
    <section class="timeline card day-tl">${pin()}<header class="card-head"><h2>A <em>agenda</em></h2></header>
      ${hasNightBlock ? '' : `<button type="button" class="tl-night-toggle" data-action="timeline-night-toggle" data-day="${d}" aria-expanded="${nightExpanded}">${nightExpanded ? 'Recolher' : 'Mostrar'} horários de 00h a 06h</button>`}
      <div class="tl${nightExpanded ? '' : ' tl-night-compressed'}" style="--rows:${nightExpanded ? TIMELINE_ROWS : COLLAPSED_TIMELINE_ROWS}">${timelineSlots(d, nightExpanded)}
      ${bl.map(b => { const s = Math.max(H0 * 60, toM(dget(b, 'start'))), e = Math.min(H1 * 60, Math.max(s + 20, toM(dget(b, 'end')))); const color = blockColor(b); return `<button class="tl-b tn-${esc(b.cat || 'sky')}" style="${color ? `--block-color:${color};` : ''}top:${timelineTop(s, nightExpanded).toFixed(2)}%;height:${timelineBlockHeight(s, e, nightExpanded).toFixed(2)}%" data-action="edit" data-id="${esc(b.id)}"><b>${dget(b, 'meet') ? `${icon('users')} ` : ''}${esc(b.title)}</b><small>${esc(hhmm(dget(b, 'start')))}–${esc(hhmm(dget(b, 'end')))}</small></button>`; }).join('')}
      ${isToday && nowM >= (nightExpanded ? H0 * 60 : NIGHT_END_MINUTES) && nowM <= H1 * 60 ? `<i class="tl-now" style="top:${timelineTop(nowM, nightExpanded).toFixed(2)}%" aria-hidden="true"></i>` : ''}</div>
      <p class="small muted">Toque em qualquer horário para planejar algo.</p></section>
    <div class="day-side">
      ${card(`Top <em>3</em>`, `${top.length ? `<ol class="tasks top">${top.map(t => taskRow(t)).join('')}</ol>` : `<p class="small muted">${past ? 'Não havia nada pendente.' : 'Nada planejado ainda. O que faria este dia valer a pena?'}</p>`}
        ${rest.length ? `<h4>Outras tarefas</h4><ul class="tasks">${rest.map(t => taskRow(t)).join('')}</ul>` : ''}
        <form class="cap-form day-task" data-form="day-task" data-day="${d}" autocomplete="off"><label class="sr-only" for="dt-in">Adicionar tarefa</label><input class="input" id="dt-in" name="t" maxlength="300" placeholder="Adicionar tarefa para este dia"><label class="sr-only" for="dt-p">Prioridade</label><select class="input dt-p" id="dt-p" name="p"><option value="high">Alta</option><option value="med" selected>Média</option><option value="low">Baixa</option></select><button class="btn solid" aria-label="Adicionar">${icon('plus')}</button></form>`, { cls: 'lined', clip: true })}
      ${card('Mais <em>hoje</em>', `<ul class="also">${[
        ...kd.map(k => `<li><a href="${k.href}">${icon(k.ic)} ${esc(k.t)}</a></li>`),
        ...meals.map(([l, r]) => `<li><a href="#/home">${icon('chef')} ${esc(l)}: ${esc(r.title)}</a></li>`),
        ...chores.map(c => `<li><a href="#/home">${icon('broom')} ${esc(c.title)}</a></li>`),
        ...plants.map(p => `<li><a href="#/home">${icon('drop')} Water the ${esc(p.title.toLowerCase())}</a></li>`),
      ].join('') || '<li class="small muted">Nada mais está marcado para este dia.</li>'}</ul>`, { tape: 'blue' })}
      ${card('Notas', `<label class="sr-only" for="day-note">Notas do dia</label><textarea class="input day-note" id="day-note" rows="5" data-bind="day-note" data-day="${d}" placeholder="Ideias, lembretes, como foi o dia…">${esc((D().dayNotes || {})[d] || '')}</textarea>`, { cls: 'lined day-notes-card' })}
    </div></div>`;
}
