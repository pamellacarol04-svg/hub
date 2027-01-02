import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

// HTML-only renders have no mounted DOM for post-paint callbacks.
globalThis.requestAnimationFrame = () => 1;
globalThis.location = { hash: '#/home', pathname: '/', search: '?demo=1' };
const { ACTIONS, BINDS, FORMS, S, today, addDays, parseDay, monthEnd, daysBetween, MONTHS_LONG } = await import('../js/core.js');
const { db } = await import('../js/data.js');
const { DEFS } = await import('../js/kinds.js');
const C = await import('../js/hub.js');
const appCss = await readFile(new URL('../css/app.css', import.meta.url), 'utf8');
test('reading sizes follow the user text scale', () => {
  assert.match(appCss, /:root\s*\{[^}]*--text-body: 1rem;[^}]*--text-small: \.875rem;/);
  assert.match(appCss, /\bbody \{[^}]*font: 400 var\(--text-body\)/);
  assert.match(appCss, /\.input \{[^}]*font: 400 var\(--text-body\)/);
  assert.match(appCss, /\.small \{ font-size: var\(--text-small\)/);
});

const importDocument = globalThis.document;
const moduleDocumentListeners = [];
globalThis.document = { addEventListener: (type, listener, options) => moduleDocumentListeners.push({ type, listener, options }) };
const { VIEWS_HOME, homeLayoutProfileSwitcher, persistHomeWidgetLayouts } = await import('../js/views/home.js');
const homeViewSource = await readFile(new URL('../js/views/home.js', import.meta.url), 'utf8');
const { GUIDE_SNAP_DISTANCE, snapVisionBoardRect } = await import('../js/views/home-vision-board.js');
const { viewSettings } = await import('../js/views/settings.js');
const { VIEWS_VISION } = await import('../js/views/vision.js');
const { VIEWS_WORK } = await import('../js/views/work.js');
const { projectTasksView } = await import('../js/views/project-records.js');
const { VIEWS_LIFE } = await import('../js/views/life.js');
const { VIEWS_VAULT } = await import('../js/views/mindvault.js');
const { tabDay } = await import('../js/views/planners.js?v=plan-quarter-tab-removed-v1');
const { HUBS } = await import('../js/hubs.js');
if (importDocument === undefined) delete globalThis.document;
else globalThis.document = importDocument;

test('career page lede uses Inter Tight', () => {
  assert.match(appCss, /\.hh-lede \{[^}]*font: 400 1\.02rem\/1\.55 "Inter Tight"/);
});

test('project task page omits the pastel heading', () => {
  const page = projectTasksView({ id: 'empty-project', title: 'Empty project' });
  assert.doesNotMatch(page, /<header class="pj-pastel-heading"/);
  assert.match(page, /class="pj-task-project-card"/);
  assert.match(page, /class="pj-task-project-progress"/);
});

test('home widget layout save persists edited positions and sizes', async () => {
  let saved;
  const storage = { setItem: (key, value) => { saved = { key, value }; } };
  const layouts = { greeting: { x: 24, y: -12, width: 420, height: 180 } };

  await persistHomeWidgetLayouts(layouts, storage);

  assert.equal(saved.key, 'hub-home-widget-layouts');
  assert.deepEqual(JSON.parse(saved.value), layouts);
});

test('home layout drag click guard ignores clicks outside widgets', () => {
  const listener = moduleDocumentListeners
    .filter(entry => entry.type === 'click')
    .at(-1)?.listener;
  assert.ok(listener);
  let prevented = false;
  let stopped = false;
  listener({
    target: { closest: () => null },
    preventDefault: () => { prevented = true; },
    stopImmediatePropagation: () => { stopped = true; },
  });
  assert.equal(prevented, false);
  assert.equal(stopped, false);
});

test('home layout editor prevents native dragging of linked widgets', () => {
  const listener = moduleDocumentListeners
    .find(entry => entry.type === 'dragstart')
    ?.listener;
  assert.ok(listener);
  const wasEditing = S.ui.editHomeLayout;
  const event = () => {
    let prevented = false;
    listener({
      target: { closest: selector => selector === '.home-layout-widget a' ? {} : null },
      preventDefault: () => { prevented = true; },
      stopPropagation: () => {},
    });
    return prevented;
  };
  try {
    S.ui.editHomeLayout = false;
    assert.equal(event(), false);
    S.ui.editHomeLayout = true;
    assert.equal(event(), true);
  } finally {
    S.ui.editHomeLayout = wasEditing;
  }
});

test('home view consumers share one cache-busted module URL', async () => {
  const files = ['app', 'views/work', 'views/vision', 'views/project-bento', 'views/project-records'];
  const versions = await Promise.all(files.map(async file => {
    const source = await readFile(new URL(`../js/${file}.js`, import.meta.url), 'utf8');
    return source.match(/from ['"]\.\/(?:views\/)?home\.js(\?v=[^'"]+)['"]/)?.[1];
  }));
  assert.ok(versions[0]);
  assert.deepEqual(versions, files.map(() => versions[0]));
});

test('home controls use the requested colors and shadows', () => {
  assert.match(appCss, /\.home-vb-todo-add button \{[^}]*box-shadow: 2px 2px 0 #1C1A1F;/);
  assert.match(appCss, /\.with-side \.inbox-card \.cap-form \.btn\.solid,[\s\S]*?\{\s*background: #C9E9D7;/);
  assert.match(appCss, /\.with-side \.money-card \.mm-actions > button\.btn\.sm\[data-v="txn"\],[\s\S]*?\{\s*background: #C7CBFF;/);
  assert.match(appCss, /\.with-side \.money-card \.meter\.t-c1 \{\s*background: color-mix\(in srgb, #BCC2F4 35%, var\(--surface\)\);\s*\}/);
  assert.match(appCss, /\.with-side \.money-card \.meter\.t-c1 > i \{ background: #BCC2F4; \}/);
  assert.match(appCss, /\.focus-card \.fc \{[^}]*border-radius: 0;/);
  assert.match(appCss, /\.hub\.is-editing-home-layout :is\(\.home-layout-widget, \.home-vb-widget, \.day-clock\)\.is-selected \{\s*z-index: 4; overflow: visible;/);
  assert.match(appCss, /\.hub\.is-editing-home-layout :is\(\.home-layout-widget, \.home-vb-widget, \.day-clock\)\.is-selected \{\s*z-index: 4; overflow: visible; outline: 2px solid #B58BD8;/);
  assert.match(appCss, /\.hub\.is-editing-home-layout \.home-layout-widget\.is-selected > \.home-widget-resize \{\s*inset: auto -9px -9px auto;/);
  assert.match(appCss, /\.hub\.is-editing-home-layout :is\(\.home-layout-widget\.is-selected\.card, \.day-clock\.is-selected\) \{ overflow: visible !important; \}/);
  assert.match(appCss, /\.home-widget-rotate \{[\s\S]*top: -34px;[\s\S]*border-radius: 50%;/);
  assert.match(appCss, /\.planners-blk \.sec-head \{ margin-top: 0; \}/);
  assert.match(appCss, /\.page-learn \.deck-face \.inline > button\.btn:hover \{ background: color-mix\(in srgb, var\(--deck-color, #FF8FC6\) 40%, var\(--surface\)\); color: var\(--ink\); \}/);
  assert.match(appCss, /\.home-vb-toolbar \.home-vb-tool \{ height: 30px; min-height: 30px; padding: 0 10px; border-radius: 0; \}/);
  assert.match(appCss, /\.home-vb-board-select \{ width: 170px; min-width: 170px; height: 30px; padding-block: 0;/);
  assert.match(appCss, /\.home-vb-widget \.vb-head \.vb-right > button\.btn\.sm \{ border-radius: 0; \}/);
  assert.match(appCss, /\.home-vb-widget \.vb-head button\.btn\.sm \{ height: 30px; \}/);
  assert.match(appCss, /\.is-editing-home-layout :is\(\.home-layout-widget, \.home-vb-canvas-wrap, \.home-vb-canvas, \.day-clock\) > \.home-widget-resize,[\s\S]*?border-radius: 50%;/);
  assert.match(appCss, /\.hub\.is-editing-home-layout :is\(\.home-layout-widget, \.home-vb-canvas-wrap, \.day-clock\) > \.home-widget-resize,[\s\S]*?inset: auto -9px -9px auto;/);
  assert.match(appCss, /\.hub\.is-editing-home-layout :is\(\.home-layout-widget, \.home-vb-canvas-wrap, \.day-clock\):is\(:hover, :focus-within\) > \.home-widget-resize:hover/);
  assert.match(appCss, /\.hub\.is-editing-home-layout \.home-vb-preview \{ overflow: visible; \}/);
  assert.match(appCss, /\.home-vb-canvas\.home-vb-layout-scattered \{ background-color: #FFFFFF !important; \}/);
  assert.match(appCss, /\.home-vb-todo-card::before \{[^}]*background: color-mix\(in srgb, #D8D4CD 76%, transparent\)/);
  assert.match(appCss, /\.caps \.icon-btn\.sm \{ border: 1px solid #000; color: #000; \}/);
  assert.match(appCss, /\.caps \.icon-btn\.sm:hover \{ background: #C9E9D7; \}/);
  assert.match(appCss, /\.caps \.icon-btn\.sm \.ic \{ color: #000; fill: #000; \}/);
  assert.match(appCss, /\.caps li \{[^}]*border: var\(--bw\) solid #000;[^}]*background: #FFF;/);
});

test('all site buttons use square corners', () => {
  assert.match(appCss, /:where\(button, input\[type="button"\], input\[type="submit"\], input\[type="reset"\], \.btn, \[role="button"\]\)\s*\{\s*border-radius: 0 !important;\s*\}/);
});

test('chip links have black borders', () => {
  assert.match(appCss, /\.chip\s*\{[^}]*border: 1px solid #000;/);
  assert.match(appCss, /\.chips button\.chip,\s*\.chips a\.chip\s*\{\s*border-color: #000;\s*\}/);
});

test('resume experience button has a black shadow', () => {
  assert.match(appCss, /\.folio-top \.resume \.inline\.no-print > button\.btn\.sm\s*\{\s*box-shadow: 2px 2px 0 #000;\s*\}/);
});

test('all small buttons have a black shadow', () => {
  assert.match(appCss, /button\.btn\.sm,\s*button\.btn\.sm:hover\s*\{\s*box-shadow: 2px 2px 0 #000;\s*\}/);
});

test('Bento task priority tags have priority-coded backgrounds', () => {
  assert.match(appCss, /\.pj-task-priority\.is-high,.pj-task-priority\.is-med,.pj-task-priority\.is-low \{ display:inline-flex; align-items:center; height:31px; font-weight:700; \}/);
  assert.match(appCss, /\.pj-task-priority\.is-high \{ background:#f6c8dc; \}/);
  assert.match(appCss, /\.pj-task-priority\.is-med \{ background:#FFC39E; \}/);
  assert.match(appCss, /\.pj-task-priority\.is-low \{ background:#c9eedb; \}/);
  assert.match(appCss, /\.pj-task-status\.is-pending \{ background:#ffeba3; font-weight:700; \}/);
  assert.match(appCss, /\.pj-task-status\.is-done \{ background:#c9eedb; font-weight:700; \}/);
  assert.match(appCss, /\.pj-workspace-content > button\.btn\.sm \{ margin-top:1rem; \}/);
  assert.match(appCss, /\.pj-gantt-subtask-check \{[^}]*width:20px; height:20px;[^}]*font-size:18px; line-height:1;/);
});

test('project task view uses compact cards and stacks status on narrow screens', () => {
  assert.match(appCss, /\.pj-dashboard \.pj-workspace-content \.pj-task-detail:not\(\.pj-bento-task-detail\) \{[^}]*border:1px solid #000; background:#fffdfa; \}/);
  assert.match(appCss, /\.pj-dashboard \.pj-workspace-content \.pj-task-detail:not\(\.pj-bento-task-detail\) > \.tasks > \.task \{ display:grid; grid-template-columns:24px minmax\(0,1fr\) auto auto;/);
  assert.match(appCss, /\.pj-dashboard \.pj-workspace-content \.pj-task-detail:not\(\.pj-bento-task-detail\) \.pj-task-steps \{ width:min\(100%,26rem\); list-style:none; padding:0; \}/);
  assert.match(appCss, /\.pj-dashboard \.pj-workspace-content \.pj-task-detail:not\(\.pj-bento-task-detail\) \.pj-task-steps \.btn\.sm \{ display:grid; grid-template-columns:20px minmax\(0,1fr\); gap:\.65rem; width:100%; min-height:42px;/);
  assert.match(appCss, /\.pj-task-step-check \{ display:grid; place-items:center; width:20px; height:20px; border:1px solid #000;/);
  assert.match(appCss, /\.pj-dashboard \.pj-workspace-content \.pj-task-detail:not\(\.pj-bento-task-detail\) \.pj-task-status,.pj-dashboard \.pj-workspace-content \.pj-task-detail:not\(\.pj-bento-task-detail\) \.pj-task-priority,.pj-dashboard \.pj-workspace-content \.pj-task-detail:not\(\.pj-bento-task-detail\) \.pj-task-blocked-tag \{ grid-column:2; justify-self:start; \}/);
});

test('projects include indicators, filters, and archive actions', async () => {
  const originalDocument = globalThis.document;
  globalThis.document = {
    addEventListener() {},
    elementFromPoint: () => null
  };
  try {
    const html = VIEWS_WORK.career({ tab: 'projects', params: new URLSearchParams('tab=projects&view=board') });
    assert.match(html, /<h2 class="pj-heading">Projetos<\/h2>/);
    assert.ok(html.indexOf('class="pj-heading"') < html.indexOf('class="pj-toolbar-actions"'));
    assert.ok(html.indexOf('class="pj-toolbar-actions"') < html.indexOf('class="pj-metrics"'));
    assert.match(appCss, /\.pj-heading \{ margin: 0 0 \.75rem; \}/);
    assert.match(appCss, /\.tab-body > h2\.tab-page-title, \.nb-heading h2 \{\s*font: 400 46px\/1\.15 "Gloock", Georgia, serif;/);
    assert.match(html, /class="pj-metrics"/);
    assert.doesNotMatch(html, /class="pj-tools"|project-search|project-portfolio/);
    assert.match(html, /data-action="proj-add"/);
    assert.match(html, /data-action="project-filter"/);
    assert.doesNotMatch(html, /<nav class="chips" aria-label="Visualização de projetos">/);
    assert.match(appCss, /\.pj-metrics \{ display: grid; grid-template-columns: repeat\(5, minmax\(0, 1fr\)\); gap: 16\.5px; width: 100%; \}/);
    assert.match(appCss, /\.pj-metric \{[^}]*width: 100%; min-width: 0; min-height: 110px;[^}]*border-radius: 6px !important;[^}]*box-shadow: 4px 4px 0 #000;/);
    assert.doesNotMatch(appCss, /\.pj-metric\[data-v="(?:active|done|paused|overdue)"\] \{ box-shadow:/);
    assert.match(appCss, /\.pj-metric span \{ font-size: var\(--text-small\); font-weight: 700; \}/);
    assert.match(appCss, /\.doc-grid \{[^}]*gap: 1\.6rem;/);
    assert.match(appCss, /\.pj-gallery-card \.pj-progress > \.meter\.t-c1 \{ height: 11px; border-color: #000; \}/);
    assert.match(appCss, /\.pj-project-folder \.pj-progress \{\s*display: flex;[\s\S]*?border-radius: 999px;/);
    assert.match(appCss, /\.pj-dashboard \.pj-stage-step-progress > span\.meter\.t-c1 \{ border-color:#000; \}/);
    assert.match(appCss, /\.bento-cell \{[^}]*display:flex; flex-direction:column;/);
    assert.match(appCss, /\.bento-cell input\[data-bind="bento-select"\] \{ position:absolute; top:8px; right:8px; z-index:6; margin:0; \}/);
    assert.match(appCss, /\.bento-cell > \.pj-bento-task-card \{ height:100%; \}/);
    assert.doesNotMatch(appCss, /\.pj-bento-task-heading > small/);
    assert.match(appCss, /\.bento-cell \.pj-bento-task-heading h3 \{ margin:0; font:400 var\(--bento-title-size,27px\)\/1\.14 "Gloock",serif; \}/);
    assert.match(appCss, /\.pj-bento-task-heading > div > span \{ flex:none; color:#000; font-size:var\(--text-small\); \}/);
    assert.match(appCss, /\.pj-bento-task-list \.task-t \{ display:block; width:300px; max-width:100%; height:47px; font-size:var\(--text-body\); \}/);
    assert.match(appCss, /\.pj-bento-task-list \.task-t > \.link-plain \{ font:inherit; font-size:var\(--text-body\); color:#000; text-align:left; \}/);
    assert.match(appCss, /\.pj-bento-task-list \.task-t > small \{ display:block; margin-top:\.15rem; color:#000; font-size:var\(--text-small\); \}/);
    assert.match(appCss, /\.pj-bento-task-list \.task\.done \.task-t > \.link-plain \{ color:#000; text-decoration:line-through; \}/);
    assert.match(appCss, /\.pj-bento-task-list \.tick \{ box-sizing:border-box; width:25px; height:25px;/);
    assert.match(appCss, /\.pj-bento-task-list \.pj-task-status \{[^}]*border-radius:0; color:#000; font-size:var\(--text-small\); white-space:nowrap; \}/);
    assert.match(appCss, /\.pj-task-status \{[^}]*border:1px solid #000; border-radius:0; color:#000; font-size:var\(--text-small\); white-space:nowrap; \}/);
    assert.match(appCss, /\.pj-task-priority \{[^}]*border:1px solid #000; border-radius:0; background:#ffeba3;/);
    assert.match(appCss, /\.pj-bento-task-list > \.pj-bento-task-row \{[^}]*border-radius:0; \}/);
    assert.doesNotMatch(appCss, /\.pj-bento-task-list > \.pj-bento-task-row \{[^}]*border-top:/);
    assert.match(appCss, /\.pj-task-detail \{ border-bottom-color:#000; \}/);
    assert.match(appCss, /\.pj-task-detail\.pj-bento-task-detail \{ border-bottom:0; \}/);
    assert.match(appCss, /\.pj-bento-task-list \.task\.done \.tick \{ border-color:#538169; background:#c9eedb; color:#000; \}/);
    assert.doesNotMatch(appCss.slice(appCss.indexOf('.bento-cell {'), appCss.indexOf('.bento-cell input,')), /\bcqi\b/);
    assert.match(appCss, /\.bento-photo \{position:absolute; inset:0; width:100%;height:100%;object-fit:cover;/);
    assert.match(appCss, /\.pj-bento-task-list \.pj-task-status\.is-done \{ background:#c9eedb; \}/);
    assert.match(appCss, /\.pj-bento-task-list \.pj-task-status\.is-active \{ background:#c8d9ff; \}/);
    assert.match(appCss, /\.pj-bento-task-list \.pj-task-status\.is-pending \{ background:#ffeba3; \}/);
    assert.match(appCss, /\.pj-task-status\.is-pending \{ background:#ffeba3; \}/);
    assert.match(appCss, /\.bento-cell:has\(\.pj-task-detail\),\.bento-cell:has\(\.pj-bento-task-card\),\.bento-cell:has\(\.pj-gantt\)\{grid-column:1\/-1;\}/);
    assert.match(appCss, /\.bento-cell \.pj-phase-card > button\[data-action="pj-stage"\]/);
    assert.match(appCss, /\.bento-tools select \{ height:31px; box-shadow:2px 2px 0 #000; \}/);
    assert.match(appCss, /\.bento-tools \.layout-tool-row > a\.btn\.sm \{ box-shadow:2px 2px 0 #000; \}/);
    assert.match(appCss, /\.bento-tools form\[data-form="bento-save-template"\] \{ display:grid; gap:6px; \}/);
    assert.match(appCss, /\.with-side \.bento-tools input\.input \{ height:31px; border-radius:0; \}/);
    assert.match(appCss, /\.bento-cell \.pj-roadmap-bento > button\[data-action="pj-stage"\] \{ position:static;/);
    assert.match(appCss, /\.bento-cell \.pj-bento-task-card > button\[data-action="pj-record"\]\[data-kind="task"\] \{ margin-top:\.4rem; \}/);
    assert.match(appCss, /\.pj-metric \{[^}]*border-radius: 6px !important;/);
    assert.match(appCss, /\.meet-list \.meet\.card \{[^}]*border-radius: 6px;/);
    assert.match(appCss, /\.pj-workspace-card \{ box-shadow: 8px 8px 0 var\(--t2\); \}/);
    assert.match(appCss, /\.meeting-note-reader \.nb-body,\s*\.pj-note-editor \.nb-body \{ font-size: var\(--text-body\); font-weight: 400; text-align: left; line-height: 1\.55; \}/);
    assert.match(appCss, /\.meeting-note-reader \.nb-body :is\(\.nb-link, \.meet-note-tag\),\s*\.pj-note-editor \.nb-body :is\(\.nb-link, \.meet-note-tag\) \{ display: inline-flex; padding: \.04em \.35em; border: 0 !important; border-radius: 6px !important; background-color: rgb\(220, 207, 250\); color: #4E3596; font-weight: 700; text-decoration: none; vertical-align: baseline; \}/);
    assert.match(appCss, /\.pj-task-layout\.grid-2 \{ display:grid; grid-template-columns:minmax\(0,3fr\) minmax\(0,4fr\); gap:1rem;/);
    assert.match(appCss, /\.pj-task-layout\.grid-2 > \.pj-workspace-card\.pj-task-page,[\s\S]*?\.pj-task-layout\.grid-2 > \.pj-workspace-card\.pj-task-notes,[\s\S]*?\{ padding:1\.15rem 1\.2rem; border:1\.25px solid[^;]*; border-radius:14px !important; background:var\(--surface\); box-shadow:/);
    assert.match(appCss, /\.pj-task-layout\.grid-2 > \.pj-workspace-card\.pj-task-page \{ width:100%; min-height:448px; \}/);
    assert.match(appCss, /@media \(max-width:600px\) \{\s*\.pj-task-layout\.grid-2 > \.pj-workspace-card\.pj-task-page \{ width:100%; height:auto; \}/);
    assert.match(appCss, /@media \(max-width:900px\) \{\s*\.pj-task-layout\.grid-2 \{ grid-template-columns:minmax\(0,1fr\); \}/);
    assert.match(appCss, /\.pj-metric b \{ font-family: "Fraunces", var\(--serif\); font-size: 38px; \}/);
    assert.match(appCss, /\.pj-metric\.sel \{ height: 110px; background: #fff; \}/);
    assert.equal((html.match(/class="pj-metric /g) || []).length, 5);
    assert.match(html, /data-v="overdue"[^>]*><b>\d+<\/b><span>Atrasados<\/span>/);
    for (const removedFilter of ['upcoming', 'pending', 'favorites', 'archived', 'planned']) {
      assert.doesNotMatch(html, new RegExp(`data-v="${removedFilter}"`));
    }
    const workJs = await readFile(new URL('../js/views/work.js', import.meta.url), 'utf8');
    assert.match(workJs, /ACTIONS\['project-duplicate'\]/);
    assert.match(workJs, /ACTIONS\['project-archive'\]/);
  } finally {
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
  }
});

test('project editor includes portfolio and planning fields', async () => {
  const workJs = await readFile(new URL('../js/views/work.js', import.meta.url), 'utf8');
  const kindsJs = await readFile(new URL('../js/kinds.js', import.meta.url), 'utf8');
  assert.match(kindsJs, /Data de início/);
  assert.match(kindsJs, /Previsão de conclusão/);
  assert.match(kindsJs, /Cálculo do progresso/);
  assert.match(workJs, /ACTIONS\['project-duplicate'\]/);
  assert.match(workJs, /ACTIONS\['project-restore'\]/);
});

test('project views render the gallery, templates, and an individual project workspace', () => {
  const originalItems = S.items;
  const originalProjectMonth = S.ui.projectMonth;
  const originalDocument = globalThis.document;
  const project = {
    id: 'project-workspace-test',
    kind: 'project',
    title: 'Plano do site',
    body: 'Atualizar as páginas principais.',
    status: 'doing',
    day: '2026-07-12',
    data: {
      gradientStart: '#FF9E62',
      progressMethod: 'manual',
      manualProgress: 40,
      phases: ['Planejamento', 'Implementação'],
      milestones: ['Publicação'],
      start: '2026-06-01',
      quickLinks: ['javascript:alert(1)', 'https://example.test/plan'],
    },
  };
  const task = {
    id: 'project-workspace-task',
    kind: 'task',
    title: 'Revisar página inicial',
    parent_id: project.id,
    status: 'todo',
    day: '2026-07-01',
    data: {},
  };
  S.items = [project, task];
  S.ui.projectMonth = '2026-07-01';
  globalThis.document = { addEventListener() {} };
  try {
    const gallery = VIEWS_WORK.career({ tab: 'projects', params: new URLSearchParams('tab=projects&view=gallery') });
    assert.match(gallery, /class="pj-gallery doc-grid"/);
    assert.match(gallery, /class="doc-folder pj-gallery-card pj-project-folder/);
    assert.match(gallery, /class="doc-tab">[^<]+<\/span>/);
    assert.match(gallery, /class="doc-cover" data-action="proj-open"/);
    assert.match(gallery, /class="doc-date"/);
    assert.match(gallery, /Plano do site/);
    assert.match(gallery, /data-action="proj-open" data-id="project-workspace-test"/);
    assert.match(gallery, /class="pj-progress"><span class="pj-progress-label">Progresso<\/span><span class="meter t-c1"[^>]*aria-valuenow="40"[^>]*aria-label="Progresso do projeto: 0 de 1 tarefas concluídas"/);
    assert.match(gallery, /class="pj-progress-value">40%<\/b>/);

    const templates = VIEWS_WORK.career({ tab: 'projects', params: new URLSearchParams('tab=projects&view=templates') });
    assert.match(templates, /class="pj-templates"/);
    assert.match(templates, /data-action="project-template" data-template="launch"/);

    const workspace = VIEWS_WORK.career({
      tab: 'projects',
      params: new URLSearchParams('tab=projects&project=project-workspace-test&projectTab=overview'),
    });
    assert.doesNotMatch(workspace, /pj-workspace-toolbar|pj-workspace-tabs|bento-grid/);
    assert.doesNotMatch(workspace, /pj-dash-header|pj-project-heading/);
    assert.match(workspace, /class="pj-heading pj-workspace-title tab-page-title"/);
    assert.match(workspace, /<span class="nb-stamp">Construa Algo<\/span><\/span>\s*<h1 class="hh-title">Carreira e <em>Negócios<\/em><\/h1><p class="hh-lede">Projetos que acompanham o próprio progresso, pessoas importantes, reuniões que se transformam em ações e trabalhos dos quais você se orgulha\.<\/p>/);
    assert.match(workspace, /<nav class="ftabs tabs" aria-label="Seções">[\s\S]*href="#\/career\?tab=projects" class="ftab" aria-current="page"/);
    assert.match(workspace, /<div class="tab-body"><div class="tab-page-stamp"><svg class="spk tab-spark"[\s\S]*?<span class="nb-stamp">Gestão<\/span><\/div><div class="sec-head"><h2 class="pj-heading pj-workspace-title tab-page-title" style="margin-top: 1rem;">Projetos<\/h2><\/div>/);
    assert.match(workspace, /class="pj-dashboard" style="--identity:#FF9E62"/);
    assert.match(workspace, /<a href="#\/career\?tab=projects&project=project-workspace-test&projectTab=tasks" class="ftab" aria-current="page"><span>Tarefas<\/span><\/a>/);
    assert.doesNotMatch(workspace, /<span>Visão geral<\/span>/);
    assert.match(workspace, /pj-task-page/);
    assert.match(appCss, /\.pj-dashboard > \.hub-head\.page-head \{ width:100%; height:195px; margin:0; \}/);
    assert.match(appCss, /\.pj-dashboard > \.ftabs\.tabs \{ width:100%; height:36px; margin:0; \}/);
    assert.match(appCss, /\.pj-dashboard > \.tab-body \{ width:min\(100%,1360px\); min-width:0; margin-inline:auto; \}/);
    assert.match(appCss, /\.page-career > \.tab-body \{ width:min\(100%,1360px\); min-width:0; margin-inline:auto; \}/);
    assert.match(appCss, /@media\(max-width:760px\) \{ \.pj-dashboard > \.hub-head\.page-head \{ height:auto; min-height:195px; \} \}/);
    assert.match(appCss, /\.pj-notes-grid \{ display: grid; grid-template-columns: repeat\(2, minmax\(0, 1fr\)\); gap: 1rem; margin-top: 1rem; \}/);
    assert.doesNotMatch(workspace, /pj-emblem/);
    assert.doesNotMatch(appCss, /\.pj-emblem\s*\{/);
    const calendar = VIEWS_WORK.career({
      tab: 'projects',
      params: new URLSearchParams('tab=projects&project=project-workspace-test&projectTab=calendar'),
    });
    assert.match(calendar, /class="pj-month-scroll" role="region" aria-label="Grade mensal"/);
    assert.match(calendar, /class="pj-month-grid"><b>Dom<\/b><b>Seg<\/b>/);
    assert.match(calendar, /class="pj-month-outside" aria-hidden="true"/);
    assert.match(calendar, /class="pj-month-event" style="--mc-color:var\(--t5\)" data-action="edit" data-id="project-workspace-task">Revisar página inicial<\/button>/);
    assert.doesNotMatch(appCss, /pj-dash-header|pj-project-heading/);
    assert.match(appCss, /\.pj-heading\.pj-workspace-title \{ font-family:/);
    assert.doesNotMatch(appCss, /\.bento-cell\[data-type="timeline"\] \.pj-workspace-card > h3/);
    assert.match(appCss, /\.bento-cell\[data-type="timeline"\] \{ padding-top:12px; \}/);
    assert.match(appCss, /\.pj-gantt \{ background:#FFFDF9; \}/);
    assert.match(appCss, /\.pj-gantt-progress-fill \{ display:block; height:100%; border-radius:inherit; background:#8FD4A4;/);
    assert.match(appCss, /\.pj-gantt-sheet \{ overflow:auto; border:1px solid #000; border-radius:0; background:#fff; box-shadow:none; \}/);
    assert.match(appCss, /\.pj-gantt-row \{ display:grid; grid-template-columns:minmax\(8rem,38%\) minmax\(0,1fr\); min-height:48px; margin:0; border-bottom:1px solid #000; \}/);
    assert.match(appCss, /\.pj-gantt-head \{ height:45px; min-height:45px; background:#e9dff1; font-size:var\(--text-small\); \}/);
    assert.match(appCss, /\.pj-gantt-row\.pj-gantt-head \{ border-bottom:2px solid #000; \}/);
    assert.match(appCss, /\.pj-gantt-label \{[^}]*border-bottom:1px solid #000 !important;/);
    assert.match(appCss, /\.pj-gantt-head \.pj-gantt-track \{ height:100%; min-height:0; \}/);
    assert.match(appCss, /\.pj-gantt-head \.pj-gantt-ticks \{ border-bottom:1px solid #000 !important; \}/);
    assert.match(appCss, /\.pj-gantt-row\.is-task \{ height:41px; min-height:41px; background:#fff; \}/);
    assert.match(appCss, /\.pj-gantt-row\.is-task \.pj-gantt-label \{ min-height:40px; height:40px; background:#fff; \}/);
    assert.match(appCss, /\.pj-gantt-row\.pj-gantt-subtask-row \.pj-gantt-label \{ min-height:40px; height:40px; background:#fff; \}/);
    assert.doesNotMatch(appCss, /\.pj-gantt-label \{[^}]*border-right:/);
    assert.match(appCss, /\.pj-gantt-row \.pj-gantt-track \{[^}]*background-image:linear-gradient\(90deg,#000 1px,transparent 1px\);/);
    assert.match(appCss, /\.pj-gantt-today \{ position:absolute; z-index:2; top:0; bottom:0; border-left:2px dashed #e77ba5; pointer-events:none; \}/);
    assert.match(appCss, /\.pj-gantt-track \{ position:relative; height:22px; background:#fff; \}/);
    assert.match(appCss, /\.pj-gantt-row \.pj-gantt-track \{[^}]*background-color:#fff; background-image:linear-gradient\(90deg,#000 1px,transparent 1px\);/);
    assert.doesNotMatch(appCss, /\.pj-gantt-subtask-color-source/);
    assert.match(appCss, /\.pj-gantt-tick \{[^}]*color:#000;/);
    assert.match(appCss, /\.pj-gantt-bar \{[^}]*top:calc\(50% - 15px\);[^}]*border:1px solid #000; border-radius:0;/);
    assert.match(appCss, /\.pj-gantt-bar-percent \{[^}]*font-weight:700;/);
    assert.match(appCss, /\.pj-gantt-edit \{[^}]*box-shadow:none !important;[^}]*opacity:\.55; cursor:pointer;/);
    assert.match(appCss, /\.pj-gantt-bar::before,\.pj-gantt-bar::after \{[^}]*cursor:ew-resize;/);
    assert.match(appCss, /\.pj-roadmap-bento-track::before \{[^}]*background:#000;/);
    assert.match(appCss, /\.pj-roadmap-bento-card \{[^}]*border:1px solid #000; background:#fff; box-shadow:none;/);
    assert.match(appCss, /\.pj-roadmap-bento-phase\.is-done \.pj-roadmap-bento-card \{ border-color:#000; background:#fff; \}/);
    assert.match(appCss, /\.pj-roadmap-bento-phase\.is-current \.pj-roadmap-bento-card \{[^}]*background:#fff;/);
    assert.match(appCss, /\.pj-roadmap-bento-phase\.is-current \.pj-roadmap-bento-card \{[^}]*border-color:#000;/);
    assert.doesNotMatch(appCss, /\.pj-roadmap-bento-phase\.is-current \.pj-roadmap-bento-card \{[^}]*box-shadow:4px 4px 0 #ffd7f7;/);
    assert.match(appCss, /\.pj-roadmap-bento-card > header > small \{ color:#000;/);
    assert.doesNotMatch(appCss, /\.pj-roadmap-empty-tasks|\.pj-roadmap-progress-copy/);
    assert.match(appCss, /\.pj-roadmap-progress \{ height:9px; overflow:hidden; border:1px solid #000;/);
    assert.match(appCss, /\.pj-roadmap-bento-node \{[^}]*border:1px solid #000;[^}]*background:#fff;/);
    assert.match(appCss, /\.pj-roadmap-bento-phase\.is-current \.pj-roadmap-bento-node \{ border:2px solid #000; background:#fff;/);
    assert.match(appCss, /\.pj-stage-step \{ display:grid; flex:1;[^}]*align-content:space-between;/);
    assert.match(appCss, /\.pj-month-scroll \{ width:100%; min-width:0; padding:\.45rem; border:1px solid #000; background:#FFFDF9; box-shadow:8px 8px 0 #FFBDE8; \}/);
    assert.match(appCss, /\.pj-month-grid \{ display:grid; grid-template-columns:repeat\(7,minmax\(0,1fr\)\); min-width:0; gap:4px; \}/);
    assert.match(appCss, /\.pj-month-grid \.pj-month-event \{[^}]*text-overflow:ellipsis; white-space:nowrap; cursor:pointer; \}/);
    assert.match(appCss, /\.bento-cell\[data-type="calendar"\] \.pj-month-grid > div \{ min-height:clamp\(64px,13\.7cqi,99px\); padding:clamp\(\.3rem,1cqi,\.45rem\); \}/);
    assert.match(appCss, /dialog#modal:has\(\.pj-block-sample-calendar\) \{ width:min\(1080px,96vw\); \}/);
    assert.doesNotMatch(appCss, /pj-roadmap-bento-milestone|pj-roadmap-milestone-toggle|pj-milestones/);
    assert.equal(DEFS.project.fields.some(field => /milestone/i.test(field.k)), false);
    assert.equal(DEFS.project.fields.find(field => field.k === 'd.progressMethod').options.some(([, label]) => label === 'Por marcos'), false);
    assert.match(appCss, /\.bento-cell h3 \{ font:400 var\(--bento-title-size,23px\)\/1\.14 "Gloock",serif; margin:0 0 \.65rem; \}/);
    assert.match(appCss, /\.bento-cell \.pj-workspace-card > h3 \{ font-size:27px; \}/);
    assert.match(appCss, /\.pj-ideas-card \{[^}]*container:ideas \/ inline-size;/);
    assert.match(appCss, /\.pj-ideas-card\.is-grid-view \.pj-ideas-main \.pj-stream \{[^}]*grid-template-columns:repeat\(auto-fill,/);
    assert.match(appCss, /@container ideas \(max-width:510px\) \{\s*\.pj-ideas-layout \{ grid-template-columns:minmax\(0,1fr\);/);
    assert.match(appCss, /\.pj-ideas-main \[hidden\][^}]*display:none;/);
    assert.match(appCss, /article\.bento-cell\.is-movable \{ color:#000; \}/);
    assert.match(appCss, /\.bento-cell \.pj-phase-card > \.pj-phase-empty/);
    assert.match(appCss, /\.bento-cell \.pj-phase-card h3 \{ margin:0 0 \.6rem; \}/);
    assert.match(appCss, /\.pj-task-priority\.is-med \{ background:#FFC39E; \}/);
    assert.match(appCss, /\.pj-stage-step-title \{ margin:0 !important; font:400 20px\/1\.2 "Fraunces",var\(--serif\); overflow-wrap:anywhere; \}/);
    assert.match(appCss, /\.pj-stage-step-featured \.pj-stage-step-title \{ font:400 27px\/1\.14 "Gloock",serif; \}/);
    assert.match(appCss, /\.pj-stage-step-count \{ font:400 var\(--text-small\)\/1\.2 "Fraunces",var\(--serif\); \}/);
    assert.match(appCss, /\.pj-stage-step-featured \.pj-stage-step-progress \.meter \{ width:100%; height:18px; min-width:0; border:1px solid #000; border-radius:0; background:#fff; \}/);
    assert.match(appCss, /\.pj-stage-step-featured \.pj-stage-step-progress \.meter > i \{ border-radius:0; background:#FF88E8; \}/);
    assert.match(appCss, /\.bento-cell \.pj-stream a \{ display:inline-block; padding:4px 8px; border:1px solid #000; border-radius:0; background:#EDF3AE; \}/);
    assert.match(appCss, /\.pj-stream\[data-view="Lista"\] \{ display:grid; gap:\.5rem; \}/);
    assert.match(appCss, /\.pj-stream\[data-view="Lista"\] > br \{ display:none; \}/);
    assert.match(appCss, /\.pj-stage-step-featured \.pj-stage-step-next \{ display:flex; align-items:center; gap:12px; color:#171522; font-size:var\(--text-body\); \}/);
    assert.match(appCss, /\.pj-stage-step-heading > small,.pj-stage-step-progress > small,.pj-stage-step-next \{ font-size:var\(--text-small\); \}/);
    assert.match(appCss, /\.bento-cell \.pj-progress-ring \{ flex:0 0 112px; width:112px; margin:8px auto; border:1px solid #000; background:conic-gradient\(var\(--identity,#785693\) var\(--progress\),#ffffff90 0\); \}/);
    assert.match(appCss, /\.bento-cell \.pj-progress-ring::before \{ width:65%; border:1px solid #000; background:#fff; \}/);
    assert.match(appCss, /\.bento-cell \.pj-progress-ring span \{ font-family:"Fraunces",var\(--serif\); font-size:20px; \}/);
    assert.match(appCss, /\.bento-cell \.pj-project-progress-content \{ display:grid; grid-template-columns:minmax\(150px,\.9fr\) 2px minmax\(0,1\.1fr\);/);
    assert.match(appCss, /\.bento-cell \.pj-project-progress-content \{[^}]*width:100%; height:100%; min-width:0; min-height:0;/);
    assert.match(appCss, /\.bento-cell \.pj-project-progress-content \{ display:grid; grid-template-columns:minmax\(150px,\.9fr\) 2px minmax\(0,1\.1fr\); align-items:center; gap:\.5rem;/);
    assert.match(appCss, /\.bento-cell \.pj-project-progress-caption span \{ flex:0 1 auto; min-width:0; font-size:var\(--text-small\); font-weight:700; \}/);
    assert.match(appCss, /\.bento-cell \.pj-project-progress-caption i \{ flex:1; min-width:0; height:2px; background:#000; \}/);
    assert.match(appCss, /\.bento-cell \.pj-project-progress-ring \{ flex:0 0 150px; width:150px; min-width:150px; height:150px; aspect-ratio:1;/);
    assert.match(appCss, /\.bento-cell \.pj-project-progress-ring \{[^}]*border:1px solid #000;/);
    assert.match(appCss, /\.bento-cell \.pj-project-progress-ring \{[^}]*background:conic-gradient\(#FF7DD2 var\(--progress\),#FFDEF3 0\);/);
    assert.match(appCss, /\.bento-cell \.pj-project-progress-ring::before \{ width:70%; border:1px solid #000; background:#fffcf7; \}/);
    assert.match(appCss, /\.bento-cell \.pj-project-progress-ring > span \{ display:grid; justify-items:center; gap:\.12em; font:400 20px\/\.95 "Fraunces",var\(--serif\); \}/);
    assert.match(appCss, /\.bento-cell \.pj-project-progress-stat p > span,.bento-cell \.pj-project-progress-total p > span \{ font-size:var\(--text-body\); \}/);
    assert.match(appCss, /\.bento-cell \.pj-project-progress-divider \{ width:2px; height:82%; min-height:0; background:#000; \}/);
    assert.match(appCss, /\.bento-cell \.pj-project-progress-stats \{ display:grid; grid-template-rows:repeat\(3,minmax\(0,1fr\)\);/);
    assert.match(appCss, /\.bento-cell \.pj-project-progress-stat-icon \{ display:grid; flex:none; place-items:center; width:28px; height:28px; border:2px solid #000; border-radius:5px; \}/);
    assert.match(appCss, /\.bento-cell \.pj-project-progress-stat,.bento-cell \.pj-project-progress-total \{ display:flex; align-items:center; gap:\.5rem;/);
    assert.match(appCss, /\.bento-cell \.pj-project-progress-total > svg \{ display:block; flex:none; width:28px; height:28px; padding:2px; border:2px solid #000; border-radius:5px; background:#f0e9f4;/);
    assert.match(appCss, /\.bento-cell \.pj-project-progress-stat strong,.bento-cell \.pj-project-progress-total strong \{ font:400 20px\/1 "Fraunces",var\(--serif\); \}/);
    assert.match(appCss, /@container \(max-width:620px\) \{\s+\.bento-cell \.pj-project-progress-content \{ grid-template-columns:minmax\(150px,\.9fr\) 2px minmax\(0,1\.1fr\);/);
    assert.doesNotMatch(appCss, /\.bento-cell \.pj-project-progress-total > svg \{ width:clamp\(18px,7cqi,22px\);/);
    assert.match(appCss, /@container \(max-width:280px\) \{[\s\S]*?\.bento-cell \.pj-project-progress-divider \{ display:none; \}/);
    assert.match(appCss, /@container \(max-width:280px\) \{[\s\S]*?\.bento-cell \.pj-project-progress-stat,.bento-cell \.pj-project-progress-total \{ gap:\.5rem; \}/);
    assert.match(appCss, /\.bento-cell\[data-type="progress"\] \{ padding-top:12px; padding-left:12px; \}/);
    assert.match(appCss, /\.bento-cell \.pj-project-progress-heading \{ display:flex; align-items:flex-start; justify-content:space-between; gap:clamp\(\.5rem,2cqi,1rem\); width:100%; min-width:0; \}/);
    assert.match(appCss, /\.bento-cell \.pj-project-progress-heading h3 \{ min-width:0; \}/);
    assert.match(appCss, /\.bento-cell \.pj-project-progress-heading h3 \{ margin:0; color:#171522; font:400 var\(--bento-title-size,27px\)\/1\.14 "Gloock",serif; \}/);
    assert.match(appCss, /\.bento-cell \.pj-project-progress-heading > svg \{[^}]*stroke:#FF5EC7;/);
    assert.doesNotMatch(appCss, /HUB — VERSÃO DE TESTE/);
    const library = VIEWS_WORK.career({
      tab: 'projects',
      params: new URLSearchParams('tab=projects&project=project-workspace-test&projectTab=library'),
    });
    assert.doesNotMatch(library, /Próximo marco|Próxima publicação/);

    const timeline = VIEWS_WORK.career({
      tab: 'projects',
      params: new URLSearchParams('tab=projects&project=project-workspace-test&projectTab=timeline'),
    });
    assert.match(timeline, /<section class="pj-workspace-content"><div class="pj-timeline-scroll"/);
    assert.doesNotMatch(timeline, /class="pj-workspace-card"/);

    const roadmap = VIEWS_WORK.career({
      tab: 'projects',
      params: new URLSearchParams('tab=projects&project=project-workspace-test&projectTab=roadmap'),
    });
    assert.match(roadmap, /<h3>Projeto<\/h3>/);
    assert.match(roadmap, /pj-roadmap-summary/);
    assert.match(roadmap, /pj-phase-overall-progress/);
    assert.match(roadmap, /aria-label="Concluir fase: Planejamento"/);
    assert.match(roadmap, /aria-valuenow="0"/);
    assert.match(roadmap, /Editar fases/);
    assert.doesNotMatch(roadmap, /Marcos|Publicação|project-milestone-toggle/);
    assert.match(appCss, /\.pj-roadmap-header \{ display:flex; align-items:flex-end; justify-content:space-between;/);
    assert.match(appCss, /\.pj-phase-overall-progress \{ height:17px;/);
    assert.match(appCss, /\.pj-phase-overall-progress > span \{ display:block; height:100%; background:#EBCFE5;/);
    assert.match(appCss, /\.pj-roadmap-eyebrow \{ color:#000;/);
    assert.match(appCss, /\.pj-roadmap-summary > span \{ color:#000; \}/);
    assert.match(appCss, /\.pj-roadmap-summary strong \{[^}]*font:400 27px\/1 "Fraunces",var\(--serif\); \}/);
    assert.match(appCss, /\.pj-roadmap \.pj-phase-list li > span \{[^}]*color:#000;/);
    assert.match(appCss, /\.pj-roadmap \.pj-phase-list li\.is-current > span \{ border-color:#000; background:#FFD7F7; color:#000; \}/);
    assert.match(appCss, /\.pj-roadmap \.pj-phase-list \{ align-items:stretch; flex-direction:column;/);
  } finally {
    S.items = originalItems;
    S.ui.projectMonth = originalProjectMonth;
    globalThis.document = originalDocument;
  }
});

test('overdue project metric counts only open, unarchived projects past their deadline', () => {
  const originalItems = S.items;
  const originalFilter = S.ui.projectFilter;
  S.items = [
    { id: 'late-open', kind: 'project', title: 'Atrasado', status: 'doing', day: addDays(today(), -1), data: {} },
    { id: 'due-today', kind: 'project', title: 'Hoje', status: 'doing', day: today(), data: {} },
    { id: 'late-done', kind: 'project', title: 'Concluído', status: 'done', day: addDays(today(), -1), data: {} },
    { id: 'late-archived', kind: 'project', title: 'Arquivado', status: 'doing', day: addDays(today(), -1), data: { archived: true } },
  ];
  try {
    const allProjects = VIEWS_WORK.career({ tab: 'projects', params: new URLSearchParams('tab=projects&view=gallery') });
    assert.match(allProjects, /data-v="overdue"[^>]*><b>1<\/b><span>Atrasados<\/span>/);

    S.ui.projectFilter = 'overdue';
    const filtered = VIEWS_WORK.career({ tab: 'projects', params: new URLSearchParams('tab=projects&view=gallery') });
    assert.match(filtered, /Atrasado/);
    assert.doesNotMatch(filtered, /data-id="(?:due-today|late-done|late-archived)"/);
  } finally {
    S.items = originalItems;
    S.ui.projectFilter = originalFilter;
  }
});

test('phase completion persists without changing legacy milestone data', async () => {
  const originalItems = S.items;
  const originalSave = db.save;
  const legacyMilestones = ['Publicar'];
  const legacyMilestoneStates = ['Publicar'];
  S.items = [{ id: 'phase-test', kind: 'project', title: 'Projeto', status: 'doing', data: { phases: ['Planejar'], milestones: legacyMilestones, milestoneStates: legacyMilestoneStates } }];
  db.save = async (_table, row) => ({ ...row });
  try {
    await ACTIONS['project-phase-toggle']({ dataset: { id: 'phase-test', phase: 'Planejar' } });
    assert.deepEqual(S.items[0].data.phaseStates, ['Planejar']);
    assert.deepEqual(S.items[0].data.milestones, legacyMilestones);
    assert.deepEqual(S.items[0].data.milestoneStates, legacyMilestoneStates);
    assert.equal(ACTIONS['project-milestone-toggle'], undefined);
  } finally {
    db.save = originalSave;
    S.items = originalItems;
  }
});

test('legacy milestone-based progress falls back to task completion', () => {
  const originalItems = S.items;
  const project = {
    id: 'legacy-progress-project',
    kind: 'project',
    status: 'doing',
    data: { progressMethod: 'milestones', milestones: ['Publicar'], milestoneStates: ['Publicar'] },
  };
  S.items = [
    project,
    { id: 'legacy-done-task', kind: 'task', parent_id: project.id, status: 'done', data: {} },
    { id: 'legacy-open-task', kind: 'task', parent_id: project.id, status: 'todo', data: {} },
  ];
  try {
    assert.equal(C.projectProgress(project), 0.5);
    assert.deepEqual(project.data.milestones, ['Publicar']);
  } finally {
    S.items = originalItems;
  }
});

test('career retains CRM and Gantt without an empty Network page', async () => {
  const { HUB_TABS } = await import('../js/hubs.js');
  assert.deepEqual(HUB_TABS.career.map(([tab]) => tab), [
    'projects', 'gantt', 'crm', 'meetings', 'portfolio'
  ]);
  const html = VIEWS_WORK.career({ tab: 'network' });
  assert.doesNotMatch(html, /career\?tab=network/);
  assert.match(html, /career\?tab=crm" class="ftab" aria-current="page"/);
});

test('small and solid buttons use the requested pink background', () => {
  assert.match(appCss, /button\.btn\.sm,\s*button\.btn\.sm:hover,\s*button\.btn\.solid,\s*button\.btn\.solid:hover\s*\{\s*background-color: #FFBDE8 !important;\s*\}/);
});

test('money out button uses the requested pink background', () => {
  assert.match(appCss, /\.page-money \.wk-bar \.right\.inline > button\.btn\.sm:not\(\.ghost\),\s*\.page-money \.wk-bar \.right\.inline > button\.btn\.sm:not\(\.ghost\):hover\s*\{\s*background-color: #FFBDE8 !important;\s*\}/);
});

test('money register and out buttons have a shadow', () => {
  assert.match(appCss, /\.page-money \.hh-actions > button\.btn\.sm\.solid\[data-action="quick"\]\[data-v="txn"\],[\s\S]*?\.page-money \.wk-bar \.right\.inline > button\.btn\.sm:not\(\.ghost\):hover\s*\{\s*box-shadow: 2px 2px 0 var\(--ink\) !important;\s*\}/);
});

test('subscription add button has a shadow', () => {
  assert.match(appCss, /\.page-money \.hh-actions > button\.btn\.sm\[data-kind="sub"\],\s*\.page-money \.hh-actions > button\.btn\.sm\[data-kind="sub"\]:hover\s*\{\s*box-shadow: 2px 2px 0 var\(--ink\) !important;\s*\}/);
});

test('finance tickets use the requested shadow colors', () => {
  assert.match(appCss, /\.page-money \.tab-body \.ticket\.c1 \{ box-shadow: 8px 8px 0 #FF9E62; \}/);
  assert.match(appCss, /\.page-money \.tab-body \.ticket\.c2 \{ box-shadow: 8px 8px 0 #B980FA; \}/);
  assert.match(appCss, /\.page-money \.tab-body \.ticket\.c3 \{ box-shadow: 8px 8px 0 #FF475E; \}/);
  assert.match(appCss, /\.page-money \.tab-body \.ticket\.c4 \{ box-shadow: 8px 8px 0 #D3E647; \}/);
});

test('monthly calendar header and container shadow use the requested pink', () => {
  assert.match(appCss, /\.mc-overview\s*\{[^}]*min\(1000px, calc\(75% - \.75rem\)\)/);
  assert.match(appCss, /\.mc-scroll\s*\{[\s\S]*?--mc-grid-pink: #FFBDE8;[\s\S]*?width: 1000px; max-width: 100%;[\s\S]*?box-shadow: 8px 8px 0 var\(--mc-grid-pink\);/);
  assert.match(appCss, /\.mc-grid\s*\{\s*width: 100%; min-width: 978px;/);
  assert.match(appCss, /\.mc-grid th\s*\{[^}]*width: 134px; height: 34px;[^}]*border: 1px solid #000; background: var\(--mc-grid-pink\);/);
  assert.match(appCss, /\.mc-outside\s*\{\s*background: var\(--mc-grid-surface\);\s*\}/);
});

test('monthly calendar day buttons have no shadow in any selection state', () => {
  assert.match(appCss, /\.mc-day, \.mc-day\[aria-pressed="true"\]\s*\{\s*box-shadow: none;\s*\}/);
});

test('current monthly calendar day has a thicker border without a background override', () => {
  assert.match(appCss, /\.mc-day\[aria-current="date"\]\s*\{\s*border-width: 2px;\s*\}/);
});

test('monthly calendar day buttons are 134 by 99 pixels', () => {
  assert.match(appCss, /\.mc-day\s*\{[^}]*flex: 0 0 134px;[^}]*width: 134px; min-width: 134px; max-width: 134px; height: 99px; min-height: 99px; max-height: 99px;/);
});

test('selected monthly calendar task rows have square corners', () => {
  assert.match(appCss, /\.mc-selected-list > li\.mc-upcoming-row\.mc-kind-task\s*\{\s*border-radius: 0 !important;\s*\}/);
});

test('selected monthly calendar task actions sit together and row icons are square', () => {
  assert.match(appCss, /\.mc-selected-list > li\.mc-kind-task\s*\{\s*grid-template-columns: 32px minmax\(0, 1fr\) auto auto;\s*\}/);
  assert.match(appCss, /\.mc-selected-list \.mc-kind-task > \.mc-row-action\s*\{\s*grid-column: 3;\s*grid-row: 1;\s*\}/);
  assert.match(appCss, /\.mc-selected-list \.mc-kind-task > \.mc-selected-edit\s*\{\s*grid-column: 4;\s*grid-row: 1;\s*\}/);
  assert.match(appCss, /\.mc-row-icon\s*\{[\s\S]*?border-radius: 0;/);
  assert.match(appCss, /\.mc-selected-list \.mc-kind-task \.mc-row-copy > button\s*\{\s*width: 180px; max-width: 100%;/);
});

test('net worth hero has a black border and lilac shadow', () => {
  assert.match(appCss, /\.page-money \.tab-body > section\.nw-hero\s*\{\s*border: var\(--bw\) solid #000;\s*box-shadow: 8px 8px 0 #A6ACFF;\s*\}/);
});

test('wish articles have square corners', () => {
  assert.match(appCss, /article\.wish\s*\{\s*border-radius: 0 !important;\s*\}/);
});

test('wish articles use a responsive 300px width', () => {
  assert.match(appCss, /\.wish-grid\s*\{[^}]*grid-template-columns: repeat\(auto-fill, minmax\(min\(100%, 300px\), 300px\)\);/);
  assert.match(appCss, /\.page-money \.wish-grid > article\.wish\s*\{\s*width: 300px; max-width: 100%;\s*\}/);
});

test('wish articles have a translucent lilac tape strip matching their shadow across the top edge', () => {
  assert.match(appCss, /\.page-money \.wish-grid > article\.wish\s*\{\s*overflow: visible;\s*\}/);
  assert.match(appCss, /\.page-money \.wish-grid > article\.wish::before\s*\{[\s\S]*?top: -8px;[\s\S]*?left: 50%;[\s\S]*?width: 84px;[\s\S]*?height: 22px;[\s\S]*?background: #B980FA;[\s\S]*?opacity: \.55;[\s\S]*?content: "";/);
});

test('add wish button has square corners and lilac shadow', () => {
  assert.match(appCss, /\.page-money button\.wish\.add,\s*\.page-money button\.wish\.add:hover\s*\{\s*border-radius: 0 !important;\s*box-shadow: 8px 8px 0 #B980FA;\s*\}/);
});

test('wish cards, add label, and icon use the lilac color', () => {
  assert.match(appCss, /\.page-money \.wish-grid > article\.wish,\s*\.page-money \.wish-grid > article\.wish:hover\s*\{\s*box-shadow: 8px 8px 0 #B980FA;\s*\}/);
  assert.match(appCss, /\.page-money button\.wish\.add b,\s*\.page-money button\.wish\.add svg\.ic\s*\{\s*color: #B980FA;\s*\}/);
});

test('wish title has a divider immediately below the photo', () => {
  assert.match(appCss, /\.page-money article\.wish > h3\s*\{\s*border-top: 1px solid #000 !important;\s*width: calc\(100% \+ 2rem\);\s*margin-left: -1rem;\s*padding: \.45rem 1rem 0;\s*\}/);
});

test('wish photo has a black border', () => {
  assert.match(appCss, /\.page-money article\.wish \.wish-ph img\s*\{\s*border: 1px solid #000 !important;\s*\}/);
});

test('debt method buttons have no background', () => {
  assert.match(appCss, /\.page-money \.okr-bar \.segs button,\s*\.page-money \.okr-bar \.segs button:hover\s*\{\s*background: transparent !important;\s*\}/);
  assert.match(appCss, /\.page-money \.okr-bar \.segs button\[aria-pressed="true"\]\s*\{\s*color: var\(--accent-ink\);\s*\}/);
  assert.match(appCss, /\.page-money \.okr-bar \.segs button:hover,\s*\.page-money \.okr-bar \.segs button\[aria-pressed="true"\]:hover\s*\{\s*color: #000;\s*\}/);
});

test('subscriptions card has a border and shadow while its inner table does not', () => {
  assert.match(appCss, /\.page-money \.tab-body > section\.card:has\(\.tbl-wrap\)\s*\{\s*border: var\(--bw\) solid var\(--edge\) !important;\s*box-shadow: 8px 8px 0 var\(--panel-shadow, var\(--panel-chrome\)\) !important;\s*\}/);
  assert.match(appCss, /\.page-money \.tab-body > section\.card:has\(\.tbl-wrap\) \.tbl-wrap\s*\{\s*box-shadow: none !important;\s*\}/);
  assert.match(appCss, /\.page-money \.tab-body > section\.card:has\(\.tbl-wrap\) \.tbl\s*\{\s*border: 0 !important;\s*\}/);
});

test('courses and documents share the folder outline and flush tab', () => {
  assert.match(appCss, /\.doc-grid > \.doc-folder::before\s*\{[^}]*border: 2px solid var\(--edge\);/);
  assert.match(appCss, /\.doc-grid > \.doc-folder > \.doc-tab\s*\{[^}]*bottom: calc\(100% - 1px\);[^}]*left: 0;/);
  assert.doesNotMatch(appCss, /\.course(?:\.doc-folder)? (?:\.doc-cover |\.doc-tab )?\{[^}]*border-width:1px/);
});

test('invoice outline follows the rounded scroll container without doubling the table edge', () => {
  assert.match(appCss, /\.page-money \.card-invoice \.tbl-wrap\s*\{\s*border: 2px solid #000;\s*overflow-x: auto;/);
  assert.match(appCss, /\.card-invoice \.tbl,\s*\.page-money \.card-invoice \.tbl tbody tr:last-child td\s*\{\s*border: 0 !important;/);
  assert.match(appCss, /@layer hub-blocks[^]*?\.tbl-wrap,[^]*?box-shadow: none !important;/);
});

test('credit card invoice table separators are black', () => {
  assert.match(appCss, /\.page-money \.card-invoice \.tbl th,\s*\.page-money \.card-invoice \.tbl td\s*\{[^}]*border-bottom-color: #000 !important;\s*border-bottom-style: solid !important;\s*\}/);
});

test('credit card invoice progress bar has a black border', () => {
  assert.match(appCss, /\.cc-progress\s*\{[^}]*border: 1\.8px solid #000 !important;/);
});

test('credit card invoice cards use a responsive 450px width', () => {
  assert.match(appCss, /\.credit-card-grid\s*\{[^}]*grid-template-columns: repeat\(auto-fit, minmax\(min\(100%, 450px\), 450px\)\);/);
  assert.match(appCss, /\.credit-card-grid > \.card\s*\{[^}]*width: 450px; max-width: 100%;/);
});

test('small icon buttons remain round', () => {
  assert.match(appCss, /button\.icon-btn\.sm\s*\{\s*border-radius: 50% !important;\s*\}/);
});

test('sidebar toggle has no border', () => {
  assert.match(appCss, /button\.tb-btn\.side-open\s*\{\s*border: 0 !important;\s*\}/);
});

test('sidebar dump submit button remains round', () => {
  assert.match(appCss, /button\.sd-go\s*\{\s*border-radius: 50% !important;\s*\}/);
});

test('vision board task add button remains round', () => {
  assert.match(appCss, /\.home-vb-todo-add > button\s*\{\s*border-radius: 50% !important;\s*\}/);
});

test('capture list items and input have square corners', () => {
  assert.match(appCss, /\.caps > li,\s*\.cap-form > #cap-in\s*\{\s*border-radius: 0 !important;\s*\}/);
});

test('day task title and priority controls have square corners', () => {
  assert.match(appCss, /\.cap-form\.day-task > #dt-in,\s*\.cap-form\.day-task > #dt-p\s*\{\s*height: 40px;\s*border-radius: 0 !important;\s*\}/);
});

test('day note textarea has square corners', () => {
  assert.match(appCss, /textarea#day-note\.input\.day-note\s*\{\s*border-radius: 0 !important;\s*\}/);
});

test('Brain Dump textarea has a black border', () => {
  assert.match(appCss, /\.bd-capture #plan-brain-dump\s*\{\s*border: var\(--bw\) solid #000; border-radius: 0;\s*\}/);
});

test('Brain Dump task cards have a 4px shadow in every zone', () => {
  assert.match(appCss, /\.bd-task\s*\{[^}]*box-shadow: 4px 4px 0 #000;/);
  assert.match(appCss, /\.bd-zone-inbox \.bd-task\s*\{[\s\S]*?box-shadow: 4px 4px 0 #000;/);
});

test('Brain Dump zone icons use white', () => {
  assert.match(appCss, /\.bd-zone-icon\s*\{[^}]*background: #FFFFFF;/);
});

test('project timeline container has square corners', () => {
  assert.match(appCss, /\.pj-timeline-scroll\s*\{[^}]*border-radius: 0;/);
  assert.match(appCss, /\.pj-timeline-scroll\s*\{[^}]*border: 0;/);
});

test('project timeline headers have a black bottom line', () => {
  assert.match(appCss, /\.pj-timeline thead th\s*\{\s*border-bottom: 1px solid #000;\s*\}/);
});

test('project timeline keeps its orange header without a shadow block', () => {
  assert.match(appCss, /\.pj-timeline thead th:first-child, \.pj-months\s*\{[^}]*background: #FF9E62;/);
  assert.match(appCss, /\.pj-timeline-scroll\s*\{[^}]*box-shadow: none;/);
});

test('completed project timeline spans are square and 20px high', () => {
  assert.match(appCss, /\.pj-span\.col-done,\s*\.pj-span\.col-backlog\s*\{\s*height: 20px; border-radius: 0;\s*\}/);
});

test('project timeline fits without a horizontal scrollbar', async () => {
  assert.match(appCss, /\.pj-timeline-scroll\s*\{[^}]*overflow-x: hidden;/);
  assert.match(appCss, /\.pj-timeline\s*\{[^}]*width: 100%; min-width: 0;/);
  const workJs = await readFile(new URL('../js/views/work.js', import.meta.url), 'utf8');
  assert.doesNotMatch(workJs, /--timeline-width:/);
});

test('project timeline scale uses daily labels instead of month names', async () => {
  const workJs = await readFile(new URL('../js/views/work.js', import.meta.url), 'utf8');
  assert.match(workJs, /Array\.from\(\{ length: 15 \}/);
  assert.match(workJs, /Escala diária/);
  assert.match(workJs, /D\$\{day\}/);
});

test('home month planner opens the current month calendar', () => {
  const date = today();
  const year = parseDay(date).getFullYear();
  const remaining = daysBetween(date, monthEnd(date));
  const html = VIEWS_HOME.home({}, HUBS);

  assert.ok(html.includes('<a class="pcard folder t4" href="#/plan?tab=month">'));
  assert.ok(html.includes(`<span class="label">Este mês · ${year}</span><b class="pc-t">${MONTHS_LONG[parseDay(date).getMonth()]}</b>`));
  assert.ok(html.includes(`<span class="tag">Faltam ${remaining} Dias</span>`));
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

test('home exposes saved layouts and the integrated Widget Studio', async () => {
  const previousData = S.settings.data;
  const previousStudioState = S.ui.homeStudioOpen;
  try {
    S.settings.data = {
      ...(previousData || {}),
      homeStudioAppearance: { preset: 'ocean' },
      homeStudioWidgets: [{ id: 'my-note', type: 'note', title: 'Minha nota', body: 'Conteúdo' }],
    };
    S.ui.homeStudioOpen = true;
    const html = VIEWS_HOME.home({}, HUBS);
    const appJs = await readFile(new URL('../js/app.js', import.meta.url), 'utf8');
    const indexHtml = await readFile(new URL('../index.html', import.meta.url), 'utf8');
    assert.match(homeLayoutProfileSwitcher(), /<select data-home-layout-profile/);
    assert.ok(appJs.includes("cur === 'home' ? homeLayoutProfileSwitcher()"));
    assert.match(html, /data-home-studio-widget="my-note"/);
    assert.match(html, /class="home-studio-panel"/);
    assert.match(html, /data-preset="my-style"[^>]*>Meu Estilo<\/button>/);
    assert.match(appJs, /data-action="home-studio-toggle"/);
    assert.doesNotMatch(appJs, /Salvar edições/);
    assert.match(appJs, /S\.ui\.editHomeLayout \? '' : '<button type="button" class="btn sm topbar-layout"/);
    assert.match(indexHtml, /js\/app\.js\?v=[a-z0-9-]+/);
    assert.match(indexHtml, /js\/app\.js\?v=project-task-pastel-v2-pomodoro-actions-v2/);
    assert.match(appCss, /\.pomodoro-actions \{[^}]*transform: translateY\(10px\);/);
    assert.match(appCss, /\.home-studio-widget\.home-studio-pomodoro \{[^}]*width: 460px;[^}]*height: 460px;/);
    assert.match(appCss, /\.pomodoro-label \{[^}]*width: 410px;[^}]*height: 35px;/);
    assert.match(appCss, /\.pomodoro-dial \{[^}]*width: min\(200px, 62vw\);/);
    assert.match(appCss, /\.pomodoro-presets \{[^}]*width: 400px;[^}]*height: 30px;/);
    assert.match(appCss, /\.pomodoro-actions \{[^}]*width: 400px;[^}]*height: 30px;/);
    assert.match(appCss, /\.pomodoro-actions button\[data-action="home-pomodoro-toggle"\] \{ width: 96px; \}/);
    assert.match(appCss, /\.pomodoro-actions button\[data-action="home-pomodoro-reset"\] \{ width: 106px; \}/);
    assert.match(appCss, /\.pomodoro-actions button \{[^}]*margin-block-start: 0;/);
    assert.match(appCss, /\.pomodoro-dial \{[^}]*width: min\(200px, 62vw\);/);
    assert.match(appCss, /\.home-studio-widget\.home-studio-pomodoro \.home-studio-widget-body \{[^}]*overflow: hidden;/);
    assert.match(homeViewSource, /let dragHandle = block/);
    assert.match(homeViewSource, /dragHandle = block;/);
    assert.match(homeViewSource, /widgetHandle\(dragHandle,/);
    assert.match(homeViewSource, /if \(id === 'calendar'\)/);
    assert.match(homeViewSource, /calendarHandle\.addEventListener\('pointermove', calendarMove\)/);
    assert.match(homeViewSource, /homeLayoutProfileSwitcher/);
    assert.match(homeViewSource, /homeLayoutWidgetEntries/);
    assert.match(homeViewSource, /\['\.hub-orbit', 'orbit', 'Relógio e agenda'\]/);
    assert.match(homeViewSource, /builtInAppearances\[widget\.id\]/);
    assert.match(homeViewSource, /element\.style\.backgroundColor/);
    assert.doesNotMatch(homeViewSource, /openHomeStudioForBlock\(main,\s*block\)/);
    assert.doesNotMatch(appCss, /\.is-editing-home-layout \.is-home-widget-hidden/);
    assert.match(appCss, /\.home-grid \.is-home-widget-hidden,[^}]*display: none !important;/);
    assert.match(appCss, /main\.hub \[hidden\]/);
    assert.match(appCss, /\.pomodoro-dial\s*\{/);
    assert.match(appCss, /\.pomodoro-slice\s*\{/);
    assert.match(appCss, /\.home-studio-widget \{[^}]*--note-shadow:0 2px 2px #27223d0a,0 12px 23px -15px #29263f55;[^}]*border:1\.4px solid var\(--ev-ink\);[^}]*border-radius:10px;[^}]*background:#fffefa;/);
    assert.match(appCss, /\.home-studio-widget h2 \{[^}]*background:linear-gradient\(transparent 65%,color-mix\(in srgb,var\(--highlight\) 80%,transparent\) 65%\);/);
    assert.match(appCss, /main\.hub \[data-home-layout-id\]:is\(\.hub-orbit,\.[^)]*\),[\s\S]*?main\.hub \.home-studio-widget \{[^}]*border:1\.4px solid var\(--ev-ink\);[^}]*background:#fffefa;/);
    assert.match(appCss, /main\.hub \[data-home-layout-id\]:is\(\.hub-orbit,\.focus-card,\.inbox-card,\.money-card,\.w-cal\) :is\(h2,h3\):not\(\.greet-h\)/);
    assert.match(appCss, /Eventos · painéis do quadro de pagamentos, aplicados literalmente aos widgets da Home/);
    assert.match(appCss, /background-color:#FFFDF8;[\s\S]*?background-image:none;/);
    assert.match(appCss, /border-radius:10px!important;/);
    assert.match(appCss, /body\.with-side main\.hub\.page-home :is\(/);
    assert.match(appCss, /main\.hub\.page-home \.hub-orbit\.home-layout-widget \{[\s\S]*?border:0!important;/);
    assert.match(appCss, /\.home-vb-widget\.is-moved\) \{[\s\S]*?box-shadow:0 2px 2px/);
    assert.match(appCss, /\.home-studio-widget\[data-home-studio-preset="ocean"\]/);
    assert.match(appCss, /\.home-studio-widget\[data-home-studio-preset="my-style"\][^{]*\{[^}]*border: var\(--bw\) solid #000;[^}]*border-radius: 0;/);
    assert.match(appCss, /\[data-home-studio-preset="my-style"\][^{}]*> h2 \{[^}]*background: transparent;[^}]*border: 0;/);
    assert.match(appCss, /\.home-studio-links \{ display:grid; justify-items:start; gap:\.5rem; \}/);
    assert.match(appCss, /\.home-studio-links a,.home-studio-links li > span \{[^}]*border:1px solid #000; border-radius:0; background:#F0F7C1;/);
    assert.match(appCss, /\.home-studio-appearance > button\.btn \{ margin-top: 1rem; \}/);
  } finally {
    S.settings.data = previousData;
    S.ui.homeStudioOpen = previousStudioState;
  }
});

test('home layout profiles can be duplicated, renamed, marked as default, and deleted', async () => {
  const previousData = S.settings.data;
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const previousStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const previousDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const stored = new Map();
  let promptValue = 'Meu layout';
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { prompt: () => promptValue, confirm: () => true },
  });
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: key => stored.get(key) ?? null, setItem: (key, value) => stored.set(key, value) },
  });
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      createElement: () => ({ className: '', innerHTML: '', remove() {} }),
      querySelector: selector => selector === '#toasts' ? { appendChild() {} } : null,
    },
  });
  try {
    await db.init();
    S.settings.data = {};
    S.ui.editHomeLayout = false;
    await ACTIONS['home-layout-profile-create']();
    let profiles = S.settings.data.homeLayoutProfiles;
    const created = profiles.find(profile => profile.name === 'Meu layout');
    assert.ok(created);
    assert.equal(S.settings.data.homeActiveLayoutProfile, created.id);
    await ACTIONS['home-layout-set-visibility']({ dataset: { id: 'greeting', hidden: 'true' } });
    const persisted = JSON.parse(stored.get('hub-home-layout-profiles'));
    assert.equal(persisted.homeActiveLayoutProfile, created.id);
    assert.equal(persisted.homeLayoutProfiles.find(p => p.id === created.id).widgets.greeting.hidden, true);
    assert.equal(persisted.homeLayoutProfiles.find(p => p.id === 'study').widgets.greeting.hidden, false);
    const savedData = S.settings.data;
    S.settings.data = {};
    assert.ok(homeLayoutProfileSwitcher().includes('value="' + created.id + '" selected'));
    S.settings.data = savedData;

    await ACTIONS['home-layout-profile-duplicate']();
    profiles = S.settings.data.homeLayoutProfiles;
    const duplicate = profiles.find(profile => profile.name === 'Meu layout (cópia)');
    assert.ok(duplicate);

    promptValue = 'Renomeado';
    await ACTIONS['home-layout-profile-rename']();
    profiles = S.settings.data.homeLayoutProfiles;
    const renamed = profiles.find(profile => profile.id === duplicate.id);
    assert.equal(renamed.name, 'Renomeado');

    await ACTIONS['home-layout-profile-default']();
    assert.equal(S.settings.data.homeDefaultLayoutProfile, duplicate.id);

    await ACTIONS['home-layout-profile-delete']();
    assert.ok(!S.settings.data.homeLayoutProfiles.some(profile => profile.id === duplicate.id));
    assert.equal(S.settings.data.homeDefaultLayoutProfile, S.settings.data.homeActiveLayoutProfile);
  } finally {
    S.settings.data = previousData;
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow);
    else delete globalThis.window;
    if (previousStorage) Object.defineProperty(globalThis, 'localStorage', previousStorage);
    else delete globalThis.localStorage;
    if (previousDocument) Object.defineProperty(globalThis, 'document', previousDocument);
    else delete globalThis.document;
  }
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
  assert.doesNotMatch(focusCard, /class="btn sm ghost" data-action="quick"/);
  assert.doesNotMatch(focusCard, /Hábitos|habit-tick/);
});

test('home dashboard removes the selected header labels and planner shortcut', () => {
  const html = VIEWS_HOME.home({}, HUBS);
  const moneyHeader = html.match(/<section class="card tone t1 money-card[^"]*">[\s\S]*?<header class="card-head">([\s\S]*?)<\/header>/)?.[1] || '';
  const plannerHeader = html.match(/<section class="planners-blk">([\s\S]*?)<\/header>/)?.[1] || '';
  assert.doesNotMatch(moneyHeader, /class="label"/);
  assert.doesNotMatch(plannerHeader, /class="label"/);
  assert.match(plannerHeader, /<h2>Seus <em>Planejadores<\/em><\/h2>/);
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

test('vision add actions remain available on direct routes while removed tabs stay hidden', () => {
  const identity = VIEWS_VISION.vision({ tab: 'identity' });
  const identityActions = identity.match(/<div class="hh-actions">([\s\S]*?)<\/div>/)?.[1] || '';
  assert.doesNotMatch(identity, /href="#\/vision\?tab=(?:identity|manifest)"/);
  assert.match(identityActions, /data-action="add" data-kind="vpin"/);
  assert.match(identityActions, /data-action="add" data-kind="value"/);
  assert.match(identityActions, /data-action="add" data-kind="antigoal"/);
  assert.doesNotMatch(identity, /<header class="card-head">[\s\S]*?data-kind="(?:value|antigoal)"/);

  const manifest = VIEWS_VISION.vision({ tab: 'manifest' });
  const manifestActions = manifest.match(/<div class="hh-actions">([\s\S]*?)<\/div>/)?.[1] || '';
  assert.doesNotMatch(manifest, /href="#\/vision\?tab=(?:identity|manifest)"/);
  assert.match(manifestActions, /data-action="add" data-kind="vpin"/);
  assert.match(manifestActions, /data-action="add" data-kind="manifest"/);
  assert.doesNotMatch(manifest, /<header class="card-head">[\s\S]*?data-kind="manifest"/);
});

test('planning header omits the quick task action while money and focus actions remain', () => {
  const monthPlan = VIEWS_VISION.plan({ tab: 'month' });
  assert.doesNotMatch(monthPlan, /data-action="quick" data-v="task"/);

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

  const focus = VIEWS_VAULT.knowledge({ tab: 'estimate' });
  const focusActions = focus.match(/<div class="hh-actions">([\s\S]*?)<\/div>/)?.[1] || '';
  assert.doesNotMatch(focusActions, /data-kind="session"/);
  assert.equal((focus.match(/data-kind="session"/g) || []).length, 0);
});

test('day planner places block creation beside the date picker and removes the habits card', () => {
  const html = tabDay();
  const toolbarStart = html.indexOf('<div class="wk-bar">');
  const toolbarEnd = html.indexOf('<div class="day-grid">', toolbarStart);
  const toolbar = html.slice(toolbarStart, toolbarEnd);
  const datePickerIndex = toolbar.indexOf('id="day-pick"');
  const blockButtonIndex = toolbar.indexOf('class="btn sm ghost" data-action="add" data-kind="block"');
  assert.ok(toolbarStart >= 0 && toolbarEnd > toolbarStart);
  assert.ok(datePickerIndex >= 0 && blockButtonIndex > datePickerIndex);
  assert.doesNotMatch(html, /Hábitos e <em>humor<\/em>/);
  const timeline = html.match(/<section class="timeline day-tl">[\s\S]*?<\/section>/)?.[0];
  assert.ok(timeline);
  const slots = timeline.indexOf('<div class="tl');
  assert.ok(slots > 0);
  assert.doesNotMatch(timeline.slice(0, slots), /data-kind="block"/);
  assert.match(timeline.slice(slots), /class="tl-slot" data-action="add" data-kind="block"/);
  const previous = S.ui.dayQueue;
  try {
    S.ui.dayQueue = 'day';
    assert.match(tabDay(), /data-action="day-queue" data-v="inbox"/);
    S.ui.dayQueue = 'inbox';
    const form = tabDay().match(/<form class="cap-form" data-form="cap-add">[\s\S]*?<\/form>/)?.[0];
    assert.ok(form);
    assert.match(form, /aria-label="Guardar na caixa de entrada"/);
    assert.doesNotMatch(form, /data-kind="block"/);
  } finally { S.ui.dayQueue = previous; }
});

test('plan navigation removes the annual page and keeps retired tabs hidden', () => {
  const plan = VIEWS_VISION.plan({ tab: 'day' });
  assert.doesNotMatch(plan, /href="#\/plan\?tab=review"/);
  assert.doesNotMatch(plan, /href="#\/plan\?tab=(?:twelve|okr)"/);
  assert.doesNotMatch(plan, /href="#\/plan\?tab=quarter"/);
  assert.doesNotMatch(plan, /href="#\/plan\?tab=year"/);
  const removedQuarterlyPlan = VIEWS_VISION.plan({ tab: 'quarter' });
  assert.match(removedQuarterlyPlan, /href="#\/plan\?tab=day" class="ftab" aria-current="page"/);
  assert.doesNotMatch(removedQuarterlyPlan, /href="#\/plan\?tab=quarter"|Foco do <em>trimestre<\/em>|data-form="q-plan"/);
  const removedAnnualPlan = VIEWS_VISION.plan({ tab: 'year' });
  assert.match(removedAnnualPlan, /href="#\/plan\?tab=day" class="ftab" aria-current="page"/);
  assert.doesNotMatch(removedAnnualPlan, /Metas <em>anuais<\/em>|year at a <em>glance<\/em>/);
  assert.doesNotMatch(VIEWS_HOME.home({}), /href="#\/plan\?tab=year"/);
});

test('strategic planning includes a Brain Dump tab with an inbox and four sorting areas', () => {
  const originalItems = S.items;
  S.items = [{
    id: 'brain-dump-one', kind: 'task', title: '<script>idea</script>', status: 'todo',
    data: { brainDumpZone: 'inbox' },
  }];
  try {
    const html = VIEWS_VISION.plan({ tab: 'dump' });
    assert.match(html, /href="#\/plan\?tab=dump"[^>]*aria-current="page"><span>Brain Dump<\/span>/);
    assert.match(html, /data-form="plan-brain-dump"/);
    assert.match(html, /name="t" rows="3"/);
    assert.match(html, /<input type="checkbox" class="bd-task-done"/);
    for (const zone of ['inbox', 'now', 'schedule', 'delegate', 'shiny']) {
      assert.match(html, new RegExp(`data-dump-zone="${zone}"`));
    }
    assert.match(html, /<article class="bd-task "[^>]*draggable="true" data-id="brain-dump-one"/);
    const buttonsByZone = zone => {
      S.items[0].data.brainDumpZone = zone;
      const card = VIEWS_VISION.plan({ tab: 'dump' }).match(/<article class="bd-task "[\s\S]*?<\/article>/)?.[0];
      return [...(card?.matchAll(/class="bd-route bd-route-([^"]+)"[^>]*data-zone="([^"]+)"/g) || [])]
        .map(([, routeClass, targetZone]) => [routeClass, targetZone]);
    };
    const routeButtons = buttonsByZone('inbox');
    for (const zone of ['now', 'schedule', 'delegate', 'shiny']) {
      assert.deepEqual(buttonsByZone(zone), routeButtons);
    }
    assert.deepEqual(routeButtons.map(([, zone]) => zone), ['now', 'schedule', 'delegate', 'shiny']);
    assert.doesNotMatch(html, /class="bd-route bd-route-inbox"/);
    assert.match(html, /A pilha/);
    assert.match(html, /Fazer agora/);
    assert.match(html, /Agendar/);
    assert.match(html, /Delegar/);
    assert.match(html, /Ideias para depois/);
    assert.match(html, /&lt;script&gt;idea&lt;\/script&gt;/);
    assert.doesNotMatch(html, /<button[^>]*> <script>idea<\/script>/);
  } finally {
    S.items = originalItems;
  }
});

test('Brain Dump Enter submits while Shift+Enter keeps a newline', () => {
  const handler = moduleDocumentListeners.find(({ type, listener }) =>
    type === 'keydown' && listener.name === 'submitBrainDumpOnEnter'
  )?.listener;
  assert.ok(handler);

  let submitted = 0;
  let prevented = 0;
  const event = {
    target: { matches: selector => selector === '#plan-brain-dump', form: { requestSubmit: () => { submitted += 1; } } },
    key: 'Enter',
    shiftKey: false,
    isComposing: false,
    preventDefault: () => { prevented += 1; },
  };
  handler(event);
  assert.equal(submitted, 1);
  assert.equal(prevented, 1);

  handler({ ...event, shiftKey: true });
  assert.equal(submitted, 1);
  assert.equal(prevented, 1);
});

test('Brain Dump cards drag and drop into a zone to persist their new location', async () => {
  const originalItems = S.items;
  const originalSave = db.save;
  const task = { id: 'dragged-task', kind: 'task', title: 'Move me', status: 'todo', data: { brainDumpZone: 'inbox' } };
  const classes = new Set();
  const card = { dataset: { id: task.id }, classList: { add: name => classes.add(name), remove: name => classes.delete(name) } };
  const zone = {
    dataset: { dumpZone: 'delegate' },
    classList: { add: name => classes.add(name), remove: name => classes.delete(name) },
    contains: () => true,
  };
  const handlers = Object.fromEntries(moduleDocumentListeners.filter(({ type }) => ['dragstart', 'dragend', 'dragover', 'drop'].includes(type)).map(({ type, listener }) => [type, listener]));
  const dragData = new Map();
  const dataTransfer = {
    types: [],
    setData(type, value) { dragData.set(type, value); this.types.push(type); },
    getData(type) { return dragData.get(type) || ''; },
  };
  let prevented = false;
  S.items = [task];
  db.save = async (_table, row) => ({ ...row });

  try {
    let fileDropPrevented = false;
    handlers.dragover({
      target: { closest: selector => selector === '[data-dump-zone]' ? zone : null },
      dataTransfer: { types: ['Files'] },
      preventDefault: () => { fileDropPrevented = true; },
    });
    await handlers.drop({
      target: { closest: selector => selector === '[data-dump-zone]' ? zone : null },
      dataTransfer: { types: ['Files'], getData: () => task.id },
      preventDefault: () => { fileDropPrevented = true; },
    });
    assert.equal(fileDropPrevented, false);
    assert.equal(S.items[0].data.brainDumpZone, 'inbox');

    handlers.dragstart({
      target: { closest: selector => selector === '.bd-task[draggable="true"]' ? card : null },
      dataTransfer,
    });
    assert.equal(dragData.get('application/x-hub-brain-dump-task'), task.id);
    assert.equal(dataTransfer.effectAllowed, 'move');
    assert.ok(classes.has('is-dragging'));

    handlers.dragover({
      target: { closest: selector => selector === '[data-dump-zone]' ? zone : null },
      dataTransfer,
      preventDefault: () => { prevented = true; },
    });
    assert.equal(prevented, true);
    assert.equal(dataTransfer.dropEffect, 'move');
    assert.ok(classes.has('is-drop-target'));

    await handlers.drop({
      target: { closest: selector => selector === '[data-dump-zone]' ? zone : null },
      dataTransfer,
      preventDefault: () => { prevented = true; },
    });
    assert.equal(S.items[0].data.brainDumpZone, 'delegate');
    assert.equal(classes.has('is-drop-target'), false);

    handlers.dragend({ target: { closest: selector => selector === '.bd-task' ? card : null } });
    assert.equal(classes.has('is-dragging'), false);
  } finally {
    db.save = originalSave;
    S.items = originalItems;
  }
});

test('Brain Dump creates one task per non-empty line and supports sorting to a zone', async () => {
  const originalItems = S.items;
  const originalDocument = globalThis.document;
  const originalSave = db.save;
  const originalInsertMany = db.insertMany;
  const savedRows = [];
  let nextId = 0;
  globalThis.document = {
    addEventListener() {},
    createElement: () => ({ remove() {} }),
    querySelector: () => ({ appendChild() {} }),
  };
  S.items = [];
  db.insertMany = async (_table, rows) => rows.map(row => {
    const saved = { ...row, id: `brain-dump-${++nextId}` };
    savedRows.push(saved);
    return saved;
  });
  db.save = async (_table, row) => ({ ...row });

  try {
    let reset = false;
    await FORMS['plan-brain-dump']({
      elements: { t: { value: '  Ligar para o dentista  \n\nPlanejar a viagem\n' } },
      reset: () => { reset = true; },
    });
    assert.equal(reset, true);
    assert.equal(savedRows.length, 2);
    assert.deepEqual(savedRows.map(row => row.title), ['Ligar para o dentista', 'Planejar a viagem']);
    assert.ok(savedRows.every(row => row.kind === 'task' && row.data.brainDumpZone === 'inbox' && !row.day));

    await ACTIONS['plan-dump-to']({ dataset: { id: savedRows[0].id, zone: 'now' } });
    assert.equal(S.items[0].data.brainDumpZone, 'now');
  } finally {
    db.save = originalSave;
    db.insertMany = originalInsertMany;
    S.items = originalItems;
    globalThis.document = originalDocument;
  }
});

test('home greeting and quick actions appear above the vision board without the now/next summary', () => {
  const html = VIEWS_HOME.home({}, HUBS);
  const boardIndex = html.indexOf('<section class="vision-hero home-vb-preview');
  for (const selector of ['<h2 class="orb-greet">', '<div class="home-acts">']) {
    const pos = html.indexOf(selector);
    assert.ok(pos >= 0 && pos < boardIndex);
  }
  assert.doesNotMatch(html, /class="nownext"/);
});

test('home greeting puts the first name on its own line', () => {
  const previous = S.settings;
  try {
    S.settings = { ...previous, display_name: 'Pam Test', data: {} };
    const html = VIEWS_HOME.home({}, HUBS);
    assert.match(html, /<h2 class="orb-greet"><span>[^<]+,<\/span><strong>Pam<\/strong><\/h2>/);
    assert.match(html, /data-action="orbit-affirm-text">[^<]+</);
    assert.match(appCss, /\.orb-greet strong\s*\{display:block/);
  } finally { S.settings = previous; }
});

test('Home uses the saved Studio name and phrase once and escapes both', () => {
  const previous = S.settings;
  try {
    S.settings = { display_name: 'Perfil', data: { homeGreeting: {name:'Ana & Bia', phrase:'Hoje <amanhã>'} } };
    const html = VIEWS_HOME.home({}, HUBS);
    assert.equal(html.split('class="orb-greet"').length, 2);
    assert.match(html, /<strong>Ana &amp; Bia<\/strong>/);
    assert.match(html, /data-action="orbit-affirm-text">Hoje &lt;amanhã&gt;</);
    assert.match(html, /data-action="orbit-affirm"/);
  } finally { S.settings = previous; }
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
    const newBoardButton = html.match(/<button class="btn sm ghost home-vb-board-new"[\s\S]*?<\/button>/)?.[0] || '';
    assert.equal(newBoardButton.replace(/<[^>]*>/g, '').trim(), 'Novo');
    assert.match(html, /data-action="home-vb-lock" aria-pressed="false"/);
    assert.doesNotMatch(html, /class="btn sm blue" data-action="home-vb-present"/);
    assert.match(html, /class="btn sm ghost home-vb-board-delete" data-action="home-vb-board-delete"[^>]*disabled/);
    assert.ok(html.indexOf('<div class="vb-head">') < html.indexOf('<section class="vision-hero home-vb-preview'));
    assert.match(html, /aria-label="Quadro de visão">\s*<nav class="home-vb-toolbar"/);
    assert.doesNotMatch(html, /class="home-vb-head"/);
    assert.match(html, /class="home-vb-canvas home-vb-layout-scattered"/);
    assert.match(html, /class="home-vb-canvas home-vb-layout-scattered" data-action="home-vb-deselect" data-drop="" data-hook="vpin-home"/);
    const canvasStart = html.indexOf('<div class="home-vb-canvas home-vb-layout-scattered"');
    assert.doesNotMatch(html, /home-widget-move|data-board-move/);
    assert.match(html, /<div class="home-vb-canvas-wrap">\s*<div class="home-vb-canvas/);
    assert.match(html, /<\/div>\s*<button type="button" class="widget-resize home-widget-resize" data-board-resize/);
    assert.doesNotMatch(html, /home-vb-empty-cta|class="pdrop vdrop"|Comece seu quadro de visão/);
    for (const tool of ['home-vb-text', 'home-vb-sticker-menu', 'home-vb-color-menu', 'home-vb-background-menu']) {
      assert.match(html, new RegExp(`data-action="${tool}"`));
    }
    for (const label of ['Foto', 'Afirmação', 'Adesivo', 'Bloco de cor', 'Fundo']) {
      assert.match(html, new RegExp(`<span>${label}</span>`));
    }
    assert.doesNotMatch(html, /data-action="home-vb-layout-menu"|<span>Layouts<\/span>/);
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
      ['dm-serif-display-regular', 'DM Serif Display Regular'],
      ['gloock-regular', 'Gloock Regular'],
      ['inter-tight', 'Inter Tight'],
      ['ms-madi', 'Sra. Madi'],
      ['cutive-mono', 'Cutive Mono'],
      ['pw-simple-handwriting', 'PW Simple Handwriting'],
      ['bricolage-grotesque', 'Bricolage Grotesque'],
      ['caveat-brush', 'Caveat Brush'],
    ]) {
      assert.ok(html.includes(`value="${font}"`));
      assert.ok(html.includes(`>${label}</option>`));
    }
    assert.doesNotMatch(html, /option value="(?:sans|hand)"/);
    S.items[0].data.font = 'dm-serif-display';
    const legacyDmSerifHtml = VIEWS_HOME.home({}, HUBS);
    assert.match(legacyDmSerifHtml, /--vb-font:&quot;DM Serif Display&quot;, serif/);
    assert.match(legacyDmSerifHtml, /option value="dm-serif-display-regular" selected/);
    S.items[0].data.font = 'gloock';
    const legacyGloockHtml = VIEWS_HOME.home({}, HUBS);
    assert.match(legacyGloockHtml, /--vb-font:Gloock, serif/);
    assert.match(legacyGloockHtml, /option value="gloock-regular" selected/);
    S.items[0].data.font = 'inter-tight';
    const interTightHtml = VIEWS_HOME.home({}, HUBS);
    assert.match(interTightHtml, /--vb-font:&quot;Inter Tight&quot;, sans-serif/);
    assert.match(interTightHtml, /option value="inter-tight" selected/);
    S.items[0].data.font = 'sans';
    const legacySansHtml = VIEWS_HOME.home({}, HUBS);
    assert.match(legacySansHtml, /--vb-font:&quot;Inter Tight&quot;, sans-serif/);
    assert.match(legacySansHtml, /option value="inter-tight" selected/);
    S.items[0].data.font = 'hand';
    const legacyHandHtml = VIEWS_HOME.home({}, HUBS);
    assert.match(legacyHandHtml, /--vb-font:&quot;Caveat Brush&quot;, cursive/);
    assert.match(legacyHandHtml, /option value="caveat-brush" selected/);
    assert.match(html, /class="home-vb-content-text" style="text-align:right">/);
    assert.match(appCss, /\.home-vb-content-text \{[^}]*font: 400 clamp/);
    assert.doesNotMatch(appCss, /\.home-vb-content-quote \.home-vb-content-text, \.home-vb-content-affirmation \.home-vb-content-text \{ font-style: italic; \}/);
    assert.doesNotMatch(appCss, /\.home-vb-content\.home-vb-style-sticky \.home-vb-content-text \{ font-style: italic; \}/);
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
    assert.match(html, /class="home-vb-todo-tape" aria-hidden="true"/);
    assert.match(html, /<h3 class="home-vb-todo-title">Rotina semanal<\/h3>/);
    assert.match(html, /class="home-vb-todo-check"[^>]*aria-pressed="true"/);
    assert.match(html, /&lt;img src=x&gt;/);
    assert.doesNotMatch(html, /<li class="[^"]*"><button[^>]*><img src=x>/);
    assert.match(html, /data-form="home-vb-todo-add" data-id="home-vb-todo"/);
    assert.match(html, /data-action="home-vb-todo-color"[^>]*data-v="#FFE58F"[^>]*aria-pressed="true"/);
    assert.doesNotMatch(html, /home-vb-todo-custom-color|home-vb-todo-color-picker|home-vb-todo-color-hex/);
    assert.match(html, /data-action="home-vb-edit-item" data-id="home-vb-todo" aria-label="Editar lista"/);
    assert.match(html, /data-vb-handle="resize"/);
    assert.match(html, /data-vb-handle="rotate"/);

    S.ui.homeVbSelectedId = null;
    const unselectedHtml = VIEWS_HOME.home({}, HUBS);
    assert.doesNotMatch(unselectedHtml, /home-vb-todo-colors|data-action="home-vb-todo-color"/);
  } finally {
    S.items = originalItems;
    S.photos = originalPhotos;
    S.ui.homeVbSelectedId = originalSelected;
  }
});

test('vision board lets task control clicks reach delegated actions', () => {
  const boardClickGuard = moduleDocumentListeners.find(({ type, options }) => type === 'click' && options === true)?.listener;
  assert.equal(typeof boardClickGuard, 'function');
  let stopped = false;
  boardClickGuard({
    target: { closest: selector => selector === '[data-vb-todo-field]' ? {} : null },
    stopPropagation: () => { stopped = true; },
    preventDefault() {},
    stopImmediatePropagation() {},
  });
  assert.equal(stopped, false);
});

test('home vision board task list saves creation, additions, completion, color, and removal', async () => {
  const originalItems = S.items;
  const originalPhotos = S.photos;
  const originalSelected = S.ui.homeVbSelectedId;
  const originalDocument = globalThis.document;
  const originalSave = db.save;
  const savedRows = [];
  let nextId = 0;
  globalThis.document = { querySelector: () => ({ open: false }) };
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

    await FORMS['home-vb-todo-title-form']({
      dataset: { id: item.id },
      elements: { title: { value: 'Rotina' }, todoColor: { value: '#A1B2C3' } },
    });
    assert.equal(S.items[0].title, 'Rotina');
    assert.equal(S.items[0].data.todoColor, '#A1B2C3');

    await ACTIONS['home-vb-todo-toggle']({ dataset: { id: item.id, i: '0' } });
    assert.equal(S.items[0].data.todoItems[0].done, true);

    await ACTIONS['home-vb-todo-color']({ dataset: { id: item.id, v: '#FFE58F' } });
    assert.equal(S.items[0].data.todoColor, '#FFE58F');

    await ACTIONS['home-vb-todo-remove']({ dataset: { id: item.id, i: '0' } });
    assert.deepEqual(S.items[0].data.todoItems, []);
    assert.ok(savedRows.length >= 6);
  } finally {
    db.save = originalSave;
    S.items = originalItems;
    S.photos = originalPhotos;
    S.ui.homeVbSelectedId = originalSelected;
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
  }
});

test('vision board movement snaps to matching edges and equal gaps between blocks', () => {
  const aligned = snapVisionBoardRect(
    { left: 102, top: 20, width: 50, height: 30 },
    [{ left: 153, top: 20, width: 35, height: 30 }],
    { canvasWidth: 400, canvasHeight: 200 },
  );
  assert.equal(aligned.rect.left, 103);
  assert.ok(aligned.guides.some(guide => guide.type === 'align' && guide.axis === 'x' && guide.position === 153));

  const evenlySpaced = snapVisionBoardRect(
    { left: 131, top: 40, width: 36, height: 30 },
    [
      { left: 50, top: 40, width: 40, height: 30 },
      { left: 210, top: 40, width: 40, height: 30 },
    ],
    { canvasWidth: 400, canvasHeight: 200 },
  );
  assert.equal(evenlySpaced.rect.left, 132);
  assert.equal(evenlySpaced.guides.filter(guide => guide.type === 'gap' && guide.axis === 'x').length, 2);
  assert.ok(evenlySpaced.guides.filter(guide => guide.type === 'gap' && guide.axis === 'x').every(guide => guide.value === 42));

  const peerAligned = snapVisionBoardRect(
    { left: 112, top: 20, width: 50, height: 30 },
    [{ left: 153, top: 20, width: 50, height: 30 }],
    { canvasWidth: 400, canvasHeight: 200 },
  );
  assert.equal(peerAligned.rect.left, 103);
  assert.ok(peerAligned.guides.some(guide => guide.type === 'align' && guide.axis === 'x' && guide.position === 153));

  const canvasAligned = snapVisionBoardRect(
    { left: 149, top: 20, width: 100, height: 30 },
    [],
    { canvasWidth: 400, canvasHeight: 200 },
  );
  assert.equal(canvasAligned.rect.left, 150);
  assert.ok(canvasAligned.guides.some(guide => guide.type === 'align' && guide.axis === 'x' && guide.position === 200));

  const canvasEdgeAligned = snapVisionBoardRect(
    { left: 10, top: 20, width: 100, height: 30 },
    [],
    { canvasWidth: 400, canvasHeight: 200 },
  );
  assert.equal(canvasEdgeAligned.rect.left, 0);
  assert.ok(canvasEdgeAligned.guides.some(guide => guide.type === 'align' && guide.axis === 'x' && guide.position === 0));
});

test('vision board resize snaps to shared dimensions and neighboring edges', () => {
  const result = snapVisionBoardRect(
    { left: 20, top: 15, width: 57, height: 42 },
    [{ left: 100, top: 15, width: 60, height: 42 }],
    { mode: 'resize', canvasWidth: 400, canvasHeight: 200 },
  );
  assert.equal(result.rect.width, 60);
  assert.ok(result.guides.some(guide => guide.type === 'size' && guide.axis === 'x'));
});

test('layout snapping supports configurable grids, margins, and custom guides', () => {
  const outsideDefaultTolerance = snapVisionBoardRect(
    { left: 112, top: 20, width: 50, height: 30 },
    [{ left: 153, top: 20, width: 50, height: 30 }],
    { canvasWidth: 400, canvasHeight: 200, threshold: 6 },
  );
  assert.equal(outsideDefaultTolerance.rect.left, 112);

  const grid = snapVisionBoardRect(
    { left: 11, top: 24, width: 40, height: 30 },
    [],
    { canvasWidth: 200, canvasHeight: 120, threshold: 6, gridSize: 16, snapToGrid: true },
  );
  assert.equal(grid.rect.left, 12);
  assert.ok(grid.guides.some(guide => guide.type === 'grid' && guide.axis === 'x' && guide.position === 32));

  const margin = snapVisionBoardRect(
    { left: 11, top: 25, width: 40, height: 30 },
    [],
    { canvasWidth: 200, canvasHeight: 120, threshold: 6, margin: 16 },
  );
  assert.equal(margin.rect.left, 16);

  const custom = snapVisionBoardRect(
    { left: 94, top: 20, width: 20, height: 30 },
    [],
    { canvasWidth: 200, canvasHeight: 120, threshold: 6, customGuides: [{ axis: 'x', position: 100 }] },
  );
  assert.equal(custom.rect.left, 90);
  assert.ok(custom.guides.some(guide => guide.type === 'align' && guide.axis === 'x' && guide.position === 100));

  const columnResize = snapVisionBoardRect(
    { left: 16, top: 10, width: 74, height: 40 },
    [],
    { mode: 'resize', canvasWidth: 360, canvasHeight: 400, threshold: 6, customGuides: [{ axis: 'x', position: 96 }] },
  );
  assert.equal(columnResize.rect.width, 80);
  assert.equal(GUIDE_SNAP_DISTANCE, 12);
});

test('home layout editor exposes persisted smart-guide and layout controls', () => {
  assert.match(homeViewSource, /snapTolerance: 6/);
  assert.match(homeViewSource, /smartGuides: true/);
  assert.match(homeViewSource, /data-layout-toggle="\$\{key\}"/);
  assert.match(homeViewSource, /\['snapping', 'Encaixe'\]/);
  assert.match(homeViewSource, /data-layout-preference="grid"/);
  assert.match(homeViewSource, /data-layout-coordinate="width"/);
  assert.match(homeViewSource, /data-layout-tool="distribute-x"/);
  assert.match(homeViewSource, /ACTIONS\['home-layout-undo'\]/);
  assert.match(homeViewSource, /pointerEvent\?\.altKey/);
  assert.match(homeViewSource, /position \+= 10/);
  assert.match(homeViewSource, /position % 50 === 0/);
  assert.match(homeViewSource, /layout-coordinate-line-x/);
  assert.match(homeViewSource, /customGuides: \[\.\.\.preferences\.customGuides, \.\.\.columnGuides\]/);
  assert.match(appCss, /layout-column-gutter/);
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
    assert.doesNotMatch(html, /home-widget-move|data-clock-move/);
    assert.match(html, /<\/svg>\s*<\/div>\s*<button type="button" class="widget-resize home-widget-resize" data-clock-resize/);
    assert.doesNotMatch(html, /agenda-clock-card|Relógio <em>de hoje<\/em>|Abrir agenda/);
    assert.doesNotMatch(html, /day-clock-now-marker|data-clock-now-marker|day-clock-now-tick|data-clock-now-tick/);
    assert.match(html, /data-clock-time/);
    assert.match(html, /Consulta de hoje/);
    assert.match(html, /class="day-clock-hour" x="120" y="67">12h/);
    assert.match(html, /class="day-clock-hour" x="173" y="123">18h/);
    assert.match(html, /class="day-clock-hour" x="120" y="181">00h/);
    assert.match(html, /class="day-clock-hour" x="67" y="123">06h/);
    const clockDots = [...html.matchAll(/<circle class="day-clock-dot[^"]*"[^>]*r="([^"]+)"/g)];
    assert.equal(clockDots.length, 48);
    assert.ok(clockDots.every(([, radius]) => radius === '5'));
  } finally {
    S.items = originalItems;
  }
});

test('clock SVG keeps pointer capture for its drag and pinch gesture', () => {
  const pointerDown = homeViewSource.slice(
    homeViewSource.indexOf("svg.addEventListener('pointerdown'"),
    homeViewSource.indexOf("svg.addEventListener('pointermove'"),
  );
  assert.match(pointerDown, /event\.stopPropagation\(\)/);
});

test('clock message truncates inside its box and keeps the full tooltip', () => {
  assert.match(homeViewSource, /<foreignObject [^>]*width="124"[^>]*><div class="day-clock-message" data-clock-message/);
  assert.match(homeViewSource, /setAgendaClockMessage/);
  assert.ok(homeViewSource.includes("node.setAttribute('title', message)"));
  assert.match(appCss, /\.day-clock-message \{[^}]*white-space: nowrap;[^}]*overflow: hidden;[^}]*text-overflow: ellipsis;/);
});

test('home layout movement applies magnetic snapping to the board and clock', () => {
  assert.match(homeViewSource, /snapHomeLayoutPosition\(board, main,/);
  assert.match(homeViewSource, /snapHomeLayoutPosition\(clock, main,/);
});

test('vision board and clock load through shared layout properties and persistence', () => {
  assert.match(homeViewSource, /const id = 'visionBoard'/);
  assert.match(homeViewSource, /const id = 'dayClock'/);
  assert.match(homeViewSource, /homeLayoutControllers\.get\(id\)/);
  assert.match(homeViewSource, /saveSpecialHomeWidgetLayout\(id, state\)/);
  assert.match(homeViewSource, /homeWidgetLayouts\[id\] = \{ \.\.\.homeWidgetLayouts\[id\], \.\.\.state \}/);
  assert.match(homeViewSource, /const block = event\.target\.closest\('\.home-layout-widget, \.home-vb-widget, \.day-clock'\);\s*selectHomeLayoutWidget\(main, block, event\)/);
  assert.match(appCss, /\.hub\.is-editing-home-layout :is\(\.home-layout-widget, \.home-vb-widget, \.day-clock\)\.is-selected/);
});

test('horizontal layout ruler stays below the sticky topbar while scrolling', () => {
  assert.match(appCss, /\.layout-ruler-x \{ position: sticky; z-index: 1; top: 54px;/);
});

test('moved day clock has no card background, border, or shadow', () => {
  assert.match(appCss, /main\.hub \.day-clock\.card\.is-moved \{ background: transparent !important; border: 0 !important; box-shadow: none !important; \}/);
});

test('layout spacing labels are positioned over the measured gaps', () => {
  assert.match(appCss, /\.layout-gap \{ position: absolute; display: block; border-color: #E77BA5; color: #77394F; \}/);
  assert.match(homeViewSource, /if \(preferences\.spacing\) \{/);
});
