import assert from 'node:assert/strict';
import test from 'node:test';

globalThis.location = { hash: '#/knowledge?tab=map', pathname: '/', search: '?demo=1' };
const { ACTIONS, S, hooks } = await import('../js/core.js');
const { db } = await import('../js/data.js');
const originalDocument = globalThis.document;
const documentListeners = [];
globalThis.document = { addEventListener: (type, listener) => documentListeners.push({ type, listener }) };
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
    assert.match(html, /href="#\/knowledge\?tab=map" class="ftab" aria-current="page"><svg/);
    assert.match(html, /Knowledge Graph/);
    assert.match(html, /Pesquisar conhecimento/);
    assert.match(html, /Grupos/);
    assert.match(html, /Filtros/);
    assert.match(html, /aria-label="Grafo com 3 nós e 4 conexões"/);
    assert.match(html, /class="knowledge-edge wikilink"/);
    assert.match(html, /class="knowledge-edge tag"/);
    assert.match(html, /data-id="zettel-cell"/);
    assert.match(html, /Artigo de estudo/);
    assert.match(html, /Nó selecionado/);
    assert.match(html, /Grafo global/);
    assert.match(html, /Grafo local/);

    S.ui.kmapSearch = 'unidade';
    const searched = VIEWS_VAULT.knowledge({ tab: 'map', params: new URLSearchParams() });
    assert.match(searched, /knowledge-node is-search-dimmed/);
    assert.match(searched, /1 resultados para “unidade”/);
  } finally {
    S.items = originalItems;
    S.ui = originalUi;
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
    assert.match(html, /aria-label="Grafo com 3 nós e 4 conexões"/);

    ACTIONS['knowledge-map-mode']({ dataset: { v: 'global' } });
    ACTIONS['knowledge-map-category']({ dataset: { v: 'tag:estudo' } });
    html = VIEWS_VAULT.knowledge({ tab: 'map', params: new URLSearchParams() });
    assert.match(html, /Grafo com 1 nó e 0 conexões/);
    assert.equal(S.ui.kmapSelected, null);
    assert.match(html, /data-id="zettel-cell"/);
    assert.doesNotMatch(html, /data-id="zettel-bio"/);
  } finally {
    S.items = originalItems;
    S.ui = originalUi;
    hooks.rerender = originalRerender;
  }
});

test('dragging a knowledge node saves its graph position to that record', async () => {
  const originalItems = S.items;
  const originalUi = S.ui;
  const originalSave = db.save;
  const nodeClasses = new Set();
  const node = {
    dataset: { id: 'zettel-cell' },
    ownerSVGElement: null,
    classList: { add: value => nodeClasses.add(value), remove: value => nodeClasses.delete(value) },
    setAttribute(name, value) { this[name] = value; },
  };
  const edge = { dataset: { from: 'zettel-cell', to: 'zettel-bio' }, setAttribute(name, value) { this[name] = value; } };
  const svg = {
    createSVGPoint: () => ({ x: 0, y: 0, matrixTransform() { return { x: this.x, y: this.y }; } }),
    getScreenCTM: () => ({ inverse() { return this; } }),
    querySelectorAll: () => [edge],
  };
  node.ownerSVGElement = svg;
  const handlers = Object.fromEntries(documentListeners.filter(({ type }) => ['pointerdown', 'pointermove', 'pointerup'].includes(type)).map(({ type, listener }) => [type, listener]));
  S.items = notes.map(item => ({ ...item, data: { ...item.data } }));
  S.ui = {};
  db.save = async (_table, row) => ({ ...row });

  try {
    handlers.pointerdown({
      target: { closest: selector => selector === '.knowledge-node[data-id]' ? node : null },
      button: 0, clientX: 120, clientY: 140,
    });
    let prevented = false;
    handlers.pointermove({ clientX: 260, clientY: 320, preventDefault: () => { prevented = true; } });
    assert.equal(prevented, true);
    assert.ok(nodeClasses.has('is-dragging'));
    assert.match(node.transform, /translate\(260\.0 320\.0\)/);
    await handlers.pointerup();

    assert.deepEqual(S.items.find(item => item.id === 'zettel-cell').data.knowledgeMapPosition, { x: 260, y: 320 });
    assert.equal(nodeClasses.has('is-dragging'), false);
    assert.equal(edge.x1, 260);
    assert.equal(edge.y1, 320);
  } finally {
    S.items = originalItems;
    S.ui = originalUi;
    db.save = originalSave;
  }
});
