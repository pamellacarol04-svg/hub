import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

globalThis.location = { hash: '#/home', pathname: '/', search: '?demo=1' };
const { ACTIONS, BINDS, FORMS, S, today } = await import('../js/core.js');
const { db } = await import('../js/data.js');
const C = await import('../js/hub.js');
const importDocument = globalThis.document;
globalThis.document = { addEventListener() {} };
const { VIEWS_HOME, persistHomeWidgetLayouts } = await import('../js/views/home.js');
const { viewSettings } = await import('../js/views/settings.js');
const { VIEWS_VISION } = await import('../js/views/vision.js');
const { VIEWS_WORK } = await import('../js/views/work.js');
const { VIEWS_LIFE } = await import('../js/views/life.js');
const { VIEWS_VAULT } = await import('../js/views/mindvault.js');
const { tabDay } = await import('../js/views/planners.js');
const { HUBS } = await import('../js/hubs.js');
if (importDocument === undefined) delete globalThis.document;
else globalThis.document = importDocument;

test('home widget layout save persists edited positions and sizes', async () => {
  let saved;
  const storage = { setItem: (key, value) => { saved = { key, value }; } };
  const layouts = { greeting: { x: 24, y: -12, width: 420, height: 180 } };

  await persistHomeWidgetLayouts(layouts, storage);

  assert.equal(saved.key, 'hub-home-widget-layouts');
  assert.deepEqual(JSON.parse(saved.value), layouts);
});

test('home view consumers share one cache-busted module URL', async () => {
  const sources = await Promise.all([
    '../js/app.js', '../js/views/work.js', '../js/views/planners.js', '../js/views/vision.js',
  ].map(path => readFile(new URL(path, import.meta.url), 'utf8')));
  const queries = sources.map((source, index) => {
    const pattern = index === 0
      ? /import \{ VIEWS_HOME \} from '\.\/views\/home\.js(\?[^']*)';/
      : /import \{ taskRow \} from '\.\/home\.js(\?[^']*)';/;
    return source.match(pattern)?.[1];
  });
  assert.deepEqual(queries, Array(4).fill('?v=home-vb-todo-hex-color'));
});

test('clock color editing is available in settings and removed from the clock', () => {
  const settings = viewSettings();
  const home = VIEWS_HOME.home({}, HUBS);
  assert.match(settings, /<summary[^>]*><b>Cores do relógio<\/b>/);
  assert.match(settings, /<form data-form="clock-colors"/);
  for (const key of ['track', 'dot', 'past', 'hour', 'now', 'time', 'message', 'event', 'marker']) {
    assert.match(settings, new RegExp(`name="${key}"`));
  }
  assert.doesNotMatch(home, /clock-colors-button|data-action="clock-colors"/);
});

test('settings no longer renders the daily habits card', () => {
  assert.doesNotMatch(viewSettings(), /habits-settings-card|Hábitos diários|seus hábitos/);
});

test('home dashboard omits the lower metrics and summary section', () => {
  const html = VIEWS_HOME.home({}, HUBS);
  assert.doesNotMatch(html, /class="home-grid low"|class="metrics"|Os <em>Números<\/em>|Resumo de <em>Hoje<\/em>/);
});

test('home dashboard omits the hub tiles section', () => {
  const html = VIEWS_HOME.home({});
  assert.doesNotMatch(html, /class="hubs-sec"|class="folders"/);
});

test('home dashboard omits the upcoming events card', () => {
  const html = VIEWS_HOME.home({});
  assert.doesNotMatch(html, /nudge-card|nudge-list|Próximos <em>eventos<\/em>/);
});

test('home dashboard omits the task velocity card', () => {
  const html = VIEWS_HOME.home({});
  assert.doesNotMatch(html, /m-vel|Velocidade das <em>tarefas<\/em>/);
  assert.doesNotMatch(html, /m-mood/);
});

test('home focus keeps meetings and top three without the habits block', () => {
  const html = VIEWS_HOME.home({});
  const focusStart = html.indexOf('<div class="focus-cols">');
  const focusCard = html.slice(focusStart, html.indexOf('</section>', focusStart));

  assert.match(focusCard, /Reuniões e blocos/);
  assert.match(focusCard, /Top 3/);
  assert.doesNotMatch(focusCard, /Hábitos|habit-tick/);
});

test('home dashboard removes the selected header labels and planner shortcut', () => {
  const html = VIEWS_HOME.home({}, HUBS);
  const moneyHeader = html.match(/<section class="card tone t1 money-card[^"]*">[\s\S]*?<header class="card-head">([\s\S]*?)<\/header>/)?.[1] || '';
  assert.doesNotMatch(moneyHeader, /class="label"/);
  assert.doesNotMatch(moneyHeader, /data-v="txn"/);
  assert.match(html, /class="mm-actions"><button class="btn sm" data-action="quick" data-v="txn"/);
  assert.doesNotMatch(html, /Economizado este mês/);
  for (const label of [
    'Despeje aqui, organize depois',
    'Tudo Atualizado Automaticamente',
    'Se só estas acontecerem, será um bom dia',
  ]) {
    assert.doesNotMatch(html, new RegExp(`<span class="label">${label}</span>`));
  }
  assert.doesNotMatch(html, /<a class="btn sm ghost" href="#\/plan\?tab=day">Planejador diário<\/a>/);
});

test('vision add actions sit beside the page photo action on their matching tabs', () => {
  const identity = VIEWS_VISION.vision({ tab: 'identity' });
  const identityActions = identity.match(/<div class="hh-actions">([\s\S]*?)<\/div>/)?.[1] || '';
  assert.match(identityActions, /data-action="add" data-kind="vpin"/);
  assert.match(identityActions, /data-action="add" data-kind="value"/);
  assert.match(identityActions, /data-action="add" data-kind="antigoal"/);
  assert.doesNotMatch(identity, /<header class="card-head">[\s\S]*?data-kind="(?:value|antigoal)"/);

  const manifest = VIEWS_VISION.vision({ tab: 'manifest' });
  const manifestActions = manifest.match(/<div class="hh-actions">([\s\S]*?)<\/div>/)?.[1] || '';
  assert.match(manifestActions, /data-action="add" data-kind="vpin"/);
  assert.match(manifestActions, /data-action="add" data-kind="manifest"/);
  assert.doesNotMatch(manifest, /<header class="card-head">[\s\S]*?data-kind="manifest"/);
});

test('planner, money, journal, and focus actions appear in their page headers', () => {
  const quarter = VIEWS_VISION.plan({ tab: 'quarter' });
  const quarterActions = quarter.match(/<div class="hh-actions">([\s\S]*?)<\/div>/)?.[1] || '';
  assert.match(quarterActions, /data-action="quick" data-v="task"/);
  assert.match(quarterActions, /data-kind="objective"/);
  assert.equal((quarter.match(/data-kind="objective"/g) || []).length, 1);

  const subscriptions = VIEWS_WORK.money({ tab: 'subs' });
  const subscriptionActions = subscriptions.match(/<div class="hh-actions">([\s\S]*?)<\/div>/)?.[1] || '';
  assert.match(subscriptionActions, /data-v="txn"/);
  assert.match(subscriptionActions, /data-kind="sub"/);
  assert.equal((subscriptions.match(/data-kind="sub"/g) || []).length, 1);

  const originalSettingsData = S.settings.data;
  const month = today().slice(0, 7);
  S.settings.data = {
    ...(originalSettingsData || {}),
    netWorth: { ...(originalSettingsData?.netWorth || {}), [month]: C.netWorthNow() },
  };
  try {
    const worth = VIEWS_WORK.money({ tab: 'worth' });
    const worthActions = worth.match(/<div class="hh-actions">([\s\S]*?)<\/div>/)?.[1] || '';
    assert.match(worthActions, /data-kind="account"/);
    assert.match(worthActions, /data-kind="debt"/);
    assert.equal((worth.match(/data-kind="account"/g) || []).length, 1);
    assert.equal((worth.match(/data-kind="debt"/g) || []).length, 1);
  } finally {
    S.settings.data = originalSettingsData;
  }

  const career = VIEWS_WORK.career({ tab: 'crm' });
  assert.doesNotMatch(career.slice(0, career.indexOf('<div class="tab-body">')), /data-kind="project"/);

  const journal = VIEWS_LIFE.mind({ tab: 'journal' });
  const journalActions = journal.match(/<div class="hh-actions">([\s\S]*?)<\/div>/)?.[1] || '';
  assert.match(journalActions, /data-kind="journal"/);
  assert.equal((journal.match(/data-kind="journal"/g) || []).length, 1);

  const focus = VIEWS_VAULT.focus({ tab: 'log' });
  const focusActions = focus.match(/<div class="hh-actions">([\s\S]*?)<\/div>/)?.[1] || '';
  assert.match(focusActions, /data-kind="session"/);
  assert.equal((focus.match(/data-kind="session"/g) || []).length, 1);
});

test('day planner places block creation beside the date picker and removes the habits card', () => {
  const html = tabDay();
  const toolbarStart = html.indexOf('<div class="wk-bar">');
  const toolbarEnd = html.indexOf('<div class="day-grid">', toolbarStart);
  const toolbar = html.slice(toolbarStart, toolbarEnd);
  const datePickerIndex = toolbar.indexOf('id="day-pick"');
  const blockButtonIndex = toolbar.indexOf('class="btn sm ghost" data-action="add" data-kind="block"');
  const formStart = html.indexOf('<form class="cap-form day-task"');
  const formEnd = html.indexOf('</form>', formStart);
  const form = html.slice(formStart, formEnd);

  assert.ok(datePickerIndex >= 0);
  assert.ok(blockButtonIndex > datePickerIndex);
  assert.match(form, /<button class="btn solid" aria-label="Adicionar">/);
  assert.doesNotMatch(form, /data-kind="block"/);
  assert.doesNotMatch(html, /Hábitos e <em>humor<\/em>/);

  const timelineHeader = html.match(/<section class="timeline card day-tl">[\s\S]*?<header class="card-head">([\s\S]*?)<\/header>/)?.[1] || '';
  assert.doesNotMatch(timelineHeader, /data-kind="block"/);
});

test('plan navigation hides the quarterly review tab', () => {
  const plan = VIEWS_VISION.plan({ tab: 'day' });
  assert.doesNotMatch(plan, /href="#\/plan\?tab=review"/);
});

test('home greeting and quick actions appear above the vision board without the now/next summary', () => {
  const html = VIEWS_HOME.home({}, HUBS);
  const boardIndex = html.indexOf('<section class="vision-hero home-vb-preview');
  assert.ok(html.indexOf('<div class="greet">') < boardIndex);
  assert.ok(html.indexOf('<div class="home-acts">') < boardIndex);
  assert.doesNotMatch(html, /class="nownext"/);
});

test('home greeting puts the first name on its own line', () => {
  const originalDisplayName = S.settings.display_name;
  S.settings.display_name = 'Pam Test';

  try {
    const html = VIEWS_HOME.home({}, HUBS);
    assert.match(html, /<h1 class="greet-h"><span>[^<]*,<svg class="greet-sparkle" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 4c4 26 20 42 46 46-26 4-42 20-46 46-4-26-20-42-46-46 26-4 42-20 46-46Z"><\/path><\/svg><\/span><em class=\"marca-texto\">Pam\.<\/em><\/h1>/);
    assert.match(html, /<\/h1><p class="greet-quote">A goal without a plan is just a wish<\/p>/);
  } finally {
    S.settings.display_name = originalDisplayName;
  }
});

test('empty home vision board uses the toolbar as its header and leaves the canvas clear', () => {
  const originalItems = S.items;
  const originalPhotos = S.photos;
  const originalSettings = S.settings.data;
  S.items = [];
  S.photos = [];
  S.settings.data = {};

  try {
    const html = VIEWS_HOME.home({}, HUBS);
    assert.match(html, /<div class="vb-head">[\s\S]*?<div class="vb-right"><button class="btn sm" data-action="home-vb-lock"/);
    assert.match(html, /data-action="home-vb-lock" aria-pressed="false"/);
    assert.doesNotMatch(html, /class="btn sm blue" data-action="home-vb-present"/);
    assert.match(html, /class="btn sm ghost home-vb-board-delete" data-action="home-vb-board-delete"[^>]*disabled/);
    assert.ok(html.indexOf('<div class="vb-head">') < html.indexOf('<section class="vision-hero home-vb-preview'));
    assert.match(html, /aria-label="Quadro de visão">\s*<nav class="home-vb-toolbar"/);
    assert.doesNotMatch(html, /class="home-vb-head"/);
    assert.match(html, /class="home-vb-canvas home-vb-layout-scattered"/);
    assert.match(html, /class="home-vb-canvas home-vb-layout-scattered" data-action="home-vb-deselect" data-drop="" data-hook="vpin-home"/);
    const canvasStart = html.indexOf('<div class="home-vb-canvas home-vb-layout-scattered"');
    const canvasEnd = html.indexOf('</div>', canvasStart);
    const canvas = html.slice(canvasStart, canvasEnd);
    assert.match(canvas, /data-board-move/);
    assert.match(canvas, /data-board-resize/);
    assert.doesNotMatch(html, /home-vb-empty-cta|class="pdrop vdrop"|Comece seu quadro de visão/);
    for (const tool of ['home-vb-text', 'home-vb-sticker-menu', 'home-vb-color-menu', 'home-vb-background-menu', 'home-vb-layout-menu']) {
      assert.match(html, new RegExp(`data-action="${tool}"`));
    }
    for (const label of ['Foto', 'Afirmação', 'Adesivo', 'Bloco de cor', 'Fundo', 'Layouts']) {
      assert.match(html, new RegExp(`<span>${label}</span>`));
    }
    assert.doesNotMatch(html, /class="home-vb-tool" data-action="home-vb-present"/);
    assert.doesNotMatch(html, /data-action="home-vb-text" data-v="text"/);
    assert.doesNotMatch(html, /data-action="home-vb-text" data-v="quote"/);
    assert.doesNotMatch(html, /data-action="home-vb-journey-menu"|<span>Jornada<\/span>/);
    assert.match(html, /data-drop="" data-hook="vpin-home"/);
    assert.doesNotMatch(html, /home-vb-theme-note/);
    assert.doesNotMatch(html, /class="collage n\d+"/);
  } finally {
    S.items = originalItems;
    S.photos = originalPhotos;
    S.settings.data = originalSettings;
  }
});

test('home vision board lock state remains accessible without the presentation button', () => {
  const originalSettingsData = S.settings.data;
  const originalPresenting = S.ui.homeVbPresent;
  S.settings.data = { homeVisionBoard: { locked: true } };
  S.ui.homeVbPresent = true;

  try {
    const html = VIEWS_HOME.home({}, HUBS);
    assert.match(html, /data-action="home-vb-lock" aria-pressed="true"/);
    assert.doesNotMatch(html, /class="btn sm blue" data-action="home-vb-present"/);
    assert.match(html, /data-action="home-vb-present-close"/);
    assert.doesNotMatch(html, /data-board-(?:move|resize)/);
  } finally {
    S.settings.data = originalSettingsData;
    S.ui.homeVbPresent = originalPresenting;
  }
});

test('locked home vision board prevents selection and explains how to unlock it', () => {
  const originalSettingsData = S.settings.data;
  const originalSelected = S.ui.homeVbSelectedId;
  S.settings.data = { homeVisionBoard: { locked: true } };
  S.ui.homeVbSelectedId = 'existing-selection';

  try {
    ACTIONS['home-vb-select']({ dataset: { id: 'new-selection' } });
    assert.equal(S.ui.homeVbSelectedId, 'existing-selection');
    assert.match(VIEWS_HOME.home({}, HUBS), /class="vision-hero home-vb-preview[^"]*is-locked"/);
    assert.match(VIEWS_HOME.home({}, HUBS), /<p class="home-vb-hint">Quadro bloqueado\. Desbloqueie para mover os elementos\.<\/p>/);
  } finally {
    S.settings.data = originalSettingsData;
    S.ui.homeVbSelectedId = originalSelected;
  }
});

test('home vision board can switch between named boards without mixing their items', () => {
  const originalItems = S.items;
  const originalPhotos = S.photos;
  const originalSettingsData = S.settings.data;
  const originalSelected = S.ui.homeVbSelectedId;
  S.items = [
    { id: 'board-one-item', kind: 'vboard', title: 'Primeiro conteúdo', position: 0, data: { boardType: 'affirmation', homeBoard: { boardId: 'board-one', x: 10, y: 10, w: 25, h: 20 } } },
    { id: 'board-two-item', kind: 'vboard', title: 'Segundo conteúdo', position: 1, data: { boardType: 'affirmation', homeBoard: { boardId: 'board-two', x: 20, y: 20, w: 25, h: 20 } } },
  ];
  S.photos = [];
  S.settings.data = {
    homeVisionBoards: [
      { id: 'board-one', title: 'Primeiro quadro', config: { locked: true } },
      { id: 'board-two', title: 'Segundo quadro', config: { locked: false } },
    ],
    homeVisionBoardId: 'board-two',
  };
  S.ui.homeVbSelectedId = null;

  try {
    const html = VIEWS_HOME.home({}, HUBS);
    assert.match(html, /<option value="board-one"\s*>Primeiro quadro<\/option>/);
    assert.match(html, /<option value="board-two" selected>Segundo quadro<\/option>/);
    assert.match(html, /class="btn sm ghost home-vb-board-delete" data-action="home-vb-board-delete"/);
    assert.doesNotMatch(html, /class="btn sm ghost home-vb-board-delete"[^>]*disabled/);
    assert.match(html, /data-id="board-two-item"/);
    assert.doesNotMatch(html, /data-id="board-one-item"/);
    assert.doesNotMatch(html, /home-vb-preview[^"]*is-locked/);
  } finally {
    S.items = originalItems;
    S.photos = originalPhotos;
    S.settings.data = originalSettingsData;
    S.ui.homeVbSelectedId = originalSelected;
  }
});

test('home vision board renders saved text tiles as escaped, editable items', () => {
  const originalItems = S.items;
  const originalPhotos = S.photos;
  const originalSelected = S.ui.homeVbSelectedId;
  S.items = [{
    id: 'home-vb-quote',
    kind: 'vboard',
    title: '<script>not markup</script>',
    position: 0,
    data: { boardType: 'quote', homeBoard: { x: 23, y: 31, w: 18, h: 21, rotation: 4, z: 7 }, font: 'cutive-mono', fontSize: 28, align: 'right', style: 'label', styleColor: '#D7759F' },
  }];
  S.photos = [];
  S.ui.homeVbSelectedId = 'home-vb-quote';

  try {
    const html = VIEWS_HOME.home({}, HUBS);
    assert.match(html, /home-vb-content-quote/);
    assert.match(html, /home-vb-style-label/);
    assert.match(html, /--vb-style-color:#D7759F/);
    assert.match(html, /data-v="right" aria-label="Direita" aria-pressed="true"/);
    assert.match(html, /&lt;script&gt;not markup&lt;\/script&gt;/);
    assert.match(html, /left:23%;top:31%;width:18%;height:21%;z-index:7;transform:rotate\(4deg\)/);
    assert.match(html, /data-vb-object data-id="home-vb-quote"/);
    assert.match(html, /data-vb-handle="resize"/);
    assert.match(html, /data-vb-handle="rotate"/);
    assert.match(html, /class="home-vb-context"/);
    assert.match(html, /class="home-vb-size-control"/);
    assert.match(html, /data-bind="home-vb-font"/);
    for (const [font, label] of [
      ['dm-serif-display', 'DM Serif Display'],
      ['gloock', 'Gloock'],
      ['ms-madi', 'Sra. Madi'],
      ['cutive-mono', 'Cutive Mono'],
      ['pw-simple-handwriting', 'PW Simple Handwriting'],
      ['bricolage-grotesque', 'Bricolage Grotesque'],
      ['caveat-brush', 'Caveat Brush'],
    ]) {
      assert.ok(html.includes(`value="${font}"`));
      assert.ok(html.includes(`>${label}</option>`));
    }
    assert.match(html, /class="home-vb-content-text" style="text-align:right;font-weight:600"/);
    assert.match(html, /data-bind="home-vb-text-color"/);
    assert.match(html, /data-bind="home-vb-style"/);
    assert.match(html, /data-action="home-vb-front"/);
    assert.match(html, /data-action="home-vb-duplicate" aria-label="Duplicar">⧉<span>Duplicar<\/span>/);
    assert.match(html, /data-action="home-vb-edit-item" data-id="home-vb-quote"/);
    assert.match(html, /data-action="home-vb-delete-item" data-id="home-vb-quote"/);
    S.items[0].data.font = 'bricolage-grotesque';
    const bricolageHtml = VIEWS_HOME.home({}, HUBS);
    assert.match(bricolageHtml, /--vb-font:&quot;Bricolage Grotesque&quot;, sans-serif/);
    S.items[0].data.font = 'caveat-brush';
    const caveatHtml = VIEWS_HOME.home({}, HUBS);
    assert.match(caveatHtml, /--vb-font:&quot;Caveat Brush&quot;, cursive/);
  } finally {
    S.items = originalItems;
    S.photos = originalPhotos;
    S.ui.homeVbSelectedId = originalSelected;
  }
});

test('home vision board renders an editable sticky task list safely', () => {
  const originalItems = S.items;
  const originalPhotos = S.photos;
  const originalSelected = S.ui.homeVbSelectedId;
  S.items = [{
    id: 'home-vb-todo',
    kind: 'vboard',
    title: 'Rotina semanal',
    position: 0,
    data: {
      boardType: 'todo',
      todoColor: '#FFE58F',
      todoItems: [
        { id: 'todo-one', text: 'Planejar a semana', done: true },
        { id: 'todo-two', text: '<img src=x>', done: false },
      ],
      homeBoard: { x: 20, y: 25, w: 27, h: 44, rotation: -2, z: 3 },
    },
  }];
  S.photos = [];
  S.ui.homeVbSelectedId = 'home-vb-todo';

  try {
    const html = VIEWS_HOME.home({}, HUBS);
    assert.match(html, /data-action="home-vb-todo-add"/);
    assert.match(html, /class="home-vb-object home-vb-item home-vb-content home-vb-content-todo home-vb-style-sticky is-selected"/);
    assert.match(html, /<article class="home-vb-todo-card">/);
    assert.match(html, /<h3 class="home-vb-todo-title">Rotina semanal<\/h3>/);
    assert.match(html, /class="home-vb-todo-check"[^>]*aria-pressed="true"/);
    assert.match(html, /&lt;img src=x&gt;/);
    assert.doesNotMatch(html, /<li class="[^"]*"><button[^>]*><img src=x>/);
    assert.match(html, /data-form="home-vb-todo-add" data-id="home-vb-todo"/);
    assert.match(html, /data-action="home-vb-todo-color"[^>]*data-v="#FFE58F"[^>]*aria-pressed="true"/);
    assert.match(html, /data-bind="home-vb-todo-custom-color" data-id="home-vb-todo" data-vb-todo-field aria-label="Código HEX da cor da nota"/);
    assert.match(html, /data-action="home-vb-edit-item" data-id="home-vb-todo" aria-label="Editar lista"/);
    assert.match(html, /data-vb-handle="resize"/);
    assert.match(html, /data-vb-handle="rotate"/);
  } finally {
    S.items = originalItems;
    S.photos = originalPhotos;
    S.ui.homeVbSelectedId = originalSelected;
  }
});

test('home vision board task list saves creation, additions, completion, color, and removal', async () => {
  const originalItems = S.items;
  const originalPhotos = S.photos;
  const originalSelected = S.ui.homeVbSelectedId;
  const originalSave = db.save;
  const savedRows = [];
  let nextId = 0;
  S.items = [];
  S.photos = [];
  db.save = async (_kind, row) => {
    const saved = { ...row, id: row.id || `home-vb-todo-${++nextId}` };
    savedRows.push(saved);
    return saved;
  };

  try {
    await ACTIONS['home-vb-todo-add']();
    const item = S.items.find(entry => entry.data?.boardType === 'todo');
    assert.ok(item);
    assert.equal(item.data.todoColor, '#FF8FC6');

    await FORMS['home-vb-todo-add']({
      dataset: { id: item.id },
      elements: { task: { value: '  Planejar a semana  ' } },
    });
    assert.equal(S.items[0].data.todoItems[0].text, 'Planejar a semana');
    assert.equal(S.items[0].data.todoItems[0].done, false);

    await ACTIONS['home-vb-todo-toggle']({ dataset: { id: item.id, i: '0' } });
    assert.equal(S.items[0].data.todoItems[0].done, true);

    await ACTIONS['home-vb-todo-color']({ dataset: { id: item.id, v: '#FFE58F' } });
    assert.equal(S.items[0].data.todoColor, '#FFE58F');

    await BINDS['home-vb-todo-custom-color']({
      dataset: { id: item.id },
      value: '#A6ACFF',
      closest: () => null,
    }, 'change');
    assert.equal(S.items[0].data.todoColor, '#A6ACFF');

    await ACTIONS['home-vb-todo-remove']({ dataset: { id: item.id, i: '0' } });
    assert.deepEqual(S.items[0].data.todoItems, []);
    assert.ok(savedRows.length >= 6);
  } finally {
    db.save = originalSave;
    S.items = originalItems;
    S.photos = originalPhotos;
    S.ui.homeVbSelectedId = originalSelected;
  }
});

test('home vision board renders all five text styles and maps saved legacy styles', () => {
  const originalItems = S.items;
  const originalPhotos = S.photos;
  const originalSelected = S.ui.homeVbSelectedId;
  const styles = ['bubble', 'label', 'sticky', 'popup', 'transparent'];
  S.items = [
    ...styles.map((style, index) => ({
      id: `home-vb-${style}`,
      kind: 'vboard',
      title: style,
      position: index,
      data: { boardType: 'text', style, homeBoard: { x: 5 + index * 10, y: 8, w: 25, h: 20 } },
    })),
    {
      id: 'home-vb-legacy-paper',
      kind: 'vboard',
      title: 'legacy',
      position: 4,
      data: { boardType: 'text', style: 'paper', homeBoard: { x: 55, y: 8, w: 25, h: 20 } },
    },
  ];
  S.photos = [];
  S.ui.homeVbSelectedId = 'home-vb-bubble';

  try {
    const html = VIEWS_HOME.home({}, HUBS);
    for (const style of styles) {
      assert.match(html, new RegExp(`home-vb-style-${style}`));
      assert.match(html, new RegExp(`<option value="${style}"`));
    }
    assert.match(html, /class="home-vb-bubble-tail" viewBox="0 0 24 14"[^>]*>[\s\S]*stroke="#1C1A1F" stroke-width="2"/);
    assert.match(html, /d="M2\.8 2 L12 12 L21\.2 2" fill="none" stroke="#1C1A1F" stroke-width="2"/);
    assert.equal((html.match(/class="home-vb-bubble-tail"/g) || []).length, 1);
    assert.match(html, /home-vb-style-sticky[^>]*data-id="home-vb-legacy-paper"/);
  } finally {
    S.items = originalItems;
    S.photos = originalPhotos;
    S.ui.homeVbSelectedId = originalSelected;
  }
});

test('home vision board renders the additional color block shapes and keeps legacy blocks rectangular', () => {
  const originalItems = S.items;
  const originalPhotos = S.photos;
  const originalSelected = S.ui.homeVbSelectedId;
  const shapes = ['circle', 'oval', 'capsule', 'star', 'arch', 'heart', 'sparkle'];
  S.items = [
    ...shapes.map((colorShape, position) => ({
      id: `home-vb-color-${colorShape}`,
      kind: 'vboard',
      title: colorShape,
      position,
      data: { boardType: 'color', color: '#AABBCC', colorShape, homeBoard: { x: 10, y: 10, w: 18, h: 25 } },
    })),
    { id: 'home-vb-color-legacy', kind: 'vboard', title: 'Legacy', position: shapes.length, data: { boardType: 'color', homeBoard: { x: 10, y: 10, w: 18, h: 25 } } },
  ];
  S.photos = [];
  S.ui.homeVbSelectedId = 'home-vb-color-star';

  try {
    const html = VIEWS_HOME.home({}, HUBS);
    for (const shape of shapes) {
      assert.match(html, new RegExp(`home-vb-color-shape-${shape}`));
    }
    assert.equal((html.match(/class="home-vb-color-shape"/g) || []).length, shapes.length);
    assert.match(html, /home-vb-content-color home-vb-style-sticky[^"]*"[^>]*data-vb-object data-id="home-vb-color-legacy"/);
  } finally {
    S.items = originalItems;
    S.photos = originalPhotos;
    S.ui.homeVbSelectedId = originalSelected;
  }
});

test('home vision board exposes a saved color picker for the enlarged tape frame', () => {
  const originalItems = S.items;
  const originalPhotos = S.photos;
  const originalSelected = S.ui.homeVbSelectedId;
  const photoId = 'home-vb-taped-photo';
  S.items = [{
    id: photoId,
    kind: 'vpin',
    title: 'Taped photo',
    position: 0,
    data: { homeBoard: { x: 10, y: 10, w: 20, h: 30, frame: 'tape', tapeColor: '#AABBCC' } },
  }];
  S.photos = [{ id: 'home-vb-photo-file', item_id: photoId, path: 'photos/tape.webp', thumb: 'photos/tape.webp' }];
  S.ui.homeVbSelectedId = photoId;

  try {
    const html = VIEWS_HOME.home({}, HUBS);
    assert.match(html, /home-vb-frame-tape/);
    assert.match(html, /--vb-tape-color:#AABBCC/);
    assert.match(html, /data-bind="home-vb-tape-color"/);
    assert.match(html, /value="#AABBCC"/);
    assert.match(html, /value="show" selected>Com legenda/);
    assert.match(html, /Cor da fita/);
  } finally {
    S.items = originalItems;
    S.photos = originalPhotos;
    S.ui.homeVbSelectedId = originalSelected;
  }
});

test('home vision board hides a Polaroid photo caption when selected', () => {
  const originalItems = S.items;
  const originalPhotos = S.photos;
  const originalSelected = S.ui.homeVbSelectedId;
  const photoId = 'home-vb-no-caption';
  S.items = [{
    id: photoId,
    kind: 'vpin',
    title: 'Caption stays saved',
    position: 0,
    data: { homeBoard: { x: 10, y: 10, w: 20, h: 30, frame: 'polaroid', hideCaption: true } },
  }];
  S.photos = [{ id: 'home-vb-no-caption-file', item_id: photoId, path: 'photos/no-caption.webp', thumb: 'photos/no-caption.webp' }];
  S.ui.homeVbSelectedId = photoId;

  try {
    const html = VIEWS_HOME.home({}, HUBS);
    assert.match(html, /home-vb-frame-polaroid/);
    assert.match(html, /value="hide" selected>Sem legenda/);
    assert.doesNotMatch(html, /<figcaption class="home-vb-caption">/);
    assert.match(html, /alt="Caption stays saved"/);
    assert.match(html, /<figure class="[^"]*home-vb-photo home-vb-frame-polaroid[^"]*"[^>]*data-vb-object[^>]*>[\s\S]*<img[^>]*alt="Caption stays saved"[^>]*>[\s\S]*<\/figure>/);
    assert.equal((html.match(/data-vb-object/g) || []).length, 1);
  } finally {
    S.items = originalItems;
    S.photos = originalPhotos;
    S.ui.homeVbSelectedId = originalSelected;
  }
});

test('home vision board exposes and renders customizable photo caption color and size', () => {
  const originalItems = S.items;
  const originalPhotos = S.photos;
  const originalSelected = S.ui.homeVbSelectedId;
  const photoId = 'home-vb-custom-caption';
  S.items = [{
    id: photoId,
    kind: 'vpin',
    title: 'Colorful caption',
    position: 0,
    data: { homeBoard: { x: 10, y: 10, w: 20, h: 30, frame: 'polaroid', captionColor: '#12AB34', captionFontSize: 36 } },
  }];
  S.photos = [{ id: 'home-vb-custom-caption-file', item_id: photoId, path: 'photos/custom-caption.webp', thumb: 'photos/custom-caption.webp' }];
  S.ui.homeVbSelectedId = photoId;

  try {
    const html = VIEWS_HOME.home({}, HUBS);
    assert.match(html, /--vb-caption-color:#12AB34;--vb-caption-size:36px/);
    assert.match(html, /data-bind="home-vb-caption-color"/);
    assert.match(html, /value="#12AB34" data-bind="home-vb-caption-color"/);
    assert.match(html, /data-action="home-vb-caption-size" data-v="-2"/);
    assert.match(html, /aria-label="Tamanho da legenda"><button[^>]*>−<\/button><span>36<\/span>/);
    assert.match(html, /data-v="polaroid"[^>]*>Polaroid<\/button>/);
    assert.match(html, /data-action="home-vb-front"><svg class="ic " viewBox="0 0 256 256"[^>]*><path d="M213\.66,165\.66/);
    assert.match(html, /data-action="home-vb-back"><svg class="ic " viewBox="0 0 256 256"[^>]*><path d="M213\.66,101\.66/);
  } finally {
    S.items = originalItems;
    S.photos = originalPhotos;
    S.ui.homeVbSelectedId = originalSelected;
  }
});

test('home vision board renders customizable shape stickers', () => {
  const originalItems = S.items;
  const originalPhotos = S.photos;
  const originalSelected = S.ui.homeVbSelectedId;
  S.items = [{
    id: 'home-vb-flower-sticker',
    kind: 'vboard',
    title: 'Flor',
    position: 0,
    data: { boardType: 'sticker', stickerShape: 'flower', stickerColor: '#6D28D9', homeBoard: { x: 10, y: 10, w: 12, h: 19 } },
  }];
  S.photos = [];
  S.ui.homeVbSelectedId = 'home-vb-flower-sticker';

  try {
    const html = VIEWS_HOME.home({}, HUBS);
    assert.match(html, /home-vb-sticker-shape/);
    assert.match(html, /--vb-sticker-color:#6D28D9/);
    assert.match(html, /data-bind="home-vb-sticker-color"/);
    assert.match(html, /value="#6D28D9"/);
    assert.match(html, /stroke="#1C1A1F" stroke-width="4"/);
    assert.match(html, /class="home-vb-size-control home-vb-sticker-size-control" role="group" aria-label="Tamanho do adesivo"><button[^>]*data-v="-10"[^>]*>−<\/button><span>12%<\/span><button[^>]*data-v="10"/);
    assert.match(html, /data-bind="home-vb-sticker-border"/);
    assert.match(html, /value="show" selected>Com borda/);
    assert.match(html, /aria-label="Espessura da borda"><button[^>]*data-v="-0\.5"[^>]*>−<\/button><span>4<\/span>/);
    assert.doesNotMatch(html, /data-action="home-vb-edit-item" data-id="home-vb-flower-sticker"/);
  } finally {
    S.items = originalItems;
    S.photos = originalPhotos;
    S.ui.homeVbSelectedId = originalSelected;
  }
});

test('home vision board allows shape stickers to shrink to a compact size', () => {
  const originalItems = S.items;
  const originalPhotos = S.photos;
  const originalSelected = S.ui.homeVbSelectedId;
  S.items = [{
    id: 'home-vb-small-sticker',
    kind: 'vboard',
    title: 'Pequeno',
    position: 0,
    data: { boardType: 'sticker', stickerShape: 'star', homeBoard: { x: 10, y: 10, w: 2, h: 2 } },
  }];
  S.photos = [];
  S.ui.homeVbSelectedId = 'home-vb-small-sticker';

  try {
    const html = VIEWS_HOME.home({}, HUBS);
    assert.match(html, /left:10%;top:10%;width:3%;height:3%;/);
    assert.match(html, /aria-label="Tamanho do adesivo"/);
  } finally {
    S.items = originalItems;
    S.photos = originalPhotos;
    S.ui.homeVbSelectedId = originalSelected;
  }
});

test('home vision board allows sticker borders thinner than one pixel', () => {
  const originalItems = S.items;
  const originalPhotos = S.photos;
  const originalSelected = S.ui.homeVbSelectedId;
  S.items = [{
    id: 'home-vb-thin-sticker-border',
    kind: 'vboard',
    title: 'Brilho fino',
    position: 0,
    data: { boardType: 'sticker', stickerShape: 'sparkle', stickerBorderWidth: 0.5, homeBoard: { x: 10, y: 10, w: 12, h: 19 } },
  }];
  S.photos = [];
  S.ui.homeVbSelectedId = 'home-vb-thin-sticker-border';

  try {
    const html = VIEWS_HOME.home({}, HUBS);
    assert.match(html, /stroke="#1C1A1F" stroke-width="0\.5"/);
    assert.match(html, /aria-label="Espessura da borda"><button[^>]*data-v="-0\.5"[^>]*>−<\/button><span>0\.5<\/span><button[^>]*data-v="0\.5"/);
  } finally {
    S.items = originalItems;
    S.photos = originalPhotos;
    S.ui.homeVbSelectedId = originalSelected;
  }
});

test('home vision board allows shape stickers to remove their border', () => {
  const originalItems = S.items;
  const originalPhotos = S.photos;
  const originalSelected = S.ui.homeVbSelectedId;
  S.items = [{
    id: 'home-vb-borderless-sticker',
    kind: 'vboard',
    title: 'Arco',
    position: 0,
    data: { boardType: 'sticker', stickerShape: 'arch', stickerBorder: false, stickerBorderWidth: 7, homeBoard: { x: 10, y: 10, w: 12, h: 19 } },
  }];
  S.photos = [];
  S.ui.homeVbSelectedId = 'home-vb-borderless-sticker';

  try {
    const html = VIEWS_HOME.home({}, HUBS);
    assert.match(html, /stroke="none" stroke-width="7"/);
    assert.match(html, /value="hide" selected>Sem borda/);
    assert.doesNotMatch(html, /class="home-vb-size-control home-vb-sticker-border-size"/);
  } finally {
    S.items = originalItems;
    S.photos = originalPhotos;
    S.ui.homeVbSelectedId = originalSelected;
  }
});

test('home dashboard shows the larger 24-hour clock directly above the monthly money card', () => {
  const originalItems = S.items;
  S.items = [{
    id: 'home-clock-block',
    kind: 'block',
    day: today(),
    title: 'Consulta de hoje',
    cat: 'blush',
    data: { start: '15:30', end: '16:00', color: '#F9C9DF' },
  }];

  try {
    const html = VIEWS_HOME.home({}, HUBS);
    const clockPosition = html.indexOf('data-agenda-clock');
    const moneyPosition = html.indexOf('money-card');
    assert.ok(clockPosition >= 0);
    assert.ok(moneyPosition > clockPosition);
    assert.match(html, /<div class="day-clock card" data-agenda-clock/);
    assert.match(html, /class="day-clock-svg" viewBox="18 18 204 204"/);
    assert.doesNotMatch(html, /clock-colors-button|data-action="clock-colors"/);
    assert.match(html, /<\/svg>\s*<\/div>\s*<button type="button" class="home-widget-move" data-clock-move/);
    assert.match(html, /data-clock-move[\s\S]*?<\/button><button type="button" class="widget-resize home-widget-resize" data-clock-resize/);
    assert.doesNotMatch(html, /agenda-clock-card|Relógio <em>de hoje<\/em>|Abrir agenda/);
    assert.doesNotMatch(html, /day-clock-now-marker|data-clock-now-marker|day-clock-now-tick|data-clock-now-tick/);
    assert.match(html, /data-clock-time/);
    assert.match(html, /Consulta de hoje/);
    assert.match(html, /class="day-clock-hour" x="120" y="61">12h/);
    assert.match(html, /class="day-clock-hour" x="179" y="123">18h/);
    assert.match(html, /class="day-clock-hour" x="120" y="187">00h/);
    assert.match(html, /class="day-clock-hour" x="61" y="123">06h/);
    const clockDots = [...html.matchAll(/<circle class="day-clock-dot[^"]*"[^>]*r="([^"]+)"/g)];
    assert.equal(clockDots.length, 48);
    assert.ok(clockDots.every(([, radius]) => radius === '5'));
  } finally {
    S.items = originalItems;
  }
});
