import assert from 'node:assert/strict';
import test from 'node:test';
globalThis.location = {hash:'#/travel?tab=itinerary',search:'?demo',pathname:'/'};
globalThis.document = {addEventListener(){}};
const { S } = await import('../js/core.js');
const { DEFS } = await import('../js/kinds.js');
const { instant,schedule,itinerary } = await import('../js/views/itinerary.js');
const { sampleData } = await import('../js/sample.js');
test('trip clock handles summer time and missing hours',()=>{
  assert.equal(instant('2026-07-01','12:00','Europe/Lisbon'),Date.parse('2026-07-01T11:00Z'));
  assert.equal(instant('2026-03-08','02:30','America/New_York'),null);
});
test('flight and stop share a timeline, convert dates and reject reversed arrivals',()=>{
  const {items}=sampleData();
  const t=items.find(x=>x.title==='Kyoto in autumn');
  Object.assign(S,{items,ui:{trip:t.id}});
  const rows=schedule(t,'Asia/Tokyo');
  assert.equal(rows.length,14);
  const r=rows.find(r=>r.x.title==='JL 60');
  assert.equal(r.arrival.time,'18:10');
  assert.notEqual(r.day,r.x.day);
  assert.equal(DEFS.flight.validate(r.x),undefined);
  assert.ok(DEFS.flight.validate({...r.x,data:{...r.d,arrivalDay:r.x.day}}));
  assert.match(itinerary(),/Quem chega e quando/);
  assert.match(itinerary(),/Fushimi Inari/);
  S.ui.trip=items.find(x=>x.title==='Lisbon & Sintra').id;
  assert.doesNotMatch(itinerary(),/JL 60/);
});
