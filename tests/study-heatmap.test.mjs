import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

globalThis.location = { search: '', pathname: '/' };
const appCss = await readFile(new URL('../css/app.css', import.meta.url), 'utf8');
const { S, ACTIONS, BINDS, hooks } = await import('../js/core.js');
const { db } = await import('../js/data.js');
const { studyMinutesByDay } = await import('../js/hub.js');
const { DEFS, fieldHtml, normalizeHexColor, readForm } = await import('../js/kinds.js');
const importDocument = globalThis.document;
globalThis.document = { addEventListener() {} };
const { VIEWS_GROWTH } = await import('../js/views/growth.js');
if (importDocument === undefined) delete globalThis.document;
else globalThis.document = importDocument;

test('study minutes aggregate by date and exclude other years and kinds', () => {
  const originalItems = S.items;
  S.items = [
    { kind: 'study', day: '2026-03-10', num: 25 },
    { kind: 'study', day: '2026-03-10', num: 35 },
    { kind: 'study', day: '2025-03-10', num: 50 },
    { kind: 'session', day: '2026-03-10', num: 90 },
    { kind: 'study', day: '2026-03-11', num: -10 },
  ];

  try {
    assert.deepEqual(studyMinutesByDay(2026), {
      '2026-03-10': 60,
      '2026-03-11': 0,
    });
  } finally {
    S.items = originalItems;
  }
});

test('study sessions can be edited with a date, minutes, and optional course', () => {
  const fields = DEFS.study.fields;
  assert.ok(fields.some(field => field.k === 'day' && field.req));
  assert.ok(fields.some(field => field.k === 'num' && field.req));
  assert.ok(fields.some(field => field.k === 'parent_id' && field.type === 'ref' && field.of === 'course'));
});

test('syllabus JSON import appends undone steps to the selected course', async () => {
  const originalItems = S.items;
  const originalSave = db.save;
  const originalDocument = globalThis.document;
  const originalRerender = hooks.rerender;
  const toasts = [];
  let pickerOpened = false;
  const course = {
    id: 'course-syllabus',
    kind: 'course',
    title: 'Cirurgia Geral',
    data: { steps: [{ t: 'Etapa concluída', done: true }] },
  };
  S.items = [course];
  db.save = async (_kind, row) => row;
  hooks.rerender = () => {};
  const input = {
    value: 'syllabus.json',
    dataset: {},
    click() { pickerOpened = true; },
    files: [{
      size: 100,
      text: async () => JSON.stringify({
        format: 'hub-course-syllabus-v1',
        steps: ['Novo módulo', 'Nova aula'],
      }),
    }],
  };
  globalThis.document = {
    getElementById: () => input,
    createElement: () => ({ className: '', innerHTML: '', remove() {} }),
    querySelector: () => ({ appendChild: element => toasts.push(element.innerHTML) }),
  };

  try {
    ACTIONS['syllabus-import-open']({ dataset: { id: course.id } });
    assert.equal(pickerOpened, true);
    assert.equal(input.dataset.courseId, course.id);
    await BINDS['syllabus-import-file'](input, 'change');
    assert.equal(input.value, '');
    assert.equal(input.dataset.courseId, undefined);
    assert.deepEqual(S.items[0].data.steps, [
      { t: 'Etapa concluída', done: true },
      { t: 'Novo módulo', done: false },
      { t: 'Nova aula', done: false },
    ]);
    assert.match(toasts[0], /2 etapas adicionadas/);
    assert.match(toasts[0], /progresso existente foi preservado/);
  } finally {
    S.items = originalItems;
    db.save = originalSave;
    hooks.rerender = originalRerender;
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
  }
});

test('invalid syllabus JSON does not change the selected course', async () => {
  const originalItems = S.items;
  const originalSave = db.save;
  const originalDocument = globalThis.document;
  const originalRerender = hooks.rerender;
  const originalConsoleError = console.error;
  const toasts = [];
  let saveCalled = false;
  const course = {
    id: 'course-syllabus-invalid',
    kind: 'course',
    title: 'Anatomia',
    data: { steps: [{ t: 'Etapa existente', done: false }] },
  };
  S.items = [course];
  db.save = async (_kind, row) => { saveCalled = true; return row; };
  hooks.rerender = () => {};
  console.error = () => {};
  globalThis.document = {
    createElement: () => ({ className: '', innerHTML: '', remove() {} }),
    querySelector: () => ({ appendChild: element => toasts.push({ className: element.className, innerHTML: element.innerHTML }) }),
  };
  const input = {
    value: 'invalid-syllabus.json',
    dataset: { courseId: course.id },
    files: [{
      size: 100,
      text: async () => JSON.stringify({
        format: 'hub-course-syllabus-v1',
        steps: ['Etapa válida', ''],
      }),
    }],
  };

  try {
    await BINDS['syllabus-import-file'](input, 'change');
    assert.equal(saveCalled, false);
    assert.deepEqual(S.items[0].data.steps, [{ t: 'Etapa existente', done: false }]);
    assert.match(toasts[0].innerHTML, /Etapa 2/);
    assert.match(toasts[0].className, /toast err/);
  } finally {
    S.items = originalItems;
    db.save = originalSave;
    hooks.rerender = originalRerender;
    console.error = originalConsoleError;
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
  }
});

test('syllabus lesson opens a prefilled time block in the agenda', () => {
  const originalItems = S.items;
  const originalHash = globalThis.location.hash;
  globalThis.location.hash = '#/learn?tab=courses';
  S.items = [{
    id: 'course-1',
    kind: 'course',
    title: 'Cirurgia Geral',
    data: { steps: [{ t: 'Trauma Abdominal', done: false }] },
  }];

  try {
    const html = VIEWS_GROWTH.learn({ tab: 'courses' });
    assert.match(html, /data-action="add" data-kind="block"/);
    assert.match(html, /&quot;title&quot;:&quot;Trauma Abdominal&quot;/);
    assert.match(html, /&quot;start&quot;:&quot;09:00&quot;,&quot;end&quot;:&quot;10:00&quot;/);
    assert.match(html, /Adicionar Trauma Abdominal como bloco de tempo à agenda/);
  } finally {
    S.items = originalItems;
    globalThis.location.hash = originalHash;
  }
});

test('each course opens a page with all and only its linked study sessions', () => {
  const originalItems = S.items;
  const originalHash = globalThis.location.hash;
  const course = { id: 'course-detail', kind: 'course', title: 'Cirurgia Geral', data: { steps: [] } };
  const otherCourse = { id: 'course-other', kind: 'course', title: 'Anatomia', data: {} };
  const sessions = Array.from({ length: 14 }, (_, index) => ({
    id: `study-${index}`,
    kind: 'study',
    parent_id: course.id,
    title: `Aula ${index + 1}`,
    day: `2026-01-${String(index + 1).padStart(2, '0')}`,
    num: 30,
  }));
  S.items = [
    course,
    otherCourse,
    ...sessions,
    { id: 'study-other-course', kind: 'study', parent_id: otherCourse.id, title: 'Sessão de anatomia', day: '2026-01-20', num: 45 },
    { id: 'study-unlinked', kind: 'study', parent_id: null, title: 'Estudo livre', day: '2026-01-21', num: 20 },
  ];

  try {
    globalThis.location.hash = '#/learn?tab=courses';
    const listing = VIEWS_GROWTH.learn({ tab: 'courses', params: new URLSearchParams('tab=courses') });
    assert.match(listing, /class="course-card-link" href="#\/learn\?tab=courses&amp;course=course-detail" aria-label="Abrir curso: Cirurgia Geral"/);

    globalThis.location.hash = '#/learn?tab=courses&course=course-detail';
    const detail = VIEWS_GROWTH.learn({ tab: 'courses', params: new URLSearchParams('tab=courses&course=course-detail') });
    assert.match(detail, /Aula 1/);
    assert.match(detail, /Aula 14/);
    assert.match(detail, />14<\/b>/);
    assert.match(detail, /data-kind="study"/);
    assert.match(detail, /parent_id&quot;:&quot;course-detail/);
    assert.doesNotMatch(detail, /Sessão de anatomia|Estudo livre/);
  } finally {
    S.items = originalItems;
    globalThis.location.hash = originalHash;
  }
});

test('heatmap legend color changes persist for the selected intensity', async () => {
  const originalSettings = S.settings;
  const originalSaveSettings = db.saveSettings;
  const originalRerender = hooks.rerender;
  S.settings = { ...S.settings, data: { ...(S.settings.data || {}) } };
  db.saveSettings = async patch => patch;
  hooks.rerender = () => {};

  try {
    await BINDS['study-heat-color']({ value: '#123ABC', dataset: { level: '5' } }, 'change');
    assert.equal(S.settings.data.studyHeatColors[5], normalizeHexColor('#123ABC'));
  } finally {
    S.settings = originalSettings;
    db.saveSettings = originalSaveSettings;
    hooks.rerender = originalRerender;
  }
});

test('study JSON import adds validated sessions and links matching courses', async () => {
  const originalItems = S.items;
  const originalInsertMany = db.insertMany;
  const originalDocument = globalThis.document;
  const originalRerender = hooks.rerender;
  const toasts = [];
  S.items = [{ id: 'course-1', kind: 'course', title: 'Cirurgia Geral', data: {} }];
  db.insertMany = async (_kind, rows) => rows.map((row, index) => ({ ...row, id: `study-${index}` }));
  hooks.rerender = () => {};
  globalThis.document = {
    createElement: () => ({ className: '', innerHTML: '', remove() {} }),
    querySelector: () => ({ appendChild: element => toasts.push({ className: element.className, innerHTML: element.innerHTML }) }),
  };
  const input = {
    value: 'study.json',
    files: [{
      size: 100,
      text: async () => JSON.stringify({
        format: 'hub-study-sessions-v1',
        sessions: [
          { date: '2026-11-26', lesson: 'Trauma Abdominal', minutes: 60, course: 'Cirurgia Geral' },
          { date: '2026-11-27', lesson: 'Revisão', minutes: 30, course: 'Curso externo' },
        ],
      }),
    }],
  };

  try {
    await BINDS['study-import-file'](input, 'change');
    assert.equal(input.value, '');
    assert.deepEqual(S.items.filter(item => item.kind === 'study').map(({ title, day, num, parent_id, data }) => ({ title, day, num, parent_id, data })), [
      { title: 'Trauma Abdominal', day: '2026-11-26', num: 60, parent_id: 'course-1', data: undefined },
      { title: 'Revisão', day: '2026-11-27', num: 30, parent_id: null, data: { importedCourse: 'Curso externo' } },
    ]);
    assert.match(toasts[0].innerHTML, /2 sessões importadas/);
    assert.match(toasts[0].innerHTML, /Curso não vinculado/);
  } finally {
    S.items = originalItems;
    db.insertMany = originalInsertMany;
    hooks.rerender = originalRerender;
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
  }
});

test('invalid study JSON is rejected before any session is saved', async () => {
  const originalItems = S.items;
  const originalInsertMany = db.insertMany;
  const originalDocument = globalThis.document;
  const originalRerender = hooks.rerender;
  const originalConsoleError = console.error;
  const toasts = [];
  let saveCalled = false;
  S.items = [];
  db.insertMany = async () => { saveCalled = true; return []; };
  hooks.rerender = () => {};
  console.error = () => {};
  globalThis.document = {
    createElement: () => ({ className: '', innerHTML: '', remove() {} }),
    querySelector: () => ({ appendChild: element => toasts.push({ className: element.className, innerHTML: element.innerHTML }) }),
  };
  const input = {
    value: 'invalid.json',
    files: [{
      size: 100,
      text: async () => JSON.stringify({
        format: 'hub-study-sessions-v1',
        sessions: [{ date: '2026-02-31', lesson: 'Aula', minutes: 30 }],
      }),
    }],
  };

  try {
    await BINDS['study-import-file'](input, 'change');
    assert.equal(saveCalled, false);
    assert.equal(S.items.length, 0);
    assert.match(toasts[0].innerHTML, /data não existe no calendário/);
    assert.match(toasts[0].className, /toast err/);
  } finally {
    S.items = originalItems;
    db.insertMany = originalInsertMany;
    hooks.rerender = originalRerender;
    console.error = originalConsoleError;
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
  }
});

test('flashcard boxes filter and display the cards in the selected box', () => {
  const originalItems = S.items;
  const originalFlashBox = S.ui.flashBox;
  const originalStudy = S.ui.study;
  const originalRerender = hooks.rerender;
  const originalHash = globalThis.location.hash;
  S.items = [
    { id: 'course-1', kind: 'course', title: 'Cirurgia', data: { color: '#12AB34' } },
    { id: 'deck-1', kind: 'deck', title: 'Medicina', parent_id: 'course-1', data: {} },
    { id: 'flash-1', kind: 'flash', parent_id: 'deck-1', title: 'Primeira pergunta', body: 'Primeira resposta', data: { box: 1 } },
    { id: 'flash-2', kind: 'flash', parent_id: 'deck-1', title: 'Segunda pergunta', body: 'Segunda resposta', data: { box: 2 } },
  ];
  S.ui.flashBox = null;
  S.ui.study = null;
  globalThis.location.hash = '#/learn?tab=cards';
  hooks.rerender = () => {};

  try {
    ACTIONS['flash-box']({ dataset: { v: '1' } });
    const html = VIEWS_GROWTH.learn({ tab: 'cards', params: new URLSearchParams('tab=cards') });
    assert.match(html, /class="box-card" data-course-id="course-1" style="--course-shadow:#12AB34"/);
    assert.match(html, /Primeira pergunta/);
    assert.doesNotMatch(html, /Segunda pergunta/);
  } finally {
    S.items = originalItems;
    S.ui.flashBox = originalFlashBox;
    S.ui.study = originalStudy;
    hooks.rerender = originalRerender;
    if (originalHash === undefined) delete globalThis.location.hash;
    else globalThis.location.hash = originalHash;
  }
});

test('flashcards expose an editor field for knowledge-map tags', () => {
  const field = DEFS.flash.fields.find(field => field.k === 'd.tags' && field.type === 'csv');
  assert.ok(field);
  assert.match(fieldHtml(field), /Etiquetas \(separadas por vírgulas\)/);
  assert.match(fieldHtml(field), /name="d__tags"/);
});

test('flashcard front is a required expandable textarea backed by the title field', () => {
  const [front] = DEFS.flash.fields;
  assert.equal(front.k, 'title');
  assert.equal(front.type, 'textarea');
  assert.equal(front.rows, 3);
  assert.equal(front.req, true);
  assert.match(fieldHtml(front), /<textarea[^>]*name="title"[^>]*rows="3"[^>]*maxlength="300" required/);

  const { row, error } = readForm({ elements: { title: { value: 'Pergunta em várias linhas' } } }, [front]);
  assert.equal(error, undefined);
  assert.equal(row.title, 'Pergunta em várias linhas');
});

test('changing a course color updates its linked flashcard shadows immediately', async () => {
  const originalItems = S.items;
  const originalSave = db.save;
  const originalDocument = globalThis.document;
  const course = { id: 'course-color', kind: 'course', title: 'Cirurgia', data: { color: '#FF9E62' } };
  const deckStyle = {};
  const cardStyle = {};
  const deck = {
    dataset: { courseId: course.id },
    style: { setProperty: (name, value) => { deckStyle[name] = value; } },
  };
  const card = {
    dataset: { courseId: course.id },
    style: { setProperty: (name, value) => { cardStyle[name] = value; } },
  };
  S.items = [course];
  db.save = async (_kind, row) => ({ ...row });
  globalThis.document = {
    querySelectorAll: selector => selector === '.deck[data-course-id]' ? [deck]
      : selector === '.box-card[data-course-id]' ? [card] : [],
  };

  try {
    const input = {
      value: '#12ab34',
      closest: () => ({ elements: { parent_id: { value: course.id } } }),
    };
    await BINDS['deck-course-color'](input, 'change');

    assert.equal(S.items[0].data.color, '#12AB34');
    assert.equal(deckStyle['--deck-color'], '#12AB34');
    assert.equal(cardStyle['--course-shadow'], '#12AB34');
  } finally {
    S.items = originalItems;
    db.save = originalSave;
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
  }
});

test('flashcard edit buttons use square lighter course colors', () => {
  assert.match(appCss, /\.page-learn \.box-card > button\.btn\.sm\.ghost,[\s\S]*?\.page-learn \.box-card > button\.btn\.sm\.ghost:hover \{\s*background: color-mix\(in srgb, var\(--course-shadow, #FF8FC6\) 40%, var\(--surface\)\);\s*border-radius: 0;\s*box-shadow: 3px 3px 0 #000;/);
});

test('flashcard prompts use DM Serif Display', () => {
  assert.match(appCss, /\.box-card b \{ font: 400 18px\/1\.25 "DM Serif Display", serif; \}/);
});

test('selected flashcard boxes use a thicker border without a double outline', () => {
  assert.match(appCss, /\.lbox\[aria-pressed="true"\] \{ border-width: 2\.5px !important; \}/);
  assert.match(appCss, /\.lbox:focus-visible:not\(\[aria-pressed="true"\]\) \{ outline: 2px solid var\(--ink\); outline-offset: 2px; \}/);
});

test('flashcard boxes use the compact ticket-strip layout', () => {
  assert.match(appCss, /\.boxes \{ display: grid; grid-template-columns: repeat\(auto-fit, minmax\(120px, 1fr\)\); gap: \.7rem;/);
  assert.match(appCss, /\.lbox \{[^}]*border-radius: 8px !important;[^}]*height: 80px;[^}]*border: 1px solid #221D33 !important;[^}]*box-shadow: 2px 2px 0 #221D33;/);
  assert.match(appCss, /\.lbox b \{ font: 800 30px\/1 "Fraunces", var\(--serif\); \}/);
  assert.match(appCss, /\.lbox small \{[^}]*font: 400 var\(--text-small\)\/1\.55 "DM Mono", ui-monospace, monospace;/);
  assert.match(appCss, /\.lbox::before, \.lbox::after \{[^}]*width: 14px; height: 14px;[^}]*border: 0;[^}]*border-radius: 50%; background: var\(--paper\);/);
  assert.match(appCss, /\.lbox::before \{[^}]*border-right: 2px solid #221D33 !important;/);
  assert.match(appCss, /\.lbox::after \{[^}]*border-left: 2px solid #221D33 !important;/);
  assert.match(appCss, /\.lbox small:not\(:last-child\) \{[^}]*border-top: 1px dashed #221D33;/);
});

test('flashcard JSON import appends new cards to the selected deck and offers its template', async () => {
  const originalItems = S.items;
  const originalStudy = S.ui.study;
  const originalHash = globalThis.location.hash;
  const originalInsertMany = db.insertMany;
  const originalDocument = globalThis.document;
  const originalRerender = hooks.rerender;
  const toasts = [];
  let pickerOpened = false;
  const deck = { id: 'deck-import', kind: 'deck', title: 'Cardiologia', data: {} };
  S.items = [deck, { id: 'flash-existing', kind: 'flash', parent_id: deck.id, title: 'Existente', body: 'Resposta', data: { box: 2 } }];
  S.ui.study = null;
  globalThis.location.hash = '#/learn?tab=cards';
  db.insertMany = async (_kind, rows) => rows.map((row, index) => ({ ...row, id: `flash-imported-${index + 1}` }));
  hooks.rerender = () => {};
  const input = {
    value: 'flashcards.json',
    dataset: {},
    click() { pickerOpened = true; },
    files: [{
      size: 100,
      text: async () => JSON.stringify({
        format: 'hub-flashcards-v1',
        cards: [
          { front: '  O que é ECG?  ', back: '  Eletrocardiograma.  ' },
          { front: 'Qual é a segunda pergunta?', back: 'Segunda resposta.' },
        ],
      }),
    }],
  };
  globalThis.document = {
    getElementById: () => input,
    createElement: () => ({ className: '', innerHTML: '', remove() {} }),
    querySelector: () => ({ appendChild: element => toasts.push(element.innerHTML) }),
  };

  try {
    const html = VIEWS_GROWTH.learn({ tab: 'cards', params: new URLSearchParams('tab=cards') });
    assert.match(html, /href="\.\/flashcard-import-template\.json" download/);
    assert.match(html, /data-action="flash-import-open" data-id="deck-import"/);

    ACTIONS['flash-import-open']({ dataset: { id: deck.id } });
    assert.equal(pickerOpened, true);
    assert.equal(input.dataset.deckId, deck.id);
    await BINDS['flashcard-import-file'](input, 'change');

    assert.equal(input.value, '');
    assert.equal(input.dataset.deckId, undefined);
    assert.deepEqual(S.items.filter(item => item.kind === 'flash').map(({ title, body, parent_id, data }) => ({ title, body, parent_id, data })), [
      { title: 'Existente', body: 'Resposta', parent_id: deck.id, data: { box: 2 } },
      { title: 'O que é ECG?', body: 'Eletrocardiograma.', parent_id: deck.id, data: { box: 1 } },
      { title: 'Qual é a segunda pergunta?', body: 'Segunda resposta.', parent_id: deck.id, data: { box: 1 } },
    ]);
    assert.match(toasts[0], /2 flashcards importados para Cardiologia/);
  } finally {
    S.items = originalItems;
    S.ui.study = originalStudy;
    if (originalHash === undefined) delete globalThis.location.hash;
    else globalThis.location.hash = originalHash;
    db.insertMany = originalInsertMany;
    hooks.rerender = originalRerender;
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
  }
});

test('invalid flashcard JSON is rejected before any cards are saved', async () => {
  const originalItems = S.items;
  const originalInsertMany = db.insertMany;
  const originalDocument = globalThis.document;
  const originalRerender = hooks.rerender;
  const originalConsoleError = console.error;
  const toasts = [];
  let saveCalled = false;
  const deck = { id: 'deck-invalid-import', kind: 'deck', title: 'Clínica', data: {} };
  S.items = [deck];
  db.insertMany = async () => { saveCalled = true; return []; };
  hooks.rerender = () => {};
  console.error = () => {};
  globalThis.document = {
    createElement: () => ({ className: '', innerHTML: '', remove() {} }),
    querySelector: () => ({ appendChild: element => toasts.push({ className: element.className, innerHTML: element.innerHTML }) }),
  };
  const input = {
    value: 'invalid-flashcards.json',
    dataset: { deckId: deck.id },
    files: [{
      size: 100,
      text: async () => JSON.stringify({
        format: 'hub-flashcards-v1',
        cards: [{ front: 'Pergunta válida', back: 'Resposta válida' }, { front: '  ', back: 'Sem pergunta' }],
      }),
    }],
  };

  try {
    await BINDS['flashcard-import-file'](input, 'change');
    assert.equal(saveCalled, false);
    assert.deepEqual(S.items, [deck]);
    assert.equal(input.value, '');
    assert.match(toasts[0].innerHTML, /Flashcard 2/);
    assert.match(toasts[0].className, /toast err/);
  } finally {
    S.items = originalItems;
    db.insertMany = originalInsertMany;
    hooks.rerender = originalRerender;
    console.error = originalConsoleError;
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
  }
});

test('stopping a lesson timer completes its syllabus step and saves study time', async () => {
  const originalItems = S.items;
  const originalTimer = S.ui.studyTimer;
  const originalSave = db.save;
  const originalRerender = hooks.rerender;
  const originalDocument = globalThis.document;
  const originalSetTimeout = globalThis.setTimeout;
  let nextId = 0;
  S.items = [{
    id: 'course-1',
    kind: 'course',
    title: 'Cirurgia Geral',
    data: { steps: [{ t: 'Trauma Abdominal', done: false }, { t: 'Aula seguinte', done: false }] },
  }];
  S.ui.studyTimer = {
    startedAt: null, elapsedMs: 60_000, day: '2026-11-26',
    courseId: 'course-1', stepIndex: 0, lessonTitle: 'Trauma Abdominal',
  };
  db.save = async (_kind, row) => ({ ...row, id: row.id || `saved-${++nextId}` });
  hooks.rerender = () => {};
  globalThis.document = {
    createElement: () => ({ remove() {} }),
    querySelector: () => ({ appendChild() {} }),
  };
  globalThis.setTimeout = (callback) => { callback(); return 0; };

  try {
    await ACTIONS['study-timer']({ dataset: { v: 'stop' } });

    const course = S.items.find(item => item.id === 'course-1');
    assert.equal(course.data.steps[0].done, true);
    assert.equal(course.data.steps[1].done, false);
    assert.ok(S.items.some(item => item.kind === 'study' && item.title === 'Trauma Abdominal' && item.parent_id === 'course-1'));
    assert.equal(S.ui.studyTimer, null);
  } finally {
    S.items = originalItems;
    S.ui.studyTimer = originalTimer;
    db.save = originalSave;
    hooks.rerender = originalRerender;
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
    globalThis.setTimeout = originalSetTimeout;
  }
});
