import assert from 'node:assert/strict';
import test from 'node:test';
globalThis.location = {hash:'#/travel?tab=tripvault',search:'?demo',pathname:'/'};
globalThis.document = {addEventListener(){}};
const { S } = await import('../js/core.js');
const { tripPack, tripVault } = await import('../js/views/trip-vault.js');
test('trip folders isolate trips and exclude private documents and stops from print', () => {
  const trip = {kind:'trip',id:'a',title:'Kyoto',day:'2027-01-01'};
  S.ui = {trip:'a'};
  S.photos = [];
  S.items = [trip,
    {kind:'tripDoc',parent_id:'a',cat:'identity',title:'ID',body:'secret',data:{private:true}},
    {kind:'tripDoc',parent_id:'a',cat:'stay',title:'Hotel',body:'<test>'},
    {kind:'tripDoc',parent_id:'b',cat:'stay',title:'Other trip'},
    {kind:'stop',parent_id:'a',title:'Train',data:{code:'ABC123'}},
    {kind:'stop',parent_id:'a',title:'Bus',data:{code:'secret',private:true}}];
  const page = tripVault();
  assert.doesNotMatch(page,/secret|Other trip/);
  const folders = [...page.matchAll(/data-action="tv-folder" data-cat="([^"]*)" aria-pressed="(true|false)"><span aria-hidden="true"><img src="trip-vault-([a-z]+)-folder\.webp"/g)];
  assert.deepEqual(folders.map(m=>m[1]).sort(),['','car','flight','identity','insurance','other','stay','ticket']);
  assert.deepEqual(folders.filter(m=>m[2]==='true').map(m=>m[1]),['']);
  for (const folder of folders) assert.equal(folder[3],folder[1] || 'all');
  assert.match(page,/Todos<small>2 documentos/);
  S.ui.tripFolder='identity';
  assert.doesNotMatch(tripVault(),/Hotel/);
  const pack = tripPack(trip);
  assert.match(pack,/Hotel.*&lt;test&gt;/s);
  assert.match(pack,/ABC123/);
  assert.doesNotMatch(pack,/secret|Other trip|ID/);
});
