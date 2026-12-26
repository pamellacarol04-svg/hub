import assert from 'node:assert/strict';
import test from 'node:test';

globalThis.location = { search: '?demo', pathname: '/', hash: '' };
globalThis.window = { __testHarness: true };
const toasts = [];
globalThis.document = {
  addEventListener() {},
  createElement() {
    return { className: '', innerHTML: '', remove() {} };
  },
  querySelector(selector) {
    return selector === '#toasts' ? { appendChild(element) { toasts.push(element); } } : null;
  },
};

const {
  HOME_WIDGET_CATALOG,
  HOME_STUDIO_PRESETS,
  normalizeHomeStudioPreset,
  normalizeHomeStudioType,
  normalizeHomeStudioWidget,
  renderHomeStudioPanel,
  renderHomeStudioWidgets,
  safeHomeStudioHref,
} = await import('../js/views/home-studio.js');
const { ACTIONS, S, today } = await import('../js/core.js');
const { db } = await import('../js/data.js');

test('catalog names existing widgets and marks unintegrated ideas as planned', () => {
  assert.ok(HOME_WIDGET_CATALOG.some((widget) => widget.id === 'inbox' && widget.selector === '.inbox-card' && widget.availability === 'available'));
  assert.ok(HOME_WIDGET_CATALOG.some((widget) => widget.id === 'orbit' && widget.selector === '.hub-orbit' && widget.availability === 'available'));
  assert.ok(HOME_WIDGET_CATALOG.some((widget) => widget.id === 'academic-progress' && widget.selector === null && widget.availability === 'planned'));
  assert.ok(HOME_WIDGET_CATALOG.some((widget) => widget.id === 'pomodoro' && widget.availability === 'addable'));
});
test('built-in widget editor exposes color controls', () => {
  S.ui.homeStudioOpen = true;
  S.ui.homeStudioSelectedWidgetId = 'orbit';
  const html = renderHomeStudioPanel();
  assert.match(html, /data-form="home-studio-built-in-appearance"/);
  assert.match(html, /name="background"/);
  assert.match(html, /name="ink"/);
  assert.match(html, /name="accent"/);
  assert.match(html, /name="border"/);
});

test('normalizes custom widget types and preset identifiers', () => {
  assert.equal(normalizeHomeStudioType('QUOTE'), 'quote');
  assert.equal(normalizeHomeStudioType('script'), 'note');
  assert.equal(normalizeHomeStudioPreset('botanical'), 'botanical');
  assert.equal(normalizeHomeStudioPreset('my-style'), 'my-style');
  assert.equal(normalizeHomeStudioPreset('url(https://attacker)'), 'paper');
  assert.ok(HOME_STUDIO_PRESETS.length >= 8);
  assert.equal(normalizeHomeStudioWidget({ type: 'checklist', preset: 'unknown' }).preset, 'paper');
});

test('renders custom text as escaped text and permits only safe link protocols', () => {
  S.settings.data = {
    homeStudioWidgets: [
      { id: 'note-1', type: 'note', title: '<img src=x onerror=alert(1)>', body: '<script>run()</script>\n& "quoted"' },
      { id: 'links-1', type: 'links', title: 'Links', links: [
        { label: 'Unsafe', href: 'javascript:alert(1)' },
        { label: 'Web', href: 'https://example.com/a?x=1&y=2' },
        { label: 'Internal', href: '#/plan?tab=day' },
        { label: 'Protocol-relative', href: '//example.net' },
      ] },
    ],
  };
  const markup = renderHomeStudioWidgets();
  assert.doesNotMatch(markup, /<img src=x|<script>run/);
  assert.match(markup, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.match(markup, /&lt;script&gt;run\(\)&lt;\/script&gt;/);
  assert.match(markup, /href="https:\/\/example\.com\/a\?x=1&amp;y=2"/);
  assert.match(markup, /<a href="https:\/\/example\.com\/a\?x=1&amp;y=2"[^>]*>Web<\/a>/);
  assert.match(markup, /href="#\/plan\?tab=day"/);
  assert.doesNotMatch(markup, /href="javascript:|href="\/\//);
  assert.equal(safeHomeStudioHref('data:text/html,hi'), '');
  assert.equal(safeHomeStudioHref('https://example.com'), 'https://example.com/');
});

test('link widgets save labels separately from URLs', async () => {
  await db.init();
  S.settings.data = { homeStudioWidgets: [] };
  S.ui = {};
  await ACTIONS['home-studio-add']({ dataset: { type: 'links' } });
  const widget = S.settings.data.homeStudioWidgets[0];
  const form = {
    dataset: { id: widget.id },
    elements: {
      title: { value: 'Recursos' },
      body: { value: 'Aula 1 | https://example.com/a\nPlanejamento | #/plan?tab=day' },
    },
  };
  await ACTIONS['home-studio-save']({ dataset: { id: widget.id }, closest: () => form });
  assert.deepEqual(S.settings.data.homeStudioWidgets[0].links, [
    { label: 'Aula 1', href: 'https://example.com/a' },
    { label: 'Planejamento', href: '#/plan?tab=day' },
  ]);
  const markup = renderHomeStudioWidgets();
  assert.match(markup, /<a href="https:\/\/example\.com\/a"[^>]*>Aula 1<\/a>/);
  assert.match(markup, /<a href="#\/plan\?tab=day"[^>]*>Planejamento<\/a>/);
});

test('Pomodoro widget renders its circular dial and controls', async () => {
  await db.init();
  S.settings.data = {
    homeStudioWidgets: [{ id: 'pomodoro-1', type: 'pomodoro', title: 'Pomodoro', minutes: 25 }],
  };
  S.ui = {};
  const markup = renderHomeStudioWidgets();
  assert.match(markup, /class="pomodoro-widget"/);
  assert.match(markup, /class="pomodoro-dial"/);
  assert.match(markup, /class="pomodoro-wedge" viewBox="0 0 100 100" width="250" height="250"/);
  assert.match(markup, /<path class="pomodoro-slice" d="M50,50[^"]*"[^>]*><\/path>/);
  assert.match(markup, /class="pomodoro-slice"/);
  assert.match(markup, /25:00/);
  assert.match(markup, /<\/div>\s*<div class="pomodoro-time"><b data-pomodoro-time="pomodoro-1">25:00<\/b>/);
  assert.match(markup, /Iniciar/);
  await ACTIONS['home-pomodoro-preset']({ dataset: { id: 'pomodoro-1', minutes: '10' } });
  assert.equal(S.ui.homePomodoro['pomodoro-1'].durationMs, 10 * 60000);
  await ACTIONS['home-pomodoro-toggle']({ dataset: { id: 'pomodoro-1' } });
  assert.equal(S.ui.homePomodoro['pomodoro-1'].running, true);
  await ACTIONS['home-pomodoro-toggle']({ dataset: { id: 'pomodoro-1' } });
  assert.equal(S.ui.homePomodoro['pomodoro-1'].running, false);
  await ACTIONS['home-pomodoro-reset']({ dataset: { id: 'pomodoro-1' } });
  assert.equal(S.ui.homePomodoro['pomodoro-1'].remainingMs, 10 * 60000);
});

test('panel accepts caller selection and custom widget actions add, edit, duplicate, and delete', async () => {
  await db.init();
  S.settings.data = {};
  S.ui = {};
  assert.match(renderHomeStudioPanel({ selectedWidgetId: 'inbox' }), /Componente existente do Home/);

  await ACTIONS['home-studio-add']({ dataset: { type: 'note' } });
  const original = S.settings.data.homeStudioWidgets[0];
  assert.equal(original.type, 'note');
  assert.equal(S.ui.homeStudioSelectedWidgetId, original.id);
  await ACTIONS['home-studio-preset']({ dataset: { preset: 'ocean' } });
  assert.equal(S.settings.data.homeStudioAppearance.preset, 'ocean');
  assert.match(renderHomeStudioWidgets(), /data-home-studio-preset="ocean"/);
  await ACTIONS['home-studio-preset']({ dataset: { preset: 'my-style' } });
  assert.equal(S.settings.data.homeStudioAppearance.preset, 'my-style');
  assert.match(renderHomeStudioWidgets(), /data-home-studio-preset="my-style"/);

  const form = {
    dataset: { id: original.id },
    elements: { title: { value: 'Rascunho editado' }, body: { value: 'Texto atualizado' } },
  };
  await ACTIONS['home-studio-edit']({ dataset: { id: original.id } });
  assert.match(renderHomeStudioPanel(), /data-form="home-studio-save"/);
  await ACTIONS['home-studio-save']({ dataset: { id: original.id }, closest: () => form });
  assert.equal(S.settings.data.homeStudioWidgets[0].title, 'Rascunho editado');
  assert.equal(S.settings.data.homeStudioWidgets[0].body, 'Texto atualizado');

  await ACTIONS['home-studio-duplicate']({ dataset: { id: original.id } });
  const duplicate = S.settings.data.homeStudioWidgets.find((widget) => widget.id !== original.id);
  assert.ok(duplicate);
  await ACTIONS['home-studio-delete']({ dataset: { id: duplicate.id } });
  assert.deepEqual(S.settings.data.homeStudioWidgets.map((widget) => widget.id), [original.id]);
  await ACTIONS['home-studio-delete']({ dataset: { id: original.id } });
  assert.deepEqual(S.settings.data.homeStudioWidgets, []);
});

test('study heatmap saves a custom period and palette without changing the study page settings', async () => {
  await db.init();
  S.ui = {};
  S.items = [];
  S.settings.data = { studyHeatColors: { 0: '#FFFFFF' }, homeStudioWidgets: [{ id: 'heat', type: 'study-activity' }] };
  const palette = ['#FFEEDD', '#F5DDE8', '#EDC7D9', '#DAA8C0', '#BF7F9D', '#A36480', '#874B65'];
  const form = { dataset: { id: 'heat' }, elements: {
    title: { value: 'Meu heatmap' },
    heatDays: { value: '42' },
    customHeatPalette: { checked: true },
    ...Object.fromEntries(palette.map((value, level) => [`heatColor${level}`, { value }])),
  } };
  await ACTIONS['home-studio-save']({ dataset: form.dataset, closest: () => form });
  assert.equal(S.settings.data.homeStudioWidgets[0].days, 42);
  assert.deepEqual(S.settings.data.homeStudioWidgets[0].palette, palette);
  assert.deepEqual(S.settings.data.studyHeatColors, { 0: '#FFFFFF' });
  const markup = renderHomeStudioWidgets();
  assert.match(markup, /Últimos 42 dias/);
  assert.equal((markup.match(/role="listitem"/g) || []).length, 42);
  assert.match(markup, /--home-heat-color:#FFEEDD/);
});

test('agenda clock is addable and renders timed bands and all-day events', async () => {
  await db.init();
  const previousSettings = S.settings.data;
  const previousItems = S.items;
  const previousUI = S.ui;
  try {
    S.settings.data = {};
    S.ui = {};
    S.items = [
      { id: 'timed', kind: 'block', day: today(), title: 'Foco <teste>', data: { start: '09:00', end: '11:00' } },
      { id: 'all-day', kind: 'event', day: today(), title: 'Dia completo', data: {} },
    ];
    assert.match(renderHomeStudioPanel({ selectedWidgetId: 'radial-clock' }), /data-type="radial-clock">Adicionar à Home/);
    await ACTIONS['home-studio-add']({ dataset: { type: 'radial-clock' } });
    const html = renderHomeStudioWidgets();
    assert.match(html, /data-home-studio-type="radial-clock"/);
    assert.match(html, /class="radial-clock-band"/);
    assert.match(html, /data-radial-hand/);
    assert.match(html, /Foco &lt;teste&gt;/);
    assert.match(html, /Dia inteiro/);
  } finally {
    S.settings.data = previousSettings;
    S.items = previousItems;
    S.ui = previousUI;
  }
});

test('built-in and custom widgets use the same layout management action', async () => {
  const previousQuerySelector = document.querySelector;
  const previousLayoutEdit = ACTIONS['home-layout-edit'];
  try {
    document.querySelector = (selector) => {
      if (selector === '.inbox-card') return { dataset: { homeLayoutId: 'inbox' } };
      if (selector === '[data-home-studio-widget="my-note"]') return { dataset: { homeLayoutId: 'custom-my-note' } };
      return null;
    };
    ACTIONS['home-layout-edit'] = () => { S.ui.editHomeLayout = true; };
    S.ui = {};

    await ACTIONS['home-studio-layout-edit']({ dataset: { id: 'inbox' } });
    assert.equal(S.ui.homeLayoutSelectedId, 'inbox');
    assert.deepEqual(S.ui.homeLayoutSelectedIds, ['inbox']);

    await ACTIONS['home-studio-layout-edit']({ dataset: { id: 'my-note' } });
    assert.equal(S.ui.homeLayoutSelectedId, 'custom-my-note');
    assert.deepEqual(S.ui.homeLayoutSelectedIds, ['custom-my-note']);
  } finally {
    document.querySelector = previousQuerySelector;
    if (previousLayoutEdit) ACTIONS['home-layout-edit'] = previousLayoutEdit;
    else delete ACTIONS['home-layout-edit'];
  }
});

test('Lista de Hoje includes completed carryovers and uses the shared task actions', () => {
  const previous = { items: S.items, settings: S.settings, ui: S.ui };
  try {
    S.settings = { data: { homeStudioWidgets: [{ id: 'book', type: 'today-list' }] } };
    S.ui = { todayListGrouped: new Set(['book']) };
    S.items = [
      { kind: 'task', id: 'open', title: 'Aula <1>', day: today(), cat: 'high', data: { minutes: 15 } },
      { kind: 'task', id: 'past', title: 'Revisão', day: '2001-01-01', status: 'done', cat: 'low', data: { doneOn: today() } },
      { kind: 'task', id: 'later', title: 'Futura', day: '2099-01-01' },
    ];
    const html = renderHomeStudioWidgets();
    assert.match(html, /Hoje · 1\/2 concluídas/);
    assert.match(html, /data-action="task-done" data-id="open"/);
    assert.match(html, /Aula &lt;1&gt;/);
    assert.match(html, /15 min/);
    assert.match(html, /Mais Tarde/);
    assert.doesNotMatch(html, /Futura/);
  } finally { Object.assign(S, previous); }
});
