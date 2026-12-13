import assert from 'node:assert/strict';
import test from 'node:test';

globalThis.location = { hash: '#/learn?tab=estimate', pathname: '/', search: '?demo' };
const { S, ACTIONS, FORMS, hooks, today } = await import('../js/core.js');
const { HUB_TABS } = await import('../js/hubs.js?v=focus-moved-to-learn-v1');
const { db } = await import('../js/data.js');
const { byId } = await import('../js/kinds.js');
const importDocument = globalThis.document;
globalThis.document = { addEventListener() {} };
const { VIEWS_VAULT } = await import('../js/views/mindvault.js?v=focus-moved-to-learn-v1');
if (importDocument === undefined) delete globalThis.document;
else globalThis.document = importDocument;
const originalItems = S.items;
const originalUi = S.ui;

test.after(() => {
  S.items = originalItems;
  S.ui = originalUi;
});

function renderEstimator(items = []) {
  S.items = items;
  S.ui = {};
  return VIEWS_VAULT.knowledge({ tab: 'estimate' });
}

test('focus tabs for Pomodoro, audit, energy, time boxes, and focus log are removed', () => {
  assert.equal('focus' in HUB_TABS, false);
  assert.ok(HUB_TABS.learn.some(([tab, label]) => tab === 'estimate' && label === 'Temporizador de foco'));
  for (const tab of ['timer', 'audit', 'energy', 'boxes', 'log']) {
    const removedTab = VIEWS_VAULT.knowledge({ tab });
    assert.doesNotMatch(removedTab, /Pomodoro|Perdas de tempo|Mapa de energia|Blocos de tempo|Registro de foco|Registrar perda de tempo|data-action="pomo"/);
  }
});

test('focus estimator is available under learning and knowledge and renders an empty-state timer', () => {
  const html = renderEstimator();

  assert.deepEqual(HUB_TABS.learn.find(([tab]) => tab === 'estimate'), ['estimate', 'Temporizador de foco']);
  assert.equal('focus' in VIEWS_VAULT, false);
  assert.match(html, /data-form="focus-clock-start"/);
  assert.match(html, /class="nb-stamp">Planejamento<\/span>/);
  assert.match(html, /<h2>Temporizador de <mark>foco<\/mark><\/h2>/);
  assert.match(html, /name="task"/);
  assert.match(html, /Seu palpite/);
  assert.match(html, /Sem histórico por enquanto/);
  assert.match(html, /As comparações aparecem depois da primeira sessão concluída/);
});

test('focus estimator calculates personal accuracy from its own completed sessions only', () => {
  const html = renderEstimator([
    {
      id: 'measured-session',
      kind: 'session',
      title: 'Escrever proposta',
      day: '2026-11-30',
      num: 30,
      created_at: '2026-11-30T12:00:00Z',
      data: { focusTimer: true, guessMin: 20 },
    },
    {
      id: 'pomodoro-session',
      kind: 'session',
      title: 'Pomodoro',
      day: '2026-11-30',
      num: 25,
      created_at: '2026-11-30T11:00:00Z',
      data: { focusTimer: false, guessMin: 25 },
    },
  ]);

  assert.match(html, /1,50 ×/);
  assert.match(html, /<b class="num">67<\/b><span>precisão média<\/span>/);
  assert.match(html, /Escrever proposta/);
  assert.doesNotMatch(html, /Pomodoro<\/b>/);
  const chartsStart = html.indexOf('focus-estimator-charts');
  const scoreChart = html.slice(chartsStart, html.indexOf('</section>', chartsStart));
  assert.match(scoreChart, /<path class="line-mark c1"/);
  assert.match(scoreChart, /<circle class="dot-mark c1"/);
});

test('focus estimator history excludes Pomodoro sessions', () => {
  const previousItems = S.items, previousUi = S.ui;
  S.items = [
    {
      id: 'timer-session',
      kind: 'session',
      title: 'Tarefa exclusiva do temporizador',
      day: today(),
      num: 25,
      created_at: '2026-12-01T10:00:00Z',
      data: { focusTimer: true, guessMin: 25 },
    },
    {
      id: 'manual-session',
      kind: 'session',
      title: 'Sessão registrada manualmente',
      day: today(),
      num: 30,
      created_at: '2026-12-01T09:00:00Z',
    },
  ];
  S.ui = {};

  try {
    const estimator = VIEWS_VAULT.knowledge({ tab: 'estimate' });

    assert.match(estimator, /Tarefa exclusiva do temporizador/);
    assert.doesNotMatch(estimator, /Sessão registrada manualmente/);
  } finally {
    S.items = previousItems;
    S.ui = previousUi;
  }
});

test('running focus timer uses the dial face and running-card treatment', async () => {
  const previousItems = S.items, previousUi = S.ui;
  const testUi = {
    focusClock: {
      title: 'Escrever proposta',
      guessMin: 5,
      elapsedMs: 0,
      startedAt: Date.now() - 75000,
      paused: false,
      taskId: null,
      saving: false,
    },
  };
  S.items = [];
  S.ui = testUi;

  try {
    const html = VIEWS_VAULT.knowledge({ tab: 'estimate' });

    assert.match(html, /class="card focus-clock-card timer-card is-running"/);
    assert.match(html, /class="focus-clock-face" role="timer"/);
    assert.match(html, /id="focus-clock-progress"/);
    assert.match(html, /id="focus-clock-overtime"/);
    assert.equal((html.match(/class="focus-clock-tick"/g) || []).length, 12);
  } finally {
    testUi.focusClock.startedAt = null;
    await new Promise(resolve => setTimeout(resolve, 300));
    S.items = previousItems;
    S.ui = previousUi;
  }
});

test('finishing a focus timer completes its linked task without duplicating a saved session on retry', async () => {
  const previousItems = S.items, previousUi = S.ui;
  const previousSave = db.save, previousRerender = hooks.rerender;
  const previousDocument = globalThis.document, previousTimeout = globalThis.setTimeout;
  const previousConsoleError = console.error;
  const task = { id: 'linked-task', kind: 'task', title: 'Escrever proposta', status: 'todo', data: { keep: true } };
  const toasts = [];
  let saveCalls = 0;
  S.items = [task];
  S.ui = {
    focusClock: {
      title: task.title,
      guessMin: 25,
      elapsedMs: 60000,
      startedAt: null,
      paused: true,
      taskId: task.id,
      savedSessionId: null,
      saving: false,
    },
  };
  hooks.rerender = () => {};
  db.save = async (_kind, row) => {
    saveCalls += 1;
    if (saveCalls === 2) throw new Error('Simulated task update failure');
    return { ...row, id: row.id || 'saved-session', created_at: '2026-11-30T12:00:00Z' };
  };
  globalThis.document = {
    addEventListener() {},
    createElement() { return { className: '', innerHTML: '', remove() {} }; },
    querySelector() { return { appendChild(element) { toasts.push(element.innerHTML); } }; },
  };
  globalThis.setTimeout = () => 0;
  console.error = () => {};

  try {
    await ACTIONS['focus-clock-control']({ dataset: { v: 'finish' } });
    assert.equal(S.ui.focusClock.savedSessionId, 'saved-session');
    assert.equal(S.items.filter(item => item.kind === 'session').length, 1);

    await ACTIONS['focus-clock-control']({ dataset: { v: 'finish' } });

    assert.equal(saveCalls, 3);
    assert.equal(S.items.filter(item => item.kind === 'session').length, 1);
    assert.equal(byId(task.id).status, 'done');
    assert.equal(byId(task.id).data.doneOn, today());
    assert.equal(byId(task.id).data.keep, true);
    assert.ok(toasts.some(message => message.includes('Sessão salva e tarefa concluída.')));
  } finally {
    db.save = previousSave;
    hooks.rerender = previousRerender;
    globalThis.document = previousDocument;
    globalThis.setTimeout = previousTimeout;
    console.error = previousConsoleError;
    S.items = previousItems;
    S.ui = previousUi;
  }
});

test('focus clock survives refresh while running, paused and resumed and clears after completion', async (t) => {
  const storage = new Map();
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  const { me, ui, items } = S;
  const doc = globalThis.document;
  t.after(() => {
    Object.assign(S, { me, ui, items });
    globalThis.document = doc;
    if (prior) Object.defineProperty(globalThis, 'sessionStorage', prior);
    else delete globalThis.sessionStorage;
  });
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: {
    setItem: (k, v) => storage.set(k, v), getItem: k => storage.get(k) ?? null, removeItem: k => storage.delete(k),
  } });
  globalThis.document = { createElement: () => ({ remove() {} }), querySelector: () => ({ appendChild() {} }) };
  t.mock.method(hooks, 'rerender', () => {});
  t.mock.method(globalThis, 'setTimeout', () => 0);
  t.mock.method(globalThis, 'setInterval', () => 1);
  t.mock.method(db, 'save', async (_, row) => ({ ...row, id: row.id || 'focus-session' }));
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  const task = { id: 'study', title: 'Revisar', kind: 'task', status: 'todo', data: {} };
  S.me = 'one';
  renderEstimator([task]);
  FORMS['focus-clock-start']({ elements: { task: { value: task.title }, guessMin: { value: '45' } } });
  now += 32000;
  assert.match(renderEstimator([task]), /00:32/);
  assert.equal(S.ui.focusClock.guessMin, 45);
  assert.equal(S.ui.focusClock.taskId, task.id);
  const control = v => ACTIONS['focus-clock-control']({ dataset: { v } });
  await control('pause');
  now += 60000;
  assert.match(renderEstimator([task]), /00:32/);
  assert.equal(S.ui.focusClock.paused, true);
  await control('resume');
  now += 5000;
  assert.match(renderEstimator([task]), /00:37/);
  S.me = 'two';
  assert.equal(S.ui.focusClock.title, 'Revisar');
  assert.doesNotMatch(VIEWS_VAULT.knowledge({ tab: 'estimate' }), /00:37/);
  S.me = 'one';
  assert.match(renderEstimator([task]), /00:37/);
  await control('finish');
  assert.equal(storage.size, 0);
  assert.match(renderEstimator(), /focus-clock-start/);
});
