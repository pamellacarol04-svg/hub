// Home: the front page, in the atelier style. The grand vision board in a pinstriped frame with the
// year's word, a big greeting with what's on now and next, the four planners as file folders, Today's focus (meetings and
// the top three), the inbox, the numbers (money in vs out, task velocity, mood)
// and, down the side, money this month, what's coming up, the month on one card, the month's vibe
// photo and an evergreen summary of the day, week, quarter and year.
import { S, $, esc, icon, sparkle, ACTIONS, FORMS, hooks, rerender, fail, toast, today, addDays, parseDay, monthEnd, DAYS_LONG, MONTHS_LONG, MONTHS, daysBetween, firstName, plural, moneyWhole, hhmm, openModal, modalShell, closeModal, confirmButton, DEMO } from '../core.js';
import { items, byId, save, patch, remove, dget, sortBy, addBtn, PRIORITIES, LIFE_AREAS, EXP_CATS, blockColor } from '../kinds.js';
import { photosOf, PICK_HOOKS, addPhotos, img } from '../photos.js';
import { readClockColors } from '../clock-colors.js';
import { donut, lineChart, groupBars } from '../ui.js';
import { db } from '../data.js';
import { GROUPS } from './lightbox.js';
import { D, saveData, card, hubHead, photoDrop, polaroid, sparkleWin, emptyNote, capture, faces, FACE_WORDS, meter, amt } from './common.js?v=knowledge-library-removed-v1';
import { GUIDE_SNAP_DISTANCE, snapVisionBoardRect, visionBand } from './home-vision-board.js?v=home-vb-fonts-v5';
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
const CLOCK_TONES = { sky: 'var(--c1)', blush: 'var(--c2)', butter: 'var(--c3)', sage: 'var(--c4)', lilac: 'var(--c6)' };
const clockMinutes = (value) => {
  const match = String(value || '').match(/^([01]\d|2[0-3]):([0-5]\d)$/);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
};
const clockPoint = (minute, radius) => {
  const angle = ((minute % 1440) / 1440) * Math.PI * 2 + Math.PI / 2;
  return { x: 120 + Math.cos(angle) * radius, y: 120 + Math.sin(angle) * radius };
};
const clockArc = (start, end, radius) => {
  const duration = Math.min(1440, end - start);
  if (duration <= 0) return '';
  if (duration >= 1440) return `M 120 ${120 - radius} A ${radius} ${radius} 0 1 1 120 ${120 + radius} A ${radius} ${radius} 0 1 1 120 ${120 - radius}`;
  const a = clockPoint(start, radius); const b = clockPoint(end, radius);
  return `M ${a.x.toFixed(2)} ${a.y.toFixed(2)} A ${radius} ${radius} 0 ${duration > 720 ? 1 : 0} 1 ${b.x.toFixed(2)} ${b.y.toFixed(2)}`;
};
const agendaClockEvents = () => meetingsOn(today()).flatMap(event => {
  const start = clockMinutes(event.at);
  if (start === null) return [];
  const rawEnd = clockMinutes(event.to);
  const end = rawEnd === null ? null : rawEnd < start ? rawEnd + 1440 : rawEnd;
  return [{ ...event, start, end, color: event.color || CLOCK_TONES[event.tone] || 'var(--c1)' }];
});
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
let agendaClockInterval = null;
function updateAgendaClock() {
  const clock = document.querySelector('[data-agenda-clock]');
  if (!clock) { clearInterval(agendaClockInterval); agendaClockInterval = null; return; }
  if (clock.dataset.day !== today()) { rerender(); return; }
  const now = new Date();
  const minute = now.getHours() * 60 + now.getMinutes();
  const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const timeNode = clock.querySelector('[data-clock-time]');
  const messageNode = clock.querySelector('[data-clock-message]');
  if (timeNode) timeNode.textContent = time;
  if (messageNode) messageNode.textContent = agendaClockMessage(minute, agendaClockEvents());
  clock.querySelectorAll('[data-clock-minute]').forEach(dot => {
    const isPast = Number(dot.dataset.clockMinute) <= minute;
    dot.classList.toggle('is-past', isPast);
  });
}
hooks.after.push(() => {
  clearInterval(agendaClockInterval);
  agendaClockInterval = document.querySelector('[data-agenda-clock]') ? setInterval(updateAgendaClock, 30_000) : null;
  if (agendaClockInterval) updateAgendaClock();
});
let guideTimer;
let suppressedLayoutClick = null;
let suppressedLayoutClickTimer;
if (typeof document !== 'undefined') {
  document.addEventListener('click', event => {
    const widget = event.target.closest?.('.home-layout-widget, .home-vb-canvas, .day-clock');
    if (!suppressedLayoutClick || widget !== suppressedLayoutClick) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    suppressedLayoutClick = null;
    clearTimeout(suppressedLayoutClickTimer);
  }, true);
}

function clearLayoutGuides() {
  clearTimeout(guideTimer);
  document.querySelector('.home-layout-guides')?.remove();
}

function showLayoutGuides(block) {
  const main = block?.closest('.is-editing-home-layout');
  if (!main) return;
  let overlay = main.querySelector('.home-layout-guides');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.className = 'home-layout-guides';
    overlay.setAttribute('aria-hidden', 'true');
    overlay.innerHTML = '<span class="layout-outline"></span><span class="layout-line-x"></span><span class="layout-line-y"></span><span class="layout-size"></span>';
    main.append(overlay);
  }
  const rect = block.getBoundingClientRect();
  const peers = [...main.querySelectorAll('.home-layout-widget, .home-vb-widget, .day-clock')]
    .filter(node => node !== block && !node.contains(block) && !block.contains(node))
    .map(node => node.getBoundingClientRect())
    .filter(box => box.width && box.height && box.bottom > 0 && box.top < window.innerHeight);
  const marks = (box, start, end) => [box[start], (box[start] + box[end]) / 2, box[end]];
  const match = (start, end) => {
    let closest;
    let distance = GUIDE_SNAP_DISTANCE + 1;
    for (const peer of [main.getBoundingClientRect(), ...peers]) {
      for (const line of marks(peer, start, end)) {
        for (const point of marks(rect, start, end)) {
          const gap = Math.abs(line - point);
          if (gap <= GUIDE_SNAP_DISTANCE && gap < distance) {
            distance = gap;
            closest = line;
          }
        }
      }
    }
    return closest;
  };
  const [outline, vertical, horizontal, size] = overlay.children;
  Object.assign(outline.style, {
    left: rect.left + 'px', top: rect.top + 'px',
    width: rect.width + 'px', height: rect.height + 'px',
  });
  const x = match('left', 'right');
  const y = match('top', 'bottom');
  vertical.hidden = x === undefined;
  horizontal.hidden = y === undefined;
  if (x !== undefined) vertical.style.left = x + 'px';
  if (y !== undefined) horizontal.style.top = y + 'px';
  size.textContent = Math.round(rect.width) + ' × ' + Math.round(rect.height) + ' px';
  size.style.left = Math.max(4, Math.min(window.innerWidth - 110, rect.left + 8)) + 'px';
  size.style.top = Math.max(4, Math.min(window.innerHeight - 28, rect.bottom + 6)) + 'px';
}

function homeLayoutPeerRects(main, block) {
  const bounds = main.getBoundingClientRect();
  return [...main.querySelectorAll('.home-layout-widget, .home-vb-widget, .day-clock')]
    .filter(node => node !== block && !node.contains(block) && !block.contains(node))
    .map(node => {
      const rect = node.getBoundingClientRect();
      return { left: rect.left - bounds.left, top: rect.top - bounds.top, width: rect.width, height: rect.height };
    })
    .filter(rect => rect.width > 0 && rect.height > 0);
}

function snapHomeLayoutPosition(block, main, nextX, nextY, currentX, currentY, peers) {
  const bounds = main.getBoundingClientRect();
  const rect = block.getBoundingClientRect();
  const candidate = {
    left: rect.left - bounds.left - currentX + nextX,
    top: rect.top - bounds.top - currentY + nextY,
    width: rect.width,
    height: rect.height,
  };
  const snapped = snapVisionBoardRect(candidate, peers, {
    canvasWidth: bounds.width,
    canvasHeight: bounds.height,
  }).rect;
  return {
    x: nextX + snapped.left - candidate.left,
    y: nextY + snapped.top - candidate.top,
  };
}

function widgetHandle(handle, begin, save, canStart = () => true) {
  const block = handle.closest('.home-layout-widget, .home-vb-widget, .day-clock-frame, .day-clock');
  const showGuides = !handle.matches('.home-widget-rotate');
  let drag;
  const finishDrag = event => {
    if (!drag || (event?.pointerId !== undefined && drag.id !== event.pointerId)) return;
    const finished = drag;
    drag = null;
    window.removeEventListener('pointerup', finishDrag);
    window.removeEventListener('pointercancel', finishDrag);
    window.removeEventListener('blur', finishDrag);
    if (handle.hasPointerCapture(finished.id)) handle.releasePointerCapture(finished.id);
    clearLayoutGuides();
    if (finished.moved) save();
    if (finished.moved && handle.matches('.home-layout-widget, .home-vb-canvas, .day-clock')) {
      suppressedLayoutClick = handle;
      clearTimeout(suppressedLayoutClickTimer);
      suppressedLayoutClickTimer = setTimeout(() => { suppressedLayoutClick = null; }, 0);
    }
  };
  handle.addEventListener('pointerdown', event => {
    if (event.button !== 0 || drag || !canStart(event)) return;
    clearLayoutGuides();
    if (showGuides) showLayoutGuides(block);
    handle.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.pageX, y: event.pageY, moved: false, update: begin(event) };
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
    drag.update(event.pageX - drag.x, event.pageY - drag.y, event);
    if (showGuides) showLayoutGuides(block);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) handle.addEventListener(type, finishDrag);
  handle.addEventListener('keydown', event => {
    if (event.target !== handle) return;
    const delta = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] }[event.key];
    if (!delta) return;
    event.preventDefault();
    begin()(...delta);
    clearLayoutGuides();
    showLayoutGuides(block);
    guideTimer = setTimeout(clearLayoutGuides, 700);
    save();
  });
}

hooks.after.push(() => {
  const board = document.querySelector('.home-vb-widget');
  const canvas = board?.querySelector('.home-vb-canvas');
  const main = board?.closest('main');
  if (!canvas || !main || board.querySelector('.home-vb-present')) return;
  canvas.tabIndex = S.ui.editHomeLayout ? 0 : -1;
  const storageKey = 'hub-home-vision-layout';
  let layout = {};
  try { layout = JSON.parse(localStorage.getItem(storageKey)) || {}; } catch {}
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
    try {
      localStorage.setItem(storageKey, JSON.stringify({
        x, y, width: parseFloat(board.style.width),
        height: parseFloat(canvas.style.getPropertyValue('--home-vb-height')),
      }));
    } catch {}
  };
  resize(layout.width, layout.height);
  position(Number.isFinite(layout.x) ? layout.x : 0, Number.isFinite(layout.y) ? layout.y : 0);
  widgetHandle(canvas, () => {
    const peers = homeLayoutPeerRects(main, board);
    const startX = x;
    const startY = y;
    return (dx, dy) => {
      const snapped = snapHomeLayoutPosition(board, main, startX + dx, startY + dy, x, y, peers);
      position(snapped.x, snapped.y);
    };
  }, save, event => S.ui.editHomeLayout && !event.target.closest('[data-vb-object], button, input, select, textarea, label, form, [contenteditable="true"]'));
  widgetHandle(board.querySelector('[data-board-resize]'), () => {
    const width = board.getBoundingClientRect().width;
    const height = canvas.getBoundingClientRect().height;
    return (dx, dy) => {
      resize(width + dx, height + dy);
      position(x, y);
    };
  }, save);
});

const homeWidgets = [
  ['.greet', 'greeting', 'Saudação'],
  ['.home-acts', 'shortcuts', 'Atalhos'],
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
const homeWidgetLayoutKey = 'hub-home-widget-layouts';
let homeWidgetLayouts = null;
let homeWidgetLayoutsDirty = false;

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
  if (!homeWidgetLayoutsDirty || !homeWidgetLayouts) {
    if (DEMO) {
      try { homeWidgetLayouts = JSON.parse(localStorage.getItem(homeWidgetLayoutKey)) || {}; } catch { homeWidgetLayouts = {}; }
    } else {
      homeWidgetLayouts = D().homeWidgetLayouts || {};
    }
  }
  const layouts = homeWidgetLayouts;
  main.classList.toggle('is-editing-home-layout', Boolean(S.ui.editHomeLayout));
  if (!S.ui.editHomeLayout) S.ui.homeLayoutSelectedId = null;
  main.addEventListener('click', event => {
    if (!S.ui.editHomeLayout || event.target.closest('button, input, select, textarea, label, form, a, [data-action], [data-bind], [contenteditable="true"]')) return;
    const widget = event.target.closest('.home-layout-widget');
    main.querySelectorAll('.home-layout-widget').forEach(block => {
      block.classList.toggle('is-selected', block === widget);
    });
    S.ui.homeLayoutSelectedId = widget?.dataset.homeLayoutId || null;
  });
  main.addEventListener('keydown', event => {
    if (!S.ui.editHomeLayout || event.key !== 'Escape') return;
    S.ui.homeLayoutSelectedId = null;
    main.querySelectorAll('.home-layout-widget.is-selected').forEach(block => block.classList.remove('is-selected'));
  });

  for (const [selector, id, label] of homeWidgets) {
    let block = main.querySelector(selector);
    if (!block) continue;
    if (block.matches('a')) {
      const frame = document.createElement('div');
      frame.style.display = 'grid';
      block.before(frame);
      frame.append(block);
      block = frame;
    }
    const saved = layouts[id] || {};
    block.classList.add('home-layout-widget');
    block.dataset.homeLayoutId = id;
    block.tabIndex = S.ui.editHomeLayout ? 0 : -1;
    block.classList.toggle('is-selected', Boolean(S.ui.editHomeLayout && S.ui.homeLayoutSelectedId === id));
    let x = 0;
    let y = 0;
    let rotation = Number.isFinite(saved.rotation) ? Math.max(-180, Math.min(180, saved.rotation)) : 0;
    const setRotation = next => {
      const bounded = Math.max(-180, Math.min(180, next));
      rotation = Math.abs(bounded) < 0.01 ? 0 : bounded;
      block.style.rotate = rotation ? `${rotation}deg` : '';
    };
    const resize = (width, height) => {
      if (Number.isFinite(width)) {
        const max = block.parentElement.clientWidth;
        block.style.width = Math.min(max, Math.max(Math.min(125, max), width)) + 'px';
      }
      if (Number.isFinite(height)) block.style.minHeight = Math.max(36, Math.min(1000, height)) + 'px';
    };
    const fitFocusChildWidths = () => {
      if (id !== 'focus') return;
      const grid = block.querySelector('.focus-cols');
      if (!grid) return;
      const children = [...grid.children].filter(child => child.matches('.fc.home-layout-widget'));
      if (!children.length) return;
      children.forEach(child => { child.style.width = '100%'; });
    };
    const move = (nextX, nextY) => {
      const bounds = main.getBoundingClientRect();
      const rect = block.getBoundingClientRect();
      x = Math.max(bounds.left - rect.left + x, Math.min(bounds.right - rect.right + x, nextX));
      y = Math.max(bounds.top - rect.top + y, Math.min(bounds.bottom - rect.bottom + y, nextY));
      block.style.translate = x || y ? x + 'px ' + y + 'px' : '';
      block.classList.toggle('is-layout-moved', Boolean(x || y));
    };
    const peerRects = () => homeLayoutPeerRects(main, block);
    const save = () => {
      layouts[id] = { x, y, width: parseFloat(block.style.width), height: parseFloat(block.style.minHeight), rotation };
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
    move(Number.isFinite(saved.x) ? saved.x : 0, Number.isFinite(saved.y) ? saved.y : 0);
    widgetHandle(block, () => {
      const bounds = main.getBoundingClientRect();
      const rect = block.getBoundingClientRect();
      const start = { left: rect.left - bounds.left, top: rect.top - bounds.top, width: rect.width, height: rect.height };
      const peers = peerRects();
      const startX = x;
      const startY = y;
      return (dx, dy) => {
        const snapped = snapVisionBoardRect(
          { ...start, left: start.left + dx, top: start.top + dy },
          peers,
          { canvasWidth: bounds.width, canvasHeight: bounds.height },
        ).rect;
        move(startX + snapped.left - start.left, startY + snapped.top - start.top);
      };
    }, save, event => event.target.closest('.home-layout-widget') === block &&
      !event.target.closest('button, input, select, textarea, label, form, [data-action], [data-bind], [contenteditable="true"]'));
    block.addEventListener('keydown', event => {
      if (event.target !== block) return;
      const delta = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] }[event.key];
      if (!delta) return;
      event.preventDefault();
      move(x + delta[0], y + delta[1]);
      showLayoutGuides(block);
      guideTimer = setTimeout(clearLayoutGuides, 700);
      save();
    });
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
      return (dx, dy) => {
        const snapped = snapVisionBoardRect(
          { ...start, width: width + dx, height: height + dy },
          peers,
          { mode: 'resize', canvasWidth: bounds.width, canvasHeight: bounds.height },
        ).rect;
        resize(Math.max(Math.min(125, block.parentElement.clientWidth), snapped.width), Math.max(36, snapped.height));
        fitFocusChildWidths();
        move(x, y);
      };
    }, save);
  }
});

ACTIONS['home-layout-edit'] = button => {
  S.ui.editHomeLayout = true;
  document.querySelector('main#main')?.classList.add('is-editing-home-layout');
  document.querySelectorAll('.home-vb-canvas, .day-clock').forEach(block => { block.tabIndex = 0; });
  button.dataset.action = 'home-layout-save';
  button.setAttribute('aria-pressed', 'true');
  button.textContent = 'Salvar edições';
};
ACTIONS['home-layout-save'] = async button => {
  try {
    await persistHomeWidgetLayouts(homeWidgetLayouts || {});
    homeWidgetLayoutsDirty = false;
    S.ui.editHomeLayout = false;
    S.ui.homeLayoutSelectedId = null;
    clearLayoutGuides();
    const main = document.querySelector('main#main');
    main?.classList.remove('is-editing-home-layout');
    main?.querySelectorAll('.home-layout-widget.is-selected').forEach(block => block.classList.remove('is-selected'));
    document.querySelectorAll('.home-vb-canvas, .day-clock').forEach(block => { block.tabIndex = -1; });
    button.dataset.action = 'home-layout-edit';
    button.setAttribute('aria-pressed', 'false');
    button.textContent = 'Editar layout';
    toast(DEMO ? 'Layout salvo neste navegador.' : 'Layout salvo na sua conta.');
  } catch (e) {
    fail(e);
  }
};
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
  clock.tabIndex = S.ui.editHomeLayout ? 0 : -1;

  let size = 600;
  let x = 0;
  let y = 0;
  try {
    size = Number(localStorage.getItem(dayClockSizeKey)) || size;
    const position = JSON.parse(localStorage.getItem(dayClockPositionKey));
    if (Number.isFinite(position?.x) && Number.isFinite(position?.y)) {
      ({ x, y } = position);
    }
  } catch {}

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
  const applySnappedPosition = (nextX, nextY, peers) => {
    const snapped = snapHomeLayoutPosition(clock, main, nextX, nextY, x, y, peers);
    applyPosition(snapped.x, snapped.y);
  };
  const saveLayout = () => {
    try {
      localStorage.setItem(dayClockSizeKey, String(size));
      localStorage.setItem(dayClockPositionKey, JSON.stringify({ x, y }));
    } catch {}
  };

  applySize(size);
  const savedPosition = { x, y };
  x = y = 0;
  applyPosition(savedPosition.x, savedPosition.y);
  widgetHandle(clock, () => {
    const peers = homeLayoutPeerRects(main, clock);
    const startX = x;
    const startY = y;
    return (dx, dy) => applySnappedPosition(startX + dx, startY + dy, peers);
  }, saveLayout, event => S.ui.editHomeLayout && !event.target.closest('button, input, select, textarea, label, form, [contenteditable="true"]'));
  widgetHandle(handle, () => {
    const width = svg.getBoundingClientRect().width;
    return (dx, dy) => {
      applySize(width + (Math.abs(dx) > Math.abs(dy) ? dx : dy));
      applyPosition(x, y);
    };
  }, saveLayout);

  const pointers = new Map();
  let origin;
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
    if (!S.ui.editHomeLayout || event.button !== 0 || pointers.size >= 2) return;
    event.stopPropagation();
    svg.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, point(event));
    startGesture();
    clearLayoutGuides();
    showLayoutGuides(clock);
    clock.classList.add('is-adjusting');
  });
  svg.addEventListener('pointermove', event => {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, point(event));
    const current = gesture();
    if (origin.distance) applySize(origin.size * current.distance / origin.distance);
    applySnappedPosition(origin.offsetX + current.x - origin.x, origin.offsetY + current.y - origin.y, origin.peers);
    showLayoutGuides(clock);
  });
  const releasePointer = event => {
    if (!pointers.delete(event.pointerId)) return;
    if (pointers.size) startGesture();
    else {
      clock.classList.remove('is-adjusting');
      clearLayoutGuides();
      saveLayout();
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
      <text class="day-clock-message" data-clock-message x="120" y="149">${esc(agendaClockMessage(minute, events))}</text>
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
export const meetingsOn = (d = today()) => sortBy([
  ...items('block').filter(b => b.day === d).map(b => ({ t: b.title, at: dget(b, 'start') || '', to: dget(b, 'end') || '', id: b.id, meet: dget(b, 'meet'), tone: b.cat || 'sky', color: blockColor(b) })),
  ...items('meeting').filter(m => m.day === d && !items('block').some(b => b.day === d && b.title === m.title)).map(m => ({ t: m.title, at: dget(m, 'time') || '', to: '', id: m.id, meet: true, tone: 'blush' })),
  ...items('event').filter(e => e.day === d).map(e => ({ t: e.title, at: dget(e, 'time') || '', to: '', id: e.id, meet: true, tone: 'butter' })),
], m => m.at || '99');
export const taskRow = (t, opts = {}) => { const c = C.carried(t); const p = t.parent_id && byId(t.parent_id); return `<li class="task ${t.status === 'done' ? 'done' : ''} pr-${t.cat || 'med'}"><button class="tick" data-action="task-done" data-id="${esc(t.id)}" aria-pressed="${t.status === 'done'}" aria-label="${t.status === 'done' ? 'Marcar como pendente' : 'Concluir'}: ${esc(t.title)}">${icon('check')}</button><span class="task-t"><button class="link-plain" data-action="edit" data-id="${esc(t.id)}">${esc(t.title)}</button><small>${[c ? `${icon('arrowCircle')} adiada ${plural(c, 'dia')}` : '', p ? esc(p.title) : '', opts.day && t.day ? esc(C.taskDay(t) === today() ? 'hoje' : t.day) : ''].filter(Boolean).join(' · ')}</small></span>${t.cat === 'high' ? '<span class="prio" aria-label="Prioridade alta">!</span>' : ''}${opts.weekPriority ? `<button class="week-priority-toggle" data-action="week-priority" data-id="${esc(t.id)}" aria-pressed="${Boolean(dget(t, 'weekPriority'))}" aria-label="${dget(t, 'weekPriority') ? 'Remover das prioridades' : 'Definir como prioridade'}">${icon('star')}</button>` : ''}</li>`; };
function focus() {
  const t = today(); const m = meetingsOn(t); const top = C.top3(t); const openToday = C.tasksOn(t).filter(x => x.status !== 'done').length;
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

function greetRow() {
  const name = firstName(); const t = today(); const d = parseDay(t);
  return `<div class="greet"><div><span class="label">${esc(DAYS_LONG[d.getDay()])}, ${d.getDate()} de ${esc(MONTHS_LONG[d.getMonth()])} de ${d.getFullYear()}</span><h1 class="greet-h"><span>${esc(C.greeting())}${name ? ',' : ''}<svg class="greet-sparkle" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 4c4 26 20 42 46 46-26 4-42 20-46 46-4-26-20-42-46-46 26-4 42-20 46-46Z"></path></svg></span>${name ? `<em class="marca-texto">${esc(name)}.</em>` : ''}</h1><p class="greet-quote">A goal without a plan is just a wish</p></div>
  </div>`;
}

function viewHome(r) {
  return `${greetRow()}
    <div class="home-acts"><button class="btn sm solid" data-action="quick" data-v="note">${icon('inbox')} Capturar</button><button class="btn sm" data-action="quick" data-v="task">${icon('checkCircle')} Tarefa</button><button class="btn sm" data-action="quick" data-v="block">${icon('clock')} Reunião</button><button class="btn sm" data-action="quick" data-v="txn">${icon('wallet')} Dinheiro</button></div>
    ${visionBand()}
    <div class="home-grid">
      <div class="hg-main">${focus()}${plannerCards()}${inbox()}</div>
      <aside class="hg-right">${agendaClock()}${moneyCard()}${calWidget()}</aside>
    </div>`;
}
export const VIEWS_HOME = { home: viewHome };

