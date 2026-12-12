import assert from 'node:assert/strict';
import test from 'node:test';

globalThis.location = { hash: '#/learn?tab=map', pathname: '/', search: '?demo=1' };
const { ACTIONS, BINDS, FORMS, S, hooks } = await import('../js/core.js');
const { db } = await import('../js/data.js');
const { DEFS } = await import('../js/kinds.js');
const { addKnowledgeSimulationNodes, createKnowledgeSimulation, dragKnowledgeNode, getKnowledgePhysicsPreset, KNOWLEDGE_PHYSICS_DEFAULTS, KNOWLEDGE_PHYSICS_PRESETS, normalizeKnowledgePhysics, pinKnowledgeNode, reheatKnowledgeSimulation, releaseKnowledgeNode, setKnowledgeSimulationBounds, stepKnowledgeSimulation } = await import('../js/knowledge-graph-physics.js');
const { connectionEndpoints, connectionPath, knowledgeConnectionForceWeight, KNOWLEDGE_CONNECTION_DEFAULTS, normalizeKnowledgeConnectionConfig, resolveKnowledgeConnection, updateKnowledgeConnectionConfig, weightedConnectionStyle } = await import('../js/knowledge-graph-connections.js');
const originalDocument = globalThis.document;
const documentListeners = [];
globalThis.document = { addEventListener: (type, listener, options) => documentListeners.push({ type, listener, options }) };
const { VIEWS_VAULT } = await import('../js/views/mindvault.js');
if (originalDocument === undefined) delete globalThis.document;
else globalThis.document = originalDocument;

const notes = [
  { id: 'zettel-cell', kind: 'zettel', title: 'Célula', body: 'Unidade básica.', data: { tags: ['biologia', 'estudo'] } },
  { id: 'zettel-bio', kind: 'zettel', title: 'Biologia', body: 'Estuda a [[Célula]].', data: { tags: ['biologia'] } },
  { id: 'clip-book', kind: 'clip', title: 'Artigo de estudo', body: 'Uma referência salva.', cat: 'article', data: { tags: ['biologia'] } },
];

test('knowledge vault adds a map tab with real note nodes and confirmed relationships', () => {
  const originalItems = S.items;
  const originalUi = S.ui;
  S.items = notes;
  S.ui = {};
  try {
    const html = VIEWS_VAULT.knowledge({ tab: 'map', params: new URLSearchParams() });
    assert.match(html, /href="#\/learn\?tab=map" class="ftab" aria-current="page"><svg/);
    assert.doesNotMatch(html, /Knowledge <em>Graph<\/em>/);
    assert.match(html, /Pesquisar conhecimento/);
    assert.match(html, /<h3>Etiquetas<\/h3>/);
    assert.match(html, /Filtros/);
    assert.match(html, /aria-label="Grafo com 5 nós e 8 conexões"/);
    assert.match(html, /class="knowledge-edge wikilink"/);
    assert.match(html, /class="knowledge-edge tag"/);
    assert.match(html, /data-id="knowledge-tag:biologia" data-x="[^"]+" data-y="[^"]+" data-is-tag="true"/);
    assert.match(html, /Etiqueta #biologia/);
    assert.match(html, /<details class="knowledge-map-panel knowledge-map-connections-settings"><summary><h3>Conexões<\/h3><\/summary>/);
    assert.doesNotMatch(html, /data-connection-field="format"|aria-label="Intensidade da curvatura"/);
    assert.match(html, /Traço e ponto/);
    assert.match(html, /Vincular peso à força física/);
    assert.match(html, /<label class="knowledge-map-connection-control" hidden><span>Tamanho das setas<\/span>/);
    assert.match(html, /<label class="knowledge-map-connection-control" hidden><span>Espaçamento dos tracejados<\/span>/);
    assert.match(html, /data-action="knowledge-map-edge"/);
    assert.match(html, /Intensidade 1\/5/);
    assert.match(html, /data-id="zettel-cell"/);
    assert.match(html, /Artigo de estudo/);
    assert.match(html, /Nó selecionado/);
    assert.match(html, /Grafo global/);
    assert.match(html, /Grafo local/);
    assert.match(html, /Força central/);
    assert.match(html, /Força de repulsão/);
    assert.match(html, /Força dos links/);
    assert.match(html, /Distância dos links/);
    assert.match(html, /Restaurar padrão/);

    S.ui.kmapSearch = 'unidade';
    const searched = VIEWS_VAULT.knowledge({ tab: 'map', params: new URLSearchParams() });
    assert.match(searched, /knowledge-node is-search-dimmed/);
    assert.match(searched, /1 resultados para “unidade”/);

    S.items = [...notes, { id: 'zettel-new', kind: 'zettel', title: 'Neuroplasticidade', body: 'Uma nota recente.', data: { tags: ['neuroplasticidade'] } }];
    const updated = VIEWS_VAULT.knowledge({ tab: 'map', params: new URLSearchParams() });
    assert.match(updated, /data-id="knowledge-tag:neuroplasticidade" data-x="[^"]+" data-y="[^"]+" data-is-tag="true"/);
    assert.match(updated, /data-from="knowledge-tag:neuroplasticidade" data-to="zettel-new"/);
    assert.match(updated, /Relação por etiqueta · #neuroplasticidade ↔ Neuroplasticidade · Intensidade 1\/5/);
  } finally {
    S.items = originalItems;
    S.ui = originalUi;
  }
});

test('knowledge tag manager lists attached and standalone tags with item links and color controls', () => {
  const originalItems = S.items;
  const originalSettings = S.settings;
  const originalUi = S.ui;
  S.items = [
    { id: 'zettel-manager', kind: 'zettel', title: 'Nota sobre biologia', body: '', data: { tags: ['biologia'] } },
    { id: 'flash-manager', kind: 'flash', title: 'Conceito de célula', body: '', data: { tags: ['biologia'] } },
  ];
  S.settings = { ...originalSettings, data: { ...(originalSettings.data || {}), knowledgeTags: ['solta'] } };
  S.ui = {};
  try {
    const html = VIEWS_VAULT.knowledge({ tab: 'tags', params: new URLSearchParams() });
    assert.match(html, /Gestão de etiquetas/);
    assert.doesNotMatch(html, /Capturar nota|data-action="quick" data-v="note"/);
    assert.match(html, /group=ungrouped/);
    const folder = VIEWS_VAULT.knowledge({ tab: 'tags', params: new URLSearchParams('group=ungrouped') });
    assert.match(folder, /data-form="knowledge-tag-create"/);
    assert.match(folder, /tag=solta/);
    const detail = VIEWS_VAULT.knowledge({ tab: 'tags', params: new URLSearchParams('group=ungrouped&tag=biologia') });
    assert.match(detail, /<h1>#biologia<\/h1>/);
    assert.match(html, /data-bind="knowledge-tag-search"/);
    assert.match(folder, /<strong>#biologia<\/strong>/);
    assert.match(detail, /data-action="knowledge-tag-open" data-id="zettel-manager"/);
    assert.match(detail, /data-action="knowledge-tag-open" data-id="flash-manager"/);
    assert.match(detail, /data-bind="knowledge-tag-manager-color"/);

    const map = VIEWS_VAULT.knowledge({ tab: 'map', params: new URLSearchParams() });
    assert.match(map, /data-id="knowledge-tag:solta"/);
  } finally {
    S.items = originalItems;
    S.settings = originalSettings;
    S.ui = originalUi;
  }
});

test('knowledge tag manager creates standalone tags and renames or removes tags across items', async () => {
  const originalHash = location.hash;
  const originalItems = S.items;
  const originalSettings = S.settings;
  const originalUi = S.ui;
  const originalSave = db.save;
  const originalSaveSettings = db.saveSettings;
  const originalRerender = hooks.rerender;
  const originalDocument = globalThis.document;
  const originalLocalStorage = globalThis.localStorage;
  const originalSetTimeout = globalThis.setTimeout;
  const stored = new Map([
    ['hub-knowledge-map-tag-colors-v1', JSON.stringify({ 'tag:antiga': '#123456' })],
    ['hub-knowledge-map-tag-positions-v1', JSON.stringify({ 'knowledge-tag:antiga': { x: 120, y: 80 } })],
  ]);
  const toasts = [];
  const toastContainer = { appendChild: element => toasts.push(element) };
  globalThis.document = {
    createElement: () => ({ className: '', innerHTML: '', remove() {} }),
    querySelector: selector => selector === '#toasts' ? toastContainer : null,
  };
  globalThis.localStorage = {
    getItem: key => stored.get(key) ?? null,
    setItem: (key, value) => stored.set(key, value),
  };
  globalThis.setTimeout = () => 0;
  S.items = [
    { id: 'zettel-rename', kind: 'zettel', title: 'Nota', data: { tags: ['antiga'] } },
    { id: 'flash-rename', kind: 'flash', title: 'Cartão', data: { tags: ['antiga'] } },
  ];
  S.settings = { ...originalSettings, data: { ...(originalSettings.data || {}), knowledgeTags: ['antiga', 'independente'] } };
  S.ui = { kmapCategory: 'tag:antiga', kmapSelected: 'knowledge-tag:antiga' };
  db.save = async (_table, row) => ({ ...row });
  db.saveSettings = async patch => patch;
  hooks.rerender = () => {};

  try {
    await FORMS['knowledge-tag-create']({ dataset: { group: 'ungrouped' }, elements: { tag: { value: 'Etiqueta solta' } } });
    assert.ok(S.settings.data.knowledgeTags.includes('etiqueta solta'));
    const connect = (tag, value) => FORMS['kt-connect']({ dataset: { tag }, elements: { targetTag: { value } } });
    await connect('antiga', 'antiga');
    await connect('antiga', 'independente');
    await connect('independente', 'antiga');
    assert.deepEqual(S.settings.data.knowledgeTagLinks, [['antiga', 'independente']]);
    const detail = VIEWS_VAULT.knowledge({ tab: 'tags', params: new URLSearchParams('group=ungrouped&tag=independente') });
    assert.match(detail, /Desconectar #antiga e #independente/);
    S.ui.kmapCategory = '';
    const graph = VIEWS_VAULT.knowledge({ tab: 'map', params: new URLSearchParams() });
    assert.match(graph, /Conexão direta entre etiquetas/);
    S.ui.kmapCategory = 'tag:antiga';
    await ACTIONS['kt-disconnect']({ dataset: { a: 'independente', b: 'antiga' } });
    assert.deepEqual(S.settings.data.knowledgeTagLinks, []);
    await connect('antiga', 'independente');

    await FORMS['knowledge-tag-rename']({ dataset: { group: 'ungrouped', tag: 'antiga' }, elements: { tag: { value: 'INDEPENDENTE' } } });
    assert.match(toasts.at(-1).innerHTML, /Essa etiqueta já existe/);
    assert.deepEqual(S.items.map(item => item.data.tags), [['antiga'], ['antiga']]);
    assert.equal(S.ui.kmapSelected, 'knowledge-tag:antiga');

    await FORMS['knowledge-tag-rename']({ dataset: { group: 'ungrouped', tag: 'antiga' }, elements: { tag: { value: 'NOVA' } } });
    assert.deepEqual(S.items[0].data.tags, ['nova']);
    assert.deepEqual(S.items[1].data.tags, ['nova']);
    assert.deepEqual(S.settings.data.knowledgeTags, ['etiqueta solta', 'independente', 'nova']);
    assert.deepEqual(S.settings.data.knowledgeTagLinks, [['nova', 'independente']]);
    assert.equal(S.ui.kmapCategory, 'tag:nova');
    assert.equal(S.ui.kmapSelected, 'knowledge-tag:nova');
    assert.equal(JSON.parse(stored.get('hub-knowledge-map-tag-colors-v1'))['tag:nova'], '#123456');
    assert.deepEqual(JSON.parse(stored.get('hub-knowledge-map-tag-positions-v1'))['knowledge-tag:nova'], { x: 120, y: 80 });

    const button = { dataset: { group: 'ungrouped', tag: 'nova' }, innerHTML: 'Remover', isConnected: false };
    ACTIONS['knowledge-tag-delete'](button);
    await ACTIONS['knowledge-tag-delete'](button);
    assert.deepEqual(S.items[0].data.tags, []);
    assert.deepEqual(S.items[1].data.tags, []);
    assert.deepEqual(S.settings.data.knowledgeTagLinks, []);
    assert.deepEqual(S.settings.data.knowledgeTags, ['etiqueta solta', 'independente']);
    assert.equal(S.ui.kmapCategory, '');
    assert.equal(S.ui.kmapSelected, null);
    assert.equal(JSON.parse(stored.get('hub-knowledge-map-tag-colors-v1'))['tag:nova'], undefined);
    assert.equal(JSON.parse(stored.get('hub-knowledge-map-tag-positions-v1'))['knowledge-tag:nova'], undefined);
    assert.ok(toasts.length >= 3);
  } finally {
    location.hash = originalHash;
    S.items = originalItems;
    S.settings = originalSettings;
    S.ui = originalUi;
    db.save = originalSave;
    db.saveSettings = originalSaveSettings;
    hooks.rerender = originalRerender;
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
    if (originalLocalStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = originalLocalStorage;
    globalThis.setTimeout = originalSetTimeout;
  }
});

test('knowledge map shows flashcard tags without showing flashcards as nodes', () => {
  const originalItems = S.items;
  const originalUi = S.ui;
  S.items = [
    { id: 'deck-tags', kind: 'deck', title: 'Cardiologia', data: {} },
    { id: 'flash-tagged', kind: 'flash', title: 'Conduta inicial', body: 'Resposta', parent_id: 'deck-tags', data: { tags: ['cardiologia'] } },
    { id: 'flash-untagged', kind: 'flash', title: 'Sem etiqueta', body: 'Resposta', parent_id: 'deck-tags', data: {} },
  ];
  S.ui = {};
  try {
    const html = VIEWS_VAULT.knowledge({ tab: 'map', params: new URLSearchParams() });
    assert.match(html, /aria-label="Grafo com 1 nó e 0 conexões"/);
    assert.doesNotMatch(html, /data-id="flash-tagged"/);
    assert.doesNotMatch(html, /Conduta inicial/);
    assert.doesNotMatch(html, /Flashcards sem etiqueta/);
    assert.match(html, /data-id="knowledge-tag:cardiologia"/);
    assert.match(html, /<span>cardiologia<\/span><small>1<\/small>/);

    S.items.push({ id: 'zettel-tagged', kind: 'zettel', title: 'Conduta clínica', body: 'Nota relacionada.', data: { tags: ['cardiologia'] } });
    const shared = VIEWS_VAULT.knowledge({ tab: 'map', params: new URLSearchParams() });
    assert.match(shared, /aria-label="Grafo com 2 nós e 1 conexão"/);
    assert.match(shared, /data-from="knowledge-tag:cardiologia" data-to="zettel-tagged"/);
    assert.doesNotMatch(shared, /data-id="flash-tagged"/);
    assert.doesNotMatch(shared, /Conduta inicial/);
  } finally {
    S.items = originalItems;
    S.ui = originalUi;
  }
});

test('knowledge map highlights a hovered node and its direct connections', () => {
  const classList = () => {
    const values = new Set();
    return {
      contains: value => values.has(value),
      toggle(value, enabled) {
        if (enabled) values.add(value);
        else values.delete(value);
      },
    };
  };
  const svg = { classList: classList() };
  const makeNode = id => ({
    dataset: { id },
    ownerSVGElement: svg,
    classList: classList(),
    closest(selector) {
      if (selector === '.knowledge-node[data-id]') return this;
      if (selector === '.knowledge-map-svg') return svg;
      return null;
    },
  });
  const nodes = ['a', 'b', 'c'].map(makeNode);
  const makeEdge = (from, to) => ({ dataset: { from, to }, classList: classList() });
  const edges = [makeEdge('a', 'b'), makeEdge('b', 'c')];
  svg.classList.toggle('knowledge-map-svg', true);
  svg.querySelectorAll = selector => selector.startsWith('.knowledge-node') ? nodes : edges;

  const listener = type => documentListeners.filter(entry => entry.type === type).at(-1)?.listener;
  listener('pointerover')({ target: nodes[0], relatedTarget: null });
  assert.equal(nodes[0].classList.contains('is-hovered'), true);
  assert.equal(nodes[1].classList.contains('is-hover-connected'), true);
  assert.equal(nodes[2].classList.contains('is-hover-dimmed'), true);
  assert.equal(edges[0].classList.contains('is-hover-related'), true);
  assert.equal(edges[1].classList.contains('is-hover-dimmed'), true);

  listener('pointerout')({ target: nodes[0], relatedTarget: null });
  assert.equal(nodes[0].classList.contains('is-hovered'), false);
  assert.equal(nodes[1].classList.contains('is-hover-connected'), false);
  assert.equal(nodes[2].classList.contains('is-hover-dimmed'), false);
  assert.equal(edges[0].classList.contains('is-hover-related'), false);
  assert.equal(edges[1].classList.contains('is-hover-dimmed'), false);
});

test('knowledge map reveals new graph signatures in a stagger and avoids replaying them', () => {
  const originalItems = S.items;
  const originalUi = S.ui;
  S.items = notes;
  S.ui = {};
  try {
    const render = () => VIEWS_VAULT.knowledge({ tab: 'map', params: new URLSearchParams() });
    const revealDelays = (html, className) => [...html.matchAll(new RegExp(`<g class="${className}[^"]*is-revealing"[^>]*>`, 'g'))]
      .map(([tag]) => Number(tag.match(/--knowledge-reveal-delay:(\d+)ms/)?.[1]));
    const initial = render();
    const nodeDelays = revealDelays(initial, 'knowledge-node');
    const edgeDelays = revealDelays(initial, 'knowledge-edge-group');
    assert.match(initial, /data-revealing="true"/);
    assert.ok(nodeDelays.length > 1);
    assert.equal(new Set(nodeDelays).size, nodeDelays.length);
    assert.ok(edgeDelays.length > 0);
    assert.ok(Math.min(...edgeDelays) > Math.max(...nodeDelays));

    S.ui.kmapSelected = 'zettel-cell';
    const sameGraph = render();
    assert.doesNotMatch(sameGraph, /data-revealing="true"|knowledge-node[^"]*is-revealing|knowledge-edge-group[^"]*is-revealing/);

    S.items = [...notes, { id: 'zettel-extra', kind: 'zettel', title: 'Nota extra', body: '', data: { tags: [] } }];
    const changedGraph = render();
    assert.match(changedGraph, /data-revealing="true"/);
  } finally {
    S.items = originalItems;
    S.ui = originalUi;
  }
});

test('reorganize button rebuilds nodes in creation order and reveals edges with their endpoints', () => {
  const originalDocument = globalThis.document;
  const originalItems = S.items;
  const originalUi = S.ui;
  const originalSetTimeout = globalThis.setTimeout;
  const originalClearTimeout = globalThis.clearTimeout;
  S.items = [
    { id: 'note-late', kind: 'zettel', title: 'Later', created_at: '2026-04-02T12:00:00Z', data: { tags: ['late'] } },
    { id: 'note-early', kind: 'zettel', title: 'Earlier', created_at: '2026-04-01T12:00:00Z', data: { tags: ['early'] } },
  ];
  S.ui = {};
  const timers = new Map();
  let nextTimerId = 0;
  globalThis.setTimeout = (callback, delay) => {
    const id = ++nextTimerId;
    timers.set(id, { callback, delay });
    return id;
  };
  globalThis.clearTimeout = id => timers.delete(id);
  const attributes = new Map();
  const makeClassList = () => {
    const values = new Set(['is-revealing']);
    return {
      add: value => values.add(value),
      contains: value => values.has(value),
      remove: value => values.delete(value),
    };
  };
  const makeNode = id => {
    const styles = new Map();
    const attributes = new Map([['r', '8']]);
    return {
      dataset: { id, x: '350', y: '310' },
      classList: makeClassList(),
      style: {
        setProperty: (key, value) => styles.set(key, value),
        removeProperty: key => styles.delete(key),
        getPropertyValue: key => styles.get(key),
      },
      querySelector: selector => selector === 'circle' ? { getAttribute: key => attributes.get(key) } : null,
    };
  };
  const makeEdge = (from, to, edgeKey) => {
    const styles = new Map();
    return {
      dataset: { from, to, edgeKey },
      classList: makeClassList(),
      style: {
        setProperty: (key, value) => styles.set(key, value),
        removeProperty: key => styles.delete(key),
        getPropertyValue: key => styles.get(key),
      },
    };
  };
  const nodes = ['knowledge-tag:late', 'note-late', 'note-early', 'knowledge-tag:early'].map(makeNode);
  const edges = [
    makeEdge('note-early', 'knowledge-tag:early', 'knowledge-tag:early|note-early|tag'),
    makeEdge('note-late', 'knowledge-tag:late', 'knowledge-tag:late|note-late|tag'),
  ];
  const svg = {
    isConnected: true,
    querySelectorAll: selector => selector.startsWith('.knowledge-node') ? nodes : edges,
    removeAttribute: key => attributes.delete(key),
    setAttribute: (key, value) => attributes.set(key, value),
    getBoundingClientRect: () => ({}),
  };
  globalThis.document = { querySelector: () => svg };
  const advance = () => {
    const [id, timer] = timers.entries().next().value || [];
    assert.ok(timer);
    timers.delete(id);
    timer.callback();
  };
  try {
    ACTIONS['knowledge-map-reorganize']();

    assert.equal(attributes.get('data-timelapse'), 'true');
    assert.equal(nodes.filter(node => !node.classList.contains('is-timelapse-hidden')).length, 1);
    assert.equal(nodes.find(node => node.dataset.id === 'note-early').classList.contains('is-timelapse-hidden'), false);
    assert.ok(edges.every(edge => edge.classList.contains('is-timelapse-hidden')));

    advance();
    assert.equal(nodes.find(node => node.dataset.id === 'knowledge-tag:early').classList.contains('is-timelapse-hidden'), false);
    assert.equal(edges.find(edge => edge.dataset.edgeKey.includes('early')).classList.contains('is-timelapse-hidden'), false);
    assert.equal(edges.find(edge => edge.dataset.edgeKey.includes('late')).classList.contains('is-timelapse-hidden'), true);

    advance();
    assert.equal(nodes.find(node => node.dataset.id === 'note-late').classList.contains('is-timelapse-hidden'), false);
    assert.equal(edges.find(edge => edge.dataset.edgeKey.includes('late')).classList.contains('is-timelapse-hidden'), true);

    advance();
    assert.equal(nodes.some(node => node.classList.contains('is-timelapse-hidden')), false);
    assert.equal(edges.some(edge => edge.classList.contains('is-timelapse-hidden')), false);
    assert.equal(attributes.has('data-timelapse'), false);
  } finally {
    for (const id of timers.keys()) globalThis.clearTimeout(id);
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
    if (originalItems === undefined) delete S.items;
    else S.items = originalItems;
    if (originalUi === undefined) delete S.ui;
    else S.ui = originalUi;
    globalThis.setTimeout = originalSetTimeout;
    globalThis.clearTimeout = originalClearTimeout;
  }
});

test('knowledge map selects an individual connection from the graph without an edge select', () => {
  const originalItems = S.items;
  const originalUi = S.ui;
  const originalRerender = hooks.rerender;
  S.items = notes;
  S.ui = {};
  hooks.rerender = () => {};
  try {
    let html = VIEWS_VAULT.knowledge({ tab: 'map', params: new URLSearchParams() });
    const edgeKey = html.match(/data-action="knowledge-map-edge" data-edge-key="([^"]+)"/)?.[1];
    assert.ok(edgeKey);

    ACTIONS['knowledge-map-edge']({ dataset: { edgeKey } });
    assert.equal(S.ui.kmapConnectionEdge, edgeKey);
    assert.equal(S.ui.kmapConnectionScope, 'edge');

    html = VIEWS_VAULT.knowledge({ tab: 'map', params: new URLSearchParams() });
    assert.doesNotMatch(html, /data-target="edge"|aria-label="Conexão individual"/);
    assert.match(html, /data-action="knowledge-map-connection-delete"/);
  } finally {
    S.items = originalItems;
    S.ui = originalUi;
    hooks.rerender = originalRerender;
  }
});

test('knowledge network omits the tag graph and its explanatory text', () => {
  const originalItems = S.items;
  const originalUi = S.ui;
  S.items = notes;
  S.ui = {};
  try {
    const html = VIEWS_VAULT.knowledge({ tab: 'network', params: new URLSearchParams() });
    assert.match(html, /class="note-board"/);
    assert.match(html, /id="note-results"/);
    assert.doesNotMatch(html, /<svg class="net"/);
    assert.doesNotMatch(html, /Círculos maiores indicam etiquetas mais usadas/);
    assert.doesNotMatch(html, /<section class="card[^"]*">[\s\S]*class="net"/);
  } finally {
    S.items = originalItems;
    S.ui = originalUi;
  }
});

test('notes wall and reader show course names and support unassigned notes', () => {
  const originalItems = S.items;
  const originalUi = S.ui;
  S.items = [
    { id: 'course-biology', kind: 'course', title: 'Biologia' },
    { id: 'zettel-biology', kind: 'zettel', title: 'Célula', body: 'Biologia celular.', parent_id: 'course-biology', created_at: '2026-04-06T12:00:00Z', data: { tags: ['estudo'] } },
    { id: 'zettel-free', kind: 'zettel', title: 'Ideia livre', body: 'Sem curso.', created_at: '2026-04-07T12:00:00Z', data: { tags: [] } },
    { id: 'zettel-orphan', kind: 'zettel', title: 'Curso removido', body: '', parent_id: 'course-deleted', data: { tags: [] } },
  ];
  S.ui = {};
  try {
    const render = query => VIEWS_VAULT.knowledge({ tab: 'network', params: new URLSearchParams(query) });
    const wall = render('');
    assert.ok(DEFS.zettel.fields.some(field => field.k === 'parent_id' && field.type === 'select'));
    assert.match(wall, /<small>Biologia<\/small>/);
    for (const id of ['zettel-biology', 'zettel-free', 'zettel-orphan']) {
      assert.ok(wall.includes(`href="#/learn?tab=network&amp;note=${id}"`));
      const reader = render('note=' + id);
      assert.ok(reader.includes(`<h1 id="nb-title">${S.items.find(item => item.id === id).title}</h1>`));
      if (id === 'zettel-biology') {
        assert.match(reader, /Curso · Biologia/);
        assert.match(reader, /data-action="tag" data-v="estudo">#estudo/);
        assert.match(reader, /Referências recebidas · 0/);
      } else {
        assert.doesNotMatch(reader, /Curso · /);
      }
    }
  } finally {
    S.items = originalItems;
    S.ui = originalUi;
  }
});

test('knowledge map preserves wikilink direction and can hide a connection without changing notes', () => {
  const originalItems = S.items;
  const originalUi = S.ui;
  S.items = [
    { id: 'zettel-z', kind: 'zettel', title: 'Zed', body: '[[Alpha]]', data: { tags: [] } },
    { id: 'zettel-a', kind: 'zettel', title: 'Alpha', body: '', data: { tags: [] } },
  ];
  S.ui = { kmapConnections: { global: { direction: 'forward', style: 'dashed' } } };
  try {
    let html = VIEWS_VAULT.knowledge({ tab: 'map', params: new URLSearchParams() });
    assert.match(html, /<label class="knowledge-map-connection-control"><span>Tamanho das setas<\/span>/);
    assert.doesNotMatch(html, /<label class="knowledge-map-connection-control" hidden><span>Tamanho das setas<\/span>/);
    assert.match(html, /<label class="knowledge-map-connection-control"><span>Espaçamento dos tracejados<\/span>/);
    assert.doesNotMatch(html, /<label class="knowledge-map-connection-control" hidden><span>Espaçamento dos tracejados<\/span>/);
    assert.match(html, /data-from="zettel-z" data-to="zettel-a" data-from-radius="10" data-to-radius="10" data-from-title="Zed" data-to-title="Alpha"/);
    assert.match(html, /Zed → Alpha/);
    assert.match(html, /marker-end="url\(#knowledge-arrow-/);
    assert.doesNotMatch(html, /marker-start="url\(#knowledge-arrow-/);

    S.ui.kmapConnections = { byEdge: { 'zettel-z|zettel-a|wikilink': { deleted: true } } };
    html = VIEWS_VAULT.knowledge({ tab: 'map', params: new URLSearchParams() });
    assert.match(html, /Grafo com 2 nós e 0 conexões/);
    assert.doesNotMatch(html, /data-edge-key="zettel-z\|zettel-a\|wikilink"/);
    assert.equal(S.items.length, 2);
  } finally {
    S.items = originalItems;
    S.ui = originalUi;
  }
});

test('knowledge map enforces minimum node and label sizes at every zoom level', () => {
  const originalItems = S.items;
  const originalUi = S.ui;
  S.items = [{ id: 'zettel-isolated', kind: 'zettel', title: 'Nota isolada', body: '', data: { tags: [] } }];
  try {
    const renderAtZoom = zoom => {
      S.ui = { kmapZoom: zoom };
      return VIEWS_VAULT.knowledge({ tab: 'map', params: new URLSearchParams() });
    };
    const radiusFrom = html => Number(html.match(/<circle r="([\d.]+)"\/>/)?.[1]);
    const labelSizeFrom = html => Number(html.match(/--knowledge-map-label-size:([\d.]+)px/)?.[1]);
    const baseRadius = radiusFrom(renderAtZoom(1));
    const baseLabelSize = labelSizeFrom(renderAtZoom(1));
    const zoomedOutRadius = radiusFrom(renderAtZoom(.55));
    const zoomedOutLabelSize = labelSizeFrom(renderAtZoom(.55));
    const zoomedInRadius = radiusFrom(renderAtZoom(1.8));
    const zoomedInLabelSize = labelSizeFrom(renderAtZoom(1.8));
    assert.equal(baseRadius, 5);
    assert.equal(baseLabelSize, 15);
    assert.ok(zoomedOutRadius * .55 >= 5, 'zooming out must not reduce the node below a 10px diameter');
    assert.ok(zoomedOutLabelSize * .55 >= 12, 'zooming out must not reduce the label below 12px');
    assert.equal(zoomedInRadius, 5);
    assert.equal(zoomedInLabelSize, 15);
  } finally {
    S.items = originalItems;
    S.ui = originalUi;
  }
});

test('knowledge map keeps its SVG viewport fixed and fits graph contents before applying zoom', () => {
  const originalItems = S.items;
  const originalUi = S.ui;
  try {
    S.items = notes;
    const renderAtZoom = zoom => {
      S.ui = { kmapZoom: zoom };
      return VIEWS_VAULT.knowledge({ tab: 'map', params: new URLSearchParams() });
    };
    const scaleFrom = html => Number(html.match(/class="knowledge-map-content" transform="translate\(575 400\) scale\(([\d.]+)\)/)?.[1]);
    const baseHtml = renderAtZoom(1);
    const baseScale = scaleFrom(baseHtml);
    const zoomedHtml = renderAtZoom(1.5);
    const zoomedScale = scaleFrom(zoomedHtml);
    assert.match(baseHtml, /<svg class="knowledge-map-svg" viewBox="0 0 1150 800"[^>]*><g class="knowledge-map-content" transform=/);
    assert.ok(baseScale > 1, 'the graph should expand to use the available canvas at the default zoom');
    assert.ok(Math.abs(zoomedScale / baseScale - 1.5) < 0.002, 'the selected zoom should scale the fitted graph');
    assert.match(zoomedHtml, /class="knowledge-map-zoom"/);
    assert.doesNotMatch(zoomedHtml, /class="knowledge-map-graph" style="--knowledge-zoom/);
  } finally {
    S.items = originalItems;
    S.ui = originalUi;
  }
});

test('knowledge map controls are placed in the right-side column', () => {
  const originalItems = S.items;
  const originalUi = S.ui;
  S.items = notes;
  S.ui = { kmapSelected: 'zettel-cell' };
  try {
    const html = VIEWS_VAULT.knowledge({ tab: 'map', params: new URLSearchParams() });
    const detailsStart = html.indexOf('<aside class="knowledge-map-details"');
    const detailsEnd = html.indexOf('</aside>', detailsStart);
    const canvasStart = html.indexOf('<section class="knowledge-map-canvas"');
    const selectionStart = html.indexOf('<section class="knowledge-map-panel knowledge-map-selection">');
    const labelsStart = html.indexOf('<details class="knowledge-map-panel knowledge-map-categories-panel"><summary><h3>Etiquetas</h3></summary>');
    const filterStart = html.indexOf('<section class="knowledge-map-panel knowledge-map-filter-panel">');
    const physicsStart = html.indexOf('<details class="knowledge-map-panel knowledge-map-physics"');
    const connectionsStart = html.indexOf('<details class="knowledge-map-panel knowledge-map-connections-settings"');
    assert.match(html.slice(physicsStart), /<h3>Física do gráfico<\/h3>/);
    assert.doesNotMatch(html, /knowledge-map-title|knowledge-map-toolbar/);
    assert.match(html, /knowledge-map-layout[\s\S]*id="knowledge-map-search"/);
    assert.ok(canvasStart < detailsStart);
    assert.equal(html.indexOf('<aside class="knowledge-map-sidebar"'), -1);
    assert.ok(selectionStart > detailsStart && selectionStart < labelsStart);
    assert.ok(labelsStart > detailsStart && labelsStart < detailsEnd);
    assert.ok(filterStart > detailsStart && filterStart < detailsEnd);
    assert.ok(physicsStart > detailsStart && physicsStart < detailsEnd);
    assert.ok(connectionsStart > physicsStart && filterStart > connectionsStart);
    assert.doesNotMatch(html.slice(labelsStart, labelsStart + 130), /<details[^>]*open/);
    assert.doesNotMatch(html.slice(physicsStart, physicsStart + 100), /<details[^>]*open/);
    const advancedStart = html.indexOf('<details class="knowledge-map-physics-advanced">', physicsStart);
    const advancedEnd = html.indexOf('</details>', advancedStart);
    assert.ok(advancedStart > physicsStart && advancedEnd > advancedStart && advancedEnd < detailsEnd);
    for (const key of ['centerForce', 'repelForce', 'linkForce', 'linkDistance']) {
      const control = html.indexOf(`data-kmap-parameter="${key}"`, physicsStart);
      assert.ok(control > physicsStart && control < advancedStart, `${key} remains visible outside advanced settings`);
    }
    for (const key of ['collisionPadding', 'velocityDecay', 'alphaDecay', 'simulationIntensity', 'repelDistanceMax']) {
      const control = html.indexOf(`data-kmap-parameter="${key}"`, advancedStart);
      assert.ok(control > advancedStart && control < advancedEnd, `${key} is inside advanced settings`);
    }
    assert.match(html.slice(advancedStart, advancedEnd), /<summary>Configurações avançadas<\/summary>/);
    assert.match(html.slice(advancedStart, advancedEnd), /Fixação de nós/);
    assert.equal((html.match(/data-action="knowledge-map-pin"/g) || []).length, 1);
  } finally {
    S.items = originalItems;
    S.ui = originalUi;
  }
});

test('knowledge details retain selection and connection blocks beside right-side controls', () => {
  const originalItems = S.items;
  const originalUi = S.ui;
  S.items = notes;
  S.ui = {};
  try {
    const html = VIEWS_VAULT.knowledge({ tab: 'map', params: new URLSearchParams() });
    const detailsStart = html.indexOf('<aside class="knowledge-map-details"');
    const detailsEnd = html.indexOf('</aside>', detailsStart);
    const selectionStart = html.indexOf('<section class="knowledge-map-panel knowledge-map-selection">');
    const labelsStart = html.indexOf('<details class="knowledge-map-panel knowledge-map-categories-panel">');
    assert.ok(selectionStart > detailsStart && selectionStart < labelsStart);
    assert.ok(labelsStart < detailsEnd);
    assert.equal((html.slice(detailsStart, detailsEnd).match(/class="knowledge-map-panel/g) || []).length, 5);
  } finally {
    S.items = originalItems;
    S.ui = originalUi;
  }
});

test('knowledge map tags have editable, persisted hexadecimal colors', () => {
  const originalItems = S.items;
  const originalUi = S.ui;
  const originalRerender = hooks.rerender;
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const saved = new Map();
  S.items = notes;
  S.ui = {};
  hooks.rerender = () => {};
  globalThis.localStorage = { getItem: key => saved.get(key) || null, setItem: (key, value) => saved.set(key, value) };
  try {
    let html = VIEWS_VAULT.knowledge({ tab: 'map', params: new URLSearchParams() });
    assert.match(html, /type="color" value="#[A-Fa-f0-9]{6}" data-bind="knowledge-map-tag-color" data-color-key="tag:biologia"/);
    BINDS['knowledge-map-tag-color']({ dataset: { colorKey: 'tag:biologia' }, value: '#12aBcF' }, 'change');
    assert.equal(JSON.parse(saved.get('hub-knowledge-map-tag-colors-v1'))['tag:biologia'], '#12aBcF');
    html = VIEWS_VAULT.knowledge({ tab: 'map', params: new URLSearchParams() });
    assert.match(html, /type="color" value="#12aBcF" data-bind="knowledge-map-tag-color" data-color-key="tag:biologia"/);
    assert.match(html, /style="--knowledge-node:#12aBcF"/);
  } finally {
    S.items = originalItems;
    S.ui = originalUi;
    hooks.rerender = originalRerender;
    if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage);
    else delete globalThis.localStorage;
  }
});

test('knowledge physics clamps independent settings and springs linked nodes toward their target distance', () => {
  assert.deepEqual(normalizeKnowledgePhysics({
    centerForce: 2, repelForce: -1, linkForce: 0.4, linkDistance: 900,
    collisionPadding: 100, velocityDecay: -1, alphaDecay: 2, simulationIntensity: 0, repelDistanceMax: 5000,
  }), {
    centerForce: 1, repelForce: 0, linkForce: 0.4, linkDistance: 500,
    collisionPadding: 40, velocityDecay: 0, alphaDecay: 0.1, simulationIntensity: 0, repelDistanceMax: 2000,
  });
  const state = createKnowledgeSimulation([
    { id: 'a', radius: 2, degree: 1, position: { x: 350, y: 310 } },
    { id: 'b', radius: 2, degree: 1, position: { x: 650, y: 310 } },
  ], [{ a: 'a', b: 'b' }], { ...KNOWLEDGE_PHYSICS_DEFAULTS, centerForce: 0, repelForce: 0, linkDistance: 100 });
  const before = Math.abs(state.nodes[1].x - state.nodes[0].x);
  stepKnowledgeSimulation(state);
  assert.ok(Math.abs(state.nodes[1].x - state.nodes[0].x) < before);
  const dragged = dragKnowledgeNode(state, 'a', { x: 300, y: 300 });
  assert.equal(dragged, true);
  pinKnowledgeNode(state, 'a', true);
  releaseKnowledgeNode(state, 'a');
  assert.equal(state.nodes[0].fixed, true);
  assert.equal(state.nodes[0].manuallyFixed, true);
  const stopped = createKnowledgeSimulation([
    { id: 'a', radius: 2, position: { x: 350, y: 310 } },
  ], [], { ...KNOWLEDGE_PHYSICS_DEFAULTS, simulationIntensity: 0 });
  assert.equal(stepKnowledgeSimulation(stopped), false);
  assert.equal(stopped.nodes[0].x, 350);

  const normalWeight = createKnowledgeSimulation([
    { id: 'a', radius: 2, position: { x: 350, y: 310 } },
    { id: 'b', radius: 2, position: { x: 650, y: 310 } },
  ], [{ a: 'a', b: 'b', weight: 1 }], { ...KNOWLEDGE_PHYSICS_DEFAULTS, centerForce: 0, repelForce: 0 });
  const strongerWeight = createKnowledgeSimulation([
    { id: 'a', radius: 2, position: { x: 350, y: 310 } },
    { id: 'b', radius: 2, position: { x: 650, y: 310 } },
  ], [{ a: 'a', b: 'b', weight: 2 }], { ...KNOWLEDGE_PHYSICS_DEFAULTS, centerForce: 0, repelForce: 0 });
  stepKnowledgeSimulation(normalWeight);
  stepKnowledgeSimulation(strongerWeight);
  assert.ok(Math.abs(strongerWeight.nodes[1].x - strongerWeight.nodes[0].x) < Math.abs(normalWeight.nodes[1].x - normalWeight.nodes[0].x));
});

test('knowledge graph settles over a longer interval and reheats with visible organic movement', () => {
  const slowSettle = createKnowledgeSimulation([
    { id: 'a', radius: 8, position: { x: 200, y: 200 } },
  ], [], KNOWLEDGE_PHYSICS_DEFAULTS);
  for (let frame = 0; frame < 600; frame++) assert.equal(stepKnowledgeSimulation(slowSettle), true);

  const reheat = createKnowledgeSimulation([
    { id: 'a', radius: 8, position: { x: 350, y: 310 } },
  ], [], { ...KNOWLEDGE_PHYSICS_DEFAULTS, centerForce: 0, repelForce: 0, linkForce: 0 });
  const { x, y } = reheat.nodes[0];
  assert.equal(reheatKnowledgeSimulation(reheat), true);
  assert.equal(reheat.alpha, 1);
  stepKnowledgeSimulation(reheat);
  assert.ok(Math.hypot(reheat.nodes[0].x - x, reheat.nodes[0].y - y) > 4);
  assert.ok(Math.hypot(reheat.nodes[0].x - x, reheat.nodes[0].y - y) < 8);
});

test('incremental layout connects new nodes and moves nodes already in the simulation', () => {
  const state = createKnowledgeSimulation([
    { id: 'existing', radius: 8, degree: 1, position: { x: 350, y: 310 } },
  ], [], { ...KNOWLEDGE_PHYSICS_DEFAULTS, centerForce: 0, repelForce: 0, linkDistance: 30 });
  const originalX = state.nodes[0].x;
  assert.equal(addKnowledgeSimulationNodes(state, [
    { id: 'inserted', radius: 8, degree: 1 },
  ], [{ a: 'existing', b: 'inserted', key: 'existing|inserted|tag', type: 'tag', weight: 1 }]), true);
  assert.equal(state.nodes.length, 2);
  assert.equal(state.links.length, 1);
  assert.equal(state.nodes[1].x, state.nodes[0].x);
  assert.equal(state.nodes[1].y, state.nodes[0].y);
  assert.equal(state.alpha, KNOWLEDGE_PHYSICS_DEFAULTS.simulationIntensity);

  stepKnowledgeSimulation(state);
  assert.notEqual(state.nodes[0].x, originalX);
});

test('knowledge map zooms with trackpad pinch wheel events without triggering browser zoom', () => {
  const originalUi = S.ui;
  const originalDocument = globalThis.document;
  let transform = 'translate(575 400) scale(1.2) translate(-200 -200)';
  let nodeRadius = '5.000', nodeLabelSize = '', nodeLabelY = '';
  const content = {
    getAttribute: () => transform,
    setAttribute: (_name, value) => { transform = value; },
  };
  const circle = {
    setAttribute: (_name, value) => { nodeRadius = value; },
  };
  const label = {
    setAttribute: (_name, value) => { nodeLabelY = value; },
  };
  const node = {
    dataset: { id: 'zettel-isolated', baseRadius: '5', x: '200', y: '200' },
    style: { setProperty: (_name, value) => { nodeLabelSize = value; } },
    querySelector: selector => selector === 'circle' ? circle : selector === 'text' ? label : null,
  };
  const svg = {
    querySelector: selector => selector === '.knowledge-map-content' ? content : null,
    querySelectorAll: selector => selector === '.knowledge-node[data-id]' ? [node] : [],
  };
  const zoomLabel = { textContent: '' };
  const viewport = {
    querySelector: selector => selector === '.knowledge-map-svg' ? svg : selector === '.knowledge-map-content' ? content : null,
  };
  globalThis.document = {
    querySelector: selector => selector === '.knowledge-map-zoom span' ? zoomLabel : null,
  };
  S.ui = { kmapZoom: .65 };
  const wheel = documentListeners.find(({ type }) => type === 'wheel');

  try {
    let prevented = false;
    wheel.listener({
      target: { closest: selector => selector === '.knowledge-map-viewport' ? viewport : null },
      ctrlKey: true,
      deltaY: 10,
      preventDefault: () => { prevented = true; },
    });

    assert.equal(prevented, true);
    assert.ok(Math.abs(S.ui.kmapZoom - .65 * Math.exp(-.1)) < .001);
    assert.match(transform, /scale\(1\.086\)/);
    assert.ok(Math.abs(Number(nodeRadius) * S.ui.kmapZoom - 5) < .001);
    assert.ok(Math.abs(Number.parseFloat(nodeLabelSize) * S.ui.kmapZoom - 12) < .001);
    assert.ok(Number(nodeLabelY) > 20);
    assert.equal(zoomLabel.textContent, '59%');
    assert.equal(wheel.options.passive, false);

    const zoomBeforeScroll = S.ui.kmapZoom;
    prevented = false;
    wheel.listener({
      target: { closest: selector => selector === '.knowledge-map-viewport' ? viewport : null },
      ctrlKey: false,
      deltaY: -10,
      preventDefault: () => { prevented = true; },
    });
    assert.equal(prevented, false);
    assert.equal(S.ui.kmapZoom, zoomBeforeScroll);
  } finally {
    S.ui = originalUi;
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
  }
});

test('knowledge physics permits nodes in the extra area exposed when zooming out', () => {
  const state = createKnowledgeSimulation([{ id: 'a', radius: 5 }], [], KNOWLEDGE_PHYSICS_DEFAULTS);
  assert.equal(setKnowledgeSimulationBounds(state, { minX: -300, maxX: 1400, minY: -200, maxY: 1000 }), true);
  assert.equal(dragKnowledgeNode(state, 'a', { x: 1250, y: 920 }), true);
  assert.equal(state.nodes[0].x, 1250);
  assert.equal(state.nodes[0].y, 920);
});

test('advanced physics settings tune collision, damping, stabilization, intensity, and repulsion range', () => {
  const pair = [
    { id: 'a', radius: 5, position: { x: 400, y: 310 } },
    { id: 'b', radius: 5, position: { x: 415, y: 310 } },
  ];
  const base = { ...KNOWLEDGE_PHYSICS_DEFAULTS, centerForce: 0, repelForce: 0, linkForce: 0, velocityDecay: 0, alphaDecay: 0.02 };
  const withCollision = createKnowledgeSimulation(pair, [], { ...base, collisionPadding: 20 });
  const withoutCollision = createKnowledgeSimulation(pair, [], { ...base, collisionPadding: 0 });
  stepKnowledgeSimulation(withCollision);
  stepKnowledgeSimulation(withoutCollision);
  assert.ok(withCollision.nodes[1].x - withCollision.nodes[0].x > withoutCollision.nodes[1].x - withoutCollision.nodes[0].x);

  const damped = createKnowledgeSimulation(pair, [], { ...base, collisionPadding: 20, velocityDecay: 0.8 });
  const lightlyDamped = createKnowledgeSimulation(pair, [], { ...base, collisionPadding: 20, velocityDecay: 0.1 });
  stepKnowledgeSimulation(damped);
  stepKnowledgeSimulation(lightlyDamped);
  assert.ok(lightlyDamped.nodes[1].x - lightlyDamped.nodes[0].x > damped.nodes[1].x - damped.nodes[0].x);

  const lowerIntensity = createKnowledgeSimulation(pair, [], { ...base, collisionPadding: 20, simulationIntensity: 0.4 });
  assert.equal(lowerIntensity.alpha, 0.4);
  stepKnowledgeSimulation(lowerIntensity);
  assert.equal(lowerIntensity.alpha, 0.4 * 0.98);

  const farPair = [
    { id: 'a', radius: 1, position: { x: 100, y: 310 } },
    { id: 'b', radius: 1, position: { x: 800, y: 310 } },
  ];
  const limitedRepulsion = createKnowledgeSimulation(farPair, [], {
    ...base, repelForce: 20, collisionPadding: 0, repelDistanceMax: 500,
  });
  stepKnowledgeSimulation(limitedRepulsion);
  assert.equal(limitedRepulsion.nodes[0].x, 100);
  assert.equal(limitedRepulsion.nodes[1].x, 800);
});

test('knowledge connection settings validate values and resolve edge over type over global', () => {
  const edge = { a: 'a', b: 'b', type: 'tag' };
  const key = 'a|b|tag';
  const config = normalizeKnowledgeConnectionConfig({
    global: { width: 1, color: '#123456' },
    byType: { tag: { width: 2, format: 'bezier' } },
    byEdge: { [key]: { width: 4, color: 'red' } },
  });
  assert.equal(resolveKnowledgeConnection(config, edge).width, 4);
  assert.equal(resolveKnowledgeConnection(config, edge).format, 'bezier');
  assert.equal(resolveKnowledgeConnection(config, edge).color, '#123456');
  assert.equal(normalizeKnowledgeConnectionConfig({ global: { width: 99, opacity: -1 } }).global.width, 5);
  assert.equal(normalizeKnowledgeConnectionConfig({ global: { width: 99, opacity: -1 } }).global.opacity, 10);
  assert.equal(normalizeKnowledgeConnectionConfig().global.format, KNOWLEDGE_CONNECTION_DEFAULTS.format);

  const from = { x: 10, y: 20 }, to = { x: 80, y: 65 };
  const endpoints = connectionEndpoints(from, to, 5, 10);
  assert.ok(Math.hypot(endpoints.from.x - from.x, endpoints.from.y - from.y) >= 5);
  assert.ok(Math.hypot(to.x - endpoints.to.x, to.y - endpoints.to.y) >= 10);
  const paths = ['straight', 'smooth', 'bezier', 'orthogonal', 'angular', 'wavy']
    .map(format => connectionPath(from, to, { ...KNOWLEDGE_CONNECTION_DEFAULTS, format }));
  assert.ok(paths.every(path => path.startsWith('M10 20') && /80 65$/.test(path)));
  assert.equal(new Set(paths).size, paths.length);
  const thin = weightedConnectionStyle({ ...KNOWLEDGE_CONNECTION_DEFAULTS, autoWeight: true, weight: 1 });
  const thick = weightedConnectionStyle({ ...KNOWLEDGE_CONNECTION_DEFAULTS, autoWeight: true, weight: 5 });
  assert.ok(thick.width > thin.width);
  assert.ok(thick.opacity > thin.opacity);
  assert.equal(knowledgeConnectionForceWeight({ weight: 5, weightLinked: false }), 1);
  assert.equal(knowledgeConnectionForceWeight({ weight: 5, weightLinked: true }), 5 / 3);
  const deleted = updateKnowledgeConnectionConfig(config, 'edge', key, 'deleted', true);
  assert.equal(deleted.byEdge[key].deleted, true);
});

test('connection setting edits persist immediately without rerendering and respect scope overrides', () => {
  const originalUi = S.ui;
  const originalDocument = globalThis.document;
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const originalRerender = hooks.rerender;
  const saved = new Map();
  const arrowSizeControl = { hidden: true };
  const dashSpacingControl = { hidden: true };
  globalThis.document = {
    querySelector: selector => {
      if (selector === '[data-connection-field="arrowSize"]') return { closest: () => arrowSizeControl };
      if (selector === '[data-connection-field="dashSpacing"]') return { closest: () => dashSpacingControl };
      return null;
    },
  };
  globalThis.localStorage = { getItem: key => saved.get(key) || null, setItem: (key, value) => saved.set(key, value) };
  S.ui = { kmapConnectionScope: 'global' };
  let rerenderCount = 0;
  hooks.rerender = () => { rerenderCount += 1; };
  try {
    BINDS['knowledge-map-connection-setting']({ type: 'range', dataset: { connectionField: 'width' }, value: '4.5' }, 'input');
    let config = JSON.parse(saved.get('hub-knowledge-map-connections-v1'));
    assert.equal(config.global.width, 4.5);
    assert.equal(rerenderCount, 0);

    BINDS['knowledge-map-connection-setting']({ type: 'select-one', dataset: { connectionField: 'direction' }, value: 'forward' }, 'change');
    assert.equal(arrowSizeControl.hidden, false);
    BINDS['knowledge-map-connection-setting']({ type: 'select-one', dataset: { connectionField: 'direction' }, value: 'none' }, 'change');
    assert.equal(arrowSizeControl.hidden, true);

    BINDS['knowledge-map-connection-setting']({ type: 'select-one', dataset: { connectionField: 'style' }, value: 'dashed' }, 'change');
    assert.equal(dashSpacingControl.hidden, false);
    BINDS['knowledge-map-connection-setting']({ type: 'select-one', dataset: { connectionField: 'style' }, value: 'solid' }, 'change');
    assert.equal(dashSpacingControl.hidden, true);

    S.ui.kmapConnectionScope = 'type';
    S.ui.kmapConnectionType = 'tag';
    BINDS['knowledge-map-connection-setting']({ type: 'range', dataset: { connectionField: 'width' }, value: '3' }, 'input');
    config = JSON.parse(saved.get('hub-knowledge-map-connections-v1'));
    assert.equal(resolveKnowledgeConnection(config, { a: 'a', b: 'b', type: 'tag' }).width, 3);
    assert.equal(resolveKnowledgeConnection(config, { a: 'a', b: 'b', type: 'wikilink' }).width, 4.5);

    S.ui.kmapConnectionScope = 'edge';
    S.ui.kmapConnectionEdge = 'a|b|tag';
    BINDS['knowledge-map-connection-setting']({ type: 'range', dataset: { connectionField: 'width' }, value: '4' }, 'input');
    config = JSON.parse(saved.get('hub-knowledge-map-connections-v1'));
    assert.equal(resolveKnowledgeConnection(config, { a: 'a', b: 'b', type: 'tag' }).width, 4);
  } finally {
    S.ui = originalUi;
    hooks.rerender = originalRerender;
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
    if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage);
    else delete globalThis.localStorage;
  }
});

test('knowledge map physics controls update and persist the selected setting', () => {
  const originalUi = S.ui;
  const originalDocument = globalThis.document;
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const saved = new Map();
  const output = {};
  const control = {};
  globalThis.localStorage = { getItem: key => saved.get(key) || null, setItem: (key, value) => saved.set(key, value) };
  globalThis.document = {
    querySelector: selector => selector === '[data-kmap-value="centerForce"]' ? output : null,
    getElementById: id => id === 'kmap-centerForce' ? control : null,
  };
  S.ui = {};
  try {
    BINDS['knowledge-map-physics']({ dataset: { kmapParameter: 'centerForce' }, value: '0.73' });
    assert.equal(S.ui.kmapPhysics.centerForce, 0.73);
    assert.equal(output.textContent, '0.73');
    assert.equal(JSON.parse(saved.get('hub-knowledge-map-physics-v1')).centerForce, 0.73);

    ACTIONS['knowledge-map-physics-reset']();
    assert.deepEqual(S.ui.kmapPhysics, KNOWLEDGE_PHYSICS_DEFAULTS);
    assert.equal(control.value, String(KNOWLEDGE_PHYSICS_DEFAULTS.centerForce));
  } finally {
    S.ui = originalUi;
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
    if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage);
    else delete globalThis.localStorage;
  }
});

test('knowledge map physics presets apply, persist, and mark custom settings', () => {
  const originalItems = S.items;
  const originalUi = S.ui;
  const originalDocument = globalThis.document;
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const saved = new Map();
  const outputs = new Map(Object.keys(KNOWLEDGE_PHYSICS_DEFAULTS).map(key => [key, { value: '', textContent: '' }]));
  const presetButtons = [...Object.keys(KNOWLEDGE_PHYSICS_PRESETS), 'custom'].map(v => ({
    dataset: { v },
    isActive: false,
    setAttribute(name, value) { this[name] = value; },
    classList: { toggle(_name, active) { this.owner.isActive = active; }, owner: null },
  }));
  for (const button of presetButtons) button.classList.owner = button;
  globalThis.document = {
    getElementById: () => null,
    querySelector: selector => {
      if (selector === '.knowledge-map-physics') return { dataset: {} };
      const key = selector.match(/data-kmap-value="([^"]+)"/)?.[1];
      return outputs.get(key) || null;
    },
    querySelectorAll: () => presetButtons,
  };
  globalThis.localStorage = { getItem: key => saved.get(key) || null, setItem: (key, value) => saved.set(key, value) };
  S.items = notes;
  S.ui = {};
  try {
    const html = VIEWS_VAULT.knowledge({ tab: 'map', params: new URLSearchParams() });
    assert.match(html, /aria-label="Presets de distribuição"/);
    assert.match(html, /Circular compacto/);
    assert.match(html, /Circular equilibrado/);
    assert.match(html, /Circular expandido/);
    assert.equal(getKnowledgePhysicsPreset(S.ui.kmapPhysics), 'balanced');

    ACTIONS['knowledge-map-physics-preset']({ dataset: { v: 'expanded' } });
    assert.deepEqual(S.ui.kmapPhysics, KNOWLEDGE_PHYSICS_PRESETS.expanded);
    assert.equal(JSON.parse(saved.get('hub-knowledge-map-physics-v1')).repelDistanceMax, 2000);
    assert.equal(outputs.get('linkDistance').textContent, '118.0');
    assert.equal(presetButtons.find(button => button.dataset.v === 'expanded').isActive, true);

    BINDS['knowledge-map-physics']({ dataset: { kmapParameter: 'centerForce' }, value: '0.73' });
    assert.equal(getKnowledgePhysicsPreset(S.ui.kmapPhysics), 'custom');
    assert.equal(presetButtons.find(button => button.dataset.v === 'custom').isActive, true);
  } finally {
    S.items = originalItems;
    S.ui = originalUi;
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
    if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage);
    else delete globalThis.localStorage;
  }
});

test('knowledge map can pin and unpin a selected node persistently', async () => {
  const originalItems = S.items;
  const originalUi = S.ui;
  const originalSave = db.save;
  const originalRerender = hooks.rerender;
  S.items = notes.map(item => ({ ...item, data: { ...item.data } }));
  S.ui = {};
  db.save = async (_table, row) => ({ ...row });
  hooks.rerender = () => {};
  try {
    await ACTIONS['knowledge-map-pin']({ dataset: { id: 'zettel-cell' } });
    assert.equal(S.items.find(item => item.id === 'zettel-cell').data.knowledgeMapFixed, true);
    await ACTIONS['knowledge-map-pin']({ dataset: { id: 'zettel-cell' } });
    assert.equal(S.items.find(item => item.id === 'zettel-cell').data.knowledgeMapFixed, false);
  } finally {
    S.items = originalItems;
    S.ui = originalUi;
    db.save = originalSave;
    hooks.rerender = originalRerender;
  }
});

test('knowledge map selection, local mode, and category filter use existing nodes', () => {
  const originalItems = S.items;
  const originalUi = S.ui;
  const originalRerender = hooks.rerender;
  S.items = notes;
  S.ui = {};
  hooks.rerender = () => {};
  try {
    ACTIONS['knowledge-map-select']({ dataset: { id: 'zettel-bio' } });
    assert.equal(S.ui.kmapSelected, 'zettel-bio');
    let html = VIEWS_VAULT.knowledge({ tab: 'map', params: new URLSearchParams() });
    assert.match(html, /aria-pressed="true"[^>]*transform=/);
    assert.match(html, /class="knowledge-map-details"[\s\S]*Artigo de estudo/);

    ACTIONS['knowledge-map-mode']({ dataset: { v: 'local' } });
    html = VIEWS_VAULT.knowledge({ tab: 'map', params: new URLSearchParams() });
    assert.match(html, /aria-label="Grafo com 4 nós e 7 conexões"/);

    ACTIONS['knowledge-map-mode']({ dataset: { v: 'global' } });
    ACTIONS['knowledge-map-category']({ dataset: { v: 'tag:estudo' } });
    html = VIEWS_VAULT.knowledge({ tab: 'map', params: new URLSearchParams() });
    assert.match(html, /Grafo com 2 nós e 1 conexão/);
    assert.equal(S.ui.kmapSelected, null);
    assert.match(html, /data-id="zettel-cell"/);
    assert.doesNotMatch(html, /data-id="zettel-bio"/);

    ACTIONS['knowledge-map-category']({ dataset: { v: '' } });
    ACTIONS['knowledge-map-select']({ dataset: { id: 'knowledge-tag:biologia' } });
    html = VIEWS_VAULT.knowledge({ tab: 'map', params: new URLSearchParams() });
    assert.match(html, /Etiqueta selecionada/);
    assert.match(html, /class="knowledge-map-details"[\s\S]*Artigo de estudo/);
    assert.doesNotMatch(html, /knowledge-map-favorite|data-action="edit" data-id="knowledge-tag:biologia"/);
  } finally {
    S.items = originalItems;
    S.ui = originalUi;
    hooks.rerender = originalRerender;
  }
});

test('dragging knowledge nodes saves record positions and persists tag positions', async () => {
  const originalItems = S.items;
  const originalUi = S.ui;
  const originalSave = db.save;
  const originalLocalStorage = globalThis.localStorage;
  const storedPositions = new Map();
  const nodeClasses = new Set();
  const tagNodeClasses = new Set();
  const node = {
    dataset: { id: 'zettel-cell' },
    ownerSVGElement: null,
    classList: { add: value => nodeClasses.add(value), remove: value => nodeClasses.delete(value) },
    setAttribute(name, value) { this[name] = value; },
  };
  const tagNode = {
    dataset: { id: 'knowledge-tag:biologia', isTag: 'true' },
    ownerSVGElement: null,
    classList: { add: value => tagNodeClasses.add(value), remove: value => tagNodeClasses.delete(value) },
    setAttribute(name, value) { this[name] = value; },
  };
  const relatedNode = { dataset: { id: 'zettel-bio' }, setAttribute(name, value) { this[name] = value; } };
  const edgePath = { style: { setProperty() {} }, setAttribute(name, value) { this[name] = value; }, removeAttribute(name) { delete this[name]; } };
  const edgePathSecondary = { style: { setProperty() {} }, setAttribute(name, value) { this[name] = value; }, removeAttribute(name) { delete this[name]; } };
  const edgeHitPath = { setAttribute(name, value) { this[name] = value; } };
  const screenToGraph = { xScale: 2, yScale: 2, xOffset: -160, yOffset: -200 };
  const screenMatrix = { xScale: 1, yScale: 1, xOffset: 0, yOffset: 0 };
  const content = { getScreenCTM: () => ({ inverse: () => screenToGraph }) };
  const edge = {
    dataset: { from: 'zettel-cell', to: 'zettel-bio', fromRadius: '8', toRadius: '8', type: 'tag', markerStart: 'start', markerEnd: 'end' },
    querySelectorAll: selector => selector === 'path.knowledge-edge' ? [edgePath, edgePathSecondary] : [],
    querySelector: () => edgeHitPath,
    setAttribute(name, value) { this[name] = value; },
  };
  const svg = {
    createSVGPoint: () => ({
      x: 0, y: 0,
      matrixTransform(matrix) {
        const x = this.x * matrix.xScale + matrix.xOffset;
        const y = this.y * matrix.yScale + matrix.yOffset;
        return { x, y, matrixTransform: next => ({
          x: x * next.xScale + next.xOffset,
          y: y * next.yScale + next.yOffset,
        }) };
      },
    }),
    getScreenCTM: () => screenMatrix,
    querySelector: selector => selector === '.knowledge-map-content' ? content : null,
    querySelectorAll: selector => selector === '.knowledge-node[data-id]' ? [node, relatedNode, tagNode] : selector === '.knowledge-edge-group' ? [edge] : [],
  };
  node.ownerSVGElement = svg;
  tagNode.ownerSVGElement = svg;
  const handlers = Object.fromEntries(documentListeners.filter(({ type }) => ['pointerdown', 'pointermove', 'pointerup'].includes(type)).map(({ type, listener }) => [type, listener]));
  S.items = notes.map(item => ({ ...item, data: { ...item.data } }));
  S.ui = {};
  globalThis.localStorage = {
    getItem: key => storedPositions.get(key) ?? null,
    setItem: (key, value) => storedPositions.set(key, value),
  };
  db.save = async (_table, row) => ({ ...row });

  try {
    handlers.pointerdown({
      target: { closest: selector => selector === '.knowledge-node[data-id]' ? node : null },
      button: 0, clientX: 120, clientY: 140,
    });
    let prevented = false;
    handlers.pointermove({ clientX: 650, clientY: 600, preventDefault: () => { prevented = true; } });
    assert.equal(prevented, true);
    assert.ok(nodeClasses.has('is-dragging'));
    assert.match(node.transform, /translate\(1140\.0 1000\.0\)/);
    await handlers.pointerup();

    assert.deepEqual(S.items.find(item => item.id === 'zettel-cell').data.knowledgeMapPosition, { x: 1140, y: 1000 });
    assert.equal(nodeClasses.has('is-dragging'), false);
    assert.match(edgePath.d, /^M-?\d+(?:\.\d+)? -?\d+(?:\.\d+)? L-?\d+(?:\.\d+)? -?\d+(?:\.\d+)?$/);

    handlers.pointerdown({
      target: { closest: selector => selector === '.knowledge-node[data-id]' ? tagNode : null },
      button: 0, clientX: 120, clientY: 140,
    });
    let tagMovePrevented = false;
    handlers.pointermove({ clientX: 300, clientY: 240, preventDefault: () => { tagMovePrevented = true; } });
    assert.equal(tagMovePrevented, true);
    assert.ok(tagNodeClasses.has('is-dragging'));
    await handlers.pointerup();

    assert.deepEqual(S.ui.kmapTagPositions['knowledge-tag:biologia'], { x: 440, y: 280 });
    assert.equal(tagNodeClasses.has('is-dragging'), false);
    const savedTagPositions = JSON.parse(storedPositions.get('hub-knowledge-map-tag-positions-v1'));
    assert.deepEqual(savedTagPositions['knowledge-tag:biologia'], { x: 440, y: 280 });

    delete S.ui.kmapTagPositions;
    S.ui.kmapPositions = {};
    S.ui.kmapPhysicsPositions = {};
    const restoredHtml = VIEWS_VAULT.knowledge({ tab: 'map', params: new URLSearchParams() });
    assert.ok(restoredHtml.includes('data-id="knowledge-tag:biologia" data-x="440" data-y="280"'));
  } finally {
    S.items = originalItems;
    S.ui = originalUi;
    db.save = originalSave;
    if (originalLocalStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = originalLocalStorage;
  }
});
