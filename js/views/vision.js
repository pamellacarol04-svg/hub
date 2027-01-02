// 1 · Vision & Identity: a masonry vision board, the annual theme, core values, anti-goals and a
// manifestation log.  2 · Strategic Planning: the evergreen week (tasks fill in by date, overdue ones
// roll forward), a weekly reset checklist, the 12-week year with an execution score, OKRs with key
// results that add themselves up, and quarterly reviews that start with the quarter's numbers.
import { S, esc, icon, ACTIONS, FORMS, BINDS, rerender, fail, toast, today, addDays, addMonths, parseDay, DAYS, DAYS_LONG, MONTHS, fmtShort, fmtLong, daysBetween, plural, hhmm, money, moneyWhole, round2, sparkle, weekStart, MONTHS_LONG, openModal, closeModal, modalShell } from '../core.js';
import { items, byId, save, saveMany, patch, dget, sortBy, addBtn, LIFE_AREAS, QUARTERS, PLAN_CATEGORY_COLORS, planCategories, SUB_CYCLES, blockColor, normalizeHexColor, PRIORITIES } from '../kinds.js';
import { photosOf, PICK_HOOKS } from '../photos.js';
import { ring } from '../ui.js';
import { GROUPS } from './lightbox.js';
import { D, saveData, card, hubHead, folderTabs, pickTab, emptyNote, photoDrop, masonry, itemsFromFiles, label, meter, sparkleWin, bigWin, seg, pin, twoCol, amt } from './common.js?v=knowledge-library-removed-v1';
import { taskRow } from './home.js?v=home-widget-studio-v38';
import { tabDay } from './planners.js?v=home-widget-studio-v4';
import * as C from '../hub.js';
import { HUB_TABS } from '../hubs.js?v=agenda-gantt9';
import { ganttPage } from './gantt.js?v=agenda-gantt9';
import { cyclePredictionDates } from './cycle.js';

// =====================================================================
// 1 · Vision & Identity
// =====================================================================
const VTABS = [['board', 'Quadro de visão'], ['identity', 'Identidade'], ['manifest', 'Diário de realizações']];
const VISIBLE_VTABS = VTABS.filter(([id]) => !['identity', 'manifest'].includes(id));
PICK_HOOKS.vpin = async (files) => { await itemsFromFiles(files, 'vpin', { cat: S.ui.vArea || 'self' }); toast('Fixado no quadro.'); };
GROUPS.vpin = () => items('vpin').filter(v => !S.ui.vArea || v.cat === S.ui.vArea).flatMap(v => photosOf(v.id));
ACTIONS['v-area'] = (b) => { S.ui.vArea = b.dataset.v || null; rerender(); };
const themeOf = (y = C.year()) => (D().themes || {})[y] || {};
FORMS['theme-save'] = async (f) => { const y = C.year(); try { await saveData({ themes: { ...(D().themes || {}), [y]: { word: f.elements.word.value.trim().slice(0, 40), line: f.elements.line.value.trim().slice(0, 200) } } }); toast('Sua palavra do ano foi definida.'); rerender(); } catch (e) { fail(e); } };
function themeCard() {
  const th = themeOf(); const y = C.year();
  return `<section class="theme-card">${pin()}<span class="kick">${y} · o ano de</span>${th.word ? `<p class="theme-word">${esc(th.word)}</p><p class="theme-line">${esc(th.line || '')}</p>` : '<p class="theme-word muted">sua palavra</p>'}
    <details class="theme-edit"><summary class="small">${th.word ? 'Alterar' : 'Escolha sua palavra'}</summary><form class="inline" data-form="theme-save"><label class="sr-only" for="th-w">Palavra</label><input class="input" id="th-w" name="word" maxlength="40" value="${esc(th.word || '')}" placeholder="Uma palavra, por exemplo: Raízes"><label class="sr-only" for="th-l">Significado</label><input class="input grow" id="th-l" name="line" maxlength="200" value="${esc(th.line || '')}" placeholder="O que ela significa, em uma frase"><button class="btn solid sm">Salvar</button></form></details></section>`;
}
function tabBoard() {
  const a = S.ui.vArea; const pins = sortBy(items('vpin').filter(v => !a || v.cat === a), v => v.created_at, -1);
  return `<div class="board-bar"><div class="chips" role="group" aria-label="Área da vida"><button class="chip" data-action="v-area" data-v="" aria-pressed="${!a}">Tudo</button>${Object.entries(LIFE_AREAS).map(([k, l]) => `<button class="chip" data-action="v-area" data-v="${k}" aria-pressed="${a === k}">${esc(l)}</button>`).join('')}</div></div>
  ${masonry(pins.map(v => ({ p: photosOf(v.id)[0], cap: v.title, id: v.id, sub: LIFE_AREAS[v.cat] || '' })).filter(x => x.p), 'vpin', photoDrop({ hook: 'vpin', label: 'Fixar mais fotos no quadro', sub: 'Vida dos sonhos, viagens e objetivos. Escolha várias de uma vez.', multiple: true, cls: 'm-add' }), 'vboard')}`;
}
function tabIdentity() {
  const vals = sortBy(items('value'), v => v.position || 0); const anti = items('antigoal');
  return `${themeCard()}${twoCol(
    card(`Valores <em>essenciais</em>`, vals.length ? `<ol class="values">${vals.map((v, i) => `<li><span class="v-n">${String(i + 1).padStart(2, '0')}</span><span><button class="link-plain" data-action="edit" data-id="${esc(v.id)}"><b>${esc(v.title)}</b></button><small>${esc(v.body || '')}</small></span></li>`).join('')}</ol>` : emptyNote('Pelo que você se posiciona?'), { cls: 'lined', clip: true }),
    card(`Anti-<em>objetivos</em>`, `<p class="small muted">A vida que você está recusando viver. Tão esclarecedor quanto objetivos.</p>${anti.length ? `<ul class="antis">${anti.map(v => `<li><button class="link-plain" data-action="edit" data-id="${esc(v.id)}"><s>${esc(v.title)}</s></button><small>${esc(v.body || '')}</small></li>`).join('')}</ul>` : emptyNote('O que você não fará?')}`, { cls: 'anti-card', tape: 'pink' }))}`;
}
ACTIONS['man-arrived'] = async (b) => { const x = byId(b.dataset.id); if (!x) return; try { await patch(x, { status: 'arrived', data: { arrived: today() } }); bigWin('Aconteceu. Registre como você se sente.'); rerender(); } catch (e) { fail(e); } };
function tabManifest() {
  const l = sortBy(items('manifest'), x => x.day || '', -1); const calling = l.filter(x => x.status !== 'arrived'); const came = l.filter(x => x.status === 'arrived');
  const row = (x) => `<li class="man ${x.status === 'arrived' ? 'arr' : ''}"><span class="man-d">${x.day ? esc(fmtShort(x.day)) : ''}</span><span class="man-t"><button class="link-plain" data-action="edit" data-id="${esc(x.id)}"><b>${esc(x.title)}</b></button>${x.body ? `<small>${esc(x.body)}</small>` : ''}${x.status === 'arrived' && dget(x, 'arrived') ? `<small class="good">Aconteceu em ${esc(fmtLong(dget(x, 'arrived')))}, ${plural(Math.max(0, daysBetween(x.day, dget(x, 'arrived'))), 'dia')} depois de escrito</small>` : ''}</span>${x.status !== 'arrived' ? `<button class="btn sm" data-action="man-arrived" data-id="${esc(x.id)}">${icon('sparkle')} Aconteceu</button>` : `<span class="hilite hl-butter">Realizado</span>`}</li>`;
  return `${twoCol(card(`Manifestando`, calling.length ? `<ul class="mans">${calling.map(row).join('')}</ul>` : emptyNote('Escreva como se já fosse seu.'), { cls: 'lined', pin: true }),
    card(`Já <em>aconteceu</em>`, came.length ? `<ul class="mans">${came.map(row).join('')}</ul>` : `<p class="small muted">Quando algo que você escreveu acontecer, toque em “Aconteceu”. Ele aparecerá aqui, junto ao tempo que levou.</p>`, { cls: 'arrived-card', tape: 'butter' }))}`;
}
function viewVision(r) {
  const tab = pickTab(VTABS, r.tab);
  const actions = [
    addBtn('vpin', 'Adicionar foto', { cls: 'sm' }),
    ...(tab === 'identity' ? [addBtn('value', 'Valor', { cls: 'sm ghost' }), addBtn('antigoal', 'Anti-objetivo', { cls: 'sm ghost' })] : []),
    ...(tab === 'manifest' ? [addBtn('manifest', 'Escrever', { cls: 'sm', preset: { day: today(), status: 'calling' } })] : []),
  ].join('');
  return `${hubHead(1, 'Quem Estou Me Tornando', 'Visão e <em>Identidade</em>', 'A imagem da vida que você está construindo, os valores que guiam suas escolhas e o que você se recusa a trocar por ela.', actions)}${folderTabs('vision', VISIBLE_VTABS, tab)}<div class="tab-body">${{ board: tabBoard, identity: tabIdentity, manifest: tabManifest }[tab]()}</div>`;
}

// =====================================================================
// 2 · Strategic Planning
// =====================================================================
const PTABS = HUB_TABS.plan;
const DUMP_ZONES = [
  { id: 'inbox', title: 'A pilha', hint: 'Ainda não organizado.', icon: 'listChecks', className: 'inbox' },
  { id: 'now', title: 'Fazer agora', hint: 'Urgente e importante.', icon: 'lightning', className: 'now' },
  { id: 'schedule', title: 'Agendar', hint: 'Importante, mas pode esperar.', icon: 'calendar', className: 'schedule' },
  { id: 'delegate', title: 'Delegar', hint: 'Precisa ser feito por outra pessoa.', icon: 'users', className: 'delegate' },
  { id: 'shiny', title: 'Ideias para depois', hint: 'Interessante, mas não agora.', icon: 'sparkle', className: 'shiny' },
];
const DUMP_TASK_MIME = 'application/x-hub-brain-dump-task';
const clearDumpDropTargets = current => {
  current?.classList.remove('is-drop-target');
  globalThis.document?.querySelectorAll?.('.bd-zone.is-drop-target').forEach(zone => zone.classList.remove('is-drop-target'));
};
document.addEventListener('dragstart', event => {
  const card = event.target.closest?.('.bd-task[draggable="true"]');
  if (!card || !event.dataTransfer) return;
  event.dataTransfer.setData(DUMP_TASK_MIME, card.dataset.id);
  event.dataTransfer.effectAllowed = 'move';
  card.classList.add('is-dragging');
});
document.addEventListener('dragend', event => {
  event.target.closest?.('.bd-task')?.classList.remove('is-dragging');
  clearDumpDropTargets();
});
document.addEventListener('dragover', event => {
  const zone = event.target.closest?.('[data-dump-zone]');
  if (!zone || ![...(event.dataTransfer?.types || [])].includes(DUMP_TASK_MIME)) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = 'move';
  clearDumpDropTargets();
  zone.classList.add('is-drop-target');
});
document.addEventListener('dragleave', event => {
  const zone = event.target.closest?.('[data-dump-zone]');
  if (zone && !zone.contains(event.relatedTarget)) zone.classList.remove('is-drop-target');
});
document.addEventListener('drop', async event => {
  const zone = event.target.closest?.('[data-dump-zone]');
  if (!zone || ![...(event.dataTransfer?.types || [])].includes(DUMP_TASK_MIME)) return;
  event.preventDefault();
  clearDumpDropTargets(zone);
  const id = event.dataTransfer.getData(DUMP_TASK_MIME);
  if (id) await ACTIONS['plan-dump-to']({ dataset: { id, zone: zone.dataset.dumpZone } });
});
document.addEventListener('keydown', function submitBrainDumpOnEnter(event) {
  const textarea = event.target;
  if (!textarea.matches?.('#plan-brain-dump') || event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
  event.preventDefault();
  textarea.form?.requestSubmit();
});
ACTIONS['plan-dump-to'] = async button => {
  const task = byId(button.dataset.id);
  const zone = DUMP_ZONES.some(entry => entry.id === button.dataset.zone) ? button.dataset.zone : null;
  if (!task || task.kind !== 'task' || !dget(task, 'brainDumpZone') || !zone) return;
  if (zone === 'schedule') {
    openModal(modalShell('Quando você vai fazer isso?', `
      <form class="bd-schedule-form" data-form="plan-dump-schedule" data-id="${esc(task.id)}">
        <fieldset class="bd-schedule-options">
          <legend class="sr-only">Escolha uma data</legend>
          <label><input type="radio" name="when" value="tomorrow"><span>Amanhã</span></label>
          <label><input type="radio" name="when" value="three" checked><span>Em 3 dias</span></label>
          <label><input type="radio" name="when" value="week"><span>Próxima semana</span></label>
        </fieldset>
        <label class="field"><span>Dia</span><input class="input" type="date" name="day" value="${esc(addDays(today(), 3))}"></label>
        <footer class="modal-foot"><button type="submit" class="btn solid block">Agendar isso</button></footer>
      </form>
    `), { size: 'narrow' });
    return;
  }
  try {
    await patch(task, {
      ...(zone === 'now' ? { day: S.ui.pday || today(), cat: null } : {}),
      data: {
        brainDumpZone: zone,
        ...(zone === 'now' ? { fixedDate: true } : {}),
      },
    });
    rerender();
  } catch (error) { fail(error); }
};
FORMS['plan-dump-schedule'] = async form => {
  const task = byId(form.dataset.id);
  if (!task) { closeModal(); return; }
  const defaultThreeDays = addDays(today(), 3);
  const selected = form.elements.when.value;
  const customDay = form.elements.day.value;
  const day = selected === 'tomorrow'
    ? addDays(today(), 1)
    : selected === 'week'
      ? addDays(today(), 7)
      : customDay && customDay !== defaultThreeDays
        ? customDay
        : defaultThreeDays;
  try {
    await patch(task, {
      day,
      cat: null,
      data: { brainDumpZone: 'schedule', fixedDate: true },
    });
    closeModal();
    toast('Tarefa agendada.');
    rerender();
  } catch (error) { fail(error); }
};
FORMS['plan-brain-dump'] = async form => {
  const text = form.elements.t.value;
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  if (!lines.length) { toast('Escreva pelo menos uma ideia para despejar.', { error: true }); return; }
  if (lines.length > 100) { toast('Adicione no máximo 100 itens de cada vez.', { error: true }); return; }
  if (lines.some(line => line.length > 300)) { toast('Cada item deve ter até 300 caracteres.', { error: true }); return; }
  try {
    await saveMany(lines.map(title => ({
      kind: 'task', title, cat: 'med', status: 'todo',
      data: { brainDumpZone: 'inbox' },
    })));
    form.reset();
    toast(`${lines.length} ${lines.length === 1 ? 'ideia capturada' : 'ideias capturadas'}.`);
    rerender();
  } catch (error) { fail(error); }
};
function brainDumpTask(task) {
  return `<article class="bd-task ${task.status === 'done' ? 'is-done' : ''}" draggable="true" data-id="${esc(task.id)}" title="Arraste para outra área">
    <input type="checkbox" class="bd-task-done" data-action="task-done" data-id="${esc(task.id)}" ${task.status === 'done' ? 'checked' : ''} aria-label="${task.status === 'done' ? 'Reabrir' : 'Concluir'}: ${esc(task.title)}">
    <button type="button" class="bd-task-title" data-action="edit" data-id="${esc(task.id)}">${esc(task.title)}</button>
    <span class="bd-task-routes" role="group" aria-label="Organizar item">${DUMP_ZONES.filter(target => target.id !== 'inbox').map(target =>
      `<button type="button" class="bd-route bd-route-${target.className}" data-action="plan-dump-to" data-id="${esc(task.id)}" data-zone="${target.id}" aria-label="Mover para ${target.title}" title="${target.title}">${icon(target.icon)}</button>`
    ).join('')}</span>
  </article>`;
}
function tabBrainDump() {
  const tasks = sortBy(items('task').filter(task => DUMP_ZONES.some(zone => zone.id === dget(task, 'brainDumpZone'))), task => task.created_at || '');
  const todayDone = tasks.filter(task => task.status === 'done' && (dget(task, 'doneOn') || task.day) === today()).length;
  const zoneContent = zone => {
    const list = tasks.filter(task => dget(task, 'brainDumpZone') === zone.id);
    return `<section class="bd-zone bd-zone-${zone.className}" data-dump-zone="${zone.id}" aria-label="${esc(zone.title)}">
      <header class="bd-zone-head"><span class="bd-zone-icon">${icon(zone.icon)}</span><h3>${esc(zone.title)}</h3><span class="bd-count">${list.length}</span></header>
      <p class="bd-zone-hint">${esc(zone.hint)}</p>
      <div class="bd-task-list">${list.map(brainDumpTask).join('') || `<p class="bd-empty">${zone.id === 'inbox' ? 'Tudo em dia por aqui. Despeje uma ideia acima.' : 'Nenhum item nesta área ainda.'}</p>`}</div>
    </section>`;
  };
  return `<section class="brain-dump">
    <form class="bd-capture" data-form="plan-brain-dump" autocomplete="off">
      <label class="sr-only" for="plan-brain-dump">Brain Dump</label>
      <textarea class="input" id="plan-brain-dump" name="t" rows="3" maxlength="6000" placeholder="Ligar para o dentista… cancelar aquela assinatura… ideia para um projeto…"></textarea>
      <div class="bd-capture-foot"><span>Enter para enviar · Shift+Enter para nova linha · até 100 itens por envio</span><button class="btn solid">${icon('inbox')} Despejar ideias</button></div>
    </form>
    <div class="bd-overview"><div><span class="script-kicker">a triagem</span><h2>Para onde vai?</h2></div><p>Itens concluídos hoje: <b>${todayDone}</b></p></div>
    <div class="bd-layout">${zoneContent(DUMP_ZONES[0])}<div class="bd-matrix">${DUMP_ZONES.slice(1).map(zoneContent).join('')}</div></div>
  </section>`;
}
ACTIONS['wk-nav'] = (b) => { S.ui.wk = b.dataset.v === '0' ? 0 : (S.ui.wk || 0) + Number(b.dataset.v); rerender(); };
ACTIONS['week-page-nav'] = (b) => {
  const currentDay = today();
  const currentPage = Math.floor(daysBetween(C.weekOf(currentDay), currentDay) / 4);
  S.ui.weekPage = b.dataset.v === '0' ? currentPage : (Number(S.ui.weekPage) || 0) + Number(b.dataset.v);
  rerender();
};
FORMS['week-task'] = async (form) => {
  const title = form.elements.task.value.trim();
  if (!title) return;
  try {
    await save({ kind: 'task', title: title.slice(0, 300), day: form.dataset.day, cat: 'med', status: 'todo', data: { fixedDate: true } });
    form.reset();
    rerender();
  } catch (e) { fail(e); }
};
const weekTaskDate = (task) => task.status === 'done' ? task.day : C.taskDay(task);
ACTIONS['week-priority'] = async (button) => {
  const task = byId(button.dataset.id);
  if (!task || task.kind !== 'task') return;
  try {
    await patch(task, { data: { weekPriority: !dget(task, 'weekPriority') } });
    rerender();
  } catch (e) { fail(e); }
};
ACTIONS['week-task-filter'] = (button) => {
  const { day, v } = button.dataset;
  S.ui.weekPending = { ...S.ui.weekPending, [day]: v === 'pending' };
  rerender();
  document.querySelector(`[data-action="week-task-filter"][data-day="${day}"][aria-pressed="true"]`)?.focus();
};
const calendarMonth = () => (S.ui.calendarMonth || today()).slice(0, 7) + '-01';

ACTIONS['month-calendar-nav'] = button => {
  const step = Number(button.dataset.v);
  S.ui.calendarMonth = step ? addMonths(calendarMonth(), step) : today();
  S.ui.calendarDay = step ? S.ui.calendarMonth : today();
  rerender();
};
ACTIONS['month-calendar-day'] = button => { S.ui.calendarDay = button.dataset.v; rerender(); };
ACTIONS['month-calendar-filter'] = button => { S.ui.calendarFilter = button.dataset.v; rerender(); };
BINDS['month-calendar-jump'] = (input, type) => {
  if (type !== 'change') return;
  const form = input.closest('.mc-jump');
  S.ui.calendarMonth = `${form.querySelector('[name="year"]').value}-${form.querySelector('[name="month"]').value}-01`;
  S.ui.calendarDay = S.ui.calendarMonth;
  rerender();
};

function calendarCharges(accounts, start, end) {
  return accounts.flatMap(item => {
    if (!item.day || item.day > end || !C.subActive(item, start)) return [];
    const frequency = SUB_CYCLES[item.cat] ? item.cat : 'monthly';
    const step = { monthly: 1, quarterly: 3, yearly: 12 }[frequency];
    const anchor = parseDay(item.day);
    const lower = parseDay(start);
    const months = (lower.getFullYear() - anchor.getFullYear()) * 12 + lower.getMonth() - anchor.getMonth();
    let index = Math.max(0, frequency === 'weekly' ? Math.floor(daysBetween(item.day, start) / 7) : Math.floor(months / step));
    const charges = [];
    for (let day = index ? C.recurrenceOccurrenceDate(item.day, frequency, index) : item.day;
      day && day <= end && C.subActive(item, day);
      day = C.recurrenceOccurrenceDate(item.day, frequency, ++index)) {
      if (day >= start) charges.push({ item, day, kind: 'bill' });
    }
    return charges;
  });
}

const chargesBeingSaved = new Set();
ACTIONS['month-calendar-paid'] = async button => {
  const { id, v: day } = button.dataset;
  const bill = byId(id);
  if (bill?.kind !== 'sub' || chargesBeingSaved.has(id) || dget(bill, 'autopay') ||
      !calendarCharges([bill], day, day).length) return;
  chargesBeingSaved.add(id);
  button.disabled = true;
  try {
    const dates = new Set(dget(bill, 'calendarPaidDates') || []);
    if (dates.has(day)) dates.delete(day); else dates.add(day);
    await patch(bill, { data: { calendarPaidDates: [...dates] } });
    rerender();
  } catch (error) {
    fail(error);
  } finally {
    chargesBeingSaved.delete(id);
    button.disabled = false;
  }
};

function calendarAccountRow(item) {
  const date = item.day && parseDay(item.day);
  const auto = dget(item, 'autopay');
  let cycle = SUB_CYCLES[item.cat] || 'Mensal';
  if (date && !Number.isNaN(date.getTime())) {
    if (item.cat === 'yearly') cycle = `Todo ano em ${fmtShort(item.day)}`;
    else if (item.cat === 'weekly') cycle = `Toda semana · ${DAYS_LONG[date.getDay()]}`;
    else cycle = `${item.cat === 'quarterly' ? 'A cada 3 meses' : 'Todo mês'} no dia ${date.getDate()}`;
  }
  const details = [cycle];
  if (item.amount != null && item.amount !== '') details.push(money(item.amount));
  if (auto) details.push('Pagamento automático');
  if (!C.subActive(item)) details.push('Inativa');
  const style = auto ? 'automatic' : item.cat === 'yearly' ? 'annual' : 'standard';
  const glyph = auto ? 'battery' : item.cat === 'yearly' ? 'lightning' : 'wallet';
  return `<li class="mc-upcoming-row mc-account-row mc-account-${style}">
    <span class="mc-row-icon" aria-hidden="true">${icon(glyph)}</span>
    <div class="mc-row-copy"><strong>${esc(item.title)}</strong><small>${esc(details.join(' · '))}</small></div>
    <button class="icon-btn sm" data-action="edit" data-id="${esc(item.id)}" aria-label="Editar ${esc(item.title)}">${icon('edit')}</button>
  </li>`;
}

function calendarUpcomingRow({ item, day, kind }, { selected = false } = {}) {
  const done = kind === 'task' && C.isDone(item);
  const paid = kind === 'bill' && (dget(item, 'calendarPaidDates') || []).includes(day);
  const auto = kind === 'bill' && dget(item, 'autopay');
  const type = kind === 'bill' ? moneyWhole(item.amount) : kind === 'task' ? 'Tarefa' : 'Compromisso';
  const categoryKey = kind === 'task' ? dget(item, 'category') : null;
  const category = categoryKey ? planCategories()[categoryKey] : null;
  const priority = kind === 'task' ? PRIORITIES[item.cat] : null;
  const glyph = kind === 'bill' ? 'wallet' : kind === 'task' ? 'listChecks' : 'calendar';
  const time = kind === 'block' && dget(item, 'start');
  const action = auto
    ? '<span class="mc-autopay">Automático</span>'
    : kind === 'bill'
      ? `<button class="btn sm ghost mc-row-action" data-action="month-calendar-paid" data-id="${esc(item.id)}" data-v="${day}" aria-pressed="${paid}" aria-label="${paid ? 'Desmarcar pagamento de' : 'Marcar como paga:'} ${esc(item.title)}, ${esc(fmtShort(day))}">${paid ? 'Paga' : 'Marcar paga'}</button>`
      : kind === 'task'
        ? `<button class="btn sm ghost mc-row-action" data-action="task-done" data-id="${esc(item.id)}" aria-pressed="${done}" aria-label="${done ? 'Reabrir' : 'Concluir'} ${esc(item.title)}">${icon('check')} ${done ? 'Concluída' : 'Concluir'}</button>`
        : `<button class="btn sm ghost mc-row-action" data-action="edit" data-id="${esc(item.id)}" aria-label="Editar ${esc(item.title)}">${icon('edit')} Editar</button>`;
  return `<li class="mc-upcoming-row mc-kind-${kind}">
    <span class="mc-row-icon" aria-hidden="true">${icon(glyph)}</span>
    <div class="mc-row-copy"><button class="link-plain" data-action="edit" data-id="${esc(item.id)}">${esc(item.title)}</button>
      <small>${kind === 'task'
        ? `${`<time datetime="${day}">${esc(fmtShort(day))}</time>`}${category ? ` · ${esc(category)}` : ''}${priority ? ` · ${esc(priority)}` : ''}`
        : `${selected ? '' : `<time datetime="${day}">${esc(fmtShort(day))}</time> · `}${time ? `${esc(hhmm(time))} · ` : ''}${esc(type)}`}</small>
    </div>${action}
    ${selected && kind !== 'block' ? `<button class="icon-btn sm mc-selected-edit" data-action="edit" data-id="${esc(item.id)}" aria-label="Editar ${esc(item.title)}">${icon('edit')}</button>` : ''}
  </li>`;
}

function tabMonthCalendar() {
  const now = today();
  const first = calendarMonth();
  const limit = addMonths(first, 1);
  const month = parseDay(first);
  const selected = S.ui.calendarDay || now;
  const filter = S.ui.calendarFilter || 'all';
  const gridStart = weekStart(first);
  const weeks = Math.ceil(daysBetween(gridStart, limit) / 7);
  const accounts = items('sub');
  const entries = [
    ...C.tasks().map(item => ({ item, day: C.isDone(item) ? dget(item, 'doneOn') || item.day : C.taskDay(item), kind: 'task' })),
    ...items('block').flatMap(item => {
      const start = item.day;
      const end = dget(item, 'endDay');
      if (!end || end === start) return [{ item, day:start, kind:'block' }];
      const days = [];
      for (let day = start; day <= end; day = addDays(day, 1)) days.push({ item, day, kind:'block' });
      return days;
    }),
    ...calendarCharges(accounts, first, addDays(limit, 13))
  ].filter(entry => entry.day && (filter === 'all' || entry.kind === filter));
  const cycleMarkers = cyclePredictionDates(first, addDays(limit, -1));
  const cycleByDay = new Map();
  cycleMarkers.forEach(marker => {
    if (!cycleByDay.has(marker.day)) cycleByDay.set(marker.day, []);
    cycleByDay.get(marker.day).push(marker);
  });
  const byDay = new Map();
  for (const entry of entries) {
    if (!byDay.has(entry.day)) byDay.set(entry.day, []);
    byDay.get(entry.day).push(entry);
  }
  const isPending = entry => entry.kind !== 'task' || !C.isDone(entry.item);
  const dayEntries = (byDay.get(selected) || []).filter(isPending);
  const agenda = sortBy(entries.filter(entry => entry.day > selected && entry.day <= addDays(selected, 14) && isPending(entry)), entry => entry.day);
  const monthName = `${MONTHS_LONG[month.getMonth()]} ${month.getFullYear()}`;
  const yearStart = Math.min(month.getFullYear(), parseDay(now).getFullYear() - 5);
  const yearEnd = Math.max(month.getFullYear(), parseDay(now).getFullYear() + 10);
  const eventColor = ({ item, kind }) => kind === 'block' ? blockColor(item) || 'var(--t3)' : kind === 'bill' ? 'var(--t4)' : 'var(--t5)';
  const addBill = addBtn('sub', 'Conta recorrente', { cls: 'sm mc-add-bill', preset: { day: selected, cat: 'monthly', status: 'active' } });
  const selectedDate = parseDay(selected);
  const selectedLabel = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][selectedDate.getDay()];
  const dayHeader = `<header class="mc-day-header">
    <span class="mc-day-kicker">${selected === now ? 'Hoje' : 'Dia selecionado'}</span>
    <h3><time datetime="${esc(selected)}">${selectedLabel} ${esc(fmtShort(selected))}</time></h3>
  </header>`;
  return `<section class="mc-page" aria-label="Calendário mensal">
    <div class="mc-toolbar"><div class="mc-nav">
      <button class="icon-btn" data-action="month-calendar-nav" data-v="-1" aria-label="Mês anterior">${icon('back')}</button>
      <h2>${esc(monthName)}</h2>
      <button class="icon-btn" data-action="month-calendar-nav" data-v="1" aria-label="Próximo mês">${icon('fwd')}</button>
      <button class="btn sm ghost" data-action="month-calendar-nav" data-v="0">Hoje</button>
    </div><div class="mc-jump">
      <label><span class="sr-only">Mês</span><select class="input" name="month" data-bind="month-calendar-jump">${MONTHS_LONG.map((name, i) => `<option value="${String(i + 1).padStart(2, '0')}" ${i === month.getMonth() ? 'selected' : ''}>${esc(name)}</option>`).join('')}</select></label>
      <label><span class="sr-only">Ano</span><select class="input" name="year" data-bind="month-calendar-jump">${Array.from({length: yearEnd - yearStart + 1}, (_, i) => yearStart + i).map(year => `<option ${year === month.getFullYear() ? 'selected' : ''}>${year}</option>`).join('')}</select></label>
    </div></div>
    <div class="chips mc-filters" role="group" aria-label="Filtrar calendário">${[['all', 'Tudo'], ['task', 'Tarefas'], ['block', 'Compromissos'], ['bill', 'Contas']].map(([key, label]) => `<button class="chip" data-action="month-calendar-filter" data-v="${key}" aria-pressed="${filter === key}">${label}</button>`).join('')}</div>
    <div class="mc-overview">
    <div class="mc-scroll" tabindex="0" role="region" aria-label="Grade mensal"><table class="mc-grid" aria-label="${esc(monthName)}"><thead><tr>${Array.from({length: 7}, (_, i) => { const dow = parseDay(addDays(gridStart, i)).getDay(); return `<th scope="col" aria-label="${esc(DAYS_LONG[dow])}">${esc(DAYS[dow])}</th>`; }).join('')}</tr></thead>
    <tbody>${Array.from({length: weeks}, (_, week) => `<tr>${Array.from({length: 7}, (_, i) => {
      const day = addDays(gridStart, week * 7 + i);
      if (day < first || day >= limit) return '<td class="mc-outside"></td>';
      const events = byDay.get(day) || [];
      const cycle = cycleByDay.get(day) || [];
      return `<td><button class="mc-day" data-action="month-calendar-day" data-v="${day}" aria-label="${esc(fmtLong(day))}, ${plural(events.length, 'item', 'itens')}" aria-pressed="${selected === day}"${day === now ? ' aria-current="date"' : ''}>
        <b>${parseDay(day).getDate()}</b>${cycle.map(marker => `<i class="mc-cycle-marker ${marker.kind}" title="${esc(marker.label)}" aria-label="${esc(marker.label)}"></i>`).join('')}${events.slice(0, 3).map(entry => `<span class="mc-entry${entry.kind === 'task' && C.isDone(entry.item) ? ' done' : ''}" style="--mc-color:${eventColor(entry)}">${esc(entry.item.title)}</span>`).join('')}${events.length > 3 ? `<small>+${events.length - 3}</small>` : ''}</button></td>`;
    }).join('')}</tr>`).join('')}</tbody></table></div>
    <div class="mc-selected" role="region" aria-label="${esc(fmtLong(selected))}">
      ${card(null, `${dayHeader}<ul class="mc-upcoming mc-agenda-list mc-selected-list">${dayEntries.map(entry => calendarUpcomingRow(entry, { selected: true })).join('') || '<li class="small muted">Nenhum item pendente para este dia.</li>'}</ul><div class="inline mc-add">${addBtn('task', 'Tarefa', { cls: 'sm', preset: { day: selected, data: { fixedDate: true } } })}${addBtn('block', 'Compromisso', { cls: 'sm', preset: { day: selected } })}${addBill}</div>`, { cls: 'mc-day-card' })}
    </div></div>
    <div class="mc-details">
      ${card(null, `<header class="mc-day-header"><h3>Próximos 14 dias</h3></header>${agenda.length ? `<ul class="mc-upcoming mc-agenda-list">${agenda.map(entry => calendarUpcomingRow(entry)).join('')}</ul>` : '<p class="small muted">Nenhum item nos próximos 14 dias.</p>'}`, { cls: 'mc-agenda-card' })}
      ${card(null, `<header class="mc-day-header"><h3>Contas recorrentes</h3></header><ul class="mc-upcoming mc-agenda-list mc-account-list">${accounts.map(calendarAccountRow).join('') || '<li class="small muted">Nenhuma conta recorrente cadastrada.</li>'}</ul><div class="mc-add">${addBill}</div>`)}
    </div>
  </section>`;
}

function tabWeek() {
  const t = today(); const currentWeek = C.weekOf(t); const currentWeekPage = Math.floor(daysBetween(currentWeek, t) / 4); const weekPage = Number(S.ui.weekPage) || 0; const wk = addDays(currentWeek, 4 * weekPage); const days = Array.from({ length: 4 }, (_, i) => addDays(wk, i)); const v = C.velocity(currentWeek);
  const cycleByDay = new Map();
  cyclePredictionDates(wk, addDays(wk, 3)).forEach(marker => {
    if (!cycleByDay.has(marker.day)) cycleByDay.set(marker.day, []);
    cycleByDay.get(marker.day).push(marker);
  });
  const weekdayPalettes = {
    1: ['#C9E64D', '#D3E647'],
    2: ['#FF9E70', '#FF9E62'],
    3: ['#F78CCC', '#FF88E8'],
  };
  const dayTasks = (d) => sortBy(C.tasks().filter(x => weekTaskDate(x) === d), x => (x.status === 'done' ? 9 : 0) + (C.PRIO[x.cat] ?? 1));
  const dayBlocks = (d) => sortBy(items('block').filter(x => x.day === d), x => dget(x, 'start') || '');
  return `<div class="wk-bar"><button class="icon-btn" data-action="week-page-nav" data-v="-1" aria-label="Quatro dias anteriores">${icon('back')}</button><b>${esc(fmtShort(wk))} – ${esc(fmtShort(addDays(wk, 3)))}</b><span class="hilite hl-blue">4 dias · Semana ${C.isoWeek(wk)}</span><button class="icon-btn" data-action="week-page-nav" data-v="1" aria-label="Próximos quatro dias">${icon('fwd')}</button>${weekPage !== currentWeekPage ? `<button class="btn sm ghost" data-action="week-page-nav" data-v="0">Esta semana</button>` : ''}<span class="right small muted">${v.done} de ${plural(v.total, 'tarefa')} concluídas · ${Math.round(v.pct * 100)}%</span></div>
  <p class="small muted evergreen">${icon('repeat')} Planejamento contínuo: esta página sempre acompanha sua semana atual. Tarefas abertas de dias anteriores avançam automaticamente.</p>
  <div class="wk-grid">${days.map(d => {
    const x = parseDay(d); const l = dayTasks(d); const done = l.filter(task => task.status === 'done');
    const total = l.length; const pctDone = total ? Math.round(done.length / total * 100) : 0;
    const weekdayPalette = weekdayPalettes[x.getDay()];
    const configuredColor = normalizeHexColor(D().weekDayHeaderColors?.[x.getDay()]);
    const dayTone = configuredColor || weekdayPalette?.[0] || ['#B980FA', '#C9E64D', '#FF9E70', '#F78CCC', '#7FCDA9', '#92BBF3', '#E6BA59'][x.getDay()];
    const headerColor = configuredColor || weekdayPalette?.[1] || dayTone;
    const blocks = dayBlocks(d); const priorities = l.filter(task => dget(task, 'weekPriority'));
    const pendingOnly = Boolean(S.ui.weekPending?.[d]);
    const dailyTasks = l.filter(task => !dget(task, 'weekPriority'));
    const dailyDone = dailyTasks.filter(task => task.status === 'done').length;
    const visibleTasks = pendingOnly ? dailyTasks.filter(task => task.status !== 'done') : dailyTasks;
    const weekday = DAYS_LONG[x.getDay()].replace(/-feira$/, '');
    return `<section class="wk-day ${d === t ? 'today' : ''} ${d < t ? 'past' : ''}" style="--week-tone:${dayTone};--week-header-color:${headerColor || defaultHeaderColor}">
      <header class="week-day-head"><div class="week-day-heading">${sparkle()}<h2>${esc(weekday)}</h2></div><time datetime="${d}"${d === t ? ' aria-current="date" aria-label="Hoje: ' + esc(fmtShort(d)) + '"' : ''}>${esc(fmtShort(d))}</time></header>
      <div class="week-day-date"><b>${x.getDate()}</b><span>${esc(MONTHS[x.getMonth()])} ${x.getFullYear()}</span>${(cycleByDay.get(d) || []).map(marker => `<span class="week-cycle-prediction ${marker.kind}" title="${esc(marker.label)}"><i class="mc-cycle-marker ${marker.kind}" aria-hidden="true"></i>${marker.kind === 'fertile' ? 'Janela Fértil' : esc(marker.label)}</span>`).join('')}</div>
      <section class="week-day-section week-progress">
        <h3>Progresso diário</h3>
        <div class="week-progress-main">
          ${ring(pctDone / 100, { radius: 27, text: `${pctDone}%`, label: `Progresso diário: ${pctDone}%` })}
          <div><p>${total ? `${done.length} de ${total} ${total === 1 ? 'concluída' : 'concluídas'}` : 'Sem tarefas'}</p>
            ${total ? `<div class="week-task-filters" role="group" aria-label="Filtrar tarefas de ${esc(fmtShort(d))}">
              <button type="button" data-action="week-task-filter" data-day="${d}" data-v="all" aria-pressed="${!pendingOnly}">Todas</button>
              <button type="button" data-action="week-task-filter" data-day="${d}" data-v="pending" aria-pressed="${pendingOnly}">Pendentes</button>
            </div>` : ''}
          </div>
        </div>
      </section>
      <section class="week-day-section"><h3>Prioridades</h3>${priorities.length ? `<ul class="tasks week-priority-list">${priorities.map(task => taskRow(task, { weekPriority: true })).join('')}</ul>` : '<p>Nenhuma prioridade.</p>'}</section>
      <section class="week-day-section week-tasks"><div class="week-section-title"><h3>Tarefas do dia</h3><small>${dailyDone}/${dailyTasks.length}</small></div>${visibleTasks.length ? `<ul class="tasks">${visibleTasks.map(task => taskRow(task, { weekPriority: true })).join('')}</ul>` : `<p>${pendingOnly && dailyTasks.length ? 'Nenhuma tarefa pendente.' : 'Nenhuma tarefa.'}</p>`}
        <form class="week-task-form" data-form="week-task" data-day="${d}" autocomplete="off"><label class="sr-only" for="week-task-${d}">Adicionar tarefa</label><input class="input" id="week-task-${d}" name="task" maxlength="300" placeholder="Adicionar tarefa..."><button class="btn square" aria-label="Adicionar tarefa">${icon('plus')}</button></form>
      </section>
      <section class="week-day-section week-agenda"><h3>Agenda</h3>${blocks.length ? `<ul class="week-blocks">${blocks.map(block => { const start = dget(block, 'start'); const end = dget(block, 'end'); const time = start || end ? `${start ? hhmm(start) : '—'}–${end ? hhmm(end) : '—'}` : 'Horário flexível'; const categoryKey = dget(block, 'category'); const category = planCategories()[categoryKey] || 'Sem categoria'; const categoryColor = normalizeHexColor(D().planCategoryColors?.[categoryKey]) || PLAN_CATEGORY_COLORS[categoryKey]; return `<li><div class="week-block-meta"><span class="week-block-time">${esc(time)}</span><span class="week-block-category"${categoryColor ? ` style="--category-color:${categoryColor}"` : ''}>${esc(category)}</span></div><button class="link-plain" data-action="edit" data-id="${esc(block.id)}">${esc(block.title)}</button></li>`; }).join('')}</ul>` : '<p>Nenhum compromisso.</p>'}<button type="button" class="week-event" data-action="add" data-kind="block" data-preset="${esc(JSON.stringify({ day: d, cat: 'sky', data: { start: '09:00', end: '10:00' } }))}">${icon('plus')}<span>Adicionar à agenda</span></button></section>
    </section>`;
  }).join('')}</div>`;
}
// The 12-week year
const sprintNow = () => { const l = sortBy(items('sprint'), s => s.day || '', -1); return l.find(s => s.day <= today() && daysBetween(s.day, today()) < 84) || l[0] || null; };
const weekIdx = (s, d = today()) => Math.min(11, Math.max(0, Math.floor(daysBetween(s.day, d) / 7)));
ACTIONS['tac-tick'] = async (b) => { const x = byId(b.dataset.id); if (!x) return; const done = { ...(dget(x, 'done') || {}) }; const w = b.dataset.w; done[w] ? delete done[w] : done[w] = true; try { await patch(x, { data: { done } }); rerender(); } catch (e) { fail(e); } };
const weekScore = (s, w) => { const ts = items('tactic').filter(t => t.parent_id === s.id); return ts.length ? ts.filter(t => (dget(t, 'done') || {})[w]).length / ts.length : 0; };
function tabTwelve() {
  const s = sprintNow(); if (!s) return emptyNote('Doze semanas são tempo suficiente para mudar tudo e curto o bastante para manter o senso de urgência.', addBtn('sprint', 'Começar um ano de 12 semanas', { preset: { day: C.weekOf() } }));
  const w = weekIdx(s); const ts = items('tactic').filter(t => t.parent_id === s.id); const goals = dget(s, 'goals') || [];
  const scores = Array.from({ length: 12 }, (_, i) => weekScore(s, i)); const past = scores.slice(0, w + 1); const avg = past.length ? past.reduce((a, b) => a + b, 0) / past.length : 0;
  return `<section class="sprint-head">${label(`Week ${w + 1} of 12`, 'blue')}<h2 class="sprint-t">${esc(s.title)}</h2><p class="small muted">${esc(fmtLong(s.day))} – ${esc(fmtLong(addDays(s.day, 83)))} · ${plural(Math.max(0, 83 - daysBetween(s.day, today())), 'day')} left</p>
    <div class="sprint-goals">${goals.map((g, i) => `<span class="goal-tag"><b>${i + 1}</b>${esc(g)}</span>`).join('')}</div>
    <div class="exec"><span class="kick">Execution score so far</span><b class="num">${Math.round(avg * 100)}%</b><small class="muted">${avg >= .85 ? 'Above 85%: you’ll hit your goals.' : 'Aim for 85% of tactics done each week.'}</small></div>
    <div class="inline"><button class="btn sm ghost" data-action="edit" data-id="${esc(s.id)}">${icon('edit')} Edit</button>${addBtn('tactic', 'Tactic', { cls: 'sm', parent: s.id, preset: { parent_id: s.id } })}${addBtn('sprint', 'New 12 weeks', { cls: 'sm ghost', preset: { day: C.weekOf() } })}</div></section>
  <div class="tw-wrap"><table class="tw"><thead><tr><th scope="col">Tactic</th>${scores.map((_, i) => `<th scope="col" class="${i === w ? 'now' : ''}">W${i + 1}</th>`).join('')}</tr></thead><tbody>
    ${ts.map(t => `<tr><th scope="row"><button class="link-plain" data-action="edit" data-id="${esc(t.id)}">${esc(t.title)}</button>${dget(t, 'goal') ? `<small>${esc(dget(t, 'goal'))}</small>` : ''}</th>${scores.map((_, i) => `<td class="${i === w ? 'now' : ''}"><button class="cell ${(dget(t, 'done') || {})[i] ? 'on' : ''} ${i > w ? 'future' : ''}" data-action="tac-tick" data-id="${esc(t.id)}" data-w="${i}" aria-pressed="${Boolean((dget(t, 'done') || {})[i])}" aria-label="${esc(t.title)}, week ${i + 1}">${icon('check')}</button></td>`).join('')}</tr>`).join('') || `<tr><td colspan="13" class="small muted">Add the weekly tactics that move each goal.</td></tr>`}
    <tr class="score-row"><th scope="row">Score</th>${scores.map((sc, i) => `<td class="${i === w ? 'now' : ''}">${i <= w ? `${Math.round(sc * 100)}%` : ''}</td>`).join('')}</tr></tbody></table></div>`;
}
// OKRs
ACTIONS['okr-q'] = (b) => { S.ui.okrQ = b.dataset.v; rerender(); };
BINDS['kr-cur'] = async (t, type) => { if (type !== 'change') return; const x = byId(t.dataset.id); if (!x) return; const krs = (dget(x, 'krs') || []).map((k, i) => (i === Number(t.dataset.i) ? { ...k, cur: Math.max(0, Number(t.value) || 0) } : k)); try { await patch(x, { data: { krs } }); if (krs.every(k => (Number(k.cur) || 0) >= (Number(k.target) || 1))) bigWin('Objetivo concluído.'); rerender(); } catch (e) { fail(e); } };
export const okrPct = (o) => { const k = dget(o, 'krs') || []; return k.length ? k.reduce((a, x) => a + Math.min(1, (Number(x.cur) || 0) / (Number(x.target) || 1)), 0) / k.length : 0; };
function tabOkr() {
  const y = C.year(); const q = S.ui.okrQ || String(C.quarterOf()); const list = items('objective').filter(o => Number(o.num) === y && String(dget(o, 'q') || '') === q);
  return `<div class="okr-bar">${seg('okr-q', Object.entries(QUARTERS), q, 'Quarter')}<span class="small muted">${y}</span>${addBtn('objective', 'Objective', { cls: 'sm right', preset: { num: y, data: { q } } })}</div>
  ${list.length ? `<div class="okr-grid">${list.map(o => { const p = okrPct(o); return `<article class="okr card">${pin()}<header><span class="kick">${esc(LIFE_AREAS[o.cat] || 'Objective')}</span><h3><button class="link-plain" data-action="edit" data-id="${esc(o.id)}">${esc(o.title)}</button></h3><b class="okr-p num">${Math.round(p * 100)}%</b></header>${meter(p, 'c1')}
    <ul class="krs">${(dget(o, 'krs') || []).map((k, i) => `<li><span>${esc(k.t)}</span><span class="kr-in"><label class="sr-only" for="kr-${esc(o.id)}-${i}">${esc(k.t)} so far</label><input class="input sm num" id="kr-${esc(o.id)}-${i}" type="number" min="0" value="${Number(k.cur) || 0}" data-bind="kr-cur" data-id="${esc(o.id)}" data-i="${i}"><small>/ ${esc(String(k.target))}</small></span>${meter(Math.min(1, (Number(k.cur) || 0) / (Number(k.target) || 1)), 'c4')}</li>`).join('')}</ul></article>`; }).join('')}</div>` : emptyNote(`No objectives for Q${q} yet. One to three is plenty.`)}`;
}
// Quarterly reviews
function qStats(y, q) {
  const a = `${y}-${String((q - 1) * 3 + 1).padStart(2, '0')}-01`; const b = C.quarterEnd(a); const ms = [0, 1, 2].map(i => a.slice(0, 5) + String((q - 1) * 3 + 1 + i).padStart(2, '0'));
  const days = []; for (let d = a; d <= b && d <= today(); d = addDays(d, 1)) days.push(d);
  return { tasks: C.tasks().filter(t => t.status === 'done' && (dget(t, 'doneOn') || t.day || '') >= a && (dget(t, 'doneOn') || t.day || '') <= b).length, habit: days.length ? days.reduce((s, d) => s + C.habitRate(d), 0) / days.length : 0,
    saved: round2(ms.reduce((s, m) => s + C.incomeIn(m) - C.spentIn(m), 0)), deep: Math.round(C.focusMins(C.sessionsIn(a, b).filter(s => s.cat !== 'shallow')) / 60) };
}
function tabQuarter() {
  const y = C.year(); const cq = C.quarterOf();
  return `<div class="q-grid">${[1, 2, 3, 4].map(q => { const r = items('qreview').find(x => Number(x.num) === y && String(x.cat) === String(q)); const st = q <= cq ? qStats(y, q) : null; const col = (k, t) => (dget(r, k) || []).length ? `<h4>${t}</h4><ul>${dget(r, k).map(v => `<li>${esc(v)}</li>`).join('')}</ul>` : '';
    return `<article class="qrev card ${q === cq ? 'now' : ''} ${q > cq ? 'future' : ''}"><header><h3>Q${q} <small>${y}</small></h3>${r && dget(r, 'score') ? `<span class="q-score">${esc(String(dget(r, 'score')))}<small>/10</small></span>` : ''}</header>
      ${st ? `<dl class="q-stats"><div><dt>Tasks done</dt><dd>${st.tasks}</dd></div><div><dt>Habits</dt><dd>${Math.round(st.habit * 100)}%</dd></div><div><dt>Saved</dt><dd>${amt(st.saved)}</dd></div><div><dt>Deep work</dt><dd>${st.deep} h</dd></div></dl>` : `<p class="small muted">Still to come.</p>`}
      ${r ? `${col('wins', 'Wins')}${col('lessons', 'Lessons')}${col('next', 'Next quarter')}<button class="btn sm ghost" data-action="edit" data-id="${esc(r.id)}">${icon('edit')} Edit</button>` : q <= cq ? addBtn('qreview', `Review Q${q}`, { cls: 'sm', preset: { num: y, cat: String(q) } }) : ''}</article>`; }).join('')}</div>`;
}
function viewPlan(r) {
  const tab = pickTab(PTABS, r.tab);
  return `${hubHead(2, 'Estratégia, sem Estresse', 'Planejamento <em>Estratégico</em>', 'Planejadores diário, semanal e mensal, com um espaço para despejar ideias e organizar o que importa.')}${folderTabs('plan', PTABS, tab)}<div class="tab-body">${{ day: tabDay, week: tabWeek, month: tabMonthCalendar, gantt: () => ganttPage('plan'), dump: tabBrainDump, twelve: tabTwelve, okr: tabOkr, review: tabQuarter }[tab]()}</div>`;
}
export const VIEWS_VISION = { vision: viewVision, plan: viewPlan };

