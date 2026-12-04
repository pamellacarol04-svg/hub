import assert from 'node:assert/strict';
import test from 'node:test';

globalThis.location = { search: '?demo' };
const { S } = await import('../js/core.js');
const { db } = await import('../js/data.js');
const { removeMindJournalData } = await import('../js/kinds.js');

test('removes journal entries and linked photos while preserving other mental wellness data', async () => {
  const originalItems = S.items;
  const originalPhotos = S.photos;
  const originalSettings = S.settings;
  const originalRemove = db.remove;
  const originalRemoveFiles = db.removeFiles;
  const originalQueueCalendarDeletions = db.queueCalendarDeletions;
  const removedItems = [];
  const removedFiles = [];
  const moodData = { feelings: { '2025-03-04': ['Ansioso'] }, moodNote: { '2025-03-04': 'Dia difícil' } };
  S.items = [
    { id: 'guided-entry', kind: 'journal', cat: 'prompt' },
    { id: 'gratitude-entry', kind: 'journal', cat: 'gratitude' },
    { id: 'free-entry', kind: 'journal', cat: 'free' },
    { id: 'trigger', kind: 'trigger' },
    { id: 'therapy', kind: 'therapy' },
  ];
  S.photos = [
    { id: 'journal-photo', item_id: 'guided-entry', path: 'user/journal.webp', thumb: 'user/journal-thumb.webp' },
    { id: 'therapy-photo', item_id: 'therapy', path: 'user/therapy.webp', thumb: null },
  ];
  S.settings = { ...S.settings, data: moodData };
  db.remove = async (kind, id) => { removedItems.push([kind, id]); };
  db.removeFiles = async paths => { removedFiles.push(...paths); };
  db.queueCalendarDeletions = async () => {};

  try {
    assert.equal(await removeMindJournalData(), 3);
    assert.deepEqual(removedItems, [
      ['items', 'guided-entry'],
      ['items', 'gratitude-entry'],
      ['items', 'free-entry'],
    ]);
    assert.deepEqual(removedFiles, ['user/journal.webp', 'user/journal-thumb.webp']);
    assert.deepEqual(S.items.map(item => item.id), ['trigger', 'therapy']);
    assert.deepEqual(S.photos.map(photo => photo.id), ['therapy-photo']);
    assert.deepEqual(S.settings.data, moodData);
  } finally {
    S.items = originalItems;
    S.photos = originalPhotos;
    S.settings = originalSettings;
    db.remove = originalRemove;
    db.removeFiles = originalRemoveFiles;
    db.queueCalendarDeletions = originalQueueCalendarDeletions;
  }
});
