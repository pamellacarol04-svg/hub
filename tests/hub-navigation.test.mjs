import assert from 'node:assert/strict';
import test from 'node:test';

globalThis.location = { hash: '#/home', pathname: '/', search: '' };
const { HUBS, HUB_TABS } = await import('../js/hubs.js?v=knowledge-tag-manager-v1');
const originalDocument = globalThis.document;
globalThis.document = { addEventListener() {} };
const { VIEWS_WORLD } = await import('../js/views/world.js?v=relationships-page-removed-v1');
if (originalDocument === undefined) delete globalThis.document;
else globalThis.document = originalDocument;
const { viewGuide } = await import('../js/views/guide.js?v=relationships-page-removed-v1');
const { S } = await import('../js/core.js');
const { keyDates } = await import('../js/views/planners.js?relationships-page-removed-v1');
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

test('relationships page is removed from navigation, routes, and guide', () => {
  const routes = new Set(HUBS.map(([route]) => route));
  assert.equal(routes.has('social'), false);
  assert.equal('social' in HUB_TABS, false);
  assert.deepEqual(Object.keys(VIEWS_WORLD), ['travel']);
  assert.doesNotMatch(viewGuide(), /Relacionamentos|#\/social/);
});

test('relationship dates stay visible in the planner without links to the removed page', () => {
  const originalItems = S.items;
  S.items = [
    { id: 'planner-event', kind: 'event', title: 'Evento', day: '2026-02-13' },
    { id: 'planner-person', kind: 'person', title: 'Pessoa', day: '1990-06-08', data: { anniv: '2000-09-10' } },
  ];

  try {
    const dates = keyDates('2026-01-01', '2026-12-31');
    assert.deepEqual(dates.map(({ t, href }) => [t, href]), [
      ['Evento', null],
      ['Pessoa’s birthday', null],
      ['Pessoa’s anniversary', null],
    ]);
  } finally {
    S.items = originalItems;
  }
});

test('mental wellness retains mood, triggers, and therapy without gratitude', () => {
  assert.deepEqual(HUB_TABS.mind.map(([tab]) => tab), ['mood', 'triggers', 'therapy']);
});

test('learning and knowledge are presented as one hub without the inspirational files page', () => {
  const learningHub = HUBS.find(([route]) => route === 'learn');
  assert.equal(learningHub?.[1], 'Aprendizado e Conhecimento');
  assert.equal(HUBS.some(([route]) => route === 'knowledge'), false);
  assert.deepEqual(HUB_TABS.learn.map(([tab]) => tab), [
    'courses', 'cards', 'notes', 'certs', 'study',
    'network', 'tags', 'map'
  ]);
  assert.equal(HUB_TABS.learn.find(([tab]) => tab === 'network')?.[1], 'Notas');
  assert.equal(HUB_TABS.learn.some(([tab]) => tab === 'library'), false);
  assert.equal('knowledge' in HUB_TABS, false);
});
