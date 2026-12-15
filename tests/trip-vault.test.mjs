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
  assert.match(page,/data-cat=""[^>]*><span><img src="\.\/trip-vault-all-folder\.png" alt="" aria-hidden="true"><\/span>/);
  assert.match(page,/data-cat="other"[^>]*><span><img src="\.\/trip-vault-folder\.png" alt="" aria-hidden="true"><\/span>/);
  assert.match(page,/data-cat="car"[^>]*><span><img src="\.\/trip-vault-car-folder\.png\?v=car-t" alt="" aria-hidden="true"><\/span>/);
  assert.match(page,/data-cat="stay"[^>]*><span><img src="\.\/trip-vault-stay-folder\.png" alt="" aria-hidden="true"><\/span>/);
  assert.match(page,/data-cat="identity"[^>]*><span><img src="\.\/trip-vault-identity-folder\.png" alt="" aria-hidden="true"><\/span>/);
  assert.match(page,/data-cat="flight"[^>]*><span><img src="\.\/trip-vault-flight-folder\.png\?v=flight-l" alt="" aria-hidden="true"><\/span>/);
  assert.match(page,/data-cat="insurance"[^>]*><span><img src="\.\/trip-vault-insurance-folder\.png" alt="" aria-hidden="true"><\/span>/);
  assert.match(page,/data-cat="ticket"[^>]*><span><img src="\.\/trip-vault-ticket-folder\.png" alt="" aria-hidden="true"><\/span>/);
  assert.equal((page.match(/trip-vault-folder\.png/g)||[]).length,1);
  assert.equal((page.match(/trip-vault-all-folder\.png/g)||[]).length,1);
  assert.equal((page.match(/trip-vault-car-folder\.png/g)||[]).length,1);
  assert.equal((page.match(/trip-vault-stay-folder\.png/g)||[]).length,1);
  assert.equal((page.match(/trip-vault-identity-folder\.png/g)||[]).length,1);
  assert.equal((page.match(/trip-vault-flight-folder\.png/g)||[]).length,1);
  assert.equal((page.match(/trip-vault-insurance-folder\.png/g)||[]).length,1);
  assert.equal((page.match(/trip-vault-ticket-folder\.png/g)||[]).length,1);
  S.ui.tripFolder='identity';
  assert.doesNotMatch(tripVault(),/Hotel/);
  const pack = tripPack(trip);
  assert.match(pack,/Hotel.*&lt;test&gt;/s);
  assert.match(pack,/ABC123/);
  assert.doesNotMatch(pack,/secret|Other trip|ID/);
});
