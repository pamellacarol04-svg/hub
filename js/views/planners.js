// The planners in Strategic Planning cover daily work and monthly planning. Their dates are
// calculated from today so the views continue to advance with the calendar.
import { openModal, closeModal, modalShell, S, esc, icon, ACTIONS, FORMS, BINDS, rerender, fail, toast, today, addDays, parseDay, isoDate, DAYS, DAYS_LONG, MONTHS, MONTHS_LONG, fmtShort, fmtLong, plural, hhmm } from '../core.js';
import { DEFS, openEditor, items, byId, patch, dget, sortBy, addBtn, blockColor, normalizeHexColor } from '../kinds.js';
import { label } from './common.js?v=knowledge-library-removed-v1';
import { cyclePredictionDates } from './cycle.js';
import * as C from '../hub.js';

// ---------------------------------------------------------------------
// What lands on a day: everything with a date, from every hub
// ---------------------------------------------------------------------
const yearsIn = (a, b) => { const out = []; for (let y = Number(a.slice(0, 4)); y <= Number(b.slice(0, 4)); y++) out.push(y); return out; };
/** Key dates between a and b (inclusive): events, trips, birthdays, deadlines, and renewals. */
export function keyDates(a, b) {
  const out = []; const add = (day, t, ic, href, tone = 'c1') => { if (day && day >= a && day <= b) out.push({ day, t, ic, href, tone }); };
  for (const e of items('event')) add(e.day, e.title, 'champagne', null, 'c3');
  for (const t of items('trip')) { add(t.day, `${t.title} begins`, 'airplane', '#/travel?tab=trips', 'c1'); if (dget(t, 'back') && dget(t, 'back') !== t.day) add(dget(t, 'back'), `Back from ${t.title}`, 'airplane', '#/travel?tab=trips', 'c1'); }
  for (const p of items('person')) for (const y of yearsIn(a, b)) { if (p.day) add(`${y}${p.day.slice(4, 10)}`, `${p.title}’s birthday`, 'cake', null, 'c2'); if (dget(p, 'anniv')) add(`${y}${dget(p, 'anniv').slice(4, 10)}`, `${p.title}’s anniversary`, 'heart', null, 'c2'); }
  for (const p of items('project').filter(p => p.status !== 'done' && !dget(p, 'archived'))) add(p.day, `Prazo · ${p.title}`, 'briefcase', `#/career?tab=projects&project=${encodeURIComponent(p.id)}`, 'c6');
  for (const c of items('course')) add(c.day, `${c.title} ends`, 'graduation', '#/learn', 'c4');
  for (const w of items('warranty')) add(dget(w, 'ends'), `${w.title} warranty ends`, 'shieldCheck', '#/home', 'c5');
  for (const s of items('sub').filter(s => C.subActive(s) && s.cat === 'yearly')) add(C.nextCharge(s, a), `${s.title} renews`, 'repeat', '#/money?tab=subs', 'c5');
  for (const m of items('meeting')) add(m.day, m.title, 'users', '#/career?tab=meetings', 'c1');
  return sortBy(out, x => x.day);
}
const tasksDue = (d) => C.tasks().filter(t => (t.status === 'done' ? (dget(t, 'doneOn') || t.day) : C.taskDay(t)) === d);
const blocksOn = d => sortBy([...items('block').filter(b => b.data?.start && b.day === d || b.data?.start && dget(b, 'endDay') && b.day < d && d <= dget(b, 'endDay')),
  ...C.tasks().filter(t => activeTask(t) && scheduledTask(t,d))], b => blockRange(b)[0]);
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
const lastMinute = H1 * 60 - 1;
const timeString = m => [Math.floor(m / 60), m % 60].map(n => String(n).padStart(2, '0')).join(':');
const activeTask = t => !['done','cancelled','archived'].includes(t.status) && !t.data?.archived;
const multiDay = (t,day) => t.kind === 'task' && t.data?.start && t.data.start !== day;
const scheduledTask = (t, day) => t.day === day && t.data?.ganttFrom && (!t.data.start || t.data.start === day);
const scheduleFields = (item, start, end) => item.kind === 'block' ? { start, end } : { ganttFrom:start, ganttTo:end };

const estimateMinutes = item => Number(item.data?.queuedMinutes || item.data?.fitMinutes) || 30;

export function unscheduledFields(item) {
  const [start,end] = blockRange(item);
  return { ...scheduleFields(item,'',''), queuedMinutes:end-start };
}

function inboxLabel(item) {
  const created = new Date(item.created_at || NaN);
  const kind = item.kind === 'task' || item.cat === 'task' ? 'task' : item.cat === 'link' || item.url ? 'link' : 'thought';
  const type = {task:'Tarefa',link:'Link',thought:'Ideia'}[kind];
  const date = Number.isNaN(created.getTime()) ? '' : isoDate(created);
  return `<span class="dq-date">${date ? `<time datetime="${date}" title="Criado em ${esc(fmtLong(date))}">${esc(fmtShort(date))}</time>` : '—'}</span>
    <i class="dq-kind dq-${kind}" aria-hidden="true"></i>
    <span>${esc(item.title)}<small>${type}</small></span>`;
}

function pendingLabel(task, day) {
  if (task.kind === 'block') return `<b>${esc(task.title)}</b><span class="dq-meta">
    <span class="dq-priority dq-med">${task.data?.meet ? 'Reunião' : 'Bloco'}</span>
    <span>${durationText(estimateMinutes(task))}</span></span>`;
  const priority = ['low','high'].includes(task.cat) ? task.cat : 'med';
  const project = task.parent_id && byId(task.parent_id);
  const minutes = Number(task.data?.queuedMinutes || task.data?.fitMinutes);
  const late = C.carried(task, day);
  return `<b>${esc(task.title)}</b><span class="dq-meta">
    <span class="dq-priority dq-${priority}">${({low:'Baixa',med:'Média',high:'Alta'})[priority]}</span>
    ${project?.title ? `<span class="dq-project">${esc(project.title)}</span>` : ''}
    ${minutes > 0 ? `<span>${minutes} min</span>` : ''}
    <span class="${late ? 'dq-late' : ''}">${late ? 'Atrasada · '+esc(fmtShort(task.day)) : day === today() ? 'Hoje' : esc(fmtShort(day))}</span>
  </span>`;
}

function pendingHeader(day, pending, inboxCount, filter) {
  const late = pending.filter(t => C.carried(t,day)).length;
  const filters = [['all','Todas',pending.length],['day',day === today() ? 'Hoje' : 'Do dia',pending.length-late],['late','Atrasadas',late]];
  return `<button class="dq-open" type="button" data-action="day-queue" data-v="inbox">Caixa de entrada <strong>${inboxCount}</strong> ${icon('fwd')}</button>
    <div class="ds-kicker">${day === today() ? 'Planejado para hoje' : esc(fmtLong(day))}</div>
    <h3>${pending.length ? 'Para <span>Agendar</span>' : 'Tudo <span>Agendado</span>'}</h3>
    <div class="dq-filters" role="group" aria-label="Filtrar itens sem horário">
      ${filters.map(([key,title,count]) => `<button type="button" data-action="pending-filter" data-v="${key}" aria-pressed="${filter === key}">${title} <strong>${count}</strong></button>`).join('')}
    </div>`;
}
ACTIONS['pending-filter'] = b => {
  S.ui.pendingFilter = {day:S.ui.pday || today(), key:b.dataset.v};
  rerender();
};

function dayQueue(day, pending) {
  const inbox = [...items('capture').filter(activeTask), ...C.tasks().filter(t => activeTask(t) && !t.day && !t.data?.start)];
  const inBox = S.ui.dayQueue === 'inbox';
  const filter = S.ui.pendingFilter?.day === day ? S.ui.pendingFilter.key : 'all';
  const list = inBox ? inbox : pending.filter(t => filter === 'all' || !!C.carried(t,day) === (filter === 'late'));
  const date = day === today() ? 'Hoje' : fmtShort(day);
  const tabs = [['day', date, pending.length], ['inbox', 'Caixa de entrada', inbox.length]];
  return `<section class="day-queue${inBox ? '' : ' dq-paper'}" aria-label="Organizar tarefas">
    ${inBox ? `<div class="ds-kicker">Capturas e tarefas sem data</div>
    <h3>Caixa de <span>Entrada</span></h3>
    <p class="dq-instruction">Arraste para a agenda para transformar uma captura em tarefa.</p>
    <div class="dq-tabs" role="group" aria-label="Listas de tarefas">${tabs.map(([key,name,n]) =>
      `<button type="button" data-action="day-queue" data-v="${key}" aria-pressed="${inBox === (key === 'inbox')}">${esc(name)} <strong>${n}</strong></button>`).join('')}</div>
    <form class="cap-form" data-form="cap-add"><input class="input" name="t" maxlength="600" placeholder="Uma ideia, tarefa ou link…" aria-label="Nova captura" required><button class="btn" aria-label="Guardar na caixa de entrada">${icon('plus')}</button></form>` : pendingHeader(day,pending,inbox.length,filter)}
    ${list.length ? `<ul${inBox ? ' class="dq-inbox"' : ''}>${list.map(t=>`<li>
      ${inBox || t.kind === 'block' ? '' : `<input type="checkbox" class="dq-check" data-action="task-done" data-id="${esc(t.id)}" aria-label="Concluir ${esc(t.title)}">`}
      <button type="button" data-action="edit" data-id="${esc(t.id)}">${inBox ? inboxLabel(t) : pendingLabel(t,day)}</button>
      ${multiDay(t,day) ? '<a href="#/plan?tab=gantt">Ver no Gantt</a>' :
        `<button type="button" data-action="day-schedule" data-id="${esc(t.id)}" aria-label="Agendar ${esc(t.title)}">Agendar</button>`}</li>`).join('')}</ul>` :
      `<p class="dq-empty">${inBox ? 'Sua caixa de entrada está vazia.'  : pending.length ? 'Nenhum item neste filtro.' : 'Solte aqui um item da Agenda para remover o horário.'}</p>`}
    ${!inBox && list.length ? '<p class="dq-instruction">Arraste um item para a Agenda ou solte aqui para remover o horário.</p>' : ''}
  </section>`;
}
ACTIONS['day-queue'] = b => { S.ui.dayQueue = b.dataset.v; rerender(); };
ACTIONS['day-schedule'] = b => {
  const item = byId(b.dataset.id);
  if (!item) return;
  const day = S.ui.pday || today();
  if (item.kind === 'task' && scheduledTask(item,day)) {
    const fields = [...DEFS.task.fields];
    fields.splice(fields.findIndex(f => f.k === 'day') + 1, 0,
      {k:'d.ganttFrom', label:'Hora de início', type:'time'},
      {k:'d.ganttTo', label:'Hora de término', type:'time'});
    return openEditor('task', item, {
      fields, includePhotos:true,
      extra:'<div class="wide"><button type="button" class="btn ghost" data-action="day-unschedule">Remover horário</button></div>'
    });
  }
  const start = '09:00';
  const end = timeString(Math.min(lastMinute, toM(start) + estimateMinutes(item)));
  openModal(modalShell(item.kind === 'block' ? 'Agendar compromisso' : 'Agendar tarefa', `<b>${esc(item.title)}</b><p>${esc(fmtLong(day))}</p>
    ${item.kind === 'capture' ? '<p>Ao agendar, esta captura se tornará uma tarefa.</p>' : ''}
    <label class="field"><span>Início</span><input class="input" name="begin" type="time" required value="${esc(start)}"></label>
    <label class="field"><span>Término</span><input class="input" name="finish" type="time" required value="${esc(end)}"></label>`,
    `<button type="button" class="btn ghost" data-action="close-modal">Cancelar</button><button class="btn solid">Agendar</button>`,
    {form:'day-schedule',attrs:`data-id="${esc(item.id)}" data-day="${day}"`}));
};
ACTIONS['day-unschedule'] = b => {
  const {d__ganttFrom, d__ganttTo} = b.form.elements;
  d__ganttFrom.value = d__ganttTo.value = '';
  d__ganttFrom.focus();
  toast('Salve para remover o horário.');
};
FORMS['day-schedule'] = async f => {
  const item = byId(f.dataset.id);
  if (!item || !f.reportValidity()) return;
  const day = f.dataset.day, start = f.elements.begin.value, end = f.elements.finish.value;
  if (end <= start) return toast('O término precisa ser depois do início.');
  await scheduleDayItem(item,day,start,end,true);
};
async function scheduleDayItem(item,day,start,end,fromForm=false) {
  const data = scheduleFields(item,start,end);
  if (item.data?.queuedMinutes) data.queuedMinutes = null;
  if (multiDay(item,day)) {
    return toast('Ajuste o intervalo desta tarefa de vários dias no Gantt.');
  }
  const convert = item.kind === 'capture' ? {kind:'task',cat:'med',status:'todo',body:item.body || item.url || ''} : {};
  try {
    await patch(item,{...convert,day,data});
    if (fromForm) closeModal();
    rerender(); toast('Agendado para ' + hhmm(start) + '.');
  } catch (e) { fail(e); }
};

export function queueRange(fraction, expanded, estimate) {
  const first = expanded ? 0 : NIGHT_END_MINUTES;
  const start = first + Math.round(fraction * (1440-first) / 5) * 5;
  const end = start + (Number(estimate) > 0 ? Number(estimate) : SLOT_MINUTES);
  return start >= first && start < lastMinute && end <= 1440 ? [start,Math.min(end,lastMinute)] : null;
}

function startQueueDrag(event) {
  const row = event.target.closest?.('.day-queue li');
  if (!row || !event.isPrimary || event.button !== 0 || event.target.closest('a, .dq-check')) return;
  const action = row.querySelector('[data-action="day-schedule"]');
  const item = action && byId(action.dataset.id);
  const timeline = row.closest('.day-grid').querySelector('.tl');
  if (!item || !timeline) return;
  const day = S.ui.pday || today();
  const expanded = !timeline.classList.contains('tl-night-compressed');
  const controller = new AbortController();
  const options = {signal:controller.signal};
  const preview = document.createElement('div');
  preview.className = 'dq-preview';
  const hint = document.createElement('div');
  hint.className = 'tl-drag-time';
  let x, y, frame, range;
  function paint() {
    const rect = timeline.getBoundingClientRect();
    const inside = x >= rect.left && x <= rect.right && y >= rect.top && y < rect.bottom;
    range = inside ? queueRange((y-rect.top)/rect.height,expanded,estimateMinutes(item)) : null;
    preview.hidden = !range;
    if (range) {
      const [start,end] = range;
      preview.style.top = timelineTop(start,expanded)+'%';
      preview.style.height = timelineBlockHeight(start,end,expanded)+'%';
      preview.textContent = item.title;
    }
    hint.textContent = range ? blockLabel(...range) : inside ? 'Escolha um horário mais cedo' : 'Solte na agenda';
    hint.style.left = Math.max(6,Math.min(innerWidth-hint.offsetWidth-6,x+12))+'px';
    hint.style.top = Math.max(6,y-48)+'px';
  }
  function scroll() {
    const speed = y < 95 ? -12 : y > innerHeight-55 ? 12 : 0;
    if (speed) { window.scrollBy(0,speed); paint(); }
    frame = requestAnimationFrame(scroll);
  }
  function move(e) {
    if (e.pointerId !== event.pointerId) return;
    x = e.clientX; y = e.clientY;
    if (!hint.isConnected) {
      if (Math.hypot(x-event.clientX,y-event.clientY)<6) return;
      row.setPointerCapture(event.pointerId);
      row.classList.add('dq-moving');
      document.body.append(hint);
      timeline.append(preview);
      frame = requestAnimationFrame(scroll);
    }
    paint();
  }
  function finish(e) {
    if (e.pointerId != null && e.pointerId !== event.pointerId) return;
    controller.abort();
    if (!hint.isConnected) return;
    cancelAnimationFrame(frame);
    const drop = e.type === 'pointerup' && row.isConnected && timeline.isConnected;
    if (drop) { x=e.clientX; y=e.clientY; paint(); }
    hint.remove(); preview.remove(); row.classList.remove('dq-moving');
    if (drop && range) scheduleDayItem(item,day,timeString(range[0]),timeString(range[1]));
  }
  window.addEventListener('pointermove',move,options);
  for (const name of ['pointerup','pointercancel','blur']) window.addEventListener(name,finish,options);
  window.addEventListener('keydown',e=>{if(e.key==='Escape') finish(e)},options);
}
if (typeof document !== 'undefined') document.addEventListener('pointerdown',startQueueDrag);

function durationText(minutes) {
  return [minutes >= 60 && Math.floor(minutes/60)+'h', minutes%60 && minutes%60+'m'].filter(Boolean).join(' ') || '0m';
}

// Cada minuto pertence a uma única faixa, mesmo quando há compromissos simultâneos.
export function dayMinutes(blocks) {
  const totals = {block:0, meeting:0, task:0, overlap:0, free:0};
  const changes = [[0,0],[1440,0]];
  for (const item of blocks) {
    const [start,end] = blockRange(item);
    const kind = item.kind === 'task' ? 'task' : item.data?.meet || item.data?.appointmentType === 'reuniao' ? 'meeting' : 'block';
    changes.push([start,1,kind],[end,-1,kind]);
  }
  let last = 0, count = 0;
  const active = {block:0,meeting:0,task:0};
  for (const [time,delta,kind] of changes.sort((a,b)=>a[0]-b[0])) {
    const group = count === 0 ? 'free' : count > 1 ? 'overlap' : Object.keys(active).find(k=>active[k]);
    totals[group] += time-last;
    if (delta) active[kind] += delta;
    count += delta;
    last = time;
  }
  return totals;
}

function daySummary(blocks) {
  const totals = dayMinutes(blocks);
  const parts = [
    ['Outros blocos',totals.block,'#f3a9c7'], ['Reuniões',totals.meeting,'#f4b184'],
    ['Tarefas',totals.task,'#c8d968'], ['Sobreposição',totals.overlap,'#c7baf2'],
    ['Tempo livre',totals.free,'#91c4ec']
  ];
  return `<section class="day-summary" aria-label="Visão diária">
    <div class="ds-kicker">Distribuição das 24 horas</div>
    <h3>Visão <span>diária</span></h3>
    <div class="ds-bar" aria-hidden="true">${parts.filter(([,n])=>n).map(([name,n,color])=>
      `<i style="flex:${n};background:${color}" title="${name} · ${durationText(n)}"></i>`).join('')}</div>
    <dl><div><dt>${icon('clock')}Planejado</dt><dd>${durationText(1440-totals.free)}</dd></div>
      ${parts.map(([name,n,color])=>`<div><dt><i style="background:${color}"></i>${name}</dt><dd>${durationText(n)}</dd></div>`).join('')}
    </dl>
  </section>`;
}

function blockLabel(start,end) {
  const duration = durationText(end-start);
  return hhmm(timeString(start))+'–'+hhmm(timeString(end))+' · '+duration;
}

// Cada grupo de horários simultâneos divide a largura da agenda.
function timelineBlocks(blocks, expanded, day) {
  let group = [], ends = [], html = '';
  function flush() {
    html += group.map(([item,lane]) => timelineBlock(item,expanded,lane,ends.length,day)).join('');
    group = []; ends = [];
  }
  for (const item of blocks) {
    const [start,end] = blockRange(item, day);
    if (group.length && ends.every(t=>t<=start)) flush();
    let lane = ends.findIndex(t=>t<=start);
    if (lane < 0) lane = ends.length;
    ends[lane] = end;
    group.push([item,lane]);
  }
  flush();
  return html;
}

function blockRange(b, day) {
  const start = toM(dget(b, b.kind === 'task' ? 'ganttFrom' : 'start'));
  const end = toM(dget(b, b.kind === 'task' ? 'ganttTo' : 'end'));
  if (b.kind === 'block' && day && day !== b.day) return [0, Math.min(lastMinute, end)];
  return [start, Math.min(lastMinute, end > start ? end : start + 20)];
}

export function adjustBlock(start, end, mode, delta, expanded) {
  const first = expanded ? 0 : NIGHT_END_MINUTES;
  const shift = Math.round(delta / 5) * 5;
  const minDuration = Math.min(15, end - start);
  if (mode === 'start') return [Math.max(first, Math.min(end - minDuration, start + shift)), end];
  if (mode === 'end') return [start, Math.min(lastMinute, Math.max(start + minDuration, end + shift))];
  const move = Math.max(first - start, Math.min(lastMinute - end, shift));
  return [start + move, end + move];
}

function dayBackgroundStyle(item) {
  const color = normalizeHexColor(item.data?.dayBackground);
  if (!color) return '';
  const [r,g,b] = color.slice(1).match(/../g).map(hex => {
    const c = parseInt(hex,16)/255;
    return c <= 0.04045 ? c/12.92 : ((c+0.055)/1.055)**2.4;
  });
  const light = 0.2126*r + 0.7152*g + 0.0722*b;
  return `background-color:${color};color:${light > 0.179 ? '#000' : '#fff'};`;
}

function timelineBlock(b, expanded, lane, lanes, day) {
  const [start, end] = blockRange(b, day);
  const color = blockColor(b);
  const style = (lanes > 1 ? `left:calc(${100*lane/lanes}% + 3px);right:calc(${100*(lanes-lane-1)/lanes}% + 3px);` : '') + (color ? `--block-color:${color};` : '') +
    dayBackgroundStyle(b) + `top:${timelineTop(start, expanded)}%;height:${timelineBlockHeight(start, end, expanded)}%`;
  return `<button type="button" class="tl-b tn-${b.kind === 'task' ? 'task' : esc(b.cat || 'sky')}" style="${style}" data-action="${b.kind === 'task' ? 'day-schedule' : 'edit'}" data-id="${esc(b.id)}" title="Arraste para mover ou ajuste as bordas para mudar a duração">
    <span data-edge="start" aria-hidden="true"></span>
    <b>${dget(b, 'meet') ? icon('users') + ' ' : ''}${esc(b.title)}</b>
    <small>${esc(blockLabel(start,end))}</small>
    <span data-edge="end" aria-hidden="true"></span>
  </button>`;
}

function startBlockDrag(event) {
  const button = event.target.closest?.('.day-tl .tl-b');
  if (!button || !event.isPrimary || event.button !== 0 || button.disabled) return;
  const block = byId(button.dataset.id);
  if (!block || !['task','block'].includes(block.kind)) return;
  const timeline = button.closest('.tl');
  const expanded = !timeline.classList.contains('tl-night-compressed');
  const [start, end] = blockRange(block);
  const mode = event.target.dataset.edge || 'move';
  const origin = event.clientY - timeline.getBoundingClientRect().top;
  const originalStyle = button.style.cssText;
  const label = button.querySelector('small');
  const originalLabel = label.textContent;
  const controller = new AbortController();
  const options = { signal: controller.signal };
  let hint, nextStart = start, nextEnd = end;
  let target, floating;
  function setupDrop() {
    target = button.closest('.day-grid').querySelector('.day-queue.dq-paper');
    const box = target?.getBoundingClientRect();
    if (!box || box.bottom < 150 || box.top > innerHeight - 70) {
      floating = document.createElement('div');
      floating.className = 'dq-return';
      floating.textContent = 'Para Agendar';
      document.body.append(floating);
      target = floating;
    }
    target.classList.add('dq-ready');
  }
  function overQueue(e) {
    if (!target || !e) return false;
    const r = target.getBoundingClientRect();
    return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  }
  button.setPointerCapture(event.pointerId);

  function move(e) {
    if (e.pointerId !== event.pointerId) return;
    const rect = timeline.getBoundingClientRect();
    const offset = e.clientY - rect.top - origin;
    if (!hint) {
      if (Math.hypot(mode === 'move' ? e.clientX-event.clientX : 0, offset) < 5) return;
      if (mode === 'move') setupDrop();
      hint = document.createElement('div');
      hint.className = 'tl-drag-time';
      document.body.append(hint);
      button.classList.add('tl-dragging');
    }
    [nextStart, nextEnd] = adjustBlock(start, end, mode, offset / rect.height * (expanded ? 1440 : VISIBLE_DAY_MINUTES), expanded);
    button.style.top = timelineTop(nextStart, expanded) + '%';
    button.style.height = timelineBlockHeight(nextStart, nextEnd, expanded) + '%';
    const returning = overQueue(e);
    target?.classList.toggle('dq-over', returning);
    label.textContent = blockLabel(nextStart,nextEnd);
    hint.textContent = returning ? 'Solte para remover o horário' : label.textContent;
    hint.style.left = Math.max(8, Math.min(innerWidth - hint.offsetWidth - 8, e.clientX + 12)) + 'px';
    hint.style.top = Math.max(8, e.clientY - 46) + 'px';
  }
  async function finish(commit, e) {
    controller.abort();
    if (!hint) return;
    const returning = commit && overQueue(e);
    target?.classList.remove('dq-ready','dq-over');
    floating?.remove();
    hint.remove();
    button.classList.remove('tl-dragging');
    // A soltura também pode gerar um clique no botão de edição.
    const suppress = e => { e.preventDefault(); e.stopImmediatePropagation(); };
    button.addEventListener('click', suppress, true);
    setTimeout(() => button.removeEventListener('click', suppress, true), 0);
    const restore = () => { button.style.cssText = originalStyle; label.textContent = originalLabel; };
    if (!commit || !button.isConnected) return restore();
    if (!returning) {
      const rect = timeline.getBoundingClientRect();
      if (mode === 'move' && (e.clientX < rect.left || e.clientX > rect.right)) return restore();
      if (nextStart === start && nextEnd === end) return restore();
    }
    button.disabled = true;
    try {
      await patch(block, { data: returning ? unscheduledFields(block) : scheduleFields(block,timeString(nextStart),timeString(nextEnd)) });
      if (returning) {
        S.ui.dayQueue = 'day';
        S.ui.pendingFilter = null;
        toast('Horário removido. Item em Para Agendar.');
      }
      if (button.isConnected) rerender();
    } catch (err) { restore(); fail(err); }
    finally { button.disabled = false; }
  }
  button.addEventListener('pointermove', move, options);
  for (const name of ['pointerup','pointercancel','lostpointercapture']) {
    button.addEventListener(name, e => {
      if (e.pointerId === event.pointerId) finish(name === 'pointerup', e);
    }, options);
  }
  window.addEventListener('blur', () => finish(false), options);
  window.addEventListener('keydown', e => { if (e.key === 'Escape') finish(false); }, options);
}
if (typeof document !== 'undefined') document.addEventListener('pointerdown', startBlockDrag);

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
  const d = S.ui.pday || today(); const x = parseDay(d); const isToday = d === today();
  const bl = blocksOn(d); const ts = tasksDue(d); const open = sortBy(ts.filter(t => t.status !== 'done'), t => (C.PRIO[t.cat] ?? 1) * 1000 - C.carried(t));
  const cycleMarkers = cyclePredictionDates(d, d);
  const pending = open.filter(t=>activeTask(t) && !scheduledTask(t,d) && !(multiDay(t,d) && t.data.ganttFrom));
  pending.push(...items('block').filter(b => b.day === d && !b.data?.start));
  const hasNightBlock = bl.some(b => blockRange(b)[0] < NIGHT_END_MINUTES ||
    (b.kind === 'block' && toM(b.data?.end) > 0 && toM(b.data.end) < blockRange(b)[0]));
  const nightExpanded = hasNightBlock || S.ui.expandNightTimelineDay === d;
  const now = new Date(); const nowM = now.getHours() * 60 + now.getMinutes();
  const addTimeBlockButton = `<button type="button" class="btn sm ghost" data-action="add" data-kind="block" data-preset="${esc(JSON.stringify({ day: d, cat: 'sky', data: { start: '09:00', end: '10:00' } }))}">${icon('plus')} Bloco de tempo</button>`;
  return `<div class="wk-bar"><button class="icon-btn" data-action="day-nav" data-v="-1" aria-label="Dia anterior">${icon('back')}</button><b>${esc(DAYS_LONG[x.getDay()])}, ${x.getDate()} de ${esc(MONTHS_LONG[x.getMonth()])}</b><button class="icon-btn" data-action="day-nav" data-v="1" aria-label="Próximo dia">${icon('fwd')}</button>
    ${label(`Semana ${C.isoWeek(d)}`, 'blue')}${label(`T${C.quarterOf(d)}`, 'butter')}${isToday ? label('Hoje', 'pink') : `<button class="btn sm ghost" data-action="day-nav" data-v="0">Hoje</button>`}<label class="right sr-only" for="day-pick">Ir para uma data</label><input class="input sm day-pick right" id="day-pick" type="date" value="${d}" data-bind="day-pick">${addTimeBlockButton}</div>
  <div class="day-grid">
    <section class="timeline day-tl"><div class="ds-kicker">Horários do dia</div><h3><span>Agenda</span></h3>
      ${cycleMarkers.length ? `<div class="day-cycle-predictions">${cycleMarkers.map(marker => `<span class="day-cycle-prediction ${marker.kind}" title="${esc(marker.label)}">${esc(marker.label)}</span>`).join('')}</div>` : ''}
      ${hasNightBlock ? '' : `<button type="button" class="tl-night-toggle" data-action="timeline-night-toggle" data-day="${d}" aria-expanded="${nightExpanded}">${nightExpanded ? 'Recolher' : 'Mostrar'} horários de 00h a 06h</button>`}
      <div class="tl${nightExpanded ? '' : ' tl-night-compressed'}" style="--rows:${nightExpanded ? TIMELINE_ROWS : COLLAPSED_TIMELINE_ROWS}">${timelineSlots(d, nightExpanded)}
      ${timelineBlocks(bl, nightExpanded, d)}
      ${isToday && nowM >= (nightExpanded ? H0 * 60 : NIGHT_END_MINUTES) && nowM <= H1 * 60 ? `<i class="tl-now" style="top:${timelineTop(nowM, nightExpanded).toFixed(2)}%" aria-hidden="true"></i>` : ''}</div>
      <p class="small muted">Toque em um horário para planejar. Arraste o bloco para mover ou as bordas para ajustar a duração.</p></section>
    <div class="day-side">
      ${dayQueue(d,pending)}
      ${daySummary(bl)}
    </div></div>`;
}
