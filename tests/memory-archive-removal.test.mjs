import assert from 'node:assert/strict';
import test from 'node:test';

globalThis.location = { search: '?demo' };
const { S } = await import('../js/core.js');
const { db } = await import('../js/data.js');
const { removeMemoryArchiveData } = await import('../js/kinds.js');

test('removes all memory archive records and their photos, preserving other kinds', async () => {
  const originalItems = S.items;
  const originalPhotos = S.photos;
  const originalRemove = db.remove;
  const originalRemoveFiles = db.removeFiles;
  const removedItems = [];
  const removedFiles = [];
  S.items = [
    { id: 'memory-reel', kind: 'reel' },
    { id: 'memory-reflection', kind: 'reflect' },
    { id: 'memory-letter', kind: 'letter' },
    { id: 'task', kind: 'task' },
  ];
  S.photos = [{ id: 'memory-photo', item_id: 'memory-reel', path: 'user/memory.webp', thumb: 'user/memory-thumb.webp' }];
  db.remove = async (kind, id) => { removedItems.push([kind, id]); };
  db.removeFiles = async (paths) => { removedFiles.push(...paths); };

  try {
    assert.equal(await removeMemoryArchiveData(), 3);
    assert.deepEqual(removedItems, [
      ['items', 'memory-reel'],
      ['items', 'memory-reflection'],
      ['items', 'memory-letter'],
    ]);
    assert.deepEqual(removedFiles, ['user/memory.webp', 'user/memory-thumb.webp']);
    assert.deepEqual(S.items.map(item => item.id), ['task']);
    assert.equal(S.photos.length, 0);
  } finally {
    S.items = originalItems;
    S.photos = originalPhotos;
    db.remove = originalRemove;
    db.removeFiles = originalRemoveFiles;
  }
});
