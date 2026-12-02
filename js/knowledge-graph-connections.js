export const KNOWLEDGE_CONNECTION_DEFAULTS = Object.freeze({
  format: 'straight',
  style: 'solid',
  direction: 'none',
  width: 1.5,
  opacity: 80,
  color: '#9C75B7',
  curvature: 0.35,
  arrowSize: 8,
  dashSpacing: 6,
  highlight: 2,
  weight: 1,
  autoWeight: false,
  weightLinked: false,
});

export const KNOWLEDGE_CONNECTION_FORMATS = Object.freeze([
  'straight', 'smooth', 'bezier', 'orthogonal', 'angular', 'wavy',
]);
export const KNOWLEDGE_CONNECTION_STYLES = Object.freeze([
  'solid', 'dashed', 'dotted', 'dash-dot', 'double',
]);
export const KNOWLEDGE_CONNECTION_DIRECTIONS = Object.freeze([
  'none', 'forward', 'both',
]);

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const numericRanges = Object.freeze({
  width: [0.5, 5],
  opacity: [10, 100],
  curvature: [0, 1],
  arrowSize: [4, 20],
  dashSpacing: [2, 20],
  highlight: [1, 4],
  weight: [1, 5],
});

function normalizeLayer(value = {}) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const layer = {};
  for (const [field, [min, max]] of Object.entries(numericRanges)) {
    if (!Object.hasOwn(value, field)) continue;
    const number = Number(value[field]);
    layer[field] = clamp(Number.isFinite(number) ? number : KNOWLEDGE_CONNECTION_DEFAULTS[field], min, max);
  }
  for (const [field, allowed] of [
    ['format', KNOWLEDGE_CONNECTION_FORMATS],
    ['style', KNOWLEDGE_CONNECTION_STYLES],
    ['direction', KNOWLEDGE_CONNECTION_DIRECTIONS],
  ]) {
    if (Object.hasOwn(value, field)) layer[field] = allowed.includes(value[field]) ? value[field] : KNOWLEDGE_CONNECTION_DEFAULTS[field];
  }
  if (Object.hasOwn(value, 'color')) {
    if (typeof value.color === 'string' && /^#[\da-f]{6}$/i.test(value.color)) layer.color = value.color;
  }
  for (const field of ['autoWeight', 'weightLinked']) {
    if (Object.hasOwn(value, field)) layer[field] = value[field] === true;
  }
  if (Object.hasOwn(value, 'deleted')) layer.deleted = value.deleted === true;
  return layer;
}

export function normalizeKnowledgeConnectionConfig(value = {}) {
  const config = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const byType = {};
  const byEdge = {};
  for (const [key, settings] of Object.entries(config.byType || {})) {
    if (['tag', 'wikilink'].includes(key)) byType[key] = normalizeLayer(settings);
  }
  for (const [key, settings] of Object.entries(config.byEdge || {})) {
    if (key.length <= 2048) byEdge[key] = normalizeLayer(settings);
  }
  return {
    global: { ...KNOWLEDGE_CONNECTION_DEFAULTS, ...normalizeLayer(config.global) },
    byType,
    byEdge,
  };
}

export function knowledgeConnectionKey(edge) {
  return `${edge.a}|${edge.b}|${edge.type}`;
}

export function connectionEndpoints(from, to, fromRadius = 0, toRadius = 0, format = 'straight') {
  const dx = to.x - from.x, dy = to.y - from.y;
  const distance = Math.max(1, Math.hypot(dx, dy));
  const unitX = dx / distance, unitY = dy / distance;
  const maxInset = Math.max(0, (distance - 2) / 2);
  const startRadius = Math.min(Math.max(0, Number.isFinite(fromRadius) ? fromRadius : 0) + 1, maxInset);
  const endRadius = Math.min(Math.max(0, Number.isFinite(toRadius) ? toRadius : 0) + 1, maxInset);
  if (format === 'orthogonal') {
    if (Math.abs(dx) >= Math.abs(dy)) {
      return {
        from: { x: from.x + Math.sign(dx || 1) * startRadius, y: from.y },
        to: { x: to.x - Math.sign(dx || 1) * endRadius, y: to.y },
      };
    }
    return {
      from: { x: from.x, y: from.y + Math.sign(dy || 1) * startRadius },
      to: { x: to.x, y: to.y - Math.sign(dy || 1) * endRadius },
    };
  }
  const startInset = startRadius;
  const endInset = endRadius;
  return {
    from: { x: from.x + unitX * startInset, y: from.y + unitY * startInset },
    to: { x: to.x - unitX * endInset, y: to.y - unitY * endInset },
  };
}

export function resolveKnowledgeConnection(config, edge) {
  const normalized = config?.global && config?.byType && config?.byEdge
    ? config
    : normalizeKnowledgeConnectionConfig(config);
  const key = knowledgeConnectionKey(edge);
  return {
    ...normalized.global,
    ...(normalized.byType[edge.type] || {}),
    ...(normalized.byEdge[key] || {}),
  };
}

export function updateKnowledgeConnectionConfig(config, scope, target, field, value) {
  const normalized = normalizeKnowledgeConnectionConfig(config);
  const next = {
    ...normalized,
    byType: { ...normalized.byType },
    byEdge: { ...normalized.byEdge },
  };
  if (scope === 'global') next.global = { ...next.global, [field]: value };
  else if (scope === 'type' && ['tag', 'wikilink'].includes(target)) {
    next.byType[target] = { ...(next.byType[target] || {}), [field]: value };
  } else if (scope === 'edge' && target) {
    next.byEdge[target] = { ...(next.byEdge[target] || {}), [field]: value };
  }
  return normalizeKnowledgeConnectionConfig(next);
}

export function connectionPath(from, to, settings, offset = 0) {
  const dx = to.x - from.x, dy = to.y - from.y;
  const length = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / length, ny = dx / length;
  const point = (x, y) => [x + nx * offset, y + ny * offset];
  const fmt = number => Number(number.toFixed(2));
  const [x1, y1] = point(from.x, from.y);
  const [x2, y2] = point(to.x, to.y);
  const middleX = (from.x + to.x) / 2, middleY = (from.y + to.y) / 2;
  const bend = length * settings.curvature;
  if (settings.format === 'straight') return `M${fmt(x1)} ${fmt(y1)} L${fmt(x2)} ${fmt(y2)}`;
  if (settings.format === 'smooth') {
    const [cx, cy] = point(middleX + nx * bend * 0.45, middleY + ny * bend * 0.45);
    return `M${fmt(x1)} ${fmt(y1)} Q${fmt(cx)} ${fmt(cy)} ${fmt(x2)} ${fmt(y2)}`;
  }
  if (settings.format === 'bezier') {
    const [c1x, c1y] = point(from.x + dx / 3 + nx * bend, from.y + dy / 3 + ny * bend);
    const [c2x, c2y] = point(from.x + dx * 2 / 3 + nx * bend, from.y + dy * 2 / 3 + ny * bend);
    return `M${fmt(x1)} ${fmt(y1)} C${fmt(c1x)} ${fmt(c1y)} ${fmt(c2x)} ${fmt(c2y)} ${fmt(x2)} ${fmt(y2)}`;
  }
  if (settings.format === 'orthogonal') {
    const cornerX = (from.x + to.x) / 2;
    const [cx1, cy1] = point(cornerX, from.y);
    const [cx2, cy2] = point(cornerX, to.y);
    return `M${fmt(x1)} ${fmt(y1)} L${fmt(cx1)} ${fmt(cy1)} L${fmt(cx2)} ${fmt(cy2)} L${fmt(x2)} ${fmt(y2)}`;
  }
  if (settings.format === 'angular') {
    const [cx, cy] = point(middleX + nx * bend * 0.6, middleY + ny * bend * 0.6);
    return `M${fmt(x1)} ${fmt(y1)} L${fmt(cx)} ${fmt(cy)} L${fmt(x2)} ${fmt(y2)}`;
  }
  const amplitude = Math.min(20, Math.max(2, length * 0.035 * settings.curvature));
  const points = [];
  for (let index = 0; index <= 16; index++) {
    const progress = index / 16;
    const wave = Math.sin(progress * Math.PI * 6) * amplitude;
    points.push(point(from.x + dx * progress + nx * wave, from.y + dy * progress + ny * wave));
  }
  return points.map(([x, y], index) => `${index ? 'L' : 'M'}${fmt(x)} ${fmt(y)}`).join(' ');
}

export function weightedConnectionStyle(settings) {
  const weightRatio = (settings.weight - 1) / 4;
  return {
    width: settings.width * (settings.autoWeight ? 0.55 + weightRatio * 0.9 : 1),
    opacity: settings.opacity / 100 * (settings.autoWeight ? 0.48 + weightRatio * 0.52 : 1),
  };
}

export function knowledgeConnectionForceWeight(settings) {
  return settings.weightLinked ? settings.weight / 3 : 1;
}
