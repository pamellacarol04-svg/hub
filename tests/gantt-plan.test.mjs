import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {analyze,shifts} from '../js/views/gantt-plan.js';

const ganttCss=await readFile(new URL('../css/gantt.css',import.meta.url),'utf8');
const ganttView=await readFile(new URL('../js/views/gantt.js',import.meta.url),'utf8');
const task=(id,end,duration,requires=[])=>({id,start:end-duration+1,end,duration,requires,project:'p'});
const a=task('a',3,3),b=task('b',5,2,['a']),c=task('c',6,1,['a']),d=task('d',8,2,['b','c']);
const plan=analyze([d,c,b,a]);
const move=(r,n)=>shifts(plan,r,n,(from,to)=>to-from,(day,v)=>day+v);
test('Gantt rows use the reference surface and project color',()=>{
 assert.match(ganttCss,/\.gt-row\{[^}]*background:#fffffd\}/);
 assert.match(ganttCss,/\.gt-scroll\{[^}]*box-shadow:0 2px 3px rgba\(34,50,60,\.12\),0 14px 30px -18px rgba\(34,50,60,\.55\),0 28px 44px -34px rgba\(34,50,60,\.28\)/);
 assert.match(ganttCss,/\.gt-group\{background:rgba\(241,236,225,\.8\);color:#22323c\}/);
 assert.match(ganttCss,/\.gt-group \.gt-name\{background:#f1ece1;border-color:transparent;color:#2b6485\}/);
 assert.match(ganttCss,/\.gt-track\{background:#fff;color:#000;font-family:"Inter Tight"/);
 assert.match(ganttCss,/\.gt-day \.gt-axis \.gt-track\{background-image:linear-gradient\(to right,#d6d2c8 1px,transparent 1px\);background-size:calc\(100% \/ var\(--ticks\)\) 100%\}/);
 assert.doesNotMatch(ganttCss,/\.gt-day \.gt-track\{background-image:linear-gradient/);
 assert.match(ganttCss,/\.gt-lines\{[^}]*z-index:4\}/);
 assert.match(ganttCss,/\.gt-day \.gt-lines\{[^}]*stroke-width:2\.4px\}/);
 assert.match(ganttCss,/\.gt-today\{position:absolute;top:0;bottom:-1px;width:3px;pointer-events:none;background:#d06a86;z-index:1\}/);
 assert.doesNotMatch(ganttCss,/\.gt-axis \.gt-today:after|\.gt-hour \.gt-axis \.gt-today:after/);
 assert.match(ganttCss,/\.gt-weekend\{[^}]*background:rgba\(241,236,225,\.7\)/);
 assert.match(ganttCss,/\.gt-bar\{[^}]*background:color-mix\(in srgb,var\(--tone\) 30%,#fffffd\);border:2px solid var\(--tone\)!important/);
 assert.match(ganttCss,/\.gt-day \.gt-bar\{[^}]*border:3px solid color-mix\(in srgb,var\(--tone\) 82%,#7d394d\)!important/);
 assert.match(ganttView,/const palette = \['#D06A86','#7A5FD0','#C79A1E','#4F9468','#3B7EA1'\]/);
 assert.match(ganttView,/const toneFor = \(r, all\) => r\.color \|\| palette\[all\.indexOf\(r\.project\)%palette\.length\]/);
 assert.equal((ganttView.match(/const tone=toneFor\(r,all\);/g)||[]).length,2);
 assert.match(ganttView,/style="\$\{rect\(r\)\};--tone:\$\{tone\}"/);
 assert.match(ganttView,/style="stroke:\$\{tone\}"[\s\S]*?fill="\$\{tone\}"/);
 assert.match(ganttView,/class="gt-fill" style="width:\$\{r\.done\?100:0\}%"/);
});
test('Gantt grid follows the reference column and row dimensions',()=>{
 assert.match(ganttCss,/--label:250px/);
 assert.match(ganttCss,/--gt-row-height:34px/);
 assert.match(ganttCss,/grid-template-columns:var\(--label\) minmax\(0,1fr\)/);
 assert.match(ganttCss,/height:52px/);
 assert.match(ganttCss,/box-shadow:0 2px 3px rgba\(34,50,60,\.12\),0 14px 30px -18px rgba\(34,50,60,\.55\),0 28px 44px -34px rgba\(34,50,60,\.28\)/);
});
test('Gantt text uses Inter Tight with black labels',()=>{
 assert.match(ganttCss,/\.gt-tools\{font-family:"Inter Tight"[^}]*font-size:var\(--text-small\);color:#000\}/);
 assert.doesNotMatch(ganttView,/gt-help|Arraste uma barra/);
 assert.match(ganttCss,/\.gt-actions\{[^}]*font:var\(--text-small\) "Inter Tight"/);
 assert.match(ganttCss,/\.gt-group a\{color:#000[^}]*font-family:"Inter Tight"/);
 assert.match(ganttCss,/\.gt-group a\{[^}]*font-size:var\(--text-body\)/);
 assert.match(ganttCss,/\.gt-name \.gt-edit\{[^}]*font:400 var\(--text-body\)\/1\.55 "Inter Tight"[^}]*color:#000/);
 assert.match(ganttCss,/\.gt-name\{[^}]*font-size:var\(--text-body\)/);
 assert.match(ganttCss,/\.gt-track\{[^}]*background:#fff;color:#000;font-family:"Inter Tight"/);
 assert.match(ganttCss,/\.gt-day \.gt-axis \.gt-month-label\{top:0;[^}]*background:#fffffd[^}]*color:#000[^}]*font:600 var\(--text-small\) "Inter Tight"/);
 assert.match(ganttCss,/\.gt-day \.gt-axis \.gt-month-label:not\(:first-of-type\)\{border-left:0 !important\}/);
 assert.match(ganttCss,/\.gt-day \.gt-axis \.gt-month-label:not\(:first-of-type\)::before\{content:"";position:absolute;left:-1px;top:0;width:1px;height:100%;background:#d6d2c8\}/);
 assert.match(ganttCss,/\.gt-day \.gt-axis \.gt-day-label\{[^}]*font:500 var\(--text-small\) "Inter Tight"/);
 assert.match(ganttCss,/\.gt-day \.gt-axis \.gt-name\{[^}]*color:#000;font-family:"Inter Tight"/);
 assert.match(ganttCss,/\.gt footer\{[^}]*font-family:"Inter Tight"/);
});
test('critical path uses durations, not input ordering',()=>assert.deepEqual(plan.critical,new Set(['a','b','d'])));
test('a diamond shifts once and respects the latest predecessor',()=>{
 assert.equal(move(a,1).get(d),1);
 assert.equal(move(b,2).get(d),1);
 assert.equal(move(b,-1).has(d),false);
});
test('cycles are rejected',()=>assert.throws(()=>analyze([{...a,requires:['b']},b]),/circular/));
test('hourly shifts compare numeric minutes across midnight and at merges',()=>{
 const times=new Map([[a,-90],[b,960],[c,1020],[d,1440]]);
 const changes=shifts(plan,b,90,(x,y)=>y-x,(x,n)=>x+n,r=>times.get(r));
 assert.equal(changes.get(d),30);
});
test('hour view shows 24 columns, timed and all-day tasks, and navigates by day',async()=>{
 globalThis.location={hash:'#/career',pathname:'/',search:'?demo'};
 globalThis.document={addEventListener(){},querySelector(){return null}};
 globalThis.window={__testHarness:true,addEventListener(){}};
 const {ACTIONS,S,today,addDays}=await import('../js/core.js');
 const {ganttPage}=await import('../js/views/gantt.js');
 const day=today();
 S.items=[{kind:'project',id:'p',title:'Projeto'},{kind:'project',id:'p2',title:'Projeto 2'},...[
   {ganttFrom:'09:15',ganttTo:'10:45'}, {}, {start:day,ganttFrom:'23:00',ganttTo:'02:00'}
 ].map((data,i)=>({kind:'task',id:String(i),title:'Teste',parent_id:'p',data:{...data,requires:i===1?['0']:[]},day:i===2?addDays(day,1):day}))];
 S.items.push(
  {kind:'task',id:'p2a',title:'Tarefa A',parent_id:'p2',day,data:{start:day}},
  {kind:'task',id:'p2b',title:'Tarefa B',parent_id:'p2',day,data:{start:day,requires:['p2a']}}
 );
 const defaultPage=ganttPage('');
 assert.match(defaultPage,/class="gt gt-day"/);
 assert.match(defaultPage,/--ticks:31/);
 assert.match(defaultPage,/class="gt-month-label"/);
 const control=(key,v)=>ACTIONS['gt-control']({dataset:{key,v}});
 control('scale','hour');
 const page=ganttPage('');
 assert.equal((page.match(/\d\dh<\/span>/g)||[]).length,24);
 assert.match(page,/--gt-row-height:34px/);
 assert.match(page,/09:15 – 10:45/);
 assert.match(page,/Dia inteiro/);
 assert.match(page,/23:00 – 24:00/);
 assert.match(page,/data-task="0" style="[^"]*--tone:#D06A86"/);
 assert.match(page,/data-task="p2a" style="[^"]*--tone:#7A5FD0"/);
 assert.match(page,/style="stroke:#D06A86"/);
 assert.match(page,/fill="#D06A86" stroke="none"/);
 assert.match(page,/style="stroke:#7A5FD0"/);
 assert.match(page,/fill="#7A5FD0" stroke="none"/);
 control('nav','1');
 assert.match(ganttPage(''),/00:00 – 02:00/);
 control('scale','day');
 assert.match(ganttPage(''),/--ticks:31/);
});

test('Planning combines tasks and appointments without project controls', async t=>{
 t.mock.timers.enable({apis:['Date'],now:new Date(2030,0,2,9,30)});
 globalThis.location={hash:'#/plan?tab=gantt',pathname:'/',search:'?demo'};
 globalThis.document={addEventListener(){},querySelector(){return null}};
 globalThis.window={__testHarness:true,addEventListener(){}};
 const {S,ACTIONS,today}=await import('../js/core.js');
 const {VIEWS_VISION}=await import('../js/views/vision.js');
 const {VIEWS_WORK}=await import('../js/views/work.js');
 const day=today();
 S.items=[
  {kind:'project',id:'p',title:'Equipe'},
  {kind:'task',id:'linked',title:'Reunião',parent_id:'p',day},
  {kind:'task',id:'solo',title:'Revisão',day},
  {kind:'block',id:'apt',title:'Consulta',day,data:{start:'09:00',end:'10:30'}},
  {kind:'meeting',id:'duplicate',title:'Consulta',day,data:{time:'09:00'}},
  {kind:'event',id:'event',title:'Formatura',day,data:{time:'19:00'}},
  {kind:'task',id:'archived',title:'Arquivada',day,data:{archived:true}}
 ];
 const planning=()=>VIEWS_VISION.plan({tab:'gantt'});
 const page=planning();
 assert.match(page,/#\/plan\?tab=gantt/);
 assert.match(page,/data-action="agenda-entry" data-id="solo"/);
 assert.match(page,/data-id="linked"/);
 assert.match(page,/09:00 – 10:30/);
 assert.match(page,/Formatura/);
 assert.doesNotMatch(page,/Arquivada|duplicate|Equipe|projeto|gt-save|Caminho crítico|Dependências|Fase|Responsável/i);
 const control=(key,v)=>ACTIONS['gt-control']({dataset:{key,v}});
 control('scale','hour');
 assert.match(planning(),/left:37.5%;width:6.25%/);
 control('type','task');
 assert.doesNotMatch(planning(),/Consulta|Formatura/);
 control('type','appointment');
 assert.match(planning(),/Consulta/);
 assert.doesNotMatch(planning(),/Revisão|data-id="linked"/);
 const career=VIEWS_WORK.career({tab:'gantt'});
 assert.match(career,/data-task="linked"/);
 assert.doesNotMatch(career,/Consulta|Formatura|Revisão/);
 assert.match(planning(),/data-v="appointment" aria-pressed="true"/);
});

test('agenda moves and resizes blocks and tasks across days, preserving times',async()=>{
 const {agendaChange}=await import('../js/views/gantt.js');
 const row={item:{kind:'block'},task:false,start:'2030-01-01',end:'2030-01-01',from:'22:00',to:'23:30'};
 assert.deepEqual(agendaChange(row,null,2,false),{day:'2030-01-03',data:{endDay:null}});
 assert.equal(agendaChange(row,'end',2,false).data.endDay,'2030-01-03');
 assert.equal(agendaChange(row,'start',-1,false).day,'2029-12-31');
 assert.deepEqual(agendaChange(row,null,60,true).data,{start:'23:00',end:'00:30',endDay:'2030-01-02'});
 assert.deepEqual(agendaChange(row,'end',30,true).data,{start:'22:00',end:'00:00',endDay:'2030-01-02'});
 assert.equal(agendaChange({...row,to:'00:00'},'end',-30,true).data.end,'23:30');
 assert.equal(agendaChange(row,'start',30,true).data.start,'22:30');
 const task={...row,task:true,item:{kind:'task'}};
 assert.deepEqual(agendaChange(task,'end',1,false),{day:'2030-01-02',data:{start:'2030-01-01'}});
 assert.equal(agendaChange(task,null,-15,true).data.ganttFrom,'21:45');
});

test('completed rows stay in history and cancelling a pointer drag leaves the item intact',async t=>{
 t.mock.timers.enable({apis:['Date'],now:new Date(2030,0,2,9,30)});
 const {S,ACTIONS,today}=await import('../js/core.js');
 const {ganttPage,attachAgendaDrag}=await import('../js/views/gantt.js');
 const row={id:'open',kind:'block',day:today(),title:'Consulta',data:{start:'10:00',end:'11:00'}};
 S.items=[row,{kind:'task',id:'done',status:'done',day:today(),title:'Terminada'}];
 const before=structuredClone(S.items);
 ganttPage('plan');
 ACTIONS['gt-control']({dataset:{key:'type',v:'all'}});
 const html=ganttPage('plan');
 assert.doesNotMatch(html,/Terminada|Tarefa concluída/);
 assert.match(html,/data-edge="start"/);
 const original=globalThis.document;
 let down;
 const grid={parentElement:{scrollWidth:100,clientWidth:100},addEventListener(k,fn){if(k==='pointerdown') down=fn;}};
 const bar={dataset:{id:'open'},style:{cssText:'left:0'},parentElement:{getBoundingClientRect:()=>({width:1440})},setPointerCapture(){}};
 try {
  globalThis.document={querySelector:sel=>sel==='.gt-grid'?grid:null,body:{append(){}},createElement:()=>({style:{},remove(){}})};
  attachAgendaDrag(grid,{hour:true,span:1,start:row.day},[{item:row,start:row.day,end:row.day,from:'10:00',to:'11:00'}]);
  down({target:{closest:()=>bar,dataset:{}},isPrimary:true,button:0,clientX:50});
  bar.onpointermove({clientX:110,clientY:100});
  bar.onpointercancel();
  assert.equal(bar.style.cssText,'left:0');
  assert.deepEqual(S.items,before);
  const {db}=await import('../js/data.js');
  const originalSave=db.save;
  try {
   db.save=async (_,value)=>value;
   bar.addEventListener=bar.removeEventListener=()=>{};
   document.querySelector=()=>({appendChild(){}});
   down({target:{closest:()=>bar,dataset:{}},isPrimary:true,button:0,clientX:50});
   await bar.onpointerup({clientX:110,clientY:100});
   assert.deepEqual(S.items[0].data,{start:'11:00',end:'12:00',endDay:null});
  } finally {db.save=originalSave;}
 }finally{globalThis.document=original;}
});

test('planning hides expired appointments and keeps unfinished tasks and ongoing blocks',async t=>{
 t.mock.timers.enable({apis:['Date'],now:new Date(2030,0,2,9,30)});
 const {S,ACTIONS,today,addDays}=await import('../js/core.js');
 const {ganttPage}=await import('../js/views/gantt.js');
 const day=today(), yesterday=addDays(day,-1);
 S.items=[
  {kind:'event',day:yesterday,title:'Ontem'},
  {kind:'event',day,title:'Dia inteiro'},
  {kind:'meeting',day,title:'Anterior',data:{time:'08:30'}},
  {kind:'block',day,title:'Encerrado',data:{start:'08:30',end:'09:30'}},
  {kind:'block',day:yesterday,title:'Plantão',data:{start:'22:00',end:'10:00'}},
  {kind:'event',day,title:'Futuro',data:{time:'15:00'}},
  {kind:'task',day:yesterday,title:'Pendente',status:'todo'},
  {kind:'task',day,title:'Finalizada',status:'done'}
 ].map((item,i)=>({...item,id:String(i)}));
 ganttPage('plan');
 for(const [key,v] of [['scale','day'],['type','all'],['nav','0']]) ACTIONS['gt-control']({dataset:{key,v}});
 const html=ganttPage('plan');
 assert.doesNotMatch(html,/Ontem|Anterior|Encerrado|Finalizada/);
 for(const name of ['Dia inteiro','Plantão','Futuro','Pendente']) assert.ok(html.includes(name));
 t.mock.timers.tick(30*60000);
 assert.doesNotMatch(ganttPage('plan'),/Plantão/);
 assert.equal(S.items.length,8);
});

test('hourly planning shows only remaining dates across the year boundary and navigates by week',async t=>{
 t.mock.timers.enable({apis:['Date'],now:new Date(2026,11,30,12)});
 const {S,ACTIONS,today,addDays}=await import('../js/core.js');
 const {VIEWS_VISION}=await import('../js/views/vision.js');
 const planning=()=>VIEWS_VISION.plan({tab:'gantt'});
 const day=today();
 S.items=[
  {kind:'task',id:'full',title:'Estudar',day},
  {kind:'task',id:'start',title:'Ler',data:{start:day}},
  {kind:'task',id:'timed',title:'Aula',day,data:{ganttFrom:'12:00',ganttTo:'15:00'}},
  {kind:'task',id:'future',title:'Amanhã',day:addDays(day,1)},
  {kind:'block',id:'past',title:'Segunda',day:'2026-12-28',data:{start:'08:00',end:'10:00'}},
  {kind:'block',id:'night',title:'Virada',day:'2026-12-31',data:{start:'23:00',end:'01:00'}},
  {kind:'task',id:'next',title:'Próxima semana',day:'2027-01-04'},
  {kind:'task',id:'undated',title:'Sem data'}
 ];
 planning();
 for(const [key,v] of [['scale','hour'],['type','all'],['nav','0']]) ACTIONS['gt-control']({dataset:{key,v}});
 const html=planning();
 const bars=html.match(/<button class="gt-bar"[^>]*>/g);
 for(const id of ['full','start']){
  const bar=bars.find(b=>b.includes(`data-id="${id}"`));
  assert.match(bar,/left:0%;width:100%/);
 }
 assert.equal(html.match(/Tarefa · Dia inteiro/g)?.length,3);
 assert.match(html,/left:50%;width:12.5%/);
 assert.match(html,/Definir data/);
 assert.match(html,/Amanhã/);
 assert.doesNotMatch(html,/data-id="past"|data-v="2026-12-2[89]"/);
 assert.deepEqual([...html.matchAll(/data-agenda-day="([^"]+)"/g)].map(m=>m[1]),
   Array.from({length:5},(_,i)=>addDays('2026-12-30',i)));
 assert.match(html,/Nenhum item neste dia/);
 assert.doesNotMatch(html,/data-id="next"/);
 const night=bars.filter(b=>b.includes('data-id="night"'));
 assert.equal(night.length,2);
 assert.match(night[0],/23:00 – 24:00/);
 assert.match(night[1],/00:00 – 01:00/);
 const nav=v=>{ACTIONS['gt-control']({dataset:{key:'nav',v}});return planning()};
 const next=nav('1');
 assert.match(next,/data-id="next"/);
 assert.equal(next.match(/data-agenda-day=/g).length,7);
 assert.match(nav('-1'),/data-agenda-day="2026-12-30"/);
 assert.doesNotMatch(nav('-1'),/data-agenda-day="2026-12-2[1-9]"/);
 assert.match(nav('0'),/data-agenda-day="2027-01-03"/);
});

test('Agenda divider saves its width, adapts to narrow screens and resets',async()=>{
 const {setupAgendaWidth}=await import('../js/views/gantt.js');
 const old=globalThis.localStorage;
 let saved,width;
 const attrs=new Map();
 const handle={setPointerCapture(){},setAttribute:(k,v)=>attrs.set(k,v),getAttribute:k=>attrs.get(k),removeAttribute:k=>attrs.delete(k)};
 const grid={querySelector:()=>handle,parentElement:{clientWidth:1200},style:{setProperty:(k,v)=>width=v}};
 try{
  globalThis.localStorage={getItem:()=>saved,setItem:(k,v)=>saved=v};
  setupAgendaWidth(grid);
  assert.equal(width,'300px');
  handle.onpointerdown({button:0,isPrimary:true,clientX:300});
  handle.onpointerup({clientX:480});
  assert.equal(saved,'480');
  grid.parentElement.clientWidth=400;
  setupAgendaWidth(grid);
  assert.equal(width,'272px');
  grid.parentElement.clientWidth=1200;
  setupAgendaWidth(grid);
  assert.equal(width,'480px');
  handle.ondblclick();
  assert.equal(saved,'300');
 }finally{globalThis.localStorage=old;}
});

test('Agenda displays individual hex colors on labels and bars',async()=>{
 const {S,today}=await import('../js/core.js');
 const {fieldHtml,readForm}=await import('../js/kinds.js');
 const {VIEWS_VISION}=await import('../js/views/vision.js');
 const field={type:'color',k:'d.agendaColor',label:'Cor no Gantt'};
 S.items=['task','block'].map((kind,i)=>{
  const value=['#927ACE','#287E61'][i];
  const {row}=readForm({elements:{d__agendaColor:{value}}},[field],{kind,id:kind,title:kind,day:today()});
  assert.ok(fieldHtml(field,row).includes(value));
  return row;
 });
 const html=VIEWS_VISION.plan({tab:'gantt'});
 for(const color of ['#927ACE','#287E61']){
  assert.ok(html.includes('--tone:'+color));
  assert.ok(html.includes('--label-tone:'+color));
 }
 assert.match(html,/role="separator"/);
});

test('Planning hours displays active Eventos, including untimed and ongoing ones', async t=>{
 t.mock.timers.enable({apis:['Date'],now:new Date(2030,0,2,18,30)});
 const {S,ACTIONS,today}=await import('../js/core.js');
 const {VIEWS_VISION}=await import('../js/views/vision.js');
 const day=today();
 S.items=['Planejamento','Preparativos finais','Concluído','Cancelado','Planejamento'].map((status,i)=>({
  id:'party'+i,kind:'celebration',title:'Festa '+i,day,status,data:{time:['18:00',null,'20:00','21:00','09:00'][i]}
 }));
 const render=()=>VIEWS_VISION.plan({tab:'gantt'});
 render();
 for(const [key,v] of [['scale','hour'],['nav','0'],['type','all']]) ACTIONS['gt-control']({dataset:{key,v}});
 for(const filter of ['all','appointment']){
  ACTIONS['gt-control']({dataset:{key:'type',v:filter}});
  const html=render();
  assert.match(html,/Evento · 18:00 – 19:00.*Festa 0/);
  assert.match(html,/Evento · Dia inteiro.*Festa 1/);
  assert.match(html,/Festa 4/);
  assert.doesNotMatch(html,/Festa [23]/);
 }
 ACTIONS['gt-control']({dataset:{key:'type',v:'task'}});
 assert.doesNotMatch(render(),/Festa/);
 assert.equal(S.items[0].data.endTime,undefined);
});
