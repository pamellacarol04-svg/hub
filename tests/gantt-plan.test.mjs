import test from 'node:test';
import assert from 'node:assert/strict';
import {analyze,shifts} from '../js/views/gantt-plan.js';

const task=(id,end,duration,requires=[])=>({id,start:end-duration+1,end,duration,requires,project:'p'});
const a=task('a',3,3),b=task('b',5,2,['a']),c=task('c',6,1,['a']),d=task('d',8,2,['b','c']);
const plan=analyze([d,c,b,a]);
const move=(r,n)=>shifts(plan,r,n,(from,to)=>to-from,(day,v)=>day+v);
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
 S.items=[{kind:'project',id:'p',title:'Projeto'},...[
   {ganttFrom:'09:15',ganttTo:'10:45'}, {}, {start:day,ganttFrom:'23:00',ganttTo:'02:00'}
 ].map((data,i)=>({kind:'task',id:String(i),title:'Teste',parent_id:'p',data,day:i===2?addDays(day,1):day}))];
 const control=(key,v)=>ACTIONS['gt-control']({dataset:{key,v}});
 control('scale','hour');
 const page=ganttPage('');
 assert.equal((page.match(/\d\dh<\/span>/g)||[]).length,24);
 assert.match(page,/09:15 – 10:45/);
 assert.match(page,/Dia inteiro/);
 assert.match(page,/23:00 – 24:00/);
 control('nav','1');
 assert.match(ganttPage(''),/00:00 – 02:00/);
 control('scale','day');
 assert.match(ganttPage(''),/--ticks:14/);
});
