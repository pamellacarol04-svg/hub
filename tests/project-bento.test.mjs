import assert from 'node:assert/strict';
import test from 'node:test';

globalThis.location = { hash: '#/career', pathname: '/', search: '?demo' };
const documentListeners = new Map();
globalThis.document = { addEventListener(type, listener) { documentListeners.set(type, listener); } };
globalThis.window = { __testHarness: true, addEventListener() {} };
const memory = new Map();
globalThis.sessionStorage = { getItem: k => memory.get(k), setItem: (k,v) => memory.set(k,v) };
globalThis.localStorage = { removeItem() {} };
const { ACTIONS, BINDS, FORMS, S, today, addDays } = await import('../js/core.js');
const { db } = await import('../js/data.js');
const { byId, save, DEFS, readForm, fieldHtml, hasDependencyCycle } = await import('../js/kinds.js');
const { readLayout, pack, bentoGrid, bentoEditing, currentLayout, updateLibrary, reconcileBlocks, templateTypes, applyTemplateStyle } = await import('../js/views/project-bento.js?v=project-task-pastel-v2');
const { gantt, taskPanel, stagePanel, roadmapPanel, stream, projectTasksView } = await import('../js/views/project-records.js?v=hours1-project-editor-v2');
const { VIEWS_WORK } = await import('../js/views/work.js');

test('project task tab presents tasks and linked notes in a two-column layout', () => {
  const previousItems = S.items;
  const project = { id: 'task-notes-layout-project', kind: 'project', title: 'Projeto', day: '2026-12-17', data: {} };
  S.items = [
    project,
    { id: 'task-notes-layout-task', kind: 'task', parent_id: project.id, title: 'Próxima entrega', status: 'todo', data: {} },
    { id: 'task-notes-layout-note', kind: 'zettel', title: 'Briefing', body: 'Referências [[Plano]] e [[Plano]]', data: { project: project.id, stage: 'highlighted' } },
  ];
  try {
    const html = projectTasksView(project);
    assert.match(html, /class="pj-task-layout grid-2"/);
    assert.match(html, /<em>Tarefas<\/em><\/h3>/);
    assert.match(html, /<em>Notas<\/em><\/h3>/);
    assert.match(html, /<g transform="scale\(10\.6666667\)" fill="none" stroke="currentColor" stroke-width="1\.75"[^>]*><path d="M5\.5 3\.5h9l4 4v13h-13zM14 3\.5v4\.5h4\.5M8\.5 12h7M8\.5 16h4\.5"\/><\/g>/);
    assert.match(html, /<section class="pj-task-project-card"[\s\S]*?<\/section>\s*<div class="pj-task-project-actions"/);
    assert.match(html, /<div class="pj-task-project-metric">\s*<div class="pj-task-project-progress"[^>]*><strong>\d+%<\/strong><span>FEITO<\/span><\/div>\s*<span class="pj-task-project-deadline">Prazo · [^<]+<\/span>/);
    assert.match(html, /Próxima entrega/);
    assert.match(html, /Briefing/);
    assert.match(html, /aria-label="Camada 3">(?:<i class="on"><\/i>){3}<i class=""><\/i>/);
    assert.match(html, /<span class="pj-task-note-links"><svg[\s\S]*?<\/svg> 1<\/span>/);
    assert.doesNotMatch(html, /Acompanhe as tarefas, notas e próximos passos deste projeto/);
    assert.match(html, /data-action="pj-record"[^>]*data-kind="zettel"/);
    assert.match(html, /data-action="pj-link-record"[^>]*data-kind="zettel"/);
    assert.match(html, /class="pj-project-task-row[^"]*"[\s\S]*class="pj-project-task-main"[\s\S]*class="pj-project-task-badges"[\s\S]*class="pj-project-task-project"/);
    assert.match(html, /class="pj-task-note-actions">[\s\S]*data-action="pj-record"[\s\S]*data-action="pj-link-record"/);
    assert.match(html, /data-action="project-archive"[^>]*>[\s\S]*?<\/button>\s*<div class="pj-task-note-actions">/);
    assert.doesNotMatch(html, /<section class="pj-workspace-card pj-task-notes">[\s\S]*?<div class="pj-task-note-actions">/);
    assert.match(html, /data-action="pj-project-done"/);
    assert.match(html, /data-action="pj-task-key"/);
    assert.match(html, /data-form="pj-task-quick-add"/);
    assert.doesNotMatch(html, /class="pj-tone-metrics"|class="pj-task-filters"|class="pj-task-controls"|Filtrar e organizar/);
  } finally {
    S.items = previousItems;
  }
});

test('completed project actions show the completed state instead of a completion action', () => {
  const previousItems = S.items;
  const project = { id: 'completed-project-actions', kind: 'project', title: 'Concluído', status: 'done', data: {} };
  S.items = [project];
  try {
    const html = projectTasksView(project);
    assert.match(html, /<button type="button" class="btn sm ghost" disabled aria-pressed="true">[\s\S]*Projeto concluído<\/button>/);
    assert.doesNotMatch(html, /data-action="pj-project-done"/);
  } finally {
    S.items = previousItems;
  }
});

test('opening a project note shows the detail view and its actions', () => {
  const previousItems = S.items;
  const previousDocument = globalThis.document;
  const project = { id: 'note-modal-project', kind: 'project', title: 'Projeto da nota', data: {} };
  const note = { id: 'note-modal-record', kind: 'zettel', title: 'Nota de teste', body: 'Conteúdo', created_at: today(), data: { project: project.id } };
  const modal = {
    innerHTML: '',
    className: '',
    open: false,
    showModal() { this.open = true; },
    close() { this.open = false; },
    querySelector() { return null; },
  };
  S.items = [project, note];
  globalThis.document = { ...previousDocument, querySelector: selector => selector === '#modal' ? modal : null };
  try {
    ACTIONS['pj-record']({ dataset: { id: project.id, kind: 'zettel', record: note.id } });
    assert.equal(modal.className, 'pj-note-editor');
    assert.match(modal.innerHTML, /<h1 id="nb-title">Nota de teste<\/h1>/);
    assert.match(modal.innerHTML, /data-action="pj-note-modal-archive"/);
    assert.match(modal.innerHTML, /data-action="pj-note-modal-pin"/);
    assert.match(modal.innerHTML, /data-action="pj-note-modal-edit"/);
    assert.doesNotMatch(modal.innerHTML, /Voltar ao mural/);
  } finally {
    S.items = previousItems;
    globalThis.document = previousDocument;
  }
});

test('project note editor provides formatting and persists its custom fields', () => {
  const previousItems = S.items;
  const previousDocument = globalThis.document;
  const project = { id: 'note-editor-project', kind: 'project', title: 'Projeto da nota', data: {} };
  const note = {
    id: 'note-editor-record', kind: 'zettel', title: 'Nota editável', parent_id: 'course-kept',
    body: 'Texto inicial', data: { project: project.id, noteType: 'note', stage: 'captured' },
  };
  const modal = {
    innerHTML: '',
    className: '',
    open: false,
    showModal() { this.open = true; },
    close() { this.open = false; },
    querySelector() { return null; },
  };
  S.items = [project, note];
  globalThis.document = { ...previousDocument, querySelector: selector => selector === '#modal' ? modal : null };
  try {
    ACTIONS['pj-note-modal-edit']({ dataset: { id: note.id, project: project.id } });
    assert.equal(modal.className, 'pj-note-form pj-note-form-edit');
    assert.match(modal.innerHTML, /data-format="wikilink"/);
    assert.match(modal.innerHTML, /name="d__project"/);
    assert.match(modal.innerHTML, /name="d__stage"/);
    assert.match(modal.innerHTML, /name="d__noteColor"/);
    assert.match(modal.innerHTML, /name="d__pinned"/);

    const form = {
      elements: {
        title: { value: 'Título atualizado' },
        d__noteType: { value: 'idea' },
        d__project: { value: project.id },
        d__stage: { value: 'highlighted' },
        body: { value: 'Novo conteúdo' },
        d__summary: { value: 'Resumo atualizado' },
        d__tags: { value: 'planejamento, revisão' },
        d__noteColor: { value: '#DDEFE4' },
        d__pinned: { checked: true },
      },
      querySelector() { return null; },
      querySelectorAll() { return []; },
    };
    const { row, error } = readForm(form, S.ui.editFields, note);
    assert.equal(error, undefined);
    assert.equal(row.title, 'Título atualizado');
    assert.equal(row.parent_id, 'course-kept');
    assert.equal(row.body, 'Novo conteúdo');
    assert.deepEqual(row.data, {
      project: project.id, noteType: 'idea', stage: 'highlighted',
      summary: 'Resumo atualizado', tags: ['planejamento', 'revisão'],
      noteColor: '#DDEFE4', pinned: true,
    });

    ACTIONS['pj-record']({ dataset: { id: project.id, kind: 'zettel' } });
    assert.equal(modal.className, 'pj-note-form');
    assert.match(modal.innerHTML, /Nova nota/);
    assert.match(modal.innerHTML, /name="d__project"[^>]*><option value="" >Sem projeto<\/option><option value="note-editor-project" selected>Projeto da nota<\/option>/);
  } finally {
    S.items = previousItems;
    globalThis.document = previousDocument;
  }
});

test('meeting note editor saves its color and renders interactive checklist items', async () => {
  const previousItems = S.items;
  const previousSave = db.save;
  const color = '#DDEFE4';
  const meeting = {
    id: 'meeting-color-note',
    kind: 'meeting',
    title: 'Reunião colorida',
    day: '2026-12-17',
    body: '- [ ] Próxima ação\n- [x] Feita\n[[Nota vinculada]]',
    data: { time: '10:00', noteColor: color, stage: 'highlighted', project: 'meeting-linked-project' },
  };
  const project = { id: 'meeting-linked-project', kind: 'project', title: 'Projeto vinculado' };
  S.items = [meeting, project];

  try {
    const palette = DEFS.meeting.fields.find(field => field.type === 'palette');
    const noteField = DEFS.meeting.fields.find(field => field.k === 'body');
    const stageField = DEFS.meeting.fields.find(field => field.k === 'd.stage');
    assert.ok(palette);
    assert.ok(noteField?.noteToolbar && noteField.wikilinks);
    assert.ok(stageField?.render === false);
    assert.match(fieldHtml(palette, meeting), new RegExp(`name="d__noteColor" value="${color}" checked`));
    assert.match(fieldHtml(noteField, meeting), /data-format="bold"[\s\S]*data-format="wikilink"[\s\S]*aria-label="Etapa da nota"[\s\S]*data-note-editor/);

    const { row, error } = readForm({
      elements: {
        title: { value: meeting.title },
        day: { value: meeting.day },
        d__time: { value: '10:00' },
        d__project: { value: project.id },
        d__who: { value: '' },
        d__stage: { value: 'highlighted' },
        body: { value: meeting.body },
        d__actions: { value: '' },
        d__noteColor: { value: color },
      },
    }, DEFS.meeting.fields, meeting);
    assert.equal(error, undefined);
    assert.equal(row.data.noteColor, color);
    assert.equal(row.data.stage, 'highlighted');
    const html = VIEWS_WORK.career({ tab: 'meetings' });
    assert.match(html, /class="meeting-grid-container"><div class="meet-list nb-grid"/);
    assert.match(html, new RegExp(`<article class="meet card lined" data-action="meeting-note-open" data-id="${meeting.id}"`));
    assert.match(html, new RegExp(`data-action="meeting-note-open" data-id="${meeting.id}"`));
    assert.match(html, new RegExp(`style="--pj-note-color:${color}"`));
    assert.match(html, /type="checkbox"[^>]*data-action="meeting-note-check"[^>]*data-line="0"/);
    assert.match(html, /type="checkbox"[^>]*data-line="1" checked/);
    assert.match(html, /class="pj-task-note-foot">[\s\S]*class="pj-task-note-layers"[^>]*aria-label="Camada 3: Destacada"/);
    assert.match(html, /class="pj-task-note-links" title="1 nota vinculada"/);
    assert.match(html, /class="pj-task-note-links" title="1 nota vinculada"[\s\S]*?<\/span><button type="button" class="hilite hl-blue pj-task-note-project" data-action="proj-open" data-id="meeting-linked-project">Projeto vinculado<\/button>/);

    db.save = async (_table, saved) => saved;
    await ACTIONS['meeting-note-check']({ dataset: { id: meeting.id, line: '0' }, checked: true });
    assert.equal(S.items.find(item => item.id === meeting.id).body, '- [x] Próxima ação\n- [x] Feita\n[[Nota vinculada]]');
  } finally {
    S.items = previousItems;
    db.save = previousSave;
  }
});

test('meeting reader exposes archive and pin controls with working list states', async () => {
  const previousItems = S.items;
  const previousSave = db.save;
  const previousDocument = globalThis.document;
  const previousUi = { ...S.ui };
  const modal = {
    innerHTML: '',
    className: '',
    open: false,
    showModal() { this.open = true; },
    querySelector() { return null; },
  };
  globalThis.document = { addEventListener() {}, querySelector: () => modal };
  S.items = [
    { id: 'meeting-archive-pin-a', kind: 'meeting', title: 'Reunião recente', day: '2026-12-18', body: '**Negrito**\n==Realce==\n[[Nota vinculada]]\n> Citação\n#etiqueta', data: {} },
    { id: 'meeting-archive-pin-b', kind: 'meeting', title: 'Reunião fixada', day: '2026-12-17', data: {} },
  ];
  db.save = async (_table, meeting) => meeting;

  try {
    ACTIONS['meeting-note-open']({ dataset: { id: 'meeting-archive-pin-a' } });
    assert.match(modal.innerHTML, /data-action="meeting-note-archive"[^>]*>[\s\S]*Arquivar/);
    assert.match(modal.innerHTML, /data-action="meeting-note-pin"[^>]*>[\s\S]*Fixar/);
    assert.match(modal.innerHTML, /class="nb-reader nb-note meeting-note-reader"/);
    assert.match(modal.innerHTML, /<strong>Negrito<\/strong>/);
    assert.match(modal.innerHTML, /<mark>Realce<\/mark>/);
    assert.match(modal.innerHTML, /data-action="z-open" data-v="Nota vinculada">Nota vinculada<\/button>/);
    assert.match(modal.innerHTML, /<div class="nb-connections">[\s\S]*?<button type="button" class="nb-link" data-action="z-open" data-v="Nota vinculada">Nota vinculada<\/button>/);
    assert.match(modal.innerHTML, /<blockquote class="meet-note-quote">Citação<\/blockquote>/);
    assert.match(modal.innerHTML, /data-action="tag" data-v="etiqueta">#etiqueta<\/button>/);

    await ACTIONS['meeting-note-archive']({ dataset: { id: 'meeting-archive-pin-a' } });
    assert.equal(byId('meeting-archive-pin-a').data.archived, true);
    assert.doesNotMatch(VIEWS_WORK.career({ tab: 'meetings' }), /Reunião recente/);
    ACTIONS['meeting-archive-view']();
    assert.match(VIEWS_WORK.career({ tab: 'meetings' }), /Reunião recente/);

    await ACTIONS['meeting-note-archive']({ dataset: { id: 'meeting-archive-pin-a' } });
    assert.equal(byId('meeting-archive-pin-a').data.archived, false);
    await ACTIONS['meeting-note-pin']({ dataset: { id: 'meeting-archive-pin-b' } });
    const activeHtml = VIEWS_WORK.career({ tab: 'meetings' });
    assert.equal(byId('meeting-archive-pin-b').data.pinned, true);
    assert.ok(activeHtml.indexOf('Reunião fixada') < activeHtml.indexOf('Reunião recente'));
  } finally {
    S.items = previousItems;
    S.ui = previousUi;
    db.save = previousSave;
    globalThis.document = previousDocument;
  }
});

test('note toolbar keeps selected text when its button takes focus', () => {
  const textarea = {
    value: 'Selecionado',
    selectionStart: 0,
    selectionEnd: 11,
    setRangeText(text, start, end) {
      this.value = this.value.slice(0, start) + text + this.value.slice(end);
    },
    setSelectionRange(start, end) { this.selectionStart = start; this.selectionEnd = end; },
    focus() {},
    dispatchEvent() {},
  };
  const form = { elements: { body: textarea } };
  const button = {
    dataset: { format: 'bold' },
    closest(selector) { return selector === 'form' ? form : null; },
  };
  const pointerdown = documentListeners.get('pointerdown');
  assert.equal(typeof pointerdown, 'function');
  pointerdown({ target: { closest: () => button } });
  textarea.selectionStart = textarea.selectionEnd = textarea.value.length;
  ACTIONS['pj-note-format'](button);
  assert.equal(textarea.value, '**Selecionado**');
});

test('note formatting targets named FAART textareas', () => {
   const textarea = {
     value: 'Texto',
     selectionStart: 0,
     selectionEnd: 5,
     setRangeText(text, start, end) { this.value = this.value.slice(0, start) + text + this.value.slice(end); },
     setSelectionRange(start, end) { this.selectionStart = start; this.selectionEnd = end; },
     focus() {},
     dispatchEvent() {},
   };
   const form = { elements: { namedItem(name) { return name === 'body__faart' ? textarea : null; } } };
   const button = {
     dataset: { format: 'bold', target: 'body__faart' },
     closest(selector) { return selector === 'form' ? form : null; },
   };
   ACTIONS['pj-note-format'](button);
   assert.equal(textarea.value, '**Texto**');
});

test('project task cards toggle key tasks and add tasks inline', async () => {
  const previousItems = S.items;
  const previousSave = db.save;
  const project = { id: 'quick-task-project', kind: 'project', data: {} };
  const task = { id: 'quick-task-existing', kind: 'task', parent_id: project.id, title: 'Rascunho', status: 'todo', data: {} };
  S.items = [project, task];
  db.save = async (_kind, row) => ({ ...row, id: row.id || 'quick-task-created' });
  try {
    await ACTIONS['pj-task-key']({ dataset: { id: task.id } });
    assert.equal(S.items.find(item => item.id === task.id).data.keyTask, true);

    const title = { value: ' Revisar proposta ' };
    const form = { dataset: { id: project.id }, elements: { title }, reset: () => { title.value = ''; } };
    await FORMS['pj-task-quick-add'](form);
    const created = S.items.find(item => item.id === 'quick-task-created');
    assert.equal(created.title, 'Revisar proposta');
    assert.equal(created.parent_id, project.id);
    assert.equal(created.status, 'todo');
    assert.equal(title.value, '');
  } finally {
    db.save = previousSave;
    S.items = previousItems;
  }
});

test('universal grid groups the overview cards above the execution area', () => {
  const cells = readLayout({data:{}},templateTypes.Universal).cells;
  const taken = new Set();
  for (const c of cells) for(let x=c.x;x<c.x+c.w;x++) for(let y=c.y;y<c.y+c.h;y++){
    assert.ok(x>=1 && x<=12 && y>=1 && y<=15);
    assert.ok(!taken.has(x+','+y));
    taken.add(x+','+y);
  }
  assert.equal(taken.size,cells.reduce((area,c)=>area+c.w*c.h,0));
  const taskCell=cells.find(c=>c.type==='tasks');
  const progressCell=cells.find(c=>c.type==='progress');
  assert.deepEqual([progressCell.x,progressCell.y,progressCell.w,progressCell.h],[1,1,4,4]);
  assert.equal(cells.find(c=>c.type==='phase').y,progressCell.y);
  assert.equal(cells.find(c=>c.type==='focus').y,progressCell.y);
  assert.ok(taskCell.w*taskCell.h>Math.max(...cells.filter(c=>!['tasks','progress'].includes(c.type)).map(c=>c.w*c.h)));
  assert.deepEqual(pack(cells),cells);
  assert.equal(templateTypes.Universal.includes('milestone'),false);
});

test('legacy milestone blocks are hidden without mutating saved project data', () => {
  const project = { data: { bento: { template: 'Universal', cells: [
    { id: 'legacy-milestone', type: 'milestone', x: 1, y: 1, w: 3, h: 2 },
    { id: 'legacy-release', type: 'release', x: 1, y: 3, w: 3, h: 2 },
    { id: 'phase', type: 'phase', x: 4, y: 1, w: 3, h: 2 },
  ] } } };
  const layout = readLayout(project, ['phase']);
  assert.deepEqual(layout.cells.map(cell => cell.type), ['phase']);
  assert.equal(project.data.bento.cells.length, 3);
});

test('legacy Bento geometry stays intact', () => {
  const project = { data: { bento: { cells: [
    { id: 'progress', type: 'progress', x: 1, y: 1, w: 3, h: 2 },
    { id: 'phase', type: 'phase', x: 4, y: 1, w: 3, h: 2 },
    { id: 'focus', type: 'focus', x: 7, y: 1, w: 6, h: 2 },
  ] } } };
  const layout = readLayout(project, ['progress', 'phase', 'focus']);
  assert.deepEqual([layout.cells[0].x,layout.cells[0].y,layout.cells[0].w,layout.cells[0].h],[1,1,3,2]);
  assert.deepEqual([project.data.bento.cells[0].x,project.data.bento.cells[0].y,project.data.bento.cells[0].w,project.data.bento.cells[0].h],[1,1,3,2]);
});

test('project dashboard blocks default to square corners', () => {
  const html = bentoGrid({
    id: 'square-block-project',
    data: { bento: { cells: [{ id: 'square-block', type: 'progress', x: 1, y: 1, w: 3, h: 2 }] } },
  }, ['progress'], () => '', { progress: 'Progresso' });
  assert.match(html, /--radius:0px/);
});

test('project dashboard blocks reduce default and custom padding by 25 percent', () => {
  for (const [type, padding] of Object.entries({ progress: 24, phase: 24, focus: 12, ideas: 12, timeline: 12 })) {
    const html = bentoGrid({
      id: `spacing-${type}`,
      data: { bento: { cells: [{ id: 'spacing', type, x: 1, y: 1, w: 3, h: 2 }] } },
    }, [type], () => '', { [type]: type });
    assert.match(html, new RegExp(`--pad:${padding}px`));
  }
  const custom = bentoGrid({
    id: 'spacing-custom',
    data: { bento: { cells: [{ id: 'spacing', type: 'phase', x: 1, y: 1, w: 3, h: 2, look: { padding: 20 } }] } },
  }, ['phase'], () => '', { phase: 'Fase' });
  assert.match(custom, /--pad:15px/);
});

test('phase block uses the Project Progress frame by default', () => {
  const html = bentoGrid({
    id: 'phase-progress-model',
    data: { bento: { cells: [{ id: 'phase-model', type: 'phase', x: 1, y: 1, w: 3, h: 2 }] } },
  }, ['phase'], () => '', { phase: 'Fase' });
  assert.match(html, /data-type="phase"[^>]*--fill:#C9EEDB;--edge:#252231;--shadow:#F5C6E5;--pad:24px;--radius:0px;--thick:2px;--offset:8px/);
});

test('timeline dashboard block follows the reference style with square corners', () => {
  const html = bentoGrid({
    id: 'timeline-style-project',
    data: { bento: { cells: [{ id: 'timeline-style', type: 'timeline', x: 1, y: 1, w: 6, h: 4 }] } },
  }, ['timeline'], () => '', { timeline: 'Timeline' });
  assert.match(html, /data-type="timeline"[^>]*--fill:#fffcf7;[^"]*--pad:12px;--radius:0px;--thick:1\.5px;--offset:6px/);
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
  assert.match(html, /home-layout-toolbar bento-tools/);
  assert.match(html, /home-layout-properties bento-selection/);
  assert.match(html, /aria-label="Retirar Progresso do layout"/);
  assert.doesNotMatch(html, /bento-controls|Ajustar|3 × 2/);
  assert.doesNotMatch(html, /data-gesture="move"/);
  ACTIONS['bento-cancel']();
});

test('Bento reset restores only selected blocks and preserves the rest of the layout', async () => {
  const previousQuery = document.querySelector;
  const previousCreate = document.createElement;
  const previousTimeout = globalThis.setTimeout;
  const notices = [];
  document.querySelector = selector => selector === '#toasts' ? { appendChild: element => notices.push(element.innerHTML) } : null;
  document.createElement = () => ({ className: '', innerHTML: '', remove() {} });
  globalThis.setTimeout = () => 0;
  const project = {
    id: 'bento-selected-reset-project',
    data: { bento: { template: 'Personalizado', cells: [
      { id: 'reset-task', type: 'tasks', x: 7, y: 8, w: 3, h: 2, look: { bg: '#ffbde8', title: 'Tarefas customizadas' }, locked: true },
      { id: 'untouched-phase', type: 'phase', x: 2, y: 3, w: 1, h: 1, look: { bg: '#c9eedb', title: 'Fase mantida' } },
      { id: 'reset-focus', type: 'focus', x: 1, y: 8, w: 3, h: 2, look: { bg: '#fff1ad', title: 'Foco customizado' } },
    ] } },
  };
  try {
    bentoGrid(project, ['tasks', 'phase', 'focus'], () => '', { tasks: 'Tarefas', phase: 'Fase', focus: 'Foco' });
    await ACTIONS['bento-edit']({ dataset: { id: project.id } });
    const before = structuredClone(currentLayout(project, ['tasks', 'phase', 'focus']));
    ACTIONS['bento-reset']();
    assert.deepEqual(currentLayout(project, ['tasks', 'phase', 'focus']), before);
    assert.match(notices[0], /Selecione os blocos/);

    BINDS['bento-select']({ checked: true, value: 'reset-task' }, 'change');
    BINDS['bento-select']({ checked: true, value: 'reset-focus' }, 'change');
    ACTIONS['bento-reset']();
    const layout = currentLayout(project, ['tasks', 'phase', 'focus']);
    const task = layout.cells.find(cell => cell.id === 'reset-task');
    const phase = layout.cells.find(cell => cell.id === 'untouched-phase');
    const focus = layout.cells.find(cell => cell.id === 'reset-focus');
    assert.equal(layout.template, 'Personalizado');
    assert.deepEqual(phase, before.cells[1]);
    assert.deepEqual(task,before.cells[0]);
    assert.deepEqual([focus.x, focus.y, focus.w, focus.h], [9, 1, 4, 4]);
    assert.equal(focus.look, undefined);
    for (let i = 0; i < layout.cells.length; i++) {
      for (let j = i + 1; j < layout.cells.length; j++) {
        const a = layout.cells[i], b = layout.cells[j];
        assert.ok(a.x >= b.x + b.w || b.x >= a.x + a.w || a.y >= b.y + b.h || b.y >= a.y + a.h);
      }
    }
    assert.match(notices[1], /blocos selecionados/);
    const html = bentoGrid(project, ['tasks', 'phase', 'focus'], () => '', { tasks: 'Tarefas', phase: 'Fase', focus: 'Foco' });
    assert.match(html, /value="reset-task"[^>]*checked/);
    assert.match(html, /value="reset-focus"[^>]*checked/);
  } finally {
    ACTIONS['bento-cancel']();
    if (previousQuery) document.querySelector = previousQuery;
    else delete document.querySelector;
    if (previousCreate) document.createElement = previousCreate;
    else delete document.createElement;
    globalThis.setTimeout = previousTimeout;
  }
});

test('block style copies from matching and cross-type models without changing content settings or other blocks', () => {
  const cells = [
    { id: 'target', type: 'tasks', x: 1, y: 1, w: 4, h: 2, look: { bg: '#ffffff', radius: 8, title: 'Keep this title', filter: 'Pendentes', variant: 'Lista simples' } },
    { id: 'other', type: 'phase', x: 5, y: 1, w: 3, h: 2, look: { bg: '#eeeeee' } },
  ];
  const model = { name: 'Modelo rosa', cells: [
    { id: 'model-tasks', type: 'tasks', x: 1, y: 1, w: 6, h: 3, look: { bg: '#ffbde8', shadow: '#000000', radius: 0, variant: 'Checklist', filter: 'Todas', title: 'Não copiar' } },
    { id: 'model-phase', type: 'phase', x: 7, y: 1, w: 3, h: 2, look: { bg: '#c9eedb' } },
  ] };

  const next = applyTemplateStyle(cells, 'target', model);

  assert.deepEqual(next[0], {
    ...cells[0],
    look: {
      title: 'Keep this title', filter: 'Pendentes', bg: '#FFBDE8', border: '#252231', shadow: '#000000',
      radius: 0, padding: 16, thickness: 1, offset: 4, align: 'left', borderStyle: 'solid', font: 'Tema',
      fontSize: 27, opacity: 100, mobile: 'Automática', variant: 'Checklist',
    },
  });
  assert.deepEqual(next[1], cells[1]);
  assert.deepEqual(cells[0].look, { bg: '#ffffff', radius: 8, title: 'Keep this title', filter: 'Pendentes', variant: 'Lista simples' });
  const crossType = applyTemplateStyle(cells, 'target', { type: 'phase', look: { shadow: '#c9eedb', variant: 'Horizontal' } });
  assert.deepEqual(crossType[0].look, {
    title: 'Keep this title', filter: 'Pendentes', variant: 'Lista simples', bg: '#C9EEDB', border: '#252231',
    shadow: '#C9EEDB', radius: 0, padding: 32, thickness: 2, offset: 8, align: 'left', borderStyle: 'solid',
    font: 'Tema', fontSize: 27, opacity: 100, mobile: 'Automática',
  });
  const taskStyleOnPhase = applyTemplateStyle(cells, 'other', { type: 'tasks', styleVersion: 2, look: { bg: '#ffbde8', fontSize: 31 } });
  assert.equal(taskStyleOnPhase[1].look.fontSize, 31);
  const titleSizeMarkup = bentoGrid({
    id: 'title-size-project',
    data: { bento: { cells: taskStyleOnPhase } },
  }, ['tasks', 'phase'], () => '', { tasks: 'Tarefas', phase: 'Fase' });
  assert.match(titleSizeMarkup, /--bento-title-size:31px/);
  const legacyProgress = applyTemplateStyle(cells, 'target', { type: 'progress', look: {
    bg: '', gradient: '', border: '', shadow: '', radius: '0', padding: '16', thickness: '1', offset: '4',
    align: 'left', borderStyle: 'solid', font: 'Tema', opacity: '100', mobile: 'Automática',
  } });
  assert.equal(legacyProgress[0].look.shadow, '#F5C6E5');
  assert.equal(legacyProgress[0].look.padding, 32);
  assert.equal(legacyProgress[0].look.thickness, 2);
  assert.equal(legacyProgress[0].look.offset, 8);
  assert.equal(legacyProgress[0].look.fontSize, 27);
  assert.equal(applyTemplateStyle(cells, 'target', { cells: [{ type: 'phase' }] }), null);
  assert.equal(applyTemplateStyle(cells, 'target', { cells: [{ type: 'tasks', look: {} }] }), null);
});

test('block style dialog lists saved models across block types', async () => {
  const previousData = S.settings.data;
  const previousQuery = document.querySelector;
  const previousCreate = document.createElement;
  const toastContainer = { appendChild() {} };
  const dialog = { innerHTML: '', className: '', open: false, showModal() { this.open = true; }, close() { this.open = false; }, querySelector() { return null; } };
  document.querySelector = selector => selector === '#modal' ? dialog : selector === '#toasts' ? toastContainer : null;
  document.createElement = () => ({ className: '', innerHTML: '', remove() {} });
  S.settings.data = { ...previousData, projectBlockTemplates: [
    { id: 'saved-task-style', name: 'Bloco rosa', type: 'tasks', look: { bg: '#ffc0dc' } },
    { id: 'saved-phase-style', name: 'Bloco verde', type: 'phase', look: { shadow: '#c9eedb' } },
    { id: 'legacy-progress-style', name: 'Modelo antigo', type: 'progress', look: {
      bg: '', gradient: '', border: '', shadow: '', radius: '0', padding: '16', thickness: '1', offset: '4',
      align: 'left', borderStyle: 'solid', font: 'Tema', opacity: '100', mobile: 'Automática',
    } },
  ], projectDashboardTemplates: [
    { name: 'Tarefas rosa', cells: [{ id: 'model-tasks', type: 'tasks', look: { bg: '#ffbde8' } }] },
    { name: 'Modelo sem estilo', cells: [{ id: 'plain-tasks', type: 'tasks', look: {} }] },
    { name: 'Fases verdes', cells: [{ id: 'model-phase', type: 'phase', look: { bg: '#c9eedb' } }] },
  ] };
  const project = { id: 'style-dialog-project', data: { bento: { cells: [{ id: 'style-task', type: 'tasks', x: 1, y: 1, w: 4, h: 2 }] } } };
  try {
    bentoGrid(project, ['tasks'], () => '', { tasks: 'Tarefas' });
    await ACTIONS['bento-edit']({ dataset: { id: project.id } });
    ACTIONS['bento-style']({ dataset: { cell: 'style-task' } });
    assert.match(dialog.innerHTML, /name="styleTemplate"/);
    assert.match(dialog.innerHTML, /name="fontSize"/);
    assert.match(dialog.innerHTML, /Tamanho do título \(px\)/);
    assert.match(dialog.innerHTML, /name="blockTemplateName"/);
    assert.match(dialog.innerHTML, /data-action="bento-save-block-template"/);
    assert.match(dialog.innerHTML, /Bloco · Bloco rosa/);
    assert.match(dialog.innerHTML, /Bloco · Bloco verde/);
    assert.match(dialog.innerHTML, /Bloco · Modelo antigo/);
    assert.match(dialog.innerHTML, /Dashboard · Tarefas rosa/);
    assert.match(dialog.innerHTML, /Tarefas rosa/);
    assert.doesNotMatch(dialog.innerHTML, /Modelo sem estilo/);
    assert.match(dialog.innerHTML, /Dashboard · Fases verdes/);
    assert.match(dialog.innerHTML, /Aplicar estilo ao bloco/);
    ACTIONS['bento-apply-style-template']({
      dataset: { cell: 'style-task' },
      closest: () => ({ elements: { styleTemplate: { value: 'dashboard:Tarefas rosa' } } }),
    });
    assert.equal(currentLayout(project, ['tasks']).cells[0].look.bg, '#FFBDE8');
    assert.equal(dialog.open, false);
    ACTIONS['bento-style']({ dataset: { cell: 'style-task' } });
    ACTIONS['bento-apply-style-template']({
      dataset: { cell: 'style-task' },
      closest: () => ({ elements: { styleTemplate: { value: 'block:saved-phase-style' } } }),
    });
    assert.equal(currentLayout(project, ['tasks']).cells[0].look.shadow, '#C9EEDB');
    ACTIONS['bento-style']({ dataset: { cell: 'style-task' } });
    ACTIONS['bento-apply-style-template']({
      dataset: { cell: 'style-task' },
      closest: () => ({ elements: { styleTemplate: { value: 'block:legacy-progress-style' } } }),
    });
    assert.equal(currentLayout(project, ['tasks']).cells[0].look.padding, 32);
    assert.equal(currentLayout(project, ['tasks']).cells[0].look.shadow, '#F5C6E5');
    ACTIONS['bento-style']({ dataset: { cell: 'style-task' } });
    ACTIONS['bento-apply-style-template']({
      dataset: { cell: 'style-task' },
      closest: () => ({ elements: { styleTemplate: { value: 'dashboard:Fases verdes' } } }),
    });
    assert.equal(currentLayout(project, ['tasks']).cells[0].look.bg, '#C9EEDB');
    S.settings.data = { ...S.settings.data, projectBlockTemplates: [], projectDashboardTemplates: [
      { name: 'Modelo sem estilo', cells: [{ id: 'plain-tasks', type: 'tasks', look: {} }] },
    ] };
    ACTIONS['bento-style']({ dataset: { cell: 'style-task' } });
    assert.match(dialog.innerHTML, /name="styleTemplate" disabled/);
    assert.match(dialog.innerHTML, /Salve um bloco como modelo para disponibilizar estilos/);
  } finally {
    ACTIONS['bento-cancel']();
    S.settings.data = previousData;
    if (previousQuery) document.querySelector = previousQuery;
    else delete document.querySelector;
    if (previousCreate) document.createElement = previousCreate;
    else delete document.createElement;
  }
});

test('saving a block as a model persists its effective style without project-specific fields', async () => {
  const previousSettings = S.settings;
  const previousQuery = document.querySelector;
  const previousCreate = document.createElement;
  const previousFormData = globalThis.FormData;
  const toastContainer = { appendChild() {} };
  const dialog = { open: false, showModal() { this.open = true; }, close() { this.open = false; }, querySelector() { return null; } };
  const entries = new Map([
    ['title', 'Tarefas importantes'], ['bg', '#ffbde8'], ['radius', '0'], ['filter', 'Pendentes'],
    ['fontSize', '31'], ['x', '5'], ['y', '3'], ['w', '4'], ['h', '3'], ['photo', 'project-photo'],
    ['styleTemplate', ''], ['blockTemplateName', 'Tarefas rosa'],
  ]);
  document.querySelector = selector => selector === '#modal' ? dialog : selector === '#toasts' ? toastContainer : null;
  document.createElement = () => ({ className: '', innerHTML: '', remove() {} });
  globalThis.FormData = class { constructor() { return entries; } };
  const project = { id: 'block-model-save-project', data: { bento: { cells: [{ id: 'source-task', type: 'tasks', x: 1, y: 1, w: 4, h: 2 }] } } };
  try {
    await db.init();
    bentoGrid(project, ['tasks'], () => '', { tasks: 'Tarefas' });
    await ACTIONS['bento-edit']({ dataset: { id: project.id } });
    await ACTIONS['bento-save-block-template']({
      dataset: { cell: 'source-task' },
      closest: () => ({ elements: { blockTemplateName: { value: 'Tarefas rosa' } } }),
    });

    const [saved] = S.settings.data.projectBlockTemplates;
    assert.equal(saved.name, 'Tarefas rosa');
    assert.equal(saved.type, 'tasks');
    assert.equal(saved.styleVersion, 2);
    assert.deepEqual(saved.look, {
      bg: '#FFBDE8', border: '#252231', shadow: '#FFD7F7', radius: 0, padding: 16,
      thickness: 1, offset: 4, align: 'left', borderStyle: 'solid', font: 'Tema', fontSize: 31,
      opacity: 100, mobile: 'Automática',
    });
    assert.equal((await db.loadSettings()).data.projectBlockTemplates[0].id, saved.id);
    ACTIONS['bento-style']({ dataset: { cell: 'source-task' } });
    assert.match(dialog.innerHTML, /Bloco · Tarefas rosa/);
    ACTIONS['bento-apply-style-template']({
      dataset: { cell: 'source-task' },
      closest: () => ({ elements: { styleTemplate: { value: `block:${saved.id}` } } }),
    });
    assert.equal(currentLayout(project, ['tasks']).cells[0].look.bg, '#FFBDE8');
    assert.equal(currentLayout(project, ['tasks']).cells[0].look.fontSize, 31);
  } finally {
    ACTIONS['bento-cancel']();
    await db.saveSettings({ data: previousSettings.data });
    S.settings = previousSettings;
    if (previousQuery) document.querySelector = previousQuery;
    else delete document.querySelector;
    if (previousCreate) document.createElement = previousCreate;
    else delete document.createElement;
    globalThis.FormData = previousFormData;
  }
});

test('progress card respects position and size locks', async () => {
  const project = {
    id: 'bento-locked-progress-project',
    data: { bento: { cells: [{ id: 'locked-progress', type: 'progress', x: 1, y: 1, w: 12, h: 3, locked: true, look: { pinSize: true } }] } },
  };
  bentoGrid(project, ['progress'], () => '', { progress: 'Progresso' });
  await ACTIONS['bento-edit']({ dataset: { id: project.id } });
  const html = bentoGrid(project, ['progress'], () => '', { progress: 'Progresso' });
  assert.doesNotMatch(html, /class="bento-resize-handle" data-gesture="size"/);
  assert.doesNotMatch(html, /class="bento-cell is-movable/);
  ACTIONS['bento-cancel']();
});

test('project Gantt progress counts completed project tasks', () => {
  const originalItems = S.items;
  const project = {
    id: 'gantt-progress-project',
    kind: 'project',
    status: 'doing',
    data: { progressMethod: 'manual', manualProgress: 65 },
  };
  S.items = [
    project,
    { id: 'gantt-done-task', kind: 'task', parent_id: project.id, status: 'done' },
    { id: 'gantt-open-task', kind: 'task', parent_id: project.id, status: 'todo' },
    { id: 'gantt-other-project-task', kind: 'task', parent_id: 'another-project', status: 'done' },
  ];
  try {
    const html = gantt(project, true);
    assert.match(html, /class="pj-gantt-track pj-gantt-progress-track" role="progressbar"/);
    assert.match(html, /class="pj-gantt-tools"/);
    assert.match(html, /class="pj-gantt-legend"/);
    assert.match(html, /aria-valuenow="50"/);
    assert.match(html, /aria-valuetext="50% concluído"/);
    assert.match(html, /style="width:50%"/);

    S.items = [project];
    const emptyHtml = gantt(project, true);
    assert.match(emptyHtml, /aria-valuenow="0"/);
    assert.match(emptyHtml, /style="width:0%"/);
    assert.doesNotMatch(gantt(project), /pj-gantt-project-progress/);
  } finally {
    S.items = originalItems;
  }
});

test('project Gantt follows the reference timeline grid and shows activity progress', async () => {
  const originalItems = S.items;
  const originalDbSave = db.save;
  const day = today();
  const project = {
    id: 'gantt-grid-project',
    kind: 'project',
    data: { phases: ['Fase de revisão'], stageDetails: { phases: { 'Fase de revisão': { start: day, end: addDays(day, 2) } } } },
  };
  S.items = [
    project,
    {
      id: 'gantt-grid-task',
      kind: 'task',
      parent_id: project.id,
      title: 'Revisar cronograma',
      status: 'doing',
      day: addDays(day, 1),
      data: { start: day, timelineColor: '#123ABC', timelineColorEnabled: true, steps: [{ t: 'Preparar pauta', done: true, start: addDays(day, 1), end: addDays(day, 1) }, { t: 'Enviar revisão', done: false }] },
    },
    {
      id: 'gantt-grid-no-steps',
      kind: 'task',
      parent_id: project.id,
      title: 'Tarefa sem subtarefas',
      status: 'todo',
      day: day,
      data: { start: day, timelineColor: '#123ABC', steps: [] },
    },
    {
      id: 'gantt-grid-completed',
      kind: 'task',
      parent_id: project.id,
      title: 'Tarefa concluída',
      status: 'done',
      day: addDays(day, 2),
      data: { start: day, timelineColor: '#654321', timelineColorEnabled: true },
    },
  ];
  try {
    db.save = async (_kind, row) => ({ ...row });
    const html = gantt(project);
    assert.match(html, /class="pj-gantt-sheet" role="table" aria-label="Cronograma do projeto"/);
    assert.match(html, /class="pj-gantt-row pj-gantt-head" role="row"/);
    assert.match(html, /class="pj-gantt-tick"/);
    assert.match(html, /class="pj-gantt-label" role="rowheader"/);
    assert.match(html, /class="pj-gantt-subtask-toggle"[^>]*aria-expanded="true"[^>]*aria-controls="pj-gantt-subtasks-gantt-grid-project-gantt-grid-task"[^>]*>▾<\/button>/);
    assert.match(html, /class="pj-gantt-edit" data-action="pj-record" data-id="gantt-grid-project" data-kind="task" data-record="gantt-grid-task" aria-label="Editar tarefa: Revisar cronograma"/);
    assert.match(html, /class="pj-gantt-edit" data-action="pj-stage" data-id="gantt-grid-project" data-name="Fase de revisão" aria-label="Editar fase: Fase de revisão"/);
    assert.match(html, /class="pj-gantt-label-title"><button type="button" class="pj-gantt-subtask-toggle"[^>]*>▾<\/button><strong title="Revisar cronograma">Revisar cronograma<\/strong><\/div>/);
    assert.doesNotMatch(html, /<strong title="Revisar cronograma"><span aria-hidden="true">□<\/span>/);
    assert.match(html, /class="pj-gantt-subtask-toggle is-static" title="Sem subtarefas" role="img" aria-label="Sem subtarefas">▸<\/span>/);
    assert.doesNotMatch(html, /class="pj-gantt-subtask-toggle"[^>]*data-record="gantt-grid-no-steps"/);
    assert.match(html, /class="pj-gantt-subtask-check" data-action="pj-step" data-id="gantt-grid-task" data-index="0" aria-pressed="true" aria-label="Reabrir subtarefa: Preparar pauta">☑<\/button><span>Preparar pauta<\/span><\/div><div class="pj-gantt-track"/);
    assert.match(html, /class="pj-gantt-subtask-check" data-action="pj-step" data-id="gantt-grid-task" data-index="1" aria-pressed="false" aria-label="Concluir subtarefa: Enviar revisão">□<\/button><span>Enviar revisão<\/span><\/div><div class="pj-gantt-track"/);
    assert.doesNotMatch(html, /class="pj-gantt-subtask-color(?:-source)?"/);
    assert.equal((html.match(/class="pj-gantt-subtask-bar"/g) || []).length, 2);
    assert.match(html, /class="pj-gantt-subtask-bar" role="group" tabindex="0" aria-label="Subtarefa Preparar pauta: concluída; clique ou pressione Enter\/Espaço para personalizar a cor; arraste para mover e puxe as extremidades para redimensionar" title="Clique para personalizar a cor" style="left:[^"]*;width:[^"]*;--bar:#8FD4A4" data-kind="subtask" data-key="gantt-grid-task" data-index="0" data-resize-start="true" data-resize-end="true"/);
    assert.match(html, /class="pj-gantt-subtask-bar" role="group" tabindex="0" aria-label="Subtarefa Enviar revisão: pendente; clique ou pressione Enter\/Espaço para personalizar a cor; arraste para mover e puxe as extremidades para redimensionar" title="Clique para personalizar a cor" style="left:[^"]*;width:[^"]*;--bar:#FFD6BC" data-kind="subtask" data-key="gantt-grid-task" data-index="1"/);
    const subtaskBarPositions = [...html.matchAll(/class="pj-gantt-subtask-bar"[^>]*style="left:([^%]+)%;width:([^%]+)%/g)].map(([, left, width]) => [left, width]);
    assert.equal(subtaskBarPositions.length, 2);
    assert.notDeepEqual(subtaskBarPositions[0], subtaskBarPositions[1]);
    assert.doesNotMatch(html, /pj-gantt-subtask-bar-(?:fill|percent)|aria-label="Subtarefa [^"]*%/);
    assert.match(html, /class="pj-gantt-bar" role="group" tabindex="0" aria-label="[^"]*"[^>]*data-resize-start="true" data-resize-end="true"/);
    assert.doesNotMatch(html, /data-gantt=|<button[^>]*>↔/);
    assert.match(html, /class="pj-gantt-bar-fill" style="width:50%"/);
    assert.match(html, /class="pj-gantt-bar-percent">50%<\/span>/);
    assert.match(html, /aria-label="Revisar cronograma: 50% concluído;/);
    assert.match(html, /--bar:#123ABC/);
    assert.match(html, /--bar:#FFD6BC/);
    assert.match(html, /data-record="gantt-grid-completed" aria-label="Editar tarefa: Tarefa concluída"/);
    assert.match(html, /aria-label="Tarefa concluída: 100% concluído;[^"]*" style="left:[^"]*;width:[^"]*;--bar:#654321"/);
    assert.match(html, /class="pj-gantt-today" style="left:/);
    assert.doesNotMatch(html, /class="pj-gantt-legend"/);
    assert.match(html, /Etapas e tarefas<\/strong><small>[^<]+<\/small>/);
    assert.doesNotMatch(html, /pj-gantt-project-progress/);
    assert.match(html, /pj-gantt-tools[^]*aria-label="Escala"/);

    ACTIONS['pj-gantt-toggle']({ dataset: { id: project.id, record: 'gantt-grid-task' } });
    const collapsedHtml = gantt(project);
    assert.match(collapsedHtml, /class="pj-gantt-subtask-toggle"[^>]*aria-expanded="false"[^>]*aria-controls="pj-gantt-subtasks-gantt-grid-project-gantt-grid-task"/);
    assert.match(collapsedHtml, /class="pj-gantt-subtasks" role="rowgroup" hidden>/);
    ACTIONS['pj-gantt-toggle']({ dataset: { id: project.id, record: 'gantt-grid-task' } });

    await ACTIONS['pj-step']({ dataset: { id: 'gantt-grid-task', index: '1' } });
    assert.equal(S.items.find(item => item.id === 'gantt-grid-task').data.steps[1].done, true);
    await ACTIONS['pj-step']({ dataset: { id: 'gantt-grid-task', index: '1' } });
    assert.equal(S.items.find(item => item.id === 'gantt-grid-task').data.steps[1].done, false);
    await ACTIONS['pj-step']({ dataset: { id: 'gantt-grid-task', index: '0' } });
    assert.equal(S.items.find(item => item.id === 'gantt-grid-task').data.steps[0].start, addDays(day, 1));
    assert.equal(S.items.find(item => item.id === 'gantt-grid-task').data.steps[0].end, addDays(day, 1));
    await BINDS['pj-step-color']({ dataset: { id: 'gantt-grid-task', index: '0' }, value: '#123456' }, 'change');
    assert.equal(S.items.find(item => item.id === 'gantt-grid-task').data.steps[0].timelineColor, '#123456');
    assert.match(gantt(project), /class="pj-gantt-subtask-bar"[^>]*--bar:#123456" data-kind="subtask"/);
    assert.match(gantt(project), /class="pj-gantt-subtask-color-reset" data-action="pj-step-color-reset"/);
    await ACTIONS['pj-step-color-reset']({ dataset: { id: 'gantt-grid-task', index: '0' } });
    assert.equal(S.items.find(item => item.id === 'gantt-grid-task').data.steps[0].timelineColor, undefined);
    assert.match(gantt(project), /class="pj-gantt-subtask-bar"[^>]*--bar:#FFD6BC" data-kind="subtask"/);
  } finally {
    db.save = originalDbSave;
    S.items = originalItems;
  }
});

test('editing task subtasks preserves their independent timeline dates', () => {
  const field = DEFS.task.fields.find(item => item.k === 'd.steps');
  const dates = { start: '2026-12-08', end: '2026-12-10', timelineColor: '#123456' };
  const { row } = readForm(
    { elements: { d__steps: { value: 'Preparar pauta' } } },
    [field],
    { kind: 'task', data: { steps: [{ t: 'Preparar pauta', done: true, ...dates }] } },
  );
  assert.deepEqual(row.data.steps, [{ t: 'Preparar pauta', done: true, ...dates }]);
});

test('task dependency chips render and serialize selected blockers', () => {
  const field = { k: 'd.requires', label: 'Bloqueado por', type: 'dependencies', options: [['wireframes', 'Wireframes'], ['copy', 'Copy']] };
  const html = fieldHtml(field, { data: { requires: ['wireframes'] } });
  assert.match(html, /value="wireframes" checked> Wireframes/);
  assert.match(html, /value="copy"\s*> Copy/);
  const { row, error } = readForm(
    { elements: {}, querySelectorAll: () => [{ value: 'wireframes' }] },
    [field],
    { kind: 'task', data: {} },
  );
  assert.equal(error, undefined);
  assert.deepEqual(row.data.requires, ['wireframes']);
});

test('task dependency validation detects direct and indirect cycles', () => {
  const originalItems = S.items;
  S.items = [
    { id: 'cycle-a', kind: 'task', data: { requires: ['cycle-b'] } },
    { id: 'cycle-b', kind: 'task', data: { requires: ['cycle-c'] } },
    { id: 'cycle-c', kind: 'task', data: { requires: [] } },
  ];
  try {
    assert.equal(hasDependencyCycle('cycle-a', ['cycle-a']), true);
    assert.equal(hasDependencyCycle('cycle-c', ['cycle-a']), true);
    assert.equal(hasDependencyCycle('cycle-a', ['cycle-c']), false);
    assert.equal(DEFS.task.validate({ id: 'cycle-c', data: { requires: ['cycle-a'] } }), 'Uma tarefa não pode depender de si mesma, mesmo indiretamente.');
  } finally {
    S.items = originalItems;
  }
});

test('project bento stream action buttons are marked for layout and navigation links are marked for removal', () => {
  const project = { id: 'bento-actions-project', kind: 'project', data: {} };
  for (const kind of ['projectLink', 'projectJournal', 'projectIdea', 'projectWait']) {
    assert.match(stream(project, kind), new RegExp(`data-action="pj-record"[^>]*data-kind="${kind}"`));
  }
  assert.doesNotMatch(taskPanel(project), /pj-workspace-more/);
  assert.doesNotMatch(gantt(project), /pj-workspace-more/);
});

test('empty task details omit annotation, subtask, and dependency placeholders but preserve actions', () => {
  const originalItems = S.items;
  const project = { id: 'empty-task-details-project', kind: 'project', data: {} };
  S.items = [
    project,
    { id: 'empty-task-details-task', kind: 'task', title: 'Tarefa', parent_id: project.id, status: 'todo', data: {} },
  ];
  try {
    const html = taskPanel(project, { limit: 20 });
    assert.match(html, /<details class="pj-task-expand"/);
    assert.doesNotMatch(html, /Sem anotação|Nenhuma subtarefa|Sem dependências configuradas/);
    assert.match(html, /data-action="pj-record"[^>]*data-record="empty-task-details-task"/);
    assert.match(html, /data-action="pj-deps"/);
  } finally {
    S.items = originalItems;
  }
});

test('project workspace omits the Bento dashboard and keeps idea actions wired', async () => {
  const originalItems = S.items;
  const project = {
    id: 'pastel-ideas-project',
    kind: 'project',
    title: 'Ideias',
    data: { visibleBlocks: ['ideas'], blockOrder: ['ideas'] },
  };
  S.items = [
    project,
    { id: 'pastel-idea-record', kind: 'projectIdea', title: 'Novos widgets', cat: 'Funcionalidades', parent_id: project.id, data: { project: project.id, done: false } },
  ];
  const originalDbSave = db.save;
  try {
    db.save = async (_kind, row) => ({ ...row });
    const html = VIEWS_WORK.career({ tab: 'projects', params: new URLSearchParams({ project: project.id }) });
    assert.doesNotMatch(html, /bento-grid|pj-ideas-card|pj-ideas-toolbar/);
    await ACTIONS['pj-idea-toggle']({ dataset: { id: 'pastel-idea-record' } });
    assert.equal(S.items.find(item => item.id === 'pastel-idea-record').data.done, true);
    await ACTIONS['pj-idea-toggle']({ dataset: { id: 'pastel-idea-record' } });
    assert.equal(S.items.find(item => item.id === 'pastel-idea-record').data.done, false);
  } finally {
    S.items = originalItems;
    db.save = originalDbSave;
  }
});

test('quick links show a short clickable label instead of exposing the URL', () => {
  const project = {
    id: 'bento-quick-link-label-project',
    kind: 'project',
    data: { quickLinks: ['https://example.com/course', 'javascript:alert(1)'] },
  };
  const html = stream(project, 'projectLink');
  assert.match(html, /<a href="https:\/\/example\.com\/course">Acessar link<\/a>/);
  assert.doesNotMatch(html, /https:\/\/example\.com\/course<\/a>/);
  assert.doesNotMatch(html, /javascript:/);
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
    assert.doesNotMatch(html, /05 · TASKS &amp; NEXT ACTIONS/);
    assert.match(html, /<h3>Tarefas do projeto<\/h3>/);
    assert.match(html, />3 tarefas<\/span>/);
    assert.match(html, /pj-task-status is-done">Concluído/);
    assert.match(html, /pj-task-status is-active">Em andamento/);
    assert.match(html, /pj-task-status is-pending">Pendente/);
    assert.match(html, /data-action="task-done"/);
    assert.match(html, /data-action="pj-record"[^>]*data-kind="task"[^>]*data-record="task-active"/);
    assert.match(html, /data-kind="task">Adicionar tarefa/);
  } finally {
    S.items = originalItems;
  }
});

test('Bento task variants use project records without expandable summaries', () => {
  const originalItems = S.items;
  const project = { id: 'bento-task-variants-project', kind: 'project', title: 'Projeto', data: {} };
  const otherProject = { id: 'bento-task-variants-other', kind: 'project', title: 'Outro projeto', data: {} };
  S.items = [
    project,
    { id: 'task-blocker', kind: 'task', title: 'Pré-requisito', parent_id: project.id, status: 'todo', cat: 'med', day: today(), data: {} },
    { id: 'task-high-late', kind: 'task', title: 'Alta com prazo distante', parent_id: project.id, status: 'todo', cat: 'high', day: addDays(today(), 5), data: {} },
    { id: 'task-high-early', kind: 'task', title: 'Alta com prazo próximo', parent_id: project.id, status: 'doing', cat: 'high', day: addDays(today(), 1), data: { steps: ['Rascunho'] } },
    { id: 'task-blocked', kind: 'task', title: 'Bloqueada', parent_id: project.id, status: 'todo', cat: 'high', day: today(), data: { requires: ['task-blocker'] } },
    { id: 'task-low', kind: 'task', title: 'Baixa prioridade', parent_id: project.id, status: 'todo', cat: 'low', day: today(), data: {} },
    { id: 'task-done', kind: 'task', title: 'Já concluída', parent_id: project.id, status: 'done', cat: 'low', data: {} },
    otherProject,
    { id: 'task-other-project', kind: 'task', title: 'Tarefa de outro projeto', parent_id: otherProject.id, status: 'todo', data: {} },
  ];
  try {
    const simple = taskPanel(project, { bentoCard: true, limit: 20 });
    assert.doesNotMatch(simple, /Tarefa de outro projeto/);
    assert.equal((simple.match(/data-action="task-done"/g) || []).length, 6);
    assert.match(simple, /data-id="task-high-early"/);
    assert.match(simple, /Bloqueada por Pré-requisito/);
    assert.match(simple, /Prazo/);
    assert.match(simple, /Prioridade Alta/);
    assert.match(simple, /class="pj-task-priority is-high">Prioridade Alta/);
    assert.doesNotMatch(simple, /pj-task-expand|Dependências|Rascunho|data-direction=/);
    assert.deepEqual(DEFS.task.fields.find(field => field.k === 'status').options.find(([value]) => value === 'doing'), ['doing', 'Em andamento']);
    assert.ok(DEFS.task.fields.some(field => field.k === 'd.steps'));

    const variants = ['Lista simples', 'Lista detalhada', 'Checklist', 'Mini Kanban', 'Tabela compacta', 'Próximas ações'];
    for (const variant of variants) {
      const html = taskPanel(project, { bentoCard: true, variant, limit: 20 });
      assert.match(html, new RegExp(`data-variant="${variant}"`));
      assert.doesNotMatch(html, /pj-task-expand|<summary>/);
    }
    assert.match(taskPanel(project, { bentoCard: true, variant: 'Mini Kanban' }), /Em andamento · 1/);
    assert.match(taskPanel(project, { bentoCard: true, variant: 'Tabela compacta' }), /<th>Prioridade<\/th>/);
    assert.doesNotMatch(taskPanel(project, { bentoCard: true, variant: 'Tabela compacta' }), /<th>Detalhes<\/th>/);
    const projectTaskView = taskPanel(project, { limit: 20 });
    assert.match(projectTaskView, /pj-task-expand/);
    assert.match(projectTaskView, /Dependências/);
    assert.match(projectTaskView, /Rascunho/);
    assert.match(projectTaskView, /class="pj-task-step-check" aria-hidden="true"><\/span><span class="pj-task-step-label">Rascunho<\/span>/);
    assert.match(projectTaskView, /aria-label="Concluir subtarefa: Rascunho"/);
    assert.doesNotMatch(projectTaskView, /Sem anotação|Nenhuma subtarefa|Sem dependências configuradas/);
    assert.match(projectTaskView, /data-direction="-1"/);
    assert.match(projectTaskView, /data-direction="1"/);
    const blocked = taskPanel(project, { bentoCard: true, filter: 'Bloqueadas', limit: 20 });
    assert.match(blocked, /Bloqueada/);
    assert.doesNotMatch(blocked, /Alta com prazo distante/);

    const nextActions = taskPanel(project, { bentoCard: true, variant: 'Próximas ações', limit: 20 });
    assert.doesNotMatch(nextActions, />Bloqueada</);
    assert.ok(nextActions.indexOf('Alta com prazo próximo') < nextActions.indexOf('Alta com prazo distante'));
    assert.ok(nextActions.indexOf('Alta com prazo distante') < nextActions.indexOf('Baixa prioridade'));
  } finally {
    S.items = originalItems;
  }
});

test('Bento roadmap shows phases and task checklists while ignoring legacy milestone data', () => {
  const originalItems = S.items;
  const project = {
    id: 'bento-roadmap-project',
    kind: 'project',
    data: {
      phases: ['Planejamento', 'Desenvolvimento', 'Testes'],
      phaseStates: ['Planejamento'],
      milestones: ['Plano aprovado', 'Versão beta'],
      milestoneStates: ['Plano aprovado'],
      stageDetails: {
        milestones: {
          'Plano aprovado': { phase: 'Planejamento' },
          'Versão beta': { phase: 'Desenvolvimento', end: '2026-07-12' },
        },
      },
    },
  };
  S.items = [
    project,
    { id: 'roadmap-done-task', kind: 'task', title: 'Rascunho', parent_id: project.id, status: 'done', data: { phase: 'Desenvolvimento' } },
    { id: 'roadmap-open-task', kind: 'task', title: 'Implementar', parent_id: project.id, status: 'todo', data: { phase: 'Desenvolvimento' } },
  ];
  try {
    const html = roadmapPanel(project);
    assert.match(html, /pj-roadmap-bento-phase is-done/);
    assert.match(html, /FASE ATUAL/);
    assert.match(html, /aria-valuenow="50"/);
    assert.match(html, /<details class="pj-roadmap-checklist" open>/);
    assert.doesNotMatch(html, /Plano aprovado|Versão beta|milestone|marco/i);
    assert.doesNotMatch(html, /pj-roadmap-phase-toggle|data-action="project-phase-toggle"/);
    assert.match(html, /data-action="task-done"[^>]*data-id="roadmap-done-task"/);
    assert.match(html, /data-action="edit"[^>]*data-id="roadmap-open-task"/);
    assert.match(html, /<strong>Testes<\/strong>/);
    assert.match(html, /data-name="">Adicionar fase/);
    const phaseHtml = stagePanel(project, 'phase');
    assert.doesNotMatch(phaseHtml, /data-name="">Adicionar fase/);
    assert.match(phaseHtml, /data-name="Desenvolvimento">Detalhes da fase/);
    assert.match(phaseHtml, /1\/2 tarefas · 1 restantes/);
    assert.match(stagePanel({id:'empty', data:{}}, 'phase'), /Adicionar fase/);
    assert.match(phaseHtml, /class="pj-stage-step pj-stage-step-featured"/);
    assert.match(phaseHtml, /<strong class="pj-stage-step-title">Desenvolvimento<\/strong><small class="pj-stage-step-count">Etapa 2 de 3<\/small>/);
    assert.match(phaseHtml, /aria-valuenow="50"[^>]*><i style="width:50\.0%"/);
    assert.match(phaseHtml, /class="pj-stage-step-next"><svg class="pj-target-icon"[^]*<span>Próxima etapa: Testes<\/span>/);
    assert.match(stagePanel(project, 'roadmap'), /data-name="">Adicionar fase/);
    const emptyHtml = roadmapPanel({ id: 'empty-roadmap-project', kind: 'project', data: { phases: ['Sem tarefas'] } });
    assert.doesNotMatch(emptyHtml, /pj-roadmap-empty-tasks|pj-roadmap-progress-copy|Nenhuma tarefa vinculada/);
  } finally {
    S.items = originalItems;
  }
});

test('project settings persist while the workspace omits dashboard content',async()=>{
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
  assert.match(html,/<h2>Projeto A<\/h2>/);
  assert.match(html,/Tarefa do A/);
  assert.doesNotMatch(html,/Tarefa privada do B|Conteúdo privado do B|bento-grid|bento-cell/);
});

test('library preserves duplicates, styles and intentional empty dashboards',()=>{
  const layout={cells:[{type:'tasks',id:'a',x:1,y:1,w:4,h:2,look:{filter:'Pendentes'}},{type:'tasks',id:'b',x:5,y:1,w:3,h:2,look:{filter:'Concluídas'}}]};
  const next=reconcileBlocks(layout,['tasks','journal']);
  assert.deepEqual(next.cells.slice(0,2),layout.cells);
  assert.equal(new Set(next.cells.map(c=>c.id)).size,3);
  assert.deepEqual(reconcileBlocks(next,[]).cells,[]);
  assert.deepEqual(readLayout({data:{bento:{cells:[]}}},templateTypes.Universal).cells,[]);
});

test('Bento resolves a waiting record in place and sorts journal events by date', async () => {
  const previousItems = S.items;
  const previousSave = db.save;
  const project = { id: 'project-stream-refinement', kind: 'project', data: {} };
  const wait = { id: 'wait-refinement', kind: 'projectWait', parent_id: project.id, title: 'Aprovação', status: 'open', day: addDays(today(), -1), data: { start: addDays(today(), -4) } };
  S.items = [
    project, wait,
    { id: 'journal-refinement', kind: 'projectJournal', parent_id: project.id, title: 'Decisão anterior', day: addDays(today(), -2) },
    { id: 'task-refinement', kind: 'task', parent_id: project.id, title: 'Entrega feita', status: 'done', data: { doneOn: today() } },
  ];
  db.save = async (_kind, row) => ({ ...row });
  try {
    assert.match(stream(project, 'projectWait'), /Em atraso/);
    await ACTIONS['pj-wait-toggle']({ dataset: { id: wait.id } });
    assert.equal(byId(wait.id).status, 'done');
    assert.match(stream(project, 'projectWait'), /Reabrir/);
    await ACTIONS['pj-wait-toggle']({ dataset: { id: wait.id } });
    assert.equal(byId(wait.id).status, 'open');
    assert.match(stream(project, 'projectJournal'), /Automático[^]*Entrega feita[^]*Decisão anterior/);
  } finally {
    db.save = previousSave;
    S.items = previousItems;
  }
});

test('free coordinates allow overlap and layer changes preserve block dimensions', async () => {
  const project = {
    id: 'free-canvas-test',
    data: { bento: { canvasWidth: 1000, cells: [
      { id: 'phase', type: 'phase', x: 1, y: 1, w: 4, h: 4, rect: { x: 0, y: 0, w: 300, h: 240 } },
      { id: 'focus', type: 'focus', x: 5, y: 1, w: 4, h: 4, rect: { x: 320, y: 0, w: 300, h: 240 } },
    ] } },
  };
  const keys = ['phase', 'focus'];
  bentoGrid(project, keys, () => '', {});
  await ACTIONS['bento-edit']({ dataset: { id: project.id } });
  try {
    BINDS['bento-coordinate']({dataset:{cell:'phase',key:'w'},value:'337',min:'125',max:'1000'}, 'change');
    assert.deepEqual(currentLayout(project, keys).cells.map(cell=>cell.rect),[
      { x: 0, y: 0, w: 337, h: 240 }, { x: 320, y: 0, w: 300, h: 240 },
    ]);
    ACTIONS['bento-op']({ dataset: { cell:'phase',v:'front' } });
    assert.deepEqual(currentLayout(project,keys).cells.map(cell=>cell.id),['focus','phase']);
    assert.equal(currentLayout(project,keys).cells[1].rect.w,337);
    const html=bentoGrid(project, keys, () => '', {});
    assert.match(html,/bento-grid free-canvas/);
    assert.match(html,/--free-w:33\.7%/);
  } finally {
    ACTIONS['bento-cancel']();
  }
});

test('project deletion requires confirmation and preserves unrelated projects', async () => {
  await db.init();
  const project = await save({kind:'project', title:'Exemplo'});
  const task = await save({kind:'task', title:'Tarefa', parent_id:project.id});
  const other = await save({kind:'project', title:'Outro'});
  const button = {dataset:{id:project.id}};
  const originalDocument = globalThis.document;
  const originalHash = location.hash;
  try {
    location.hash = '#/career?tab=projects&project=' + project.id;
    globalThis.document = {...originalDocument, createElement:()=>({remove(){}}), querySelector:()=>({appendChild(){}})};
    window.confirm = () => false;
    await ACTIONS['project-delete'](button);
    assert.ok(byId(project.id) && byId(task.id));
    window.confirm = message => message.includes(project.title);
    await ACTIONS['project-delete'](button);
    assert.equal(location.hash, '#/career?tab=projects');
    const {items} = await db.loadAll();
    assert.ok(!items.some(item => [project.id,task.id].includes(item.id)));
    assert.ok(items.some(item => item.id === other.id));
  } finally {
    globalThis.document = originalDocument;
    location.hash = originalHash;
    delete window.confirm;
  }
});
