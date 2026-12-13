import assert from 'node:assert/strict';
import test from 'node:test';
globalThis.location = {hash:'#/travel?tab=memories',search:'?demo',pathname:'/'};
globalThis.document = {addEventListener(){}};
const { S } = await import('../js/core.js');
const { memoryMap } = await import('../js/views/memory-map.js');
const { sampleData } = await import('../js/sample.js');
test('memory gallery filters by person and place, and resets on trip change', () => {
  const {items,photos} = sampleData();
  Object.assign(S,{items,photos,ui:{trip:items.find(x=>x.title==='Kyoto in autumn').id}});
  assert.match(memoryMap(),/2 fotos/);
  S.ui.memoryPerson='Leo';
  assert.match(memoryMap(),/1 foto/);
  S.ui.memoryPin=items.find(x=>x.title==='Jardim Botânico de Kyoto').id;
  assert.match(memoryMap(),/Nenhuma foto/);
  S.ui.trip=items.find(x=>x.title==='Lisbon & Sintra').id;
  assert.doesNotMatch(memoryMap(),/Jardim Botânico de Kyoto/);
  assert.equal(S.ui.memoryPerson,'');
});
