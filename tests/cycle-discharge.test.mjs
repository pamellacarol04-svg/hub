import assert from 'node:assert/strict';
import test from 'node:test';

globalThis.location = { hash:'#/mind?tab=cycle', pathname:'/', search:'?demo' };
globalThis.document = { addEventListener() {} };
const { S, ACTIONS, BINDS, today, addDays } = await import('../js/core.js');
const { db } = await import('../js/data.js');
const { viewCycle } = await import('../js/views/cycle.js');

test('discharge is a separate daily record and does not start a period', async t => {
  t.mock.method(db, 'saveSettings', async patch => patch);
  const d = today();
  const old = {flow:'none', symptoms:['cramps'], note:'Teste'};
  S.settings = { data:{ cycle:{ logs:{[d]:old} } } };
  S.ui = { cyDay:d };
  const log = () => S.settings.data.cycle.logs[d];
  const mark = v => ACTIONS['cy-discharge']({dataset:{d,v}});
  assert.doesNotMatch(viewCycle(), /data-action="cy-discharge"[^>]*aria-pressed="true"/);
  await mark('present');
  for (const [k,value] of Object.entries({amount:'Pouca',color:'Branca',texture:'Cremosa',odor:'Habitual',itching:'Com prurido'})) {
    await BINDS['cy-discharge-field']({dataset:{d,k},value}, 'change');
    assert.equal(log().discharge[k],value);
  }
  assert.match(viewCycle(), /Seu primeiro registro/);
  assert.match(viewCycle(), /has-discharge/);
  S.ui.cyDay = addDays(d,1);
  assert.doesNotMatch(viewCycle(), /data-action="cy-discharge"/);
  S.ui.cyDay = d;
  await ACTIONS['cy-flow']({dataset:{d,v:'light'}});
  assert.match(viewCycle(), /<option selected>Cremosa/);
  await mark('absent');
  assert.equal(log().discharge,null);
  assert.doesNotMatch(viewCycle(), /has-discharge/);
  await mark('clear');
  assert.deepEqual(log(),{...old,flow:'light'});
});
