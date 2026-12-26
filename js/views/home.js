import { orbit, drawOrbit } from './orbit.js';
import { minutes, span, at, freeTime, choices } from './day-fit.js';
import { clockPoint, clockArc, agendaClockEvents } from './agenda-clock.js';
// Home: the front page, in the atelier style. The grand vision board in a pinstriped frame with the
// year's word, a big greeting with what's on now and next, the four planners as file folders, Today's focus (meetings and
// the top three), the inbox, the numbers (money in vs out, task velocity, mood)
// and, down the side, money this month, what's coming up, the month on one card, the month's vibe
// photo and an evergreen summary of the day, week, quarter and year.
import { S, $, esc, icon, sparkle, ACTIONS, FORMS, hooks, rerender, fail, toast, today, addDays, parseDay, monthEnd, DAYS_LONG, MONTHS_LONG, MONTHS, daysBetween, firstName, plural, moneyWhole, hhmm, openModal, modalShell, closeModal, confirmButton, DEMO } from '../core.js';
import { items, byId, save, patch, remove, dget, sortBy, addBtn, PRIORITIES, LIFE_AREAS, EXP_CATS } from '../kinds.js';
import { photosOf, PICK_HOOKS, addPhotos, img } from '../photos.js';
import { readClockColors } from '../clock-colors.js';
import { donut, lineChart, groupBars } from '../ui.js';
import { db } from '../data.js';
import { GROUPS } from './lightbox.js';
import { D, saveData, card, hubHead, photoDrop, polaroid, sparkleWin, emptyNote, capture, faces, FACE_WORDS, meter, amt } from './common.js?v=knowledge-library-removed-v1';
import { snapVisionBoardRect, visionBand } from './home-vision-board.js?v=home-vb-fonts-v6';
import { HOME_WIDGET_CATALOG, renderHomeStudioWidgets, renderHomeStudioPanel, bindHomeStudioWindow, refreshHomeStudioCatalogStatus, normalizeHomeStudioPreset } from './home-studio.js?v=home-widgets-caderno-v11';
import * as C from '../hub.js';

// ---------------------------------------------------------------------
// The current vibe: one photo per month (a mood board or a single picture)
// ---------------------------------------------------------------------
const vibeNow = () => sortBy(items('vibe').filter(v => photosOf(v.id).length && String(v.day || '') <= today()), v => v.day || '', -1)[0] || null;
PICK_HOOKS.vibe = async (files) => { try { const ym = today().slice(0, 7); for (const v of items('vibe').filter(v => String(v.day || '').startsWith(ym))) await remove(v.id); const x = await save({ kind: 'vibe', title: '', day: today() }); await addPhotos(x.id, files.slice(0, 1)); toast('A vibe deste mês foi adicionada.'); } catch (e) { fail(e); } };
GROUPS.vibe = () => sortBy(items('vibe'), v => v.day || '', -1).flatMap(v => photosOf(v.id));

/** The month's vibe, as a photo card with a Mac title bar. */
function vibeCard() {
  const v = vibeNow(); const p = v && photosOf(v.id)[0];
  return `<section class="card vibe-card"><header class="card-head"><div class="ch-t"><span class="label">${esc(MONTHS_LONG[parseDay(today()).getMonth()])}</span><h2>A <em>vibe</em> atual</h2></div></header>
    <div class="side-photo ${p ? '' : 'empty'}">${p ? `<button class="pol-open" data-action="photo-view" data-id="${esc(p.id)}" data-group="vibe" aria-label="Abrir foto da vibe">${img(p, { ratio: false, alt: v.title || 'Sua foto da vibe' })}</button>` : photoDrop({ hook: 'vibe', label: 'Adicionar a vibe do mês', sub: 'Um quadro de visão ou uma foto que te inspire' })}
    ${p ? `<label class="cover-btn" data-drop="" data-hook="vibe">${icon('camera')}<span>Alterar</span><input type="file" accept="image/*" class="sr-only" data-bind="photo-pick" data-hook="vibe"></label>` : ''}</div>
    ${v ? `<p class="vibe-cap"><button class="link-plain" data-action="edit" data-id="${esc(v.id)}">${esc(v.title || 'Adicionar legenda')}</button></p>` : ''}</section>`;
}
/** This month on one card. Opens the day planner. */
function calWidget() {
  const d = parseDay(today()); const y = d.getFullYear(), m = d.getMonth(); const first = (new Date(y, m, 1).getDay() + 6) % 7; const n = new Date(y, m + 1, 0).getDate();
  const cells = [...Array(first).fill(''), ...Array.from({ length: n }, (_, i) => i + 1)];
  return `<a class="w-cal card" href="#/plan?tab=day" aria-label="${esc(MONTHS_LONG[m])}: abrir o planejador diário"><span class="label">Este mês</span><b class="wc-m">${esc(MONTHS_LONG[m])} <em>${y}</em></b><div class="wc-g">${['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map(x => `<i>${x}</i>`).join('')}${cells.map(c => `<span class="${c === d.getDate() ? 'on' : ''}">${c}</span>`).join('')}</div></a>`;
}
/** Money this month: in, out and what's left, with the last few things spent. */
function moneyCard() {
  const ym = today().slice(0, 7); const inn = C.incomeIn(); const out = C.spentIn(); const left = inn - out;
  const last = sortBy(items('txn').filter(t => t.status !== 'in' && String(t.day || '').startsWith(ym)), t => t.day || '', -1).slice(0, 3);
  return card(`Dinheiro deste <em>mês</em>`, `<div class="mm-figs"><div><span class="label">Gasto</span><b class="mm-n">${amt(out)}</b></div><div><span class="label">${left >= 0 ? 'Restante' : 'A mais'}</span><b class="mm-n">${amt(Math.abs(left))}</b></div></div>
    ${meter(inn > 0 ? Math.min(1, out / inn) : 0, 'c1', 'Valor gasto em relação às entradas')}
    ${last.length ? `<ul class="mm-last">${last.map(t => `<li>${icon('receipt')}<span>${esc(t.title)}${EXP_CATS[t.cat] && EXP_CATS[t.cat] !== t.title ? ` <small class="muted">${esc(EXP_CATS[t.cat])}</small>` : ''}</span><b class="num">${amt(t.amount)}</b></li>`).join('')}</ul>` : ''}
    <div class="mm-actions"><button class="btn sm" data-action="quick" data-v="txn">${icon('plus')} Gasto</button></div>`, { tone: 't1', cls: 'money-card' });
}
const shortClockTitle = (title) => {
  const text = String(title || 'Compromisso');
  return text.length > 27 ? `${text.slice(0, 26).trimEnd()}…` : text;
};
const agendaClockMessage = (minute, events) => {
  const active = events.find(event => event.end !== null && event.end > event.start && event.start <= minute && event.end > minute);
  if (active) return `Em andamento · ${shortClockTitle(active.t)}`;
  const next = events.find(event => event.start >= minute);
  if (!next) return events.length ? 'Sem próximos horários' : meetingsOn(today()).length ? 'Compromisso sem horário' : 'Dia sem compromissos';
  const remaining = next.start - minute;
  const distance = remaining < 60 ? `${remaining} min` : `${Math.floor(remaining / 60)} h${remaining % 60 ? ` ${remaining % 60} min` : ''}`;
  return `${shortClockTitle(next.t)} · em ${distance}`;
};
const setAgendaClockMessage = (node, message) => {
  if (!node) return;
  node.textContent = message;
  node.setAttribute('title', message);
};
let agendaClockInterval = null;
function updateAgendaClock() {
  const summary=document.querySelector('[data-fit-summary]');
  if(summary)summary.textContent=fitLabel(daySnapshot());
  refreshFit();
  const orbitPanel=document.querySelector('.hub-orbit');
  if(orbitPanel && orbitPanel.dataset.minute!==String(Math.floor(Date.now()/60000))){
    orbitPanel.dataset.minute=String(Math.floor(Date.now()/60000));
    if(orbitPanel.dataset.date===today())drawOrbit(orbitPanel);
  }
  const clocks = [...document.querySelectorAll('[data-agenda-clock], [data-radial-clock]')];
  if (!clocks.length) { clearInterval(agendaClockInterval); agendaClockInterval = null; return; }
  if (clocks.some(clock => clock.dataset.day !== today())) { rerender(); return; }
  const now = new Date();
  const minute = now.getHours() * 60 + now.getMinutes();
  const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  for (const clock of clocks) {
    const timeNode = clock.querySelector('[data-clock-time]');
    const messageNode = clock.querySelector('[data-clock-message]');
    if (timeNode) timeNode.textContent = time;
    if (messageNode) setAgendaClockMessage(messageNode, agendaClockMessage(minute, agendaClockEvents()));
    clock.querySelectorAll('[data-clock-minute]').forEach(dot => {
      dot.classList.toggle('is-past', Number(dot.dataset.clockMinute) <= minute);
    });
    const hand = clock.querySelector('[data-radial-hand]');
    if (hand) hand.setAttribute('transform', `rotate(${minute / 4 - 90} 120 120)`);
  }
}
hooks.after.push(() => {
  clearInterval(agendaClockInterval);
  agendaClockInterval = document.querySelector('[data-agenda-clock], [data-radial-clock]') ? setInterval(updateAgendaClock, 30_000) : null;
  if (agendaClockInterval) updateAgendaClock();
});
let guideTimer;
let suppressedLayoutClick = null;
let suppressedLayoutClickTimer;
let pendingShiftSelectionId = null;
const DEFAULT_HOME_LAYOUT_PREFERENCES = {
  smartGuides: true,
  snapping: true,
  spacing: true,
  ghost: true,
  collision: true,
  grid: 'none',
  gridStep: 16,
  gridOpacity: 0.35,
  gridColumns: 12,
  gridSnap: false,
  rulers: false,
  coordinates: false,
  snapTolerance: 6,
  marginGuides: true,
  customGuides: [],
};
export function normalizeLayoutPreferences(saved = {}) {
  const guides = Array.isArray(saved.customGuides) ? saved.customGuides
    .filter(guide => guide && ['x', 'y'].includes(guide.axis) && Number.isFinite(guide.position))
    .map(guide => ({
      id: String(guide.id || ''),
      axis: guide.axis,
      position: Math.max(0, guide.position),
      locked: Boolean(guide.locked),
    })) : [];
  return {
    ...DEFAULT_HOME_LAYOUT_PREFERENCES,
    ...saved,
    grid: ['none', 'dots', 'columns'].includes(saved.grid) ? saved.grid : 'none',
    gridStep: [4, 8, 16, 24].includes(Number(saved.gridStep)) ? Number(saved.gridStep) : 16,
    gridOpacity: Math.max(0.1, Math.min(0.8, Number(saved.gridOpacity) || 0.35)),
    gridColumns: Math.max(4, Math.min(24, Math.round(Number(saved.gridColumns) || 12))),
    snapTolerance: Math.max(4, Math.min(12, Math.round(Number(saved.snapTolerance) || 6))),
    customGuides: guides,
  };
}
const homeLayoutPreferences = () => normalizeLayoutPreferences(D().homeLayoutEditor || {});
const saveHomeLayoutPreferences = async changes => {
  const next = { ...homeLayoutPreferences(), ...changes };
  await saveData({ homeLayoutEditor: next });
  return next;
};
const homeLayoutControllers = new Map();
let homeLayoutResizeObserver = null;
function homeWidgetMinimumHeight(block) {
  if (block.dataset.homeStudioType === 'study-activity') return 120;
  if (block.dataset.homeStudioType === 'knowledge-graph') return 200;
  return block.hasAttribute('data-home-studio-widget') ? 96 : 36;
}

export function bindHomeLayoutPropertiesPosition(panel) {
  const handle = panel.querySelector('.home-layout-properties-handle');
  function place(x, y) {
    const margin = 8;
    const left = Math.max(margin, Math.min(x, document.documentElement.clientWidth - panel.offsetWidth - margin));
    const top = Math.max(margin, Math.min(y, document.documentElement.clientHeight - panel.offsetHeight - margin));
    panel.style.left = `${left}px`;
    panel.style.top = `${top}px`;
    panel.style.right = 'auto';
    S.ui.homeLayoutPropertiesPosition = { left, top };
  }

  const saved = S.ui.homeLayoutPropertiesPosition;
  if (saved) place(saved.left, saved.top);
  let drag;
  handle.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    const { left, top } = panel.getBoundingClientRect();
    drag = { id: event.pointerId, x: event.clientX - left, y: event.clientY - top };
    handle.setPointerCapture(event.pointerId);
  });
  handle.addEventListener('pointermove', event => {
    if (drag?.id === event.pointerId) place(event.clientX - drag.x, event.clientY - drag.y);
  });
  handle.addEventListener('lostpointercapture', () => { drag = null; });
  handle.addEventListener('keydown', event => {
    const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!direction) return;
    event.preventDefault();
    const step = event.shiftKey ? 32 : 8;
    const { left, top } = panel.getBoundingClientRect();
    place(left + direction[0] * step, top + direction[1] * step);
  });
}

function renderHomeLayoutProperties(main, layouts) {
  updateHomeLayoutOrganizeMenu(main, layouts);
  main.querySelector('.home-layout-properties')?.remove();
  const ids = S.ui.homeLayoutSelectedIds || [];
  const id = S.ui.homeLayoutSelectedId || ids[0];
  const controller = homeLayoutControllers.get(id);
  const block = controller?.element;
  if (!block || !controller) return;
  const bounds = main.getBoundingClientRect();
  const rect = block.getBoundingClientRect();
  const layout = layouts[id] || {};
  const state = controller.getState();
  const panel = document.createElement('aside');
  panel.className = 'home-layout-properties';
  panel.setAttribute('aria-label', 'Propriedades do bloco selecionado');
  panel.innerHTML = `<button type="button" class="home-layout-properties-handle" aria-label="Mover janela de propriedades" title="Arraste ou use as setas para mover a janela"><b>${esc(block.dataset.homeLayoutLabel || block.dataset.homeLayoutId)}</b><span aria-hidden="true">⠿</span></button>
    <label>X <input type="number" step="1" data-layout-coordinate="x" value="${Math.round(rect.left - bounds.left)}"></label>
    <label>Y <input type="number" step="1" data-layout-coordinate="y" value="${Math.round(rect.top - bounds.top)}"></label>
    <label>Largura <input type="number" min="125" step="1" data-layout-coordinate="width" value="${Math.round(state.width)}"></label>
    <label>Altura <input type="number" min="${homeWidgetMinimumHeight(block)}" step="1" data-layout-coordinate="height" value="${Math.round(state.height)}"></label>
    <button type="button" class="btn sm" data-layout-tool="lock">${layout.locked ? 'Desbloquear' : 'Bloquear'}</button>
    <button type="button" class="btn sm" data-layout-tool="lock-x">${layout.lockX ? 'Desbloquear X' : 'Bloquear X'}</button>
    <button type="button" class="btn sm" data-layout-tool="lock-y">${layout.lockY ? 'Desbloquear Y' : 'Bloquear Y'}</button>
    <button type="button" class="btn sm" data-layout-tool="remove">${layout.hidden ? 'Adicionar ao layout' : 'Excluir do layout'}</button>`;
  const handlePanelAction = event => {
    const tool = event.target.closest('[data-layout-tool]');
    if (tool) {
      runHomeLayoutTool(tool.dataset.layoutTool, main, layouts);
      return true;
    }
    const input = event.target.closest('[data-layout-coordinate]');
    const controller = homeLayoutControllers.get(id);
    if (!input || !controller) return false;
    const before = captureHomeLayoutState();
    const state = controller.getState();
    const currentRect = block.getBoundingClientRect();
    const currentX = currentRect.left - main.getBoundingClientRect().left;
    const currentY = currentRect.top - main.getBoundingClientRect().top;
    const value = Number(input.value);
    if (!Number.isFinite(value)) return true;
    if (input.dataset.layoutCoordinate === 'x') controller.move(state.x + value - currentX, state.y);
    else if (input.dataset.layoutCoordinate === 'y') controller.move(state.x, state.y + value - currentY);
    else if (input.dataset.layoutCoordinate === 'width') controller.resize(value, state.height);
    else controller.resize(state.width, value);
    controller.save();
    renderHomeLayoutProperties(main, layouts);
    recordHomeLayoutHistory(before);
    return true;
  };
  panel.addEventListener('change', handlePanelAction);
  panel.addEventListener('click', event => {
    if (event.target.closest('[data-layout-tool]')) handlePanelAction(event);
  });
  main.append(panel);
  bindHomeLayoutPropertiesPosition(panel);
}
function renderHomeLayoutRulers(main, enabled) {
  main.querySelector('.home-layout-rulers')?.remove();
  if (!enabled) return;
  const bounds = main.getBoundingClientRect();
  const rulers = document.createElement('div');
  rulers.className = 'home-layout-rulers';
  rulers.setAttribute('aria-hidden', 'true');
  const horizontal = document.createElement('div');
  const vertical = document.createElement('div');
  horizontal.className = 'layout-ruler-x';
  vertical.className = 'layout-ruler-y';
  const addTicks = (ruler, extent, axis) => {
    for (let position = 0; position <= extent; position += 10) {
      const major = position % 50 === 0;
      const tick = document.createElement('span');
      tick.className = `layout-ruler-tick${major ? ' is-major' : ''}`;
      tick.style[axis === 'x' ? 'left' : 'top'] = position + 'px';
      if (axis === 'x' && major) {
        const label = document.createElement('b');
        label.textContent = String(position);
        tick.append(label);
      }
      ruler.append(tick);
    }
  };
  addTicks(horizontal, bounds.width, 'x');
  addTicks(vertical, bounds.height, 'y');
  rulers.append(horizontal, vertical);
  main.append(rulers);
}
function renderCustomLayoutGuides(main, preferences, read = homeLayoutPreferences, save = saveHomeLayoutPreferences) {
  main.querySelector('.home-layout-custom-guides')?.remove();
  if (!preferences.customGuides.length) return;
  const layer = document.createElement('div');
  layer.className = 'home-layout-custom-guides';
  for (const guide of preferences.customGuides) {
    const item = document.createElement('div');
    item.className = `home-layout-custom-guide is-${guide.axis}${guide.locked ? ' is-locked' : ''}`;
    const extent = guide.axis === 'x' ? main.clientWidth : main.clientHeight;
    guide.position = Math.min(extent, guide.position);
    item.style[guide.axis === 'x' ? 'left' : 'top'] = guide.position + 'px';
    const handle = document.createElement('button');
    handle.type = 'button';
    handle.className = 'layout-custom-guide-handle';
    handle.setAttribute('aria-label', `Mover guia ${guide.axis === 'x' ? 'vertical' : 'horizontal'}`);
    handle.disabled = guide.locked;
    let start = 0;
    let isDragging = false;
    handle.addEventListener('pointerdown', event => {
      if (guide.locked || event.button !== 0 || activeLayoutCancel) return;
      start = guide.position;
      isDragging = true;
      handle.setPointerCapture(event.pointerId);
      event.preventDefault();
      activeLayoutCancel = () => {
        isDragging = false;
        guide.position = start;
        item.style[guide.axis === 'x' ? 'left' : 'top'] = guide.position + 'px';
        if (handle.hasPointerCapture(event.pointerId)) handle.releasePointerCapture(event.pointerId);
        activeLayoutCancel = null;
      };
    });
    handle.addEventListener('pointermove', event => {
      if (!isDragging) return;
      const bounds = main.getBoundingClientRect();
      guide.position = Math.max(0, Math.round((guide.axis === 'x' ? event.clientX - bounds.left : event.clientY - bounds.top)));
      item.style[guide.axis === 'x' ? 'left' : 'top'] = guide.position + 'px';
    });
    const persist = async event => {
      if (!isDragging) return;
      isDragging = false;
      if (handle.hasPointerCapture(event.pointerId)) handle.releasePointerCapture(event.pointerId);
      activeLayoutCancel = null;
      if (event.type === 'pointercancel') {
        guide.position = start;
        item.style[guide.axis === 'x' ? 'left' : 'top'] = guide.position + 'px';
        return;
      }
      if (guide.position === start) return;
      try { await save({ customGuides: preferences.customGuides }); } catch (error) { fail(error); }
    };
    handle.addEventListener('pointerup', persist);
    handle.addEventListener('pointercancel', persist);
    const controls = document.createElement('div');
    controls.className = 'layout-custom-guide-controls';
    controls.innerHTML = `<button type="button" data-layout-guide="${esc(guide.id)}" data-guide-action="lock" aria-label="${guide.locked ? 'Desbloquear' : 'Bloquear'} guia">${guide.locked ? '▣' : '□'}</button><button type="button" data-layout-guide="${esc(guide.id)}" data-guide-action="delete" aria-label="Excluir guia">×</button>`;
    controls.addEventListener('click', async event => {
      const button = event.target.closest('[data-guide-action]');
      const current = read();
      const target = current.customGuides.find(item => item.id === button?.dataset.layoutGuide);
      if (!target) return;
      if (button.dataset.guideAction === 'delete') current.customGuides = current.customGuides.filter(item => item !== target);
      else target.locked = !target.locked;
      try {
        await save({ customGuides: current.customGuides });
        renderCustomLayoutGuides(main, read(), read, save);
      } catch (error) { fail(error); }
    });
    item.append(handle, controls);
    layer.append(item);
  }
  main.append(layer);
}
function homeLayoutColumnMetrics(width, count) {
  const gutter = Math.min(16, width / (count * 4));
  const columnWidth = Math.max(0, (width - gutter * (count + 1)) / count);
  return { gutter, columnWidth, track: columnWidth + gutter };
}
function applyHomeLayoutGridStyle(main, preferences) {
  const { gutter, columnWidth, track } = homeLayoutColumnMetrics(main.clientWidth, preferences.gridColumns);
  main.style.setProperty('--layout-grid-step', preferences.gridStep + 'px');
  main.style.setProperty('--layout-grid-opacity', String(preferences.gridOpacity));
  main.style.setProperty('--layout-grid-columns', String(preferences.gridColumns));
  main.style.setProperty('--layout-column-width', `${columnWidth}px`);
  main.style.setProperty('--layout-column-gutter', `${gutter}px`);
  main.style.setProperty('--layout-column-track', `${track}px`);
}
export function homeLayoutSnapOptions(main, preferences, mode = 'move') {
  const { gutter, columnWidth, track } = homeLayoutColumnMetrics(main.clientWidth, preferences.gridColumns);
  const columnGuides = preferences.snapping && preferences.gridSnap && preferences.grid === 'columns'
    ? Array.from({ length: preferences.gridColumns }, (_, index) => {
      const left = gutter + index * track;
      return [{ axis: 'x', position: left }, { axis: 'x', position: left + columnWidth }];
    }).flat()
    : [];
  return {
    mode,
    canvasWidth: main.clientWidth,
    canvasHeight: main.clientHeight,
    threshold: preferences.snapping ? preferences.snapTolerance : 0,
    margin: preferences.marginGuides ? 16 : 0,
    gridSize: preferences.gridStep,
    snapToGrid: preferences.snapping && preferences.gridSnap && preferences.grid !== 'columns',
    customGuides: [...preferences.customGuides, ...columnGuides],
  };
}
export function renderLayoutOrganizeControls() {
  return `      <small>Shift + clique para selecionar mais blocos. Para distribuir, selecione pelo menos 3.</small>
      <button type="button" data-layout-tool="align-left" title="Alinhar à esquerda">Alinhar à esquerda</button>
      <button type="button" data-layout-tool="align-center" title="Centralizar horizontalmente">Centralizar horizontalmente</button>
      <button type="button" data-layout-tool="align-right" title="Alinhar à direita">Alinhar à direita</button>
      <button type="button" data-layout-tool="align-top" title="Alinhar ao topo">Alinhar ao topo</button>
      <button type="button" data-layout-tool="align-middle" title="Centralizar verticalmente">Centralizar verticalmente</button>
      <button type="button" data-layout-tool="align-bottom" title="Alinhar à base">Alinhar à base</button>
      <button type="button" data-layout-tool="distribute-x" title="Distribuir horizontalmente">Distribuir horizontalmente</button>
      <button type="button" data-layout-tool="distribute-y" title="Distribuir verticalmente">Distribuir verticalmente</button>
      <button type="button" data-layout-tool="group" title="Agrupar ou desagrupar">Agrupar</button>
`;
}
export function renderLayoutPreferences(preferences) {
  return `    ${[['smartGuides', 'Guias'], ['snapping', 'Encaixe'], ['spacing', 'Espaçamentos'], ['ghost', 'Prévia'], ['collision', 'Colisão'], ['rulers', 'Réguas'], ['coordinates', 'Coordenadas']].map(([key, label]) => `<button type="button" data-layout-toggle="${key}" aria-pressed="${preferences[key]}" title="${label}">${label}</button>`).join('')}
    <label class="layout-grid-control">Grade <select data-layout-preference="grid"><option value="none" ${preferences.grid === 'none' ? 'selected' : ''}>Nenhuma</option><option value="dots" ${preferences.grid === 'dots' ? 'selected' : ''}>Pontos</option><option value="columns" ${preferences.grid === 'columns' ? 'selected' : ''}>Colunas</option></select></label>
    <details name="home-layout-menu"><summary>Configurações</summary><div class="layout-settings-menu">
      <label>Encaixe (4–12 px) <input type="number" min="4" max="12" step="1" value="${preferences.snapTolerance}" data-layout-preference="snapTolerance"></label>
      <label>Passo <select data-layout-preference="gridStep">${[4, 8, 16, 24].map(value => `<option value="${value}" ${preferences.gridStep === value ? 'selected' : ''}>${value} px</option>`).join('')}</select></label>
      <label>Opacidade <input type="range" min="0.1" max="0.8" step="0.05" value="${preferences.gridOpacity}" data-layout-preference="gridOpacity"></label>
      <label>Colunas <input type="number" min="4" max="24" value="${preferences.gridColumns}" data-layout-preference="gridColumns"></label>
      <label><input type="checkbox" data-layout-preference="gridSnap" ${preferences.gridSnap ? 'checked' : ''}> Encaixar na grade</label>
      <button type="button" data-layout-tool="add-guide" data-axis="x">+ Guia vertical</button>
      <button type="button" data-layout-tool="add-guide" data-axis="y">+ Guia horizontal</button>
    </div></details>
`;
}
function renderHomeLayoutTools(main, layouts) {
  const preferences = homeLayoutPreferences();
  const toolbar = document.createElement('section');
  toolbar.className = 'home-layout-toolbar';
  toolbar.setAttribute('aria-label', 'Ferramentas de edição do layout');
  toolbar.innerHTML = `<div class="layout-tool-row" role="toolbar" aria-label="Ferramentas de layout">
    ${renderLayoutPreferences(preferences)}
    <details name="home-layout-menu"><summary>Organizar</summary><div class="layout-settings-menu">
      ${renderLayoutOrganizeControls()}
    </div></details>
    <button type="button" data-action="home-layout-undo" ${homeLayoutHistoryIndex ? '' : 'disabled'} title="Desfazer">↶</button>
    <button type="button" data-action="home-layout-redo" ${homeLayoutHistoryIndex < homeLayoutHistory.length ? '' : 'disabled'} title="Refazer">↷</button>
    <button type="button" data-action="home-layout-cancel">Cancelar</button>
    <button type="button" data-action="home-layout-save">Salvar</button>
  </div>`;
  bindLayoutPreferences(toolbar, main, homeLayoutPreferences, saveHomeLayoutPreferences);
  toolbar.addEventListener('click', event=>{
    const tool=event.target.closest('[data-layout-tool]');
    if(tool&&tool.dataset.layoutTool!=='add-guide')runHomeLayoutTool(tool.dataset.layoutTool,main,layouts);
  });
  main.querySelector('.home-layout-toolbar')?.remove();
  main.append(toolbar);
  renderHomeLayoutRulers(main, preferences.rulers);
  renderCustomLayoutGuides(main, preferences);
  renderHomeLayoutProperties(main, layouts);
}
export function bindLayoutPreferences(toolbar, main, read, save) {
  toolbar.addEventListener('click', async event => {
    const toggle = event.target.closest('[data-layout-toggle]');
    if (toggle) {
      try {
        await save({ [toggle.dataset.layoutToggle]: toggle.getAttribute('aria-pressed') !== 'true' });
        toggle.setAttribute('aria-pressed', String(read()[toggle.dataset.layoutToggle]));
        applyLayoutPreferences(main, read, save);
      } catch (error) { fail(error); }
      return;
    }
    const guideAction = event.target.closest('[data-guide-action]');
    if (guideAction) {
      const current = read();
      const guide = current.customGuides.find(item => item.id === guideAction.dataset.layoutGuide);
      if (!guide) return;
      if (guideAction.dataset.guideAction === 'delete') current.customGuides = current.customGuides.filter(item => item !== guide);
      else guide.locked = !guide.locked;
      try {
        await save({ customGuides: current.customGuides });
        renderCustomLayoutGuides(main, read(), read, save);
      } catch (error) { fail(error); }
      return;
    }
    const tool = event.target.closest('[data-layout-tool]');
    if (!tool) return;
    if (tool.dataset.layoutTool === 'add-guide') {
      const bounds = main.getBoundingClientRect();
      const axis = tool.dataset.axis;
      const customGuides = [...read().customGuides, {
        id: `${Date.now()}-${axis}`,
        axis,
        position: Math.round((axis === 'x' ? bounds.width : bounds.height) / 2),
        locked: false,
      }];
      try {
        await save({ customGuides });
        renderCustomLayoutGuides(main, read(), read, save);
      } catch (error) { fail(error); }
      return;
    }
  });
  toolbar.addEventListener('change', async event => {
    const input = event.target.closest('[data-layout-preference]');
    if (!input) return;
    const key = input.dataset.layoutPreference;
    const value = input.type === 'checkbox' ? input.checked
      : input.type === 'range' || input.type === 'number' || key === 'snapTolerance' || key === 'gridStep'
        ? Number(input.value) : input.value;
    try {
      await save({ [key]: value });
      const normalized = read()[key];
      if (input.type === 'checkbox') input.checked = normalized;
      else input.value = normalized;
      applyLayoutPreferences(main, read, save);
    } catch (error) { fail(error); }
  });
}
export function applyLayoutPreferences(main, read = homeLayoutPreferences, save = saveHomeLayoutPreferences) {
  const preferences = read();
  main.dataset.layoutGrid = preferences.grid;
  applyHomeLayoutGridStyle(main, preferences);
  renderHomeLayoutRulers(main, preferences.rulers);
  renderCustomLayoutGuides(main, preferences, read, save);
}
function selectedHomeLayoutControllers(main) {
  const ids = [...new Set(S.ui.homeLayoutSelectedIds || [S.ui.homeLayoutSelectedId].filter(Boolean))];
  return ids.map(id => homeLayoutControllers.get(id)).filter(controller => controller
    && !ids.some(parentId => parentId !== controller.id
      && homeLayoutControllers.get(parentId)?.element.contains(controller.element)));
}
function selectedHomeLayoutGroup(selected, layouts) {
  const groupId = layouts[selected[0]?.id]?.groupId;
  return groupId && selected.every(controller => layouts[controller.id]?.groupId === groupId)
    ? groupId : null;
}
function updateHomeLayoutOrganizeMenu(main, layouts) {
  const selected = selectedHomeLayoutControllers(main);
  const groupId = selectedHomeLayoutGroup(selected, layouts);
  for (const button of main.querySelectorAll('.home-layout-toolbar [data-layout-tool]')) {
    const tool = button.dataset.layoutTool;
    if (tool.startsWith('align-')) button.disabled = selected.length < 2;
    if (tool.startsWith('distribute-')) button.disabled = selected.length < 3;
    if (tool === 'group') {
      button.disabled = selected.length < 2 && !groupId;
      button.textContent = groupId ? 'Desagrupar' : 'Agrupar';
    }
  }
}
function setHomeBlockVisibility(block, layouts, hidden) {
  const id = block.dataset.homeLayoutId;
  layouts[id] = { ...layouts[id], hidden };
  block.hidden = hidden;
  block.classList.toggle('is-home-widget-hidden', hidden);
  refreshHomeStudioCatalogStatus(block.closest('main'));
  homeWidgetLayoutsDirty = true;
}

function addHomeBlockVisibilityControl(block, main) {
  if (!S.ui.editHomeLayout || block.hasAttribute('data-home-studio-widget')) return;
  const current = readHomeWidgetLayouts()[block.dataset.homeLayoutId];
  if (current?.hidden) return;
  const label = block.dataset.homeLayoutLabel;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'home-block-visibility';
  const update = () => {
    const hidden = readHomeWidgetLayouts()[block.dataset.homeLayoutId]?.hidden;
    const action = hidden ? 'Mostrar no layout' : 'Retirar do layout';
    button.title = action;
    button.setAttribute('aria-label', `${action}: ${label}`);
    button.innerHTML = icon(hidden ? 'plus' : 'trash');
  };
  button.addEventListener('click', () => {
    const before = captureHomeLayoutState();
    const layouts = readHomeWidgetLayouts();
    setHomeBlockVisibility(block, layouts, !layouts[block.dataset.homeLayoutId]?.hidden);
    update();
    renderHomeLayoutProperties(main, layouts);
    recordHomeLayoutHistory(before);
  });
  update();
  block.append(button);
}

function runHomeLayoutTool(tool, main, layouts) {
  const selected = selectedHomeLayoutControllers(main);
  if (!selected.length) return;
  const before = captureHomeLayoutState();
  if (tool === 'remove') {
    for (const controller of selected) setHomeBlockVisibility(controller.element, layouts, true);
    for (const controller of selected) controller.element.querySelector(':scope > .home-block-visibility')?.remove();
    renderHomeLayoutProperties(main, layouts);
    recordHomeLayoutHistory(before);
    return;
  }
  if (['lock', 'lock-x', 'lock-y', 'visibility'].includes(tool)) {
    const key = tool === 'lock' ? 'locked' : tool === 'lock-x' ? 'lockX' : tool === 'lock-y' ? 'lockY' : 'hidden';
    const shouldLock = selected.some(controller => !layouts[controller.id]?.[key]);
    for (const controller of selected) {
      const current = layouts[controller.id] || {};
      if (key === 'hidden') {
        setHomeBlockVisibility(controller.element, layouts, shouldLock);
        controller.element.querySelector(':scope > .home-block-visibility')?.remove();
        addHomeBlockVisibilityControl(controller.element, main);
      } else {
        layouts[controller.id] = { ...current, [key]: shouldLock };
      }
    }
    homeWidgetLayoutsDirty = true;
    renderHomeLayoutProperties(main, layouts);
    recordHomeLayoutHistory(before);
    return;
  }
  if (tool === 'group') {
    const existingGroup = selectedHomeLayoutGroup(selected, layouts);
    if (!existingGroup && selected.length < 2) return;
    const ids = existingGroup
      ? Object.keys(layouts).filter(id => layouts[id]?.groupId === existingGroup)
      : selected.map(controller => controller.id);
    const groupId = existingGroup ? null : `group-${Date.now()}`;
    for (const id of ids) {
      const current = { ...(layouts[id] || {}) };
      if (groupId) current.groupId = groupId;
      else delete current.groupId;
      layouts[id] = current;
    }
    homeWidgetLayoutsDirty = true;
    recordHomeLayoutHistory(before);
    updateHomeLayoutOrganizeMenu(main, layouts);
    return;
  }
  if (selected.length < 2) return;
  if (!tool.startsWith('align-') && !tool.startsWith('distribute-')) return;
  const rects = selected.map(controller => ({ controller, rect: controller.element.getBoundingClientRect() }));
  const left = Math.min(...rects.map(item => item.rect.left));
  const right = Math.max(...rects.map(item => item.rect.right));
  const top = Math.min(...rects.map(item => item.rect.top));
  const bottom = Math.max(...rects.map(item => item.rect.bottom));
  const ordered = [...rects].sort((a, b) => tool.endsWith('-x') ? a.rect.left - b.rect.left : a.rect.top - b.rect.top);
  if (tool === 'distribute-x' || tool === 'distribute-y') {
    if (ordered.length < 3) return;
    const horizontal = tool === 'distribute-x';
    const first = horizontal ? ordered[0].rect.left : ordered[0].rect.top;
    const last = horizontal ? ordered.at(-1).rect.right : ordered.at(-1).rect.bottom;
    const occupied = ordered.reduce((sum, item) => sum + (horizontal ? item.rect.width : item.rect.height), 0);
    const gap = (last - first - occupied) / (ordered.length - 1);
    let cursor = first;
    for (const item of ordered) {
      const position = horizontal ? item.rect.left : item.rect.top;
      const state = item.controller.getState();
      const delta = cursor - position;
      item.controller.move(state.x + (horizontal ? delta : 0), state.y + (horizontal ? 0 : delta));
      item.controller.save();
      cursor += (horizontal ? item.rect.width : item.rect.height) + gap;
    }
  } else {
    const targetX = tool === 'align-left' ? left
      : tool === 'align-right' ? right
        : tool === 'align-center' ? (left + right) / 2 : null;
    const targetY = tool === 'align-top' ? top
      : tool === 'align-bottom' ? bottom
        : tool === 'align-middle' ? (top + bottom) / 2 : null;
    for (const item of rects) {
      const state = item.controller.getState();
      const dx = targetX === null ? 0 : (tool === 'align-right' ? targetX - item.rect.right : tool === 'align-center' ? targetX - (item.rect.left + item.rect.width / 2) : targetX - item.rect.left);
      const dy = targetY === null ? 0 : (tool === 'align-bottom' ? targetY - item.rect.bottom : tool === 'align-middle' ? targetY - (item.rect.top + item.rect.height / 2) : targetY - item.rect.top);
      item.controller.move(state.x + dx, state.y + dy);
      item.controller.save();
    }
  }
  renderHomeLayoutProperties(main, layouts);
  recordHomeLayoutHistory(before);
}
if (typeof document !== 'undefined') {
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !S.ui.editHomeLayout || !activeLayoutCancel) return;
    event.preventDefault();
    event.stopPropagation();
    activeLayoutCancel();
  }, true);
  document.addEventListener('click', event => {
    const widget = event.target.closest?.('.home-layout-widget, .home-vb-canvas, .day-clock, .bento-cell');
    if (S.ui.editHomeLayout && event.target.closest?.('.home-layout-widget a')) {
      event.preventDefault();
      event.stopImmediatePropagation();
      pendingShiftSelectionId = null;
      return;
    }
    if (!suppressedLayoutClick || widget !== suppressedLayoutClick) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    suppressedLayoutClick = null;
    clearTimeout(suppressedLayoutClickTimer);
  }, true);
  document.addEventListener('dragstart', event => {
    if (!S.ui.editHomeLayout || !event.target.closest?.('.home-layout-widget a')) return;
    event.preventDefault();
    event.stopPropagation();
  }, true);
}

function clearLayoutGuides() {
  clearTimeout(guideTimer);
  document.querySelector('.home-layout-guides')?.remove();
  document.querySelectorAll('.home-layout-widget.is-colliding, .bento-cell.is-colliding').forEach(block => block.classList.remove('is-colliding'));
}

function showLayoutGuides(block, snapGuides = [], originalRect = null, context) {
  const main = context?.canvas || block?.closest('.is-editing-home-layout');
  if (!main) return;
  const preferences = context?.preferences() || homeLayoutPreferences();
  if (!preferences.smartGuides && !preferences.spacing && !preferences.coordinates && !preferences.ghost && !preferences.collision) {
    clearLayoutGuides();
    return;
  }
  let overlay = main.querySelector('.home-layout-guides');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.className = 'home-layout-guides';
    overlay.setAttribute('aria-hidden', 'true');
    overlay.innerHTML = '<span class="layout-ghost"></span><span class="layout-outline"></span><span class="layout-line-x"></span><span class="layout-line-y"></span><span class="layout-gap-layer"></span><span class="layout-coordinate-line-x"></span><span class="layout-coordinate-line-y"></span><span class="layout-coordinate-label"></span><span class="layout-size"></span>';
    main.append(overlay);
  }
  const rect = block.getBoundingClientRect();
  const bounds = main.getBoundingClientRect();
  const peerNodes = [...main.querySelectorAll(context?.peers || '.home-layout-widget, .home-vb-widget, .day-clock')]
    .filter(node => node !== block && !node.contains(block) && !block.contains(node))
    .filter(node => !node.classList.contains('is-layout-dragging'));
  const peers = peerNodes
    .map(node => node.getBoundingClientRect())
    .filter(box => box.width && box.height && box.bottom > 0 && box.top < window.innerHeight);
  const marks = (box, start, end) => [box[start], (box[start] + box[end]) / 2, box[end]];
  const match = (start, end) => {
    let closest;
    let distance = preferences.snapTolerance + 1;
    for (const peer of [main.getBoundingClientRect(), ...peers]) {
      for (const line of marks(peer, start, end)) {
        for (const point of marks(rect, start, end)) {
          const gap = Math.abs(line - point);
          if (gap <= preferences.snapTolerance && gap < distance) {
            distance = gap;
            closest = line;
          }
        }
      }
    }
    return closest;
  };
  const [ghost, outline, vertical, horizontal, gapLayer, coordinateX, coordinateY, coordinateLabel, size] = overlay.children;
  Object.assign(outline.style, {
    left: rect.left + 'px', top: rect.top + 'px',
    width: rect.width + 'px', height: rect.height + 'px',
  });
  const origin = originalRect || rect;
  Object.assign(ghost.style, {
    left: origin.left + 'px', top: origin.top + 'px',
    width: origin.width + 'px', height: origin.height + 'px',
    display: preferences.ghost ? '' : 'none',
  });
  const xGuide = snapGuides.find(guide => guide.axis === 'x' && ['align', 'grid', 'size'].includes(guide.type));
  const yGuide = snapGuides.find(guide => guide.axis === 'y' && ['align', 'grid', 'size'].includes(guide.type));
  const x = preferences.smartGuides ? (xGuide ? bounds.left + xGuide.position : match('left', 'right')) : undefined;
  const y = preferences.smartGuides ? (yGuide ? bounds.top + yGuide.position : match('top', 'bottom')) : undefined;
  vertical.hidden = x === undefined;
  horizontal.hidden = y === undefined;
  if (x !== undefined) vertical.style.left = x + 'px';
  if (y !== undefined) horizontal.style.top = y + 'px';
  coordinateX.hidden = !preferences.coordinates;
  coordinateY.hidden = !preferences.coordinates;
  coordinateLabel.hidden = !preferences.coordinates;
  if (preferences.coordinates) {
    Object.assign(coordinateX.style, {
      left: rect.left + 'px',
      top: bounds.top + 'px',
      height: bounds.height + 'px',
    });
    Object.assign(coordinateY.style, {
      left: bounds.left + 'px',
      top: rect.top + 'px',
      width: bounds.width + 'px',
    });
    coordinateLabel.textContent = `X: ${Math.round(rect.left - bounds.left)} · Y: ${Math.round(rect.top - bounds.top)}`;
    coordinateLabel.style.left = Math.max(bounds.left + 20, Math.min(bounds.right - 150, rect.left)) + 'px';
    coordinateLabel.style.top = Math.max(bounds.top + 20, rect.top - 26) + 'px';
  }
  gapLayer.replaceChildren();
  size.textContent = Math.round(rect.width) + ' × ' + Math.round(rect.height) + ' px';
  size.style.left = Math.max(bounds.left + 55, Math.min(bounds.right - 55, rect.left + rect.width / 2)) + 'px';
  size.style.top = Math.max(bounds.top + 20, Math.min(window.innerHeight - 28, rect.bottom + 8)) + 'px';
  const collides = peerNodes.some(node => {
    const other = node.getBoundingClientRect();
    return rect.left < other.right && rect.right > other.left && rect.top < other.bottom && rect.bottom > other.top;
  });
  block.classList.toggle('is-colliding', preferences.collision && collides);
  if (preferences.spacing) {
    const measurements = new Map();
    const addMeasurement = guide => {
      const key = [guide.axis, Math.round(Math.min(guide.start, guide.end)), Math.round(Math.max(guide.start, guide.end)), Math.round(guide.at)].join(':');
      measurements.set(key, guide);
    };
    snapGuides.filter(guide => guide.type === 'gap').forEach(addMeasurement);
    for (const node of peerNodes) {
      const other = node.getBoundingClientRect();
      const verticalOverlap = Math.min(rect.bottom, other.bottom) - Math.max(rect.top, other.top);
      const horizontalOverlap = Math.min(rect.right, other.right) - Math.max(rect.left, other.left);
      if (verticalOverlap > 0) {
        const start = other.right <= rect.left ? other.right : rect.right;
        const end = other.right <= rect.left ? rect.left : other.left;
        const value = end - start;
        if (value > 0 && value <= 400) addMeasurement({ type: 'gap', axis: 'x', start: start - bounds.left, end: end - bounds.left, at: (Math.max(rect.top, other.top) + Math.min(rect.bottom, other.bottom)) / 2 - bounds.top, value });
      }
      if (horizontalOverlap > 0) {
        const start = other.bottom <= rect.top ? other.bottom : rect.bottom;
        const end = other.bottom <= rect.top ? rect.top : other.top;
        const value = end - start;
        if (value > 0 && value <= 400) addMeasurement({ type: 'gap', axis: 'y', start: start - bounds.top, end: end - bounds.top, at: (Math.max(rect.left, other.left) + Math.min(rect.right, other.right)) / 2 - bounds.left, value });
      }
    }
    const relevant = [...measurements.values()].sort((a, b) => a.value - b.value).slice(0, 4);
    for (const guide of relevant) {
      const line = document.createElement('span');
      const equalGap = relevant.filter(item => item.axis === guide.axis && Math.abs(item.value - guide.value) <= 1).length >= 2;
      line.className = `layout-gap layout-gap-${guide.axis}${equalGap ? ' is-equal' : ''}`;
      if (guide.axis === 'x') {
        Object.assign(line.style, { left: bounds.left + Math.min(guide.start, guide.end) + 'px', top: bounds.top + guide.at + 'px', width: Math.abs(guide.end - guide.start) + 'px' });
      } else {
        Object.assign(line.style, { left: bounds.left + guide.at + 'px', top: bounds.top + Math.min(guide.start, guide.end) + 'px', height: Math.abs(guide.end - guide.start) + 'px' });
      }
      const label = document.createElement('b');
      label.textContent = Math.round(guide.value) + ' px';
      line.append(label);
      gapLayer.append(line);
    }
  }
}

function homeLayoutPeerRects(main, block, excluded = []) {
  const bounds = main.getBoundingClientRect();
  const excludedSet = new Set(excluded);
  return [...main.querySelectorAll('.home-layout-widget, .home-vb-widget, .day-clock')]
    .filter(node => node !== block && !excludedSet.has(node) && !node.contains(block) && !block.contains(node))
    .map(node => {
      const rect = node.getBoundingClientRect();
      return { left: rect.left - bounds.left, top: rect.top - bounds.top, width: rect.width, height: rect.height };
    })
    .filter(rect => rect.width > 0 && rect.height > 0);
}

function snapHomeLayoutPosition(block, main, nextX, nextY, currentX, currentY, peers, pointerEvent = null) {
  const bounds = main.getBoundingClientRect();
  const rect = block.getBoundingClientRect();
  const preferences = homeLayoutPreferences();
  const candidate = {
    left: rect.left - bounds.left - currentX + nextX,
    top: rect.top - bounds.top - currentY + nextY,
    width: rect.width,
    height: rect.height,
  };
  const snappedResult = snapVisionBoardRect(candidate, peers, homeLayoutSnapOptions(main, preferences));
  const snapped = preferences.snapping && !pointerEvent?.altKey ? snappedResult.rect : candidate;
  return {
    x: nextX + snapped.left - candidate.left,
    y: nextY + snapped.top - candidate.top,
    guides: pointerEvent?.altKey || !preferences.snapping ? [] : snappedResult.guides,
  };
}

let activeLayoutCancel = null;
export function widgetHandle(handle, begin, save, canStart = () => true, context = null) {
  const enabled = () => context ? context.enabled() : S.ui.editHomeLayout;
  const block = context?.block || handle.closest('.home-layout-widget, .home-vb-widget, .day-clock-frame, .day-clock');
  const guideContext = context?.guides;
  const showGuides = Boolean(guideContext) || !context && !handle.matches('.home-widget-rotate');
  let drag;
  let pendingMove = null;
  let moveFrame = 0;
  const flushMove = () => {
    moveFrame = 0;
    if (!drag || !pendingMove) return;
    const pending = pendingMove;
    pendingMove = null;
    const guides = drag.update(pending.x - drag.x, pending.y - drag.y, pending.event) || [];
    if (showGuides) showLayoutGuides(block, guides, drag.originalRect, guideContext);
  };
  const queueMove = event => {
    pendingMove = { x: event.pageX, y: event.pageY, event };
    if (!moveFrame) moveFrame = requestAnimationFrame(flushMove);
  };
  const finishDrag = event => {
    if (!drag || (event?.pointerId !== undefined && drag.id !== event.pointerId)) return;
    const cancelled = event?.type === 'pointercancel' || event?.type === 'blur';
    if (!cancelled) {
      if (event?.type === 'pointerup') {
        if (Math.abs(event.pageX - drag.x) + Math.abs(event.pageY - drag.y) > 3) drag.moved = true;
        if (drag.moved) queueMove(event);
      }
      if (drag.moved) {
        if (moveFrame) cancelAnimationFrame(moveFrame);
        flushMove();
      } else {
        pendingMove = null;
        if (moveFrame) cancelAnimationFrame(moveFrame);
        moveFrame = 0;
      }
    } else if (moveFrame) {
      cancelAnimationFrame(moveFrame);
      moveFrame = 0;
      pendingMove = null;
    }
    const finished = drag;
    drag = null;
    activeLayoutCancel = null;
    window.removeEventListener('pointerup', finishDrag);
    window.removeEventListener('pointercancel', finishDrag);
    window.removeEventListener('blur', finishDrag);
    if (handle.hasPointerCapture(finished.id)) handle.releasePointerCapture(finished.id);
    block?.classList.remove('is-layout-dragging');
    clearLayoutGuides();
    if (finished.moved && !cancelled) {
      (finished.update?.save || save)();
      if (S.ui.editHomeLayout) homeWidgetLayoutsDirty = true;
      if (!context) recordHomeLayoutHistory(finished.historyBefore);
    }
    if (cancelled && finished.moved) {
      pendingShiftSelectionId = null;
      rerender();
      return;
    }
    if (finished.moved && (context?.suppressClick || handle.matches('.home-layout-widget, .home-vb-canvas, .day-clock'))) {
      pendingShiftSelectionId = null;
      suppressedLayoutClick = context?.suppressClick ? block : handle;
      clearTimeout(suppressedLayoutClickTimer);
      suppressedLayoutClickTimer = setTimeout(() => { suppressedLayoutClick = null; }, 0);
    }
    if (cancelled) pendingShiftSelectionId = null;
  };
  handle.addEventListener('pointerdown', event => {
    if (!enabled() || event.button !== 0 || drag || activeLayoutCancel || !canStart(event)) return;
    event.preventDefault();
    if (block?.matches('.home-layout-widget') && homeWidgetLayouts?.[block.dataset.homeLayoutId]?.locked) return;
    if (block?.matches('.home-layout-widget, .home-vb-widget, .day-clock') && S.ui.editHomeLayout) {
      selectHomeLayoutWidget(block.closest('.is-editing-home-layout'), block, event, true);
    }
    clearLayoutGuides();
    const rect = block.getBoundingClientRect();
    if (showGuides) showLayoutGuides(block, [], rect, guideContext);
    block?.classList.add('is-layout-dragging');
    handle.setPointerCapture(event.pointerId);
    drag = {
      id: event.pointerId,
      x: event.pageX,
      y: event.pageY,
      moved: false,
      update: begin(event),
      originalRect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
      historyBefore: context ? null : captureHomeLayoutState(),
    };
    activeLayoutCancel = () => finishDrag({ type: 'pointercancel', pointerId: event.pointerId });
    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);
    window.addEventListener('blur', finishDrag);
  });
  handle.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    if (event.buttons === 0) {
      finishDrag(event);
      return;
    }
    if (Math.abs(event.pageX - drag.x) + Math.abs(event.pageY - drag.y) > 3) drag.moved = true;
    if (!drag.moved) return;
    event.preventDefault();
    queueMove(event);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) handle.addEventListener(type, finishDrag);
  if (handle !== block) handle.addEventListener('keydown', event => {
    if (!enabled() || event.target !== handle || (block?.matches('.home-layout-widget') && homeWidgetLayouts?.[block.dataset.homeLayoutId]?.locked)) return;
    const step = event.shiftKey ? 10 : 1;
    const delta = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key];
    if (!delta) return;
    event.preventDefault();
    const historyBefore = context ? null : captureHomeLayoutState();
    begin()(...delta.map((n,i) => n * (context?.step?.()[i] || 1)));
    clearLayoutGuides();
    if (!context) showLayoutGuides(block);
    guideTimer = setTimeout(clearLayoutGuides, 700);
    save();
    if (!context) recordHomeLayoutHistory(historyBefore);
  });
}

hooks.after.push(() => {
  const board = document.querySelector('.home-vb-widget');
  const canvas = board?.querySelector('.home-vb-canvas');
  const main = board?.closest('main');
  if (!canvas || !main || board.querySelector('.home-vb-present')) return;
  const id = 'visionBoard';
  board.dataset.homeLayoutId = id;
  board.dataset.homeLayoutLabel = 'Quadro de visão';
  canvas.tabIndex = S.ui.editHomeLayout ? 0 : -1;
  const storageKey = 'hub-home-vision-layout';
  let layout = {};
  if (!hasHomeProfiles()) {
    try { layout = JSON.parse(localStorage.getItem(storageKey)) || {}; } catch {}
  }
  const storedLayouts = readHomeWidgetLayouts();
  homeWidgetLayouts ??= storedLayouts;
  layout = { ...layout, ...(storedLayouts[id] || {}) };
  if (!storedLayouts[id] && Object.keys(layout).length) homeWidgetLayouts[id] = layout;
  let x = 0;
  let y = 0;
  const position = (nextX, nextY) => {
    const bounds = main.getBoundingClientRect();
    const rect = board.getBoundingClientRect();
    x = Math.max(bounds.left - rect.left + x, Math.min(bounds.right - rect.right + x, nextX));
    y = Math.max(bounds.top - rect.top + y, Math.min(bounds.bottom - rect.bottom + y, nextY));
    board.style.transform = x || y ? 'translate(' + x + 'px,' + y + 'px)' : '';
    board.classList.toggle('is-moved', Boolean(x || y));
  };
  const resize = (width, height) => {
    if (Number.isFinite(width)) board.style.width = Math.min(board.parentElement.clientWidth, Math.max(260, width)) + 'px';
    if (Number.isFinite(height)) canvas.style.setProperty('--home-vb-height', Math.max(160, Math.min(900, height)) + 'px');
  };
  const save = () => {
    const state = {
      x,
      y,
      width: parseFloat(board.style.width) || board.getBoundingClientRect().width,
      height: parseFloat(canvas.style.getPropertyValue('--home-vb-height')) || canvas.getBoundingClientRect().height,
    };
    saveSpecialHomeWidgetLayout(id, state);
  };
  resize(layout.width, layout.height);
  position(Number.isFinite(layout.x) ? layout.x : 0, Number.isFinite(layout.y) ? layout.y : 0);
  const controller = {
    id,
    element: board,
    getState: () => ({ x, y, width: board.offsetWidth, height: canvas.getBoundingClientRect().height }),
    move: (nextX, nextY) => {
      const current = homeWidgetLayouts?.[id] || {};
      if (current.locked) return;
      position(current.lockX ? x : nextX, current.lockY ? y : nextY);
    },
    resize: (width, height) => {
      const current = homeWidgetLayouts?.[id] || {};
      if (current.locked) return;
      resize(current.lockX ? board.offsetWidth : width, current.lockY ? canvas.getBoundingClientRect().height : height);
      position(x, y);
    },
    save,
  };
  homeLayoutControllers.set(id, controller);
  addHomeBlockVisibilityControl(board, main);
  widgetHandle(canvas, () => {
    const peers = homeLayoutPeerRects(main, board);
    const startX = x;
    const startY = y;
    return (dx, dy, pointerEvent) => {
      const snapped = snapHomeLayoutPosition(board, main, startX + dx, startY + dy, x, y, peers, pointerEvent);
      controller.move(snapped.x, snapped.y);
      return snapped.guides;
    };
  }, save, event => S.ui.editHomeLayout && !homeWidgetLayouts?.[id]?.locked
    && !event.target.closest('[data-vb-object], button, input, select, textarea, label, form, [contenteditable="true"]'));
  widgetHandle(board.querySelector('[data-board-resize]'), () => {
    const width = board.getBoundingClientRect().width;
    const height = canvas.getBoundingClientRect().height;
    const bounds = main.getBoundingClientRect();
    const rect = board.getBoundingClientRect();
    const start = { left: rect.left - bounds.left, top: rect.top - bounds.top, width, height };
    const peers = homeLayoutPeerRects(main, board);
    const preferences = homeLayoutPreferences();
    return (dx, dy, pointerEvent) => {
      const current = homeWidgetLayouts?.[id] || {};
      const candidate = { ...start, width: width + dx, height: height + dy };
      const snappedResult = snapVisionBoardRect(candidate, peers, homeLayoutSnapOptions(main, preferences, 'resize'));
      const snapped = preferences.snapping && !pointerEvent?.altKey ? snappedResult.rect : candidate;
      resize(current.lockX ? width : snapped.width, current.lockY ? height : snapped.height);
      controller.move(x, y);
      return pointerEvent?.altKey || !preferences.snapping ? [] : snappedResult.guides;
    };
  }, save, () => S.ui.editHomeLayout && !homeWidgetLayouts?.[id]?.locked);
});

const homeWidgets = [
  ['.greet', 'greeting', 'Saudação'],
  ['.home-acts', 'shortcuts', 'Atalhos'],
  ['.hub-orbit', 'orbit', 'Relógio e agenda'],
  ['.focus-card', 'focus', 'Foco de hoje'],
  ['.focus-cols > .fc:nth-child(1)', 'meetings', 'Reuniões e blocos'],
  ['.focus-cols > .fc:nth-child(2)', 'top', 'Top 3'],
  ['.planners-blk', 'planners', 'Seus planejadores'],
  ['.pcard[href="#/plan?tab=day"]', 'daily', 'Hoje'],
  ['.pcard[href="#/plan?tab=week"]', 'weekly', 'Esta semana'],
  ['.pcard[href="#/plan?tab=month"]', 'monthly', 'Este mês'],
  ['.inbox-card', 'inbox', 'Caixa de entrada'],
  ['.hg-right > :nth-child(2)', 'money', 'Dinheiro deste mês'],
  ['.hg-right > :nth-child(3)', 'calendar', 'Calendário'],
];
function homeLayoutWidgetEntries(main) {
  const custom = [...main.querySelectorAll('.home-studio-widgets > [data-home-studio-widget]')].map(block => {
    const encodedId = Array.from(block.dataset.homeStudioWidget || '')
      .map(character => character.codePointAt(0).toString(36)).join('-') || 'widget';
    const label = block.querySelector('h2')?.textContent || 'Widget personalizado';
    return [block, `custom-${encodedId}`, label];
  });
  return [...homeWidgets, ...custom];
}
const HOME_LAYOUT_PROFILE_TEMPLATES = [
  { id: 'everyday', name: 'Everyday Mode', visible: ['greeting', 'shortcuts', 'focus', 'meetings', 'top', 'planners', 'daily', 'weekly', 'monthly', 'inbox', 'money', 'calendar'] },
  { id: 'study', name: 'Study Mode', visible: ['greeting', 'shortcuts', 'focus', 'meetings', 'top', 'planners', 'daily', 'weekly', 'monthly', 'calendar'] },
  { id: 'career', name: 'Career Mode', visible: ['greeting', 'shortcuts', 'focus', 'meetings', 'top', 'planners', 'inbox', 'calendar'] },
  { id: 'life', name: 'Life Mode', visible: ['greeting', 'shortcuts', 'focus', 'meetings', 'top', 'planners', 'daily', 'weekly', 'monthly', 'inbox', 'money', 'calendar'] },
  { id: 'minimal', name: 'Minimal Mode', visible: ['greeting', 'shortcuts', 'focus', 'top', 'calendar'] },
];
const homeWidgetLayoutKey = 'hub-home-widget-layouts';
let homeWidgetLayouts = null;
let homeWidgetLayoutsDirty = false;
let homeLayoutHistory = [];
let homeLayoutHistoryIndex = 0;
let homeLayoutEditSnapshot = null;
const demoProfileKey = 'hub-home-layout-profiles';
const cloneHomeLayouts = layouts => JSON.parse(JSON.stringify(layouts || {}));
function layoutData() {
  if (DEMO && !D().homeLayoutProfiles) {
    try { return JSON.parse(localStorage.getItem(demoProfileKey)) || D(); } catch {}
  }
  return D();
}
const hasHomeProfiles = () => Boolean(layoutData().homeLayoutProfiles?.length);
function homeLayoutProfiles() {
  const saved = layoutData().homeLayoutProfiles;
  if (Array.isArray(saved) && saved.length) {
    return saved.filter(profile => profile && typeof profile.id === 'string' && typeof profile.name === 'string')
      .map(profile => ({ ...profile, widgets: profile.widgets && typeof profile.widgets === 'object' ? profile.widgets : {} }));
  }
  const current = readHomeWidgetLayouts();
  return HOME_LAYOUT_PROFILE_TEMPLATES.map(template => {
    const visible = new Set(template.visible);
    const widgets = cloneHomeLayouts(current);
    for (const [, id] of homeWidgets) widgets[id] = { ...widgets[id], hidden: !visible.has(id) };
    return { id: template.id, name: template.name, widgets };
  });
}
function activeHomeLayoutProfileId(profiles = homeLayoutProfiles()) {
  const requested = layoutData().homeActiveLayoutProfile;
  return profiles.some(profile => profile.id === requested) ? requested : profiles[0]?.id || 'everyday';
}
async function persistHomeLayoutProfiles(profiles, activeId, widgets, extra = {}) {
  // Write the active profile and its compatibility copy in the same transaction.
  const snapshot = cloneHomeLayouts(widgets);
  const patch = {
    homeLayoutProfiles: profiles.map(p => p.id === activeId ? { ...p, widgets: snapshot } : p),
    homeActiveLayoutProfile: activeId,
    homeDefaultLayoutProfile: layoutData().homeDefaultLayoutProfile,
    ...extra,
  };
  const settings = await db.saveSettings({ data: { ...D(), ...patch, homeWidgetLayouts: snapshot } });
  if (DEMO) {
    localStorage.setItem(demoProfileKey, JSON.stringify(patch));
    await persistHomeWidgetLayouts(snapshot);
  }
  S.settings = { ...S.settings, ...settings };
}
async function activateHomeLayoutProfile(id) {
  if (homeWidgetLayoutsDirty) {
    toast('Salve ou cancele as edições do layout antes de alternar.', { error: true });
    return;
  }
  const profiles = homeLayoutProfiles();
  const currentId = activeHomeLayoutProfileId(profiles);
  const nextProfiles = profiles.map(profile => profile.id === currentId
    ? { ...profile, widgets: cloneHomeLayouts(homeWidgetLayouts || readHomeWidgetLayouts()) }
    : profile);
  const target = nextProfiles.find(profile => profile.id === id);
  if (!target || id === currentId) return;
  try {
    await persistHomeLayoutProfiles(nextProfiles, id, cloneHomeLayouts(target.widgets));
    homeWidgetLayouts = cloneHomeLayouts(target.widgets);
    homeWidgetLayoutsDirty = false;
    rerender();
  } catch (error) { fail(error); }
}
function savedHomeWidgetLayouts() {
  if (hasHomeProfiles()) {
    const profiles = homeLayoutProfiles();
    const activeId = activeHomeLayoutProfileId(profiles);
    const active = profiles.find(p => p.id === activeId);
    // Older versions saved visibility changes only in the compatibility copy.
    const legacy = D().homeActiveLayoutProfile === activeId ? D().homeWidgetLayouts : null;
    const widgets = cloneHomeLayouts(active?.widgets);
    for (const [id, layout] of Object.entries(legacy || {})) {
      if (!widgets[id]) widgets[id] = { ...layout };
      else if (typeof layout?.hidden === 'boolean') widgets[id].hidden = layout.hidden;
    }
    return widgets;
  }
  if (DEMO) {
    try { return JSON.parse(localStorage.getItem(homeWidgetLayoutKey)) || {}; } catch { return {}; }
  }
  return cloneHomeLayouts(D().homeWidgetLayouts);
}
function readHomeWidgetLayouts() {
  return homeWidgetLayouts ?? savedHomeWidgetLayouts();
}
function saveSpecialHomeWidgetLayout(id, state) {
  homeWidgetLayouts ??= savedHomeWidgetLayouts();
  homeWidgetLayouts[id] = { ...homeWidgetLayouts[id], ...state };
  homeWidgetLayoutsDirty = true;
}
function selectHomeLayoutWidget(main, widget, event, fromPointerDown = false) {
  if (!main) return;
  const id = widget?.dataset.homeLayoutId || null;
  const selected = new Set(S.ui.homeLayoutSelectedIds || []);
  if (fromPointerDown) {
    if (event.shiftKey && id) {
      pendingShiftSelectionId = selected.has(id) ? null : id;
      selected.add(id);
    } else {
      pendingShiftSelectionId = null;
      if (!selected.has(id)) { selected.clear(); if (id) selected.add(id); }
    }
  } else {
    if (event.shiftKey && pendingShiftSelectionId === id) {
      pendingShiftSelectionId = null;
      return;
    }
    pendingShiftSelectionId = null;
    if (event.shiftKey && id) selected.has(id) ? selected.delete(id) : selected.add(id);
    else { selected.clear(); if (id) selected.add(id); }
  }
  S.ui.homeLayoutSelectedIds = [...selected];
  S.ui.homeLayoutSelectedId = id && selected.has(id) ? id : [...selected].at(-1) || null;
  main.querySelectorAll('.home-layout-widget, .home-vb-widget, .day-clock').forEach(item => {
    item.classList.toggle('is-selected', selected.has(item.dataset.homeLayoutId));
  });
  renderHomeLayoutProperties(main, homeWidgetLayouts || {});
}
function captureHomeLayoutState() {
  return { widgets: cloneHomeLayouts(homeWidgetLayouts) };
}
function restoreHomeLayoutState(state, { dirty = true, render = true } = {}) {
  if (!state) return;
  homeWidgetLayouts = cloneHomeLayouts(state.widgets);
  homeWidgetLayoutsDirty = dirty;
  if (render) rerender();
}
function recordHomeLayoutHistory(before) {
  if (!before) return;
  const after = captureHomeLayoutState();
  if (JSON.stringify(before) === JSON.stringify(after)) return;
  homeLayoutHistory.splice(homeLayoutHistoryIndex);
  homeLayoutHistory.push({ before, after });
  if (homeLayoutHistory.length > 50) homeLayoutHistory.shift();
  homeLayoutHistoryIndex = homeLayoutHistory.length;
  if (typeof document !== 'undefined') {
    const toolbar = document.querySelector('.home-layout-toolbar');
    const undo = toolbar?.querySelector('[data-action="home-layout-undo"]');
    const redo = toolbar?.querySelector('[data-action="home-layout-redo"]');
    if (undo) undo.disabled = homeLayoutHistoryIndex === 0;
    if (redo) redo.disabled = homeLayoutHistoryIndex >= homeLayoutHistory.length;
  }
}
function applyHomeLayoutHistory(direction) {
  if (direction === 'undo' && homeLayoutHistoryIndex > 0) {
    homeLayoutHistoryIndex -= 1;
    restoreHomeLayoutState(homeLayoutHistory[homeLayoutHistoryIndex].before);
  } else if (direction === 'redo' && homeLayoutHistoryIndex < homeLayoutHistory.length) {
    restoreHomeLayoutState(homeLayoutHistory[homeLayoutHistoryIndex].after);
    homeLayoutHistoryIndex += 1;
  }
}

export async function persistHomeWidgetLayouts(layouts, storage = localStorage) {
  if (DEMO) {
    storage.setItem(homeWidgetLayoutKey, JSON.stringify(layouts));
    return;
  }
  const settings = await db.saveSettings({ data: { ...D(), homeWidgetLayouts: layouts } });
  S.settings = { ...S.settings, ...settings };
}

hooks.after.push(() => {
  const main = document.querySelector('main > .home-grid')?.closest('main');
  if (!main?.querySelector('.home-acts')) return;
  const layouts = homeWidgetLayouts;
  const builtInAppearances = D().homeStudioAppearance?.widgets || {};
  for (const widget of HOME_WIDGET_CATALOG) {
    if (!widget.selector || widget.availability !== 'available') continue;
    const appearance = builtInAppearances[widget.id];
    if (!appearance) continue;
    for (const element of main.querySelectorAll(widget.selector)) {
      if (appearance.background) {
        element.style.backgroundColor = appearance.background;
        element.style.backgroundImage = 'none';
      }
      if (appearance.ink) element.style.color = appearance.ink;
      if (appearance.accent) element.style.setProperty('--accent', appearance.accent);
      if (appearance.border) element.style.borderColor = appearance.border;
    }
  }
  for (const [selector, id] of [['.home-vb-widget', 'visionBoard'], ['.day-clock', 'dayClock']]) {
    main.querySelector(selector)?.classList.toggle('is-home-widget-hidden', Boolean(layouts[id]?.hidden));
  }
  const preferences = homeLayoutPreferences();
  main.dataset.homeStudioPreset = normalizeHomeStudioPreset(D().homeStudioAppearance?.preset);
  main.classList.toggle('is-editing-home-layout', Boolean(S.ui.editHomeLayout));
  applyHomeLayoutGridStyle(main, preferences);
  main.dataset.layoutGrid = S.ui.editHomeLayout ? preferences.grid : 'none';
  homeLayoutResizeObserver?.disconnect();
  if (typeof ResizeObserver !== 'undefined') {
    homeLayoutResizeObserver = new ResizeObserver(() => {
      const current = homeLayoutPreferences();
      applyHomeLayoutGridStyle(main, current);
      if (S.ui.editHomeLayout && current.rulers) renderHomeLayoutRulers(main, true);
    });
    homeLayoutResizeObserver.observe(main);
  }
  if (!S.ui.editHomeLayout) {
    S.ui.homeLayoutSelectedId = null;
    S.ui.homeLayoutSelectedIds = [];
  }
  homeLayoutControllers.delete('dayClock');
  const layoutWidgets = homeLayoutWidgetEntries(main);
  for (const [, id] of layoutWidgets) homeLayoutControllers.delete(id);
  if (S.ui.editHomeLayout) renderHomeLayoutTools(main, layouts);
  main.addEventListener('click', event => {
    if (!S.ui.editHomeLayout || event.target.closest('.home-studio-panel, .home-layout-toolbar, .home-layout-properties, button, input, select, textarea, label, form, a, [data-action], [data-bind], [contenteditable="true"]')) return;
    const block = event.target.closest('.home-layout-widget, .home-vb-widget, .day-clock');
    selectHomeLayoutWidget(main, block, event);
  });
  document.querySelector('.topbar .home-profile-switcher')?.addEventListener('change', event => {
    const profile = event.target.closest('[data-home-layout-profile]');
    if (profile) activateHomeLayoutProfile(profile.value);
    const importInput = event.target.closest('[data-home-profile-import]');
    if (importInput?.files?.[0]) importHomeLayoutProfile(importInput.files[0]);
  });
  main.addEventListener('keydown', event => {
    if (!S.ui.editHomeLayout) return;
    if (event.key === 'Escape') {
      if (activeLayoutCancel) {
        event.preventDefault();
        activeLayoutCancel();
        return;
      }
      S.ui.homeLayoutSelectedId = null;
      S.ui.homeLayoutSelectedIds = [];
      main.querySelectorAll('.home-layout-widget.is-selected').forEach(block => block.classList.remove('is-selected'));
      renderHomeLayoutProperties(main, layouts);
      return;
    }
    if (event.key.startsWith('Arrow') && event.target.matches('.home-layout-widget, .day-clock, .home-vb-canvas')) {
      const targetId = event.target.closest('[data-home-layout-id]').dataset.homeLayoutId;
      const step = event.shiftKey ? 10 : 1;
      const delta = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key];
      if (!delta) return;
      event.preventDefault();
      const before = captureHomeLayoutState();
      const selected = S.ui.homeLayoutSelectedIds?.includes(targetId)
        ? selectedHomeLayoutControllers(main)
        : [homeLayoutControllers.get(targetId)].filter(Boolean);
      if (selected.length === 1 && layouts[selected[0].id]?.groupId) {
        const groupId = layouts[selected[0].id].groupId;
        const grouped = Object.keys(layouts)
          .filter(id => layouts[id]?.groupId === groupId)
          .map(id => homeLayoutControllers.get(id))
          .filter(Boolean);
        const topLevel = grouped.filter(controller => !grouped.some(parent => parent !== controller && parent.element.contains(controller.element)));
        selected.splice(0, 1, ...topLevel);
      }
      for (const controller of selected) {
        const state = controller.getState();
        controller.move(state.x + delta[0], state.y + delta[1]);
        controller.save();
      }
      showLayoutGuides(event.target);
      guideTimer = setTimeout(clearLayoutGuides, 700);
      recordHomeLayoutHistory(before);
      return;
    }
  });

  const restorePositions = [];
  for (const [selector, id, label] of layoutWidgets) {
    let block = typeof selector === 'string' ? main.querySelector(selector) : selector;
    if (!block) continue;
    let dragHandle = block;
    if (block.matches('a')) {
      const frame = document.createElement('div');
      frame.style.display = 'grid';
      frame.style.touchAction = 'none';
      block.before(frame);
      frame.append(block);
      block = frame;
      block.querySelector(':scope > a')?.setAttribute('draggable', 'false');
      dragHandle = block;
    }
    const saved = layouts[id] || {};
    block.classList.add('home-layout-widget');
    block.dataset.homeLayoutId = id;
    block.dataset.homeLayoutLabel = label;
    block.classList.toggle('is-home-widget-hidden', Boolean(saved.hidden));
    block.tabIndex = S.ui.editHomeLayout ? 0 : -1;
    addHomeBlockVisibilityControl(block, main);
    block.classList.toggle('is-selected', Boolean(S.ui.editHomeLayout
      && (S.ui.homeLayoutSelectedId === id || S.ui.homeLayoutSelectedIds?.includes(id))));
    let x = 0;
    let y = 0;
    let rotation = Number.isFinite(saved.rotation) ? Math.max(-180, Math.min(180, saved.rotation)) : 0;
    const setRotation = next => {
      const bounded = Math.max(-180, Math.min(180, next));
      rotation = Math.abs(bounded) < 0.01 ? 0 : bounded;
      block.style.rotate = rotation ? `${rotation}deg` : '';
    };
    const minimumHeight = homeWidgetMinimumHeight(block);
    const heightProperty = minimumHeight > 36 ? 'height' : 'minHeight';
    const resize = (width, height) => {
      if (Number.isFinite(width)) {
        const max = block.parentElement.clientWidth;
        block.style.width = Math.min(max, Math.max(Math.min(125, max), width)) + 'px';
      }
      if (Number.isFinite(height)) block.style[heightProperty] = Math.max(minimumHeight, Math.min(1000, height)) + 'px';
    };
    const fitFocusChildWidths = () => {
      if (id !== 'focus') return;
      const grid = block.querySelector('.focus-cols');
      if (!grid) return;
      const children = [...grid.children].filter(child => child.matches('.fc.home-layout-widget'));
      if (!children.length) return;
      children.forEach(child => { child.style.width = '100%'; });
    };
    const move = (nextX, nextY, restoring = false) => {
      const currentLayout = restoring ? {} : layouts[id] || saved;
      if (currentLayout.locked) return;
      if (currentLayout.lockX) nextX = x;
      if (currentLayout.lockY) nextY = y;
      const bounds = main.getBoundingClientRect();
      const rect = block.getBoundingClientRect();
      x = Math.max(bounds.left - rect.left + x, Math.min(bounds.right - rect.right + x, nextX));
      y = Math.max(bounds.top - rect.top + y, Math.min(bounds.bottom - rect.bottom + y, nextY));
      block.style.translate = x || y ? x + 'px ' + y + 'px' : '';
      block.classList.toggle('is-layout-moved', Boolean(x || y));
    };
    const peerRects = () => homeLayoutPeerRects(main, block);
    const save = () => {
      layouts[id] = { ...layouts[id], x, y, width: parseFloat(block.style.width), height: parseFloat(block.style[heightProperty]), rotation };
      if (id === 'focus') {
        for (const [selector, childId] of homeWidgets) {
          const child = main.querySelector(selector);
          if (!child?.matches('.fc.home-layout-widget') || !block.contains(child)) continue;
          layouts[childId] = { ...layouts[childId], width: child.getBoundingClientRect().width };
        }
      }
      homeWidgetLayoutsDirty = true;
    };
    resize(saved.width, saved.height);
    setRotation(rotation);
    restorePositions.push(() => move(Number.isFinite(saved.x) ? saved.x : 0, Number.isFinite(saved.y) ? saved.y : 0, true));
    const resizeBlock = resize;
    const controller = {
      id,
      element: block,
      getState: () => ({ x, y, width: block.offsetWidth, height: block.offsetHeight, rotation }),
      move,
      resize: (width, height) => {
        const currentLayout = layouts[id] || saved;
        if (currentLayout.locked) return;
        if (currentLayout.lockX) width = block.offsetWidth;
        if (currentLayout.lockY) height = block.offsetHeight;
        resizeBlock(width, height);
        fitFocusChildWidths();
        move(x, y);
      },
      save,
    };
    homeLayoutControllers.set(id, controller);
    if (id === 'calendar') {
      let calendarDrag = null;
      const calendarHandle = dragHandle;
      const calendarLink = calendarHandle.querySelector?.('a') || null;
      calendarLink?.addEventListener('click', event => {
        if (S.ui.editHomeLayout) event.preventDefault();
      });
      calendarHandle.addEventListener('pointerdown', event => {
        if (!S.ui.editHomeLayout || event.button !== 0 || layouts[id]?.locked) return;
        if (event.target.closest('button, input, select, textarea, label, form, [data-action], [data-bind], [contenteditable="true"]')) return;
        event.preventDefault();
        selectHomeLayoutWidget(main, block, event, true);
        clearLayoutGuides();
        const bounds = main.getBoundingClientRect();
        const rect = block.getBoundingClientRect();
        const start = { left: rect.left - bounds.left, top: rect.top - bounds.top, width: rect.width, height: rect.height };
        calendarDrag = {
          id: event.pointerId,
          x: event.pageX,
          y: event.pageY,
          startX: x,
          startY: y,
          start,
          peers: peerRects(),
          moved: false,
          historyBefore: captureHomeLayoutState(),
        };
        calendarHandle.setPointerCapture(event.pointerId);
        block.classList.add('is-layout-dragging');
      });
      const calendarMove = event => {
        if (!calendarDrag || calendarDrag.id !== event.pointerId) return;
        if (event.buttons === 0) return;
        const dx = event.pageX - calendarDrag.x;
        const dy = event.pageY - calendarDrag.y;
        if (Math.abs(dx) + Math.abs(dy) > 3) calendarDrag.moved = true;
        if (!calendarDrag.moved) return;
        event.preventDefault();
        const preferences = homeLayoutPreferences();
        const candidate = {
          ...calendarDrag.start,
          left: calendarDrag.start.left + dx,
          top: calendarDrag.start.top + dy,
        };
        const snappedResult = snapVisionBoardRect(candidate, calendarDrag.peers, homeLayoutSnapOptions(main, preferences));
        const snapped = preferences.snapping && !event.altKey ? snappedResult.rect : candidate;
        const deltaX = snapped.left - calendarDrag.start.left;
        const deltaY = snapped.top - calendarDrag.start.top;
        controller.move(calendarDrag.startX + deltaX, calendarDrag.startY + deltaY);
        showLayoutGuides(block, event.altKey || !preferences.snapping ? [] : snappedResult.guides);
      };
      calendarHandle.addEventListener('pointermove', calendarMove);
      const finishCalendarDrag = event => {
        if (!calendarDrag || (event?.pointerId !== undefined && calendarDrag.id !== event.pointerId)) return;
        const finished = calendarDrag;
        calendarDrag = null;
        if (calendarHandle.hasPointerCapture(finished.id)) calendarHandle.releasePointerCapture(finished.id);
        block.classList.remove('is-layout-dragging');
        clearLayoutGuides();
        if (finished.moved) {
          controller.save();
          recordHomeLayoutHistory(finished.historyBefore);
          suppressedLayoutClick = block;
          clearTimeout(suppressedLayoutClickTimer);
          suppressedLayoutClickTimer = setTimeout(() => { suppressedLayoutClick = null; }, 0);
        }
      };
      calendarHandle.addEventListener('pointerup', finishCalendarDrag);
      calendarHandle.addEventListener('pointercancel', finishCalendarDrag);
    } else {
      widgetHandle(dragHandle, () => {
      const bounds = main.getBoundingClientRect();
      const rect = block.getBoundingClientRect();
      const start = { left: rect.left - bounds.left, top: rect.top - bounds.top, width: rect.width, height: rect.height };
      const peers = peerRects();
      const startX = x;
      const startY = y;
      const currentLayout = layouts[id] || saved;
      const groupedIds = currentLayout.groupId
        ? Object.keys(layouts).filter(otherId => layouts[otherId]?.groupId === currentLayout.groupId)
        : [];
      const selectedIds = S.ui.homeLayoutSelectedIds?.includes(id) ? S.ui.homeLayoutSelectedIds : [id];
      const candidateIds = [...new Set([...selectedIds, ...groupedIds])];
      const movingIds = candidateIds.filter(otherId => {
        const element = main.querySelector(`[data-home-layout-id="${CSS.escape(otherId)}"]`);
        return element && !candidateIds.some(parentId => parentId !== otherId && main.querySelector(`[data-home-layout-id="${CSS.escape(parentId)}"]`)?.contains(element));
      });
      const movers = movingIds.map(otherId => homeLayoutControllers.get(otherId)).filter(Boolean);
      const starts = movers.map(item => ({ item, state: item.getState() }));
      const movePeers = homeLayoutPeerRects(main, block, movingIds.map(otherId => homeLayoutControllers.get(otherId)?.element).filter(Boolean));
      const preferences = homeLayoutPreferences();
      const update = (dx, dy, pointerEvent) => {
        const candidate = { ...start, left: start.left + dx, top: start.top + dy };
        const snappedResult = snapVisionBoardRect(candidate, movePeers, homeLayoutSnapOptions(main, preferences));
        const snapped = preferences.snapping && !pointerEvent?.altKey ? snappedResult.rect : candidate;
        const deltaX = snapped.left - start.left;
        const deltaY = snapped.top - start.top;
        for (const entry of starts) entry.item.move(entry.state.x + deltaX, entry.state.y + deltaY);
        return pointerEvent?.altKey || !preferences.snapping ? [] : snappedResult.guides;
      };
      update.save = () => starts.forEach(entry => entry.item.save());
      return update;
    }, save, event => !layouts[id]?.locked && event.target.closest('.home-layout-widget') === block &&
      !event.target.closest('button, input, select, textarea, label, form, [data-action], [data-bind], [contenteditable="true"]'));
    }
    const control = (action, className, glyph) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = className;
      button.textContent = glyph;
      button.setAttribute('aria-label', action + ' ' + label);
      button.title = action + ' ' + label + ' (arraste ou use as setas)';
      block.append(button);
      return button;
    };
    widgetHandle(control('Girar', 'home-widget-rotate', '↻'), event => {
      const rect = block.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const startAngle = event ? Math.atan2(event.clientY - centerY, event.clientX - centerX) : 0;
      const startRotation = rotation;
      return (dx, _dy, pointerEvent) => {
        if (!pointerEvent) {
          setRotation(startRotation + dx / 12 * 5);
        } else {
          const currentAngle = Math.atan2(pointerEvent.clientY - centerY, pointerEvent.clientX - centerX);
          let delta = (currentAngle - startAngle) * 180 / Math.PI;
          if (delta > 180) delta -= 360;
          if (delta < -180) delta += 360;
          setRotation(startRotation + delta);
        }
        move(x, y);
      };
    }, save);
    widgetHandle(control('Redimensionar', 'widget-resize home-widget-resize', ''), () => {
      const bounds = main.getBoundingClientRect();
      const { width, height } = block.getBoundingClientRect();
      const rect = block.getBoundingClientRect();
      const start = { left: rect.left - bounds.left, top: rect.top - bounds.top, width, height };
      const peers = peerRects();
      const preferences = homeLayoutPreferences();
      return (dx, dy, pointerEvent) => {
        const snappedResult = snapVisionBoardRect(
          { ...start, width: width + dx, height: height + dy },
          peers,
          homeLayoutSnapOptions(main, preferences, 'resize'),
        );
        const snapped = preferences.snapping && !pointerEvent?.altKey ? snappedResult.rect : { ...start, width: width + dx, height: height + dy };
        const currentLayout = layouts[id] || saved;
        const nextWidth = currentLayout.lockX ? width : snapped.width;
        const nextHeight = currentLayout.lockY ? height : snapped.height;
        resize(Math.max(Math.min(125, block.parentElement.clientWidth), nextWidth), Math.max(36, nextHeight));
        fitFocusChildWidths();
        move(x, y);
        return pointerEvent?.altKey || !preferences.snapping ? [] : snappedResult.guides;
      };
    }, save);
  }
  // Measure after all siblings have their saved size and visibility.
  for (const restore of restorePositions) restore();
  bindHomeStudioWindow(main.querySelector('.home-studio-panel'));
  refreshHomeStudioCatalogStatus(main);
  if (S.ui.editHomeLayout) {
    renderHomeLayoutProperties(main, layouts);
    renderHomeLayoutRulers(main, homeLayoutPreferences().rulers);
    renderCustomLayoutGuides(main, homeLayoutPreferences());
  }
});

ACTIONS['home-layout-edit'] = button => {
  S.ui.editHomeLayout = true;
  homeLayoutEditSnapshot = captureHomeLayoutState();
  homeLayoutHistory = [];
  homeLayoutHistoryIndex = 0;
  S.ui.homeLayoutSelectedIds = [];
  document.querySelectorAll('.home-vb-canvas, .day-clock').forEach(block => { block.tabIndex = 0; });
  rerender();
};
ACTIONS['home-layout-set-visibility'] = async button => {
  try {
    const id = button?.dataset?.id;
    if (!id) throw new Error('Selecione um bloco válido.');
    const hidden = button.dataset.hidden === 'true';
    homeWidgetLayouts ??= savedHomeWidgetLayouts();
    homeWidgetLayouts[id] = { ...homeWidgetLayouts[id], hidden };
    if (S.ui.editHomeLayout) {
      homeWidgetLayoutsDirty = true;
      rerender();
      return;
    }
    await persistHomeLayoutProfiles(homeLayoutProfiles(), activeHomeLayoutProfileId(), homeWidgetLayouts);
    homeWidgetLayoutsDirty = false;
    rerender();
  } catch (error) { fail(error); }
};
ACTIONS['home-layout-save'] = async button => {
  try {
    const profiles = homeLayoutProfiles();
    const activeId = activeHomeLayoutProfileId(profiles);
    await persistHomeLayoutProfiles(profiles, activeId, homeWidgetLayouts || {});
    homeWidgetLayoutsDirty = false;
    S.ui.editHomeLayout = false;
    S.ui.homeLayoutSelectedId = null;
    S.ui.homeLayoutSelectedIds = [];
    homeLayoutEditSnapshot = null;
    clearLayoutGuides();
    document.querySelectorAll('.home-vb-canvas, .day-clock').forEach(block => { block.tabIndex = -1; });
    toast(DEMO ? 'Layout salvo neste navegador.' : 'Layout salvo na sua conta.');
    rerender();
  } catch (e) {
    fail(e);
  }
};
ACTIONS['home-layout-cancel'] = () => {
  S.ui.editHomeLayout = false;
  S.ui.homeLayoutSelectedId = null;
  S.ui.homeLayoutSelectedIds = [];
  if (homeLayoutEditSnapshot) restoreHomeLayoutState(homeLayoutEditSnapshot, { dirty: false, render: false });
  homeWidgetLayoutsDirty = false;
  homeLayoutEditSnapshot = null;
  clearLayoutGuides();
  rerender();
};
ACTIONS['home-layout-undo'] = () => applyHomeLayoutHistory('undo');
ACTIONS['home-layout-redo'] = () => applyHomeLayoutHistory('redo');
if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', event => {
    if (!homeWidgetLayoutsDirty) return;
    event.preventDefault();
    event.returnValue = '';
  });
}

const dayClockSizeKey = 'hub-day-clock-size';
const dayClockPositionKey = 'hub-day-clock-position';

hooks.after.push(() => {
  const clock = document.querySelector('[data-agenda-clock]');
  const svg = clock?.querySelector('.day-clock-svg');
  const handle = clock?.querySelector('[data-clock-resize]');
  const main = clock?.closest('main');
  if (!svg || !handle || !main) return;
  const id = 'dayClock';
  clock.dataset.homeLayoutId = id;
  clock.dataset.homeLayoutLabel = 'Relógio';
  clock.tabIndex = S.ui.editHomeLayout ? 0 : -1;

  let size = 600;
  let x = 0;
  let y = 0;
  const legacyLayout = {};
  if (!hasHomeProfiles()) try {
    const savedSize = localStorage.getItem(dayClockSizeKey);
    size = Number(savedSize) || size;
    if (savedSize !== null) legacyLayout.width = size;
    const position = JSON.parse(localStorage.getItem(dayClockPositionKey));
    if (Number.isFinite(position?.x) && Number.isFinite(position?.y)) {
      ({ x, y } = position);
      legacyLayout.x = x;
      legacyLayout.y = y;
    }
  } catch {}
  const storedLayouts = readHomeWidgetLayouts();
  homeWidgetLayouts ??= storedLayouts;
  const storedLayout = storedLayouts[id] || {};
  if (!Object.keys(storedLayout).length && Object.keys(legacyLayout).length) {
    homeWidgetLayouts[id] = { ...legacyLayout };
  }
  if (Number.isFinite(storedLayout.width)) size = storedLayout.width;
  if (Number.isFinite(storedLayout.x)) x = storedLayout.x;
  if (Number.isFinite(storedLayout.y)) y = storedLayout.y;

  const applySize = nextSize => {
    size = Math.max(160, Math.min(600, Math.round(nextSize)));
    clock.style.setProperty('--day-clock-size', size + 'px');
  };
  const applyPosition = (nextX, nextY) => {
    const page = main.getBoundingClientRect();
    const dial = svg.getBoundingClientRect();
    x = Math.round(Math.max(page.left - dial.left + x, Math.min(page.right - dial.right + x, nextX)));
    y = Math.round(Math.max(page.top - dial.top + y, Math.min(page.bottom - dial.bottom + y, nextY)));
    clock.style.transform = x || y ? 'translate(' + x + 'px, ' + y + 'px)' : '';
    clock.classList.toggle('is-moved', Boolean(x || y));
  };
  const applySnappedPosition = (nextX, nextY, peers, pointerEvent) => {
    if (homeWidgetLayouts?.[id]?.locked) return [];
    const snapped = snapHomeLayoutPosition(clock, main, nextX, nextY, x, y, peers, pointerEvent);
    controller.move(snapped.x, snapped.y);
    return snapped.guides;
  };
  const saveLayout = () => {
    const state = { x, y, width: size, height: size };
    saveSpecialHomeWidgetLayout(id, state);
  };

  applySize(size);
  const savedPosition = { x, y };
  x = y = 0;
  applyPosition(savedPosition.x, savedPosition.y);
  const controller = {
    id,
    element: clock,
    getState: () => {
      const rect = svg.getBoundingClientRect();
      return { x, y, width: rect.width, height: rect.height };
    },
    move: (nextX, nextY) => {
      const current = homeWidgetLayouts?.[id] || {};
      if (current.locked) return;
      applyPosition(current.lockX ? x : nextX, current.lockY ? y : nextY);
    },
    resize: (width, height) => {
      const current = homeWidgetLayouts?.[id] || {};
      if (current.locked || current.lockX || current.lockY) return;
      const currentSize = svg.getBoundingClientRect().width;
      applySize(Math.abs(width - currentSize) >= Math.abs(height - currentSize) ? width : height);
      applyPosition(x, y);
    },
    save: saveLayout,
  };
  homeLayoutControllers.set(id, controller);
  addHomeBlockVisibilityControl(clock, main);
  widgetHandle(clock, () => {
    const peers = homeLayoutPeerRects(main, clock);
    const startX = x;
    const startY = y;
    return (dx, dy, pointerEvent) => {
      const snapped = snapHomeLayoutPosition(clock, main, startX + dx, startY + dy, x, y, peers, pointerEvent);
      controller.move(snapped.x, snapped.y);
      return snapped.guides;
    };
  }, saveLayout, event => S.ui.editHomeLayout && !homeWidgetLayouts?.[id]?.locked
    && !event.target.closest('button, input, select, textarea, label, form, [contenteditable="true"]'));
  widgetHandle(handle, () => {
    const width = svg.getBoundingClientRect().width;
    const bounds = main.getBoundingClientRect();
    const rect = clock.getBoundingClientRect();
    const start = { left: rect.left - bounds.left, top: rect.top - bounds.top, width, height: width };
    const peers = homeLayoutPeerRects(main, clock);
    const preferences = homeLayoutPreferences();
    return (dx, dy, pointerEvent) => {
      const requestedSize = width + (Math.abs(dx) > Math.abs(dy) ? dx : dy);
      const current = homeWidgetLayouts?.[id] || {};
      const snappedResult = snapVisionBoardRect(
        { ...start, width: requestedSize, height: requestedSize },
        peers,
        homeLayoutSnapOptions(main, preferences, 'resize'),
      );
      const snapped = preferences.snapping && !pointerEvent?.altKey ? snappedResult.rect : null;
      const nextSize = current.lockX || current.lockY
        ? width
        : snapped ? Math.round((snapped.width + snapped.height) / 2) : requestedSize;
      applySize(nextSize);
      controller.move(x, y);
      return pointerEvent?.altKey || !preferences.snapping ? [] : snappedResult.guides;
    };
  }, saveLayout, () => S.ui.editHomeLayout && !homeWidgetLayouts?.[id]?.locked);
  if (S.ui.editHomeLayout && (S.ui.homeLayoutSelectedId === id || S.ui.homeLayoutSelectedIds?.includes(id))) {
    renderHomeLayoutProperties(main, homeWidgetLayouts || {});
  }

  const pointers = new Map();
  let origin;
  let gestureChanged = false;
  const gesture = () => {
    const [first, second] = pointers.values();
    if (!second) return { ...first, distance: 0 };
    return {
      x: (first.x + second.x) / 2,
      y: (first.y + second.y) / 2,
      distance: Math.hypot(first.x - second.x, first.y - second.y),
    };
  };
  const startGesture = () => {
    origin = {
      ...gesture(),
      offsetX: x,
      offsetY: y,
      size: svg.getBoundingClientRect().width,
      peers: homeLayoutPeerRects(main, clock),
    };
  };
  const point = event => ({ x: event.pageX, y: event.pageY });

  svg.addEventListener('pointerdown', event => {
    if (!S.ui.editHomeLayout || event.button !== 0 || pointers.size >= 2 || homeWidgetLayouts?.[id]?.locked) return;
    event.stopPropagation();
    if (!pointers.size) gestureChanged = false;
    selectHomeLayoutWidget(main, clock, event, true);
    svg.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, point(event));
    startGesture();
    clearLayoutGuides();
    showLayoutGuides(clock);
    clock.classList.add('is-adjusting');
  });
  svg.addEventListener('pointermove', event => {
    if (!pointers.has(event.pointerId)) return;
    const previous = { x, y, size };
    pointers.set(event.pointerId, point(event));
    const current = gesture();
    const layout = homeWidgetLayouts?.[id] || {};
    if (origin.distance && !layout.lockX && !layout.lockY) applySize(origin.size * current.distance / origin.distance);
    applySnappedPosition(origin.offsetX + current.x - origin.x, origin.offsetY + current.y - origin.y, origin.peers);
    gestureChanged ||= x !== previous.x || y !== previous.y || size !== previous.size;
    showLayoutGuides(clock);
  });
  const releasePointer = event => {
    if (!pointers.delete(event.pointerId)) return;
    if (pointers.size) startGesture();
    else {
      clock.classList.remove('is-adjusting');
      clearLayoutGuides();
      if (gestureChanged) saveLayout();
      gestureChanged = false;
    }
  };
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    svg.addEventListener(event, releasePointer);
  }
});
function agendaClock() {
  const colors = Object.entries(readClockColors()).map(([key, value]) => '--clock-' + key + ':' + value).join(';');
  const now = new Date(); const minute = now.getHours() * 60 + now.getMinutes();
  const events = agendaClockEvents();
  const message = esc(agendaClockMessage(minute, events));
  const arcs = events.filter(event => event.end !== null).map(event => {
    const end = event.end;
    const path = clockArc(event.start, end, 76);
    return path ? `<path class="day-clock-event-arc" d="${path}" style="--clock-event-color:${event.color}"><title>${esc(event.t)} · ${esc(hhmm(event.at))}–${esc(hhmm(event.to))}</title></path>` : '';
  }).join('');
  const markers = events.map(event => {
    const point = clockPoint(event.start, 93);
    const color = event.color;
    return `<g class="day-clock-event-marker" style="--clock-event-color:${color}"><title>${esc(event.t)} · ${esc(hhmm(event.at))}${event.to ? `–${esc(hhmm(event.to))}` : ''}</title><circle cx="${point.x.toFixed(2)}" cy="${point.y.toFixed(2)}" r="5.5"></circle><circle class="day-clock-event-center" cx="${point.x.toFixed(2)}" cy="${point.y.toFixed(2)}" r="2"></circle></g>`;
  }).join('');
  const dots = Array.from({ length: 48 }, (_, index) => {
    const dotMinute = index * 30; const point = clockPoint(dotMinute, 93); const isPast = dotMinute <= minute;
    return `<circle class="day-clock-dot ${isPast ? 'is-past' : ''}" data-clock-minute="${dotMinute}" cx="${point.x.toFixed(2)}" cy="${point.y.toFixed(2)}" r="5"></circle>`;
  }).join('');
  return `<div class="day-clock card" data-agenda-clock data-day="${today()}" style="${colors}">
    <div class="day-clock-frame"><svg class="day-clock-svg" viewBox="18 18 204 204" role="img" aria-label="Relógio de 24 horas com os compromissos de hoje">
      <circle class="day-clock-track" cx="120" cy="120" r="76"></circle>${arcs}${dots}${markers}
      <text class="day-clock-hour" x="120" y="67">12h</text><text class="day-clock-hour" x="173" y="123">18h</text>
      <text class="day-clock-hour" x="120" y="181">00h</text><text class="day-clock-hour" x="67" y="123">06h</text>
      <text class="day-clock-now-label" x="120" y="105">AGORA</text>
      <text class="day-clock-time" data-clock-time x="120" y="128"></text>
      <foreignObject x="58" y="141" width="124" height="13"><div class="day-clock-message" data-clock-message title="${message}">${message}</div></foreignObject>
    </svg>
    </div>
    <button type="button" class="widget-resize home-widget-resize" data-clock-resize aria-label="Redimensionar relógio" title="Arraste ou use as setas para redimensionar"></button>
  </div>`;
}
/** The evergreen summary: the date, week, quarter and the year so far. Nothing to set up, ever. */
function summary() {
  const t = today(); const d = parseDay(t); const y = d.getFullYear(); const doy = C.dayOfYear(t), diy = C.daysInYear(y); const v = C.velocity(); const m = C.moodOn();
  const li = (ic, text) => `<li>${icon(ic)}<span>${text}</span></li>`;
  return `<section class="card insights"><header class="card-head"><div class="ch-t"><h2>Resumo de <em>Hoje</em></h2></div></header>
    <div class="ins-card"><b class="ins-date">${esc(DAYS_LONG[d.getDay()])}, ${d.getDate()} ${esc(MONTHS_LONG[d.getMonth()])} ${y}</b>
    <div class="clock-tags"><span class="tag t-blue">Semana ${C.isoWeek(t)}</span><span class="tag t-yellow">T${C.quarterOf(t)}</span><span class="tag t-pink">Dia ${doy} de ${diy}</span></div>
    <div class="year-bar"><span class="kick">${y} até agora</span>${meter(doy / diy, 'c1', 'O ano até agora')}<small>${Math.round(doy / diy * 100)}%, faltam ${diy - doy} dias · ${daysBetween(t, C.quarterEnd(t))} dias restantes no T${C.quarterOf(t)}</small></div>
    <h3>Planejamento</h3><ul>${li('checkCircle', `Tarefas desta semana: <b>${v.done} de ${v.total}</b> concluídas`)}${li('calendarCheck', `<b>${plural(meetingsOn(t).length, 'compromisso')}</b> marcado hoje`)}</ul>
    <h3>Bem-estar</h3><ul>${li('repeat', `Hábitos: <b>${C.habitsDone(t).length} de ${C.habits().length}</b> concluídos`)}${li('smiley', m ? `Humor de hoje: <b>${esc(FACE_WORDS[m])}</b>` : 'Humor ainda não registrado')}${li('timer', `Trabalho profundo hoje: <b>${C.deepMins(t)} min</b>`)}</ul>
    <h3>Vida</h3><ul>${li('wallet', `Patrimônio líquido: <b>${amt(C.netWorthNow())}</b>`)}${li('inbox', `Caixa de entrada: <b>${plural(items('capture').filter(x => x.status !== 'done').length, 'item', 'itens')}</b> para organizar`)}</ul></div></section>`;
}
/** The three planners, each a coloured file folder with its name on the tab. */
function plannerCards() {
  const t = today(); const d = parseDay(t); const y = d.getFullYear(); const v = C.velocity(); const top = C.top3(t);
  const tone = { yellow: 't3', blue: 't1', green: 't4', pink: 't2' };
  const one = (title, href, sub, tag) => `<a class="pcard folder ${tone[tag[1]]}" href="${href}"><span class="folder-body"><span class="label">${esc(sub)}</span><b class="pc-t">${esc(title)}</b><span class="tag">${esc(tag[0])}</span></span></a>`;
  return `<section class="planners-blk"><header class="sec-head"><h2>Seus <em>Planejadores</em></h2></header>
    <div class="pcards">${one('Hoje', '#/plan?tab=day', DAYS_LONG[d.getDay()], [top.length ? `${plural(top.length, 'Prioridade')}` : 'Livre', 'yellow'])}${one('Esta Semana', '#/plan?tab=week', `Semana ${C.isoWeek(t)}`, [`${v.done}/${v.total} concluídas`, 'blue'])}${one(MONTHS_LONG[d.getMonth()], '#/plan?tab=month', `Este mês · ${y}`, [`Faltam ${daysBetween(t, monthEnd(t))} Dias`, 'green'])}</div></section>`;
}

// ---------------------------------------------------------------------
// Today's focus: meetings and the top three
// ---------------------------------------------------------------------
ACTIONS['task-done'] = async (b) => { const t = byId(b.dataset.id); if (!t) return; const done = t.status !== 'done'; try { await patch(t, { status: done ? 'done' : 'todo', data: { doneOn: done ? today() : null } }); if (done) await sparkleWin('Concluído. Ótimo.', b); rerender(); } catch (e) { fail(e); } };
ACTIONS['habit-tick'] = async (b) => { const d = b.dataset.day || today(); const all = { ...(D().habitsDone || {}) }; const l = new Set(all[d] || []); const on = !l.has(b.dataset.id); on ? l.add(b.dataset.id) : l.delete(b.dataset.id); all[d] = [...l]; await saveData({ habitsDone: all }); if (on) await sparkleWin('', b); rerender(); };
ACTIONS['mood-set'] = async (b) => { const d = b.dataset.day || today(); await saveData({ mood: { ...(D().mood || {}), [d]: Number(b.dataset.v) } }); toast(`Sentimento: ${FACE_WORDS[Number(b.dataset.v)].toLowerCase()}. Registrado.`); rerender(); };
export const meetingsOn = C.meetingsOn;
export const taskRow = (t, opts = {}) => { const c = C.carried(t); const p = t.parent_id && byId(t.parent_id); return `<li class="task ${t.status === 'done' ? 'done' : ''} pr-${t.cat || 'med'}"><button class="tick" data-action="task-done" data-id="${esc(t.id)}" aria-pressed="${t.status === 'done'}" aria-label="${t.status === 'done' ? 'Marcar como pendente' : 'Concluir'}: ${esc(t.title)}">${icon('check')}</button><span class="task-t"><button class="link-plain" data-action="edit" data-id="${esc(t.id)}">${esc(t.title)}</button><small>${[c ? `${icon('arrowCircle')} adiada ${plural(c, 'dia')}` : '', p ? esc(p.title) : '', opts.day && t.day ? esc(C.taskDay(t) === today() ? 'hoje' : t.day) : ''].filter(Boolean).join(' · ')}</small></span>${t.cat === 'high' ? '<span class="prio" aria-label="Prioridade alta">!</span>' : ''}${opts.weekPriority ? `<button class="week-priority-toggle" data-action="week-priority" data-id="${esc(t.id)}" aria-pressed="${Boolean(dget(t, 'weekPriority'))}" aria-label="${dget(t, 'weekPriority') ? 'Remover das prioridades' : 'Definir como prioridade'}">${icon('star')}</button>` : ''}</li>`; };
function focus() {
  const t = today(); const m = meetingsOn(t); const ranked = daySnapshot().rank; const top = ranked.slice(0,3).map(r=>r.t); const openToday = ranked.filter(r=>r.t.day).length;
  return card(`Foco de <em>Hoje</em>`, `<div class="focus-cols">
    <div class="fc"><h3>${icon('clock')} Reuniões e blocos</h3>${m.length ? `<ul class="meets">${m.map(x => `<li class="tn-${esc(x.tone)}" ${x.color ? `style="--block-color:${x.color}"` : ''}><span class="mt-at">${x.at ? esc(hhmm(x.at)) : 'Dia inteiro'}</span><button class="link-plain" data-action="edit" data-id="${esc(x.id)}">${esc(x.t)}</button>${x.meet ? `<small>${icon('users')}</small>` : ''}</li>`).join('')}</ul>` : `<p class="small muted">Nada marcado. Seu dia está livre.</p>`}</div>
    <div class="fc"><h3>${icon('target')} Top 3</h3>${top.length ? `<ol class="tasks top">${top.map(x => taskRow(x)).join('')}</ol>` : `<p class="small muted">Nenhuma tarefa aberta para hoje.</p>`}${openToday > 3 ? `<a class="small" href="#/plan?tab=day">+ ${openToday - 3} mais hoje</a>` : ''}</div>
  </div>`, { cls: 'focus-card', tone: 't2' });
}

// ---------------------------------------------------------------------
// The inbox: drop anything in, sort it later
// ---------------------------------------------------------------------
FORMS['cap-add'] = async (f) => { const t = f.elements.t.value.trim(); if (!t) return; try { await capture(t); f.reset(); rerender(); setTimeout(() => document.getElementById('cap-in')?.focus(), 30); } catch (e) { fail(e); } };
ACTIONS['cap-date-task'] = (button) => {
  const item = byId(button.dataset.id);
  if (item?.kind !== 'capture') return;
  openModal(modalShell('Transformar em tarefa',
    `<label class="field"><span>Data da tarefa</span><input class="input" type="date" name="day" value="${today()}" required></label>`,
    '<button type="button" class="btn ghost" data-action="close-modal">Cancelar</button><button class="btn solid">Criar tarefa</button>',
    { form: 'cap-date-task', attrs: `data-id="${esc(item.id)}"` }));
};
FORMS['cap-date-task'] = async (form) => {
  const item = byId(form.dataset.id);
  if (item?.kind !== 'capture') return;
  const date = form.elements.day;
  if (!date.reportValidity()) return;
  try {
    await patch(item, { kind: 'task', day: date.value, cat: 'med', status: 'todo', body: item.url || '', data: { fixedDate: true } });
    closeModal();
    toast('Tarefa criada no Planejamento Estratégico.');
    rerender();
  } catch (error) { fail(error); }
};
ACTIONS['cap-del'] = async (b) => { try { await remove(b.dataset.id); rerender(); } catch (e) { fail(e); } };
export function inbox(opts = {}) {
  const l = sortBy(items('capture').filter(x => x.status !== 'done'), x => x.created_at, -1);
  return card(`A <em>Caixa de Entrada</em>`, `<form class="cap-form" data-form="cap-add" autocomplete="off"><label class="sr-only" for="cap-in">Capturar</label><input class="input" id="cap-in" name="t" maxlength="600" placeholder="Uma ideia, tarefa ou link…"><button class="btn solid" aria-label="Adicionar à caixa de entrada">${icon('plus')}</button></form>
    ${l.length ? `<ul class="caps">${l.slice(0, opts.all ? 100 : 6).map(x => `<li><span class="cap-k k-${esc(x.cat || 'thought')}">${icon({ link: 'link', task: 'checkCircle' }[x.cat] || 'lightbulb')}</span><span class="cap-t">${x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title)}</a>` : esc(x.title)}</span>
      <span class="cap-sort" role="group" aria-label="Ações do item"><button class="icon-btn sm" data-action="edit" data-id="${esc(x.id)}" title="Editar" aria-label="Editar">${icon('edit')}</button><button class="icon-btn sm" data-action="cap-date-task" data-id="${esc(x.id)}" title="Definir data para virar tarefa" aria-label="Definir data para virar tarefa">${icon('calendar')}</button><button class="icon-btn sm" data-action="cap-del" data-id="${esc(x.id)}" aria-label="Excluir">${icon('trash')}</button></span></li>`).join('')}</ul>${l.length > 6 && !opts.all ? `<p class="small muted">${l.length - 6} itens aguardando.</p>` : ''}` : `<p class="small muted cap-empty">Caixa de entrada vazia. Aproveite.</p>`}`, { cls: 'inbox-card' });
}

// ---------------------------------------------------------------------
// The numbers
// ---------------------------------------------------------------------
function metrics() {
  const ms = C.monthsBack(6); const days = C.lastDays(30); const moods = days.map(C.moodOn);
  const logged = moods.filter(Boolean); const avg = logged.length ? logged.reduce((a, b) => a + b, 0) / logged.length : null;
  return `<section class="metrics" aria-label="Os números"><header class="sec-head"><span class="label">Calculado com Tudo o que Você Registra</span><h2>Os <em>Números</em></h2></header>
    <div class="metric-grid">
      ${card(`Pulso <em>financeiro</em>`, groupBars(ms.map(m => MONTHS[Number(m.slice(5)) - 1]), [{ name: 'Entradas', tone: 'c4', values: ms.map(C.incomeIn) }, { name: 'Saídas', tone: 'c2', values: ms.map(C.spentIn) }], { fmt: (x) => moneyWhole(x), label: 'Entradas e saídas nos últimos seis meses', h: 210 }), { cls: 'm-money' })}
      ${card(`Tendência de <em>humor</em>`, `${lineChart(days.map(d => `${parseDay(d).getDate()}`), [{ name: 'Humor', tone: 'c2', values: moods }], { min: 1, max: 5, ticks: [1, 3, 5], fmt: (x) => FACE_WORDS[Math.round(x)] || '', label: 'Humor nos últimos 30 dias', h: 190 })}
        <div class="mood-today"><span class="small muted">Hoje:</span>${faces('mood-set', C.moodOn())}</div><p class="small muted">${avg ? `Média de 30 dias: ${FACE_WORDS[Math.round(avg)].toLowerCase()} (${avg.toFixed(1)} de 5).` : 'Registre um humor para iniciar o gráfico.'}</p>`, { cls: 'm-mood' })}
    </div></section>`;
}

/** The greeting, with what's on now and what's next. */
ACTIONS['home-refresh'] = () => {
  if (homeWidgetLayoutsDirty) { toast('Salve as edições do layout antes de atualizar.', { error: true }); return; }
  window.location.reload();
};

async function saveHomeLayoutProfiles(profiles, activeId, widgets) {
  const savedWidgets = cloneHomeLayouts(widgets);
  await persistHomeLayoutProfiles(profiles, activeId, savedWidgets);
  homeWidgetLayouts = savedWidgets;
  homeWidgetLayoutsDirty = false;
  rerender();
}
async function createHomeLayoutProfile(name) {
  if (homeWidgetLayoutsDirty) {
    toast('Salve ou cancele as edições do layout antes de criar outro.', { error: true });
    return;
  }
  const profiles = homeLayoutProfiles();
  const activeId = activeHomeLayoutProfileId(profiles);
  const widgets = cloneHomeLayouts(homeWidgetLayouts || readHomeWidgetLayouts());
  const updated = profiles.map(profile => profile.id === activeId ? { ...profile, widgets } : profile);
  const profile = { id: `home-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, name, widgets: cloneHomeLayouts(widgets) };
  updated.push(profile);
  await saveHomeLayoutProfiles(updated, profile.id, profile.widgets);
  toast(`Layout “${name}” criado.`);
}
ACTIONS['home-layout-profile-create'] = async () => {
  const name = window.prompt('Nome do novo layout', 'Meu layout');
  if (!name?.trim()) return;
  try { await createHomeLayoutProfile(name.trim().slice(0, 60)); } catch (error) { fail(error); }
};
ACTIONS['home-layout-profile-duplicate'] = async () => {
  const profiles = homeLayoutProfiles();
  const current = profiles.find(profile => profile.id === activeHomeLayoutProfileId(profiles));
  if (!current) return;
  try { await createHomeLayoutProfile(`${current.name} (cópia)`.slice(0, 60)); } catch (error) { fail(error); }
};
ACTIONS['home-layout-profile-rename'] = async () => {
  const profiles = homeLayoutProfiles();
  const activeId = activeHomeLayoutProfileId(profiles);
  const current = profiles.find(profile => profile.id === activeId);
  if (!current) return;
  const name = window.prompt('Nome do layout', current.name);
  if (!name?.trim()) return;
  try {
    const updated = profiles.map(profile => profile.id === activeId ? { ...profile, name: name.trim().slice(0, 60) } : profile);
    await persistHomeLayoutProfiles(updated, activeId, readHomeWidgetLayouts());
    rerender();
  } catch (error) { fail(error); }
};
ACTIONS['home-layout-profile-default'] = async () => {
  const activeId = activeHomeLayoutProfileId();
  try {
    await persistHomeLayoutProfiles(homeLayoutProfiles(), activeId, readHomeWidgetLayouts(), { homeDefaultLayoutProfile: activeId });
    toast('Layout definido como padrão.');
  } catch (error) { fail(error); }
};
ACTIONS['home-layout-profile-delete'] = async () => {
  const profiles = homeLayoutProfiles();
  const activeId = activeHomeLayoutProfileId(profiles);
  const current = profiles.find(profile => profile.id === activeId);
  if (!current || profiles.length < 2) {
    toast('Mantenha pelo menos um layout salvo.', { error: true });
    return;
  }
  if (!window.confirm(`Excluir o layout “${current.name}”?`)) return;
  const remaining = profiles.filter(profile => profile.id !== activeId);
  const nextId = remaining[0].id;
  try {
    const widgets = cloneHomeLayouts(remaining[0].widgets);
    await persistHomeLayoutProfiles(remaining, nextId, widgets,
      layoutData().homeDefaultLayoutProfile === activeId ? { homeDefaultLayoutProfile: nextId } : {});
    homeWidgetLayouts = widgets;
    homeWidgetLayoutsDirty = false;
    rerender();
  } catch (error) { fail(error); }
};
ACTIONS['home-layout-profile-export'] = () => {
  const profile = homeLayoutProfiles().find(item => item.id === activeHomeLayoutProfileId());
  if (!profile) return;
  const file = new Blob([JSON.stringify({ version: 1, name: profile.name, widgets: profile.widgets }, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${profile.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'home-layout'}.json`;
  link.click();
  URL.revokeObjectURL(url);
};
async function importHomeLayoutProfile(file) {
  try {
    const data = JSON.parse(await file.text());
    if (data.version !== 1 || typeof data.name !== 'string' || !data.widgets || typeof data.widgets !== 'object' || Array.isArray(data.widgets)) {
      throw new Error('Arquivo de layout inválido.');
    }
    const widgets = {};
    for (const [id, value] of Object.entries(data.widgets)) {
      if (!/^[\w-]{1,700}$/.test(id) || !value || typeof value !== 'object' || Array.isArray(value)) continue;
      const state = {};
      for (const key of ['x', 'y', 'width', 'height', 'rotation']) {
        if (Number.isFinite(value[key])) state[key] = Math.max(-10000, Math.min(10000, value[key]));
      }
      for (const key of ['hidden', 'locked', 'lockX', 'lockY']) {
        if (typeof value[key] === 'boolean') state[key] = value[key];
      }
      if (typeof value.groupId === 'string' && /^[\w-]{1,100}$/.test(value.groupId)) state.groupId = value.groupId;
      widgets[id] = state;
    }
    const profiles = homeLayoutProfiles();
    const profile = {
      id: `import-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: data.name.trim().slice(0, 60) || 'Layout importado',
      widgets,
    };
    profiles.push(profile);
    await saveHomeLayoutProfiles(profiles, profile.id, widgets);
    toast('Layout importado.');
  } catch (error) { fail(error); }
}

function greetRow() {
  const greeting = D().homeGreeting || {};
  const name = greeting.name || firstName(); const t = today(); const d = parseDay(t);
  return `<div class="greet"><div><span class="label">${esc(DAYS_LONG[d.getDay()])}, ${d.getDate()} de ${esc(MONTHS_LONG[d.getMonth()])} de ${d.getFullYear()}</span><h1 class="greet-h"><span>${esc(C.greeting())}${name ? ',' : ''}<svg class="greet-sparkle" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 4c4 26 20 42 46 46-26 4-42 20-46 46-4-26-20-42-46-46 26-4 42-20 46-46Z"></path></svg></span>${name ? `<em class="marca-texto">${esc(name)}.</em>` : ''}</h1><p class="greet-quote">${esc(greeting.phrase || 'A goal without a plan is just a wish')}</p></div>
  </div>`;
}

export function homeLayoutProfileSwitcher() {
  const profiles = homeLayoutProfiles();
  const active = activeHomeLayoutProfileId(profiles);
  const disabled = S.ui.editHomeLayout ? 'disabled' : '';
  return `<div class="home-profile-switcher">
    <label><span>Layout</span><select data-home-layout-profile aria-label="Layout da página inicial" ${S.ui.editHomeLayout ? 'disabled' : ''}>${profiles.map(profile => `<option value="${esc(profile.id)}" ${profile.id === active ? 'selected' : ''}>${esc(profile.name)}</option>`).join('')}</select></label>
    <button type="button" class="btn sm" data-action="home-layout-profile-create" ${disabled}>Novo layout</button>
    <button type="button" class="btn sm home-studio-mobile-action" data-action="home-studio-toggle" aria-pressed="${Boolean(S.ui.homeStudioOpen)}">Widget Studio</button>
    <details ${disabled ? 'inert' : ''}><summary aria-label="Gerenciar layouts" title="Gerenciar layouts">•••</summary><div class="home-profile-menu">
      <button type="button" data-action="home-layout-profile-duplicate" ${disabled}>Duplicar layout</button>
      <button type="button" data-action="home-layout-profile-rename" ${disabled}>Renomear layout</button>
      <button type="button" data-action="home-layout-profile-default" ${disabled}>Definir como padrão</button>
      <button type="button" data-action="home-layout-profile-delete" ${disabled}>Excluir layout</button>
      <button type="button" data-action="home-layout-profile-export" ${disabled}>Exportar layout</button>
      <label>Importar layout<input type="file" accept="application/json,.json" data-home-profile-import ${disabled}></label>
    </div></details>
  </div>`;
}

const energies = ['','Baixa','Média','Alta'];
function daySnapshot(){
  const day=today(), now=new Date(), minute=now.getHours()*60+now.getMinutes();
  const end=minutes(D().fitEnd)??1320, energy=Number(D().fitEnergyLog?.[day])||2;
  const events=agendaClockEvents(day);
  const free=freeTime(events,minute,end);
  return {day,minute,end,energy,events,...free,rank:choices(C.tasks(),day,free.available,energy)};
}
function fitLabel(s){
  if(s.available)return span(s.available)+' livres agora';
  return s.gaps.length?'Livre às '+at(s.gaps[0][0]):'Resumo';
}
function fitButton(){
  return '<button type="button" class="btn sm fit-launch" data-action="fit-open" title="Meu dia · Humor, energia e prioridades">'+icon('clock')+'Meu dia · <span data-fit-summary>'+fitLabel(daySnapshot())+'</span></button>';
}
function fitReport(s){
  const {events,gaps,total,available,rank,end,minute}=s;
  const suggestions=rank.filter(r=>r.fits).slice(0,3);
  const current=events.find(e=>e.start<=minute&&minute<(e.end>e.start?e.end:e.start+30));
  const next=events.find(e=>e.start>minute);
  return `<div class="fit-stats"><div>Agora<strong>${available?span(available):minute>=end?'Dia encerrado':'Ocupado'}</strong></div><div>Livre até ${at(end)}<strong>${span(total)}</strong></div></div>
  <p class="small">${current?'Em andamento · '+esc(current.t)+'<br>':''}${next?'A seguir · '+at(next.start)+' · '+esc(next.t):'Sem próximos compromissos com horário.'}</p>
  ${gaps.length?`<div class="fit-gaps">${gaps.map(([a,b])=>`<span>${at(a)} – ${at(b)}</span>`).join('')}</div>`:''}
  <h3>O que cabe agora?</h3>
  ${suggestions.length?'<p class="small">Escolha uma das opções para este intervalo.</p>':`<p class="small">${!available?'Sem intervalo livre agora.':rank.length?'Nenhuma tarefa cabe neste intervalo com a energia selecionada.':'Nenhuma tarefa disponível para hoje.'}</p>`}
  ${suggestions.map(({t,estimate,effort,reason})=>`<button type="button" class="fit-task" data-action="edit" data-id="${esc(t.id)}"><b>${esc(t.title)}</b><small>${reason} · ${span(estimate)} · Energia ${energies[effort].toLowerCase()}</small></button>`).join('')}
  <h3>Prioridades do dia</h3>
  ${rank.length?rank.slice(0,3).map(({t,reason},i)=>`<p class="small"><b>${i+1}. ${esc(t.title)}</b> · ${reason} · ${PRIORITIES[t.cat]||'Média'}</p>`).join(''):'<p class="small">Nenhuma pendência disponível.</p>'}
  <details class="small"><summary>Como funciona?</summary>Somamos os intervalos livres até o fim do dia, sem duplicar sobreposições. Reservamos 30 min para compromissos sem término e ignoramos os sem horário. As prioridades consideram atraso, data, importância e andamento. As sugestões também precisam caber no tempo e na energia disponíveis. Tarefas sem estimativa usam 25 min e energia média. Ajuste esses valores ao editar a tarefa.</details>`;
}
ACTIONS['fit-open']=()=>{
  const s=daySnapshot();
  const options=(labels,value)=>labels.map((label,i)=>!i?'':`<option value="${i}" ${value===i?'selected':''}>${label}</option>`).join('');
  openModal(modalShell('Meu dia',`<div class="fit-controls">
    <label>Humor<select class="input" name="mood"><option value="">Sem registro</option>${options(FACE_WORDS,Number(D().mood?.[s.day]))}</select></label>
    <label>Energia<select class="input" name="energy"><option value="">Automática (média)</option>${options(energies,Number(D().fitEnergyLog?.[s.day]))}</select></label>
    <label>Fim do dia<input required class="input" type="time" name="end" value="${at(s.end)}"></label></div>
    <div class="fit-report">${fitReport(s)}</div>`,
    '<button class="btn solid">Salvar preferências</button>',{form:'fit-save',attrs:`data-day="${s.day}"`}));
  const report=document.querySelector('.fit-report');
  report.closest('form').addEventListener('change',refreshFit);
};
function refreshFit(){
  const report=document.querySelector('.fit-report');
  if(!report)return;
  const f=report.closest('form'),s=daySnapshot();
  s.energy=Number(f.elements.energy.value)||2;
  s.end=minutes(f.elements.end.value)??s.end;
  Object.assign(s,freeTime(s.events,s.minute,s.end));
  s.rank=choices(C.tasks(),s.day,s.available,s.energy);
  const html=fitReport(s);
  if(report.dataset.stamp!==[s.minute,s.energy,s.end].join('-')){
    const expanded=report.querySelector('details')?.open;
    report.innerHTML=html;report.querySelector('details').open=!!expanded;
    report.dataset.stamp=[s.minute,s.energy,s.end].join('-');
  }
}
FORMS['fit-save']=async f=>{
  if(!f.reportValidity())return;
  const day=f.dataset.day,mood={...D().mood},fitEnergyLog={...D().fitEnergyLog};
  for(const [field,log] of [['mood',mood],['energy',fitEnergyLog]]){
    if(f.elements[field].value)log[day]=Number(f.elements[field].value);else delete log[day];
  }
  try{await saveData({mood,fitEnergyLog,fitEnd:f.elements.end.value});closeModal();rerender();toast('Preferências salvas.')}catch(e){fail(e)}
};

function viewHome(r) {
  // All controllers for this render must mutate the same isolated draft.
  if (!homeWidgetLayoutsDirty) homeWidgetLayouts = savedHomeWidgetLayouts();
  const customWidgets = renderHomeStudioWidgets();
  return `${greetRow()}
    <div class="home-acts">${fitButton()}<button class="btn sm solid" data-action="quick" data-v="note">${icon('inbox')} Capturar</button><button class="btn sm" data-action="quick" data-v="task">${icon('checkCircle')} Tarefa</button><button class="btn sm" data-action="quick" data-v="block">${icon('clock')} Reunião</button><button class="btn sm" data-action="quick" data-v="txn">${icon('wallet')} Dinheiro</button></div>
    ${orbit()}
    ${visionBand()}
    <div class="home-grid">
      <div class="hg-main">${focus()}${plannerCards()}${inbox()}</div>
      <aside class="hg-right">${agendaClock()}${moneyCard()}${calWidget()}</aside>
    </div>
    ${customWidgets ? `<section class="home-studio-widgets" aria-label="Widgets personalizados">${customWidgets}</section>` : ''}
    ${S.ui.homeStudioOpen ? renderHomeStudioPanel() : ''}`;
}
export const VIEWS_HOME = { home: viewHome };

