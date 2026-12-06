import assert from 'node:assert/strict';
import test from 'node:test';

globalThis.location = { hash: '#/learn?tab=map', pathname: '/', search: '?demo=1' };
const { S } = await import('../js/core.js');
const { db } = await import('../js/data.js');
const { CLIP_STATUS, removeKnowledgeClipsData } = await import('../js/kinds.js');
const { HUB_TABS } = await import('../js/hubs.js?v=knowledge-library-removed-v1');
const originalDocument = globalThis.document;
globalThis.document = { addEventListener() {} };
const { VIEWS_VAULT } = await import('../js/views/mindvault.js?v=knowledge-library-removed-v1');
if (originalDocument === undefined) delete globalThis.document;
else globalThis.document = originalDocument;

test('removes the read-later tab and page while retaining the other knowledge areas', () => {
  const originalItems = S.items;
  const originalUi = S.ui;
  S.items = [];
  S.ui = {};
  try {
    assert.equal(HUB_TABS.learn.some(([tab]) => tab === 'inbox'), false);
    assert.ok(HUB_TABS.learn.some(([tab]) => tab === 'map'));
    assert.equal(HUB_TABS.learn.some(([tab]) => tab === 'library'), false);
    assert.equal(CLIP_STATUS.unread, undefined);
    const html = VIEWS_VAULT.knowledge({ tab: 'inbox', params: new URLSearchParams('tab=inbox') });
    assert.doesNotMatch(html, /Ler depois|Captura da web|Capturar no HUB|clip-form/);
    assert.match(html, /Mapa do Conhecimento/);
    assert.doesNotMatch(html, /Biblioteca/);
  } finally {
    S.items = originalItems;
    S.ui = originalUi;
  }
});

test('deletes saved clips and photos once while preserving other records and future clips', async () => {
  const originalItems = S.items;
  const originalPhotos = S.photos;
  const originalSettings = S.settings;
  const originalRemove = db.remove;
  const originalRemoveFiles = db.removeFiles;
  const originalQueueCalendarDeletions = db.queueCalendarDeletions;
  const originalSaveSettings = db.saveSettings;
  const removedItems = [];
  const removedFiles = [];
  const savedSettings = [];
  S.items = [
    { id: 'read-clip', kind: 'clip', status: 'read' },
    { id: 'pending-clip', kind: 'clip', status: 'unread' },
    { id: 'knowledge-note', kind: 'zettel' },
  ];
  S.photos = [
    { id: 'clip-photo', item_id: 'read-clip', path: 'user/clip.webp', thumb: 'user/clip-thumb.webp' },
    { id: 'note-photo', item_id: 'knowledge-note', path: 'user/note.webp', thumb: null },
  ];
  S.settings = { ...S.settings, data: { theme: 'mint' } };
  db.remove = async (table, id) => { removedItems.push([table, id]); };
  db.removeFiles = async paths => { removedFiles.push(...paths); };
  db.queueCalendarDeletions = async () => {};
  db.saveSettings = async patch => {
    savedSettings.push(patch);
    S.settings = { ...S.settings, ...patch };
    return S.settings;
  };

  try {
    assert.equal(await removeKnowledgeClipsData(), 2);
    assert.deepEqual(removedItems, [['items', 'read-clip'], ['items', 'pending-clip']]);
    assert.deepEqual(removedFiles, ['user/clip.webp', 'user/clip-thumb.webp']);
    assert.deepEqual(S.items.map(item => item.id), ['knowledge-note']);
    assert.deepEqual(S.photos.map(photo => photo.id), ['note-photo']);
    assert.deepEqual(savedSettings, [{ data: { theme: 'mint', knowledgeClipsCleared: true } }]);

    S.items.push({ id: 'new-library-clip', kind: 'clip', status: 'read' });
    assert.equal(await removeKnowledgeClipsData(), 0);
    assert.deepEqual(S.items.map(item => item.id), ['knowledge-note', 'new-library-clip']);
    assert.equal(savedSettings.length, 1);
  } finally {
    S.items = originalItems;
    S.photos = originalPhotos;
    S.settings = originalSettings;
    db.remove = originalRemove;
    db.removeFiles = originalRemoveFiles;
    db.queueCalendarDeletions = originalQueueCalendarDeletions;
    db.saveSettings = originalSaveSettings;
  }
});
