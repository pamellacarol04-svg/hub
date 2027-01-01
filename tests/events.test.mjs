import assert from 'node:assert/strict';
import test from 'node:test';
globalThis.location = {hash:'#/events',pathname:'/',search:'?demo'};
globalThis.document = {addEventListener(){}};
const { S } = await import('../js/core.js');
const { sampleData } = await import('../js/sample.js');
const { viewEvents } = await import('../js/views/events.js');
const { HUB_TABS } = await import('../js/hubs.js');
const { DEFS,fieldHtml } = await import('../js/kinds.js');
test('Event planner handles empty accounts, all pages and event isolation',()=>{
  Object.assign(S,{items:[],photos:[],ui:{},settings:{}});
  assert.match(viewEvents({}),/Seu primeiro evento/);
  Object.assign(S,sampleData());
  for (const [tab,label] of HUB_TABS.events) assert.ok(viewEvents({tab}).includes('<h2 aria-label="'+label+'">'));
  for(const [tab] of HUB_TABS.events) assert.doesNotMatch(viewEvents({tab}),/ev-hero|ev-gala-eventbar/);
  const profile=viewEvents({tab:'overview'}).match(/<dl class="profile">([\s\S]*?)<\/dl>/)[1];
  assert.doesNotMatch(profile,/Capacidade|Endereço|Orçamento/);
  assert.match(profile,/Tipo.*Data.*Horário.*Local.*Convidados.*Observações/s);
  assert.match(viewEvents({tab:'overview'}),/data-bind="party-select"/);
  assert.match(viewEvents({tab:'guests'}),/Clara Lima/);
  assert.match(viewEvents({tab:'seating'}),/Suíte da varanda/);
  assert.doesNotMatch(viewEvents({tab:'overview'}),/href="#\/events\?tab=budget"/);
  assert.match(viewEvents({tab:'payments'}),/Arranjos das mesas/);
  S.ui.partyId=S.items.find(x=>x.title==='Almoço de aniversário').id;
  for(const [tab] of HUB_TABS.events) assert.doesNotMatch(viewEvents({tab}),/Clara Lima|Arranjos das mesas|Flor de Maio/);
  for (const [kind,def] of Object.entries(DEFS)) if(kind.startsWith('party')||kind==='celebration') for(const field of def.fields) assert.ok(fieldHtml(field, {kind}));
});

test('Guest list counts people separately from replies and filters without changing totals',async()=>{
  const {parseGuests}=await import('../js/views/events.js');
  const ev={id:'party',kind:'celebration',title:'Festa',day:'2027-01-21',data:{capacity:2}};
  const [a,b]=parseGuests('Ágata; Família; Massa; Sem leite\nBia\tAmigos','party');
  assert.equal(b.data.group,'Amigos');
  assert.throws(()=>parseGuests(';Sem nome','party'));
  Object.assign(a,{id:'a',status:'Confirmado'});
  Object.assign(a.data,{partySize:3,children:1,companions:'José',table:'03',gift:true,sex:'Feminino',arrived:true});
  Object.assign(S,{items:[ev,a,{...b,id:'b'}],photos:[],settings:{},ui:{}});
  const render=tab=>viewEvents({tab});
  const html=render('guests');
  assert.match(html,/50% de respostas · 1 de 2 convites/);
  assert.match(html,/2 adultos · 1 criança/);
  assert.match(html,/Convidados<\/span><strong>4/);
  assert.match(html,/data-label="Sexo">Mulher/);
  const sexField=DEFS.partyGuest.fields.find(f=>f.k==='d.sex');
  assert.match(fieldHtml(sexField,a),/value="Feminino" selected>Mulher/);
  a.data.sex='Masculino';
  assert.match(fieldHtml(sexField,a),/value="Masculino" selected>Homem/);
  assert.match(render('guests'),/data-label="Sexo">Homem/);
  assert.match(html,/data-label="Sexo">—/);
  assert.deepEqual([...html.matchAll(/<th scope="col">([^<]+)<\/th>/g)].map(m=>m[1]),['Convidado','Grupo','Presença','Sexo','Faixa etária']);
  assert.match(html,/data-label="Faixa etária">—/);
  const ageField=DEFS.partyGuest.fields.find(f=>f.k==='d.ageGroup');
  for(const age of ['Menor de 5 anos','5 anos ou mais']){
    a.data.ageGroup=age;
    assert.ok(fieldHtml(ageField,a).includes(age));
    assert.ok(render('guests').includes(`data-label="Faixa etária">${age}</td>`));
  }
  a.data.ticket=true;
  assert.doesNotMatch(render('guests'),/guest-mark|data-label="(Pessoas|Restrições e acesso|Ingresso|Agradecimento)"/);
  assert.equal(a.data.ticket,true);
  assert.equal(a.data.meal,'Massa');
  assert.match(render('overview'),/Capacidade ultrapassada/);
  assert.match(render('overview'),/4 convidados · 1 pendente</);
  assert.match(render('seating'),/Sem quarto/);
  assert.doesNotMatch(render('seating'),/Mesa 03/);
  assert.equal(a.data.table,'03');
  assert.doesNotMatch(render('eventday'),/Chegadas|Presenças do dia|Pendências/);
  Object.assign(S.ui.guestFilters,{search:'jose',meal:'Massa',group:'Família',status:'Confirmado'});
  assert.doesNotMatch(render('guests'),/Bia/);
  assert.match(render('guests'),/Ágata/);
  assert.match(render('guests'),/50% de respostas/);
  assert.ok(DEFS.partyGuest.validate({data:{children:1.5}}));
});

test('Convites is absent from navigation and old links open Convidados',()=>{
  Object.assign(S,sampleData(),{ui:{}});
  assert.ok(!HUB_TABS.events.some(([key])=>key==='invites'));
  const html=viewEvents({tab:'invites'});
  assert.ok(html.includes('<h2 aria-label="Convidados">'));
  assert.doesNotMatch(html,/tab=invites|value="invites"|Convites e mensagens|Prepare as mensagens/);
});

test('Timeline merges entertainment and regular activities in time order without duplicating records',()=>{
  const event={id:'f',kind:'celebration',day:'2027-01-23',title:'Festa'};
  const entry=(kind,title,time)=>({id:title,parent_id:'f',kind,title,data:{time}});
  S.items=[event,entry('partySlot','Brinde','21:00'),entry('partyEntertainment','Banda','20:00'),entry('partyEntertainment','DJ','')];
  S.ui={};
  for(const tab of ['schedule','eventday']){
    const html=viewEvents({tab});
    assert.ok(html.indexOf('>Banda ')<html.indexOf('>Brinde '));
    assert.ok(html.indexOf('>Brinde ')<html.indexOf('>DJ '));
    assert.equal(html.match(/>Banda /g)?.length,1);
  }
  assert.equal(S.items.length,4);
});

test('Guest metrics filter the table, keep total counts and respect the event scope',async()=>{
  const {ACTIONS}=await import('../js/core.js');
  Object.assign(S,sampleData(),{ui:{}});
  const page=()=>viewEvents({tab:'guests'});
  page();
  const {hooks}=await import('../js/core.js');
  const old=hooks.rerender;
  try {
    hooks.rerender=()=>{};
    ACTIONS['ev-rsvp-filter']({dataset:{value:'Pendente'}});
    assert.match(page(),/Caio Luz/);
    assert.doesNotMatch(page(),/Clara Lima/);
    assert.match(page(),/75% de respostas/);
    ACTIONS['guest-reset']();
    assert.match(page(),/Clara Lima/);
  } finally {hooks.rerender=old;}
});

test('Empty event pages render without invalid progress and retired venue links open the overview',()=>{
  S.items=[{id:'ball',kind:'celebration',title:'Baile',day:'2027-01-23',data:{}}];
  S.ui={};
  for(const [tab] of HUB_TABS.events) assert.doesNotMatch(viewEvents({tab}),/NaN|undefined|Infinity/);
  assert.ok(!HUB_TABS.events.some(([key])=>['venue','design'].includes(key)));
  assert.match(viewEvents({tab:'design'}),/data-event-page="overview"/);
  assert.match(viewEvents({tab:'venue'}),/data-event-page="overview"/);
});

test('Schedule Gantt uses real times, midnight rollover, estimates and unscheduled entries',async()=>{
  const {slotRange}=await import('../js/views/events.js');
  const entry=(id,time,endTime,nextDay=false)=>({id,title:id,kind:'partySlot',parent_id:'dance',data:{time,endTime,nextDay}});
  const start=entry('Abertura','23:30','00:15'), late=entry('Final','00:30','',true);
  const show={...entry('Banda','',''),kind:'partyEntertainment'};
  assert.deepEqual(slotRange(start),{start:1410,end:1455,estimated:false});
  assert.deepEqual(slotRange(late),{start:1470,end:1500,estimated:true});
  assert.equal(slotRange(show),null);
  assert.ok(DEFS.partySlot.validate(entry('Nula','02:00','02:00')));
  assert.ok(DEFS.partyEntertainment.validate(entry('Incompleta','','01:00')));
  S.ui={};
  S.items=[{kind:'celebration',title:'Baile',id:'dance',day:'2027-01-23'},late,start,show];
  const html=viewEvents({tab:'schedule',params:new URLSearchParams('view=gantt')});
  assert.match(html,/gt-events/);
  const [,left,width]=html.match(/class="gt-bar"[^>]*left:([\d.]+)%;width:([\d.]+)%/);
  assert.ok(Math.abs(Number(left)-100*23.5/24)<0.001);
  assert.ok(Math.abs(Number(width)-100*0.5/24)<0.001);
  assert.match(html,/data-edge="start"/);
  assert.match(html,/data-edge="end"/);
  assert.match(html,/Dia do evento/);
  assert.match(html,/00:15 \(24 jan\)/);
  assert.match(html,/Horário a definir[\s\S]*Banda/);
  assert.doesNotMatch(html,/data-id="Final"/);
  assert.doesNotMatch(viewEvents({tab:'schedule'}),/gt-events/);
  assert.equal(late.data.endTime,'');
});

test('Event Gantt preserves estimates when moving and records explicit ends across midnight',async()=>{
  const {eventRow}=await import('../js/views/events.js');
  const {agendaChange,schedulePatch}=await import('../js/views/gantt.js?v=agenda-gantt9');
  const ev={id:'ev',day:'2027-01-23'};
  const item={kind:'partySlot',id:'a',parent_id:'ev',title:'Recepção',data:{time:'23:00'}};
  const row=eventRow(item,ev);
  function drag(edge,delta){
    const patch=schedulePatch(row,agendaChange(row,edge,delta,true),edge);
    return eventRow({...item,data:{...item.data,...patch.data}},ev);
  }
  const moved=drag('',90);
  assert.equal(moved.start,'2027-01-24');
  assert.equal(moved.from,'00:30');
  assert.equal(moved.estimated,true);
  const resized=drag('end',60);
  assert.equal(resized.to,'00:30');
  assert.equal(resized.end,'2027-01-24');
  assert.equal(resized.estimated,false);
  const midnight=drag('end',30);
  assert.equal(midnight.to,'00:00');
  assert.equal(midnight.end,ev.day);
});

test('Schedule links stay in one event, prevent cycles and flag overlaps',()=>{
  const slot=(id,time,requires=[])=>({kind:'partySlot',title:id,id,parent_id:'party',data:{time,requires}});
  const a=slot('Entrada','20:00'), b=slot('Jantar','20:15',[a.id]), c=slot('Dança','21:30',[b.id]);
  c.kind='partyEntertainment';
  const other={...slot('Outra','19:00'),parent_id:'other'};
  S.ui={};
  S.items=[{kind:'celebration',title:'Evento',id:'party',day:'2027-01-23'},a,b,c,other];
  const field=DEFS.partySlot.fields.find(f=>f.k==='d.requires');
  const html=fieldHtml(field,b);
  assert.match(html,/Entrada.*checked/);
  assert.doesNotMatch(html,/Outra|Jantar/);
  assert.equal(DEFS.partyEntertainment.validate(c),null);
  assert.match(DEFS.partySlot.validate(slot(a.id,'20:00',[c.id])),/indiretamente/);
  assert.match(DEFS.partySlot.validate(slot(a.id,'20:00',[other.id])),/deste evento/);
  const chart=()=>viewEvents({tab:'schedule',params:new URLSearchParams('view=gantt')});
  assert.match(chart(),/class="gt-lines"/);
  assert.match(chart(),/data-state="conflict"/);
  assert.match(viewEvents({tab:'schedule'}),/Depende de Entrada/);
  b.data.time='20:30';
  assert.doesNotMatch(chart(),/data-state="conflict"/);
});

test('Three-day event supports daily schedules, overnight activities and daily live views',async()=>{
  const {scheduleCalendar}=await import('../js/views/gantt.js?v=agenda-gantt9');
  const ev={kind:'celebration',title:'Formatura',id:'three',day:'2027-01-21',data:{endDay:'2027-01-23'}};
  assert.equal(DEFS.celebration.validate(ev),null);
  assert.ok(DEFS.celebration.validate({...ev,day:'2027-01-24'}));
  const entry=(id,data,kind='partySlot')=>({id,title:id,kind,parent_id:ev.id,data});
  S.ui={};
  S.items=[ev,entry('Abertura',{time:'23:30',endTime:'01:00'}),entry('Colação',{scheduleDate:'2027-01-22',time:'19:00'}),entry('Baile',{scheduleDate:'2027-01-23',time:'21:00'}),entry('Ana',{arrived:true,arrivalDays:['2027-01-23']},'partyGuest')];
  const calendar=scheduleCalendar(ev);
  const list=()=>viewEvents({tab:'schedule'});
  const day=()=>viewEvents({tab:'eventday'});
  assert.match(list(),/Dia 3 · 23 jan/);
  assert.match(list(),/Abertura.*Colação.*Baile/s);
  calendar.allDays=false;
  calendar.anchor='2027-01-22';
  assert.match(list(),/Abertura.*Colação/s);
  assert.doesNotMatch(list(),/Baile/);
  assert.match(day(),/Colação/);
  assert.match(viewEvents({tab:'schedule',params:new URLSearchParams('view=gantt')}),/Abertura.*Colação/s);
  calendar.anchor='2027-01-23';
  assert.match(day(),/Baile/);
  assert.doesNotMatch(day(),/Chegadas|✓ Chegou/);
  assert.match(list(),/Baile/);
  assert.doesNotMatch(list(),/Abertura|Colação/);
  assert.match(list(),/scheduleDate.*2027-01-23/);
});

test('Rooms provide individual places, isolate events, and preserve legacy tables',()=>{
  const ev={id:'farm',kind:'celebration',title:'Formatura',day:'2027-01-21'};
  const room={kind:'partyRoom',id:'r',parent_id:'farm',title:'Suíte azul',data:{capacity:1}};
  const guest={kind:'partyGuest',id:'a',parent_id:'farm',title:'Ana',status:'Confirmado',data:{roomId:'r',table:'01',partySize:3,companions:'Bia, Clara',companionRooms:{'["bia",1]':'r','["clara",1]':'offsite'}}};
  S.items=[ev,room,guest,{...room,id:'other',parent_id:'elsewhere',title:'Outro evento'},{...guest,id:'b',title:'Ausente',status:'Recusou'}];
  S.ui={};
  const render=()=>viewEvents({tab:'seating'});
  const html=render();
  assert.match(html,/Quarto de Bia/);
  assert.match(html,/Quarto de Clara/);
  assert.match(html,/Não pernoitam/);
  assert.match(html,/Capacidade ultrapassada em 1/);
  assert.doesNotMatch(html,/Outro evento|Ausente|Mesa 01/);
  assert.match(viewEvents({tab:'guests'}),/Suíte azul/);
  assert.ok(DEFS.partyRoom.validate({...room,id:'copy'}));
  assert.ok(DEFS.partyRoom.validate({...room,data:{capacity:1.5}}));
  room.data.archived=true;
  assert.doesNotMatch(render(),/Suíte azul/);
  assert.match(render(),/Sem quarto/);
  assert.equal(guest.data.table,'01');
});

test('Room map and list share independent companion assignments',async t=>{
  const {hooks,BINDS}=await import('../js/core.js');
  const {db}=await import('../js/data.js');
  const event={id:'farm2',kind:'celebration',title:'Festa',day:'2027-01-21'};
  const room={kind:'partyRoom',id:'room',parent_id:event.id,title:'Jardim',data:{capacity:2}};
  const guest={kind:'partyGuest',id:'g',parent_id:event.id,title:'Ana',status:'Confirmado',data:{roomId:'room',partySize:2,companions:'Bia'}};
  S.items=[event,room,guest];
  S.ui={};
  const render=(view='map')=>viewEvents({tab:'seating',params:new URLSearchParams({view})});
  assert.match(render(),/class="rm-map"/);
  t.mock.method(db,'save',async (_,row)=>row);
  const prev=hooks.rerender;
  hooks.rerender=()=>render();
  t.after(()=>{hooks.rerender=prev});
  const member=JSON.stringify(['bia',1]);
  const assign=value=>BINDS['guest-room']({dataset:{id:'g',member},value,closest:()=>({querySelectorAll:()=>[]})},'change');
  await assign('room');
  assert.match(render(),/2 de 2 vagas ocupadas/);
  assert.match(render('list'),/2 de 2 vagas ocupadas/);
  await assign('offsite');
  assert.match(render(),/1 de 2 vagas ocupadas/);
  assert.equal(S.items[2].data.roomId,'room');
  assert.equal(S.items[2].data.companionRooms[member],'offsite');
  await assign('');
  assert.equal(S.items[2].data.companionRooms[member],'');
});

test('Cancelled event tasks remain movable but do not count toward progress or deadlines',()=>{
  const ev={id:'party',kind:'celebration',title:'Festa',day:'2027-01-21'};
  const task={kind:'partyTask',parent_id:ev.id,day:'2020-01-01',data:{}};
  S.items=[ev,{...task,id:'done',title:'Feita',status:'Concluída'},{...task,id:'cancel',title:'Reserva antiga',status:'Cancelado'}];
  S.ui={};
  const board=viewEvents({tab:'checklist'});
  assert.match(board,/data-task-stage="Cancelado"[\s\S]*Reserva antiga/);
  assert.match(board,/100%/);
  assert.doesNotMatch(board,/Atrasada há/);
  assert.doesNotMatch(board,/Prazos até o evento/i);
  assert.match(board,/title="Prazo"/);
  const overview=viewEvents({tab:'overview'});
  assert.match(overview,/Tarefas<\/span><b>1\/1</);
  assert.doesNotMatch(overview,/Reserva antiga/);
});

test('Event day keeps dated lists and redirects retired views to live',async()=>{
  Object.assign(S,sampleData(),{ui:{}});
  const render=view=>viewEvents({tab:'eventday',params:new URLSearchParams({view})});
  assert.match(render('live'),/Simular horário/);
  for(const view of ['checkin','issues']){
    assert.equal(render(view),render('live'));
    assert.doesNotMatch(render(view),/view=(checkin|issues)|Registro de ocorrências/);
  }
  assert.match(render('live'),/ed-initials" aria-hidden="true">FM<\/span>/);
  assert.match(render('lists'),/Separar as chaves/);
  assert.match(render('timers'),/Avisar na metade/);
  const ev=S.items.find(x=>x.id===S.ui.partyId);
  const {scheduleCalendar}=await import('../js/views/gantt.js?v=agenda-gantt9');
  const cal=scheduleCalendar(ev);
  cal.anchor=cal.last;
  assert.doesNotMatch(render('lists'),/Separar as chaves/);
});

test('Midnight, overlapping activities and rehearsal delay preserve the saved schedule',async()=>{
  const {dayTimeline,dayPosition,delayedRows}=await import('../js/views/event-day.js');
  const rows=dayTimeline([
    {item:{id:'a'},start:'2027-01-21',end:'2027-01-22',from:'23:30',to:'01:00'},
    {item:{id:'b'},start:'2027-01-22',end:'2027-01-22',from:'00:30',to:'02:00'},
    {item:{id:'c'},start:'2027-01-22',end:'2027-01-22',from:'02:00',to:'03:00'}
  ],'2027-01-22');
  assert.equal(dayPosition(rows,35).active.length,2);
  assert.equal(dayPosition(rows,60).active.length,1);
  const shifted=delayedRows(rows,'b');
  assert.equal(shifted[1].end,125);
  assert.equal(dayPosition(shifted,120).next.start,125);
  assert.equal(rows[2].start,120);
});

test('Independent concurrent timers pause, resume, expire and restart',async()=>{
  const {changeTimer,timeLeft}=await import('../js/views/event-day.js');
  const x={duration:60000,until:61000};
  const paused=changeTimer(x,'pause',11000);
  assert.equal(timeLeft(paused,200000),50000);
  assert.equal(timeLeft(x,200000),0);
  const resumed=changeTimer(paused,'pause',201000);
  assert.equal(timeLeft(resumed,250000),1000);
  assert.equal(timeLeft(changeTimer(resumed,'restart',260000),261000),59000);
});

test('Adding time preserves pauses and restores the initial duration on restart',async()=>{
  const {changeTimer,timeLeft}=await import('../js/views/event-day.js');
  const timer={duration:60000,until:61000};
  const longer=changeTimer(timer,'add1',11000);
  assert.equal(timeLeft(longer,11000),110000);
  const paused=changeTimer(longer,'pause',21000);
  const extended=changeTimer(paused,'add5',22000);
  assert.equal(extended.until,null);
  assert.equal(timeLeft(extended,51000),400000);
  assert.equal(changeTimer(extended,'restart',51000).duration,60000);
  assert.equal(timeLeft(changeTimer(timer,'add1',97000),97000),60000);
});

test('Day timeline includes simultaneous activities, overnight slots and rehearsal time',async()=>{
  const {dayScale}=await import('../js/views/event-day.js');
  for(const [start,end,now] of [[1200,1440,1205],[-90,60,15],[0,1440,1439],[600,1500,100],[1320,1560,1420]]){
    const scale=dayScale([{start,end},{start,end:end-10}],now);
    assert.ok(scale.percent(start)>=0 && scale.percent(end)<=100);
    assert.ok(scale.percent(now)>=0 && scale.percent(now)<=100);
    assert.equal(scale.percent(scale.start+6*scale.step),100);
  }
  assert.equal(dayScale([],720).percent(720),50);
});

test('Gift pages keep recipients separate, include companions and ignore other events',()=>{
  const event={id:'f',kind:'celebration',title:'Festa',day:'2027-01-22'};
  const row=(kind,id,title,data={},parent_id='f')=>({kind,id,title,data,parent_id});
  const companion=JSON.stringify(['ana',JSON.stringify(['lia',1])]);
  S.ui={};
  S.items=[event,row('partyGuest','ana','Ana',{companions:'Lia',partySize:2}),
    row('partyGuest','b','Bia',{},'other'),row('partyGift','a','Taça',{quantity:'1',recipientIds:['ana',companion,'b']}),
    row('partyGift','c','Chinelo'),row('partyGift','d','Outro item',{},'other')];
  const show=id=>viewEvents({tab:'gifts',params:new URLSearchParams({gift:id})});
  assert.match(show('a'),/2 pessoas · Falta 1 unidade/);
  assert.match(show('a'),/checked><b>Lia<\/b>/);
  assert.doesNotMatch(show('a'),/Bia|Chinelo|Outro item/);
  assert.match(show('c'),/0 pessoas/);
  for(const id of ['c','d'])assert.match(show(id),/data-tone="blue" data-id="c"[\s\S]*gift-rings[\s\S]*Item 02/);
  assert.doesNotMatch(show('c'),/checked><b>/);
  assert.match(show('d'),/<ol aria-label="Quem recebe"><li>Ana<\/li><li>Lia<\/li>/);
  assert.match(show('d'),/aria-label="Abrir Taça"/);
  assert.match(show('d'),/aria-label="Editar Taça"/);
  assert.doesNotMatch(show('d'),/Outro item/);
});

test('Schedule shares the daily timeline and keeps the Gantt view separate',async()=>{
  const {scheduleCalendar}=await import('../js/views/gantt.js?v=agenda-gantt9');
  const ev={id:'line',kind:'celebration',title:'Festa',day:'2027-01-22',data:{endDay:'2027-01-23'}};
  S.ui={};
  S.items=[ev,...['Jantar','Baile'].map((title,i)=>({kind:'partySlot',title,id:title,parent_id:ev.id,data:{scheduleDate:i?ev.data.endDay:ev.day,time:'19:00',endTime:'21:00'}}))];
  const cal=scheduleCalendar(ev);
  cal.allDays=false;
  cal.anchor=ev.data.endDay;
  const html=viewEvents({tab:'schedule'});
  assert.match(html,/ed-hero[\s\S]*ed-band[^>]*Baile/);
  assert.doesNotMatch(html,/Jantar/);
  assert.doesNotMatch(viewEvents({tab:'schedule',params:new URLSearchParams('view=gantt')}),/ed-hero/);
});

test('Event covers stay isolated and use the last image with a thumbnail fallback',()=>{
  Object.assign(S,sampleData(),{ui:{}});
  const party=S.items.find(x=>x.kind==='celebration' && x.title==='Formatura');
  const lunch=S.items.find(x=>x.title==='Almoço de aniversário');
  S.ui.partyId=party.id;
  const overview=()=>viewEvents({tab:'overview'});
  assert.match(overview(),/data-photo="demo\/flowers_t.webp"/);
  S.photos.push({item_id:party.id,position:1,path:'new.webp',thumb:'small.webp'},
    {item_id:party.id,position:2,path:'doc.pdf',mime:'application/pdf'});
  assert.match(overview(),/data-photo="new.webp" data-photo-fallback="small.webp"/);
  S.ui.partyId=lunch.id;
  assert.match(overview(),/data-photo="demo\/ceramics_t.webp"/);
  assert.doesNotMatch(overview(),/new.webp/);
  S.photos=[];
  assert.match(overview(),/Adicionar uma capa/);
});

test('Subevents consolidate one level of costs and pending tasks without mixing records',()=>{
  const main={kind:'celebration',id:'main',title:'Formatura',day:'2032-12-01',data:{}};
  const child={...main,id:'child',title:'Missa',data:{mainEventId:'main'}};
  const other={...main,id:'other',title:'Aniversário'};
  const cost={kind:'partyCost',id:'c',parent_id:'main',amount:100,status:'Pago'};
  const task={kind:'partyTask',id:'t',parent_id:'child',title:'Convites',status:'A fazer'};
  Object.assign(S,{ui:{partyId:'main'},photos:[],settings:{},items:[main,child,other,cost,
    {...cost,id:'a',parent_id:'child',amount:25,status:'Em aberto'},
    {...cost,id:'b',parent_id:'other',amount:500},task,{...task,id:'done',status:'Concluída'}]});
  const show=()=>viewEvents({tab:'overview'});
  assert.match(show(),/Despesas previstas<b>[^<]*125[.,]00/);
  assert.match(show(),/Total pago<b>[^<]*100[.,]00/);
  assert.match(show(),/Tarefas pendentes<b>1<\/b>/);
  assert.match(show(),/data-action="party-open" data-id="child"/);
  S.ui.partyId='child';
  assert.match(show(),/Voltar para Formatura/);
  assert.doesNotMatch(show(),/Novo subevento|Despesas previstas<b>/);
  S.items=S.items.filter(x=>x!==main);
  assert.match(show(),/Novo subevento/);
});
