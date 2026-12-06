import assert from 'node:assert/strict';
import test from 'node:test';

const { HUBS, HUB_TABS } = await import('../js/hubs.js?v=knowledge-tag-manager-v1');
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
