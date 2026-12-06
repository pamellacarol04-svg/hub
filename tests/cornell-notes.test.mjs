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
    assert.match(html, /<footer class="cn-actions"><button class="btn sm ghost" data-action="edit" data-id="cornell-note">/);
    const noteHeader = html.match(/<article class="cornell">.*?<header>(.*?)<\/header>/s)?.[1];
    assert.ok(noteHeader);
    assert.doesNotMatch(noteHeader, /data-action="edit"/);
  } finally {
    S.items = originalItems;
    S.ui = originalUi;
  }
});
