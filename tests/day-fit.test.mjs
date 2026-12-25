import test from 'node:test';
import assert from 'node:assert/strict';
import {freeTime,choices} from '../js/views/day-fit.js';
test('sobreposição, eventos sem fim e limites do dia',()=>{
 const ev=[{start:600,end:670},{start:580,end:620},{start:710,end:null}];
 assert.deepEqual(freeTime(ev,570,765),{available:10,total:75,gaps:[[570,580],[670,710],[740,765]]});
 assert.equal(freeTime(ev,615,730).available,0);
 assert.equal(freeTime(ev,800,765).total,0);
});
test('energia e janela disponível não removem prioridade urgente',()=>{
 const day='2026-12-25', tasks=[{id:1,day:'2026-12-24',cat:'high'},{id:2,day,data:{fitEnergy:'1',fitMinutes:10}},{id:3,day,data:{requires:[1]}},{id:4,status:'done'},{id:5,day:'2026-12-26'},{id:6,day,data:{ganttFrom:'15:00'}}];
 const r=choices(tasks,day,10,1);
 assert.deepEqual(r.map(x=>[x.t.id,x.fits]),[[1,false],[2,true]]);
 assert.equal(choices(tasks,day,25,2)[0].fits,true);
});
