import assert from 'node:assert/strict';
import test from 'node:test';

globalThis.location = { search: '?demo' };
const { S } = await import('../js/core.js');
const { db } = await import('../js/data.js');
const { removeMediaHubData } = await import('../js/kinds.js');

test('removes media entries and linked photos and clears the retired reading goal', async () => {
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
    { id: 'book', kind: 'book' },
    { id: 'watch', kind: 'watch' },
    { id: 'podcast', kind: 'pod' },
    { id: 'game', kind: 'game' },
    { id: 'task', kind: 'task' },
  ];
  S.photos = [
    { id: 'book-cover', item_id: 'book', path: 'user/book.webp', thumb: 'user/book-thumb.webp' },
    { id: 'pod-cover', item_id: 'podcast', path: 'user/podcast.webp', thumb: null },
    { id: 'task-photo', item_id: 'task', path: 'user/task.webp', thumb: null },
  ];
  S.settings = { ...S.settings, data: { readingGoal: 20, visited: ['Portugal'], mood: { '2026-12-04': 4 } } };
  db.remove = async (kind, id) => { removedItems.push([kind, id]); };
  db.removeFiles = async paths => { removedFiles.push(...paths); };
  db.queueCalendarDeletions = async () => {};
  db.saveSettings = async patch => { savedSettings.push(patch); return { ...S.settings, ...patch }; };

  try {
    assert.equal(await removeMediaHubData(), 5);
    assert.deepEqual(removedItems, [
      ['items', 'book'],
      ['items', 'watch'],
      ['items', 'podcast'],
      ['items', 'game'],
    ]);
    assert.deepEqual(removedFiles, ['user/book.webp', 'user/book-thumb.webp', 'user/podcast.webp']);
    assert.deepEqual(S.items.map(item => item.id), ['task']);
    assert.deepEqual(S.photos.map(photo => photo.id), ['task-photo']);
    assert.deepEqual(savedSettings, [{ data: { visited: ['Portugal'], mood: { '2026-12-04': 4 } } }]);
    assert.deepEqual(S.settings.data, { visited: ['Portugal'], mood: { '2026-12-04': 4 } });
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
