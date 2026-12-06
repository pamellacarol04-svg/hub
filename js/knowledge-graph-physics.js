export const KNOWLEDGE_PHYSICS_PRESETS = Object.freeze({
  compact: Object.freeze({
    centerForce: 0.27,
    repelForce: 8,
    linkForce: 0.45,
    linkDistance: 53.6,
    collisionPadding: 10,
    velocityDecay: 0.45,
    alphaDecay: 0.0055,
    simulationIntensity: 1,
    repelDistanceMax: 1707.5,
  }),
  balanced: Object.freeze({
    centerForce: 0.24,
    repelForce: 13,
    linkForce: 0.35,
    linkDistance: 76,
    collisionPadding: 12.5,
    velocityDecay: 0.45,
    alphaDecay: 0.0055,
    simulationIntensity: 1,
    repelDistanceMax: 1707.5,
  }),
  expanded: Object.freeze({
    centerForce: 0.21,
    repelForce: 18,
    linkForce: 0.3,
    linkDistance: 118,
    collisionPadding: 17.5,
    velocityDecay: 0.45,
    alphaDecay: 0.0055,
    simulationIntensity: 1,
    repelDistanceMax: 2000,
  }),
});

export const KNOWLEDGE_PHYSICS_DEFAULTS = KNOWLEDGE_PHYSICS_PRESETS.balanced;

export const KNOWLEDGE_PHYSICS_RANGES = Object.freeze({
  centerForce: [0, 1],
  repelForce: [0, 20],
  linkForce: [0, 1],
  linkDistance: [0, 500],
  collisionPadding: [0, 40],
  velocityDecay: [0, 1],
  alphaDecay: [0.001, 0.1],
  simulationIntensity: [0, 1],
  repelDistanceMax: [100, 2000],
});

export const KNOWLEDGE_MAP_WIDTH = 1150;
export const KNOWLEDGE_MAP_HEIGHT = 800;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const defaultBounds = () => ({ minX: 0, maxX: KNOWLEDGE_MAP_WIDTH, minY: 0, maxY: KNOWLEDGE_MAP_HEIGHT });

export function normalizeKnowledgePhysics(values = {}) {
  return Object.fromEntries(Object.entries(KNOWLEDGE_PHYSICS_RANGES).map(([key, [min, max]]) => {
    const value = Number(values[key] ?? KNOWLEDGE_PHYSICS_DEFAULTS[key]);
    return [key, clamp(Number.isFinite(value) ? value : KNOWLEDGE_PHYSICS_DEFAULTS[key], min, max)];
  }));
}

export function getKnowledgePhysicsPreset(values = {}) {
  const settings = normalizeKnowledgePhysics(values);
  return Object.entries(KNOWLEDGE_PHYSICS_PRESETS).find(([, preset]) =>
    Object.keys(KNOWLEDGE_PHYSICS_RANGES).every(key => Math.abs(settings[key] - preset[key]) < 1e-9)
  )?.[0] || 'custom';
}

export function createKnowledgeSimulation(nodes, edges, params, previous = null) {
  const settings = normalizeKnowledgePhysics(params);
  const previousNodes = new Map((previous?.nodes || []).map(node => [node.id, node]));
  const count = Math.max(1, nodes.length);
  const graphNodes = nodes.map((node, index) => {
    const old = previousNodes.get(node.id);
    const saved = node.position;
    const angle = index * 2.399963229728653;
    const radius = 30 + 230 * Math.sqrt((index + 1) / count);
    const point = old || saved || {
      x: KNOWLEDGE_MAP_WIDTH / 2 + Math.cos(angle) * radius,
      y: KNOWLEDGE_MAP_HEIGHT / 2 + Math.sin(angle) * radius,
    };
    return {
      id: node.id,
      x: Number.isFinite(point.x) ? point.x : KNOWLEDGE_MAP_WIDTH / 2,
      y: Number.isFinite(point.y) ? point.y : KNOWLEDGE_MAP_HEIGHT / 2,
      vx: old?.vx || 0,
      vy: old?.vy || 0,
      radius: node.radius,
      fixed: Boolean(node.fixed),
      manuallyFixed: Boolean(node.fixed),
      degree: node.degree,
    };
  });
  const indexById = new Map(graphNodes.map((node, index) => [node.id, index]));
  const links = edges.map(edge => ({
    source: indexById.get(edge.a),
    target: indexById.get(edge.b),
    weight: Number.isFinite(Number(edge.weight)) ? Number(edge.weight) : 1,
    key: edge.key,
    type: edge.type,
  })).filter(link => link.source != null && link.target != null);
  const previousNodeIds = new Set((previous?.nodes || []).map(node => node.id));
  const sameNodes = previousNodeIds.size === graphNodes.length && graphNodes.every(node => previousNodeIds.has(node.id));
  const linkKey = link => link.key || `${graphNodes[link.source].id}|${graphNodes[link.target].id}|${link.type || ''}`;
  const previousLinkKeys = new Set((previous?.links || []).map(link => linkKey(link)));
  const sameLinks = sameNodes && previousLinkKeys.size === links.length && links.every(link => previousLinkKeys.has(linkKey(link)));
  const bounds = graphNodes.reduce((current, node) => ({
    minX: Math.min(current.minX, node.x - node.radius),
    maxX: Math.max(current.maxX, node.x + node.radius),
    minY: Math.min(current.minY, node.y - node.radius),
    maxY: Math.max(current.maxY, node.y + node.radius),
  }), defaultBounds());
  return {
    nodes: graphNodes,
    links,
    params: settings,
    alpha: sameLinks ? previous.alpha : settings.simulationIntensity,
    draggingId: null,
    bounds: previous?.bounds || bounds,
  };
}

export function addKnowledgeSimulationNodes(state, nodes, edges = []) {
  if (!state) return false;
  const indexById = new Map(state.nodes.map((node, index) => [node.id, index]));
  let changed = false;
  for (const node of nodes) {
    if (indexById.has(node.id)) continue;
    const linkedNodes = edges
      .filter(edge => (edge.a === node.id && indexById.has(edge.b)) || (edge.b === node.id && indexById.has(edge.a)))
      .map(edge => state.nodes[indexById.get(edge.a === node.id ? edge.b : edge.a)]);
    const anchors = linkedNodes.length ? linkedNodes : state.nodes;
    const centroid = anchors.length
      ? anchors.reduce((point, anchor) => ({ x: point.x + anchor.x / anchors.length, y: point.y + anchor.y / anchors.length }), { x: 0, y: 0 })
      : { x: KNOWLEDGE_MAP_WIDTH / 2, y: KNOWLEDGE_MAP_HEIGHT / 2 };
    const position = Number.isFinite(node.position?.x) && Number.isFinite(node.position?.y) ? node.position : centroid;
    const radius = Number.isFinite(node.radius) ? node.radius : 4;
    const index = state.nodes.length;
    state.nodes.push({
      id: node.id,
      x: position.x,
      y: position.y,
      vx: 0,
      vy: 0,
      radius,
      fixed: Boolean(node.fixed),
      manuallyFixed: Boolean(node.fixed),
      degree: node.degree || 0,
    });
    indexById.set(node.id, index);
    state.bounds = {
      minX: Math.min(state.bounds.minX, position.x - radius),
      maxX: Math.max(state.bounds.maxX, position.x + radius),
      minY: Math.min(state.bounds.minY, position.y - radius),
      maxY: Math.max(state.bounds.maxY, position.y + radius),
    };
    changed = true;
  }

  const linkKey = edge => edge.key || `${edge.a}|${edge.b}|${edge.type || ''}`;
  const existingLinks = new Set(state.links.map(link =>
    link.key || `${state.nodes[link.source].id}|${state.nodes[link.target].id}|${link.type || ''}`));
  for (const edge of edges) {
    const source = indexById.get(edge.a), target = indexById.get(edge.b), key = linkKey(edge);
    if (source == null || target == null || existingLinks.has(key)) continue;
    state.links.push({
      source,
      target,
      weight: Number.isFinite(Number(edge.weight)) ? Number(edge.weight) : 1,
      key,
      type: edge.type,
    });
    existingLinks.add(key);
    changed = true;
  }
  if (changed) state.alpha = Math.max(state.alpha, state.params.simulationIntensity);
  return changed;
}

export function setKnowledgeSimulationBounds(state, bounds) {
  if (!state || !bounds) return false;
  const { minX, maxX, minY, maxY } = bounds;
  if (![minX, maxX, minY, maxY].every(Number.isFinite) || maxX <= minX || maxY <= minY) return false;
  state.bounds = {
    minX: Math.min(state.bounds?.minX ?? 0, 0, minX),
    maxX: Math.max(state.bounds?.maxX ?? KNOWLEDGE_MAP_WIDTH, KNOWLEDGE_MAP_WIDTH, maxX),
    minY: Math.min(state.bounds?.minY ?? 0, 0, minY),
    maxY: Math.max(state.bounds?.maxY ?? KNOWLEDGE_MAP_HEIGHT, KNOWLEDGE_MAP_HEIGHT, maxY),
  };
  return true;
}

export function stepKnowledgeSimulation(state) {
  if (state.alpha < 0.012 || !state.nodes.length) {
    state.alpha = 0;
    return false;
  }
  const { nodes, links, params, alpha } = state;
  const forces = nodes.map(() => ({ x: 0, y: 0 }));
  const degrees = nodes.map(() => 0);
  for (const link of links) {
    const { source, target } = link;
    degrees[source] += 1;
    degrees[target] += 1;
  }

  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i];
    forces[i].x += (KNOWLEDGE_MAP_WIDTH / 2 - a.x) * params.centerForce * 0.00055;
    forces[i].y += (KNOWLEDGE_MAP_HEIGHT / 2 - a.y) * params.centerForce * 0.00055;
    for (let j = i + 1; j < nodes.length; j++) {
      const b = nodes[j];
      let dx = a.x - b.x, dy = a.y - b.y;
      let distanceSquared = dx * dx + dy * dy;
      if (distanceSquared < 0.01) {
        const angle = ((i + 1) * 2.399963229728653 + j) % (Math.PI * 2);
        dx = Math.cos(angle) * 0.1;
        dy = Math.sin(angle) * 0.1;
        distanceSquared = 0.01;
      }
      const distance = Math.sqrt(distanceSquared);
      if (distance <= params.repelDistanceMax) {
        const repel = params.repelForce * 2.1 / distanceSquared;
        forces[i].x += dx * repel;
        forces[i].y += dy * repel;
        forces[j].x -= dx * repel;
        forces[j].y -= dy * repel;
      }

      const collisionDistance = a.radius + b.radius + params.collisionPadding;
      if (distance < collisionDistance) {
        const collision = (collisionDistance - distance) * 0.22 / distance;
        forces[i].x += dx * collision;
        forces[i].y += dy * collision;
        forces[j].x -= dx * collision;
        forces[j].y -= dy * collision;
      }
    }
  }

  for (const link of links) {
    const { source, target } = link;
    const a = nodes[source], b = nodes[target];
    let dx = b.x - a.x, dy = b.y - a.y;
    const distance = Math.max(0.1, Math.hypot(dx, dy));
    const degreeScale = 2 / Math.max(2, degrees[source] + degrees[target]);
    const spring = (distance - params.linkDistance) * params.linkForce * 0.018 * degreeScale * link.weight;
    dx /= distance;
    dy /= distance;
    forces[source].x += dx * spring;
    forces[source].y += dy * spring;
    forces[target].x -= dx * spring;
    forces[target].y -= dy * spring;
  }

  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    if (node.fixed) {
      node.vx = 0;
      node.vy = 0;
      continue;
    }
    const velocityRetention = 1 - params.velocityDecay;
    node.vx = clamp((node.vx + forces[i].x * alpha) * velocityRetention, -14, 14);
    node.vy = clamp((node.vy + forces[i].y * alpha) * velocityRetention, -14, 14);
    node.x = clamp(node.x + node.vx, state.bounds.minX + node.radius, state.bounds.maxX - node.radius);
    node.y = clamp(node.y + node.vy, state.bounds.minY + node.radius, state.bounds.maxY - node.radius);
  }
  state.alpha *= 1 - params.alphaDecay;
  return state.alpha >= 0.012;
}

export function reheatKnowledgeSimulation(state) {
  if (!state?.nodes.length || !state.params?.simulationIntensity) return false;
  const movableNodes = state.nodes.filter(node => !node.fixed);
  if (!movableNodes.length) return false;
  for (const node of movableNodes) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 8 + Math.random() * 6;
    node.vx = Math.cos(angle) * speed;
    node.vy = Math.sin(angle) * speed;
  }
  state.alpha = state.params.simulationIntensity;
  return true;
}

export function pinKnowledgeNode(state, id, fixed) {
  const node = state?.nodes.find(candidate => candidate.id === id);
  if (!node) return null;
  node.manuallyFixed = Boolean(fixed);
  node.fixed = node.manuallyFixed || state.draggingId === id;
  if (!node.fixed) state.alpha = state.params.simulationIntensity;
  return { x: node.x, y: node.y, fixed: node.manuallyFixed };
}

export function dragKnowledgeNode(state, id, point) {
  const node = state?.nodes.find(candidate => candidate.id === id);
  if (!node) return false;
  state.draggingId = id;
  node.fixed = true;
  node.x = clamp(point.x, state.bounds.minX + node.radius, state.bounds.maxX - node.radius);
  node.y = clamp(point.y, state.bounds.minY + node.radius, state.bounds.maxY - node.radius);
  node.vx = 0;
  node.vy = 0;
  state.alpha = state.params.simulationIntensity;
  return true;
}

export function releaseKnowledgeNode(state, id) {
  const node = state?.nodes.find(candidate => candidate.id === id);
  if (!node) return null;
  state.draggingId = null;
  node.fixed = node.manuallyFixed;
  state.alpha = state.params.simulationIntensity;
  return { x: node.x, y: node.y, fixed: node.manuallyFixed };
}
