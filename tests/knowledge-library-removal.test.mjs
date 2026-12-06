import assert from 'node:assert/strict';
import test from 'node:test';

globalThis.location = { hash: '#/learn?tab=library', pathname: '/', search: '?demo=1' };
const { ACTIONS, S } = await import('../js/core.js');
const { HUB_TABS } = await import('../js/hubs.js?v=knowledge-library-removed-v1');
const originalDocument = globalThis.document;
globalThis.document = { addEventListener() {} };
const { VIEWS_VAULT } = await import('../js/views/mindvault.js?v=knowledge-library-removed-v1');
if (originalDocument === undefined) delete globalThis.document;
else globalThis.document = originalDocument;

test('removes the library tab and page and falls back to the knowledge map', () => {
  const originalItems = S.items;
  const originalUi = S.ui;
  S.items = [];
  S.ui = {};
  try {
    assert.equal(HUB_TABS.learn.some(([tab]) => tab === 'library'), false);
    assert.ok(HUB_TABS.learn.some(([tab]) => tab === 'network'));
    assert.ok(HUB_TABS.learn.some(([tab]) => tab === 'map'));

    const html = VIEWS_VAULT.knowledge({ tab: 'library', params: new URLSearchParams('tab=library') });
    assert.match(html, /Mapa do Conhecimento/);
    assert.doesNotMatch(html, /Biblioteca|Pesquisar na biblioteca|Recorte/);

    ACTIONS.tag({ dataset: { v: 'cardiologia' } });
    assert.equal(S.ui.kmapSearch, 'cardiologia');
    assert.equal(globalThis.location.hash, '#/learn?tab=map');
  } finally {
    S.items = originalItems;
    S.ui = originalUi;
  }
});
