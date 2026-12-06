import assert from 'node:assert/strict';
import test from 'node:test';

globalThis.location = { hash: '#/career', pathname: '/', search: '?demo' };
globalThis.document = { addEventListener() {} };
globalThis.window = { __testHarness: true, addEventListener() {} };
const memory = new Map();
globalThis.sessionStorage = { getItem: k => memory.get(k), setItem: (k,v) => memory.set(k,v) };
globalThis.localStorage = { removeItem() {} };
const { S } = await import('../js/core.js');
const { db } = await import('../js/data.js');
const { byId, save } = await import('../js/kinds.js');
const { readLayout, pack, updateLibrary, reconcileBlocks, templateTypes } = await import('../js/views/project-bento.js');
const { VIEWS_WORK } = await import('../js/views/work.js');

test('universal grid fills its 12 by 9 rectangle with no collisions', () => {
  const cells = readLayout({data:{}},templateTypes.Universal).cells;
  const taken = new Set();
  for (const c of cells) for(let x=c.x;x<c.x+c.w;x++) for(let y=c.y;y<c.y+c.h;y++){
    assert.ok(x>=1 && x<=12 && y>=1 && y<=9);
    assert.ok(!taken.has(x+','+y));
    taken.add(x+','+y);
  }
  assert.equal(taken.size,108);
  assert.deepEqual(pack(cells),cells);
});

test('persisted dashboard survives backend reload independently of a second project',async()=>{
  await db.init();
  const p=await save({kind:'project',title:'Projeto A',data:{visibleBlocks:['tasks','ideas'],blockOrder:['ideas','tasks']}});
  const q=await save({kind:'project',title:'Projeto B',data:{focus:'Conteúdo privado do B'}});
  await save({kind:'task',parent_id:p.id,title:'Tarefa do A',status:'done',data:{weight:3}});
  await save({kind:'task',parent_id:q.id,title:'Tarefa privada do B',status:'todo'});
  await updateLibrary(p,['ideas','tasks'],['tasks','progress']);
  await db.init();
  S.items=(await db.loadAll()).items;
  assert.deepEqual(byId(q.id).data,q.data);
  assert.deepEqual(byId(p.id).data.bento.cells.map(c=>c.type),['tasks','progress']);
  const html=VIEWS_WORK.career({tab:'projects',params:new URLSearchParams({project:p.id})});
  assert.match(html,/Tarefa do A/);assert.doesNotMatch(html,/Tarefa privada do B|Conteúdo privado do B/);
  assert.equal((html.match(/class="bento-cell /g)||[]).length,2);
});

test('library preserves duplicates, styles and intentional empty dashboards',()=>{
  const layout={cells:[{type:'tasks',id:'a',x:1,y:1,w:4,h:2,look:{filter:'Pendentes'}},{type:'tasks',id:'b',x:5,y:1,w:3,h:2,look:{filter:'Concluídas'}}]};
  const next=reconcileBlocks(layout,['tasks','journal']);
  assert.deepEqual(next.cells.slice(0,2),layout.cells);
  assert.equal(new Set(next.cells.map(c=>c.id)).size,3);
  assert.deepEqual(reconcileBlocks(next,[]).cells,[]);
  assert.deepEqual(readLayout({data:{bento:{cells:[]}}},templateTypes.Universal).cells,[]);
});
