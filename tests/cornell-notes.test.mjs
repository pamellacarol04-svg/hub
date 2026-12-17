import assert from 'node:assert/strict';
import test from 'node:test';

globalThis.location = { hash: '#/learn?tab=notes', pathname: '/', search: '?demo=1' };
const originalDocument = globalThis.document;
globalThis.document = { addEventListener() {} };
const { S } = await import('../js/core.js');
const { VIEWS_GROWTH } = await import('../js/views/growth.js');
if (originalDocument === undefined) delete globalThis.document;
else globalThis.document = originalDocument;

test('Cornell note tags link to the knowledge map', () => {
  const originalItems = S.items;
  const originalUi = S.ui;
  S.items = [{
    id: 'cornell-note',
    kind: 'cnote',
    title: 'Cardiology',
    body: 'Heart failure',
    day: '2026-12-04',
    data: { cues: ['Definition'], tags: ['cardiologia'] },
  }];
  S.ui = { cnote: 'cornell-note', cnOpenCourses: ['uncategorized'] };

  try {
    const html = VIEWS_GROWTH.learn({ tab: 'notes', params: new URLSearchParams() });
    assert.match(html, /<a class="tag cn-tag-link" href="#\/learn\?tab=map" title="Abrir no Mapa do Conhecimento" aria-label="Abrir Mapa do Conhecimento pela etiqueta cardiologia">cardiologia<\/a>/);
    assert.match(html, /<header><span class="kick">Notas · 4 dez 2026<\/span><h2>Cardiology<\/h2><\/header>/);
    assert.match(html, /<footer class="cn-actions"><button class="btn sm ghost" data-action="cn-edit" data-id="cornell-note">/);
    const noteHeader = html.match(/<article class="cornell">.*?<header>(.*?)<\/header>/s)?.[1];
    assert.ok(noteHeader);
    assert.doesNotMatch(noteHeader, /data-action="edit"/);
  } finally {
    S.items = originalItems;
    S.ui = originalUi;
  }
});

test('Saved FAART notes use a final reader and switch to inline editing', () => {
  const {items, ui} = S;
  try {
    S.items = [{kind:'cnote',id:'saved',title:'A & B',body:'Texto inicial',day:'2026-12-14',data:{format:'faart',presentation:'Exemplo',tags:['aula']}}];
    S.ui = {cnote:'saved'};
    const render = () => VIEWS_GROWTH.learn({tab:'notes',params:new URLSearchParams()});
    const html = render();
    assert.match(html, /class="cornell faart faart-final"/);
    assert.match(html, /data-action="faart-edit" data-id="saved"/);
    assert.match(html, /data-action="faart-edit" data-id="saved"[\s\S]*>.*Editar/);
    assert.match(html, /Texto inicial/);
    assert.match(html, /Exemplo/);
    assert.doesNotMatch(html, /data-form="faart" data-id="saved"/);

    S.ui.cnoteEditing = 'saved';
    const editing = render();
    assert.match(editing, /data-form="faart" data-id="saved"/);
    assert.match(editing, /value="A &amp; B"/);
    assert.match(editing, />Texto inicial<\/textarea>/);
    assert.match(editing, />Exemplo<\/textarea>/);
    assert.match(editing, /value="aula"/);
    assert.match(editing, /Salvar alterações/);

    S.ui.faartDrafts ||= new Map();
    S.ui.faartDrafts.set('saved',{body:'Em edição'});
    assert.match(render(),/>Em edição<\/textarea>/);
    delete S.ui.cnoteEditing;
    S.ui.cnote = null;
    assert.doesNotMatch(render(),/Em edição/);
    S.ui.cnote = 'saved';
    assert.doesNotMatch(render(),/Em edição/);
  } finally {
    S.items = items;
    S.ui = ui;
  }
});

test('FAART final reader actions remain visible', async () => {
  const { readFile } = await import('node:fs/promises');
  const css = await readFile(new URL('../css/app.css', import.meta.url), 'utf8');
  assert.match(css, /\.faart-tools:not\(:has\(:is\(\.link-plain,.btn\):not\(\[hidden\]\)\)\) \{ display: none; \}/);
});

test('Cornell note editing uses the inline article form', () => {
  const originalItems = S.items;
  const originalUi = S.ui;
  S.items = [{
    id: 'cornell-note',
    kind: 'cnote',
    title: 'Cardiology',
    body: 'Heart failure',
    day: '2026-12-04',
    data: { cues: ['Definition'], summary: 'Heart failure', tags: ['cardiologia'] },
  }];
  S.ui = { cnote: 'cornell-note', cnoteEditing: 'cornell-note', cnOpenCourses: ['uncategorized'] };

  try {
    const html = VIEWS_GROWTH.learn({ tab: 'notes', params: new URLSearchParams() });
    assert.match(html, /<article class="cornell faart" aria-label="Editar Nota Cornell">/);
    assert.match(html, /<form data-form="cnote-inline" data-id="cornell-note">/);
    assert.match(html, /<textarea name="cues" aria-label="Perguntas-chave"/);
    assert.match(html, /<textarea name="body" aria-label="Anotações"/);
    assert.match(html, /<button class="btn sm solid" type="submit">Salvar alterações<\/button>/);
  } finally {
    S.items = originalItems;
    S.ui = originalUi;
  }
});
