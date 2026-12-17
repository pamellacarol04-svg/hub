import { titleCase } from '../title-case.js';
import { learnHeading } from './learn-heading.js?v=tag-links-v2';
// 13 · The Knowledge Vault: a tag network, linked notes and a knowledge map.
// 14 · Focus: a timer with a personal estimator.
import { S, esc, icon, ACTIONS, FORMS, BINDS, rerender, fail, toast, today, addDays, dayOf, fmtShort, fmtLong, daysBetween, plural, dur, hhmm, hooks, $, confirmButton } from '../core.js';
import { items, allItems, byId, save, patch, remove, dget, sortBy, addBtn, openEditor, NOTE_TYPES, NOTE_STAGES, CLIP_KINDS, normalizeHexColor } from '../kinds.js';
import { db } from '../data.js';
import { photosOf, img } from '../photos.js';
import { barChart, lineChart } from '../ui.js';
import { GROUPS } from './lightbox.js';
import { D, saveData, card, folderTabs, pickTab, emptyNote, label, meter, sparkleWin, bigWin, seg, pin, binder, tape, twoCol } from './common.js?v=knowledge-library-removed-v1';
import * as C from '../hub.js';
import { HUB_TABS } from '../hubs.js?v=faart-heat-v1';
import { addKnowledgeSimulationNodes, createKnowledgeSimulation, dragKnowledgeNode, getKnowledgePhysicsPreset, KNOWLEDGE_MAP_HEIGHT, KNOWLEDGE_MAP_WIDTH, KNOWLEDGE_PHYSICS_DEFAULTS, KNOWLEDGE_PHYSICS_PRESETS, normalizeKnowledgePhysics, pinKnowledgeNode, reheatKnowledgeSimulation, releaseKnowledgeNode, setKnowledgeSimulationBounds, stepKnowledgeSimulation } from '../knowledge-graph-physics.js?v=knowledge-graph-physics-v11';
import { connectionEndpoints, connectionPath, knowledgeConnectionForceWeight, knowledgeConnectionKey, normalizeKnowledgeConnectionConfig, resolveKnowledgeConnection, updateKnowledgeConnectionConfig, weightedConnectionStyle } from '../knowledge-graph-connections.js?v=knowledge-graph-connections-v1';

// =====================================================================
// 13 · The Knowledge Vault
// =====================================================================
const KTABS = HUB_TABS.learn;
const KNOWLEDGE_TAB_IDS = new Set(['estimate', 'network', 'tags', 'map']);
const KNOWLEDGE_TAG_ITEM_KINDS = ['zettel', 'clip', 'swipe', 'cnote', 'flash'];
const knowledgeTagItems = () => KNOWLEDGE_TAG_ITEM_KINDS.flatMap(items);
const normalizeKnowledgeTag = value => String(value ?? '').trim().toLowerCase();
function standaloneKnowledgeTags() {
  const tags = D().knowledgeTags;
  return [...new Set([...(Array.isArray(tags) ? tags : []), ...groupList().flatMap(g => g.tags)].map(normalizeKnowledgeTag).filter(Boolean))];
}
function allKnowledgeTagNames(taggedItems = knowledgeTagItems()) {
  return [...new Set([...taggedItems.flatMap(C.tagsOf), ...standaloneKnowledgeTags()])].sort((a, b) => a.localeCompare(b));
}
async function saveStandaloneKnowledgeTags(tags, knowledgeTagGroups = groupList(), knowledgeTagLinks = tagConnections()) {
  const data = { ...D(), knowledgeTagGroups, knowledgeTagLinks, knowledgeTags: [...new Set(tags.map(normalizeKnowledgeTag).filter(Boolean))].sort((a, b) => a.localeCompare(b)) };
  const saved = await db.saveSettings({ data });
  S.settings = { ...S.settings, ...saved, data: saved?.data ?? data };
}
const noteBase = '#/learn?tab=network';
const noteUrl = id => noteBase + '&amp;note=' + encodeURIComponent(id);
const noteIcons = { note: '📝', idea: '💡', quote: '❝', meeting: '☕', guide: '🧭', reflection: '🌙', list: '☑' };
const noteType = z => Object.hasOwn(NOTE_TYPES, z.data?.noteType) ? z.data.noteType : 'note';
const noteStage = z => Object.hasOwn(NOTE_STAGES, z.data?.stage) ? z.data.stage : 'captured';
const noteCourse = z => z.parent_id && byId(z.parent_id)?.kind === 'course' ? byId(z.parent_id).title : '';
const wallState = () => S.ui.notesWall ||= { query: '', type: '', order: 'updated', view: 'wall' };
const normalizeNote = value => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
ACTIONS['tag'] = b => { S.ui.kmapSearch = b.dataset.v; location.hash = '#/learn?tab=map'; };
ACTIONS['z-open'] = b => {
  const title = b.dataset.v.trim();
  const studyNote = allItems('cnote').find(n => n.title.trim().toLowerCase() === title.toLowerCase());
  if (studyNote) {
    S.ui.cnote = studyNote.id;
    const expanded = new Set(S.ui.cnOpenCourses || []);
    expanded.add(studyNote.parent_id || 'uncategorized');
    S.ui.cnOpenCourses = [...expanded];
    location.hash = '#/learn?tab=notes';
    return;
  }
  const note = allItems('zettel').find(z => z.title.trim().toLowerCase() === title.toLowerCase());
  if (note) location.hash = noteBase + '&note=' + encodeURIComponent(note.id);
  else openEditor('zettel', { kind: 'zettel', title, data: { tags: [] } });
};
ACTIONS['wall-option'] = b => {
  const state = wallState();
  if (b.dataset.option === 'dismiss') state.dismissed = true;
  else if (b.dataset.option === 'archive') {
    state.archive = !state.archive;
    state.query = state.type = '';
  } else state[b.dataset.option] = b.dataset.v;
  rerender();
};
BINDS['wall-query'] = input => {
  wallState().query = input.value;
  $('#note-results').innerHTML = noteResults(allItems('zettel'));
};
BINDS['wall-order'] = (input, event) => {
  if (event !== 'change') return;
  wallState().order = input.value;
  $('#note-results').innerHTML = noteResults(allItems('zettel'));
};
function noteLink(title) {
  return `<button class="nb-link" data-action="z-open" data-v="${esc(title)}">${esc(title)}</button>`;
}
function noteText(body) {
  return (body || '').split(/\r?\n/).map((line, i) => {
    const check = line.match(/^- \[([ xX])\] /);
    const text = esc(check ? line.slice(check[0].length) : line).replace(
      /\[\[([^\]]{1,120})\]\]|\*\*(.+?)\*\*|==(.+?)==/g,
      (_, title, bold, highlight) => title ? `<button class="nb-link" data-action="z-open" data-v="${title}">${title}</button>`
        : bold ? `<strong>${bold}</strong>` : `<mark>${highlight}</mark>`);
    if (!check) return `<div>${text || '<br>'}</div>`;
    const done = check[1] !== ' ';
    return `<div class="nb-task"><input type="checkbox" aria-label="${esc(line.slice(check[0].length))}" data-action="note-check" data-line="${i}" ${done ? 'checked' : ''}><span>${text}</span></div>`;
  }).join('');
}
export function noteReader(z, { project = null, modal = false } = {}) {
  const type = noteType(z), stage = Object.keys(NOTE_STAGES).indexOf(noteStage(z));
  const links = [...new Set(C.linksIn(z.body))], refs = C.backlinks(z);
  const days = z.created_at ? daysBetween(dayOf(z.created_at), today()) : null;
  const date = days === 0 ? 'Hoje' : days === 1 ? 'Ontem' : days > 1 ? 'Há ' + days + ' dias' : '';
  const { pinned, archived, summary } = z.data || {};
  const noteColor=normalizeHexColor(z.data?.noteColor);
  const course = noteCourse(z);
  const projectLabel = project ? `<span>Projeto · ${esc(project.title)}</span>` : '';
  return `<section class="note-board nb-page" aria-labelledby="nb-title" data-id="${esc(z.id)}">
      ${modal ? '' : `<header class="nb-actions"><a href="${noteBase}">${icon('back')} ${wallState().archive ? 'Voltar às arquivadas' : 'Voltar ao mural'}</a>
        <button data-action="note-archive">${icon('archive')} ${archived ? 'Restaurar' : 'Arquivar'}</button>
        <button data-action="note-pin">${icon('pin')} ${pinned ? 'Desafixar' : 'Fixar'}</button>
        <button class="nb-edit" data-action="edit" data-id="${esc(z.id)}">${icon('edit')} Editar</button></header>`}
      <article class="nb-reader nb-${type}" ${noteColor?`style="--nb-note-color:${noteColor}"`:''}>
        <div class="nb-labels"><span>${noteIcons[type]} ${NOTE_TYPES[type]}</span>
          ${course ? `<span>Curso · ${esc(course)}</span>` : ''}${projectLabel}${date ? `<time datetime="${esc(z.created_at)}">Escrita ${date.toLowerCase()}</time>` : ''}
          ${pinned ? '<span>📌 Fixada</span>' : ''}${archived ? '<span>Arquivada</span>' : ''}</div>
        <h1 id="nb-title">${esc(z.title)}</h1>
        <ol class="nb-progress">${Object.values(NOTE_STAGES).map((label,i) => `<li class="${i <= stage ? 'done' : ''}" ${i === stage ? 'aria-current="step"' : ''}><b>${i+1}</b> ${label}</li>`).join('')}</ol>
        <div class="nb-body">${noteText(z.body)}</div>
        <div class="nb-tags">${C.tagsOf(z).map(t => `<button data-action="tag" data-v="${esc(t)}">#${esc(t)}</button>`).join('')}</div>
        <section class="nb-summary"><h3>Com minhas palavras</h3>${summary ? esc(summary) : `<button data-action="edit" data-id="${esc(z.id)}">+ Adicionar resumo</button>`}</section>
        <div class="nb-connections"><section><h3>Links para</h3>${links.map(noteLink).join('') || 'Nenhum link'}</section>
          <section><h3>Referências recebidas · ${refs.length}</h3>${refs.map(n => `<a href="${noteUrl(n.id)}">${esc(n.title)}</a>`).join('') || 'Nenhuma referência'}</section></div>
      </article>
    </section>`;
}
async function updateReader(button, change) {
  const page = button.closest('.nb-page'), z = byId(page.dataset.id);
  if (!z || page.hasAttribute('aria-busy')) return;
  page.setAttribute('aria-busy', 'true');
  try {
    await patch(z, change(z));
    if (!page.isConnected) return;
    if (button.dataset.action === 'note-archive') location.hash = noteBase;
    else rerender();
  } catch (error) {
    page.removeAttribute('aria-busy');
    if (button.type === 'checkbox') button.checked = !button.checked;
    fail(error);
  }
}
ACTIONS['note-pin'] = b => updateReader(b, z => ({ data: { pinned: !z.data?.pinned } }));
ACTIONS['note-archive'] = b => updateReader(b, z => ({ data: { archived: !z.data?.archived } }));
ACTIONS['note-check'] = b => updateReader(b, z => {
  const lines = z.body.split('\n'), i = Number(b.dataset.line);
  lines[i] = lines[i].replace(/^- \[[ xX]\]/, b.checked ? '- [x]' : '- [ ]');
  return { body: lines.join('\n') };
});
function noteResults(notes, state = wallState()) {
  const { query, type, order, view } = state;
  const term = normalizeNote(query.trim());
  const filtered = notes.filter(z => !!z.data?.archived === !!state.archive && (!type || noteType(z) === type) && (!term ||
    normalizeNote([z.title, z.body, z.data?.summary, noteCourse(z), ...C.tagsOf(z).map(t => '#' + t)].join(' ')).includes(term)));
  const date = z => (order === 'updated' && z.updated_at) || z.created_at || '';
  filtered.sort((a,b) => Number(!!b.data?.pinned) - Number(!!a.data?.pinned) || (order === 'title' ? a.title.localeCompare(b.title, 'pt-BR') : date(b).localeCompare(date(a))));
  if (!filtered.length) return `<p class="nb-empty">${notes.length ? 'Nenhuma nota encontrada. Tente outro filtro ou termo de busca.' : 'Escolha “Nova nota” para começar seu mural.'}</p>`;
  return `<div class="nb-grid ${view === 'list' ? 'nb-as-list' : ''}">${filtered.map(z => {
    const kind = noteType(z), links = C.linksIn(z.body).length, stage = noteStage(z);
    const subtitle = noteCourse(z) || C.tagsOf(z).map(t => '#' + t).join(' ');
    const preview = (z.body || '').replace(/^- \[[ xX]\] |\*\*|==/gm, '').replace(/\[\[([^\]]+)\]\]/g, '→ $1').slice(0, 360);
    return `<a class="nb-paper nb-${kind}${z.data?.pinned ? ' is-pinned' : ''}" href="${noteUrl(z.id)}">
      <span class="nb-symbol" title="${NOTE_TYPES[kind]}">${noteIcons[kind]}</span>
      <strong>${esc(titleCase(z.title || ''))}</strong><span class="nb-preview">${esc(preview)}</span>
      <span class="nb-meta"><span class="nb-dots" title="${NOTE_STAGES[stage]}" aria-label="${NOTE_STAGES[stage]}">${Object.keys(NOTE_STAGES).map((key,i) => `<i class="${i <= Object.keys(NOTE_STAGES).indexOf(stage) ? 'filled' : ''}"></i>`).join('')}</span>
      ${links ? `<span>${icon('link')}${links}</span>` : ''}<small>${esc(subtitle)}</small></span></a>`;
  }).join('')}</div>`;
}
function tabNetwork(r) {
  const notes = allItems('zettel'), open = notes.find(n => n.id === r.params.get('note'));
  if (open) return noteReader(open);
  const state = wallState();
  const option = (key, value, label) => `<button data-action="wall-option" data-option="${key}" data-v="${value}" aria-pressed="${state[key] === value}">${label}</button>`;
  return `<section class="note-board">
    ${learnHeading(state.archive ? 'archive' : 'network', addBtn('zettel', 'Nova nota', { cls: 'nb-new', preset: { data: { tags: [], noteType: state.type || 'note', stage: 'captured' } } }))}
    ${state.dismissed ? '' : `<aside class="nb-tip"><span aria-hidden="true">✧</span><div><b>Como funciona</b>
    <p>Use [[colchetes duplos]] para ligar notas e adicione etiquetas para encontrá-las. Os quatro quadradinhos indicam a etapa que você escolheu no editor, da captura ao resumo.</p></div>
    <button data-action="wall-option" data-option="dismiss">Entendi</button></aside>`}
    <div class="nb-tools"><label>${icon('search')}<input type="search" aria-label="Pesquisar notas" placeholder="Pesquisar em ${plural(notes.filter(n => !!n.data?.archived === !!state.archive).length,'nota','notas')}…" value="${esc(state.query)}" data-bind="wall-query"></label>
    <select aria-label="Ordenar notas" data-bind="wall-order">${Object.entries({updated:'Editadas recentemente', created:'Mais recentes', title:'Título de A a Z'}).map(([v,l]) => `<option value="${v}" ${state.order === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <div class="nb-switch">${option('view','wall','Mural')}${option('view','list','Lista')}</div></div>
    <div class="nb-filters">${option('type','','Todas')}${Object.entries(NOTE_TYPES).map(([v,l]) => option('type',v,noteIcons[v] + ' ' + l)).join('')}
      <button class="nb-archive" data-action="wall-option" data-option="archive" aria-pressed="${!!state.archive}">${icon('archive')} ${state.archive ? 'Voltar ao mural' : 'Arquivadas'}</button></div>
    <div id="note-results" aria-live="polite">${noteResults(notes)}</div></section>`;
}
const KNOWLEDGE_COLORS = ['#D8C9E8', '#F6C8DC', '#C8DAFA', '#C9EEDB', '#FFF1AD', '#FFD6BC'];
const KNOWLEDGE_MAP_BASE_LABEL_SIZE = 15;
const KNOWLEDGE_MAP_MIN_LABEL_SIZE = 12;
const FOCUS_SCORE_COLORS = KNOWLEDGE_COLORS;
const KNOWLEDGE_TAG_COLORS_KEY = 'hub-knowledge-map-tag-colors-v1';
const KNOWLEDGE_TAG_POSITIONS_KEY = 'hub-knowledge-map-tag-positions-v1';
const stableHash = value => [...String(value)].reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) >>> 0, 7);
const focusScoreColor = id => FOCUS_SCORE_COLORS[stableHash(id) % FOCUS_SCORE_COLORS.length];
function knowledgeTagColors() {
  if (S.ui.kmapTagColors) return S.ui.kmapTagColors;
  try {
    const saved = globalThis.localStorage?.getItem(KNOWLEDGE_TAG_COLORS_KEY);
    S.ui.kmapTagColors = saved ? JSON.parse(saved) : {};
    if (!S.ui.kmapTagColors || typeof S.ui.kmapTagColors !== 'object' || Array.isArray(S.ui.kmapTagColors)) {
      S.ui.kmapTagColors = {};
    }
  } catch (error) {
    fail(error);
    S.ui.kmapTagColors = {};
  }
  return S.ui.kmapTagColors;
}
function storeKnowledgeTagColors(colors) {
  S.ui.kmapTagColors = colors;
  try { globalThis.localStorage?.setItem(KNOWLEDGE_TAG_COLORS_KEY, JSON.stringify(colors)); }
  catch (error) { fail(error); }
}
function saveKnowledgeColor(key, color) {
  storeKnowledgeTagColors({ ...knowledgeTagColors(), [key]: color });
}
function knowledgeTagPositions() {
  if (S.ui.kmapTagPositions) return S.ui.kmapTagPositions;
  try {
    const saved = globalThis.localStorage?.getItem(KNOWLEDGE_TAG_POSITIONS_KEY);
    const positions = saved ? JSON.parse(saved) : {};
    S.ui.kmapTagPositions = positions && typeof positions === 'object' && !Array.isArray(positions)
      ? Object.fromEntries(Object.entries(positions).filter(([id, point]) =>
        id.startsWith('knowledge-tag:') && Number.isFinite(point?.x) && Number.isFinite(point?.y)))
      : {};
  } catch (error) {
    fail(error);
    S.ui.kmapTagPositions = {};
  }
  return S.ui.kmapTagPositions;
}
function saveKnowledgeTagPosition(id, point) {
  const positions = { ...knowledgeTagPositions(), [id]: { x: point.x, y: point.y } };
  S.ui.kmapTagPositions = positions;
  try { globalThis.localStorage?.setItem(KNOWLEDGE_TAG_POSITIONS_KEY, JSON.stringify(positions)); }
  catch (error) { fail(error); }
}
function moveKnowledgeTagMetadata(from, to) {
  const colors = { ...knowledgeTagColors() };
  const fromColor = `tag:${from}`, toColor = `tag:${to}`;
  if ((colors[fromColor] || colors[from]) && !colors[toColor] && !colors[to]) colors[toColor] = colors[fromColor] || colors[from];
  delete colors[fromColor];
  delete colors[from];
  storeKnowledgeTagColors(colors);

  const positions = { ...knowledgeTagPositions() };
  const fromId = `knowledge-tag:${encodeURIComponent(from)}`, toId = `knowledge-tag:${encodeURIComponent(to)}`;
  if (positions[fromId] && !positions[toId]) positions[toId] = positions[fromId];
  delete positions[fromId];
  S.ui.kmapTagPositions = positions;
  try { globalThis.localStorage?.setItem(KNOWLEDGE_TAG_POSITIONS_KEY, JSON.stringify(positions)); }
  catch (error) { fail(error); }
  if (S.ui.kmapCategory === fromColor) S.ui.kmapCategory = toColor;
  if (S.ui.kmapSelected === fromId) S.ui.kmapSelected = toId;
}
function removeKnowledgeTagMetadata(tag) {
  const colors = { ...knowledgeTagColors() };
  delete colors[`tag:${tag}`];
  delete colors[tag];
  storeKnowledgeTagColors(colors);

  const positions = { ...knowledgeTagPositions() };
  delete positions[`knowledge-tag:${encodeURIComponent(tag)}`];
  S.ui.kmapTagPositions = positions;
  try { globalThis.localStorage?.setItem(KNOWLEDGE_TAG_POSITIONS_KEY, JSON.stringify(positions)); }
  catch (error) { fail(error); }
  if (S.ui.kmapCategory === `tag:${tag}`) S.ui.kmapCategory = '';
  if (S.ui.kmapSelected === `knowledge-tag:${encodeURIComponent(tag)}`) S.ui.kmapSelected = null;
}
const KNOWLEDGE_PHYSICS_KEY = 'hub-knowledge-map-physics-v1';
let knowledgeSimulation = null;
let knowledgeSimulationFrame = null;
let knowledgeSimulationSvg = null;
const graphTimelapses = new WeakMap();
const homeGraphControllers = new WeakMap();
const KNOWLEDGE_TIMELAPSE_FADE_MS = 240;
const KNOWLEDGE_TIMELAPSE_NODE_INTERVAL_MS = 150;
const KNOWLEDGE_TIMELAPSE_HIDE_STAGGER_MS = 18;
function knowledgePhysicsSettings() {
  if (S.ui.kmapPhysics) return normalizeKnowledgePhysics(S.ui.kmapPhysics);
  try {
    const saved = globalThis.localStorage?.getItem(KNOWLEDGE_PHYSICS_KEY);
    S.ui.kmapPhysics = normalizeKnowledgePhysics(saved ? JSON.parse(saved) : KNOWLEDGE_PHYSICS_DEFAULTS);
  } catch (error) {
    fail(error);
    S.ui.kmapPhysics = { ...KNOWLEDGE_PHYSICS_DEFAULTS };
  }
  return S.ui.kmapPhysics;
}
function saveKnowledgePhysicsSettings(params) {
  S.ui.kmapPhysics = normalizeKnowledgePhysics(params);
  try { globalThis.localStorage?.setItem(KNOWLEDGE_PHYSICS_KEY, JSON.stringify(S.ui.kmapPhysics)); }
  catch (error) { fail(error); }
  return S.ui.kmapPhysics;
}
const KNOWLEDGE_PHYSICS_DIGITS = Object.freeze({
  centerForce: 2,
  repelForce: 2,
  linkForce: 2,
  linkDistance: 1,
  collisionPadding: 1,
  velocityDecay: 2,
  alphaDecay: 4,
  simulationIntensity: 2,
  repelDistanceMax: 1,
});
const KNOWLEDGE_PHYSICS_SUFFIXES = Object.freeze({
  collisionPadding: ' px',
  repelDistanceMax: ' px',
});
function knowledgePhysicsValue(key, value) {
  return `${Number(value).toFixed(KNOWLEDGE_PHYSICS_DIGITS[key] ?? 2)}${KNOWLEDGE_PHYSICS_SUFFIXES[key] || ''}`;
}
function syncKnowledgePhysicsControls(params) {
  const doc = globalThis.document;
  if (!doc) return;
  for (const [key, value] of Object.entries(params)) {
    const control = doc.getElementById?.(`kmap-${key}`);
    const output = doc.querySelector?.(`[data-kmap-value="${key}"]`);
    if (control) {
      control.value = String(value);
      const min = Number(control.min), max = Number(control.max);
      if (Number.isFinite(min) && Number.isFinite(max) && max > min) {
        control.style.setProperty('--range-progress', `${Math.max(0, Math.min(100, (value - min) / (max - min) * 100))}%`);
      }
    }
    if (output) output.value = output.textContent = knowledgePhysicsValue(key, value);
  }
  const preset = getKnowledgePhysicsPreset(params);
  const panel = doc.querySelector?.('.knowledge-map-physics');
  if (panel) panel.dataset.physics = preset;
  for (const button of doc.querySelectorAll?.('[data-action="knowledge-map-physics-preset"]') || []) {
    const active = button.dataset.v === preset;
    button.classList?.toggle('is-active', active);
    button.setAttribute?.('aria-pressed', String(active));
  }
}
function applyKnowledgePhysicsToSimulation(params) {
  if (!knowledgeSimulation) return;
  knowledgeSimulation.params = params;
  knowledgeSimulation.alpha = params.simulationIntensity;
  const svg = globalThis.document?.querySelector?.('.knowledge-map-svg');
  if (svg) queueKnowledgeSimulationFrame(svg, knowledgeSimulation);
}
const KNOWLEDGE_CONNECTIONS_KEY = 'hub-knowledge-map-connections-v1';
function knowledgeConnectionSettings() {
  if (S.ui.kmapConnections && S.ui.kmapConnectionsNormalized === S.ui.kmapConnections) return S.ui.kmapConnections;
  if (S.ui.kmapConnections) {
    S.ui.kmapConnections = normalizeKnowledgeConnectionConfig(S.ui.kmapConnections);
    S.ui.kmapConnectionsNormalized = S.ui.kmapConnections;
    return S.ui.kmapConnections;
  }
  try {
    const saved = globalThis.localStorage?.getItem(KNOWLEDGE_CONNECTIONS_KEY);
    S.ui.kmapConnections = normalizeKnowledgeConnectionConfig(saved ? JSON.parse(saved) : {});
    S.ui.kmapConnectionsNormalized = S.ui.kmapConnections;
  } catch (error) {
    fail(error);
    S.ui.kmapConnections = normalizeKnowledgeConnectionConfig();
    S.ui.kmapConnectionsNormalized = S.ui.kmapConnections;
  }
  return S.ui.kmapConnections;
}
function saveKnowledgeConnectionSettings(config) {
  S.ui.kmapConnections = normalizeKnowledgeConnectionConfig(config);
  S.ui.kmapConnectionsNormalized = S.ui.kmapConnections;
  try { globalThis.localStorage?.setItem(KNOWLEDGE_CONNECTIONS_KEY, JSON.stringify(S.ui.kmapConnections)); }
  catch (error) { fail(error); }
}
function paintKnowledgeEdge(group, from, to, settings) {
  const endpoints = connectionEndpoints(from, to, Number(group.dataset.fromRadius), Number(group.dataset.toRadius), settings.format);
  from = endpoints.from;
  to = endpoints.to;
  const paths = [...group.querySelectorAll('path.knowledge-edge')];
  const weightStyle = weightedConnectionStyle(settings);
  const doubleOffset = settings.style === 'double' ? Math.max(1.5, weightStyle.width * 1.15) : 0;
  for (const [index, path] of paths.entries()) {
    const offset = (index === 0 ? 1 : -1) * doubleOffset;
    if (group.dataset.previewEdge !== undefined) {
      path.setAttribute('d', connectionPath(from, to, settings, offset));
      continue;
    }
    path.style.display = settings.style === 'double' ? '' : index === 0 ? '' : 'none';
    path.setAttribute('d', connectionPath(from, to, settings, offset));
    path.style.stroke = settings.color;
    path.style.strokeWidth = String(settings.style === 'double' ? weightStyle.width * 0.62 : weightStyle.width);
    path.style.opacity = String(weightStyle.opacity);
    path.style.setProperty('--knowledge-edge-base-width', String(settings.style === 'double' ? weightStyle.width * 0.62 : weightStyle.width));
    path.style.strokeDasharray = settings.style === 'dashed' ? `${settings.dashSpacing} ${settings.dashSpacing}`
      : settings.style === 'dotted' ? `0 ${settings.dashSpacing}`
        : settings.style === 'dash-dot' ? `${settings.dashSpacing} ${settings.dashSpacing / 2} 1 ${settings.dashSpacing / 2}`
          : 'none';
    path.style.strokeLinecap = settings.style === 'dotted' ? 'round' : 'butt';
    path.style.setProperty('--knowledge-edge-highlight', String(settings.highlight));
    if (index === 0 && settings.direction === 'both') path.setAttribute('marker-start', `url(#${group.dataset.markerStart})`);
    else path.removeAttribute('marker-start');
    if (index === 0 && settings.direction !== 'none') path.setAttribute('marker-end', `url(#${group.dataset.markerEnd})`);
    else path.removeAttribute('marker-end');
  }
  if (group.dataset.previewEdge !== undefined) return;
  const hitPath = group.querySelector('.knowledge-edge-hit');
  if (hitPath) hitPath.setAttribute('d', connectionPath(from, to, settings));
  for (const marker of group.querySelectorAll('marker')) {
    marker.setAttribute('markerWidth', String(settings.arrowSize));
    marker.setAttribute('markerHeight', String(settings.arrowSize));
    marker.querySelector('path')?.setAttribute('fill', settings.color);
  }
  const relation = group.dataset.type === 'wikilink' ? 'Referência entre notas' : 'Relação por etiqueta';
  const tooltip = `${relation} · ${group.dataset.fromTitle} ${group.dataset.type === 'wikilink' ? '→' : '↔'} ${group.dataset.toTitle} · Intensidade ${settings.weight}/5 · ${group.dataset.description}`;
  group.setAttribute('aria-label', tooltip);
  const title = group.querySelector('title');
  if (title) title.textContent = tooltip;
}
function paintKnowledgeEdges(svg, positions = null) {
  const statePositions = positions || new Map(
    knowledgeSimulation?.nodes.map(node => [node.id, node])
      || [...svg.querySelectorAll('.knowledge-node[data-id]')].map(node => [node.dataset.id, { x: Number(node.dataset.x), y: Number(node.dataset.y) }]),
  );
  const config = knowledgeConnectionSettings();
  for (const group of svg.querySelectorAll('.knowledge-edge-group')) {
    const from = statePositions.get(group.dataset.from), to = statePositions.get(group.dataset.to);
    if (!from || !to) continue;
    paintKnowledgeEdge(group, from, to, resolveKnowledgeConnection(config, {
      a: group.dataset.from, b: group.dataset.to, type: group.dataset.type,
    }));
  }
}
function updateKnowledgeMapZoomElements(svg, zoom) {
  const radii = new Map();
  for (const node of svg.querySelectorAll('.knowledge-node[data-id]')) {
    const baseRadius = Number(node.dataset.baseRadius);
    const circle = node.querySelector('circle');
    if (!circle || !Number.isFinite(baseRadius)) continue;
    const radius = zoomAdjustedMinimum(baseRadius, 5, zoom);
    const labelSize = knowledgeMapLabelSize(zoom);
    circle.setAttribute('r', radius.toFixed(3));
    node.style.setProperty('--knowledge-map-label-size', `${labelSize.toFixed(3)}px`);
    node.querySelector('text')?.setAttribute('y', (radius + labelSize).toFixed(1));
    radii.set(node.dataset.id, radius);
  }
  for (const edge of svg.querySelectorAll('.knowledge-edge-group')) {
    const fromRadius = radii.get(edge.dataset.from), toRadius = radii.get(edge.dataset.to);
    if (fromRadius != null) edge.dataset.fromRadius = String(fromRadius);
    if (toRadius != null) edge.dataset.toRadius = String(toRadius);
  }
  paintKnowledgeEdges(svg);
}
function refreshKnowledgeConnectionSettings() {
  const svg = document.querySelector?.('.knowledge-map-svg');
  if (svg) paintKnowledgeEdges(svg);
  const config = knowledgeConnectionSettings();
  const edges = new Map(knowledgeGraph().edges.map(edge => [knowledgeConnectionKey(edge), edge]));
  let physicsChanged = false;
  for (const link of knowledgeSimulation?.links || []) {
    const edge = edges.get(link.key);
    if (!edge) continue;
    const settings = resolveKnowledgeConnection(config, edge);
    const weight = knowledgeConnectionForceWeight(settings);
    if (link.weight !== weight) { link.weight = weight; physicsChanged = true; }
  }
  if (physicsChanged && knowledgeSimulation) {
    knowledgeSimulation.alpha = 1;
    if (svg) queueKnowledgeSimulationFrame(svg, knowledgeSimulation);
  }
}
function renderKnowledgeSimulation(svg, state) {
  const positions = new Map(state.nodes.map(node => [node.id, node]));
  for (const element of svg.querySelectorAll('.knowledge-node[data-id]')) {
    const point = positions.get(element.dataset.id);
    if (point) {
      element.setAttribute('transform', `translate(${point.x.toFixed(1)} ${point.y.toFixed(1)})`);
      element.dataset.x = point.x;
      element.dataset.y = point.y;
    }
  }
  paintKnowledgeEdges(svg, positions);
  if (svg.classList?.contains('home-knowledge-graph')) return;
  const runtimePositions = { ...(S.ui.kmapPhysicsPositions || {}) };
  for (const node of state.nodes) runtimePositions[node.id] = { x: node.x, y: node.y };
  S.ui.kmapPhysicsPositions = runtimePositions;
}
function knowledgeMapVisibleBounds(svg) {
  const content = svg.querySelector?.('.knowledge-map-content');
  const inverseContent = content?.getScreenCTM?.()?.inverse?.();
  const svgMatrix = svg.getScreenCTM?.();
  if (!inverseContent || !svgMatrix || !svg.createSVGPoint) return null;
  const points = [[0, 0], [KNOWLEDGE_MAP_WIDTH, 0], [0, KNOWLEDGE_MAP_HEIGHT], [KNOWLEDGE_MAP_WIDTH, KNOWLEDGE_MAP_HEIGHT]]
    .map(([x, y]) => {
      const point = svg.createSVGPoint();
      point.x = x;
      point.y = y;
      return point.matrixTransform(svgMatrix).matrixTransform(inverseContent);
    });
  return {
    minX: Math.min(...points.map(point => point.x)),
    maxX: Math.max(...points.map(point => point.x)),
    minY: Math.min(...points.map(point => point.y)),
    maxY: Math.max(...points.map(point => point.y)),
  };
}
// Fit the settled graph, including labels, without overriding manual navigation.
function fitSettledKnowledgeMap(svg) {
  if (S.ui.kmapPan || (S.ui.kmapZoom || 1) !== 1) return;
  const content = svg.querySelector?.('.knowledge-map-content');
  const box = content?.getBBox?.();
  if (!box?.width || !box.height) return;
  const padding = 32;
  const scale = Math.min(2, (KNOWLEDGE_MAP_WIDTH - padding * 2) / box.width,
    (KNOWLEDGE_MAP_HEIGHT - padding * 2) / box.height);
  content.setAttribute('transform', `translate(${KNOWLEDGE_MAP_WIDTH / 2} ${KNOWLEDGE_MAP_HEIGHT / 2}) scale(${scale}) translate(${-box.x - box.width / 2} ${-box.y - box.height / 2})`);
}
function queueKnowledgeSimulationFrame(svg, state) {
  if (knowledgeSimulationFrame != null || typeof requestAnimationFrame !== 'function') return;
  const tick = () => {
    knowledgeSimulationFrame = null;
    if (!svg.isConnected || knowledgeSimulation !== state) return;
    if (!stepKnowledgeSimulation(state)) {
      renderKnowledgeSimulation(svg, state);
      finishKnowledgeMapTimelapse(svg, state);
      if (!graphTimelapses.has(svg)) fitSettledKnowledgeMap(svg);
      return;
    }
    renderKnowledgeSimulation(svg, state);
    queueKnowledgeSimulationFrame(svg, state);
  };
  knowledgeSimulationFrame = requestAnimationFrame(tick);
}
function replaceKnowledgeSimulation(svg, state, render = true) {
  if (knowledgeSimulationFrame != null && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(knowledgeSimulationFrame);
  knowledgeSimulationFrame = null;
  knowledgeSimulation = state;
  knowledgeSimulationSvg = svg;
  if (render) renderKnowledgeSimulation(svg, state);
  queueKnowledgeSimulationFrame(svg, state);
}
function startKnowledgeSimulation(visibleNodes, visibleEdges, degrees, maxDegree, targetSvg = null) {
  const svg = targetSvg || document.querySelector?.('.knowledge-map-svg');
  if (!svg) return;
  const simulationNodes = visibleNodes.map(node => {
    const savedPosition = S.ui.kmapPhysicsPositions?.[node.id]
      || S.ui.kmapPositions?.[node.id]
      || (node.isTag ? knowledgeTagPositions()[node.id] : null)
      || dget(node.item, 'knowledgeMapPosition');
    return {
      id: node.id,
      radius: knowledgeNodeRadius(degrees.get(node.id), maxDegree),
      degree: degrees.get(node.id) || 0,
      fixed: !node.isTag && dget(node.item, 'knowledgeMapFixed', false) === true,
      position: savedPosition,
    };
  });
  const config = knowledgeConnectionSettings();
  const simulationEdges = visibleEdges.map(edge => {
    const settings = resolveKnowledgeConnection(config, edge);
    return {
      ...edge,
      key: knowledgeConnectionKey(edge),
      weight: knowledgeConnectionForceWeight(settings),
    };
  });
  const isWidget = svg.classList?.contains('home-knowledge-graph');
  const state = createKnowledgeSimulation(simulationNodes, simulationEdges, knowledgePhysicsSettings(), isWidget ? null : knowledgeSimulation);
  setKnowledgeSimulationBounds(state, knowledgeMapVisibleBounds(svg));
  if (isWidget) bindHomeGraph(svg, state);
  else replaceKnowledgeSimulation(svg, state);
}
function initializeKnowledgeSimulationFromSvg(svg) {
  const graph = knowledgeGraph();
  const visibleIds = new Set([...svg.querySelectorAll('.knowledge-node[data-id]')].map(node => node.dataset.id));
  const nodes = graph.nodes.filter(node => visibleIds.has(node.id));
  const degrees = new Map(graph.nodes.map(node => [node.id, 0]));
  const config = knowledgeConnectionSettings();
  const edges = graph.edges.filter(edge => !config.byEdge[knowledgeConnectionKey(edge)]?.deleted);
  for (const edge of edges) {
    degrees.set(edge.a, (degrees.get(edge.a) || 0) + 1);
    degrees.set(edge.b, (degrees.get(edge.b) || 0) + 1);
  }
  const visibleEdges = edges.filter(edge => visibleIds.has(edge.a) && visibleIds.has(edge.b));
  const maxDegree = Math.max(1, ...degrees.values());
  startKnowledgeSimulation(nodes, visibleEdges, degrees, maxDegree, svg);
}
function knowledgeMapSeedPositions(nodes) {
  const count = Math.max(1, nodes.length);
  return Object.fromEntries(nodes.map((node, index) => {
    const saved = S.ui.kmapPhysicsPositions?.[node.id]
      || S.ui.kmapPositions?.[node.id]
      || (node.isTag ? knowledgeTagPositions()[node.id] : null)
      || dget(node.item, 'knowledgeMapPosition');
    const angle = index * 2.399963229728653;
    const radius = 30 + 230 * Math.sqrt((index + 1) / count);
    const point = saved || { x: KNOWLEDGE_MAP_WIDTH / 2 + Math.cos(angle) * radius, y: KNOWLEDGE_MAP_HEIGHT / 2 + Math.sin(angle) * radius };
    return [node.id, { x: point.x, y: point.y }];
  }));
}
function knowledgeMapContentTransform(nodes, positions, radiusOfNode, zoom) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const node of nodes) {
    const point = positions[node.id], radius = radiusOfNode(node.id);
    const halfLabelWidth = Math.min(node.title.length, 27) * 4.25;
    minX = Math.min(minX, point.x - Math.max(radius, halfLabelWidth));
    maxX = Math.max(maxX, point.x + Math.max(radius, halfLabelWidth));
    minY = Math.min(minY, point.y - radius);
    maxY = Math.max(maxY, point.y + radius + 32);
  }
  const padding = 32;
  const fitScale = Math.min(
    (KNOWLEDGE_MAP_WIDTH - padding * 2) / Math.max(1, maxX - minX),
    (KNOWLEDGE_MAP_HEIGHT - padding * 2) / Math.max(1, maxY - minY),
  );
  const centerX = (minX + maxX) / 2, centerY = (minY + maxY) / 2;
  const format = value => Number(value.toFixed(3));
  return `translate(${format(KNOWLEDGE_MAP_WIDTH / 2)} ${format(KNOWLEDGE_MAP_HEIGHT / 2)}) scale(${format(fitScale * zoom)}) translate(${format(-centerX)} ${format(-centerY)})`;
}
function knowledgeGraph() {
  const taggedItems = knowledgeTagItems();
  const contentNodes = taggedItems.filter(item => item.kind !== 'flash').map(item => ({
    item, id: item.id, title: item.title || 'Sem título',
    kind: item.kind, tags: C.tagsOf(item), category: `${item.kind}:${item.cat || 'other'}`,
  })).sort((a, b) => a.title.localeCompare(b.title));
  const tagCounts = new Map();
  const tagCreatedAt = new Map();
  for (const item of taggedItems) {
    const createdAt = item.created_at;
    const timestamp = Date.parse(createdAt || '');
    if (!Number.isFinite(timestamp)) continue;
    for (const tag of C.tagsOf(item)) {
      const previous = tagCreatedAt.get(tag);
      if (!previous || timestamp < previous.timestamp) tagCreatedAt.set(tag, { timestamp, createdAt });
    }
  }
  for (const item of taggedItems) for (const tag of new Set(C.tagsOf(item))) tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
  for (const tag of standaloneKnowledgeTags()) if (!tagCounts.has(tag)) tagCounts.set(tag, 0);
  const tagNodes = new Map([...tagCounts.keys()].sort((a, b) => a.localeCompare(b)).map(tag => {
    const node = { id: `knowledge-tag:${encodeURIComponent(tag)}`, title: `#${tag}`, kind: 'tag', tags: [tag], category: `tag:${tag}`, tag, item: null, isTag: true, createdAt: tagCreatedAt.get(tag)?.createdAt || null };
    return [tag, node];
  }));
  const nodes = [...contentNodes, ...tagNodes.values()].sort((a, b) => a.title.localeCompare(b.title));
  const byTitle = new Map(contentNodes.filter(node => node.kind === 'zettel').map(node => [node.title.trim().toLowerCase(), node]));
  const edges = new Map();
  const addEdge = (source, target, type, label) => {
    if (!source || !target || source.id === target.id) return;
    const [a, b] = type === 'wikilink' ? [source.id, target.id] : [source.id, target.id].sort();
    const key = `${a}|${b}|${type}`;
    if (!edges.has(key)) edges.set(key, { a, b, type, label });
  };
  for (const node of nodes) {
    if (node.kind === 'zettel') {
      for (const title of C.linksIn(node.item.body)) addEdge(node, byTitle.get(title.trim().toLowerCase()), 'wikilink', 'Referência');
    }
  }
  for (const [a, b] of tagConnections()) {
    addEdge(tagNodes.get(a), tagNodes.get(b), 'tag', 'Conexão direta entre etiquetas.');
  }
  const tagged = new Map();
  for (const node of contentNodes) for (const tag of node.tags) {
    addEdge(node, tagNodes.get(tag), 'tag', `Etiqueta #${tag}`);
    if (!tagged.has(tag)) tagged.set(tag, []);
    tagged.get(tag).push(node);
  }
  for (const [tag, taggedNodes] of tagged) {
    if (taggedNodes.length > 20) {
      for (let i = 1; i < taggedNodes.length; i++) addEdge(taggedNodes[0], taggedNodes[i], 'tag', `Etiqueta #${tag}`);
    } else for (let i = 0; i < taggedNodes.length; i++) {
      for (let j = i + 1; j < taggedNodes.length; j++) addEdge(taggedNodes[i], taggedNodes[j], 'tag', `Etiqueta #${tag}`);
    }
  }
  return { nodes, edges: [...edges.values()], tagCounts };
}
function bindGraphPan(svg, rememberPosition) {
  let pan = null;
  svg.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary || event.target !== svg) return;
    const view = svg.viewBox.baseVal;
    const scale = svg.getScreenCTM()?.a;
    if (!scale) return;
    pan = { id: event.pointerId, x: event.clientX, y: event.clientY, left: view.x, top: view.y, scale };
    svg.setPointerCapture(event.pointerId);
    svg.classList.add('is-panning');
    event.preventDefault();
  });
  svg.addEventListener('pointermove', event => {
    if (pan?.id !== event.pointerId) return;
    const view = svg.viewBox.baseVal;
    view.x = pan.left - (event.clientX - pan.x) / pan.scale;
    view.y = pan.top - (event.clientY - pan.y) / pan.scale;
    rememberPosition?.({ x: view.x, y: view.y });
  });
  svg.addEventListener('lostpointercapture', event => {
    if (pan?.id !== event.pointerId) return;
    pan = null;
    svg.classList.remove('is-panning');
  });
}

hooks.after.push(() => {
  const map = document.querySelector('.knowledge-map-svg');
  if (map) bindGraphPan(map, position => { S.ui.kmapPan = position; });
  for (const svg of document.querySelectorAll('.home-studio-widgets .home-knowledge-graph')) {
    initializeKnowledgeSimulationFromSvg(svg);
  }
});

function bindHomeGraph(svg, state) {
  let frame = null;
  let drag = null;
  const tick = () => {
    frame = null;
    if (!svg.isConnected) return;
    const moving = stepKnowledgeSimulation(state);
    renderKnowledgeSimulation(svg, state);
    if (moving) frame = requestAnimationFrame(tick);
    else finishKnowledgeMapTimelapse(svg, state);
  };
  const resume = () => {
    if (frame === null) frame = requestAnimationFrame(tick);
  };
  homeGraphControllers.set(svg, {
    resume,
    restart(nextState) {
      state = nextState;
      resume();
    },
    reheat() {
      if (reheatKnowledgeSimulation(state)) resume();
    },
  });
  resume();
  if (S.ui.editHomeLayout) return;

  bindGraphPan(svg);
  svg.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary || drag) return;
    const node = event.target.closest('.knowledge-node');
    if (!node) return;
    const point = knowledgePointerPoint(svg, event);
    if (!point) return;
    drag = { node, pointerId: event.pointerId };
    svg.setPointerCapture(event.pointerId);
    node.classList.add('is-dragging');
    dragKnowledgeNode(state, node.dataset.id, point);
    resume();
    event.preventDefault();
  });
  svg.addEventListener('pointermove', event => {
    if (drag?.pointerId !== event.pointerId) return;
    const point = knowledgePointerPoint(svg, event);
    if (point) dragKnowledgeNode(state, drag.node.dataset.id, point);
    resume();
  });
  svg.addEventListener('lostpointercapture', event => {
    if (drag?.pointerId !== event.pointerId) return;
    drag.node.classList.remove('is-dragging');
    releaseKnowledgeNode(state, drag.node.dataset.id);
    resume();
    drag = null;
  });
  svg.addEventListener('wheel', event => {
    if (!event.ctrlKey) return;
    event.preventDefault();
    zoomHomeGraph(svg, Math.max(-20, Math.min(20, -event.deltaY)));
  }, { passive: false });
}

function homeGraphViewBox(zoom) {
  const width = KNOWLEDGE_MAP_WIDTH / zoom;
  const height = KNOWLEDGE_MAP_HEIGHT / zoom;
  return `${(KNOWLEDGE_MAP_WIDTH - width) / 2} ${(KNOWLEDGE_MAP_HEIGHT - height) / 2} ${width} ${height}`;
}

ACTIONS['home-knowledge-reorganize'] = button => {
  const svg = button.closest('.home-studio-knowledge-graph')?.querySelector('.home-knowledge-graph');
  if (!svg) return;
  if (!homeGraphControllers.has(svg)) initializeKnowledgeSimulationFromSvg(svg);
  startKnowledgeMapTimelapse(svg);
};

ACTIONS['home-knowledge-zoom'] = button => {
  const card = button.closest('.home-studio-knowledge-graph');
  const graph = card?.querySelector('.home-knowledge-graph');
  if (!graph) return;
  zoomHomeGraph(graph, button.dataset.v === 'reset' ? null : Number(button.dataset.v));
};

function zoomHomeGraph(graph, delta) {
  const card = graph.closest('.home-studio-knowledge-graph');
  const zoomLevels = S.ui.homeGraphZoom ||= new Map();
  const key = graph.dataset.zoomKey;
  const previous = zoomLevels.get(key) || 100;
  const zoom = delta === null ? 100 : Math.max(50, Math.min(250, Math.round(previous + delta)));
  zoomLevels.set(key, zoom);
  const view = graph.viewBox.baseVal;
  const centerX = view.x + view.width / 2;
  const centerY = view.y + view.height / 2;
  graph.setAttribute('viewBox', homeGraphViewBox(zoom / 100));
  if (delta !== null) {
    view.x = centerX - view.width / 2;
    view.y = centerY - view.height / 2;
  }
  card.querySelector('[data-home-graph-zoom-label]').textContent = `${zoom}%`;
}

export function renderHomeKnowledgeGraph(widget, onHome) {
  const { nodes, edges } = knowledgeGraph();
  const openMap = '<a class="btn sm" href="#/learn?tab=map">Abrir mapa do conhecimento</a>';
  if (!nodes.length) return `<p>Adicione notas ou etiquetas para começar seu mapa.</p>${openMap}`;

  const connectionConfig = knowledgeConnectionSettings();
  const activeEdges = edges.filter(edge => !connectionConfig.byEdge[knowledgeConnectionKey(edge)]?.deleted);
  const degrees = new Map(nodes.map(node => [node.id, 0]));
  for (const { a, b } of activeEdges) {
    degrees.set(a, (degrees.get(a) || 0) + 1);
    degrees.set(b, (degrees.get(b) || 0) + 1);
  }
  const visible = [...nodes].sort((a, b) => degrees.get(b.id) - degrees.get(a.id)).slice(0, 36);
  const positions = knowledgeMapSeedPositions(visible);
  const maxDegree = [...degrees.values()].reduce((max, degree) => Math.max(max, degree), 1);
  const radius = id => knowledgeNodeRadius(degrees.get(id), maxDegree);
  const transform = knowledgeMapContentTransform(visible, positions, radius, 1);
  const nodesById = new Map(nodes.map(node => [node.id, node]));
  const tagColors = knowledgeTagColors();
  const markerPrefix = `home-knowledge-${stableHash(widget.id)}-${onHome ? 'home' : 'studio'}`;
  const links = activeEdges.filter(({ a, b }) => Object.hasOwn(positions, a) && Object.hasOwn(positions, b))
    .map(edge => connectionMarkup(edge, positions[edge.a], positions[edge.b], nodesById, connectionConfig, '', radius(edge.a), radius(edge.b), null, markerPrefix)).join('');
  const dots = visible.map(node => {
    const { x, y } = positions[node.id];
    const color = knowledgeColor(node.tags.length ? `tag:${node.tags[0]}` : node.category, tagColors);
    return `<g class="knowledge-node" data-id="${esc(node.id)}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})" style="--knowledge-node:${color}">${knowledgeNodeGlyph(node, radius(node.id), knowledgeMapLabelSize(1))}<title>${esc(node.title)}</title></g>`;
  }).join('');
  const zoomKey = `${widget.id}:${onHome ? 'home' : 'studio'}`;
  const zoom = S.ui.homeGraphZoom?.get(zoomKey) || 100;
  return `<svg class="home-knowledge-graph" data-zoom-key="${esc(zoomKey)}" viewBox="${homeGraphViewBox(zoom / 100)}" role="img" aria-label="Prévia do grafo do mapa do conhecimento"><g class="knowledge-map-content" transform="${transform}">${links}${dots}</g></svg>
    <div class="home-knowledge-actions">
      <div class="home-knowledge-zoom" role="group" aria-label="Zoom do grafo">
        <button type="button" data-action="home-knowledge-zoom" data-v="-25" aria-label="Diminuir zoom do grafo">−</button>
        <span data-home-graph-zoom-label aria-live="polite">${zoom}%</span>
        <button type="button" data-action="home-knowledge-zoom" data-v="25" aria-label="Aumentar zoom do grafo">+</button>
        <button type="button" data-action="home-knowledge-zoom" data-v="reset" aria-label="Ajustar grafo à janela" title="Ajustar grafo à janela">◎</button>
        <button type="button" data-action="home-knowledge-reorganize" aria-label="Reorganizar grafo" title="Reorganizar grafo">${icon('magic')}</button>
      </div>
      <p class="home-knowledge-count">${nodes.length > visible.length ? `${visible.length} de ` : ''}${plural(nodes.length, 'nó', 'nós')} · ${plural(activeEdges.length, 'conexão', 'conexões')}</p>
      ${openMap}
    </div>`;
}

function knowledgeNodeGlyph(node, radius, labelSize) {
  return `<circle r="${radius.toFixed(3)}"/><text y="${(radius + labelSize).toFixed(1)}">${esc(node.title.length > 28 ? `${node.title.slice(0, 26)}…` : node.title)}</text>`;
}

function knowledgeNodeCreationTime(node) {
  const timestamp = Date.parse(node.createdAt || node.item?.created_at || '');
  return Number.isFinite(timestamp) ? timestamp : Number.POSITIVE_INFINITY;
}
function knowledgeNodeRadius(degree, maxDegree) {
  return Math.max(5, 3 + Math.sqrt(degree || 0) / Math.sqrt(maxDegree) * 7);
}
function zoomAdjustedMinimum(baseSize, minimum, zoom) {
  return Math.max(baseSize, Math.ceil(minimum / zoom * 1000) / 1000);
}
function knowledgeMapLabelSize(zoom) {
  return zoomAdjustedMinimum(KNOWLEDGE_MAP_BASE_LABEL_SIZE, KNOWLEDGE_MAP_MIN_LABEL_SIZE, zoom);
}
function orderKnowledgeNodesByCreation(nodes) {
  return [...nodes].sort((a, b) => {
    const timeDifference = knowledgeNodeCreationTime(a) - knowledgeNodeCreationTime(b);
    if (timeDifference) return timeDifference;
    if (Boolean(a.isTag) !== Boolean(b.isTag)) return a.isTag ? 1 : -1;
    return a.id.localeCompare(b.id);
  });
}
const knowledgePointerPoint = (svg, event) => {
  const content = svg?.querySelector?.('.knowledge-map-content');
  const matrix = content?.getScreenCTM?.();
  if (!matrix || !svg.createSVGPoint) return null;
  const point = svg.createSVGPoint();
  point.x = event.clientX; point.y = event.clientY;
  const local = point.matrixTransform(matrix.inverse());
  return {
    x: local.x,
    y: local.y,
  };
};
document.addEventListener('wheel', event => {
  const viewport = event.target.closest?.('.knowledge-map-viewport');
  if (!viewport || !event.ctrlKey) return;
  event.preventDefault();

  const currentZoom = Math.max(.55, Math.min(1.8, Number(S.ui.kmapZoom) || 1));
  const delta = Math.max(-.2, Math.min(.2, -event.deltaY * .01));
  const nextZoom = Math.max(.55, Math.min(1.8, currentZoom * Math.exp(delta)));
  if (nextZoom === currentZoom) return;

  S.ui.kmapZoom = nextZoom;
  const svg = viewport.querySelector('.knowledge-map-svg');
  const content = svg?.querySelector('.knowledge-map-content') || viewport.querySelector('.knowledge-map-content');
  const transform = content?.getAttribute('transform');
  const scale = transform?.match(/scale\(([\d.]+)\)/);
  if (scale) {
    content.setAttribute('transform', transform.replace(scale[0], `scale(${(Number(scale[1]) * nextZoom / currentZoom).toFixed(3)})`));
  }
  if (svg) updateKnowledgeMapZoomElements(svg, nextZoom);
  const zoomLabel = document.querySelector('.knowledge-map-zoom span');
  if (zoomLabel) zoomLabel.textContent = `${Math.round(nextZoom * 100)}%`;
}, { passive: false });
function setKnowledgeMapHover(svg, nodeId) {
  const relatedIds = new Set(nodeId ? [nodeId] : []);
  const edges = [...svg.querySelectorAll('.knowledge-edge-group[data-from][data-to]')];
  for (const edge of edges) {
    const related = Boolean(nodeId && (edge.dataset.from === nodeId || edge.dataset.to === nodeId));
    edge.classList.toggle('is-hover-related', related);
    edge.classList.toggle('is-hover-dimmed', Boolean(nodeId) && !related);
    if (related) {
      relatedIds.add(edge.dataset.from);
      relatedIds.add(edge.dataset.to);
    }
  }
  for (const node of svg.querySelectorAll('.knowledge-node[data-id]')) {
    const hovered = node.dataset.id === nodeId;
    const connected = !hovered && relatedIds.has(node.dataset.id);
    node.classList.toggle('is-hovered', hovered);
    node.classList.toggle('is-hover-connected', connected);
    node.classList.toggle('is-hover-dimmed', Boolean(nodeId) && !hovered && !connected);
  }
}
function updateKnowledgeMapHover(event, entering) {
  const node = event.target.closest?.('.knowledge-node[data-id]');
  const svg = node?.ownerSVGElement;
  if (!node || (!svg?.classList?.contains('knowledge-map-svg') && !svg?.classList?.contains('home-knowledge-graph'))) return;
  const nextNode = event.relatedTarget?.closest?.('.knowledge-node[data-id]');
  if (nextNode === node) return;
  setKnowledgeMapHover(svg, entering ? node.dataset.id : nextNode?.ownerSVGElement === svg ? nextNode.dataset.id : null);
}
function knowledgeRevealSchedule(nodeCount, edgeCount) {
  const nodeWindow = Math.min(Math.max(nodeCount - 1, 0) * 36, 900);
  const edgeWindow = Math.min(Math.max(edgeCount - 1, 0) * 24, 720);
  const stagger = (index, count, window) => count > 1 ? Math.round(index * window / (count - 1)) : 0;
  return {
    nodeDelay: index => stagger(index, nodeCount, nodeWindow),
    edgeDelay: index => nodeWindow + 460 + stagger(index, edgeCount, edgeWindow),
  };
}
function finishKnowledgeMapTimelapse(svg, state) {
  const run = graphTimelapses.get(svg);
  if (!run || run.svg !== svg || run.state !== state || run.nextIndex < run.nodes.length) return;
  if (run.timer != null) clearTimeout(run.timer);
  for (const { element } of run.nodes) {
    element.classList.remove('is-timelapse-hidden');
    element.style.removeProperty('--knowledge-timelapse-delay');
  }
  for (const { element } of run.edges) {
    element.classList.remove('is-timelapse-hidden');
    element.style.removeProperty('--knowledge-timelapse-delay');
  }
  svg.removeAttribute('data-timelapse');
  graphTimelapses.delete(run.svg);
}
function scheduleKnowledgeMapTimelapse(run, delay, callback) {
  run.timer = setTimeout(() => {
    run.timer = null;
    if (graphTimelapses.get(run.svg) !== run) return;
    if (!run.svg.isConnected) {
      graphTimelapses.delete(run.svg);
      return;
    }
    callback();
  }, delay);
}
function revealKnowledgeTimelapseElement(element) {
  element.style.setProperty('--knowledge-timelapse-delay', '0ms');
  element.classList.remove('is-timelapse-hidden');
}
function addNextKnowledgeTimelapseNode(run) {
  if (graphTimelapses.get(run.svg) !== run) return;
  const record = run.nodes[run.nextIndex];
  if (!record) {
    finishKnowledgeMapTimelapse(run.svg, run.state);
    return;
  }
  const id = record.node.id;
  const connectedEdges = run.edges.filter(edge => {
    const otherId = edge.a === id ? edge.b : edge.a;
    return (edge.a === id || edge.b === id)
      && run.visibleIds.has(otherId)
      && !run.visibleEdgeKeys.has(edge.key);
  });
  const simulationNode = record.simulation.fixed
    ? record.simulation
    : { ...record.simulation, position: undefined };
  addKnowledgeSimulationNodes(run.state, [simulationNode], connectedEdges);
  run.visibleIds.add(id);
  revealKnowledgeTimelapseElement(record.element);
  for (const edge of connectedEdges) {
    run.visibleEdgeKeys.add(edge.key);
    revealKnowledgeTimelapseElement(edge.element);
  }
  run.nextIndex++;
  if (run.controller) run.controller.resume();
  else queueKnowledgeSimulationFrame(run.svg, run.state);
  if (run.nextIndex < run.nodes.length) {
    scheduleKnowledgeMapTimelapse(run, run.nodeInterval, () => addNextKnowledgeTimelapseNode(run));
  } else if (typeof requestAnimationFrame !== 'function' || run.state.alpha < 0.012) {
    finishKnowledgeMapTimelapse(run.svg, run.state);
  }
}
function beginKnowledgeMapTimelapse(run) {
  const first = run.nodes[0];
  run.visibleIds = new Set([first.node.id]);
  run.visibleEdgeKeys = new Set();
  run.nextIndex = 1;
  run.state = createKnowledgeSimulation([first.simulation], [], knowledgePhysicsSettings(), null);
  setKnowledgeSimulationBounds(run.state, knowledgeMapVisibleBounds(run.svg));
  revealKnowledgeTimelapseElement(first.element);
  if (run.controller) run.controller.restart(run.state);
  else replaceKnowledgeSimulation(run.svg, run.state, false);
  if (run.nodes.length > 1) {
    scheduleKnowledgeMapTimelapse(run, run.nodeInterval, () => addNextKnowledgeTimelapseNode(run));
  } else if (typeof requestAnimationFrame !== 'function' || run.state.alpha < 0.012) {
    finishKnowledgeMapTimelapse(run.svg, run.state);
  }
}
function startKnowledgeMapTimelapse(svg) {
  const graph = knowledgeGraph();
  const nodeElements = [...svg.querySelectorAll('.knowledge-node[data-id]')];
  if (!nodeElements.length) return;
  const nodeElementsById = new Map(nodeElements.map(element => [element.dataset.id, element]));
  const graphNodesById = new Map(graph.nodes.map(node => [node.id, node]));
  const edgeElements = [...svg.querySelectorAll('.knowledge-edge-group[data-from][data-to]')];
  const graphEdgesByKey = new Map(graph.edges.map(edge => [knowledgeConnectionKey(edge), edge]));
  const connectionConfig = knowledgeConnectionSettings();
  const degrees = new Map(nodeElements.map(element => [element.dataset.id, 0]));
  const edges = edgeElements.flatMap(element => {
    const edge = graphEdgesByKey.get(element.dataset.edgeKey);
    if (!edge) return [];
    degrees.set(edge.a, (degrees.get(edge.a) || 0) + 1);
    degrees.set(edge.b, (degrees.get(edge.b) || 0) + 1);
    const settings = resolveKnowledgeConnection(connectionConfig, edge);
    return [{
      ...edge,
      key: element.dataset.edgeKey,
      weight: knowledgeConnectionForceWeight(settings),
      element,
    }];
  });
  const nodes = orderKnowledgeNodesByCreation(nodeElements
    .map(element => graphNodesById.get(element.dataset.id))
    .filter(Boolean))
    .map(node => {
      const element = nodeElementsById.get(node.id);
      const circleRadius = Number(element.querySelector('circle')?.getAttribute('r'));
      const x = Number(element.dataset.x), y = Number(element.dataset.y);
      return {
        node,
        element,
        simulation: {
          id: node.id,
          radius: Number.isFinite(circleRadius) ? circleRadius : 4,
          degree: degrees.get(node.id) || 0,
          fixed: !node.isTag && dget(node.item, 'knowledgeMapFixed', false) === true,
          position: Number.isFinite(x) && Number.isFinite(y) ? { x, y } : undefined,
        },
      };
    });
  const previous = graphTimelapses.get(svg);
  if (previous?.timer != null) clearTimeout(previous.timer);
  const reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const run = {
    controller: homeGraphControllers.get(svg),
    svg,
    nodes,
    edges,
    nextIndex: 0,
    timer: null,
    state: null,
    nodeInterval: reducedMotion ? 0 : KNOWLEDGE_TIMELAPSE_NODE_INTERVAL_MS,
    visibleIds: new Set(),
    visibleEdgeKeys: new Set(),
  };
  graphTimelapses.set(svg, run);
  svg.removeAttribute('data-revealing');
  svg.setAttribute('data-timelapse', 'true');
  // The full map starts at the first node. Keep the home widget's exit animation.
  if (!run.controller) {
    for (const { element } of [...nodes, ...edges]) {
      element.classList.remove('is-revealing');
      element.classList.add('is-timelapse-hidden');
    }
    // Commit the hidden state before transitioning the first node in.
    svg.getBoundingClientRect();
    beginKnowledgeMapTimelapse(run);
    return;
  }
  svg.getBoundingClientRect();
  const nodeOrder = new Map(nodes.map((record, index) => [record.node.id, index]));
  let maxHideDelay = 0;
  for (const [index, record] of nodes.entries()) {
    const delay = reducedMotion ? 0 : (nodes.length - index - 1) * KNOWLEDGE_TIMELAPSE_HIDE_STAGGER_MS;
    maxHideDelay = Math.max(maxHideDelay, delay);
    record.element.classList.remove('is-revealing');
    record.element.style.setProperty('--knowledge-timelapse-delay', `${delay}ms`);
    record.element.classList.add('is-timelapse-hidden');
  }
  for (const edge of edges) {
    const removalOrder = Math.max(nodeOrder.get(edge.a) ?? 0, nodeOrder.get(edge.b) ?? 0);
    const delay = reducedMotion ? 0 : Math.max(0, (nodes.length - removalOrder - 1) * KNOWLEDGE_TIMELAPSE_HIDE_STAGGER_MS - 12);
    maxHideDelay = Math.max(maxHideDelay, delay);
    edge.element.classList.remove('is-revealing');
    edge.element.style.setProperty('--knowledge-timelapse-delay', `${delay}ms`);
    edge.element.classList.add('is-timelapse-hidden');
  }
  run.controller.reheat();
  scheduleKnowledgeMapTimelapse(run, maxHideDelay + (reducedMotion ? 0 : KNOWLEDGE_TIMELAPSE_FADE_MS) + 32, () => beginKnowledgeMapTimelapse(run));
}
document.addEventListener('animationend', event => {
  const element = event.target;
  if (!element.matches?.('.knowledge-node.is-revealing, .knowledge-edge-group.is-revealing')
    || !['knowledge-map-node-reveal', 'knowledge-map-edge-reveal'].includes(event.animationName)) return;
  element.classList.remove('is-revealing');
  const svg = element.ownerSVGElement;
  if (svg && !svg.querySelector('.knowledge-node.is-revealing, .knowledge-edge-group.is-revealing')) {
    svg.removeAttribute('data-revealing');
  }
});
document.addEventListener('pointerover', event => updateKnowledgeMapHover(event, true));
document.addEventListener('pointerout', event => updateKnowledgeMapHover(event, false));
document.addEventListener('focusin', event => updateKnowledgeMapHover(event, true));
document.addEventListener('focusout', event => updateKnowledgeMapHover(event, false));
document.addEventListener('pointerdown', event => {
  const node = event.target.closest?.('.knowledge-node[data-id]');
  if (!node || event.button !== 0 || node.ownerSVGElement?.classList?.contains('home-knowledge-graph')) return;
  const point = knowledgePointerPoint(node.ownerSVGElement, event);
  if (point && (knowledgeSimulationSvg !== node.ownerSVGElement || !knowledgeSimulation?.nodes.some(item => item.id === node.dataset.id))) {
    initializeKnowledgeSimulationFromSvg(node.ownerSVGElement);
  }
  if (point && knowledgeSimulation?.nodes.some(item => item.id === node.dataset.id)) {
    S.ui.kmapDrag = { id: node.dataset.id, node, svg: node.ownerSVGElement, start: point, point, moved: false };
    dragKnowledgeNode(knowledgeSimulation, node.dataset.id, point);
    queueKnowledgeSimulationFrame(node.ownerSVGElement, knowledgeSimulation);
  }
});
document.addEventListener('pointermove', event => {
  const drag = S.ui.kmapDrag;
  if (!drag) return;
  const point = knowledgePointerPoint(drag.svg, event);
  if (!point) return;
  if (!drag.moved && Math.hypot(point.x - drag.start.x, point.y - drag.start.y) < 4) return;
  drag.moved = true;
  drag.point = point;
  drag.node.classList.add('is-dragging');
  dragKnowledgeNode(knowledgeSimulation, drag.id, point);
  renderKnowledgeSimulation(drag.svg, knowledgeSimulation);
  event.preventDefault();
});
const finishKnowledgeDrag = async () => {
  const drag = S.ui.kmapDrag;
  if (!drag) return;
  delete S.ui.kmapDrag;
  drag.node.classList.remove('is-dragging');
  const position = releaseKnowledgeNode(knowledgeSimulation, drag.id);
  if (!drag.moved) {
    queueKnowledgeSimulationFrame(drag.svg, knowledgeSimulation);
    return;
  }
  S.ui.kmapPositions = { ...S.ui.kmapPositions, [drag.id]: { x: position.x, y: position.y } };
  renderKnowledgeSimulation(drag.svg, knowledgeSimulation);
  queueKnowledgeSimulationFrame(drag.svg, knowledgeSimulation);
  if (drag.node.dataset.isTag) {
    saveKnowledgeTagPosition(drag.id, position);
    return;
  }
  const item = byId(drag.id);
  if (!item) return;
  try { await patch(item, { data: { knowledgeMapPosition: { x: position.x, y: position.y } } }); }
  catch (error) { fail(error); }
};
document.addEventListener('pointerup', finishKnowledgeDrag);
document.addEventListener('pointercancel', finishKnowledgeDrag);
document.addEventListener('toggle', event => {
  const panel = event.target;
  if (panel?.matches?.('.knowledge-map-connections-settings')) {
    S.ui.kmapConnectionSettingsOpen = panel.open;
  }
}, true);
document.addEventListener('dblclick', event => {
  const node = event.target.closest?.('.knowledge-node[data-id]');
  const item = node && byId(node.dataset.id);
  if (item && !node.dataset.isTag) { event.preventDefault(); openEditor(item.kind, item); }
});
const knowledgeColor = (category, tagColors = knowledgeTagColors()) => {
  const tag = category.startsWith('tag:') ? category.slice(4) : null;
  const custom = tagColors[category] || (tag && tagColors[tag]);
  if (typeof custom === 'string' && /^#[\da-f]{6}$/i.test(custom)) return custom;
  const kind = category.split(':')[0];
  const index = { zettel: 0, swipe: 1, clip: 2 }[kind];
  return KNOWLEDGE_COLORS[index ?? stableHash(category) % KNOWLEDGE_COLORS.length];
};
function knowledgeTagItemType(item) {
  if (item.kind === 'clip') return CLIP_KINDS[item.cat] || 'Recorte';
  return ({ zettel: 'Nota', swipe: 'Recorte', cnote: 'Nota Cornell', flash: 'Flashcard' })[item.kind] || 'Conteúdo';
}
const tagBase = '#/learn?tab=tags';
const groupUrl = id => tagBase + '&group=' + encodeURIComponent(id);
const groupList = () => D().knowledgeTagGroups || [];
const ungrouped = { id: 'ungrouped', name: 'Sem grupo', emoji: '📂', color: '#D8C9E8', description: 'Etiquetas que ainda não foram incluídas em uma pasta.' };
function tagGroups() {
  const groups = groupList(), assigned = new Set(groups.flatMap(g => g.tags));
  const tags = allKnowledgeTagNames().filter(t => !assigned.has(t));
  return [...groups, { ...ungrouped, tags }];
}
function groupItems(group, content = knowledgeTagItems()) {
  const tags = new Set(group.tags);
  return content.filter(item => C.tagsOf(item).some(t => tags.has(t)));
}
function tagFolders() {
  const query = normalizeNote((S.ui.knowledgeTagSearch || '').trim().replace(/^#/, ''));
  const content = knowledgeTagItems();
  const cards = [];
  for (const group of tagGroups()) {
    const linked = groupItems(group, content);
    if (query && !normalizeNote([group.name, group.description, ...group.tags, ...linked.map(i => i.title)].join(' ')).includes(query)) continue;
    const notes = linked.filter(item => ['zettel','cnote'].includes(item.kind)).length;
    const preview = group.tags.map(t => '#' + t).join('  ') || group.description || 'Nenhuma etiqueta';
    cards.push(`<a class="kt-folder" href="${esc(groupUrl(group.id))}" style="--folder-color:${esc(group.color)}">
      <span class="kt-tab">Grupo</span>
      <span class="kt-name"><span aria-hidden="true">${esc(group.emoji)}</span> ${esc(titleCase(group.name))}</span>
      <span class="kt-preview">${esc(preview)}</span>
      <span class="kt-counts"><span>${icon('tag')} ${plural(group.tags.length, 'etiqueta')}</span><span>${icon('note')} ${plural(notes,'nota')}</span></span>
    </a>`);
  }
  return { count: cards.length, html: cards.join('') || '<p class="nb-empty">Nenhuma pasta encontrada.</p>' };
}
function groupEditor(group) {
  const names = allKnowledgeTagNames();
  const owners = new Map(groupList().flatMap(g => g.tags.map(t => [t,g.name])));
  return `<form class="kt-editor" data-form="kt-group" data-id="${esc(group?.id)}" id="kt-editor" hidden>
    <label>Nome da pasta<input class="input" name="title" maxlength="70" required value="${esc(group?.name)}" placeholder="Ex.: Clínica Médica"></label>
    <label>Ícone<input class="input" name="emoji" maxlength="10" value="${esc(group?.emoji || '📚')}"></label>
    <label>Cor<input type="color" name="color" value="${esc(group?.color || '#D8C9E8')}"></label>
    <label class="kt-wide">Descrição<input class="input" name="description" maxlength="180" value="${esc(group?.description)}"></label>
    <fieldset class="kt-wide"><legend>Etiquetas da pasta</legend>
    <small>As selecionadas serão movidas para cá. As desmarcadas ficarão em “Sem grupo”.</small>
    <div class="kt-options">${names.map(t => {
      const checked = group?.tags.includes(t);
      return `<label><input type="checkbox" name="included" value="${esc(t)}" ${checked ? 'checked' : ''}> #${esc(t)} ${!checked && owners.has(t) ? `<small>(${esc(owners.get(t))})</small>` : ''}</label>`;
    }).join('')}</div></fieldset>
    <div class="kt-actions kt-wide"><button class="btn nb-new" type="submit">Salvar pasta</button>
    <button type="button" data-action="kt-toggle" data-v="kt-editor">Cancelar</button>
    ${group ? '<button type="button" data-action="kt-remove">Excluir pasta e manter etiquetas</button>' : ''}</div></form>`;
}
function tagGroupPage(group) {
  const editable = group.id !== ungrouped.id;
  const content = groupItems(group);
  const notes = content.filter(i => i.kind === 'zettel');
  const cards = group.tags.map(tag => {
    const linked = content.filter(x => C.tagsOf(x).includes(tag));
    const count = linked.filter(x => ['zettel','cnote'].includes(x.kind)).length;
    return `<a class="kt-book" href="${esc(groupUrl(group.id))}&amp;tag=${encodeURIComponent(tag)}">
      <span style="--stripe:${knowledgeColor('tag:' + tag)}">${icon('tag')}</span>
      <div><strong>#${esc(tag)}</strong><small>${plural(count,'nota')} · ${plural(linked.length-count,'outro item','outros itens')}</small>
      <em>${icon('link')} ${plural(linked.length,'vínculo')}</em></div></a>`;
  }).join('');
  return `<section class="note-board knowledge-tag-manager">
    <a class="kt-back" href="${tagBase}">${icon('back')} Todas as pastas</a>
    <header class="kt-banner" style="--folder-color:${esc(group.color)}">
      <span>${esc(group.emoji)}</span><div><small>Grupo de etiquetas</small><h1>${esc(group.name)}</h1>
      <p>${esc(group.description || plural(group.tags.length,'etiqueta'))}</p></div></header>
    <div class="kt-actions">
      ${editable ? `<button data-action="kt-toggle" data-v="kt-editor">${icon('edit')} Editar pasta</button>` : ''}
      <button data-action="kt-toggle" data-v="kt-create">${icon('plus')} Nova etiqueta</button>
      ${group.tags.length ? `<button data-action="kt-toggle" data-v="kt-note">${icon('plus')} Nova nota</button>` : ''}
    </div>
    ${editable ? groupEditor(group) : ''}
    <form id="kt-create" class="knowledge-tag-create" data-form="knowledge-tag-create" data-group="${esc(group.id)}" hidden>
      <label class="field"><span>Nome da etiqueta</span><input class="input" name="tag" maxlength="80" required placeholder="Ex.: farmacologia"></label>
      <button class="btn sm solid" type="submit">Criar etiqueta</button></form>
    <form id="kt-note" class="knowledge-tag-create" data-form="kt-note" hidden>
      <label class="field"><span>Etiqueta da nota</span><select name="tag" class="input">${group.tags.map(t => `<option value="${esc(t)}">#${esc(t)}</option>`).join('')}</select></label>
      <button class="btn sm solid" type="submit">Continuar</button></form>
    ${notes.length ? noteResults(notes, { query:'', type:'', order:'updated', view:'wall', archive:false }) : ''}
    <h2 class="kt-subtitle">Etiquetas da pasta</h2>
    <div class="kt-library">${cards || '<p>Crie uma etiqueta para começar a vincular notas.</p>'}</div>
  </section>`;
}
ACTIONS['kt-toggle'] = button => {
  const target = document.getElementById(button.dataset.v), show = target.hidden;
  document.querySelectorAll('.knowledge-tag-manager form[id]').forEach(f => { f.hidden = true; });
  if (show) { target.hidden = false; target.querySelector('input,select')?.focus(); }
};
FORMS['kt-note'] = f => openEditor('zettel', { kind:'zettel', data:{ tags:[f.elements.tag.value] } });
FORMS['kt-group'] = async f => {
  const fields = new FormData(f), name = fields.get('title').trim();
  const id = f.dataset.id || crypto.randomUUID();
  if (!name || groupList().some(g => g.id !== id && normalizeNote(g.name) === normalizeNote(name)) || normalizeNote(name) === 'sem grupo') {
    toast('Escolha um nome diferente para a pasta.', { error:true }); return;
  }
  const tags = fields.getAll('included');
  const group = { id, name, emoji: fields.get('emoji').trim() || '📚', color: fields.get('color'), description: fields.get('description').trim(), tags };
  const groups = groupList().map(g => g.id === id ? group : { ...g, tags:g.tags.filter(t => !tags.includes(t)) });
  if (!f.dataset.id) groups.push(group);
  try {
    await saveStandaloneKnowledgeTags([...standaloneKnowledgeTags(), ...tags], groups);
    S.ui.knowledgeTagSearch = '';
    if (f.dataset.id) rerender(); else location.hash = groupUrl(id);
  } catch (e) { fail(e); }
};
ACTIONS['kt-remove'] = b => confirmButton(b, 'Confirmar exclusão da pasta', async () => {
  const id = b.form.dataset.id;
  try {
    await saveStandaloneKnowledgeTags(standaloneKnowledgeTags(), groupList().filter(g => g.id !== id));
    location.hash = tagBase;
  } catch(e) { fail(e); }
});
ACTIONS['kt-map'] = b => {
  S.ui.kmapSelected = 'knowledge-tag:' + encodeURIComponent(b.dataset.tag);
  S.ui.kmapSearch = ''; S.ui.kmapCategory = ''; S.ui.kmapMode = 'local';
  S.ui.kmapFilters = {};
  location.hash = '#/learn?tab=map';
};
function tagConnections() {
  const links = D().knowledgeTagLinks;
  return Array.isArray(links) ? links.filter(pair => Array.isArray(pair) && pair.length === 2
    && pair.every(t => typeof t === 'string' && t) && pair[0] !== pair[1]) : [];
}

function tagConnectionPanel(tag = '') {
  const groups = tagGroups();
  const names = allKnowledgeTagNames();
  const links = tagConnections().filter(pair => !tag || pair.includes(tag));
  const options = names.filter(t => t !== tag).map(t => `<option value="${esc(t)}">#${esc(t)}</option>`).join('');
  const tagLink = t => {
    const group = groups.find(g => g.tags.includes(t));
    return group ? `<a href="${esc(groupUrl(group.id))}&amp;tag=${encodeURIComponent(t)}">#${esc(t)}</a>` : '#' + esc(t);
  };
  return `<details class="kt-links" ${tag ? 'open' : ''}>
    <summary>Conexões entre Etiquetas (${links.length})</summary>
    ${names.length < 2 ? '<p>Crie pelo menos duas etiquetas para conectá-las.</p>' : `
      <form data-form="kt-connect" data-tag="${esc(tag)}">
        ${tag ? `<strong>#${esc(tag)}</strong>` : `<select class="input" name="source" aria-label="Primeira etiqueta" required><option value="">Escolha uma etiqueta</option>${options}</select>`}
        <span aria-hidden="true">↔</span>
        <select class="input" name="targetTag" aria-label="Etiqueta para conectar" required><option value="">Conectar com…</option>${options}</select>
        <button class="btn nb-new" type="submit">${icon('link')} Conectar</button>
      </form>`}
    ${links.map(([a,b]) => `<div>${tagLink(a)} ↔ ${tagLink(b)}
      <button type="button" data-action="kt-disconnect" data-a="${esc(a)}" data-b="${esc(b)}" aria-label="Desconectar #${esc(a)} e #${esc(b)}">Desconectar</button></div>`).join('')}
  </details>`;
}

async function changeTagConnection(a, b, remove) {
  const links = tagConnections();
  const remaining = links.filter(pair => !(pair.includes(a) && pair.includes(b)));
  if (!remove) {
    const names = allKnowledgeTagNames();
    if (!names.includes(a) || !names.includes(b) || a === b) return toast('Escolha duas etiquetas diferentes.', { error: true });
    if (remaining.length !== links.length) return toast('Essas etiquetas já estão conectadas.');
    remaining.push([a, b]);
  }
  try {
    await saveStandaloneKnowledgeTags([...standaloneKnowledgeTags(), a, b], groupList(), remaining);
    S.ui.kmapRevealSignature = null;
    rerender();
    const panel = document.querySelector?.('.knowledge-tag-manager .kt-links');
    if (panel) panel.open = true;
    toast(remove ? 'Conexão removida.' : 'Etiquetas conectadas.');
  } catch (error) { fail(error); }
}
FORMS['kt-connect'] = f => changeTagConnection(f.dataset.tag || f.elements.source.value, f.elements.targetTag.value, false);
ACTIONS['kt-disconnect'] = b => changeTagConnection(b.dataset.a, b.dataset.b, true);

function tagDetails(tag, group) {
  const linked = knowledgeTagItems().filter(item => C.tagsOf(item).includes(tag));
  const color = knowledgeColor('tag:' + tag);
  return `<section class="note-board knowledge-tag-manager">
    <a class="kt-back" href="${esc(groupUrl(group.id))}">${icon('back')} ${esc(group.name)}</a>
    <article class="kt-details" style="--folder-color:${color}">
      <header class="knowledge-tag-card-head"><h1>#${esc(tag)}</h1><label class="knowledge-tag-color">Cor no mapa<input type="color" value="${color}" data-bind="knowledge-tag-manager-color" data-tag="${esc(tag)}" aria-label="Cor da etiqueta ${esc(tag)} no mapa"></label></header>
      <div class="knowledge-tag-card-actions">
        <form class="knowledge-tag-rename" data-form="knowledge-tag-rename" data-group="${esc(group.id)}" data-tag="${esc(tag)}">
          <input class="input" aria-label="Novo nome para ${esc(tag)}" name="tag" value="${esc(tag)}" maxlength="80" required>
          <button class="btn sm ghost" type="submit">Renomear</button>
        </form>
        <button type="button" class="btn sm ghost danger" data-action="knowledge-tag-delete" data-group="${esc(group.id)}" data-tag="${esc(tag)}">Remover</button>
      </div>
      <div class="kt-actions">${addBtn('zettel','Nova nota',{preset:{data:{tags:[tag]}}})}
        <button data-action="kt-map" data-tag="${esc(tag)}">${icon('link')} Ver no mapa</button></div>
      ${tagConnectionPanel(tag)}
      <section class="knowledge-tag-associated"><strong>${plural(linked.length, 'item associado', 'itens associados')}</strong>
        <ul>${linked.map(item => `<li><button type="button" data-action="knowledge-tag-open" data-id="${esc(item.id)}"><span>${esc(item.title || 'Sem título')}</span><small>${esc(knowledgeTagItemType(item))}</small></button></li>`).join('')}</ul>
      </section>
      <small>Remover a etiqueta também a retira dos itens associados.</small>
    </article></section>`;
}
function tabTagManager(r) {
  const group = tagGroups().find(g => g.id === r.params.get('group'));
  const tag = r.params.get('tag');
  if (group) return group.tags.includes(tag) ? tagDetails(tag, group) : tagGroupPage(group);
  const folders = tagFolders();
  return `<section class="note-board knowledge-tag-manager">
    ${learnHeading('tags', `<button class="btn nb-new" data-action="kt-toggle" data-v="kt-editor">${icon('plus')} Nova pasta</button>`)}
    ${groupEditor()}
    ${tagConnectionPanel()}
    <div class="nb-tools"><label class="knowledge-tag-search">${icon('search')}<input id="knowledge-tag-search" type="search" aria-label="Pesquisar pastas, etiquetas ou itens" value="${esc(S.ui.knowledgeTagSearch || '')}" placeholder="Pesquisar pastas, etiquetas ou itens" data-bind="knowledge-tag-search"></label>
    <span class="kt-total" aria-live="polite">${plural(folders.count,'pasta')}</span></div>
    <div class="kt-grid">${folders.html}</div>
  </section>`;
}
FORMS['knowledge-tag-create'] = async form => {
  const tag = normalizeKnowledgeTag(form.elements.tag.value).replace(/^#/, '').trim();
  if (!tag || tag.includes(',') || tag.length > 80) { toast('Informe uma etiqueta com até 80 caracteres.', { error: true }); return; }
  if (allKnowledgeTagNames().includes(tag)) { toast('Essa etiqueta já existe.', { error: true }); return; }
  try {
    const groups = groupList().map(g => g.id === form.dataset.group ? { ...g, tags: [...g.tags, tag] } : g);
    await saveStandaloneKnowledgeTags([...standaloneKnowledgeTags(), tag], groups);
    S.ui.knowledgeTagSearch = '';
    rerender();
    toast('Etiqueta criada.');
  } catch (error) { fail(error); }
};
FORMS['knowledge-tag-rename'] = async form => {
  const from = normalizeKnowledgeTag(form.dataset.tag);
  const to = normalizeKnowledgeTag(form.elements.tag.value).replace(/^#/, '').trim();
  if (!from || !to || to.includes(',') || to.length > 80) { toast('Informe um nome válido com até 80 caracteres.', { error: true }); return; }
  if (from === to) { toast('O nome da etiqueta não foi alterado.'); return; }
  if (allKnowledgeTagNames().includes(to)) { toast('Essa etiqueta já existe.', { error: true }); return; }
  if (!allKnowledgeTagNames().includes(from)) { toast('Essa etiqueta não está mais disponível.', { error: true }); return; }
  try {
    const affectedItems = knowledgeTagItems().filter(item => C.tagsOf(item).includes(from));
    for (const item of affectedItems) {
      const tags = [...new Set(C.tagsOf(item).map(tag => tag === from ? to : tag))];
      await patch(item, { data: { tags } });
    }
    const standalone = standaloneKnowledgeTags();
    if (standalone.includes(from)) {
      const groups = groupList().map(g => ({ ...g, tags:g.tags.map(t => t === from ? to : t) }));
      const rename = t => t === from ? to : t;
      await saveStandaloneKnowledgeTags(standalone.map(rename), groups, tagConnections().map(pair => pair.map(rename)));
    }
    moveKnowledgeTagMetadata(from, to);
    location.hash = groupUrl(form.dataset.group) + '&tag=' + encodeURIComponent(to);
    S.ui.knowledgeTagSearch = '';
    S.ui.kmapRevealSignature = null;
    rerender();
    toast(`Etiqueta renomeada para #${to}.`);
  } catch (error) { fail(error); }
};
ACTIONS['knowledge-tag-delete'] = button => confirmButton(button, 'Toque novamente para remover', async () => {
  const tag = normalizeKnowledgeTag(button.dataset.tag);
  try {
    const affectedItems = knowledgeTagItems().filter(item => C.tagsOf(item).includes(tag));
    for (const item of affectedItems) {
      await patch(item, { data: { tags: [...new Set(C.tagsOf(item).filter(current => current !== tag))] } });
    }
    const standalone = standaloneKnowledgeTags();
    if (standalone.includes(tag)) {
      const groups = groupList().map(g => ({ ...g, tags:g.tags.filter(t => t !== tag) }));
      await saveStandaloneKnowledgeTags(standalone.filter(current => current !== tag), groups, tagConnections().filter(pair => !pair.includes(tag)));
    }
    removeKnowledgeTagMetadata(tag);
    location.hash = groupUrl(button.dataset.group);
    S.ui.kmapRevealSignature = null;
    rerender();
    toast(`Etiqueta #${tag} removida${affectedItems.length ? ` de ${plural(affectedItems.length, 'item', 'itens')}` : ''}.`);
  } catch (error) { fail(error); }
});
ACTIONS['knowledge-tag-open'] = button => {
  const item = byId(button.dataset.id);
  if (!item) { toast('Este item não está mais disponível.', { error: true }); return; }
  if (item.kind === 'zettel') location.hash = noteBase + '&note=' + encodeURIComponent(item.id);
  else openEditor(item.kind, item);
};
BINDS['knowledge-tag-search'] = input => {
  S.ui.knowledgeTagSearch = input.value;
  const folders = tagFolders();
  $('.kt-grid').innerHTML = folders.html;
  $('.kt-total').textContent = plural(folders.count, 'pasta');
};
BINDS['knowledge-tag-manager-color'] = (input, type) => {
  if (type !== 'change') return;
  const tag = normalizeKnowledgeTag(input.dataset.tag);
  if (!tag || !/^#[\da-f]{6}$/i.test(input.value)) return;
  saveKnowledgeColor(`tag:${tag}`, input.value);
  rerender();
};
const KNOWLEDGE_CONNECTION_LABELS = {
  format: [['straight', 'Reta'], ['smooth', 'Curva suave'], ['bezier', 'Curva Bézier'], ['orthogonal', 'Ortogonal'], ['angular', 'Angular'], ['wavy', 'Ondulada']],
  style: [['solid', 'Contínua'], ['dashed', 'Tracejada'], ['dotted', 'Pontilhada'], ['dash-dot', 'Traço e ponto'], ['double', 'Dupla']],
  direction: [['none', 'Sem setas'], ['forward', 'Unidirecional'], ['both', 'Bidirecional']],
};
function connectionDescription(edge) {
  return edge.type === 'wikilink'
    ? 'Uma nota faz referência à outra por um link interno.'
    : edge.label.startsWith('Etiqueta #')
      ? `Os nós compartilham ${edge.label.replace('Etiqueta ', 'a etiqueta ')}.`
      : edge.label;
}
function connectionMarkup(edge, from, to, nodesById, config, selectedKey, fromRadius, toRadius, revealDelay = null, previewPrefix = '') {
  const key = knowledgeConnectionKey(edge);
  const settings = resolveKnowledgeConnection(config, edge);
  const style = weightedConnectionStyle(settings);
  const markerId = `${previewPrefix || 'knowledge'}-arrow-${stableHash(key)}`;
  const fromTitle = nodesById.get(edge.a)?.title || edge.a;
  const toTitle = nodesById.get(edge.b)?.title || edge.b;
  const relation = edge.type === 'wikilink' ? 'Referência entre notas' : 'Relação por etiqueta';
  const description = connectionDescription(edge);
  const title = `${relation} · ${fromTitle} ${edge.type === 'wikilink' ? '→' : '↔'} ${toTitle} · Intensidade ${settings.weight}/5 · ${description}`;
  const endpoints = connectionEndpoints(from, to, fromRadius, toRadius, settings.format);
  from = endpoints.from;
  to = endpoints.to;
  const marker = `<defs><marker id="${markerId}-start" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="${settings.arrowSize}" markerHeight="${settings.arrowSize}" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="${esc(settings.color)}"/></marker><marker id="${markerId}-end" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="${settings.arrowSize}" markerHeight="${settings.arrowSize}" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="${esc(settings.color)}"/></marker></defs>`;
  const doubleOffset = settings.style === 'double' ? Math.max(1.5, style.width * 1.15) : 0;
  const paths = [doubleOffset, -doubleOffset].map((offset, index) => {
    const visible = index === 0 || settings.style === 'double';
    const d = connectionPath(from, to, settings, offset);
    const width = settings.style === 'double' ? style.width * 0.62 : style.width;
    const dashArray = settings.style === 'dashed' ? `${settings.dashSpacing} ${settings.dashSpacing}`
      : settings.style === 'dotted' ? `0 ${settings.dashSpacing}`
        : settings.style === 'dash-dot' ? `${settings.dashSpacing} ${settings.dashSpacing / 2} 1 ${settings.dashSpacing / 2}`
          : 'none';
    const inline = `stroke:${settings.color};stroke-width:${width};opacity:${style.opacity};--knowledge-edge-base-width:${width};--knowledge-edge-highlight:${settings.highlight};stroke-dasharray:${dashArray};stroke-linecap:${settings.style === 'dotted' ? 'round' : 'butt'}${visible ? '' : ';display:none'}`;
    return `<path class="knowledge-edge ${esc(edge.type)}" data-offset="${index ? -1 : 1}" d="${d}" style="${inline}"${!index && settings.direction === 'both' ? ` marker-start="url(#${markerId}-start)"` : ''}${!index && settings.direction !== 'none' ? ` marker-end="url(#${markerId}-end)"` : ''}/>`;
  }).join('');
  if (previewPrefix) return `<g class="knowledge-edge-group" data-preview-edge data-edge-key="${esc(key)}" data-from="${esc(edge.a)}" data-to="${esc(edge.b)}" data-type="${esc(edge.type)}" data-from-radius="${fromRadius}" data-to-radius="${toRadius}">${marker}${paths}<title>${esc(title)}</title></g>`;
  const hitPath = `<path class="knowledge-edge-hit" d="${connectionPath(from, to, settings)}" fill="none" stroke="transparent" stroke-width="14" pointer-events="stroke"/>`;
  const reveal = revealDelay == null ? '' : ' is-revealing';
  const revealStyle = revealDelay == null ? '' : ` style="--knowledge-reveal-delay:${revealDelay}ms"`;
  return `<g class="knowledge-edge-group${selectedKey === key ? ' is-selected' : ''}${reveal}" data-action="knowledge-map-edge" data-edge-key="${esc(key)}" data-from="${esc(edge.a)}" data-to="${esc(edge.b)}" data-from-radius="${fromRadius}" data-to-radius="${toRadius}" data-from-title="${esc(fromTitle)}" data-to-title="${esc(toTitle)}" data-description="${esc(description)}" data-type="${esc(edge.type)}" data-marker-start="${markerId}-start" data-marker-end="${markerId}-end" role="button" tabindex="0" aria-label="${esc(title)}"${revealStyle}>${marker}${paths}${hitPath}<title>${esc(title)}</title><desc>${esc(description)}</desc></g>`;
}
function connectionSettingsPanel(allEdges) {
  const config = knowledgeConnectionSettings();
  const edgeByKey = new Map(allEdges.map(edge => [knowledgeConnectionKey(edge), edge]));
  const edgeKeys = [...edgeByKey.keys()];
  const storedScope = S.ui.kmapConnectionScope;
  const scope = ['global', 'type', 'edge'].includes(storedScope) ? storedScope : 'global';
  const type = ['tag', 'wikilink'].includes(S.ui.kmapConnectionType) ? S.ui.kmapConnectionType : 'tag';
  let edgeKey = S.ui.kmapConnectionEdge || S.ui.kmapSelectedEdge || edgeKeys[0] || '';
  if (!edgeByKey.has(edgeKey)) edgeKey = edgeKeys[0] || '';
  const edge = edgeByKey.get(edgeKey);
  const settings = scope === 'edge' && edge ? resolveKnowledgeConnection(config, edge)
    : scope === 'type' ? { ...config.global, ...(config.byType[type] || {}) }
      : config.global;
  const range = (field, label, min, max, step, digits = 0, suffix = '', hidden = false) => {
    const progress = Math.max(0, Math.min(100, (Number(settings[field]) - min) / (max - min) * 100));
    return `<label class="knowledge-map-connection-control"${hidden ? ' hidden' : ''}><span>${label}</span><output data-connection-value="${field}">${Number(settings[field]).toFixed(digits)}${suffix}</output><input type="range" min="${min}" max="${max}" step="${step}" value="${settings[field]}" style="--range-progress:${progress}%" data-bind="knowledge-map-connection-setting" data-connection-field="${field}" aria-label="${label}"></label>`;
  };
  const select = (field, label, choices) =>
    `<label class="knowledge-map-connection-control"><span>${label}</span><select data-bind="knowledge-map-connection-setting" data-connection-field="${field}" aria-label="${label}">${choices.map(([value, name]) => `<option value="${value}"${settings[field] === value ? ' selected' : ''}>${name}</option>`).join('')}</select></label>`;
  return `<details class="knowledge-map-panel knowledge-map-connections-settings"${S.ui.kmapConnectionSettingsOpen ? ' open' : ''}><summary><h3>Conexões</h3></summary>
    <label class="knowledge-map-connection-control"><span>Aplicar configurações</span><select data-bind="knowledge-map-connection-target" data-target="scope" aria-label="Escopo das configurações de conexão"><option value="global"${scope === 'global' ? ' selected' : ''}>Global</option><option value="type"${scope === 'type' ? ' selected' : ''}>Por tipo de relação</option><option value="edge"${scope === 'edge' ? ' selected' : ''}>Conexão individual</option></select></label>
    ${scope === 'type' ? `<label class="knowledge-map-connection-control"><span>Tipo de relação</span><select data-bind="knowledge-map-connection-target" data-target="type" aria-label="Tipo de relação"><option value="tag"${type === 'tag' ? ' selected' : ''}>Etiqueta</option><option value="wikilink"${type === 'wikilink' ? ' selected' : ''}>Referência entre notas</option></select></label>` : ''}
    ${select('style', 'Estilo da linha', KNOWLEDGE_CONNECTION_LABELS.style)}
    ${select('direction', 'Direcionamento', KNOWLEDGE_CONNECTION_LABELS.direction)}
    ${range('width', 'Espessura', 0.5, 5, 0.1, 1, ' px')}
    ${range('opacity', 'Opacidade', 10, 100, 1, 0, '%')}
    <label class="knowledge-map-connection-control"><span>Cor HEX</span><input type="color" value="${esc(settings.color)}" data-bind="knowledge-map-connection-setting" data-connection-field="color" aria-label="Cor HEX das conexões"></label>
    ${range('arrowSize', 'Tamanho das setas', 4, 20, 1, 0, ' px', settings.direction === 'none')}
    ${range('dashSpacing', 'Espaçamento dos tracejados', 2, 20, 1, 0, ' px', settings.style !== 'dashed')}
    ${range('highlight', 'Intensidade do destaque', 1, 4, 0.1, 1)}
    ${range('weight', 'Peso da conexão', 1, 5, 1, 0, '/5')}
    <label class="knowledge-map-connection-check"><input type="checkbox" data-bind="knowledge-map-connection-setting" data-connection-field="autoWeight"${settings.autoWeight ? ' checked' : ''}> Espessura e opacidade pelo peso</label>
    <label class="knowledge-map-connection-check"><input type="checkbox" data-bind="knowledge-map-connection-setting" data-connection-field="weightLinked"${settings.weightLinked ? ' checked' : ''}> Vincular peso à força física</label>
    ${scope === 'edge' && edge ? `<button type="button" class="knowledge-map-connection-delete" data-action="knowledge-map-connection-delete" data-edge-key="${esc(edgeKey)}" data-deleted="${config.byEdge[edgeKey]?.deleted === true}">${config.byEdge[edgeKey]?.deleted === true ? 'Restaurar conexão no mapa' : 'Excluir conexão do mapa'}</button>` : ''}
    <button type="button" class="knowledge-map-physics-reset" data-action="knowledge-map-connections-reset">Restaurar padrão</button>
  </details>`;
}
function tabKnowledgeMap() {
  const graph = knowledgeGraph(), allNodes = graph.nodes, allEdges = graph.edges;
  const selectedId = S.ui.kmapSelected, selected = allNodes.find(node => node.id === selectedId);
  const mode = S.ui.kmapMode === 'local' ? 'local' : 'global';
  const query = String(S.ui.kmapSearch || '').trim().toLowerCase();
  const category = S.ui.kmapCategory || '';
  const filters = S.ui.kmapFilters || {};
  const connectionConfig = knowledgeConnectionSettings();
  const degrees = new Map(allNodes.map(node => [node.id, 0]));
  const activeEdges = allEdges.filter(edge => !connectionConfig.byEdge[knowledgeConnectionKey(edge)]?.deleted);
  for (const edge of activeEdges) { degrees.set(edge.a, (degrees.get(edge.a) || 0) + 1); degrees.set(edge.b, (degrees.get(edge.b) || 0) + 1); }
  const relatedIds = new Set(selected ? [selected.id, ...activeEdges.filter(edge => edge.a === selected.id || edge.b === selected.id).map(edge => edge.a === selected.id ? edge.b : edge.a)] : []);
  const groupMatches = node => !category || (category.startsWith('tag:')
    ? node.tags.includes(category.slice(4))
    : node.category === category);
  const isFavorite = node => !node.isTag && dget(node.item, 'knowledgeMapFavorite', dget(node.item, 'favorite', false)) === true;
  const visibleNodes = allNodes.filter(node => groupMatches(node)
    && (!filters.favorites || isFavorite(node))
    && (!filters.isolated || degrees.get(node.id) === 0)
    && (mode !== 'local' || (selected && relatedIds.has(node.id))));
  const visibleIds = new Set(visibleNodes.map(node => node.id));
  const visibleEdges = activeEdges.filter(edge => visibleIds.has(edge.a) && visibleIds.has(edge.b));
  const revealSignature = JSON.stringify([
    visibleNodes.map(node => node.id).sort(),
    visibleEdges.map(knowledgeConnectionKey).sort(),
  ]);
  const reveal = visibleNodes.length > 0 && S.ui.kmapRevealSignature !== revealSignature;
  S.ui.kmapRevealSignature = revealSignature;
  const revealSchedule = knowledgeRevealSchedule(visibleNodes.length, visibleEdges.length);
  const positions = knowledgeMapSeedPositions(visibleNodes);
  const physics = knowledgePhysicsSettings();
  const tagColors = knowledgeTagColors();
  const nodeColor = node => knowledgeColor(node.tags.length ? `tag:${node.tags[0]}` : node.category, tagColors);
  const match = node => !query || `${node.title} ${node.item?.body || ''} ${node.tags.join(' ')}`.toLowerCase().includes(query);
  const groups = [...graph.tagCounts].sort(([a], [b]) => a.localeCompare(b)).map(([tag, count]) => ({ key: `tag:${tag}`, label: tag, count }));
  for (const key of new Set(allNodes.filter(node => !node.isTag && !node.tags.length).map(node => node.category))) {
    const [kind, cat] = key.split(':');
    const label = kind === 'zettel' ? 'Notas sem etiqueta' : kind === 'cnote' ? 'Notas Cornell sem etiqueta' : kind === 'clip' ? (CLIP_KINDS[cat] || 'Recortes sem etiqueta') : 'Arquivos sem etiqueta';
    groups.push({ key, label, count: allNodes.filter(node => !node.isTag && node.category === key && !node.tags.length).length });
  }
  const connectionMap = new Map();
  if (selected) for (const edge of activeEdges.filter(edge => edge.a === selected.id || edge.b === selected.id)) {
    const node = allNodes.find(item => item.id === (edge.a === selected.id ? edge.b : edge.a));
    if (!node) continue;
    if (!connectionMap.has(node.id)) connectionMap.set(node.id, { node, labels: [] });
    connectionMap.get(node.id).labels.push(edge.label);
  }
  const connections = [...connectionMap.values()].map(({ node, labels }) => ({ node, label: [...new Set(labels)].join(' · ') }));
  let maxDegree = 1;
  for (const degree of degrees.values()) maxDegree = Math.max(maxDegree, degree);
  const renderPhysicsControls = controls => controls.map(([key, title, ariaLabel, min, max, step, description]) => {
    const progress = Math.max(0, Math.min(100, (physics[key] - min) / (max - min) * 100));
    return `<label class="knowledge-map-physics-control" for="kmap-${key}"><span>${title}</span><output data-kmap-value="${key}">${knowledgePhysicsValue(key, physics[key])}</output><input id="kmap-${key}" type="range" min="${min}" max="${max}" step="${step}" value="${physics[key]}" style="--range-progress:${progress}%" data-bind="knowledge-map-physics" data-kmap-parameter="${key}" aria-label="${ariaLabel}"><small class="knowledge-map-physics-description">${description}</small></label>`;
  }).join('');
  const physicsPreset = getKnowledgePhysicsPreset(physics);
  const physicsPresets = `<div class="knowledge-map-physics-presets" role="group" aria-label="Presets de distribuição">
    <span>Presets de distribuição</span>
    <div>
      <button type="button" class="knowledge-map-physics-preset${physicsPreset === 'compact' ? ' is-active' : ''}" data-action="knowledge-map-physics-preset" data-v="compact" aria-pressed="${physicsPreset === 'compact'}">Circular compacto</button>
      <button type="button" class="knowledge-map-physics-preset${physicsPreset === 'balanced' ? ' is-active' : ''}" data-action="knowledge-map-physics-preset" data-v="balanced" aria-pressed="${physicsPreset === 'balanced'}">Circular equilibrado</button>
      <button type="button" class="knowledge-map-physics-preset${physicsPreset === 'expanded' ? ' is-active' : ''}" data-action="knowledge-map-physics-preset" data-v="expanded" aria-pressed="${physicsPreset === 'expanded'}">Circular expandido</button>
      <button type="button" class="knowledge-map-physics-preset${physicsPreset === 'custom' ? ' is-active' : ''}" data-action="knowledge-map-physics-preset" data-v="custom" aria-pressed="${physicsPreset === 'custom'}" disabled>Personalizado</button>
    </div>
  </div>`;
  const advancedPinControl = selected && !selected.isTag
    ? `<button type="button" class="knowledge-map-pin btn sm ${dget(selected.item, 'knowledgeMapFixed', false) ? 'is-fixed' : ''}" data-action="knowledge-map-pin" data-id="${esc(selected.id)}" aria-pressed="${dget(selected.item, 'knowledgeMapFixed', false)}">${dget(selected.item, 'knowledgeMapFixed', false) ? 'Desafixar nó' : 'Fixar nó no mapa'}</button>`
    : '<small>Selecione um nó do mapa para fixá-lo em uma posição.</small>';
  const physicsPanel = `<details class="knowledge-map-panel knowledge-map-physics" data-physics="${physicsPreset}">
    <summary><h3>Física do gráfico</h3></summary>
    <div class="knowledge-map-physics-body">
      ${physicsPresets}
      ${renderPhysicsControls([
        ['centerForce', 'Força central', 'Center Force', 0, 1, 0.01, 'Atrai os nós em direção ao centro.'],
        ['repelForce', 'Força de repulsão', 'Repel Force', 0, 20, 0.1, 'Controla o afastamento entre os nós.'],
        ['linkForce', 'Força dos links', 'Link Force', 0, 1, 0.01, 'Controla a atração entre nós conectados.'],
        ['linkDistance', 'Distância dos links', 'Link Distance', 0, 500, 0.1, 'Define o comprimento desejado das conexões.'],
      ])}
      <details class="knowledge-map-physics-advanced"><summary>Configurações avançadas</summary>
        <div class="knowledge-map-physics-advanced-body">
          ${renderPhysicsControls([
            ['collisionPadding', 'Prevenção de colisão', 'Collision Prevention', 0, 40, 0.5, 'Evita a sobreposição dos nós.'],
            ['velocityDecay', 'Amortecimento', 'Velocity Decay', 0, 1, 0.01, 'Reduz a velocidade e a oscilação dos nós.'],
            ['alphaDecay', 'Velocidade de estabilização', 'Alpha Decay', 0.001, 0.1, 0.0005, 'Controla a rapidez da estabilização.'],
            ['simulationIntensity', 'Intensidade da simulação', 'Simulation Intensity', 0, 1, 0.01, 'Define a intensidade inicial do movimento.'],
            ['repelDistanceMax', 'Limite de repulsão', 'Repulsion Distance Limit', 100, 2000, 0.5, 'Define a distância máxima de repulsão.'],
          ])}
          <div class="knowledge-map-physics-pin-control"><span>Fixação de nós</span><p class="small muted">Mantenha o nó selecionado na posição atual.</p>${advancedPinControl}</div>
        </div>
      </details>
      <button type="button" class="knowledge-map-physics-reset" data-action="knowledge-map-physics-reset">Restaurar padrão</button>
    </div>
  </details>`;
  const connectionsPanel = connectionSettingsPanel(allEdges);
  const zoom = Math.max(.55, Math.min(1.8, Number(S.ui.kmapZoom) || 1));
  const selectedEdgeKey = S.ui.kmapSelectedEdge || '';
  const nodesById = new Map(allNodes.map(node => [node.id, node]));
  const radiusOfNode = id => knowledgeNodeRadius(degrees.get(id), maxDegree);
  const displayRadiusOfNode = id => zoomAdjustedMinimum(radiusOfNode(id), 5, zoom);
  const contentTransform = visibleNodes.length ? knowledgeMapContentTransform(visibleNodes, positions, radiusOfNode, zoom) : '';
  const svg = visibleNodes.length ? `<svg class="knowledge-map-svg" viewBox="${S.ui.kmapPan?.x ?? 0} ${S.ui.kmapPan?.y ?? 0} ${KNOWLEDGE_MAP_WIDTH} ${KNOWLEDGE_MAP_HEIGHT}" role="group" aria-label="Grafo com ${visibleNodes.length} ${visibleNodes.length === 1 ? 'nó' : 'nós'} e ${visibleEdges.length} ${visibleEdges.length === 1 ? 'conexão' : 'conexões'}"${reveal ? ' data-revealing="true"' : ''}><g class="knowledge-map-content" transform="${contentTransform}">
    ${visibleEdges.map((edge, index) => {
      const a = positions[edge.a], b = positions[edge.b];
      const delay = reveal ? revealSchedule.edgeDelay(index) : null;
      return connectionMarkup(edge, a, b, nodesById, connectionConfig, selectedEdgeKey, displayRadiusOfNode(edge.a), displayRadiusOfNode(edge.b), delay);
    }).join('')}
    ${visibleNodes.map((node, index) => {
      const point = positions[node.id], active = selectedId === node.id, highlighted = !selected || relatedIds.has(node.id);
      const baseRadius = radiusOfNode(node.id), radius = displayRadiusOfNode(node.id);
      const labelSize = knowledgeMapLabelSize(zoom);
      const revealClass = reveal ? ' is-revealing' : '';
      const revealDelay = reveal ? `;--knowledge-reveal-delay:${revealSchedule.nodeDelay(index)}ms` : '';
      const revealOpacity = highlighted && match(node) ? 1 : 0.2;
      const revealTarget = reveal ? `;--knowledge-reveal-opacity:${revealOpacity}` : '';
      return `<g class="knowledge-node${active ? ' is-selected' : ''}${highlighted ? '' : ' is-dimmed'}${match(node) ? '' : ' is-search-dimmed'}${revealClass}" data-action="knowledge-map-select" data-id="${esc(node.id)}" data-x="${point.x}" data-y="${point.y}" ${node.isTag ? 'data-is-tag="true"' : ''} data-base-radius="${baseRadius}" role="button" tabindex="0" aria-label="${node.isTag ? 'Etiqueta ' : ''}${esc(node.title)}, ${degrees.get(node.id) || 0} conexões" aria-pressed="${active}" transform="translate(${point.x.toFixed(1)} ${point.y.toFixed(1)})" style="--knowledge-node:${knowledgeColor(node.tags.length ? `tag:${node.tags[0]}` : node.category)};--knowledge-map-label-size:${labelSize.toFixed(3)}px${revealDelay}${revealTarget}">${knowledgeNodeGlyph(node, radius, labelSize)}<title>${esc(node.title)} · ${node.isTag ? 'Etiqueta salva em flashcards ou conectada aos conteúdos correspondentes.' : 'Arraste para reposicionar, clique duas vezes para abrir.'} ${node.tags.map(tag => `#${tag}`).join(' ')}</title></g>`;
    }).join('')}</g></svg>` : mode === 'local' && allNodes.length ? `<div class="knowledge-map-empty">${emptyNote('Selecione um nó no modo global para explorar suas conexões diretas.')}</div>` : `<div class="knowledge-map-empty">${emptyNote('Adicione notas, recortes ou etiquetas de flashcards à sua biblioteca para começar a formar o mapa.')}${addBtn('zettel', 'Criar primeira nota', { cls: 'sm', icon: 'plus', preset: { data: { tags: [] } } })}</div>`;
  if (visibleNodes.length && typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(() => startKnowledgeSimulation(visibleNodes, visibleEdges, degrees, maxDegree));
  }
  return `<section class="knowledge-map">
    ${learnHeading('map')}
    <div class="knowledge-map-layout">
      <label class="sr-only" for="knowledge-map-search">Pesquisar conhecimento</label><input id="knowledge-map-search" class="input knowledge-map-search" placeholder="Pesquisar conhecimento" value="${esc(S.ui.kmapSearch || '')}" data-bind="knowledge-map-search">
      <section class="knowledge-map-canvas" aria-label="Mapa interativo">
        <div class="knowledge-map-viewport"><div class="knowledge-map-graph">${svg}</div></div>
        <div class="knowledge-map-zoom"><button type="button" data-action="knowledge-map-zoom" data-v="-1" aria-label="Diminuir zoom">−</button><span>${Math.round((S.ui.kmapZoom || 1) * 100)}%</span><button type="button" data-action="knowledge-map-zoom" data-v="1" aria-label="Aumentar zoom">+</button><button type="button" data-action="knowledge-map-fit" aria-label="Ajustar mapa à tela" title="Ajustar mapa">◎</button><button type="button" data-action="knowledge-map-reorganize" aria-label="Reorganizar grafo" title="Reorganizar grafo">${icon('magic')}</button></div>
        ${query ? `<p class="knowledge-map-search-result">${allNodes.filter(match).length} resultados para “${esc(S.ui.kmapSearch)}”</p>` : ''}
      </section>
      <aside class="knowledge-map-details" aria-label="Controles e detalhes do conhecimento">
        <section class="knowledge-map-panel knowledge-map-selection">
          <h3 class="knowledge-map-selected-label">${selected?.isTag ? 'Etiqueta selecionada' : 'Nó selecionado'}</h3>
          ${selected ? `<header class="knowledge-map-detail-head"><div class="knowledge-map-selected-card" style="--knowledge-node:${nodeColor(selected)}"><span>${esc(selected.title)}</span></div>${!selected.isTag ? `<button type="button" class="knowledge-map-favorite ${isFavorite(selected) ? 'is-active' : ''}" data-action="knowledge-map-favorite" data-id="${esc(selected.id)}" aria-label="${isFavorite(selected) ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}" aria-pressed="${isFavorite(selected)}">★</button>` : ''}</header>
          <h4>Conexões</h4>${connections.length ? `<ul class="knowledge-map-connections">${connections.map(({ node }) => `<li><button type="button" data-action="knowledge-map-select" data-id="${esc(node.id)}"><i style="--knowledge-node:${knowledgeColor(node.tags.length ? `tag:${node.tags[0]}` : node.category)}"></i><span>${esc(node.title)}</span></button></li>`).join('')}</ul>` : '<p class="small muted">Nenhuma conexão encontrada.</p>'}
          ${!selected.isTag ? `<footer class="knowledge-map-detail-actions"><button type="button" class="btn sm solid" data-action="edit" data-id="${esc(selected.id)}">${selected.kind === 'flash' ? 'Editar flashcard' : 'Abrir nota'}</button></footer>` : ''}
          ` : `<p class="knowledge-map-no-selection">Selecione um nó para ver suas conexões.</p>`}
        </section>
        <details class="knowledge-map-panel knowledge-map-categories-panel"><summary><h3>Etiquetas</h3></summary>${groups.length ? `<ul class="knowledge-map-categories">${groups.map(group => {
          return `<li><div class="knowledge-map-category-row"><button type="button" class="${category === group.key ? 'is-active' : ''}" data-action="knowledge-map-category" data-v="${esc(category === group.key ? '' : group.key)}" aria-pressed="${category === group.key}"><i style="--knowledge-node:${knowledgeColor(group.key, tagColors)}"></i><span>${esc(group.label)}</span><small>${group.count}</small></button><input class="knowledge-map-tag-color" type="color" value="${knowledgeColor(group.key, tagColors)}" data-bind="knowledge-map-tag-color" data-color-key="${esc(group.key)}" aria-label="Escolher cor hexadecimal para ${esc(group.label)}"></div></li>`;
        }).join('')}</ul>` : '<p class="small muted">As categorias aparecem conforme você adiciona conteúdos.</p>'}</details>
        ${physicsPanel}
        ${connectionsPanel}
        <section class="knowledge-map-panel knowledge-map-filter-panel"><h3>Filtros</h3>
          <button type="button" class="knowledge-map-filter ${mode === 'global' ? 'is-active' : ''}" data-action="knowledge-map-mode" data-v="global" aria-pressed="${mode === 'global'}"><i></i>Grafo global</button>
          <button type="button" class="knowledge-map-filter ${mode === 'local' ? 'is-active' : ''}" data-action="knowledge-map-mode" data-v="local" aria-pressed="${mode === 'local'}"><i></i>Grafo local</button>
          <button type="button" class="knowledge-map-filter ${filters.favorites ? 'is-active' : ''}" data-action="knowledge-map-toggle-filter" data-v="favorites" aria-pressed="${Boolean(filters.favorites)}"><i></i>Favoritos</button>
          <button type="button" class="knowledge-map-filter ${filters.isolated ? 'is-active' : ''}" data-action="knowledge-map-toggle-filter" data-v="isolated" aria-pressed="${Boolean(filters.isolated)}"><i></i>Isolados</button>
        </section>
      </aside>
    </div>
  </section>`;
}
ACTIONS['knowledge-map-select'] = button => {
  S.ui.kmapSelected = S.ui.kmapSelected === button.dataset.id ? null : button.dataset.id;
  rerender();
};
ACTIONS['knowledge-map-edge'] = button => {
  S.ui.kmapSelectedEdge = button.dataset.edgeKey;
  S.ui.kmapConnectionEdge = button.dataset.edgeKey;
  S.ui.kmapConnectionScope = 'edge';
  rerender();
};
ACTIONS['knowledge-map-clear'] = () => { S.ui.kmapSelected = null; rerender(); };
ACTIONS['knowledge-map-mode'] = button => { S.ui.kmapMode = button.dataset.v === 'local' ? 'local' : 'global'; rerender(); };
ACTIONS['knowledge-map-category'] = button => {
  S.ui.kmapCategory = button.dataset.v || '';
  if (S.ui.kmapSelected && S.ui.kmapCategory) {
    const selected = knowledgeGraph().nodes.find(node => node.id === S.ui.kmapSelected);
    if (!selected || (S.ui.kmapCategory.startsWith('tag:') ? !selected.tags.includes(S.ui.kmapCategory.slice(4)) : selected.category !== S.ui.kmapCategory)) S.ui.kmapSelected = null;
  }
  rerender();
};
ACTIONS['knowledge-map-toggle-filter'] = button => {
  const key = button.dataset.v;
  if (!['favorites', 'isolated'].includes(key)) return;
  S.ui.kmapFilters = { ...(S.ui.kmapFilters || {}), [key]: !S.ui.kmapFilters?.[key] };
  rerender();
};
ACTIONS['knowledge-map-favorite'] = async button => {
  const item = byId(button.dataset.id);
  if (!item) return;
  try { await patch(item, { data: { knowledgeMapFavorite: !dget(item, 'knowledgeMapFavorite', dget(item, 'favorite', false)) } }); rerender(); }
  catch (error) { fail(error); }
};
ACTIONS['knowledge-map-pin'] = async button => {
  const item = byId(button.dataset.id);
  if (!item) return;
  const nextFixed = dget(item, 'knowledgeMapFixed', false) !== true;
  const runtimeNode = knowledgeSimulation?.nodes.find(node => node.id === item.id);
  const position = runtimeNode || S.ui.kmapPhysicsPositions?.[item.id] || dget(item, 'knowledgeMapPosition')
    || knowledgeMapSeedPositions([{ id: item.id, item }])[item.id];
  if (!position) return;
  try {
    await patch(item, { data: { knowledgeMapPosition: { x: position.x, y: position.y }, knowledgeMapFixed: nextFixed } });
    pinKnowledgeNode(knowledgeSimulation, item.id, nextFixed);
    rerender();
  } catch (error) { fail(error); }
};
ACTIONS['knowledge-map-physics-reset'] = () => {
  const params = saveKnowledgePhysicsSettings(KNOWLEDGE_PHYSICS_DEFAULTS);
  syncKnowledgePhysicsControls(params);
  applyKnowledgePhysicsToSimulation(params);
};
ACTIONS['knowledge-map-physics-preset'] = button => {
  const preset = KNOWLEDGE_PHYSICS_PRESETS[button.dataset.v];
  if (!preset) return;
  const params = saveKnowledgePhysicsSettings(preset);
  syncKnowledgePhysicsControls(params);
  applyKnowledgePhysicsToSimulation(params);
};
ACTIONS['knowledge-map-connections-reset'] = () => {
  saveKnowledgeConnectionSettings(normalizeKnowledgeConnectionConfig());
  S.ui.kmapSelectedEdge = null;
  refreshKnowledgeConnectionSettings();
  rerender();
};
ACTIONS['knowledge-map-connection-delete'] = button => {
  const key = button.dataset.edgeKey;
  if (!key) return;
  const deleted = button.dataset.deleted !== 'true';
  const config = updateKnowledgeConnectionConfig(knowledgeConnectionSettings(), 'edge', key, 'deleted', deleted);
  saveKnowledgeConnectionSettings(config);
  S.ui.kmapSelectedEdge = null;
  toast(deleted ? 'Conexão removida do mapa. Os dados originais foram preservados.' : 'Conexão restaurada no mapa.');
  rerender();
};
ACTIONS['knowledge-map-zoom'] = button => { S.ui.kmapZoom = Math.max(.55, Math.min(1.8, (Number(S.ui.kmapZoom) || 1) + Number(button.dataset.v) * .15)); rerender(); };
ACTIONS['knowledge-map-fit'] = () => {
  S.ui.kmapZoom = 1;
  delete S.ui.kmapPan;
  rerender();
};
ACTIONS['knowledge-map-reorganize'] = () => {
  const svg = globalThis.document?.querySelector?.('.knowledge-map-svg') || knowledgeSimulationSvg;
  if (!svg) return;
  startKnowledgeMapTimelapse(svg);
};
ACTIONS['knowledge-map-fullscreen'] = async () => {
  try { await document.querySelector('.knowledge-map-canvas')?.requestFullscreen?.(); }
  catch (error) { fail(error); }
};
ACTIONS['knowledge-map-export'] = () => {
  try {
    const { nodes, edges } = knowledgeGraph();
    const data = JSON.stringify({ exportedAt: new Date().toISOString(), nodes: nodes.map(node => node.item || { id: node.id, title: node.title, kind: node.kind, tags: node.tags }), edges }, null, 2);
    const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url; link.download = 'hub-mapa-do-conhecimento.json';
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (error) { fail(error); }
};
BINDS['knowledge-map-search'] = input => {
  S.ui.kmapSearch = input.value;
  clearTimeout(BINDS['knowledge-map-search'].timer);
  BINDS['knowledge-map-search'].timer = setTimeout(() => {
    rerender();
    const search = $('#knowledge-map-search');
    if (search) { search.focus(); search.setSelectionRange(search.value.length, search.value.length); }
  }, 200);
};
BINDS['knowledge-map-physics'] = (input, type) => {
  const key = input.dataset.kmapParameter;
  if (!Object.hasOwn(KNOWLEDGE_PHYSICS_DEFAULTS, key)) return;
  const params = normalizeKnowledgePhysics({ ...knowledgePhysicsSettings(), [key]: input.value });
  saveKnowledgePhysicsSettings(params);
  syncKnowledgePhysicsControls(params);
  applyKnowledgePhysicsToSimulation(params);
};
BINDS['knowledge-map-tag-color'] = (input, type) => {
  if (type !== 'change') return;
  const key = input.dataset.colorKey;
  const color = input.value;
  if (!key || !/^#[\da-f]{6}$/i.test(color)) return;
  saveKnowledgeColor(key, color);
  rerender();
};
BINDS['knowledge-map-connection-target'] = (input, type) => {
  if (type !== 'change') return;
  const target = input.dataset.target;
  if (target === 'scope' && ['global', 'type', 'edge'].includes(input.value)) S.ui.kmapConnectionScope = input.value;
  else if (target === 'type' && ['tag', 'wikilink'].includes(input.value)) S.ui.kmapConnectionType = input.value;
  rerender();
};
BINDS['knowledge-map-connection-setting'] = (input, type) => {
  const field = input.dataset.connectionField;
  if (!field || (input.type !== 'range' && input.type !== 'color' && type !== 'change')) return;
  const scope = S.ui.kmapConnectionScope || 'global';
  const config = knowledgeConnectionSettings();
  const edgeKey = S.ui.kmapConnectionEdge || S.ui.kmapSelectedEdge || '';
  const target = scope === 'type' ? (S.ui.kmapConnectionType || 'tag') : scope === 'edge' ? edgeKey : '';
  if (scope === 'edge' && !target) return;
  const value = input.type === 'checkbox' ? input.checked
    : input.type === 'color' ? input.value
      : ['format', 'style', 'direction'].includes(field) ? input.value
        : Number(input.value);
  if (input.type === 'range' && input.style?.setProperty) {
    const min = Number(input.min);
    const max = Number(input.max);
    if (Number.isFinite(min) && Number.isFinite(max) && max > min) {
      const progress = Math.max(0, Math.min(100, (Number(value) - min) / (max - min) * 100));
      input.style.setProperty('--range-progress', `${progress}%`);
    }
  }
  saveKnowledgeConnectionSettings(updateKnowledgeConnectionConfig(config, scope, target, field, value));
  if (field === 'direction') {
    const arrowSizeControl = document.querySelector?.('[data-connection-field="arrowSize"]')
      ?.closest?.('.knowledge-map-connection-control');
    if (arrowSizeControl) arrowSizeControl.hidden = value === 'none';
  }
  if (field === 'style') {
    const dashSpacingControl = document.querySelector?.('[data-connection-field="dashSpacing"]')
      ?.closest?.('.knowledge-map-connection-control');
    if (dashSpacingControl) dashSpacingControl.hidden = value !== 'dashed';
  }
  const output = document.querySelector(`[data-connection-value="${field}"]`);
  if (output) {
    const suffix = field === 'width' || field === 'arrowSize' || field === 'dashSpacing' ? ' px'
      : field === 'opacity' ? '%' : field === 'weight' ? '/5' : '';
    const digits = field === 'curvature' ? 2 : ['width', 'highlight'].includes(field) ? 1 : 0;
    output.value = output.textContent = `${Number(value).toFixed(digits)}${suffix}`;
  }
  refreshKnowledgeConnectionSettings();
};
GROUPS.swipe = () => items('swipe').flatMap(x => photosOf(x.id));
function viewKnowledge(r) {
  const tab = KNOWLEDGE_TAB_IDS.has(r.tab) ? r.tab : 'map';
  const renderTab = { network: tabNetwork, tags: tabTagManager, estimate: tabFocusEstimator, map: tabKnowledgeMap }[tab];
  return `${folderTabs('learn', KTABS, tab)}<div class="tab-body">${renderTab(r)}</div>`;
}

// =====================================================================
// 14 · Time-Boxing & Deep Work
// =====================================================================
const FOCUS_GUESS_PRESETS = [5, 10, 15, 25, 45, 60, 90];
// Keep only the current tab's unfinished timer. The start timestamp includes reload time.
function focusClock() {
  const key = `hub:focus:v1:${db.mode}:${S.me}`;
  if (S.ui.focusClock && (!S.ui.focusClock.key || S.ui.focusClock.key === key)) return S.ui.focusClock;
  const timer = S.ui.focusClock = { key, title: '', guessMin: 25, elapsedMs: 0, startedAt: null, paused: false, taskId: null, savedSessionId: null, saving: false };
  try {
    const saved = JSON.parse(sessionStorage.getItem(key));
    if (saved && typeof saved.title === 'string' && saved.title.trim()
        && Number.isInteger(saved.guessMin) && saved.guessMin >= 1 && saved.guessMin <= 600
        && Number.isFinite(saved.elapsedMs) && saved.elapsedMs >= 0
        && (saved.startedAt === null || (Number.isFinite(saved.startedAt) && saved.startedAt > 0))) {
      timer.title = saved.title;
      timer.guessMin = saved.guessMin;
      timer.elapsedMs = saved.elapsedMs;
      timer.startedAt = saved.startedAt;
      timer.paused = saved.startedAt === null;
      timer.taskId = typeof saved.taskId === 'string' ? saved.taskId : null;
      timer.savedSessionId = typeof saved.savedSessionId === 'string' ? saved.savedSessionId : null;
    }
  } catch { /* Storage may be disabled or contain an invalid snapshot. */ }
  return timer;
}
function rememberFocusClock(timer) {
  const { key, title, guessMin, elapsedMs, startedAt, taskId, savedSessionId } = timer;
  try {
    if (!focusClockActive(timer)) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, JSON.stringify({ title, guessMin, elapsedMs, startedAt, taskId, savedSessionId }));
  } catch { /* Keep the timer usable in memory when storage is unavailable. */ }
}
const focusElapsed = (t = focusClock()) => Math.max(0, (Number(t.elapsedMs) || 0) + (t.startedAt ? Date.now() - t.startedAt : 0));
const focusClockText = (ms) => {
  const total = Math.floor(ms / 1000), hours = Math.floor(total / 3600), minutes = Math.floor(total / 60) % 60, seconds = total % 60;
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}` : `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
};
const FOCUS_CLOCK_ARCS = { elapsed: 2 * Math.PI * 88, overtime: 2 * Math.PI * 74 };
const focusClockArcs = (elapsedMs, guessMin) => {
  const progress = Math.max(0, elapsedMs / (Math.max(1, Number(guessMin)) * 60000));
  return {
    elapsed: FOCUS_CLOCK_ARCS.elapsed * (1 - Math.min(1, progress)),
    overtime: FOCUS_CLOCK_ARCS.overtime * (1 - Math.min(1, Math.max(0, progress - 1))),
  };
};
const focusClockActive = (t) => Boolean(t.startedAt || t.paused || t.elapsedMs > 0);
const focusTimerSessions = () => sortBy(items('session').filter(s => dget(s, 'focusTimer') === true && Number(dget(s, 'guessMin')) > 0 && Number(s.num) > 0), s => s.created_at || s.day || '', -1);
const focusSessionMetrics = (sessions = focusTimerSessions()) => sessions.map(session => {
  const guess = Number(dget(session, 'guessMin')), actual = Number(session.num);
  return { session, guess, actual, score: Math.round(100 * Math.min(guess, actual) / Math.max(guess, actual)) };
});
const focusEstimateStats = (metrics = focusSessionMetrics()) => {
  const recent = metrics.slice(0, 10);
  return {
    recent,
    score: recent.length ? Math.round(recent.reduce((sum, item) => sum + item.score, 0) / recent.length) : null,
    multiplier: recent.length ? recent.reduce((sum, item) => sum + item.actual / item.guess, 0) / recent.length : 1,
  };
};
const focusMultiplierText = (value) => `${Number(value).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ×`;
const focusPlanText = (guess, stats = focusEstimateStats()) => stats.recent.length
  ? `Seu histórico sugere ${focusMultiplierText(stats.multiplier)}; planeje cerca de ${dur(Math.max(1, Math.round(guess * stats.multiplier)))}.`
  : 'Sem histórico por enquanto. Registre algumas sessões para descobrir seu multiplicador pessoal.';
let focusClockTick = null;
function runFocusClock() {
  clearInterval(focusClockTick);
  focusClockTick = setInterval(() => {
    const timer = focusClock();
    if (!timer.startedAt) { clearInterval(focusClockTick); focusClockTick = null; return; }
    const elapsed = focusElapsed(timer);
    const display = $('#focus-clock-readout');
    if (display) display.textContent = focusClockText(elapsed);
    const arcs = focusClockArcs(elapsed, timer.guessMin);
    $('#focus-clock-progress')?.setAttribute('stroke-dashoffset', arcs.elapsed.toFixed(1));
    $('#focus-clock-overtime')?.setAttribute('stroke-dashoffset', arcs.overtime.toFixed(1));
  }, 250);
}
BINDS['focus-task-title'] = (input) => { focusClock().title = input.value; };
BINDS['focus-estimate-guess'] = (input) => {
  const timer = focusClock(), value = Number(input.value);
  if (Number.isInteger(value) && value >= 1 && value <= 600) timer.guessMin = value;
  document.querySelectorAll('[data-action="focus-estimate-guess"]').forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.v) === value)));
  const note = $('#focus-estimate-hint');
  if (note) note.textContent = focusPlanText(timer.guessMin);
};
ACTIONS['focus-estimate-guess'] = (button) => {
  const timer = focusClock(), value = Number(button.dataset.v);
  if (focusClockActive(timer) || !FOCUS_GUESS_PRESETS.includes(value)) return;
  timer.guessMin = value;
  rerender();
};
FORMS['focus-clock-start'] = (form) => {
  const title = String(form.elements.task.value || '').trim(), guess = Number(form.elements.guessMin.value);
  if (!title) { toast('Dê um nome à tarefa antes de iniciar.', { error: true }); return; }
  if (!Number.isInteger(guess) || guess < 1 || guess > 600) { toast('Escolha uma estimativa entre 1 e 600 minutos.', { error: true }); return; }
  const timer = focusClock();
  if (focusClockActive(timer)) { toast('Conclua ou pause a sessão atual antes de iniciar outra.', { error: true }); return; }
  const task = C.tasks().find(item => item.status !== 'done' && String(item.title || '').trim().toLowerCase() === title.toLowerCase());
  Object.assign(timer, { title, guessMin: guess, elapsedMs: 0, startedAt: Date.now(), paused: false, taskId: task?.id || null, savedSessionId: null, saving: false });
  rememberFocusClock(timer); runFocusClock(); toast('Cronômetro iniciado.'); rerender();
};
async function saveFocusClock() {
  const timer = focusClock();
  if (timer.saving || !focusClockActive(timer)) return;
  const elapsed = focusElapsed(timer);
  if (elapsed < 1000) { toast('Deixe o cronômetro rodar por pelo menos um segundo.', { error: true }); return; }
  timer.elapsedMs = elapsed; timer.startedAt = null; timer.paused = true; timer.saving = true;
  rememberFocusClock(timer);
  clearInterval(focusClockTick); focusClockTick = null; rerender();
  const minutes = Math.max(1, Math.round(elapsed / 60000));
  try {
    if (!timer.savedSessionId) {
      const session = await save({ kind: 'session', title: timer.title, day: today(), num: minutes, cat: 'deep', parent_id: timer.taskId, data: { focusTimer: true, guessMin: timer.guessMin } });
      timer.savedSessionId = session.id;
      rememberFocusClock(timer);
    } else if (!byId(timer.savedSessionId)) {
      throw new Error('A sessão salva não foi encontrada para concluir a tarefa vinculada.');
    }
    if (timer.taskId) {
      const task = byId(timer.taskId);
      if (!task || task.kind !== 'task') throw new Error('A tarefa associada ao cronômetro não foi encontrada.');
      if (task.status !== 'done') await patch(task, { status: 'done', data: { doneOn: today() } });
    }
    const completedTask = Boolean(timer.taskId);
    Object.assign(timer, { title: '', elapsedMs: 0, startedAt: null, paused: false, taskId: null, savedSessionId: null, saving: false });
    rememberFocusClock(timer);
    toast(completedTask ? 'Sessão salva e tarefa concluída.' : `Sessão registrada: ${dur(minutes)} de foco.`); rerender();
  } catch (e) { timer.saving = false; fail(e); rerender(); }
}
ACTIONS['focus-clock-control'] = async (button) => {
  const timer = focusClock();
  if (button.dataset.v === 'pause' && timer.startedAt) {
    timer.elapsedMs = focusElapsed(timer); timer.startedAt = null; timer.paused = true;
    rememberFocusClock(timer);
    clearInterval(focusClockTick); focusClockTick = null; rerender();
  } else if (button.dataset.v === 'resume' && timer.paused && !timer.saving) {
    timer.startedAt = Date.now(); timer.paused = false; rememberFocusClock(timer); runFocusClock(); rerender();
  } else if (button.dataset.v === 'finish') await saveFocusClock();
};
ACTIONS['focus-session-delete'] = async (button) => {
  const session = byId(button.dataset.id);
  if (!session || dget(session, 'focusTimer') !== true) return;
  try { await remove(session.id); toast('Sessão removida.'); rerender(); } catch (e) { fail(e); }
};
function tabFocusEstimator() {
  const timer = focusClock(), active = focusClockActive(timer), running = Boolean(timer.startedAt);
  const metrics = focusSessionMetrics(), stats = focusEstimateStats(metrics);
  if (running && !focusClockTick) runFocusClock();
  const planned = Math.max(1, Math.round(Number(timer.guessMin) * stats.multiplier));
  const elapsed = focusElapsed(timer), arcs = focusClockArcs(elapsed, timer.guessMin);
  const clockTicks = Array.from({ length: 12 }, (_, i) => `<line x1="100" y1="6" x2="100" y2="14" transform="rotate(${i * 30} 100 100)" class="focus-clock-tick"/>`).join('');
  const timerPanel = active
    ? `<div class="focus-clock-active">
        <div class="focus-clock-face" role="timer" aria-label="Tempo de foco decorrido ${focusClockText(elapsed)}">
          <svg class="focus-clock-dial" viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="88" class="focus-clock-track"/>${clockTicks}
            <circle cx="100" cy="100" r="88" class="focus-clock-progress" id="focus-clock-progress" stroke-dasharray="${FOCUS_CLOCK_ARCS.elapsed.toFixed(1)}" stroke-dashoffset="${arcs.elapsed.toFixed(1)}" transform="rotate(-90 100 100)"/>
            <circle cx="100" cy="100" r="74" class="focus-clock-overtime" id="focus-clock-overtime" stroke-dasharray="${FOCUS_CLOCK_ARCS.overtime.toFixed(1)}" stroke-dashoffset="${arcs.overtime.toFixed(1)}" transform="rotate(-90 100 100)"/>
          </svg><div class="focus-clock-mid"><span class="label">Tempo decorrido</span><b class="num" id="focus-clock-readout" aria-live="off">${focusClockText(elapsed)}</b><small>Você estimou <b>${dur(timer.guessMin)}</b></small></div>
        </div>
        <p class="focus-clock-task"><span class="label">${running ? 'Trabalhando em' : 'Sessão pausada'}</span><b>${esc(timer.title)}</b></p>
        <p class="small center focus-clock-plan">Estimativa: ${dur(timer.guessMin)} · Planeje cerca de ${dur(planned)}</p>
        <div class="focus-clock-actions">${running ? `<button type="button" class="btn" data-action="focus-clock-control" data-v="pause">${icon('pause')} Pausar</button>` : `<button type="button" class="btn solid" data-action="focus-clock-control" data-v="resume">${icon('play')} Continuar</button>`}<button type="button" class="btn solid" data-action="focus-clock-control" data-v="finish" ${timer.saving ? 'disabled' : ''}>${icon('check')} Concluir e salvar</button></div></div>`
    : `<form class="stack focus-estimator-form" data-form="focus-clock-start">
        <label class="field"><span>O que você vai fazer?</span><input class="input" name="task" maxlength="200" required placeholder="Ex.: Escrever a proposta" list="focus-estimate-ideas" autocomplete="off" data-bind="focus-task-title" value="${esc(timer.title)}"><datalist id="focus-estimate-ideas">${C.tasks().filter(task => task.status !== 'done').slice(0, 20).map(task => `<option value="${esc(task.title)}"></option>`).join('')}</datalist></label>
        <div class="field"><span>Seu palpite</span><div class="segs wrap" role="group" aria-label="Estimativa em minutos">${FOCUS_GUESS_PRESETS.map(value => `<button type="button" data-action="focus-estimate-guess" data-v="${value}" aria-pressed="${Number(timer.guessMin) === value}">${value}<small>min</small></button>`).join('')}</div></div>
        <label class="field inline-field"><span>ou digite</span><input class="input num sm" type="number" name="guessMin" min="1" max="600" step="1" inputmode="numeric" value="${esc(timer.guessMin)}" required aria-label="Estimativa em minutos" data-bind="focus-estimate-guess"><span class="small muted">minutos</span></label>
        <p class="hint-note">${icon('lightning')}<span id="focus-estimate-hint">${esc(focusPlanText(timer.guessMin, stats))}</span></p>
        <button class="btn solid big-btn">${icon('play')} Iniciar cronômetro</button>
      </form>`;
  const trend = !stats.recent.length
    ? 'Conclua algumas sessões para descobrir como sua estimativa se compara ao tempo real.'
    : stats.multiplier > 1.05
      ? `Você costuma subestimar: ${stats.recent.filter(item => item.actual > item.guess).length} de ${stats.recent.length} tarefas demoraram mais que o esperado.`
      : stats.multiplier < .95
        ? `Você costuma superestimar: ${stats.recent.filter(item => item.actual < item.guess).length} de ${stats.recent.length} tarefas terminaram antes do previsto.`
        : 'Suas estimativas estão próximas do tempo real nas últimas sessões.';
  const cheatSheet = `<p class="small muted" style="margin-top:0">Quando seu palpite for… planeje:</p><div class="focus-cheat">${[...FOCUS_GUESS_PRESETS, 120].map(value => `<button type="button" class="focus-cheat-row" data-action="focus-estimate-guess" data-v="${value}" aria-pressed="${Number(timer.guessMin) === value}" ${active ? 'disabled' : ''}><span>${dur(value)}</span><b>${dur(Math.max(1, Math.round(value * stats.multiplier)))}</b></button>`).join('')}</div>`;
  const chartMetrics = metrics.slice(0, 16).reverse(), labels = chartMetrics.map(item => fmtShort(item.session.day));
  let runningTotal = 0;
  const scoreLine = chartMetrics.map((item, index) => { runningTotal += item.score; return Math.round(runningTotal / (index + 1)); });
  const maxMinutes = Math.max(5, ...chartMetrics.flatMap(item => [item.guess, item.actual]));
  const chartEmpty = emptyNote('As comparações aparecem depois da primeira sessão concluída.');
  const scoreChart = chartMetrics.length ? lineChart(labels, [{ name: 'Pontuação', tone: 'c1', values: chartMetrics.map(item => item.score) }, { name: 'Média acumulada', tone: 'c2', values: scoreLine }], { min: 0, max: 100, ticks: [0, 50, 100], fmt: value => Math.round(value), label: 'Precisão das estimativas por sessão' }) : chartEmpty;
  const timeChart = chartMetrics.length ? lineChart(labels, [{ name: 'Estimado', tone: 'c3', values: chartMetrics.map(item => item.guess) }, { name: 'Real', tone: 'c1', values: chartMetrics.map(item => item.actual) }], { min: 0, max: Math.ceil(maxMinutes / 5) * 5, label: 'Tempo estimado e real em minutos', fmt: value => Math.round(value) }) : chartEmpty;
  const recentSessions = metrics.slice(0, 8);
  const recentList = recentSessions.length ? `<ul class="focus-timed-sessions">${recentSessions.map(item => {
    const difference = item.actual - item.guess;
    const comparison = difference === 0 ? 'na medida' : `${dur(Math.abs(difference))} ${difference > 0 ? 'a mais' : 'a menos'}`;
    const scoreClass = item.score >= 80 ? 'good' : item.score >= 50 ? 'ok' : 'off';
    const scoreStyle = scoreClass === 'ok' ? ` style="--focus-score-bg:${focusScoreColor(item.session.id)}"` : '';
    return `<li><span class="focus-score ${scoreClass}"${scoreStyle}>${item.score}</span><span class="focus-session-copy"><button class="link-plain" data-action="edit" data-id="${esc(item.session.id)}"><b>${esc(item.session.title)}</b></button><small>${esc(fmtShort(item.session.day))} · estimou ${esc(dur(item.guess))} · levou ${esc(dur(item.actual))} · ${comparison}</small></span><button class="icon-btn sm" data-action="focus-session-delete" data-id="${esc(item.session.id)}" aria-label="Excluir sessão: ${esc(item.session.title)}">${icon('trash')}</button></li>`;
  }).join('')}</ul>` : emptyNote('As sessões concluídas aqui formarão seu histórico de foco.');
  return `<section class="focus-estimator">
    ${learnHeading('estimate')}
    <div class="focus-estimator-grid"><section class="card focus-clock-card timer-card${running ? ' is-running' : active ? ' is-paused' : ''}" aria-label="Temporizador de foco">${timerPanel}</section>
      <div class="focus-estimator-insights"><div class="focus-estimator-stats"><div class="focus-stat t2"><b class="num">${stats.score == null ? '—' : stats.score}</b><span>precisão média</span></div><div class="focus-stat t5"><b class="num">${focusMultiplierText(stats.multiplier)}</b><span>seu multiplicador</span></div><div class="focus-stat t3"><b class="num">${metrics.length}</b><span>sessões medidas</span></div></div><p class="focus-estimator-trend">${esc(trend)}</p>
        ${card(`Sua cola de <em>tempo</em>`, cheatSheet, { cls: 'focus-cheat-card' })}</div>
    </div>
    <div class="focus-estimator-charts">${card(`Precisão das <em>estimativas</em>`, scoreChart, { cls: 'focus-chart-card' })}${card(`Estimativa <em>vs. realidade</em>`, timeChart, { cls: 'focus-chart-card' })}</div>
    ${card(`Sessões <em>recentes</em>`, recentList, { cls: 'focus-sessions-card' })}
  </section>`;
}
export const VIEWS_VAULT = { knowledge: viewKnowledge };
