import assert from 'node:assert/strict';
import test from 'node:test';

globalThis.location = { hash: '#/career', pathname: '/', search: '?demo' };
globalThis.document = { addEventListener() {} };
globalThis.window = { __testHarness: true, addEventListener() {} };
const { ACTIONS, FORMS, hooks, S } = await import('../js/core.js');
const { db } = await import('../js/data.js');
const { byId } = await import('../js/kinds.js');
const { canAssignRaciResponsibility, projectRaciView } = await import('../js/views/project-raci.js?v=project-raci-test');
const { VIEWS_WORK } = await import('../js/views/work.js');

function makeProject(items, projectData = {}) {
  const project = { id: 'raci-project', kind: 'project', title: 'Projeto RACI', data: projectData };
  const firstContact = { id: 'raci-contact-1', kind: 'contact', title: 'Ana', parent_id: project.id, data: { role: 'Design' } };
  const secondContact = { id: 'raci-contact-2', kind: 'contact', title: 'Bia', data: { role: 'Produto' } };
  const task = { id: 'raci-task-1', kind: 'task', title: 'Preparar protótipo', parent_id: project.id, status: 'todo' };
  S.items = [project, firstContact, secondContact, task, ...items];
  return { project, firstContact, secondContact, task };
}

test('project route renders an accessible RACI tab with blank cells and incomplete-task signal', () => {
  const { project } = makeProject([]);
  const html = VIEWS_WORK.career({
    tab: 'projects',
    params: new URLSearchParams(`project=${project.id}&projectTab=raci`),
  });

  assert.match(html, /<h3><svg class="ic "[^>]*aria-hidden="true"><path d="M229\.66,[\s\S]*?<\/svg> <em>Matriz RACI<\/em><\/h3>/);
  assert.match(html, /Preparar protótipo/);
  assert.match(html, /class="raci-cell-value is-empty"/);
  assert.match(html, /Falta atribuir R ou A/);
  for (const role of ['Responsável pela execução', 'Responsável final', 'Consultado', 'Informado', 'Executor e responsável final']) {
    assert.ok(html.includes(role));
  }
  assert.match(html, /<nav class="pj-workspace-nav ftabs tabs" aria-label="Navegação do projeto">[\s\S]*<a href="[^"]+" class="ftab" aria-current="page"><span>Matriz RACI<\/span><\/a>/);
});

test('project workspace removes overview and routes legacy overview links to tasks', () => {
  const { project } = makeProject([]);
  const html = VIEWS_WORK.career({
    tab: 'projects',
    params: new URLSearchParams(`project=${project.id}&projectTab=overview`),
  });

  assert.match(html, /<a href="#\/career\?tab=projects&project=raci-project&projectTab=tasks" class="ftab" aria-current="page"><span>Tarefas<\/span><\/a>/);
  assert.doesNotMatch(html, /<span>Visão geral<\/span>/);
  assert.match(html, /class="pj-task-layout grid-2"/);
});

test('only one participant may hold A or R/A in a task row', () => {
  assert.equal(canAssignRaciResponsibility({ 'raci-contact-1': 'A' }, 'raci-contact-2', 'R/A'), false);
  assert.equal(canAssignRaciResponsibility({ 'raci-contact-1': 'R/A' }, 'raci-contact-2', 'A'), false);
  assert.equal(canAssignRaciResponsibility({ 'raci-contact-1': 'A' }, 'raci-contact-1', 'R/A'), true);
  assert.equal(canAssignRaciResponsibility({ 'raci-contact-1': 'A' }, 'raci-contact-2', 'R'), true);
});

test('rejects a second A assignment without saving it', async () => {
  const { project, firstContact, secondContact, task } = makeProject([]);
  project.data.raci = {
    participants: [firstContact.id, secondContact.id],
    assignments: { [task.id]: { [firstContact.id]: 'A' } },
  };
  const originalSave = db.save;
  const originalRerender = hooks.rerender;
  const originalQuery = document.querySelector;
  const originalCreate = document.createElement;
  const originalTimeout = globalThis.setTimeout;
  const notices = [];
  let saves = 0;
  db.save = async (_store, row) => { saves++; return row; };
  hooks.rerender = () => {};
  document.querySelector = selector => selector === '#toasts' ? { appendChild: element => notices.push(element.innerHTML) } : null;
  document.createElement = () => ({ className: '', innerHTML: '', remove() {} });
  globalThis.setTimeout = () => 0;
  try {
    await ACTIONS['raci-assign']({
      dataset: { id: project.id, task: task.id, contact: secondContact.id, value: 'R/A' },
    });
    assert.equal(saves, 0);
    assert.deepEqual(byId(project.id).data.raci.assignments[task.id], { [firstContact.id]: 'A' });
    assert.match(notices[0], /Cada tarefa pode ter apenas um A ou R\/A/);
  } finally {
    db.save = originalSave;
    hooks.rerender = originalRerender;
    if (originalQuery) document.querySelector = originalQuery;
    else delete document.querySelector;
    if (originalCreate) document.createElement = originalCreate;
    else delete document.createElement;
    globalThis.setTimeout = originalTimeout;
  }
});

test('cell edits persist immediately and participant removal clears only that participant', async () => {
  const { project, firstContact, secondContact, task } = makeProject([], {
    raci: { participants: ['raci-contact-1'], assignments: { 'raci-task-1': { 'raci-contact-1': 'R' } } },
  });
  const originalSave = db.save;
  const originalRerender = hooks.rerender;
  db.save = async (_store, row) => row;
  hooks.rerender = () => {};
  try {
    await FORMS['project-raci-add']({
      dataset: { id: project.id },
      elements: { participant: { value: secondContact.id } },
    });
    await ACTIONS['raci-assign']({
      dataset: { id: project.id, task: task.id, contact: secondContact.id, value: 'A' },
    });

    let savedProject = byId(project.id);
    assert.deepEqual(savedProject.data.raci.participants, [firstContact.id, secondContact.id]);
    assert.deepEqual(savedProject.data.raci.assignments[task.id], {
      [firstContact.id]: 'R',
      [secondContact.id]: 'A',
    });

    await ACTIONS['raci-remove-participant']({
      dataset: { id: project.id, contact: firstContact.id },
    });
    savedProject = byId(project.id);
    assert.deepEqual(savedProject.data.raci.participants, [secondContact.id]);
    assert.deepEqual(savedProject.data.raci.assignments[task.id], { [secondContact.id]: 'A' });
  } finally {
    db.save = originalSave;
    hooks.rerender = originalRerender;
  }
});
