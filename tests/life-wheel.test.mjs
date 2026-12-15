import assert from 'node:assert/strict';
import test from 'node:test';
globalThis.location = {hash:'#/mind?tab=wheel',search:'?demo',pathname:'/'};
globalThis.document = { addEventListener(){}, createElement:()=>({remove(){}}), querySelector:()=>({appendChild(){}}) };
const { VIEWS_LIFE } = await import('../js/views/life.js');
const { S, ACTIONS, BINDS } = await import('../js/core.js');
const { db } = await import('../js/data.js');
const render = () => VIEWS_LIFE.mind({tab:'wheel'});
test('wheel updates the average, priorities and dated snapshots independently', async t => {
  t.mock.method(db,'save',async (_,row)=>({...row,id:crypto.randomUUID(),created_at:new Date().toISOString()}));
  t.mock.method(globalThis,'setTimeout',()=>0);
  const html = render();
  assert.equal((html.match(/data-bind="wheel-score"/g)||[]).length,10);
  assert.doesNotMatch(html, /data-bind="wheel-score" data-area="(spirit|community)"/);
  assert.equal((html.match(/<circle cx=/g)||[]).length,10);
  assert.match(html,/class="wheel-previous"/);
  assert.doesNotMatch(html,/Espiritualidade|Contribuição/);
  assert.match(html,/6,4<\/strong><span>Média das 10 áreas/);
  assert.match(html, /<article data-area="home"/);
  assert.equal((html.match(/data-action="wheel-goal"/g)||[]).length,3);
  const change = (id,value) => BINDS['wheel-score']({dataset:{area:id},value,style:{setProperty(key,n){assert.equal(key,'--score');assert.equal(n,value);}},nextElementSibling:{},closest:()=>({classList:{toggle(){}}})},'input');
  change('health',1);
  assert.match(render(),/wheel-low"><article[^>]*><h4>Saúde física/);
  await ACTIONS['wheel-save']({});
  assert.equal(Object.keys(S.items[0].data.scores).length,10);
  assert.doesNotMatch(render(), /class="wheel-previous"/);
  change('health',10);
  assert.match(render(), /class="wheel-previous"/);
  assert.equal(S.items[0].data.scores.health,1);
  assert.match(render(),/Histórico de avaliações/);
  Object.assign(S.items[0].data.scores,{spirit:1,community:1});
  S.ui={};
  assert.match(render(), /Média 5,0 \(12 áreas\)/);
  assert.match(render(), /5,8<\/strong><span>Média das 10 áreas/);
  assert.match(render(),/value="1" data-bind="wheel-score" data-area="health"/);
  for (const id in S.ui.wheel.scores) change(id,10);
  assert.match(render(),/Média das 10 áreas/);
  assert.match(render(),/10,0/);
});

test('radar maps all ten axes and keeps the initial axis during a drag', async () => {
  const { radarValue } = await import('../js/views/life-wheel.js');
  for (let axis = 0; axis < 10; axis++) {
    const angle = axis * Math.PI / 5;
    const value = axis + 1;
    assert.deepEqual(radarValue(14 * value * Math.sin(angle), -14 * value * Math.cos(angle)), {axis, value});
  }
  assert.equal(radarValue(0,0), null);
  assert.equal(radarValue(170,0), null);
  assert.deepEqual(radarValue(60,-98,0), {axis:0,value:7});
  assert.deepEqual(radarValue(0,70,0), {axis:0,value:1});
  assert.deepEqual(radarValue(0,-200,0), {axis:0,value:10});
});
