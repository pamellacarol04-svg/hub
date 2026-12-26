import { clockPoint, clockArc, agendaClockEvents } from './agenda-clock.js';
import { S, esc, ACTIONS, FORMS, BINDS, rerender, fail, toast, uid, today, addDays, daysBetween, fmtDay, hhmm, isoDate, parseDay, icon, openModal, modalShell, closeModal } from '../core.js';
import { PRIORITIES, normalizeHexColor, items, byId, dget, sortBy } from '../kinds.js';
import { D, saveData } from './common.js?v=knowledge-library-removed-v1';

import { renderHomeStudyHeatmap, renderHomeStudyHeatFields } from './growth.js?v=tag-links-v2';
import { renderHomeKnowledgeGraph } from './mindvault.js?v=focus-restore-v1';

const CONNECTED_WIDGETS = {
  'today-list': { label: 'Lista de Hoje', category: 'essentials', description: 'Caderno de tarefas do dia com progresso e agrupamento por prioridade.' },
  'radial-clock': { label: 'Relógio de agenda', category: 'essentials', description: 'Mostrador de 24 horas com faixas coloridas para os compromissos do dia.' },
  pomodoro: { label: 'Pomodoro', category: 'academic', description: 'Cronômetro circular de foco com presets e controles de pausa.' },
  upcoming: { label: 'Próximos compromissos', category: 'essentials', description: 'Agenda dos próximos 14 dias.' },
  countdown: { label: 'Contagem regressiva', category: 'essentials', description: 'Dias até uma data escolhida.' },
  reviews: { label: 'Fila de revisão', category: 'academic', description: 'Flashcards novos e revisões pendentes.' },
  'study-goal': { label: 'Meta diária de estudo', category: 'academic', description: 'Progresso com base no tempo de estudo registrado.' },
  habits: { label: 'Hábitos de hoje', category: 'life', description: 'Marque seus hábitos e acompanhe sequências.' },
  'clinical-pearls': { label: 'Flashcard do dia', category: 'academic', description: 'Pergunta e resposta de um baralho existente.' },
  'continue-studying': { label: 'Continuar estudando', category: 'academic', description: 'Aula da última sessão registrada e atalho para o cronômetro.' },
  'project-spotlight': { label: 'Projeto em destaque', category: 'career', description: 'Capa, progresso, próxima tarefa e prazo de um projeto escolhido.' },
  projects: { label: 'Projetos ativos', category: 'career', description: 'Progresso e prazos dos seus projetos.' },
};

import { dueCards, studyMinutesByDay, projectProgress, meetingsOn, habits, habitsDone, habitStreak, projectTasks, isDone, tasks, tasksOn } from '../hub.js';
import { photosOf, img } from '../photos.js';

const DATA_WIDGETS = {
  'study-activity': { label: 'Heatmap de tempo de estudo', description: 'Tempo de estudo por dia, com período e paleta ajustáveis.', render: renderHomeStudyHeatmap },
  'knowledge-graph': { label: 'Grafo do mapa do conhecimento', description: 'Prévia das notas, etiquetas e conexões do mapa.', render: renderHomeKnowledgeGraph },
};
const dataWidget = type => Object.hasOwn(DATA_WIDGETS, type) ? DATA_WIDGETS[type] : null;

export const HOME_WIDGET_CATALOG = Object.freeze([
  { id: 'greeting', label: 'Saudação', category: 'essentials', selector: '.greet', description: 'Data, cumprimento e mensagem de boas-vindas.', availability: 'available' },
  { id: 'shortcuts', label: 'Atalhos', category: 'essentials', selector: '.home-acts', description: 'Captura rápida de notas, tarefas, compromissos e dinheiro.', availability: 'available' },
  { id: 'focus', label: 'Foco de hoje', category: 'essentials', selector: '.focus-card', description: 'Resumo das reuniões e prioridades de hoje.', availability: 'available' },
  { id: 'meetings', label: 'Reuniões e blocos', category: 'essentials', selector: '.focus-cols > .fc:nth-child(1)', description: 'Compromissos de hoje vindos da agenda existente.', availability: 'available' },
  { id: 'top3', label: 'Top 3', category: 'essentials', selector: '.focus-cols > .fc:nth-child(2)', description: 'Até três tarefas prioritárias de hoje.', availability: 'available' },
  { id: 'planners', label: 'Planejadores', category: 'essentials', selector: '.planners-blk', description: 'Acesso aos planejadores diário, semanal e mensal.', availability: 'available' },
  { id: 'daily', label: 'Hoje', category: 'essentials', selector: '.pcard[href="#/plan?tab=day"]', description: 'Atalho para o planejador diário.', availability: 'available' },
  { id: 'weekly', label: 'Esta semana', category: 'essentials', selector: '.pcard[href="#/plan?tab=week"]', description: 'Atalho para o planejador semanal.', availability: 'available' },
  { id: 'monthly', label: 'Este mês', category: 'essentials', selector: '.pcard[href="#/plan?tab=month"]', description: 'Atalho para o planejador mensal.', availability: 'available' },
  { id: 'inbox', label: 'Caixa de entrada', category: 'essentials', selector: '.inbox-card', description: 'Capturas ainda não organizadas.', availability: 'available' },
  { id: 'money', label: 'Dinheiro deste mês', category: 'life', selector: '.money-card', description: 'Entradas, gastos e transações do mês atual.', availability: 'available' },
  { id: 'calendar', label: 'Calendário', category: 'essentials', selector: '.w-cal', description: 'Calendário do mês com acesso ao planejador diário.', availability: 'available' },
  { id: 'orbit', label: 'Relógio e agenda', category: 'essentials', selector: '.hub-orbit', description: 'Relógio circular e agenda do dia ou da semana.', availability: 'available' },
  { id: 'vision-board', label: 'Quadro de visão', category: 'decor', selector: '.home-vb-widget', description: 'Quadro visual existente com imagens, afirmações e cartões.', availability: 'available' },
  { id: 'day-clock', label: 'Relógio do dia', category: 'essentials', selector: '.day-clock', description: 'Relógio de 24 horas com os compromissos de hoje.', availability: 'available' },
  { id: 'weather', label: 'Clima', category: 'life', selector: null, description: 'Planejado; ainda não há integração de clima no Home.', availability: 'planned' },
  ...Object.entries(CONNECTED_WIDGETS).map(([id, widget]) => ({ id, ...widget, availability: 'addable' })),
  ...Object.entries(DATA_WIDGETS).map(([id, widget]) => ({ id, ...widget, category: 'academic', availability: 'addable' })),
  { id: 'academic-progress', label: 'Progresso acadêmico', category: 'academic', selector: null, description: 'Planejado; não conectado aos dados acadêmicos no Home.', availability: 'planned' },
  { id: 'career-pipeline', label: 'Pipeline de carreira', category: 'career', selector: null, description: 'Planejado; não conectado aos dados de carreira no Home.', availability: 'planned' },
]);

export const HOME_STUDIO_PRESETS = Object.freeze([
  { id: 'paper', label: 'Papel' },
  { id: 'minimal', label: 'Minimalista' },
  { id: 'pastel', label: 'Pastel' },
  { id: 'editorial', label: 'Editorial' },
  { id: 'botanical', label: 'Botânico' },
  { id: 'midnight', label: 'Meia-noite' },
  { id: 'ocean', label: 'Oceano' },
  { id: 'sunshine', label: 'Sol' },
  { id: 'rose', label: 'Rosa' },
  { id: 'monochrome', label: 'Monocromático' },
  { id: 'my-style', label: 'Meu Estilo' },
  { id: 'soft-glass', label: 'Soft Glass' },
  { id: 'retro', label: 'Retrô' },
  { id: 'soft-3d', label: 'Soft 3D' },
  { id: 'scrapbook', label: 'Scrapbook' },
  { id: 'borderless', label: 'Sem borda' },
  { id: 'today-focus', label: 'Foco de Hoje' },
]);

const CUSTOM_TYPES = new Set(['note', 'quote', 'checklist', 'links', ...Object.keys(DATA_WIDGETS), ...Object.keys(CONNECTED_WIDGETS)]);
const PRESET_IDS = new Set(HOME_STUDIO_PRESETS.map(({ id }) => id));
const MAX_TITLE = 120;
const MAX_TEXT = 4000;
const MAX_ITEMS = 50;

const PRESET_APPEARANCE = {
  'my-style': { headerColor: '#BCC2F4', shadowColor: '#8E95DE', backgroundColor: '#FCFAF7', titleColor: '#1C1A1F', titleFont: 'mono', titleSize: 13 },
  'today-focus': { headerColor: '#FF8FC6', shadowColor: '#E4729F', backgroundColor: '#FFFDF9', titleColor: '#1C1A1F', titleFont: 'mono', titleSize: 13 },
};
export const TITLE_FONTS = {
  'dm-serif': ['DM Serif Display', '"DM Serif Display", Georgia, serif'],
  gloock: ['Gloock', '"Gloock", Georgia, serif'],
  fraunces: ['Fraunces', '"Fraunces", Georgia, serif'],
  'inter-tight': ['Inter Tight', '"Inter Tight", sans-serif'],
  'dm-sans': ['DM Sans', '"DM Sans", sans-serif'],
  mono: ['Monoespaçada', 'ui-monospace, SFMono-Regular, Menlo, monospace'],
};

export function presetAppearance(preset, source = D().homeStudioAppearance?.presetStyles?.[preset]) {
  if (!Object.hasOwn(PRESET_APPEARANCE, preset)) return null;
  const defaults = PRESET_APPEARANCE[preset];
  const size = Number(source?.titleSize);
  return {
    shadowColor: normalizeHexColor(source?.shadowColor) || defaults.shadowColor,
    backgroundColor: normalizeHexColor(source?.backgroundColor) || defaults.backgroundColor,
    ...(defaults.headerColor ? { headerColor: normalizeHexColor(source?.headerColor) || defaults.headerColor } : {}),
    titleColor: normalizeHexColor(source?.titleColor) || defaults.titleColor,
    titleFont: Object.hasOwn(TITLE_FONTS, source?.titleFont) ? source.titleFont : defaults.titleFont,
    titleSize: Number.isInteger(size) && size >= 10 && size <= 64 ? size : defaults.titleSize,
  };
}

export function renderPresetAppearance(preset, style = presetAppearance(preset), form = 'home-studio-preset-appearance') {
  if (!style) return '';
  return `<form class="home-preset-appearance-form" data-form="${esc(form)}" data-preset="${preset}">
    <label>Cor da sombra<input type="color" name="shadowColor" value="${style.shadowColor}"></label>
    <label>Cor de fundo do cartão<input type="color" name="backgroundColor" value="${style.backgroundColor}"></label>
    ${style.headerColor ? `<label>Cor da faixa do título<input type="color" name="headerColor" value="${style.headerColor}"></label>` : ''}
    <label>Fonte do título<select class="input" name="titleFont">${Object.entries(TITLE_FONTS).map(([key, [label]]) => `<option value="${key}"${key === style.titleFont ? ' selected' : ''}>${label}</option>`).join('')}</select></label>
    <label>Cor do título<input type="color" name="titleColor" value="${style.titleColor}"></label>
    <label>Tamanho do título (px)<input class="input" type="number" name="titleSize" min="10" max="64" step="1" value="${style.titleSize}" required></label>
    <button type="submit" class="btn solid">Salvar aparência</button>
  </form>`;
}

export function normalizeHomeStudioType(type) {
  return CUSTOM_TYPES.has(String(type || '').toLowerCase()) ? String(type).toLowerCase() : 'note';
}

export function normalizeHomeStudioPreset(preset) {
  return PRESET_IDS.has(String(preset || '')) ? String(preset) : 'paper';
}

export function safeHomeStudioHref(value) {
  const href = String(value ?? '').trim();
  if (!href || /[\u0000-\u0020\\]/.test(href)) return '';
  if (href.startsWith('#')) return href;
  try {
    const url = new URL(href);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}

const calendarKinds = new Set(['block', 'meeting', 'event']);
const calendarChoices = () => sortBy([...calendarKinds].flatMap(kind => items(kind)).filter(row => row.day), row => row.day);
const dateInputValue = value => {
  const date = String(value || '');
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && isoDate(parseDay(date)) === date ? date : '';
};

const cleanText = (value, max = MAX_TEXT) => String(value ?? '').slice(0, max);
const styleFields = [
  { key: 'background', label: 'Fundo', property: 'background-color', type: 'color', fallback: '#ffffff' },
  { key: 'ink', label: 'Texto', property: 'color', type: 'color', fallback: '#252231' },
  { key: 'accent', label: 'Destaque', property: '--accent', type: 'color', fallback: '#7956a5' },
  { key: 'border', label: 'Borda', property: 'border-color', type: 'color', fallback: '#252231' },
  { key: 'radius', label: 'Arredondamento', property: 'border-radius', type: 'number', max: 48 },
  { key: 'padding', label: 'Espaçamento interno', property: 'padding', type: 'number', max: 64 },
];
function normalizeAppearance(source) {
  const appearance = {};
  for (const { key, type, max } of styleFields) {
    const value = source?.[key];
    if (type === 'color' && typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)) appearance[key] = value;
    if (type === 'number' && Number.isInteger(value)) appearance[key] = Math.min(max, Math.max(0, value));
  }
  if (['left', 'center', 'right'].includes(source?.align)) appearance.align = source.align;
  return appearance;
}

function renderAppearanceFields(widget) {
  const appearance = widget.appearance || {};
  return `<details class="home-studio-appearance-fields"><summary>Cores, bordas e espaçamento</summary>
    ${styleFields.map(({ key, label, type, fallback, max }) => type === 'color'
      ? `<div class="home-studio-color"><label><input type="checkbox" name="${key}Enabled" ${appearance[key] ? 'checked' : ''}> Personalizar ${label.toLowerCase()}</label><input type="color" name="${key}" aria-label="${label}" value="${appearance[key] || fallback}"></div>`
      : `<label>${label} (px)<input class="input" type="number" min="0" max="${max}" name="${key}" value="${appearance[key] ?? ''}" placeholder="Do estilo"></label>`).join('')}
    <label>Alinhamento<select class="input" name="align"><option value="">Do estilo</option>${[['left', 'Esquerda'], ['center', 'Centro'], ['right', 'Direita']].map(([key, label]) => `<option value="${key}" ${appearance.align === key ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
  </details>`;
}

const builtInAppearanceFields = (id) => {
  const appearance = D().homeStudioAppearance?.widgets?.[id] || {};
  return styleFields.slice(0, 4).map(({ key, label, fallback }) => `
    <label>${label}<input type="color" name="${key}" value="${appearance[key] || fallback}"></label>`).join('');
};

const renderBuiltInAppearanceForm = (id) => `<form data-form="home-studio-built-in-appearance" data-id="${esc(id)}">
  ${builtInAppearanceFields(id)}
  <button type="submit" class="btn solid">Salvar cores</button>
</form>`;

const cleanList = (items) => (Array.isArray(items) ? items : []).slice(0, MAX_ITEMS);

export function normalizeHomeStudioWidget(widget = {}) {
  const source = widget && typeof widget === 'object' && !Array.isArray(widget) ? widget : {};
  const type = normalizeHomeStudioType(source.type);
  const normalized = {
    id: cleanText(source.id || uid(), 80),
    type,
    title: cleanText(source.title || dataWidget(type)?.label || (Object.hasOwn(CONNECTED_WIDGETS, type) ? CONNECTED_WIDGETS[type].label : null) || (type === 'quote' ? 'Citação' : type === 'checklist' ? 'Lista' : type === 'links' ? 'Links' : 'Nota'), MAX_TITLE),
    preset: normalizeHomeStudioPreset(source.preset ?? currentPreset()),
  };
  const appearance = normalizeAppearance(source.appearance);
  if (Object.keys(appearance).length) normalized.appearance = appearance;
  normalized.subtitle = cleanText(source.subtitle, 200);
  if (source.individualPreset === true) normalized.individualPreset = true;
  if (type === 'countdown') {
    normalized.date = dateInputValue(source.date);
    normalized.recordId = cleanText(source.recordId, 100);
  } else if (type === 'project-spotlight') {
    normalized.recordId = cleanText(source.recordId, 100);
  } else if (type === 'study-goal') {
    normalized.minutes = Math.max(1, Math.min(1440, Math.round(Number(source.minutes) || 60)));
  } else if (type === 'pomodoro') {
    normalized.minutes = [5, 10, 15, 25, 45, 60].includes(Math.round(Number(source.minutes)))
      ? Math.round(Number(source.minutes))
      : 25;
  } else if (type === 'study-activity') {
    const days = Number(source.days);
    normalized.days = Number.isInteger(days) && days >= 7 && days <= 366 ? days : 28;
    const palette = Array.isArray(source.palette) ? source.palette.slice(0, 7).map(normalizeHexColor) : [];
    if (palette.length === 7 && palette.every(Boolean)) normalized.palette = palette;
  } else if (type === 'checklist') {
    normalized.items = cleanList(source.items).map((item) => ({
      text: cleanText(typeof item === 'string' ? item : item?.text),
      done: Boolean(typeof item === 'object' && item?.done),
    })).filter((item) => item.text.trim());
  } else if (type === 'links') {
    normalized.links = cleanList(source.links).map((item) => ({
      label: cleanText(typeof item === 'string' ? item : item?.label, 300),
      href: safeHomeStudioHref(typeof item === 'object' ? item?.href : ''),
    })).filter((item) => item.label.trim() || item.href);
  } else {
    normalized.body = cleanText(source.body);
    if (type === 'quote') normalized.byline = cleanText(source.byline, 200);
  }
  return normalized;
}

const textLines = (value) => esc(value).replace(/\r?\n/g, '<br>');

function renderRadialClock(day, preview) {
  const ringRadius = 73.7;
  const events = agendaClockEvents(day);
  const now = new Date();
  const minute = now.getHours() * 60 + now.getMinutes();
  const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const marks = Array.from({ length: 24 }, (_, hour) => {
    const point = clockPoint(hour * 60 + 360, 107);
    return `<text class="${hour % 6 === 0 ? 'is-major' : ''}" x="${point.x}" y="${point.y}">${String(hour).padStart(2, '0')}</text>`;
  }).join('');
  const bands = events.map(event => {
    const range = `${event.at}${event.to ? '–' + event.to : ''}`;
    const title = `<title>${esc(event.t)} · ${esc(range)}</title>`;
    const path = event.end === null ? '' : clockArc(event.start + 360, event.end + 360, ringRadius);
    if (path) return `<path class="radial-clock-band" d="${path}" style="--radial-event:${esc(event.color)}">${title}</path>`;
    const point = clockPoint(event.start + 360, ringRadius);
    return `<circle class="radial-clock-marker" cx="${point.x}" cy="${point.y}" r="4" style="--radial-event:${esc(event.color)}">${title}</circle>`;
  }).join('');
  const colors = new Map(events.map(event => [event.id, event.color]));
  const schedule = meetingsOn(day).map(event => `<li><span class="radial-clock-key" style="--radial-event:${esc(colors.get(event.id) || 'var(--c1)')}"></span><small>${esc(event.at ? event.at + (event.to ? '–' + event.to : '') : 'Dia inteiro')}</small>${preview ? `<span>${esc(event.t)}</span>` : `<button type="button" class="link-plain" data-action="edit" data-id="${esc(event.id)}">${esc(event.t)}</button>`}</li>`).join('');
  return `<div class="radial-clock" data-radial-clock data-day="${day}">
    <div class="radial-clock-dial">
      <svg viewBox="0 0 240 240" role="img" aria-label="Agenda circular de 24 horas">
        <circle class="radial-clock-track" cx="120" cy="120" r="${ringRadius}"></circle>${bands}${marks}
        <line class="radial-clock-hand" data-radial-hand x1="120" y1="128" x2="120" y2="54" transform="rotate(${minute / 4 - 90} 120 120)"></line>
        <circle class="radial-clock-hub" cx="120" cy="120" r="3.5"></circle>
        <text class="radial-clock-time" data-clock-time x="120" y="151">${time}</text>
      </svg>
    </div>
    ${schedule ? `<ul class="radial-clock-schedule" aria-label="Compromissos de hoje">${schedule}</ul>` : '<p class="radial-clock-empty">Sem compromissos hoje.</p>'}
  </div>`;
}

const POMODORO_PRESETS = [5, 10, 15, 25, 45, 60];

function pomodoroState(id, minutes = 25) {
  S.ui.homePomodoro ||= Object.create(null);
  if (!S.ui.homePomodoro[id]) {
    const duration = POMODORO_PRESETS.includes(minutes) ? minutes : 25;
    S.ui.homePomodoro[id] = {
      durationMs: duration * 60000,
      remainingMs: duration * 60000,
      endAt: null,
      running: false,
      label: '',
    };
  }
  return S.ui.homePomodoro[id];
}

function pomodoroRemaining(state) {
  if (!state.running || !state.endAt) return Math.max(0, state.remainingMs);
  return Math.max(0, state.endAt - Date.now());
}

function pomodoroTime(ms) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

function pomodoroEndpoint(fraction) {
  const angle = (-90 + Math.max(0, Math.min(1, fraction)) * 360) * Math.PI / 180;
  return `${(50 + 46 * Math.cos(angle)).toFixed(2)},${(50 + 46 * Math.sin(angle)).toFixed(2)}`;
}

function pomodoroWedge(state) {
  const fraction = state.durationMs ? pomodoroRemaining(state) / state.durationMs : 0;
  if (fraction >= 0.999) return 'M50,50 L50,4 A46,46 0 1 1 49.999,4 Z';
  if (fraction <= 0) return '';
  const end = pomodoroEndpoint(fraction);
  const largeArc = fraction >= 0.5 ? 1 : 0;
  return `M50,50 L50,4 A46,46 0 ${largeArc} 1 ${end} Z`;
}

function renderPomodoro(item, preview) {
  const state = pomodoroState(item.id, item.minutes);
  const remaining = pomodoroRemaining(state);
  const ends = state.running ? new Date(state.endAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
  const ticks = [
    [50, 9, 50, 4],
    [70.5, 14.49295844483801, 73, 10.162831425915819],
    [85.50704155516198, 29.499999999999996, 89.83716857408417, 26.999999999999996],
    [91, 50, 96, 50],
    [85.50704155516199, 70.49999999999999, 89.83716857408419, 72.99999999999999],
    [70.5, 85.50704155516199, 73, 89.83716857408419],
    [50.00000000000001, 91, 50.00000000000001, 96],
    [29.499999999999996, 85.50704155516198, 26.999999999999996, 89.83716857408417],
    [14.492958444838024, 70.50000000000001, 10.162831425915833, 73.00000000000003],
    [9, 50.00000000000001, 4, 50.00000000000001],
    [14.492958444838017, 29.499999999999996, 10.162831425915826, 26.999999999999996],
    [29.499999999999982, 14.492958444838024, 26.99999999999998, 10.162831425915833],
  ].map(([x1, y1, x2, y2]) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="pomodoro-tick"></line>`).join('');
  const label = preview ? '' : `<input class="input pomodoro-label" data-pomodoro-label="${esc(item.id)}" placeholder="Em que você está trabalhando?" aria-label="Tarefa do Pomodoro" value="${esc(state.label)}">`;
  const presets = preview ? '' : `<div class="pomodoro-presets" role="group" aria-label="Duração do Pomodoro">${POMODORO_PRESETS.map(minutes =>
    `<button type="button" class="btn sm" data-action="home-pomodoro-preset" data-id="${esc(item.id)}" data-minutes="${minutes}" aria-pressed="${state.durationMs === minutes * 60000}">${minutes} min</button>`).join('')}</div>`;
  const actions = preview ? '' : `<div class="pomodoro-actions">
    <button type="button" class="btn solid" data-action="home-pomodoro-toggle" data-id="${esc(item.id)}">${icon(state.running ? 'pause' : 'play')} ${state.running ? 'Pausar' : remaining < state.durationMs ? 'Continuar' : 'Iniciar'}</button>
    <button type="button" class="btn" data-action="home-pomodoro-reset" data-id="${esc(item.id)}">${icon('repeat')} Resetar</button>
  </div>`;
  return `<div class="pomodoro-widget" data-pomodoro="${esc(item.id)}" data-duration="${state.durationMs}">
    ${label}
    <div class="pomodoro-dial" role="timer" aria-label="${pomodoroTime(remaining)} restantes">
      <svg class="pomodoro-wedge" viewBox="0 0 100 100" width="250" height="250" role="img" aria-label="${pomodoroTime(remaining)} restantes">
        <circle cx="50" cy="50" r="49" class="pomodoro-face"></circle>${ticks}<path class="pomodoro-slice" d="${esc(pomodoroWedge(state))}" aria-hidden="true"></path>
        <circle cx="50" cy="50" r="5" class="pomodoro-hub"></circle>
      </svg>
    </div>
    <div class="pomodoro-time"><b data-pomodoro-time="${esc(item.id)}">${pomodoroTime(remaining)}</b><small data-pomodoro-end="${esc(item.id)}">${ends ? `termina às ${ends}` : 'Foco programado'}</small></div>
    ${presets}${actions}
  </div>`;
}

function renderConnectedWidget(item, preview) {
  const day = today();
  const link = (href, label) => preview ? '' : `<a class="btn sm" href="${href}">${label}</a>`;
  switch (item.type) {
    case 'radial-clock': return renderRadialClock(day, preview);
    case 'pomodoro': return renderPomodoro(item, preview);
    case 'upcoming': {
      const agenda = Array.from({ length: 14 }, (_, index) => addDays(day, index))
        .flatMap(date => meetingsOn(date).map(event => ({ ...event, date }))).slice(0, 6);
      return (agenda.length ? `<ul class="home-studio-records">${agenda.map(row => `<li><time datetime="${row.date}">${fmtDay(row.date)}${row.at ? ` · ${esc(hhmm(row.at))}` : ''}</time> ${esc(row.t)}</li>`).join('')}</ul>` : '<p>Sem compromissos nos próximos 14 dias.</p>') + link('#/plan?tab=month', 'Abrir calendário');
    }
    case 'countdown': {
      const event = item.recordId ? byId(item.recordId) : null;
      const date = item.recordId ? (calendarKinds.has(event?.kind) && !event.data?.archived ? dateInputValue(event.day) : '') : item.date;
      if (!date) return item.recordId ? '<p>O compromisso vinculado está indisponível.</p>' : '<p>Escolha uma data nas configurações do widget.</p>';
      const days = daysBetween(day, date);
      const label = days === 0 ? 'É hoje' : days < 0 ? 'Data passada' : `${days} ${days === 1 ? 'dia' : 'dias'}`;
      return `<strong class="home-studio-number">${label}</strong><time datetime="${date}">${date.split('-').reverse().join('/')}</time>${event ? `<p>${esc(event.title)}</p>` : ''}`;
    }
    case 'reviews': {
      const due = dueCards();
      const fresh = due.filter(card => !dget(card, 'due')).length;
      const overdue = due.filter(card => dget(card, 'due') && dget(card, 'due') < day).length;
      return `<strong class="home-studio-number">${due.length}</strong><p>Pendentes · ${fresh} novos · ${overdue} atrasados</p>`
        + (preview || !due.length ? '' : '<button class="btn sm" data-action="home-studio-start-review">Iniciar revisão</button>');
    }
    case 'study-goal': {
      const minutes = studyMinutesByDay()[day] || 0;
      const progress = Math.min(100, Math.round(minutes / item.minutes * 100));
      return `<div class="home-studio-goal" style="--progress:${progress}%"><strong>${progress}%</strong></div>
        <p>${minutes} de ${item.minutes} min · ${Math.max(0, item.minutes - minutes)} min restantes</p>${link('#/learn?tab=study', 'Abrir tempo de estudo')}`;
    }
    case 'habits': {
      const list = habits();
      const done = new Set(habitsDone(day));
      return list.length ? `<ul class="home-studio-checklist">${list.map(habit => `<li><button type="button" data-action="habit-tick" data-id="${esc(habit.id)}" aria-label="${esc(habit.title)}" aria-pressed="${done.has(habit.id)}" ${preview ? 'disabled' : ''}>${done.has(habit.id) ? '✓' : '○'}</button><span>${esc(habit.title)}<small> · ${habitStreak(habit.id)} dias</small></span></li>`).join('')}</ul>` : '<p>Nenhum hábito cadastrado.</p>';
    }
    case 'clinical-pearls': {
      const cards = sortBy(items('flash'), card => card.id);
      if (!cards.length) return '<p>Nenhum flashcard disponível.</p>';
      const offset = preview ? 0 : (S.ui.homeStudioPearlOffsets?.[item.id] || 0);
      const index = (daysBetween('1970-01-01', day) + offset) % cards.length;
      const card = cards[index];
      return `<p>${esc(card.title)}</p>${preview ? '' : `<details><summary>Mostrar resposta</summary><p>${textLines(card.body || 'Sem resposta cadastrada.')}</p></details>
        <button class="btn sm" data-action="home-studio-next-card" data-id="${esc(item.id)}" ${cards.length === 1 ? 'disabled' : ''}>Outro flashcard</button>`}`;
    }
    case 'continue-studying': {
      const [last] = sortBy(items('study'), session => `${session.day} ${session.created_at || ''}`, -1);
      return (last ? `<p>${esc(last.title || 'Estudo livre')}</p><small>${last.day ? fmtDay(last.day) : ''}</small>` : '<p>Nenhuma sessão de estudo registrada.</p>') + link('#/learn?tab=study', 'Abrir cronômetro de estudo');
    }
    case 'project-spotlight': {
      const project = item.recordId ? byId(item.recordId) : null;
      if (project?.kind !== 'project' || project.data?.archived) return '<p>Escolha um projeto disponível nas configurações.</p>';
      const photo = photosOf(project.id).find(pic => pic.id === project.data?.coverId);
      const progress = Math.round(projectProgress(project) * 100);
      const task = projectTasks(project).find(row => !isDone(row));
      return `${photo ? img(photo, { cls: 'home-studio-cover', alt: '' }) : ''}
        <p><b>${esc(project.title)}</b> · ${progress}%</p>
        ${project.day ? `<p>Prazo: ${fmtDay(project.day)}</p>` : ''}
        ${task ? `<p>Próxima tarefa: ${esc(task.title)}</p>` : ''}
        ${link(`#/career?tab=projects&project=${encodeURIComponent(project.id)}&projectTab=tasks`, 'Abrir projeto')}`;
    }
    case 'projects': {
      const projects = sortBy(items('project').filter(project => project.status !== 'done'), project => project.day || '9999').slice(0, 5);
      return (projects.length ? `<ul class="home-studio-records">${projects.map(project => `<li>${esc(project.title)} <b>${Math.round(projectProgress(project) * 100)}%</b>${project.day ? ` <time datetime="${esc(project.day)}">${fmtDay(project.day)}</time>` : ''}</li>`).join('')}</ul>` : '<p>Nenhum projeto ativo.</p>') + link('#/career?tab=projects', 'Abrir projetos');
    }
  }
  return '';
}

const dayGroups = [['high', 'Agora'], ['med', 'Depois'], ['low', 'Mais Tarde']];

ACTIONS['today-list-group'] = button => {
  const id = button.dataset.id;
  const grouped = S.ui.todayListGrouped ??= new Set();
  if (grouped.has(id)) grouped.delete(id);
  else grouped.add(id);
  rerender();
};

function todayNotebook(item, preview) {
  const day = today();
  const list = tasksOn(day);
  // A carried task stops rolling forward once completed.
  const rows = [...list, ...tasks().filter(t => isDone(t) && dget(t, 'doneOn') === day && t.day !== day)];
  const grouped = !preview && S.ui.todayListGrouped?.has(item.id);
  const disabled = preview ? 'disabled' : '';
  const priority = t => t.cat === 'high' || t.cat === 'low' ? t.cat : 'med';
  const row = t => {
    const done = isDone(t), level = priority(t);
    const minutes = Number(dget(t, 'minutes'));
    return `<li>
      <button class="today-check" type="button" data-action="task-done" data-id="${esc(t.id)}" aria-label="${done ? 'Reabrir' : 'Concluir'}: ${esc(t.title)}" aria-pressed="${done}" ${disabled}>${done ? icon('check') : ''}</button>
      <button class="today-task" type="button" data-action="edit" data-id="${esc(t.id)}" ${disabled}>${esc(t.title)}</button>
      <span class="today-level ${level}" aria-label="Prioridade ${PRIORITIES[level]}">${PRIORITIES[level]}</span>
      ${minutes > 0 && Number.isFinite(minutes) ? `<small>${minutes} min</small>` : ''}
    </li>`;
  };
  const header = `<div class="today-rings" aria-hidden="true">${'<i></i>'.repeat(10)}</div>
    <header class="today-heading"><div><small>Hoje · ${rows.filter(isDone).length}/${rows.length} concluídas</small>
      <h2>${esc(item.title)}</h2></div>
      <button type="button" data-action="today-list-group" data-id="${esc(item.id)}" aria-pressed="${!!grouped}" ${disabled}>${grouped ? 'Lista única' : 'Agora · Depois · Mais Tarde'}</button>
    </header>`;
  let content = '<p>Nenhuma tarefa para hoje.</p>';
  if (rows.length) content = grouped ? dayGroups.map(([level, label]) => {
    const group = rows.filter(t => priority(t) === level);
    return group.length ? `<strong>${label}</strong><ul>${group.map(row).join('')}</ul>` : '';
  }).join('') : `<ul>${rows.map(row).join('')}</ul>`;
  else if (!preview) content += '<a href="#/plan?tab=day">Planejar meu dia</a>';
  return { header, content };
}

function renderWidget(widget, onHome = false) {
  const item = normalizeHomeStudioWidget(widget);
  const title = esc(item.title);
  let content = '';
  let header = `<h2>${title}</h2>`;
  const data = dataWidget(item.type);
  if (item.type === 'today-list') {
    ({ header, content } = todayNotebook(item, !onHome));
  } else if (data) {
    const markup = data.render(item, onHome);
    content = item.type === 'study-activity'
      ? `<div class="home-study-heat-body" tabindex="0" aria-label="Histórico de estudo">${markup}</div>`
      : markup;
  } else if (Object.hasOwn(CONNECTED_WIDGETS, item.type)) {
    content = renderConnectedWidget(item, !onHome);
  } else if (item.type === 'checklist') {
    content = item.items.length
      ? `<ul class="home-studio-checklist">${item.items.map((row, index) => `<li><button type="button" data-action="home-studio-check-toggle" data-id="${esc(item.id)}" data-index="${index}" aria-pressed="${row.done}" aria-label="${row.done ? 'Desmarcar' : 'Marcar'}: ${esc(row.text)}">${row.done ? '✓' : '○'}</button><span>${esc(row.text)}</span></li>`).join('')}</ul>`
      : '<p class="home-studio-empty">Esta lista ainda está vazia.</p>';
  } else if (item.type === 'links') {
    content = item.links.length
      ? `<ul class="home-studio-links">${item.links.map((link) => {
        const href = safeHomeStudioHref(link.href);
        return `<li>${href ? `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(link.label || href)}</a>` : `<span>${esc(link.label || 'Link indisponível')}</span>`}</li>`;
      }).join('')}</ul>`
      : '<p class="home-studio-empty">Adicione um link para começar.</p>';
  } else {
    content = item.body ? `<p>${textLines(item.body)}</p>` : '<p class="home-studio-empty">Adicione seu texto no Widget Studio.</p>';
    if (item.type === 'quote' && item.byline) content += `<footer>${esc(item.byline)}</footer>`;
  }
  const remove = onHome && S.ui.editHomeLayout
    ? `<button type="button" class="home-block-visibility" data-action="home-studio-confirm-delete" data-id="${esc(item.id)}" aria-label="Apagar bloco: ${title}" title="Apagar bloco">${icon('trash')}</button>` : '';
  const appearance = presetAppearance(item.preset);
  const css = appearance ? [
    `--home-widget-shadow:${appearance.shadowColor}`,
    `--home-widget-background:${appearance.backgroundColor}`,
    ...(appearance.headerColor ? [`--home-widget-header:${appearance.headerColor}`] : []),
    `--home-widget-title-color:${appearance.titleColor}`,
    `--home-widget-title-font:${TITLE_FONTS[appearance.titleFont][1]}`,
    `--home-widget-title-size:${appearance.titleSize}px`,
  ] : [];
  const individual = item.appearance || {};
  for (const { key, property, type } of styleFields) {
    if (individual[key] !== undefined) css.push(`${property}:${individual[key]}${type === 'number' ? 'px' : ''}`);
  }
  if (individual.align) css.push(`text-align:${individual.align}`);
  const vars = css.length ? ` style='${esc(css.join(';'))}'` : '';
  const subtitle = item.subtitle ? `<p class="home-studio-subtitle">${esc(item.subtitle)}</p>` : '';
  const body = onHome && !['study-activity', 'knowledge-graph'].includes(item.type)
    ? `<div class="home-studio-widget-body" tabindex="0" aria-label="Conteúdo do widget">${subtitle}${content}</div>`
    : `${subtitle}${content}`;
  return `<article class="home-studio-widget home-studio-${item.type}"${onHome ? ` data-home-studio-widget="${esc(item.id)}" data-home-studio-type="${item.type}"` : ''} data-home-studio-preset="${item.preset}"${vars}>${header}${remove}${body}</article>`;
}

export function renderHomeStudioWidgets() {
  const widgets = Array.isArray(D().homeStudioWidgets) ? D().homeStudioWidgets : [];
  return widgets.map(widget => renderWidget(widget, true)).join('');
}

const selectedId = (main, explicit) => {
  const id = explicit
    || S.ui.homeStudioSelectedWidgetId
    || S.ui.homeLayoutSelectedId
    || main?.querySelector?.('.home-layout-widget.is-selected, .home-vb-widget.is-selected, .day-clock.is-selected')?.dataset?.homeLayoutId
    || null;
  return ({ top: 'top3', dayClock: 'day-clock', visionBoard: 'vision-board', homeVisionBoard: 'vision-board' })[id] || id;
};

const customWidgets = () => (Array.isArray(D().homeStudioWidgets) ? D().homeStudioWidgets : []).map(normalizeHomeStudioWidget);
const selectedWidget = (id) => customWidgets().find((widget) => widget.id === id);
const catalogEntry = (id) => HOME_WIDGET_CATALOG.find((widget) => widget.id === id);
const currentPreset = () => normalizeHomeStudioPreset(D().homeStudioAppearance?.preset);
const builtInLayoutId = (id) => ({
  greeting: 'greeting',
  shortcuts: 'shortcuts',
  focus: 'focus',
  meetings: 'meetings',
  top3: 'top',
  planners: 'planners',
  daily: 'daily',
  weekly: 'weekly',
  monthly: 'monthly',
  inbox: 'inbox',
  money: 'money',
  calendar: 'calendar',
  orbit: 'orbit',
  'vision-board': 'visionBoard',
  'day-clock': 'dayClock',
})[id] || null;
const customLayoutId = (id) => `custom-${Array.from(String(id)).map(character => character.codePointAt(0).toString(36)).join('-') || 'widget'}`;
const layoutVisibilityTools = (id) => `<div class="home-studio-tools">
  <button type="button" class="btn solid" data-action="home-layout-set-visibility" data-id="${esc(id)}" data-hidden="false">Adicionar ao layout</button>
  <button type="button" class="btn" data-action="home-layout-set-visibility" data-id="${esc(id)}" data-hidden="true">Excluir do layout</button>
</div>`;

export function refreshHomeStudioCatalogStatus(main) {
  const catalog = main.querySelector('.home-studio-columns');
  if (!catalog) return;

  const customBlocks = new Map(
    Array.from(main.querySelectorAll('.home-studio-widgets > [data-home-studio-widget]'),
      block => [block.dataset.homeStudioWidget, block]),
  );
  for (const status of catalog.querySelectorAll('[data-home-studio-status]')) {
    const id = status.dataset.homeStudioStatus;
    const entry = catalogEntry(id);
    const blocks = status.hasAttribute('data-custom-widget') ? [customBlocks.get(id)].filter(Boolean)
      : entry?.selector ? Array.from(main.querySelectorAll(entry.selector))
        : [...customBlocks.values()].filter(block => block.dataset.homeStudioType === id);
    const state = blocks.some(block => !block.closest('.is-home-widget-hidden')) ? 'visible'
      : blocks.length ? 'hidden' : entry?.availability === 'addable' ? 'available' : 'absent';
    status.dataset.state = state;
    status.textContent = { visible: 'Na página', hidden: 'Oculto neste layout', available: 'Disponível para adicionar', absent: 'Fora deste layout' }[state];
  }
}

function renderCatalog() {
  const query = String(S.ui.homeStudioSearch || '').trim().toLowerCase();
  const category = S.ui.homeStudioCategory || 'all';
  const prefs = D().homeStudioLibrary || {};
  const filteredIds = ['favorites', 'recent'].includes(category)
    ? new Set(Array.isArray(prefs[category]) ? prefs[category] : []) : null;
  const builtIn = HOME_WIDGET_CATALOG.filter((widget) => (filteredIds ? filteredIds.has(widget.id) : category === 'all' || widget.category === category)
    && (!query || `${widget.label} ${widget.description} ${widget.category}`.toLowerCase().includes(query)));
  const custom = customWidgets()
    .filter((widget) => ['all', 'custom'].includes(category)
      && (!query || `${widget.title} ${widget.type}`.toLowerCase().includes(query)))
    .map((widget) => ({
      ...widget,
      label: widget.title,
      description: `Widget personalizado · ${widget.type}`,
      category: 'custom',
      availability: 'available',
      custom: true,
    }));
  const list = [...builtIn, ...custom];
  const entryMarkup = (widget) => `<li><button type="button" class="home-studio-catalog-item" data-action="home-studio-select" data-id="${esc(widget.id)}" aria-pressed="${S.ui.homeStudioSelectedWidgetId === widget.id}"><b>${esc(widget.label)}</b><small>${esc(widget.description)}</small>${widget.availability !== 'planned' ? `<span class="home-studio-status" data-home-studio-status="${esc(widget.id)}"${widget.custom ? ' data-custom-widget' : ''}>Disponível</span>` : '<span>Planejado</span>'}</button></li>`;
  return `<section aria-labelledby="home-studio-catalog-title"><h3 id="home-studio-catalog-title">Widgets da página</h3>${list.length ? `<ul class="home-studio-catalog">${list.map(entryMarkup).join('')}</ul>` : '<p>Nenhum componente corresponde à busca.</p>'}</section>`;
}

function renderRecordPicker(widget, records, label, placeholder) {
  const missing = widget.recordId && !records.some(record => record.id === widget.recordId);
  return `<label>${label}<select class="input" name="recordId"><option value="">${placeholder}</option>
    ${missing ? `<option value="${esc(widget.recordId)}" selected>Registro indisponível</option>` : ''}
    ${records.map(record => `<option value="${esc(record.id)}" ${record.id === widget.recordId ? 'selected' : ''}>${esc(record.title)}${record.day ? ` · ${record.day.split('-').reverse().join('/')}` : ''}</option>`).join('')}</select></label>`;
}

function renderEditor(id) {
  const widget = selectedWidget(id);
  if (widget) {
    if (!S.ui.homeStudioEditing) {
      return `<section class="home-studio-editor" aria-labelledby="home-studio-editor-title"><h3 id="home-studio-editor-title">${esc(widget.title)}</h3>${renderWidget(widget)}
        <div class="home-studio-tools"><button type="button" class="btn solid" data-action="home-studio-edit" data-id="${esc(widget.id)}">Editar conteúdo</button><button type="button" class="btn" data-action="home-studio-layout-edit" data-id="${esc(widget.id)}">Gerenciar no layout</button><button type="button" class="btn" data-action="home-studio-duplicate" data-id="${esc(widget.id)}">Duplicar</button><button type="button" class="btn" data-action="home-studio-delete" data-id="${esc(widget.id)}">Excluir</button></div>
        ${layoutVisibilityTools(customLayoutId(widget.id))}
      </section>`;
    }
    const body = widget.type === 'checklist'
      ? widget.items.map((item) => `${item.done ? '[x] ' : '[ ] '}${item.text}`).join('\n')
      : widget.type === 'links'
        ? widget.links.map((link) => `${link.label} | ${link.href}`).join('\n')
        : widget.body;
    return `<section class="home-studio-editor" aria-labelledby="home-studio-editor-title"><h3 id="home-studio-editor-title">Editar widget</h3>
      <form data-form="home-studio-save" data-id="${esc(widget.id)}">
        <label>Título<input class="input" name="title" maxlength="${MAX_TITLE}" value="${esc(widget.title)}" required></label>
        <label>Subtítulo<input class="input" name="subtitle" maxlength="200" value="${esc(widget.subtitle)}"></label>
        <label>Estilo do widget<select class="input" name="preset"><option value="">Acompanhar a Home</option>${HOME_STUDIO_PRESETS.map(preset => `<option value="${preset.id}" ${widget.individualPreset && widget.preset === preset.id ? 'selected' : ''}>${preset.label}</option>`).join('')}</select></label>
        ${widget.type === 'countdown' ? `${renderRecordPicker(widget, calendarChoices(), 'Vincular compromisso', 'Usar uma data manual')}<label>Data manual<input class="input" type="date" name="date" value="${widget.date}"></label>`
          : widget.type === 'project-spotlight' ? renderRecordPicker(widget, sortBy(items('project'), row => row.title), 'Projeto', 'Selecione um projeto')
          : widget.type === 'study-goal' ? `<label>Meta diária em minutos<input class="input" type="number" name="minutes" min="1" max="1440" value="${widget.minutes}"></label>`
          : widget.type === 'study-activity' ? renderHomeStudyHeatFields(widget) : dataWidget(widget.type) || Object.hasOwn(CONNECTED_WIDGETS, widget.type) ? '' : `<label>${widget.type === 'checklist' ? 'Itens (um por linha)' : widget.type === 'links' ? 'Links (rótulo | URL, um por linha)' : 'Texto'}<textarea class="input" name="body" maxlength="${MAX_TEXT}" rows="5"${widget.type === 'links' ? ' placeholder="Ex.: Aula 1 | https://exemplo.com"' : ''}>${esc(body)}</textarea></label>`}
        ${widget.type === 'quote' ? `<label>Autoria<input class="input" name="byline" maxlength="200" value="${esc(widget.byline || '')}"></label>` : ''}
        ${renderAppearanceFields(widget)}
        <button type="submit" class="btn solid">Salvar widget</button>
      </form>
      <div data-home-studio-preview aria-label="Prévia">${renderWidget(widget)}</div>
      <div class="home-studio-tools"><button type="button" class="btn" data-action="home-studio-duplicate" data-id="${esc(widget.id)}">Duplicar</button><button type="button" class="btn" data-action="home-studio-delete" data-id="${esc(widget.id)}">Excluir</button></div>
    </section>`;
  }
  const builtIn = catalogEntry(id);
  const favorite = Array.isArray(D().homeStudioLibrary?.favorites) && D().homeStudioLibrary.favorites.includes(id);
  const favoriteButton = builtIn ? `<button type="button" class="btn" data-action="home-studio-favorite" data-id="${builtIn.id}" aria-pressed="${favorite}">${favorite ? 'Remover dos favoritos' : 'Favoritar'}</button>` : '';
  if (builtIn?.availability === 'addable') {
    const existing = customWidgets().find(widget => widget.type === id);
    return `<section class="home-studio-editor"><h3>${esc(builtIn.label)}</h3><p>${esc(builtIn.description)}</p>
      ${id === 'today-list' ? renderWidget({id:'today-preview', type:id}) : ''}
      ${existing
        ? `<button type="button" class="btn" data-action="home-studio-select" data-id="${esc(existing.id)}">Ver meu card</button>`
        : `<button type="button" class="btn solid" data-action="home-studio-add" data-type="${id}">Adicionar à Home</button>`} ${favoriteButton}
    </section>`;
  }
  if (builtIn) {
    const greeting = D().homeGreeting || {};
    const greetingFields = id === 'greeting' ? `<form data-form="home-studio-greeting">
      <label>Nome na Home<input class="input" name="displayName" maxlength="80" value="${esc(greeting.name || '')}" placeholder="Nome do perfil"></label>
      <label>Frase da Home<input class="input" name="phrase" maxlength="180" value="${esc(greeting.phrase || '')}" placeholder="A goal without a plan is just a wish"></label>
      <button class="btn solid" type="submit">Salvar saudação</button>
    </form>` : '';
    const available = builtIn.availability === 'available';
    const layoutId = builtInLayoutId(builtIn.id);
    return `<section class="home-studio-editor" aria-labelledby="home-studio-editor-title"><h3 id="home-studio-editor-title">${esc(builtIn.label)}</h3><p>${esc(builtIn.description)}</p>
      <p>${available ? 'Componente existente do Home. O Studio não altera seus dados nem sua implementação.' : 'Este componente está planejado e ainda não está integrado.'}</p>
      ${available ? `<div class="home-studio-tools"><button type="button" class="btn solid" data-action="home-studio-layout-edit" data-id="${esc(builtIn.id)}">Gerenciar no layout</button><button type="button" class="btn" data-action="home-studio-restore" data-id="${esc(builtIn.id)}">Restaurar aparência</button></div>` : ''}
      ${available ? renderBuiltInAppearanceForm(builtIn.id) : ''}
      ${available && layoutId ? layoutVisibilityTools(layoutId) : ''}
      ${greetingFields}${favoriteButton}
    </section>`;
  }
  return `<section class="home-studio-editor"><p>Selecione um componente ou crie um widget personalizado.</p></section>`;
}

export function bindHomeStudioWindow(panel, windowKey = 'homeStudioWindow') {
  if (!panel) return;
  const margin = 8;
  const apply = (x, y, width, height) => {
    const maxWidth = document.documentElement.clientWidth - margin * 2;
    const maxHeight = document.documentElement.clientHeight - margin * 2;
    width = Math.min(maxWidth, Math.max(310, width));
    height = Math.min(maxHeight, Math.max(260, height));
    x = Math.max(margin, Math.min(x, maxWidth + margin - width));
    y = Math.max(margin, Math.min(y, maxHeight + margin - height));
    Object.assign(panel.style, { left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px`, right: 'auto', bottom: 'auto', maxHeight: 'none' });
    S.ui[windowKey] = { x, y, width, height };
  };
  const saved = S.ui[windowKey];
  if (saved) apply(saved.x, saved.y, saved.width, saved.height);
  for (const handle of panel.querySelectorAll('[data-studio-window]')) {
    const resize = handle.dataset.studioWindow === 'resize';
    let drag;
    const transform = ({ left, top, width, height }, x, y) => resize
      ? apply(left, top, width + x, height + y)
      : apply(left + x, top + y, width, height);
    handle.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, rect: panel.getBoundingClientRect() };
      handle.setPointerCapture(event.pointerId);
    });
    handle.addEventListener('pointermove', event => {
      if (drag?.id === event.pointerId) transform(drag.rect, event.clientX - drag.x, event.clientY - drag.y);
    });
    handle.addEventListener('lostpointercapture', () => { drag = null; });
    handle.addEventListener('keydown', event => {
      const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
      if (!direction) return;
      event.preventDefault();
      const step = event.shiftKey ? 32 : 8;
      transform(panel.getBoundingClientRect(), direction[0] * step, direction[1] * step);
    });
  }
}

export function openHomeStudioForBlock(main, block) {
  const id = block?.dataset.homeStudioWidget || selectedId(null, block?.dataset.homeLayoutId);
  const widget = selectedWidget(id);
  if (!widget && !catalogEntry(id)) return;
  const alreadyEditing = S.ui.homeStudioOpen && S.ui.homeStudioEditing && S.ui.homeStudioSelectedWidgetId === id;
  if (alreadyEditing) return;
  S.ui.homeStudioSelectedWidgetId = id;
  S.ui.homeStudioEditing = Boolean(widget);
  S.ui.homeStudioOpen = true;
  let panel = main.querySelector('.home-studio-panel');
  if (!panel) {
    main.insertAdjacentHTML('beforeend', renderHomeStudioPanel());
    panel = main.querySelector('.home-studio-panel');
    bindHomeStudioWindow(panel);
    const trigger = document.querySelector('.topbar [data-action="home-studio-toggle"]');
    trigger?.setAttribute('aria-pressed', 'true');
    main.querySelector('.home-studio-mobile-action')?.setAttribute('aria-pressed', 'true');
  } else {
    panel.querySelector('.home-studio-editor').outerHTML = renderEditor(id);
    for (const option of panel.querySelectorAll('.home-studio-catalog-item')) {
      option.setAttribute('aria-pressed', String(option.dataset.id === id));
    }
  }
  panel.scrollTop = 0;
  refreshHomeStudioCatalogStatus(main);
}

export function studioWindowHeader(section, id, close) {
  return `    <header><div><p class="label">${esc(section)}</p><h2 id="${esc(id)}">Widget Studio</h2></div><div class="home-studio-window-tools">
      <button type="button" class="icon-btn" data-studio-window="move" aria-label="Mover Widget Studio" title="Arraste ou use as setas para mover">⠿</button>
      <button type="button" class="icon-btn" data-studio-window="resize" aria-label="Redimensionar Widget Studio" title="Arraste ou use as setas para redimensionar">⤡</button>
      <button type="button" class="icon-btn" data-action="${esc(close)}" aria-label="Fechar Widget Studio">×</button></div></header>`;
}
export function renderHomeStudioPanel(options = {}) {
  const id = selectedId(options.main, options.selectedWidgetId);
  const categories = [['all', 'Todos'], ['essentials', 'Essenciais'], ['academic', 'Acadêmico'], ['career', 'Carreira'], ['life', 'Vida'], ['decor', 'Decoração'], ['custom', 'Personalizados'], ['favorites', 'Favoritos'], ['recent', 'Recentes']];
  const activeCategory = S.ui.homeStudioCategory || 'all';
  const preset = currentPreset();
  return `<section class="home-studio-panel" aria-labelledby="home-studio-title" data-home-studio-preset="${preset}">
    ${studioWindowHeader('Personalização do Home','home-studio-title','home-studio-close')}
    <form class="home-studio-search" data-form="home-studio-search"><label>Buscar widgets<input class="input" name="query" type="search" value="${esc(S.ui.homeStudioSearch || '')}" placeholder="Ex.: calendário"></label><button type="button" class="btn" data-action="home-studio-search">Buscar</button></form>
    <div class="home-studio-filters" role="group" aria-label="Filtrar por categoria">${categories.map(([value, label]) => `<button type="button" data-action="home-studio-filter" data-category="${value}" aria-pressed="${activeCategory === value}">${label}</button>`).join('')}</div>
    <div class="home-studio-columns">${renderCatalog()}${renderEditor(id)}</div>
    <section class="home-studio-appearance" aria-labelledby="home-studio-appearance-title"><h3 id="home-studio-appearance-title">Aparência</h3><div role="group" aria-label="Predefinição visual">${HOME_STUDIO_PRESETS.map(({ id: presetId, label }) => `<button type="button" class="btn" data-action="home-studio-preset" data-preset="${presetId}" aria-pressed="${preset === presetId}">${label}</button>`).join('')}</div><button type="button" class="btn" data-action="home-studio-restore">Restaurar aparência padrão</button>${renderPresetAppearance(preset)}</section>
    <section class="home-studio-create" aria-label="Criar widget personalizado"><h3>Novo widget</h3>${['note', 'quote', 'checklist', 'links'].map((type) => `<button type="button" class="btn" data-action="home-studio-add" data-type="${type}">Adicionar ${type === 'note' ? 'nota' : type === 'quote' ? 'citação' : type === 'checklist' ? 'lista' : 'coleção de links'}</button>`).join('')}</section>
  </section>`;
}

async function persistWidgets(widgets, preferences = {}) {
  await saveData({ ...preferences, homeStudioWidgets: widgets.map(normalizeHomeStudioWidget) });
}

function readWidgetForm(form, existing) {
  const title = String(form.elements.title?.value || '').trim().slice(0, MAX_TITLE);
  const rawBody = String(form.elements.body?.value || '').slice(0, MAX_TEXT);
  if (!title) throw new Error('Dê um título ao widget antes de salvar.');
  const widget = { ...existing, title };
  if (form.elements.subtitle) widget.subtitle = form.elements.subtitle.value;
  if (form.elements.preset) {
    widget.individualPreset = Boolean(form.elements.preset.value);
    widget.preset = form.elements.preset.value || currentPreset();
  }
  if (form.elements.align) {
    widget.appearance = { align: form.elements.align.value };
    for (const { key, type } of styleFields) {
      const value = form.elements[key].value;
      if (type === 'color' && form.elements[`${key}Enabled`].checked) widget.appearance[key] = value;
      if (type === 'number' && value !== '') widget.appearance[key] = Number(value);
    }
  }
  if (form.elements.recordId) widget.recordId = form.elements.recordId.value;
  if (existing.type === 'countdown') widget.date = form.elements.date.value;
  else if (existing.type === 'study-goal') widget.minutes = form.elements.minutes.value;
  else if (CONNECTED_WIDGETS[existing.type]) return normalizeHomeStudioWidget(widget);
  else if (existing.type === 'study-activity') {
    const days = Number(form.elements.heatDays?.value);
    if (!Number.isInteger(days) || days < 7 || days > 366) throw new Error('Escolha um período de 7 a 366 dias.');
    widget.days = days;
    widget.palette = form.elements.customHeatPalette?.checked
      ? Array.from({ length: 7 }, (_, level) => form.elements[`heatColor${level}`]?.value)
      : [];
  } else if (existing.type === 'checklist') {
    widget.items = rawBody.split(/\r?\n/).map((line) => {
      const match = line.match(/^\s*\[(x| )\]\s*(.*)$/i);
      return { text: (match ? match[2] : line).trim(), done: Boolean(match && match[1].toLowerCase() === 'x') };
    }).filter((item) => item.text).slice(0, MAX_ITEMS);
  } else if (existing.type === 'links') {
    const links = rawBody.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).slice(0, MAX_ITEMS).map((line) => {
      const split = line.indexOf('|');
      const label = (split < 0 ? line : line.slice(0, split)).trim();
      const href = safeHomeStudioHref(split < 0 ? line : line.slice(split + 1).trim());
      if (!href) throw new Error(`URL não permitida: ${split < 0 ? line : line.slice(split + 1).trim()}. Use http, https ou um link interno com #.`);
      return { label: label || href, href };
    });
    widget.links = links;
  } else {
    widget.body = rawBody;
    if (existing.type === 'quote') widget.byline = String(form.elements.byline?.value || '').slice(0, 200);
  }
  return normalizeHomeStudioWidget(widget);
}

async function saveSelectedWidget(form, id) {
  const widgets = customWidgets();
  const index = widgets.findIndex((widget) => widget.id === (id || form?.dataset?.id));
  if (index < 0) throw new Error('O widget selecionado não existe mais.');
  widgets[index] = readWidgetForm(form, widgets[index]);
  await persistWidgets(widgets);
  S.ui.homeStudioSelectedWidgetId = widgets[index].id;
  S.ui.homeStudioEditing = false;
  toast('Widget salvo.');
  rerender();
}

FORMS['home-studio-greeting'] = async form => {
  await saveData({ homeGreeting: {
    name: cleanText(form.elements.displayName.value.trim(), 80),
    phrase: cleanText(form.elements.phrase.value.trim(), 180),
  } });
  toast('Saudação salva.');
  rerender();
};
FORMS['home-studio-built-in-appearance'] = async form => {
  const id = form.dataset.id;
  if (!id) return;
  const widgets = { ...(D().homeStudioAppearance?.widgets || {}) };
  widgets[id] = {
    background: form.elements.background.value,
    ink: form.elements.ink.value,
    accent: form.elements.accent.value,
    border: form.elements.border.value,
  };
  try {
    await saveData({ homeStudioAppearance: { ...(D().homeStudioAppearance || {}), widgets } });
    toast('Cores do widget atualizadas.');
    rerender();
  } catch (error) { fail(error); }
};

ACTIONS['home-studio-start-review'] = () => {
  S.ui.study = 'all';
  S.ui.flip = false;
  S.ui.skip = [];
  S.ui.studied = 0;
  location.hash = '#/learn?tab=cards';
};
ACTIONS['home-studio-next-card'] = button => {
  const offsets = S.ui.homeStudioPearlOffsets ||= Object.create(null);
  const id = button.dataset.id;
  offsets[id] = (offsets[id] || 0) + 1;
  rerender();
};

BINDS['home-pomodoro-label'] = input => {
  const id = input.dataset.pomodoroLabel;
  if (!id) return;
  pomodoroState(id).label = String(input.value || '').slice(0, 200);
};

ACTIONS['home-pomodoro-preset'] = button => {
  const id = button.dataset.id;
  const minutes = POMODORO_PRESETS.includes(Number(button.dataset.minutes)) ? Number(button.dataset.minutes) : 25;
  if (!id) return;
  const state = pomodoroState(id, minutes);
  state.durationMs = minutes * 60000;
  state.remainingMs = state.durationMs;
  state.endAt = null;
  state.running = false;
  rerender();
};

ACTIONS['home-pomodoro-toggle'] = button => {
  const id = button.dataset.id;
  if (!id) return;
  const state = pomodoroState(id);
  if (state.running) {
    state.remainingMs = pomodoroRemaining(state);
    state.endAt = null;
    state.running = false;
  } else {
    if (pomodoroRemaining(state) <= 0) state.remainingMs = state.durationMs;
    state.endAt = Date.now() + pomodoroRemaining(state);
    state.running = true;
  }
  rerender();
};

ACTIONS['home-pomodoro-reset'] = button => {
  const id = button.dataset.id;
  if (!id) return;
  const state = pomodoroState(id);
  state.remainingMs = state.durationMs;
  state.endAt = null;
  state.running = false;
  rerender();
};

if (typeof window !== 'undefined' && !window.__testHarness) {
  setInterval(() => {
    document.querySelectorAll('[data-pomodoro]').forEach(dial => {
      const id = dial.dataset.pomodoro;
      const state = S.ui.homePomodoro?.[id];
      if (!state) return;
      const remaining = pomodoroRemaining(state);
      if (state.running && remaining <= 0) {
        state.running = false;
        state.remainingMs = 0;
        state.endAt = null;
      }
      const readout = dial.querySelector(`[data-pomodoro-time="${CSS.escape(id)}"]`);
      if (readout) readout.textContent = pomodoroTime(remaining);
      const end = dial.querySelector(`[data-pomodoro-end="${CSS.escape(id)}"]`);
      if (end) end.textContent = state.running
        ? `termina às ${new Date(state.endAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
        : 'Foco programado';
      const slice = dial.querySelector('.pomodoro-slice');
      if (slice) slice.setAttribute('d', pomodoroWedge(state));
      const timer = dial.querySelector('.pomodoro-dial');
      timer?.setAttribute('aria-label', `${pomodoroTime(remaining)} restantes`);
    });
  }, 250);
}

ACTIONS['home-studio-open'] = () => {
  if (!S.ui.homeStudioSelectedWidgetId && !S.ui.homeLayoutSelectedId) S.ui.homeStudioSelectedWidgetId = 'greeting';
  S.ui.homeStudioOpen = true;
  rerender();
};
ACTIONS['home-studio-toggle'] = () => {
  const opening = !S.ui.homeStudioOpen;
  if (opening && !S.ui.homeStudioSelectedWidgetId && !S.ui.homeLayoutSelectedId) S.ui.homeStudioSelectedWidgetId = 'greeting';
  S.ui.homeStudioOpen = opening;
  rerender();
};
ACTIONS['home-studio-close'] = () => {
  S.ui.homeStudioOpen = false;
  rerender();
};
ACTIONS['home-studio-select'] = (button) => {
  S.ui.homeStudioSelectedWidgetId = button.dataset.id || null;
  S.ui.homeStudioEditing = false;
  rerender();
};
ACTIONS['home-studio-layout-edit'] = (button) => {
  try {
    const id = button.dataset?.id;
    if (!id) throw new Error('Selecione um widget para gerenciar.');
    const builtIn = catalogEntry(id);
    const selector = builtIn?.selector
      || `[data-home-studio-widget="${String(id).replace(/["\\]/g, '\\$&')}"]`;
    const element = document.querySelector(selector);
    const layoutId = element?.dataset?.homeLayoutId;
    if (!layoutId) throw new Error('Este bloco não está disponível no layout atual.');
    if (typeof ACTIONS['home-layout-edit'] !== 'function') {
      throw new Error('O editor de layout não está disponível.');
    }
    ACTIONS['home-layout-edit']();
    S.ui.homeStudioSelectedWidgetId = id;
    S.ui.homeStudioOpen = true;
    S.ui.homeLayoutSelectedId = layoutId;
    S.ui.homeLayoutSelectedIds = [layoutId];
    rerender();
  } catch (error) { fail(error); }
};
ACTIONS['home-studio-search'] = (button) => {
  const form = button.closest?.('form');
  S.ui.homeStudioSearch = String(button.dataset.query ?? form?.elements?.query?.value ?? '').trim();
  S.ui.homeStudioCategory = button.dataset.category || S.ui.homeStudioCategory || 'all';
  rerender();
};
ACTIONS['home-studio-filter'] = (button) => {
  S.ui.homeStudioCategory = button.dataset.category || 'all';
  rerender();
};
ACTIONS['home-studio-favorite'] = async button => {
  const id = button.dataset.id;
  if (!catalogEntry(id)) return;
  const library = D().homeStudioLibrary || {};
  const favorites = new Set(Array.isArray(library.favorites) ? library.favorites : []);
  if (favorites.has(id)) favorites.delete(id);
  else favorites.add(id);
  await saveData({ homeStudioLibrary: { ...library, favorites: [...favorites] } });
  rerender();
};
ACTIONS['home-studio-add'] = async (button) => {
  try {
    const type = normalizeHomeStudioType(button.dataset.type);
    const widget = (dataWidget(type) && customWidgets().find(existing => existing.type === type))
      || normalizeHomeStudioWidget({ id: uid(), type });
    if (dataWidget(type) && selectedWidget(widget.id)) {
      S.ui.homeStudioSelectedWidgetId = widget.id;
      S.ui.homeStudioEditing = false;
      rerender();
      return;
    }
    const library = D().homeStudioLibrary || {};
    const recent = Array.isArray(library.recent) ? library.recent : [];
    const preferences = catalogEntry(type)?.availability === 'addable'
      ? { homeStudioLibrary: { ...library, recent: [type, ...recent.filter(id => id !== type)].slice(0, 12) } } : {};
    await persistWidgets([...customWidgets(), widget], preferences);
    S.ui.homeStudioSelectedWidgetId = widget.id;
    S.ui.homeStudioOpen = true;
    S.ui.homeStudioEditing = !dataWidget(type);
    toast('Widget adicionado à Home.');
    rerender();
  } catch (error) { fail(error); }
};
ACTIONS['home-studio-edit'] = (button) => {
  S.ui.homeStudioSelectedWidgetId = button.dataset.id || null;
  S.ui.homeStudioEditing = true;
  rerender();
};
ACTIONS['home-studio-save'] = async (button) => {
  const form = button.closest?.('form');
  try {
    if (!form) throw new Error('Não foi possível encontrar o formulário do widget.');
    await saveSelectedWidget(form, button.dataset.id);
  } catch (error) { fail(error); }
};
FORMS['home-studio-save'] = async (form) => {
  try { await saveSelectedWidget(form, form.dataset.id); } catch (error) { fail(error); }
};
ACTIONS['home-studio-duplicate'] = async (button) => {
  try {
    const original = selectedWidget(button.dataset.id);
    if (!original) throw new Error('Selecione um widget personalizado válido para duplicar.');
    const duplicate = normalizeHomeStudioWidget({ ...original, id: uid(), title: `${original.title} (cópia)`.slice(0, MAX_TITLE) });
    await persistWidgets([...customWidgets(), duplicate]);
    S.ui.homeStudioSelectedWidgetId = duplicate.id;
    S.ui.homeStudioEditing = true;
    toast('Widget duplicado.');
    rerender();
  } catch (error) { fail(error); }
};
ACTIONS['home-studio-confirm-delete'] = button => {
  const widget = selectedWidget(button.dataset.id);
  if (!widget) return;
  openModal(modalShell('Apagar bloco', `<p>Apagar “${esc(widget.title)}” da Home e dos layouts salvos?</p>`,
    '<button type="button" class="btn" data-action="close-modal" autofocus>Cancelar</button><button type="submit" class="btn solid">Apagar bloco</button>',
    { form: 'home-studio-confirm-delete', attrs: `data-id="${esc(widget.id)}"` }), { size: 'narrow' });
};
FORMS['home-studio-confirm-delete'] = async form => {
  closeModal();
  await ACTIONS['home-studio-delete'](form);
};
ACTIONS['home-studio-delete'] = async (button) => {
  try {
    const widgets = customWidgets();
    const next = widgets.filter((widget) => widget.id !== button.dataset.id);
    if (next.length === widgets.length) throw new Error('O widget selecionado não existe mais.');
    await persistWidgets(next);
    S.ui.homeStudioSelectedWidgetId = null;
    toast('Widget excluído.');
    rerender();
  } catch (error) { fail(error); }
};
ACTIONS['home-studio-restore'] = async (button = {}) => {
  try {
    const appearance = { ...(D().homeStudioAppearance || {}) };
    if (button.dataset?.id) {
      const widgets = { ...(appearance.widgets || {}) };
      delete widgets[button.dataset.id];
      appearance.widgets = widgets;
    } else {
      appearance.preset = 'paper';
      appearance.widgets = {};
    }
    await saveData(button.dataset?.id
      ? { homeStudioAppearance: appearance }
      : { homeStudioAppearance: appearance, homeStudioWidgets: customWidgets().map((widget) => ({ ...widget, preset: 'paper', individualPreset: false, appearance: undefined })) });
    toast('Aparência restaurada.');
    rerender();
  } catch (error) { fail(error); }
};
ACTIONS['home-studio-preset'] = async (control) => {
  try {
    const preset = normalizeHomeStudioPreset(control.value || control.dataset?.preset);
    await saveData({
      homeStudioAppearance: { ...(D().homeStudioAppearance || {}), preset },
      homeStudioWidgets: customWidgets().map((widget) => widget.individualPreset ? widget : ({ ...widget, preset })),
    });
    toast('Predefinição visual atualizada.');
    rerender();
  } catch (error) { fail(error); }
};
FORMS['home-studio-preset-appearance'] = async form => {
  const preset = form.dataset.preset;
  const fields = Object.fromEntries(new FormData(form));
  const style = presetAppearance(preset, fields);
  if (!style) return;
  const size = Number(fields.titleSize);
  if (!Number.isInteger(size) || size < 10 || size > 64) {
    fail(new Error('Escolha um tamanho de título de 10 a 64 px.'));
    return;
  }
  const appearance = D().homeStudioAppearance || {};
  await saveData({ homeStudioAppearance: {
    ...appearance,
    presetStyles: { ...appearance.presetStyles, [preset]: style },
  } });
  toast('Aparência salva.');
  rerender();
};

ACTIONS['home-studio-check-toggle'] = async (button) => {
  try {
    const widgets = customWidgets();
    const widget = widgets.find((item) => item.id === button.dataset.id && item.type === 'checklist');
    const index = Number(button.dataset.index);
    if (!widget || !Number.isInteger(index) || !widget.items[index]) throw new Error('Este item da lista não está disponível.');
    widget.items[index].done = !widget.items[index].done;
    await persistWidgets(widgets);
    rerender();
  } catch (error) { fail(error); }
};

FORMS['home-studio-search'] = (form) => {
  S.ui.homeStudioSearch = String(form.elements.query?.value || '').trim();
  S.ui.homeStudioCategory = String(form.elements.category?.value || S.ui.homeStudioCategory || 'all');
  rerender();
};

document.addEventListener('input', event => {
  const form = event.target.closest?.('[data-form="home-studio-save"]');
  if (!form) return;
  const preview = form.nextElementSibling;
  const widget = selectedWidget(form.dataset.id);
  if (!widget || !preview?.matches('[data-home-studio-preview]')) return;
  try {
    preview.innerHTML = renderWidget(readWidgetForm(form, widget));
  } catch (error) {
    preview.textContent = error.message;
  }
});
