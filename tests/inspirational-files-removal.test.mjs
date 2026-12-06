import assert from 'node:assert/strict';
import test from 'node:test';

globalThis.location = { hash: '#/learn?tab=swipe', pathname: '/', search: '?demo=1' };
const { S } = await import('../js/core.js');
const { HUB_TABS } = await import('../js/hubs.js?v=knowledge-library-removed-v1');
const originalDocument = globalThis.document;
globalThis.document = { addEventListener() {} };
const { VIEWS_VAULT } = await import('../js/views/mindvault.js?v=knowledge-library-removed-v1');
if (originalDocument === undefined) delete globalThis.document;
else globalThis.document = originalDocument;

test('removes the inspirational files tab and page while retaining saved files', () => {
  const originalItems = S.items;
  const originalUi = S.ui;
  const savedFile = { id: 'saved-inspiration', kind: 'swipe', title: 'Saved reference' };
  S.items = [savedFile];
  S.ui = {};
  try {
    assert.equal(HUB_TABS.learn.some(([tab]) => tab === 'swipe'), false);
    const html = VIEWS_VAULT.knowledge({ tab: 'swipe', params: new URLSearchParams('tab=swipe') });
    assert.doesNotMatch(html, /Arquivos inspiradores|Capturas de telas bem feitas|Adicionar capturas/);
    assert.match(html, /Mapa do Conhecimento/);
    assert.doesNotMatch(html, /Biblioteca/);
    assert.equal(S.items.includes(savedFile), true);
  } finally {
    S.items = originalItems;
    S.ui = originalUi;
  }
});
