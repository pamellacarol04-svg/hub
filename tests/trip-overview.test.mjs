import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.location = {hash:'#/travel',search:'?demo',pathname:'/'};
globalThis.document = {addEventListener(){}};
const {S,today,addDays} = await import('../js/core.js');
const {VIEWS_WORLD} = await import('../js/views/world.js');
const render = () => VIEWS_WORLD.travel({});

test('overview uses the upcoming trip and keeps cards scoped to the selection',()=>{
  S.ui = {};
  S.settings = {currency:'BRL',data:{packed:{a:['Casaco']}}};
  S.items = [
    {kind:'trip',id:'a',day:addDays(today(),2),title:'Costa & Serra',data:{packing:['Casaco','Tênis'],budget:{stay:{est:300,act:100}}}},
    {kind:'trip',id:'b',day:addDays(today(),-2),title:'Ilha'},
    {kind:'stop',parent_id:'a',day:addDays(today(),2),title:'Café'},
    {kind:'tripDoc',parent_id:'b',title:'Segredo'}
  ];
  S.photos = [{item_id:'b',path:'outra.jpg'}];
  const html = render();
  assert.match(html,/Faltam 2 dias/);
  assert.match(html,/1 de 2 na mala/);
  assert.match(html,/200[.,]00 disponíveis/);
  assert.match(html,/Café/);
  assert.doesNotMatch(html,/Segredo|outra.jpg/);
  S.ui.trip='b';
  assert.match(render(),/Concluída/);
  assert.doesNotMatch(render(),/Café|Casaco/);
  S.items=[];
  assert.match(render(),/Planejar viagem/);
});
