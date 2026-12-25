import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.location={hash:'#/travel',search:'?demo',pathname:'/'};
globalThis.document={addEventListener(){}};
const { S }=await import('../js/core.js');
const { tripTasks,prompts,promptText }=await import('../js/views/trip-tools.js');
const trip={kind:'trip',id:'t',title:'Sintra',day:'2027-03-23',data:{foodInfo:'Sem leite',groupInfo:'Duas pessoas',budget:{stay:{est:500}}}};
S.settings={currency:'BRL'};
test('prompts use selected trip context without private stops, attachments, codes or unrelated dietary data',()=>{
  S.ui={trip:'t'};
  S.items=[trip,{kind:'stop',title:'Museu',parent_id:'t',data:{code:'XYZ'}},
    {kind:'stop',title:'Particular',parent_id:'t',data:{private:true}},
    {kind:'stop',title:'Outra',parent_id:'z'},{kind:'tripDoc',title:'Identidade',parent_id:'t'}];
  assert.equal(prompts().match(/data-action="prompt-preview"/g).length,18);
  assert.match(promptText(trip,0),/Sem leite/);
  assert.match(promptText(trip,2),/Museu/);
  assert.doesNotMatch(promptText(trip,2),/Particular|XYZ|Outra|Identidade|Sem leite/);
  S.ui.promptTopic='Gastronomia';
  assert.equal(prompts().match(/data-action="prompt-preview"/g).length,3);
});
test('trip tasks isolate trips, filter by owner and report progress',()=>{
  S.ui={trip:'t'};
  S.items=[trip,{kind:'tripTask',id:'1',parent_id:'t',title:'Hotel',status:'Concluída',data:{owner:'Eu'}},
    {kind:'tripTask',id:'2',parent_id:'t',title:'Ingressos',status:'A fazer'},
    {kind:'tripTask',id:'3',parent_id:'z',title:'Outra viagem'}];
  assert.match(tripTasks(),/50%/);
  assert.doesNotMatch(tripTasks(),/Outra viagem/);
  S.ui.prepMine=true;
  assert.match(tripTasks(),/100%/);
  assert.doesNotMatch(tripTasks(),/Ingressos/);
});
test('lounge keeps trips separate and compares allowances without stacking',async()=>{
  const {lounge}=await import('../js/views/trip-tools.js');
  S.ui={trip:'t'};
  const perk={kind:'tripPerk',cat:'card',parent_id:'t',title:'Passe',data:{owner:'Ana',lounge:true,guests:2,bags:1}};
  S.items=[trip,perk,{...perk,data:{...perk.data,owner:'ana',guests:1,bags:3}},{...perk,parent_id:'x',title:'Outra viagem'}];
  const page=lounge();
  assert.doesNotMatch(page,/Outra viagem/);
  assert.equal(page.match(/scope="row"/g).length,1);
  assert.match(page,/<td>\+2<\/td><td>3<\/td>/);
});
