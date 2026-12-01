import assert from 'node:assert/strict';
import test from 'node:test';

globalThis.location = { hash: '#/settings', pathname: '/', search: '' };
const importDocument = globalThis.document;
globalThis.document = { addEventListener() {} };
const { S, ACTIONS, BINDS, FORMS, hooks } = await import('../js/core.js');
const { db } = await import('../js/data.js');
const { planCategories, openEditor } = await import('../js/kinds.js');
const { viewSettings } = await import('../js/views/settings.js');
const { VIEWS_VISION } = await import('../js/views/vision.js');
const { openQuick } = await import('../js/views/common.js');
const { weekOf } = await import('../js/hub.js');
if (importDocument === undefined) delete globalThis.document;
else globalThis.document = importDocument;

test('settings expose a color picker for each weekday and use saved colors', () => {
  const originalSettings = S.settings;
  S.settings = {
    ...S.settings,
    data: { ...(S.settings.data || {}), weekDayHeaderColors: { 3: '#123ABC' }, planCategoryColors: { pessoal: '#456DEF' } },
  };

  try {
    const html = viewSettings();
    assert.equal((html.match(/data-bind="week-day-color"/g) || []).length, 7);
    assert.match(html, /value="#123ABC" data-bind="week-day-color" data-day="3"/);
    assert.match(html, /<details class="week-header-colors"/);
    assert.match(html, /<details class="clock-color-settings"/);
    assert.match(html, /<details class="category-color-settings"/);
    assert.equal((html.match(/data-bind="plan-category-color"/g) || []).length, 5);
    assert.match(html, /value="#456DEF" data-bind="plan-category-color" data-category="pessoal"/);
    assert.match(html, /Escolha uma cor para cada dia no Planejamento Semanal/);
    assert.match(html, /O fundo do cartão permanece branco/);
  } finally {
    S.settings = originalSettings;
  }
});

test('changing one weekday color preserves other saved colors', async () => {
  const originalSettings = S.settings;
  const originalSaveSettings = db.saveSettings;
  const originalRerender = hooks.rerender;
  S.settings = {
    ...S.settings,
    data: { ...(S.settings.data || {}), weekDayHeaderColors: { 2: '#ABCDEF' } },
  };
  db.saveSettings = async patch => patch;
  hooks.rerender = () => {};

  try {
    await BINDS['week-day-color']({ value: '#123abc', dataset: { day: '4' } }, 'change');
    assert.equal(S.settings.data.weekDayHeaderColors[2], '#ABCDEF');
    assert.equal(S.settings.data.weekDayHeaderColors[4], '#123ABC');
  } finally {
    S.settings = originalSettings;
    db.saveSettings = originalSaveSettings;
    hooks.rerender = originalRerender;
  }
});

test('opening a color panel is preserved in settings UI state', () => {
  const originalPanels = S.ui.settingsPanels;
  try {
    for (const [panel, className] of [['week', 'week-header-colors'], ['categories', 'category-color-settings']]) {
      const summary = { dataset: { panel }, parentElement: { open: false } };
      ACTIONS['settings-panel'](summary);
      assert.equal(S.ui.settingsPanels[panel], true);
      assert.equal(summary.parentElement.open, true);
      assert.match(viewSettings(), new RegExp(`<details class="${className}" open>`));
      ACTIONS['settings-panel'](summary);
      assert.equal(S.ui.settingsPanels[panel], false);
      assert.equal(summary.parentElement.open, false);
      assert.doesNotMatch(viewSettings(), new RegExp(`<details class="${className}" open>`));
    }
  } finally {
    S.ui.settingsPanels = originalPanels;
  }
});

test('changing one category color preserves other saved colors', async () => {
  const originalSettings = S.settings;
  const originalSaveSettings = db.saveSettings;
  const originalRerender = hooks.rerender;
  S.settings = {
    ...S.settings,
    data: { ...(S.settings.data || {}), planCategoryColors: { residencia: '#ABCDEF' } },
  };
  db.saveSettings = async patch => patch;
  hooks.rerender = () => {};

  try {
    await BINDS['plan-category-color']({ value: '#123abc', dataset: { category: 'pessoal' } }, 'change');
    assert.equal(S.settings.data.planCategoryColors.residencia, '#ABCDEF');
    assert.equal(S.settings.data.planCategoryColors.pessoal, '#123ABC');
  } finally {
    S.settings = originalSettings;
    db.saveSettings = originalSaveSettings;
    hooks.rerender = originalRerender;
  }
});

test('new category is saved with a color and becomes available to the planner', async () => {
  const originalSettings = S.settings;
  const originalPanels = S.ui.settingsPanels;
  const originalSaveSettings = db.saveSettings;
  const originalRerender = hooks.rerender;
  const originalDocument = globalThis.document;
  const originalSetTimeout = globalThis.setTimeout;
  let saveCalls = 0;
  const modalElement = {
    innerHTML: '',
    className: '',
    open: false,
    showModal() { this.open = true; },
    querySelector() { return null; },
  };
  S.settings = {
    ...S.settings,
    data: { ...(S.settings.data || {}), planCustomCategories: {}, planCategoryColors: {} },
  };
  db.saveSettings = async patch => { saveCalls++; return patch; };
  hooks.rerender = () => {};
  globalThis.document = {
    createElement: () => ({ remove() {} }),
    querySelector: selector => selector === '#modal' ? modalElement : ({ appendChild() {} }),
  };
  globalThis.setTimeout = () => 0;

  try {
    await FORMS['plan-category-add']({
      reportValidity: () => true,
      elements: { category: { value: 'Nova Categoria' } },
    });
    const categoryKey = 'custom-nova-categoria';
    assert.equal(planCategories()[categoryKey], 'Nova Categoria');
    assert.match(S.settings.data.planCategoryColors[categoryKey], /^#[0-9A-F]{6}$/);
    assert.match(viewSettings(), new RegExp(`data-category="${categoryKey}"`));
    assert.equal(S.ui.settingsPanels.categories, true);
    openEditor('block');
    assert.match(modalElement.innerHTML, new RegExp(`<option value="${categoryKey}"\\s*>Nova Categoria</option>`));
    openQuick('block');
    assert.match(modalElement.innerHTML, new RegExp(`<option value="${categoryKey}"\\s*>Nova Categoria</option>`));

    await FORMS['plan-category-add']({
      reportValidity: () => true,
      elements: { category: { value: ' nova categoria ' } },
    });
    assert.equal(saveCalls, 1);
  } finally {
    S.settings = originalSettings;
    S.ui.settingsPanels = originalPanels;
    db.saveSettings = originalSaveSettings;
    hooks.rerender = originalRerender;
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
    globalThis.setTimeout = originalSetTimeout;
  }
});

test('a configured weekday color applies to the whole weekly card', () => {
  const originalSettings = S.settings;
  const originalWeekPage = S.ui.weekPage;
  const originalHash = globalThis.location.hash;
  S.settings = {
    ...S.settings,
    data: { ...(S.settings.data || {}), weekDayHeaderColors: Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map(day => [day, '#123ABC'])) },
  };
  S.ui.weekPage = 0;
  globalThis.location.hash = '#/plan?tab=week';

  try {
    const html = VIEWS_VISION.plan({ tab: 'week' });
    assert.match(html, /--week-tone:#123ABC;--week-header-color:#123ABC/);
  } finally {
    S.settings = originalSettings;
    S.ui.weekPage = originalWeekPage;
    globalThis.location.hash = originalHash;
  }
});

test('a configured category color applies to its weekly agenda label only', () => {
  const originalSettings = S.settings;
  const originalItems = S.items;
  const originalWeekPage = S.ui.weekPage;
  const originalHash = globalThis.location.hash;
  const day = weekOf();
  S.items = [...S.items, {
    id: 'test-category-color',
    kind: 'block',
    day,
    title: 'Teste de categoria',
    data: { category: 'custom-nova-categoria', color: '#AABBCC' },
  }];
  S.settings = {
    ...S.settings,
    data: {
      ...(S.settings.data || {}),
      planCustomCategories: { 'custom-nova-categoria': 'Nova Categoria' },
      planCategoryColors: { 'custom-nova-categoria': '#123ABC' },
    },
  };
  S.ui.weekPage = 0;
  globalThis.location.hash = '#/plan?tab=week';

  try {
    const html = VIEWS_VISION.plan({ tab: 'week' });
    assert.match(html, /week-block-category" style="--category-color:#123ABC">Nova Categoria/);
    assert.match(html, /style="--week-tone:[^"]*"/);
  } finally {
    S.settings = originalSettings;
    S.items = originalItems;
    S.ui.weekPage = originalWeekPage;
    globalThis.location.hash = originalHash;
  }
});
