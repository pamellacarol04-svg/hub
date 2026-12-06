import assert from 'node:assert/strict';
import test from 'node:test';

globalThis.location = { hash: '#/career', pathname: '/', search: '?demo' };
globalThis.document = { addEventListener() {} };
globalThis.window = { __testHarness: true, addEventListener() {} };
const memory = new Map();
globalThis.sessionStorage = { getItem: k => memory.get(k), setItem: (k,v) => memory.set(k,v) };
globalThis.localStorage = { removeItem() {} };
const { ACTIONS, S } = await import('../js/core.js');
const { db } = await import('../js/data.js');
const { byId, save } = await import('../js/kinds.js');
const { readLayout, pack, bentoGrid, bentoEditing, updateLibrary, reconcileBlocks, templateTypes, handleBentoCellClick } = await import('../js/views/project-bento.js');
const { gantt, taskPanel, stream } = await import('../js/views/project-records.js');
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

test('project dashboard blocks default to square corners', () => {
  const html = bentoGrid({
    id: 'square-block-project',
    data: { bento: { cells: [{ id: 'square-block', type: 'progress', x: 1, y: 1, w: 3, h: 2 }] } },
  }, ['progress'], () => '', { progress: 'Progresso' });
  assert.match(html, /--radius:0px/);
});

test('project dashboard edit mode moves blocks directly and provides a corner resize handle', async () => {
  const project = {
    id: 'bento-gestures-project',
    data: { bento: { cells: [{ id: 'gesture-block', type: 'progress', x: 1, y: 1, w: 3, h: 2 }] } },
  };
  bentoGrid(project, ['progress'], () => '', { progress: 'Progresso' });
  await ACTIONS['bento-edit']({ dataset: { id: project.id } });
  const html = bentoGrid(project, ['progress'], () => '<p>Conteúdo do bloco</p>', { progress: 'Progresso' });
  assert.equal(bentoEditing(project.id), true);
  assert.match(html, /bento-cell is-movable/);
  assert.match(html, /class="bento-resize-handle" data-gesture="size"/);
  assert.match(html, /Conteúdo do bloco<\/p><input aria-label="Selecionar Progresso" type="checkbox" value="gesture-block" data-bind="bento-select"/);
  assert.doesNotMatch(html, /bento-controls|Ajustar|3 × 2/);
  assert.doesNotMatch(html, /data-gesture="move"/);
  ACTIONS['bento-cancel']();
});

test('clicking a project block in edit mode opens its editor but ignores interactive controls', () => {
  const opened = [];
  const original = ACTIONS['bento-style'];
  ACTIONS['bento-style'] = button => opened.push(button.dataset.cell);
  const cell = { dataset: { cell: 'click-block' } };
  const grid = { contains: target => target === cell };
  const event = target => ({ currentTarget: grid, target });
  try {
    handleBentoCellClick(event({
      closest: selector => selector === '.bento-cell' ? cell : null,
    }));
    handleBentoCellClick(event({
      closest: selector => selector === '.bento-cell' ? cell : selector.includes('button') ? {} : null,
    }));
    assert.deepEqual(opened, ['click-block']);
  } finally {
    ACTIONS['bento-style'] = original;
  }
});

test('project Gantt renders overall project completion as a progress bar', () => {
  const originalItems = S.items;
  const project = {
    id: 'gantt-progress-project',
    kind: 'project',
    status: 'doing',
    data: { progressMethod: 'manual', manualProgress: 65 },
  };
  S.items = [project];
  try {
    const html = gantt(project);
    assert.match(html, /class="pj-gantt-track pj-gantt-progress-track" role="progressbar"/);
    assert.match(html, /aria-valuenow="65"/);
    assert.match(html, /style="width:65%"/);
  } finally {
    S.items = originalItems;
  }
});

test('project bento stream action buttons are marked for layout and navigation links are marked for removal', () => {
  const project = { id: 'bento-actions-project', kind: 'project', data: {} };
  for (const kind of ['projectLink', 'projectJournal', 'projectIdea', 'projectWait']) {
    assert.match(stream(project, kind), new RegExp(`data-action="pj-record"[^>]*data-kind="${kind}"`));
  }
  assert.match(taskPanel(project), /<a class="pj-workspace-more"[^>]*>Ver todas<\/a>/);
  assert.match(gantt(project), /<a class="pj-workspace-more"[^>]*>Abrir timeline<\/a>/);
});

test('Bento task card shows task count and status badges while retaining task actions', () => {
  const originalItems = S.items;
  const project = { id: 'bento-task-card-project', kind: 'project', title: 'Projeto', data: {} };
  S.items = [
    project,
    { id: 'task-done', kind: 'task', title: 'Concluída', parent_id: project.id, status: 'done', data: {} },
    { id: 'task-active', kind: 'task', title: 'Em andamento', parent_id: project.id, status: 'doing', data: {} },
    { id: 'task-pending', kind: 'task', title: 'Pendente', parent_id: project.id, status: 'todo', data: {} },
  ];
  try {
    const html = taskPanel(project, { bentoCard: true });
    assert.match(html, /05 · TASKS &amp; NEXT ACTIONS/);
    assert.match(html, /<h3>Tarefas do projeto<\/h3>/);
    assert.match(html, />3 tarefas<\/span>/);
    assert.match(html, /pj-task-status is-done">Concluído/);
    assert.match(html, /pj-task-status is-active">Em andamento/);
    assert.match(html, /pj-task-status is-pending">Pendente/);
    assert.match(html, /data-action="task-done"/);
    assert.match(html, /data-action="edit"/);
    assert.match(html, /data-kind="task">Adicionar tarefa/);
  } finally {
    S.items = originalItems;
  }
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
