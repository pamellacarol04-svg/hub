// 13 · The Knowledge Vault: a tag network, linked notes and a knowledge map.
// 14 · Time-Boxing & Deep Work: a Pomodoro timer that logs itself,
// today's time boxes, a deep work log, a time-waster audit and an energy map.
import { S, esc, icon, ACTIONS, FORMS, BINDS, rerender, fail, toast, today, addDays, parseDay, dayOf, DAYS, fmtShort, fmtLong, daysBetween, plural, dur, hhmm, hooks, $, confirmButton } from '../core.js';
import { items, byId, save, patch, remove, dget, sortBy, addBtn, openEditor, CLIP_KINDS, SESSION_KINDS, WASTE_KINDS, blockColor } from '../kinds.js';
import { db } from '../data.js';
import { photosOf, img } from '../photos.js';
import { barChart, lineChart, chime, confetti } from '../ui.js';
import { GROUPS } from './lightbox.js';
import { D, saveData, card, hubHead, folderTabs, pickTab, emptyNote, label, meter, sparkleWin, bigWin, seg, pin, binder, tape, twoCol } from './common.js?v=knowledge-library-removed-v1';
import * as C from '../hub.js';
import { HUB_TABS } from '../hubs.js?v=knowledge-tag-manager-v1';
import { addKnowledgeSimulationNodes, createKnowledgeSimulation, dragKnowledgeNode, getKnowledgePhysicsPreset, KNOWLEDGE_MAP_HEIGHT, KNOWLEDGE_MAP_WIDTH, KNOWLEDGE_PHYSICS_DEFAULTS, KNOWLEDGE_PHYSICS_PRESETS, normalizeKnowledgePhysics, pinKnowledgeNode, reheatKnowledgeSimulation, releaseKnowledgeNode, setKnowledgeSimulationBounds, stepKnowledgeSimulation } from '../knowledge-graph-physics.js?v=knowledge-graph-physics-v11';
import { connectionEndpoints, connectionPath, knowledgeConnectionForceWeight, knowledgeConnectionKey, normalizeKnowledgeConnectionConfig, resolveKnowledgeConnection, updateKnowledgeConnectionConfig, weightedConnectionStyle } from '../knowledge-graph-connections.js?v=knowledge-graph-connections-v1';

// =====================================================================
// 13 · The Knowledge Vault
// =====================================================================
const KTABS = HUB_TABS.learn;
const KNOWLEDGE_TAB_IDS = new Set(['network', 'tags', 'map']);
const KNOWLEDGE_TAG_ITEM_KINDS = ['zettel', 'clip', 'swipe', 'cnote', 'flash'];
const knowledgeTagItems = () => KNOWLEDGE_TAG_ITEM_KINDS.flatMap(items);
const normalizeKnowledgeTag = value => String(value ?? '').trim().toLowerCase();
function standaloneKnowledgeTags() {
  const tags = D().knowledgeTags;
  return Array.isArray(tags) ? [...new Set(tags.map(normalizeKnowledgeTag).filter(Boolean))] : [];
}
function allKnowledgeTagNames(taggedItems = knowledgeTagItems()) {
  return [...new Set([...taggedItems.flatMap(C.tagsOf), ...standaloneKnowledgeTags()])].sort((a, b) => a.localeCompare(b));
}
async function saveStandaloneKnowledgeTags(tags) {
  const data = { ...D(), knowledgeTags: [...new Set(tags.map(normalizeKnowledgeTag).filter(Boolean))].sort((a, b) => a.localeCompare(b)) };
  const saved = await db.saveSettings({ data });
  S.settings = { ...S.settings, ...saved, data: saved?.data ?? data };
}
const zettelGroupKey = (zettel) => zettel.parent_id && byId(zettel.parent_id)?.kind === 'course' ? zettel.parent_id : 'uncategorized';
ACTIONS['tag'] = (b) => { S.ui.kmapSearch = b.dataset.v; location.hash = '#/learn?tab=map'; };
ACTIONS['z-open'] = (b) => { const z = b.dataset.id ? byId(b.dataset.id) : items('zettel').find(x => x.title.toLowerCase() === String(b.dataset.v).toLowerCase()); if (z) { S.ui.zet = z.id; const expanded = new Set(S.ui.zettelOpenCourses || []); expanded.add(b.dataset.group || zettelGroupKey(z)); S.ui.zettelOpenCourses = [...expanded]; rerender(); } else openEditor('zettel', { kind: 'zettel', title: b.dataset.v, data: { tags: [] } }); };
ACTIONS['z-course-toggle'] = (b) => { const expanded = new Set(S.ui.zettelOpenCourses || []); if (expanded.has(b.dataset.group)) expanded.delete(b.dataset.group); else expanded.add(b.dataset.group); S.ui.zettelOpenCourses = [...expanded]; rerender(); };
const linkify = (body) => esc(body || '').replace(/\[\[([^\]]{1,120})\]\]/g, (_, t) => `<button class="zlink" data-action="z-open" data-v="${t}">${t}</button>`).replace(/\n/g, '<br>');
function tabNetwork() {
  const hasTags = C.tagGraph().nodes.length > 0; const zs = sortBy(items('zettel'), z => z.updated_at || z.created_at, -1); const courses = sortBy(items('course'), course => course.title || '');
  const courseIds = new Set(courses.map(course => course.id));
  const noteGroups = courses.map(course => ({ key: course.id, title: course.title, notes: zs.filter(z => z.parent_id === course.id) }));
  const unlinkedNotes = zs.filter(z => !courseIds.has(z.parent_id));
  if (unlinkedNotes.length) noteGroups.push({ key: 'uncategorized', title: 'Sem curso', notes: unlinkedNotes });
  const open = (S.ui.zet && byId(S.ui.zet)) || zs[0];
  const openCourse = open?.parent_id ? byId(open.parent_id) : null;
  const createdAt = open?.created_at && new Date(open.created_at);
  const openDate = createdAt && Number.isFinite(createdAt.getTime()) ? fmtLong(dayOf(open.created_at)) : '';
  const headerLabel = [openCourse?.kind === 'course' ? openCourse.title || 'Sem curso' : 'Sem curso', openDate].filter(Boolean).join(' · ');
  const expandedCourses = new Set(S.ui.zettelOpenCourses ?? (open ? [zettelGroupKey(open)] : []));
  const noteGroupsHtml = noteGroups.map(group => {
    const expanded = expandedCourses.has(group.key); const groupId = `zettel-course-${esc(group.key)}`;
    const notes = group.notes.map(z => `<li><button class="nl ${open?.id === z.id ? 'on' : ''}" data-action="z-open" data-group="${esc(group.key)}" data-id="${esc(z.id)}" aria-pressed="${open?.id === z.id}"><b>${esc(z.title)}</b><small>${C.linksIn(z.body).length} links · ${C.backlinks(z).length} referências</small></button></li>`).join('');
    return `<li class="cn-course-group"><button class="cn-course-toggle" data-action="z-course-toggle" data-group="${esc(group.key)}" aria-expanded="${expanded}" aria-controls="${groupId}"><b>${esc(group.title)}</b><small>${plural(group.notes.length, 'nota', 'notas')}</small><span aria-hidden="true">${expanded ? '−' : '+'}</span></button><ul class="cn-course-items" id="${groupId}"${expanded ? '' : ' hidden'}>${notes || '<li class="small muted cn-course-empty">Nenhuma nota neste curso.</li>'}</ul></li>`;
  }).join('');
  return `<section class="knowledge-tag-network"><header><h2>A rede de <em>etiquetas</em></h2></header>${hasTags ? '' : emptyNote('Marque seus recortes e notas e a rede será criada.')}</section>
  </section>
  <div class="notes-layout knowledge-notes-layout"><aside class="note-list">${addBtn('zettel', 'Nota', { cls: 'sm', preset: { data: { tags: [] } } })}<ul class="cn-course-list">${noteGroupsHtml}</ul></aside>
    ${open ? `<article class="zettel card lined">${binder()}<header class="card-head"><span class="kick">${esc(headerLabel)}</span><h2>${esc(open.title)}</h2></header><p class="z-body">${linkify(open.body)}</p>
      <h4>Referenciado por</h4>${C.backlinks(open).length ? `<p>${C.backlinks(open).map(z => `<button class="zlink" data-action="z-open" data-id="${esc(z.id)}">${esc(z.title)}</button>`).join(' ')}</p>` : '<p class="small muted">Nenhuma nota referencia esta ainda. Escreva [[' + esc(open.title) + ']] em outra nota.</p>'}
      <h4>ETIQUETAS</h4><p class="tags">${C.tagsOf(open).map(t => `<button class="tg" data-action="tag" data-v="${esc(t)}">#${esc(t)}</button>`).join('')}</p><footer class="zettel-actions"><button class="btn sm ghost" data-action="edit" data-id="${esc(open.id)}">${icon('edit')} Editar</button></footer></article>` : emptyNote('Uma ideia por nota. Vincule-as com [[colchetes duplos]].')}</div>`;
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
let knowledgeMapTimelapse = null;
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
function queueKnowledgeSimulationFrame(svg, state) {
  if (knowledgeSimulationFrame != null || typeof requestAnimationFrame !== 'function') return;
  const tick = () => {
    knowledgeSimulationFrame = null;
    if (!svg.isConnected || knowledgeSimulation !== state) return;
    if (!stepKnowledgeSimulation(state)) {
      renderKnowledgeSimulation(svg, state);
      finishKnowledgeMapTimelapse(svg, state);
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
  const state = createKnowledgeSimulation(simulationNodes, simulationEdges, knowledgePhysicsSettings(), knowledgeSimulation);
  setKnowledgeSimulationBounds(state, knowledgeMapVisibleBounds(svg));
  replaceKnowledgeSimulation(svg, state);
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
  if (!node || !svg?.classList?.contains('knowledge-map-svg')) return;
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
  const run = knowledgeMapTimelapse;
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
  knowledgeMapTimelapse = null;
}
function scheduleKnowledgeMapTimelapse(run, delay, callback) {
  run.timer = setTimeout(() => {
    run.timer = null;
    if (knowledgeMapTimelapse !== run) return;
    if (!run.svg.isConnected) {
      knowledgeMapTimelapse = null;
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
  if (knowledgeMapTimelapse !== run) return;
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
  queueKnowledgeSimulationFrame(run.svg, run.state);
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
  replaceKnowledgeSimulation(run.svg, run.state, false);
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
  if (knowledgeMapTimelapse?.timer != null) clearTimeout(knowledgeMapTimelapse.timer);
  const reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const run = {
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
  knowledgeMapTimelapse = run;
  svg.removeAttribute('data-revealing');
  svg.setAttribute('data-timelapse', 'true');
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
  if (!knowledgeSimulation || knowledgeSimulationSvg !== svg) {
    const state = createKnowledgeSimulation(
      nodes.map(record => record.simulation),
      edges.map(({ element, ...edge }) => edge),
      knowledgePhysicsSettings(),
      null,
    );
    setKnowledgeSimulationBounds(state, knowledgeMapVisibleBounds(svg));
    replaceKnowledgeSimulation(svg, state, false);
  }
  if (reheatKnowledgeSimulation(knowledgeSimulation)) queueKnowledgeSimulationFrame(svg, knowledgeSimulation);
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
  if (!node || event.button !== 0) return;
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
function tabTagManager() {
  const taggedItems = knowledgeTagItems();
  const query = String(S.ui.knowledgeTagSearch || '').trim().toLowerCase();
  const tags = allKnowledgeTagNames(taggedItems);
  const tagColors = knowledgeTagColors();
  const rows = tags.map(tag => {
    const linkedItems = taggedItems.filter(item => C.tagsOf(item).includes(tag));
    const matchingItems = query && !tag.includes(query)
      ? linkedItems.filter(item => String(item.title || '').toLowerCase().includes(query))
      : linkedItems;
    return { tag, count: linkedItems.length, items: matchingItems };
  }).filter(row => !query || row.tag.includes(query) || row.items.length);
  return `<section class="knowledge-tag-manager">
    <p class="small muted">Crie etiquetas independentes, encontre onde são usadas e atualize seus nomes e cores em um só lugar. Remover uma etiqueta também a retira de todos os itens associados.</p>
    <form class="knowledge-tag-create" data-form="knowledge-tag-create">
      <label class="field"><span>Nova etiqueta</span><input class="input" name="tag" maxlength="80" required placeholder="Ex.: farmacologia"></label>
      <button class="btn sm solid" type="submit">Criar etiqueta</button>
    </form>
    <label class="sr-only" for="knowledge-tag-search">Pesquisar etiquetas ou itens</label>
    <input id="knowledge-tag-search" class="input knowledge-tag-search" value="${esc(S.ui.knowledgeTagSearch || '')}" placeholder="Pesquisar etiquetas ou itens" data-bind="knowledge-tag-search">
    <p class="knowledge-tag-result-count">${plural(rows.length, 'etiqueta encontrada', 'etiquetas encontradas')}</p>
    <div class="knowledge-tag-list">${rows.map(({ tag, count, items: linkedItems }) => `<article class="knowledge-tag-card">
      <header class="knowledge-tag-card-head"><strong>#${esc(tag)}</strong><label class="knowledge-tag-color"><span>Cor no mapa</span><input type="color" value="${knowledgeColor(`tag:${tag}`, tagColors)}" data-bind="knowledge-tag-manager-color" data-tag="${esc(tag)}" aria-label="Cor da etiqueta ${esc(tag)} no mapa"></label></header>
      <div class="knowledge-tag-card-actions">
        <form class="knowledge-tag-rename" data-form="knowledge-tag-rename" data-tag="${esc(tag)}">
          <label class="sr-only" for="knowledge-tag-name-${encodeURIComponent(tag)}">Novo nome para ${esc(tag)}</label>
          <input class="input" id="knowledge-tag-name-${encodeURIComponent(tag)}" name="tag" value="${esc(tag)}" maxlength="80" required>
          <button class="btn sm ghost" type="submit">Renomear</button>
        </form>
        <button type="button" class="btn sm ghost danger" data-action="knowledge-tag-delete" data-tag="${esc(tag)}">Remover</button>
      </div>
      <details class="knowledge-tag-associated">
        <summary>${plural(count, 'item associado', 'itens associados')}</summary>
        ${linkedItems.length ? `<ul>${linkedItems.map(item => `<li><button type="button" data-action="knowledge-tag-open" data-id="${esc(item.id)}"><span>${esc(item.title || 'Sem título')}</span><small>${esc(knowledgeTagItemType(item))}</small></button></li>`).join('')}</ul>` : '<p class="small muted">Esta etiqueta ainda não está associada a nenhum item.</p>'}
      </details>
    </article>`).join('') || '<p class="small muted">Nenhuma etiqueta encontrada. Crie uma etiqueta para começar.</p>'}</div>
  </section>`;
}
FORMS['knowledge-tag-create'] = async form => {
  const tag = normalizeKnowledgeTag(form.elements.tag.value);
  if (!tag || tag.length > 80) { toast('Informe uma etiqueta com até 80 caracteres.', { error: true }); return; }
  if (allKnowledgeTagNames().includes(tag)) { toast('Essa etiqueta já existe.', { error: true }); return; }
  try {
    await saveStandaloneKnowledgeTags([...standaloneKnowledgeTags(), tag]);
    S.ui.knowledgeTagSearch = '';
    rerender();
    toast('Etiqueta criada.');
  } catch (error) { fail(error); }
};
FORMS['knowledge-tag-rename'] = async form => {
  const from = normalizeKnowledgeTag(form.dataset.tag);
  const to = normalizeKnowledgeTag(form.elements.tag.value);
  if (!from || !to || to.length > 80) { toast('Informe um nome válido com até 80 caracteres.', { error: true }); return; }
  if (from === to) { toast('O nome da etiqueta não foi alterado.'); return; }
  if (!allKnowledgeTagNames().includes(from)) { toast('Essa etiqueta não está mais disponível.', { error: true }); return; }
  try {
    const affectedItems = knowledgeTagItems().filter(item => C.tagsOf(item).includes(from));
    for (const item of affectedItems) {
      const tags = [...new Set(C.tagsOf(item).map(tag => tag === from ? to : tag))];
      await patch(item, { data: { tags } });
    }
    const standalone = standaloneKnowledgeTags();
    if (standalone.includes(from)) {
      await saveStandaloneKnowledgeTags(standalone.map(tag => tag === from ? to : tag));
    }
    moveKnowledgeTagMetadata(from, to);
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
    if (standalone.includes(tag)) await saveStandaloneKnowledgeTags(standalone.filter(current => current !== tag));
    removeKnowledgeTagMetadata(tag);
    S.ui.kmapRevealSignature = null;
    rerender();
    toast(`Etiqueta #${tag} removida${affectedItems.length ? ` de ${plural(affectedItems.length, 'item', 'itens')}` : ''}.`);
  } catch (error) { fail(error); }
});
ACTIONS['knowledge-tag-open'] = button => {
  const item = byId(button.dataset.id);
  if (!item) { toast('Este item não está mais disponível.', { error: true }); return; }
  openEditor(item.kind, item);
};
BINDS['knowledge-tag-search'] = input => {
  S.ui.knowledgeTagSearch = input.value;
  clearTimeout(BINDS['knowledge-tag-search'].timer);
  BINDS['knowledge-tag-search'].timer = setTimeout(() => {
    rerender();
    const search = $('#knowledge-tag-search');
    if (search) { search.focus(); search.setSelectionRange(search.value.length, search.value.length); }
  }, 200);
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
function connectionMarkup(edge, from, to, nodesById, config, selectedKey, fromRadius, toRadius, revealDelay = null) {
  const key = knowledgeConnectionKey(edge);
  const settings = resolveKnowledgeConnection(config, edge);
  const style = weightedConnectionStyle(settings);
  const markerId = `knowledge-arrow-${stableHash(key)}`;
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
  const svg = visibleNodes.length ? `<svg class="knowledge-map-svg" viewBox="0 0 ${KNOWLEDGE_MAP_WIDTH} ${KNOWLEDGE_MAP_HEIGHT}" role="group" aria-label="Grafo com ${visibleNodes.length} ${visibleNodes.length === 1 ? 'nó' : 'nós'} e ${visibleEdges.length} ${visibleEdges.length === 1 ? 'conexão' : 'conexões'}"${reveal ? ' data-revealing="true"' : ''}><g class="knowledge-map-content" transform="${contentTransform}">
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
      return `<g class="knowledge-node${active ? ' is-selected' : ''}${highlighted ? '' : ' is-dimmed'}${match(node) ? '' : ' is-search-dimmed'}${revealClass}" data-action="knowledge-map-select" data-id="${esc(node.id)}" data-x="${point.x}" data-y="${point.y}" ${node.isTag ? 'data-is-tag="true"' : ''} data-base-radius="${baseRadius}" role="button" tabindex="0" aria-label="${node.isTag ? 'Etiqueta ' : ''}${esc(node.title)}, ${degrees.get(node.id) || 0} conexões" aria-pressed="${active}" transform="translate(${point.x.toFixed(1)} ${point.y.toFixed(1)})" style="--knowledge-node:${knowledgeColor(node.tags.length ? `tag:${node.tags[0]}` : node.category)};--knowledge-map-label-size:${labelSize.toFixed(3)}px${revealDelay}${revealTarget}"><circle r="${radius.toFixed(3)}"/><text y="${(radius + labelSize).toFixed(1)}">${esc(node.title.length > 28 ? `${node.title.slice(0, 26)}…` : node.title)}</text><title>${esc(node.title)} · ${node.isTag ? 'Etiqueta salva em flashcards ou conectada aos conteúdos correspondentes.' : 'Arraste para reposicionar, clique duas vezes para abrir.'} ${node.tags.map(tag => `#${tag}`).join(' ')}</title></g>`;
    }).join('')}</g></svg>` : mode === 'local' && allNodes.length ? `<div class="knowledge-map-empty">${emptyNote('Selecione um nó no modo global para explorar suas conexões diretas.')}</div>` : `<div class="knowledge-map-empty">${emptyNote('Adicione notas, recortes ou etiquetas de flashcards à sua biblioteca para começar a formar o mapa.')}${addBtn('zettel', 'Criar primeira nota', { cls: 'sm', icon: 'plus', preset: { data: { tags: [] } } })}</div>`;
  if (visibleNodes.length && typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(() => startKnowledgeSimulation(visibleNodes, visibleEdges, degrees, maxDegree));
  }
  return `<section class="knowledge-map">
    <header class="knowledge-map-toolbar">
      <div class="knowledge-map-title"><h2>Knowledge <em>Graph</em></h2></div>
      <label class="sr-only" for="knowledge-map-search">Pesquisar conhecimento</label><input id="knowledge-map-search" class="input knowledge-map-search" placeholder="Pesquisar conhecimento" value="${esc(S.ui.kmapSearch || '')}" data-bind="knowledge-map-search">
    </header>
    <div class="knowledge-map-layout">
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
ACTIONS['knowledge-map-fit'] = () => { S.ui.kmapZoom = 1; rerender(); };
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
  return `${hubHead(5, 'O Cérebro Externo', 'O Cofre de <em>Conhecimento</em>', 'Organize, etiquete, vincule e encontre novamente o que você lê e pensa.', `<button class="btn sm solid${tab === 'network' ? ' knowledge-note-capture' : ''}" data-action="quick" data-v="note">${icon('inbox')} Capturar nota</button>`)}${folderTabs('learn', KTABS, tab)}<div class="tab-body">${{ network: tabNetwork, tags: tabTagManager, map: tabKnowledgeMap }[tab]()}</div>`;
}

// =====================================================================
// 14 · Time-Boxing & Deep Work
// =====================================================================
const FTABS = [['timer', 'Pomodoro'], ['estimate', 'Temporizador de foco'], ['boxes', 'Blocos de tempo'], ['log', 'Registro de foco'], ['audit', 'Perdas de tempo'], ['energy', 'Mapa de energia']];
const P = () => (S.ui.pomo ||= { mode: 'focus', mins: Number(D().pomoMins) || 25, brk: Number(D().pomoBreak) || 5, start: null, paused: null, task: '', label: '' });
const left = () => { const p = P(); const total = (p.mode === 'focus' ? p.mins : p.brk) * 60000; if (!p.start) return total; const used = (p.paused || Date.now()) - p.start; return Math.max(0, total - used); };
const mmss = (ms) => `${String(Math.floor(ms / 60000)).padStart(2, '0')}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
let tick = null;
async function finish() {
  const p = P(); clearInterval(tick); tick = null;
  if (p.mode === 'focus') { const t = p.task && byId(p.task); try { await save({ kind: 'session', title: p.label || t?.title || 'Foco', day: today(), num: p.mins, cat: 'pomodoro', parent_id: t?.id || null }); } catch (e) { fail(e); } if (S.settings.sound !== false) chime([659.25, 880, 1046.5], 0.14); if (S.settings.decor !== false) confetti(60); toast('Pomodoro concluído. Faça uma pausa.'); Object.assign(p, { mode: 'break', start: Date.now(), paused: null }); }
  else { toast('A pausa terminou. Pronto para mais um?'); Object.assign(p, { mode: 'focus', start: null, paused: null }); }
  rerender(); if (P().start) run();
}
function run() { clearInterval(tick); tick = setInterval(() => { const el = $('#pomo-left'); const ms = left(); if (el) el.textContent = mmss(ms); const r = $('#pomo-ring'); if (r) r.style.setProperty('--p', String(1 - ms / ((P().mode === 'focus' ? P().mins : P().brk) * 60000))); document.title = P().start && !P().paused ? `${mmss(ms)} · ${P().mode === 'focus' ? 'Foco' : 'Pausa'}` : document.title; if (ms <= 0) finish(); }, 500); }
ACTIONS['pomo'] = (b) => { const p = P(); const v = b.dataset.v;
  if (v === 'start') { p.start = Date.now(); p.paused = null; run(); } else if (v === 'pause') { p.paused = Date.now(); clearInterval(tick); } else if (v === 'resume') { p.start += Date.now() - p.paused; p.paused = null; run(); } else if (v === 'reset') { Object.assign(p, { start: null, paused: null, mode: 'focus' }); clearInterval(tick); } else if (v === 'skip') { finish(); return; }
  rerender(); };
BINDS['pomo-task'] = (t, type) => { if (type === 'change') P().task = t.value; };
BINDS['pomo-label'] = (t) => { P().label = t.value; };
BINDS['pomo-len'] = async (t, type) => { if (type !== 'change') return; const v = Math.max(5, Math.min(120, Number(t.value) || 25)); P().mins = v; await saveData({ pomoMins: v }); rerender(); };
function tabTimer() {
  const p = P(); const ms = left(); const running = p.start && !p.paused; const todays = items('session').filter(s => s.day === today() && s.cat === 'pomodoro'); const open = C.tasks().filter(t => t.status !== 'done' && C.taskDay(t) && C.taskDay(t) <= today());
  if (running && !tick) run();
  return `${twoCol(`<section class="pomo card ${p.mode}">${pin()}<span class="kick">${p.mode === 'focus' ? 'Foco' : 'Pausa'}</span><div class="pomo-ring" id="pomo-ring" style="--p:${1 - ms / ((p.mode === 'focus' ? p.mins : p.brk) * 60000)}"><b id="pomo-left" class="num" aria-live="off">${mmss(ms)}</b></div>
    <div class="pomo-btns">${!p.start ? `<button class="btn solid" data-action="pomo" data-v="start">${icon('play')} Iniciar</button>` : p.paused ? `<button class="btn solid" data-action="pomo" data-v="resume">${icon('play')} Retomar</button>` : `<button class="btn" data-action="pomo" data-v="pause">${icon('pause')} Pausar</button>`}${p.start ? `<button class="btn ghost" data-action="pomo" data-v="reset">${icon('undo')} Reiniciar</button><button class="btn ghost" data-action="pomo" data-v="skip">${icon('fwd')} ${p.mode === 'focus' ? 'Concluir agora' : 'Pular pausa'}</button>` : ''}</div>
    <div class="pomo-set"><label class="field"><span>Em que está trabalhando</span><select class="input" data-bind="pomo-task"><option value="">Outra atividade</option>${open.map(t => `<option value="${esc(t.id)}" ${p.task === t.id ? 'selected' : ''}>${esc(t.title)}</option>`).join('')}</select></label><label class="field"><span>Ou dê um nome</span><input class="input" data-bind="pomo-label" value="${esc(p.label)}" placeholder="Ex.: Escrever o brief"></label><label class="field"><span>Minutos</span><input class="input num" type="number" min="5" max="120" value="${p.mins}" data-bind="pomo-len"></label></div></section>`,
    card(`Pomodoros de <em>hoje</em>`, `<p class="tomatoes">${todays.map(() => `<span class="tomato" aria-hidden="true">${icon('timer')}</span>`).join('') || '<small class="muted">Nenhum ainda.</small>'}</p><p class="small">${plural(todays.length, 'pomodoro')} · ${C.deepMins(today())} min de foco hoje</p><ul class="rows">${todays.map(s => `<li><span class="r-t"><b>${esc(s.title)}</b><small>${s.num} min</small></span></li>`).join('')}</ul>`, { cls: 'lined' }))}`;
}
const FOCUS_GUESS_PRESETS = [5, 10, 15, 25, 45, 60, 90];
const focusClock = () => (S.ui.focusClock ||= { title: '', guessMin: 25, elapsedMs: 0, startedAt: null, paused: false, taskId: null, savedSessionId: null, saving: false });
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
  runFocusClock(); toast('Cronômetro iniciado.'); rerender();
};
async function saveFocusClock() {
  const timer = focusClock();
  if (timer.saving || !focusClockActive(timer)) return;
  const elapsed = focusElapsed(timer);
  if (elapsed < 1000) { toast('Deixe o cronômetro rodar por pelo menos um segundo.', { error: true }); return; }
  timer.elapsedMs = elapsed; timer.startedAt = null; timer.paused = true; timer.saving = true;
  clearInterval(focusClockTick); focusClockTick = null; rerender();
  const minutes = Math.max(1, Math.round(elapsed / 60000));
  try {
    if (!timer.savedSessionId) {
      const session = await save({ kind: 'session', title: timer.title, day: today(), num: minutes, cat: 'deep', parent_id: timer.taskId, data: { focusTimer: true, guessMin: timer.guessMin } });
      timer.savedSessionId = session.id;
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
    toast(completedTask ? 'Sessão salva e tarefa concluída.' : `Sessão registrada: ${dur(minutes)} de foco.`); rerender();
  } catch (e) { timer.saving = false; fail(e); rerender(); }
}
ACTIONS['focus-clock-control'] = async (button) => {
  const timer = focusClock();
  if (button.dataset.v === 'pause' && timer.startedAt) {
    timer.elapsedMs = focusElapsed(timer); timer.startedAt = null; timer.paused = true;
    clearInterval(focusClockTick); focusClockTick = null; rerender();
  } else if (button.dataset.v === 'resume' && timer.paused && !timer.saving) {
    timer.startedAt = Date.now(); timer.paused = false; runFocusClock(); rerender();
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
    <header class="focus-estimator-head"><span class="script-kicker">Adivinhe, depois confira</span><h2>Seu relógio de <em>foco</em> <span class="sticker" aria-hidden="true">SEM PRESSA</span></h2><p class="lede">Estime o tempo, acompanhe a tarefa e compare com a realidade. Com algumas sessões, você descobre seu multiplicador pessoal — sem pressão e sem julgamentos.</p></header>
    <div class="focus-estimator-grid"><section class="card focus-clock-card timer-card${running ? ' is-running' : active ? ' is-paused' : ''}" aria-label="Temporizador de foco">${timerPanel}</section>
      <div class="focus-estimator-insights"><div class="focus-estimator-stats"><div class="focus-stat t2"><b class="num">${stats.score == null ? '—' : stats.score}</b><span>precisão média</span></div><div class="focus-stat t5"><b class="num">${focusMultiplierText(stats.multiplier)}</b><span>seu multiplicador</span></div><div class="focus-stat t3"><b class="num">${metrics.length}</b><span>sessões medidas</span></div></div><p class="focus-estimator-trend">${esc(trend)}</p>
        ${card(`Sua cola de <em>tempo</em>`, cheatSheet, { cls: 'focus-cheat-card' })}</div>
    </div>
    <div class="focus-estimator-charts">${card(`Precisão das <em>estimativas</em>`, scoreChart, { cls: 'focus-chart-card' })}${card(`Estimativa <em>vs. realidade</em>`, timeChart, { cls: 'focus-chart-card' })}</div>
    ${card(`Sessões <em>recentes</em>`, recentList, { cls: 'focus-sessions-card' })}
  </section>`;
}
function tabBoxes() {
  const d = today(); const bl = sortBy(items('block').filter(b => b.day === d), b => dget(b, 'start') || ''); const H0 = 6, H1 = 22; const toM = (t) => { const [h, m] = String(t || '0:0').split(':').map(Number); return h * 60 + (m || 0); };
  const now = new Date(); const nowM = now.getHours() * 60 + now.getMinutes();
  return `<div class="okr-bar"><b>${esc(fmtLong(d))}</b>${addBtn('block', 'Bloco de tempo', { cls: 'sm right', preset: { day: d, cat: 'sky', data: { start: '09:00', end: '10:00' } } })}</div>
  <section class="timeline card">${pin()}<div class="tl" style="--rows:${H1 - H0}">${Array.from({ length: H1 - H0 }, (_, i) => `<div class="tl-h"><span>${C.hourLabel(H0 + i)}</span></div>`).join('')}
    ${bl.map(b => { const s = Math.max(H0 * 60, toM(dget(b, 'start'))), e = Math.min(H1 * 60, Math.max(s + 15, toM(dget(b, 'end')))); const color = blockColor(b); return `<button class="tl-b tn-${esc(b.cat || 'sky')}" style="${color ? `--block-color:${color};` : ''}top:${((s - H0 * 60) / ((H1 - H0) * 60) * 100).toFixed(2)}%;height:${((e - s) / ((H1 - H0) * 60) * 100).toFixed(2)}%" data-action="edit" data-id="${esc(b.id)}"><b>${esc(b.title)}</b><small>${esc(hhmm(dget(b, 'start')))}–${esc(hhmm(dget(b, 'end')))}</small></button>`; }).join('')}
    ${nowM >= H0 * 60 && nowM <= H1 * 60 ? `<i class="tl-now" style="top:${((nowM - H0 * 60) / ((H1 - H0) * 60) * 100).toFixed(2)}%" aria-hidden="true"></i>` : ''}</div></section>
  ${C.energyMap().best ? `<p class="small muted evergreen">${icon('lightning')} Seu mapa de energia indica maior concentração por volta das ${C.hourLabel(C.energyMap().best.h)}. Reserve esse horário para seu trabalho mais difícil.</p>` : ''}`;
}
function tabLog() {
  const days = C.lastDays(14); const wk = C.weekOf(); const wkM = C.focusMins(C.sessionsIn(wk, addDays(wk, 6)).filter(s => s.cat !== 'shallow')); const l = sortBy(items('session').filter(s => dget(s, 'focusTimer') !== true), s => s.day + s.created_at, -1);
  const best = [...days].sort((a, b) => C.deepMins(b) - C.deepMins(a))[0];
  return `<div class="tickets">${[['Esta semana', `${(wkM / 60).toFixed(1)} h`, 'c1'], ['Hoje', `${C.deepMins(today())} min`, 'c4'], ['Melhor dia recente', best && C.deepMins(best) ? `${DAYS[parseDay(best).getDay()]} · ${C.deepMins(best)} min` : '—', 'c3'], ['Este ano', `${C.rollup().deep} h`, 'c2']].map(([a, b, t]) => `<div class="ticket ${t}"><span class="kick">${a}</span><b class="num">${b}</b></div>`).join('')}</div>
  ${card(`Trabalho profundo: <em>14 dias</em>`, barChart(days.map(d => ({ label: String(parseDay(d).getDate()), value: C.deepMins(d), tone: 'c1', tip: `${fmtShort(d)}: ${C.deepMins(d)} min` })), { label: 'Minutos de trabalho profundo por dia', h: 220, w: 1000 }))}
  ${card(`O <em>registro</em>`, `<ul class="rows">${l.slice(0, 20).map(s => { const t = s.parent_id && byId(s.parent_id); return `<li><span class="r-t"><button class="link-plain" data-action="edit" data-id="${esc(s.id)}"><b>${esc(s.title)}</b></button><small>${esc(fmtShort(s.day))} · ${esc(SESSION_KINDS[s.cat] || '')}${t ? ` · ${esc(t.title)}` : ''}</small></span><span class="num">${s.num} min</span></li>`; }).join('') || '<li class="small muted">Sessões do temporizador ficam no histórico do estimador; sessões do Pomodoro aparecem aqui.</li>'}</ul>`, { cls: 'lined' })}`;
}
function tabAudit() {
  const a = addDays(today(), -6); const l = sortBy(items('waste').filter(w => w.day >= a), w => w.day, -1); const by = {}; for (const w of l) by[w.cat || 'other'] = (by[w.cat || 'other'] || 0) + (Number(w.num) || 0);
  const waste = C.wasteMins(a, today()); const deep = C.focusMins(C.sessionsIn(a, today()).filter(s => s.cat !== 'shallow'));
  return `<div class="okr-bar">${addBtn('waste', 'Registrar perda de tempo', { cls: 'sm', preset: { day: today(), cat: 'social', num: 20 } })}<span class="small muted">Últimos 7 dias, sem julgamentos.</span></div>
  <div class="tickets">${[['Distrações', `${(waste / 60).toFixed(1)} h`, 'c2'], ['Trabalho profundo', `${(deep / 60).toFixed(1)} h`, 'c1'], ['Proporção', deep ? `${(waste / deep).toFixed(1)} : 1` : '—', 'c3']].map(([x, y, t]) => `<div class="ticket ${t}"><span class="kick">${x}</span><b class="num">${y}</b></div>`).join('')}</div>
  ${twoCol(card(`Onde o tempo <em>escapa</em>`, Object.keys(by).length ? barChart(Object.entries(by).sort((x, y) => y[1] - x[1]).map(([k, v]) => ({ label: (WASTE_KINDS[k] || k).split(/[ ,]/)[0], value: v, tone: 'c2', tip: `${WASTE_KINDS[k] || k}: ${v} min` })), { label: 'Minutos por tipo', h: 180 }) : emptyNote('Nada registrado esta semana.')),
    card(`Troque <em>isso</em>`, `<ul class="rows">${l.map(w => `<li><span class="r-t"><button class="link-plain" data-action="edit" data-id="${esc(w.id)}"><b>${esc(w.title)}</b></button><small>${esc(fmtShort(w.day))} · ${esc(WASTE_KINDS[w.cat] || '')}${dget(w, 'instead') ? ` · alternativa: ${esc(dget(w, 'instead'))}` : ''}</small></span><span class="num">${w.num} min</span></li>`).join('') || '<li class="small muted">Registre quando perceber.</li>'}</ul>`, { cls: 'lined' }))}`;
}
ACTIONS['energy'] = async (b) => { const h = b.dataset.h; const d = today(); const all = { ...(D().energy || {}) }; const day = { ...(all[d] || {}) }; const v = ((Number(day[h]) || 0) % 5) + 1; day[h] = v; all[d] = day; await saveData({ energy: all }); rerender(); };
function tabEnergy() {
  const map = C.energyMap(28); const t = C.energyOn(today()); const days = C.lastDays(7);
  return `${card(`Como está sua <em>energia</em> agora?`, `<p class="small muted">Toque em um horário para avaliá-lo de 1 a 5. Toque novamente para alterar. Depois de alguns dias, o padrão aparecerá.</p><div class="en-row">${C.ENERGY_HOURS.map(h => `<button class="en e${Number(t[h]) || 0}" data-action="energy" data-h="${h}" aria-label="${C.hourLabel(h)}: ${t[h] ? `${t[h]} de 5` : 'não avaliado'}"><b>${t[h] || ''}</b><small>${C.hourLabel(h)}</small></button>`).join('')}</div>`, { pin: true })}
  ${card(`Seu mapa de <em>energia</em>`, `<div class="en-grid" role="img" aria-label="Energia por horário, últimos 7 dias"><span></span>${C.ENERGY_HOURS.map(h => `<b>${h % 3 === 0 ? C.hourLabel(h) : ''}</b>`).join('')}${days.map(d => `<b>${DAYS[parseDay(d).getDay()]}</b>${C.ENERGY_HOURS.map(h => `<i class="e${Number(C.energyOn(d)[h]) || 0}" data-tip="${esc(`${fmtShort(d)} ${C.hourLabel(h)}: ${C.energyOn(d)[h] || '—'}`)}"></i>`).join('')}`).join('')}</div>
    <div class="en-avg">${map.hours.map(x => `<span style="--v:${(x.avg || 0) / 5}" data-tip="${esc(`${C.hourLabel(x.h)}: ${x.avg ? x.avg.toFixed(1) : '—'} em média`)}"><i></i><small>${x.h % 3 === 0 ? C.hourLabel(x.h) : ''}</small></span>`).join('')}</div>
    ${map.best ? `<p class="callout">${icon('lightning')}<span>Seu pico ocorre por volta das <b>${C.hourLabel(map.best.h)}</b>. Reserve esse período para trabalho profundo e use os momentos de queda para tarefas administrativas.</span></p>` : ''}`)}`;
}
function viewFocus(r) {
  const tab = pickTab(FTABS, r.tab);
  const actions = tab === 'log' ? addBtn('session', 'Registrar sessão', { cls: 'sm ghost', preset: { day: today(), cat: 'deep', num: 60 } }) : '';
  return `${hubHead(14, 'Proteja Suas Horas', 'Trabalho Profundo e <em>Blocos de Tempo</em>', 'Concentre-se em Pomodoros, organize o dia em blocos, veja para onde o tempo realmente vai e descubra quando você trabalha melhor.', actions)}${folderTabs('focus', FTABS, tab)}<div class="tab-body">${{ timer: tabTimer, estimate: tabFocusEstimator, boxes: tabBoxes, log: tabLog, audit: tabAudit, energy: tabEnergy }[tab]()}</div>`;
}

export const VIEWS_VAULT = { knowledge: viewKnowledge, focus: viewFocus };
