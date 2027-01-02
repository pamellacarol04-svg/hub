import assert from 'node:assert/strict';
import test from 'node:test';

globalThis.location = { hash: '#/home', pathname: '/', search: '' };
const importDocument = globalThis.document;
globalThis.document = { addEventListener() {} };
const { HUBS, HUB_TABS } = await import('../js/hubs.js?v=focus-moved-to-learn-v1');
const { VIEWS_WORLD } = await import('../js/views/world.js?v=relationships-page-removed-v1');
const { viewGuide } = await import('../js/views/guide.js?v=knowledge-library-removed-v1');
const { S } = await import('../js/core.js');
const { keyDates } = await import('../js/views/planners.js');
if (importDocument === undefined) delete globalThis.document;
else globalThis.document = importDocument;
const removedHubs = ['health', 'kitchen', 'house'];

test('health, kitchen, and house hubs are removed from navigation and tabs', () => {
  const routes = new Set(HUBS.map(([route]) => route));
  for (const route of removedHubs) {
    assert.equal(routes.has(route), false);
    assert.equal(route in HUB_TABS, false);
  }
});

test('quarterly review is removed from the planning sidebar tabs', () => {
  assert.equal(HUB_TABS.plan.some(([tab]) => tab === 'review'), false);
});

test('quarterly planner is removed from the planning sidebar tabs', () => {
  assert.equal(HUB_TABS.plan.some(([tab]) => tab === 'quarter'), false);
});

test('memory archive hub and its tabs are removed', () => {
  const routes = new Set(HUBS.map(([route]) => route));
  assert.equal(routes.has('archive'), false);
  assert.equal('archive' in HUB_TABS, false);
});

test('content and media hub and its tabs are removed', () => {
  const routes = new Set(HUBS.map(([route]) => route));
  assert.equal(routes.has('media'), false);
  assert.equal('media' in HUB_TABS, false);
});

test('relationships page is removed from navigation, view routes, and guide', () => {
  const routes = new Set(HUBS.map(([route]) => route));
  assert.equal(routes.has('social'), false);
  assert.equal('social' in HUB_TABS, false);
  assert.equal('social' in VIEWS_WORLD, false);
  assert.doesNotMatch(viewGuide(), /Relacionamentos|#\/social/);
});

test('guide links follow numeric keyboard shortcuts', () => {
  const guide = viewGuide();
  const routes = Array.from(guide.matchAll(/href="#\/([^"]+)" class="guide-card/g), match => match[1]);
  assert.deepEqual(routes, HUBS.map(([route]) => route));
  assert.ok(guide.includes(`<kbd>1 a ${HUBS.length - 1}</kbd>`));
});

test('relationship dates stay visible in planning without links to the removed page', () => {
  const savedItems = S.items;
  S.items = [
    { id: 'event-1', kind: 'event', title: 'Jantar', day: '2026-12-10', data: {} },
    { id: 'person-1', kind: 'person', title: 'Ana', day: '2000-12-10', data: { anniv: '2000-12-11' } },
  ];
  try {
    const dates = keyDates('2026-12-10', '2026-12-11');
    const relationshipDates = dates.filter(({ t }) => t === 'Jantar' || t.includes('Ana'));
    assert.equal(relationshipDates.length, 3);
    assert.ok(relationshipDates.every(({ href }) => href === null));
  } finally {
    S.items = savedItems;
  }
});

test('mental wellness exposes therapy, wheel and cycle without mood or triggers', () => {
  assert.deepEqual(HUB_TABS.mind.map(([tab]) => tab), ['therapy', 'wheel', 'cycle']);
  assert.equal(HUB_TABS.mind.some(([tab]) => tab === 'mood'), false);
  assert.equal(HUB_TABS.mind.some(([tab]) => tab === 'triggers'), false);
});

test('learning and knowledge are presented as one hub without the inspirational files page', () => {
  const learningHub = HUBS.find(([route]) => route === 'learn');
  assert.equal(learningHub?.[1], 'Aprendizado e Conhecimento');
  assert.equal(HUBS.some(([route]) => route === 'knowledge'), false);
  assert.deepEqual(HUB_TABS.learn.map(([tab]) => tab), [
    'courses', 'cards', 'notes', 'certs', 'study', 'estimate',
    'network', 'tags', 'map'
  ]);
  assert.equal(HUB_TABS.learn.find(([tab]) => tab === 'network')?.[1], 'Notas');
  assert.deepEqual(HUB_TABS.learn.find(([tab]) => tab === 'estimate'), ['estimate', 'Temporizador de foco']);
  assert.equal(HUB_TABS.learn.some(([tab]) => tab === 'library'), false);
  assert.equal('knowledge' in HUB_TABS, false);
  assert.equal(HUBS.some(([route]) => route === 'focus'), false);
  assert.equal('focus' in HUB_TABS, false);
});
