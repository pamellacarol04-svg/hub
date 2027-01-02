import { titleCaseNode } from './title-case.js';
import { clampSideWidth, readSideWidth, writeSideWidth } from './sidebar-resize.js';
// App shell: the sidebar notebook with every hub and the capture box, the top bar, the drawer and tab bar,
// search, quick capture, routing, uploads and pasting, keyboard shortcuts, sign-in and start-up.
import { db } from './data.js';
import { S, $, esc, icon, CURRENCIES, APP, ACTIONS, FORMS, BINDS, hooks, route, toast, modal, closeModal, openModal, modalShell, applyTheme, rerender, fail, today, fmtDay, sparkle, DEMO, demoGate, buyLink, firstName, DAYS_LONG, MONTHS, MONTHS_LONG, parseDay } from './core.js';
import { renderAuth, friendlyAuthError } from './views/auth.js?v=shift-login-window-v4';
import { addPhotos, PICK_HOOKS, img } from './photos.js';
import { items, byId, dget, openEditor, removeMemoryArchiveData, removeMindJournalData, removeMediaHubData, removeKnowledgeClipsData } from './kinds.js';
import { viewSettings } from './views/settings.js?v=custom-plan-categories';
import { viewGuide } from './views/guide.js?v=hub-guide2';
import { VIEWS_HOME, homeLayoutProfileSwitcher } from './views/home.js?v=home-widget-studio-v38';
import { VIEWS_VISION } from './views/vision.js?v=agenda-gantt9';
import { VIEWS_WORK } from './views/work.js?v=agenda-gantt9';
import { VIEWS_GROWTH } from './views/growth.js?v=tag-links-v2';
import { VIEWS_LIFE } from './views/life.js?v=wheelx-v1';
import { VIEWS_WORLD } from './views/world.js?v=journey7';
import { VIEWS_VAULT } from './views/mindvault.js?v=focus-restore-v1';
import { openQuick, capture, badge, hubHead } from './views/common.js?v=academic-stamp-v3';
import { saveSettings } from './ui.js';
import { HUBS, HUB_TABS } from './hubs.js?v=carxd-vault1';
import { viewEvents } from './views/events.js';
import { viewPasswords, clearVault } from './views/passwords.js?v=card-vault6';
import { folderTabs, vaultHead } from './views/common.js?v=knowledge-library-removed-v1';
import { viewDocuments, viewDocumentDetail } from './views/documents.js?v=addresses-v1';
import { processRecurringTransactions } from './hub.js';
import { completeWikilinkBrackets } from './wikilinks.js?v=selected-wikilink-wrap-v1';

export { HUBS };
const NAV_HUBS = HUBS.filter(([id]) => id !== 'vision');
const { knowledge: viewKnowledge, ...VIEWS_VAULT_PAGES } = VIEWS_VAULT;
const KNOWLEDGE_TAB_IDS = new Set(['estimate', 'network', 'tags', 'map']);
const VIEWS = {
  events: viewEvents,
  documents: r => {
    const cards = r.tab === 'cards';
    const protectedTab = cards || r.tab === 'passwords';
    const tabs = folderTabs('documents', HUB_TABS.documents, protectedTab ? r.tab : 'files');
    const documentsHeading = `<header class="nb-heading document-tab-heading"><div><svg class="spk tab-spark" viewBox="0 0 40 40" aria-hidden="true"><path d="M20 2c1.5 9 4.6 13.4 18 18-13.4 4.6-16.5 9-18 18-1.5-9-4.6-13.4-18-18 13.4-4.6 16.5-9 18-18z"></path></svg><span class="nb-stamp">${protectedTab ? 'Proteção' : 'Organização'}</span><h2><mark>${cards ? 'Cartões de crédito' : protectedTab ? 'Senhas' : 'Documentos'}</mark></h2><p>${cards ? 'Guarde os dados dos cartões com a mesma senha mestra da aba Senhas.' : protectedTab ? 'Registros secretos protegidos por senha mestra e criptografia neste dispositivo.' : 'Organize documentos e endereços, anexe comprovantes e acompanhe vencimentos.'}</p></div></header>`;
    if (r.parts[1]) return vaultHead() + tabs + documentsHeading + viewDocumentDetail(r.parts[1], '');
    return protectedTab ? viewPasswords(tabs, documentsHeading, cards) : viewDocuments(tabs, documentsHeading);
  },
  settings: viewSettings, guide: viewGuide, home: (r) => VIEWS_HOME.home(r),
  ...VIEWS_VISION, ...VIEWS_WORK, ...VIEWS_GROWTH, ...VIEWS_LIFE, ...VIEWS_WORLD, ...VIEWS_VAULT_PAGES,
  learn: (r) => `${hubHead(null, 'Seu segundo cérebro', 'Aprendizado <mark>Acadêmico</mark>', 'Cursos com grade curricular para acompanhar, flashcards que voltam antes de você esquecer, notas FAART, tempo de estudo e certificados conquistados.')}${KNOWLEDGE_TAB_IDS.has(r.tab) ? viewKnowledge(r) : VIEWS_GROWTH.learn(r)}`
};
const pageLabel = (r) => (HUBS.find(x => x[0] === r) || [, { settings: 'Configurações', guide: 'Guia' }[r] || APP])[1];
const known = (n) => Boolean(VIEWS[n]);

// ---------------------------------------------------------------------
// Loading
// ---------------------------------------------------------------------
async function loadData() {
  S.settings = { ...S.settings, ...(await db.loadSettings()) };
  const d = await db.loadAll(); S.items = d.items; S.photos = d.photos;
  const removedArchiveData = await removeMemoryArchiveData();
  const removedJournalData = await removeMindJournalData();
  const removedMediaData = await removeMediaHubData();
  const removedKnowledgeClips = await removeKnowledgeClipsData();
  if (removedArchiveData || removedJournalData || removedMediaData || removedKnowledgeClips) toast('Os dados das áreas removidas foram apagados.');
  applyTheme();
}
ACTIONS._reload = loadData;

/** The wordmark: a yellow sparkle on a tile and the name. */
const LOGO = '<span class="logo" aria-hidden="true"><svg class="spk" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 4c4 26 20 42 46 46-26 4-42 20-46 46-4-26-20-42-46-46 26-4 42-20 46-46Z"></path></svg></span>';
export const mark = () => `<span class="wordmark brand" aria-hidden="true"><img class="logo" src="logo-rounded.png" alt=""><b>${esc(APP)}</b></span>`;

// ---------------------------------------------------------------------
// The hub header: logo, folder-tab hub nav, search, quick capture
// ---------------------------------------------------------------------
function header(cur) {
  return `<header class="topbar">
    <button class="tb-btn side-open" data-action="side-toggle" aria-controls="side" aria-expanded="false" aria-label="Abrir barra lateral" title="Abrir barra lateral (Ctrl + \\)">${icon('sidebar')}</button>
    <a class="tb-brand" href="#/home" aria-label="Início">${mark()}</a>
    <nav class="crumbs" aria-label="Navegação">${cur !== 'home' ? `<a class="cr-home" href="#/home">${icon('house')}<span>Início</span></a><span class="cr-sep">/</span><span class="cr-here">${esc(pageLabel(cur))}</span>` : `<a class="cr-home cr-home-current" href="#/home" aria-current="page">${icon('house')}<span>Início</span></a>`}</nav>
    ${cur === 'home' ? homeLayoutProfileSwitcher() : ''}
    <div class="tb-tools">
      ${cur === "home" ? `<div class="topbar-home-actions"><button type="button" class="btn sm topbar-refresh" data-action="home-refresh">${icon('repeat')} Atualizar</button>${S.ui.editHomeLayout ? '' : '<button type="button" class="btn sm topbar-layout" data-action="home-layout-edit">Editar layout</button>'}<button type="button" class="btn sm topbar-layout topbar-studio" data-action="home-studio-toggle" aria-pressed="${Boolean(S.ui.homeStudioOpen)}">Widget Studio</button></div>` : `<button type="button" class="btn sm topbar-refresh" data-action="home-refresh">${icon('repeat')} Atualizar</button>`}
      <div class="search"><label class="sr-only" for="q">Pesquisar no HUB</label>${icon('search')}<input id="q" data-bind="search" placeholder="Pesquisar" autocomplete="off" value="${esc(S.ui.q || '')}"><div class="search-res" id="search-res" role="listbox" aria-label="Resultados da pesquisa"></div></div>
      <button class="tb-btn voice-start" data-action="voice-start" aria-label="Capturar por voz" title="Capturar por voz"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M9 22h6"/></svg></button>
      <button class="tb-btn" data-action="quick" data-v="note" aria-label="Captura rápida" title="Captura rápida (N)">${icon('plus')}</button>
      <a class="tb-btn" href="#/settings" aria-label="Configurações" ${cur === 'settings' ? 'aria-current="page"' : ''}>${icon('settings')}</a>
      <button class="tb-btn menu-btn" data-action="nav-open" aria-label="Todos os hubs">${icon('menu')}</button>
    </div></header>`;
}
/** The sidebar can be folded away on a laptop; the choice is remembered on this device. */
const sideKey = 'hub-side-collapsed';
function savedSideWidth() {
  return readSideWidth(localStorage, window.innerWidth);
}
function applySideWidth(width) {
  const next = clampSideWidth(width, window.innerWidth);
  document.documentElement.style.setProperty('--side', `${next}px`);
  return next;
}
function initSideResize() {
  const side = $('#side');
  const resizer = side?.querySelector('.side-resizer');
  if (!side || !resizer) return;
  resizer.onpointerdown = null;
  let dragging = false;
  let frame = 0;
  let pendingWidth = null;
  const finishResize = (event) => {
    if (!dragging) return;
    dragging = false;
    document.body.classList.remove('side-resizing');
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    if (pendingWidth !== null) applySideWidth(pendingWidth);
    pendingWidth = null;
    const width = clampSideWidth(parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--side')), window.innerWidth);
    writeSideWidth(localStorage, width);
    if (event?.pointerId !== undefined && resizer.hasPointerCapture?.(event.pointerId)) resizer.releasePointerCapture(event.pointerId);
  };
  resizer.addEventListener('pointerdown', (event) => {
    if (matchMedia('(max-width: 1100px)').matches || document.body.classList.contains('side-off')) return;
    if (event.button !== 0) return;
    event.preventDefault();
    dragging = true;
    document.body.classList.add('side-resizing');
    resizer.setPointerCapture?.(event.pointerId);
  });
  resizer.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    event.preventDefault();
    pendingWidth = event.clientX;
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (pendingWidth !== null) applySideWidth(pendingWidth);
    });
  });
  resizer.addEventListener('pointerup', finishResize);
  resizer.addEventListener('pointercancel', finishResize);
  resizer.addEventListener('lostpointercapture', () => {
    if (dragging) finishResize();
  });
}
const sideCollapsed = () => { try { return localStorage.getItem(sideKey) === '1'; } catch { return false; } };
function setSide(collapsed, store = true) {
  document.body.classList.toggle('side-off', collapsed);
  if (store) try { localStorage.setItem(sideKey, collapsed ? '1' : '0'); } catch { /* private mode: it just won't be remembered */ }
  document.querySelectorAll('[data-action="side-toggle"]').forEach(b => b.setAttribute('aria-expanded', String(!collapsed)));
  const side = $('#side'); if (side) side.inert = collapsed && matchMedia('(min-width: 1101px)').matches;
}
ACTIONS['side-toggle'] = () => { const c = !document.body.classList.contains('side-off'); setSide(c); (c ? $('.side-open') : $('.side-toggle'))?.focus(); };
/** The sidebar: the logo, a capture box (it lands in the inbox on Home), and each hub. */
const menuTexts = {
  pt: ['Idioma do menu', 'Automático', 'Moeda', 'Todas as páginas', 'Guia', 'Configurações', 'Prévia sem salvamento', 'Entrar ou criar conta'],
  en: ['Menu language', 'Automatic', 'Currency', 'All pages', 'Guide', 'Settings', 'Unsaved preview', 'Log in or sign up'],
  es: ['Idioma del menú', 'Automático', 'Moneda', 'Todas las páginas', 'Guía', 'Configuración', 'Vista previa sin guardar', 'Entrar o crear cuenta'],
};
const menuLabels = {
  pt: { plan: 'Planejamento', learn: 'Aprendizado' },
  en: {
    'events': 'Events', 'events.overview': 'Overview', 'events.checklist': 'Tasks and team', 'events.guests': 'Guests', 'events.seating': 'Rooms', 'events.budget': 'Budget', 'events.payments': 'Payments', 'events.vendors': 'Vendors', 'events.venue': 'Venue and menu', 'events.design': 'Mood board', 'events.schedule': 'Schedule', 'events.eventday': 'Event day', 'events.album': 'Memories',
    home: 'Home', plan: 'Planning', money: 'Finances', career: 'Career and business', learn: 'Learning', mind: 'Mental wellness', documents: 'Vault', travel: 'Travel and adventures',
    day: 'Daily', week: 'Weekly', month: 'Monthly calendar', flow: 'Income and expenses', subs: 'Subscriptions', debt: 'Debt payoff', worth: 'Net worth', wish: 'Wishlist', 'money.cards': 'Credit cards',
    projects: 'Projects', crm: 'Contacts', meetings: 'Meeting notes', portfolio: 'Portfolio and résumé', courses: 'Courses', certs: 'Certificates', study: 'Study time', estimate: 'Focus timer', 'learn.network': 'Notes', tags: 'Tags', 'learn.map': 'Knowledge map',
    therapy: 'Therapy notes', wheel: 'Wheel of Life', map: 'World map', memories: 'Memory map', trips: 'Trips', itinerary: 'Itinerary', tripTasks: 'Task board', lounge: 'VIP lounge', prompts: 'AI prompts', tripvault: 'Document vault',
  },
  es: {
    'events': 'Eventos', 'events.overview': 'Resumen', 'events.checklist': 'Tareas y equipo', 'events.guests': 'Invitados', 'events.seating': 'Habitaciones', 'events.budget': 'Presupuesto', 'events.payments': 'Pagos', 'events.vendors': 'Proveedores', 'events.venue': 'Lugar y menú', 'events.design': 'Inspiración', 'events.schedule': 'Programa', 'events.eventday': 'Día del evento', 'events.album': 'Recuerdos',
    home: 'Inicio', plan: 'Planificación', money: 'Finanzas', career: 'Carrera y negocios', learn: 'Aprendizaje', mind: 'Bienestar mental', documents: 'Caja fuerte', travel: 'Viajes y aventuras',
    day: 'Diario', week: 'Semanal', month: 'Calendario mensual', flow: 'Ingresos y gastos', subs: 'Suscripciones', debt: 'Pago de deudas', worth: 'Patrimonio neto', wish: 'Lista de deseos', 'money.cards': 'Tarjetas de crédito',
    projects: 'Proyectos', crm: 'Contactos', meetings: 'Notas de reuniones', portfolio: 'Portafolio y currículum', courses: 'Cursos', certs: 'Certificados', study: 'Tiempo de estudio', estimate: 'Temporizador de enfoque', 'learn.network': 'Notas', tags: 'Etiquetas', 'learn.map': 'Mapa de conocimiento',
    therapy: 'Notas de terapia', wheel: 'Rueda de la vida', map: 'Mapa mundial', memories: 'Mapa de recuerdos', trips: 'Viajes', itinerary: 'Itinerario', tripTasks: 'Tareas', lounge: 'Sala VIP', prompts: 'Prompts de IA', tripvault: 'Documentos de viaje',
  },
};
let menuPref = 'pt';
try { menuPref = localStorage.getItem('hub-menu-language') || 'pt'; } catch {}
function menuLang() {
  const code = menuPref === 'auto' ? navigator.language.split('-')[0] : menuPref;
  return ['en', 'es'].includes(code) ? code : 'pt';
}
function menuLabel(id, label, hub) {
  const words = menuLabels[menuLang()];
  return esc(words?.[hub + '.' + id] || words?.[id] || label);
}
function menuFooter(cur) {
  const [language, auto, currency, pages, guide, settings, status, login] = menuTexts[menuLang()];
  const options = (list, selected) => list.map(([key, name]) => `<option value="${key}" ${selected === key ? 'selected' : ''}>${esc(name)}</option>`).join('');
  return `<div class="side-foot" lang="${menuLang()}">
    <label class="side-pref">${icon('globe')}<span>${language}</span><select data-bind="menu-language">${options([['auto', auto], ['pt', 'Português'], ['en', 'English'], ['es', 'Español']], menuPref)}</select></label>
    <label class="side-pref">${icon('wallet')}<span>${currency}</span><select data-bind="menu-currency">${options(CURRENCIES.map(([code]) => [code, code]), S.settings.currency || 'USD')}</select></label>
    <details class="side-pages"><summary class="side-link">${icon('gridFour')}${pages}</summary>
      <div>${NAV_HUBS.map(([id, label]) => `<a href="#/${id}"><b>${menuLabel(id, label)}</b></a>${(HUB_TABS[id] || []).map(([tab, name]) => `<a href="#/${id}?tab=${tab}">${menuLabel(tab, name, id)}</a>`).join('')}`).join('')}</div>
    </details>
    <a href="#/guide" class="side-link" ${cur === 'guide' ? 'aria-current="page"' : ''}>${icon('tutorial')}<span>${guide}</span></a>
    <a href="#/settings" class="side-link" ${cur === 'settings' ? 'aria-current="page"' : ''}>${icon('settings')}<span>${settings}</span></a>
    ${db.mode === 'demo' ? `<small class="side-status">${status}</small><a class="side-login" href="${esc(location.pathname)}">${login}<span aria-hidden="true">›</span></a>` : ''}
  </div>`;
}
BINDS['menu-language'] = (t, type) => {
  if (type !== 'change') return;
  menuPref = t.value;
  try { localStorage.setItem('hub-menu-language', menuPref); } catch {}
  rerender();
};
BINDS['menu-currency'] = async (t, type) => {
  if (type !== 'change') return;
  await saveSettings({ currency: t.value });
  rerender();
};
const expandedHubs = new Set();
function hubNavigation(cur, prefix) {
  const activeTab = route().tab;
  return `<nav class="side-nav" aria-label="Hubs" lang="${menuLang()}">${NAV_HUBS.map(([id, label, ic]) => {
    const name = menuLabel(id, id === 'travel' ? 'Viagens' : id === 'mind' ? 'Bem-estar' : label);
    const tabs = HUB_TABS[id] || [];
    const open = expandedHubs.has(id);
    const target = prefix + '-pages-' + id;
    return `<div class="hub-group" data-hub="${id}">
      <div class="hub-row${cur === id ? ' is-current' : ''}">
        <a href="#/${id}" ${cur === id ? 'aria-current="page"' : ''}><span class="hub-badge">${icon(ic)}</span>${name}</a>
        ${tabs.length ? `<button type="button" data-action="hub-expand" data-id="${id}" aria-label="${name}" aria-controls="${target}" aria-expanded="${open}">${icon('down')}</button>` : ''}
      </div>
      ${tabs.length ? `<div class="hub-children" id="${target}" ${open ? '' : 'hidden'}>
        ${tabs.map(([tab, title]) => `<a href="#/${id}?tab=${tab}" ${cur === id && (activeTab || tabs[0][0]) === tab ? 'aria-current="page"' : ''}>${menuLabel(tab, title, id)}</a>`).join('')}
      </div>` : ''}
    </div>`;
  }).join('')}</nav>`;
}
ACTIONS['hub-expand'] = (button) => {
  const id = button.dataset.id;
  const open = !expandedHubs.has(id);
  if (open) expandedHubs.add(id);
  else expandedHubs.delete(id);
  for (const toggle of document.querySelectorAll('[data-action="hub-expand"]')) {
    if (toggle.dataset.id !== id) continue;
    toggle.setAttribute('aria-expanded', String(open));
    document.getElementById(toggle.getAttribute('aria-controls')).hidden = !open;
  }
};
function sidebar(cur) {
  return `<aside class="side" id="side" aria-label="Hubs">
    <div class="side-top"><a class="side-brand" href="#/home" aria-label="shift: início"><b>shift<span class="side-brand-dot">.</span></b>${LOGO}</a><small class="side-tag">${esc(firstName() ? `cérebro externo de ${firstName()}` : 'seu cérebro externo')}</small><button class="side-toggle" data-action="side-toggle" aria-controls="side" aria-expanded="true" aria-label="Recolher barra lateral" title="Recolher barra lateral (Ctrl + \\)">${icon('sidebar')}</button></div>
    <form class="side-dump dumpbox" data-form="side-dump" autocomplete="off"><label class="sr-only" for="side-dump">Capturar na caixa de entrada</label><input id="side-dump" name="t" maxlength="300" placeholder="Despeje aqui… (pressione D)"><button class="sd-go" aria-label="Adicionar à caixa de entrada">${icon('plus')}</button></form>
    ${hubNavigation(cur, 'side')}
    ${menuFooter(cur)}
  <div class="side-resizer" aria-hidden="true"></div>
  </aside>`;
}
FORMS['side-dump'] = async (f) => { const t = f.elements.t.value.trim(); if (!t) return; try { await capture(t); f.reset(); toast('In the inbox. Sort it on Home.'); rerender(); } catch (e) { fail(e); } };
function drawer(cur) {
  return `<div class="drawer" id="drawer" role="dialog" aria-label="Todos os hubs"><div class="dr-head">${mark()}<button class="icon-btn" data-action="nav-close" aria-label="Fechar">${icon('close')}</button></div>
        ${hubNavigation(cur, 'drawer')}
    ${menuFooter(cur)}</div><div class="scrim" data-action="nav-close"></div>`;
}
const tabStamps = {
  vision: { board: 'Inspiração', identity: 'Autoconhecimento', manifest: 'Conquistas' },
  plan: { day: 'Rotina', week: 'Prioridades', month: 'Agenda', gantt: 'Cronograma', dump: 'Ideias', twelve: 'Metas', okr: 'Resultados' },
  money: { flow: 'Fluxo de caixa', subs: 'Recorrências', debt: 'Quitação', worth: 'Balanço', wish: 'Objetivos', cards: 'Faturas' },
  career: { projects: 'Gestão', gantt: 'Cronograma', crm: 'Relacionamentos', meetings: 'Registros', portfolio: 'Trajetória' },
  learn: { courses: 'Formação', network: 'Ideias', tags: 'Organização' },
  mind: { therapy: 'Reflexões', wheel: 'Equilíbrio', cycle: 'Bem-estar' },
  travel: { overview: 'Meu destino', map: 'Exploração', memories: 'Fotografias', trips: 'Roteiros', itinerary: 'Agenda da viagem', tripTasks: 'Preparativos', lounge: 'Benefícios do grupo', prompts: 'Biblioteca', tripvault: 'Antes de viajar' },
  health: { train: 'Movimento', food: 'Nutrição', body: 'Medidas', gallery: 'Evolução' },
  kitchen: { recipes: 'Sabores', plan: 'Cardápio', grocery: 'Despensa' },
  house: { chores: 'Rotina', plants: 'Cultivo', inventory: 'Organização', vault: 'Documentos', rooms: 'Decoração' },
};

// Keep navigation labels and nested card headings free of decorative icons.
function decorateTabHeading(main, section) {
  const active = main.querySelector(':scope > .ftabs [aria-current="page"] span');
  const body = main.querySelector(':scope > .tab-body');
  if (!active || !body) return;
  if (section === 'travel' && body.querySelector(':scope > .journey')) return;
  const stamp = body.querySelector('.nb-heading .nb-stamp');
  if (stamp) {
    stamp.insertAdjacentHTML('beforebegin', sparkle('tab-spark'));
    return;
  }
  let heading = body.querySelector(':scope > h2');
  if (!heading) {
    heading = document.createElement('h2');
    heading.textContent = active.textContent;
    body.prepend(heading);
  }
  const tab = new URLSearchParams(active.closest('a').hash.split('?')[1]).get('tab');
  const label = tabStamps[section]?.[tab] || pageLabel(section);
  heading.classList.add('tab-page-title');
  if (section === 'events') {
    body.querySelector('.tab-page-stamp')?.remove();
    return;
  }
  heading.insertAdjacentHTML('beforebegin',
    `<div class="tab-page-stamp">${sparkle('tab-spark')}<span class="nb-stamp">${esc(label)}</span></div>`);
}

function renderShell() {
  const r = route();
  if (r.name === 'travel' && ['diary', 'bucket'].includes(r.tab)) { location.replace('#/travel?tab=map'); return; }
  if (r.name === 'passwords') { location.replace('#/documents?tab=passwords'); return; }
  if (r.name === 'focus') {
    location.hash = '#/learn?tab=estimate';
    return;
  }
  if (r.name === 'knowledge' || (r.name === 'learn' && ['inbox', 'swipe', 'library'].includes(r.tab))) {
    const params = new URLSearchParams(r.params);
    if (!params.has('tab') || ['inbox', 'swipe', 'library'].includes(params.get('tab'))) params.set('tab', 'map');
    params.delete('clip');
    params.delete('title');
    location.hash = `#/learn?${params}`;
    return;
  }
  const cur = known(r.name) ? r.name : 'home';
  document.body.classList.add('with-side'); document.body.classList.toggle('is-demo', db.mode === 'demo');
  const page = VIEWS[cur](r);
  $('#root').innerHTML = `
    ${db.mode === 'demo' ? `<div class="demo-band"><b>Prévia</b> · Experimente à vontade, mas nada será salvo. ${buyLink('demo-cta')}</div>` : ''}
    ${sidebar(cur)}<div class="main-col">${header(cur)}${drawer(cur)}
    <main id="main" class="hub page-${cur}${cur === 'documents' && r.parts[1] ? ' page-document-detail' : ''}">${page}</main></div>
    <nav class="tabbar" aria-label="Shortcuts">
      <a href="#/home" ${cur === 'home' ? 'aria-current="page"' : ''}>${icon('house')}<span>Início</span></a>
      <a href="#/plan" ${cur === 'plan' ? 'aria-current="page"' : ''}>${icon('target')}<span>Semana</span></a>
      <button class="fab" data-action="quick" data-v="note" aria-label="Captura rápida">${icon('plus')}</button>
      <a href="#/learn?tab=estimate" ${cur === 'learn' && r.tab === 'estimate' ? 'aria-current="page"' : ''}>${icon('timer')}<span>Foco</span></a>
      <button data-action="nav-open" ${['home', 'plan'].includes(cur) || (cur === 'learn' && r.tab === 'estimate') ? '' : 'aria-current="page"'}>${icon('menu')}<span>Hubs</span></button>
    </nav>`;
  decorateTabHeading($('#main'), cur);
  setSide(sideCollapsed(), false);
  const width = savedSideWidth();
  if (width) applySideWidth(width);
  initSideResize();
  document.title = `${cur === 'documents' && r.tab === 'cards' ? 'Cartões de crédito' : cur === 'documents' && r.tab === 'passwords' ? 'Senhas' : pageLabel(cur)} · ${APP}`;
  for (const fn of hooks.after) { try { fn(r); } catch (e) { console.error(e); } }
}
function render() {
  if (!S.session) return renderAuth();
  renderShell();
}
hooks.render = render;
hooks.rerender = () => {
  if (!S.session) return render();
  const y = window.scrollY; const active = document.activeElement; const navX = $('.hubnav')?.scrollLeft || 0;
  const key = active?.id || (active?.dataset?.action && `[data-action="${active.dataset.action}"]${active.dataset.id ? `[data-id="${CSS.escape(active.dataset.id)}"]` : ''}${active.dataset.v ? `[data-v="${CSS.escape(active.dataset.v)}"]` : ''}`);
  renderShell(); window.scrollTo(0, y); if ($('.hubnav')) $('.hubnav').scrollLeft = navX;
  if (key && !modal().open) { const el = active.id ? document.getElementById(active.id) : $(key); el?.focus({ preventScroll: true }); }
};
hooks.after.push(() => { const a = $('.hubnav [aria-current="page"]'); const n = $('.hubnav'); if (a && n && !n.dataset.scrolled) { n.scrollLeft = a.offsetLeft - n.clientWidth / 2 + a.clientWidth / 2; } });
hooks.after.push(() => {
  document.querySelectorAll('h1, h2, h3, h4, h5, h6, .ftab span, .home-studio-subtitle').forEach(titleCaseNode);
});

// ---------------------------------------------------------------------
// Search across every hub
// ---------------------------------------------------------------------
const SEARCH_KINDS = { document: 'Documento', task: 'Tarefa', project: 'Projeto', block: 'Reunião', meeting: 'Notas de reunião', capture: 'Caixa de entrada', vpin: 'Quadro de visão', value: 'Valor', antigoal: 'Antiobjetivo', manifest: 'Manifestação', objective: 'Objetivo', goal: 'Meta anual', sprint: 'Ano de 12 semanas', tactic: 'Tática', qreview: 'Revisão trimestral', txn: 'Finanças', sub: 'Assinatura', debt: 'Dívida', account: 'Conta', wish: 'Lista de desejos', contact: 'Contato', folio: 'Portfólio', role: 'Experiência', course: 'Curso', deck: 'Baralho', flash: 'Flashcard', cnote: 'Nota Cornell', cert: 'Certificado', lift: 'Musculação', cardio: 'Cardio', meal: 'Alimentação', trigger: 'Gatilho', therapy: 'Terapia', recipe: 'Receita', chore: 'Tarefa doméstica', plant: 'Planta', belonging: 'Inventário', warranty: 'Garantia', room: 'Ambiente', trip: 'Viagem', stop: 'Itinerário', bucket: 'Lista de desejos', tdiary: 'Registro de viagem', person: 'Pessoa', gift: 'Presente', event: 'Evento', conflict: 'Diário de conflitos', clip: 'Clipping', swipe: 'Arquivo inspirador', zettel: 'Nota', session: 'Foco', study: 'Estudo', waste: 'Perda de tempo', habit: 'Hábito' };
function searchResults(q) {
  const t = q.trim().toLowerCase(); if (t.length < 2) return [];
  return S.items.filter(x => SEARCH_KINDS[x.kind] && `${x.title} ${x.body || ''} ${dget(x, 'author') || ''} ${dget(x, 'company') || ''} ${dget(x, 'show') || ''} ${(dget(x, 'tags') || []).join(' ')}`.toLowerCase().includes(t)).slice(0, 10);
}
BINDS.search = (t, type) => {
  S.ui.q = t.value; const box = $('#search-res'); if (!box) return; const res = searchResults(t.value);
  box.innerHTML = res.map(x => `<button role="option" data-action="edit" data-id="${esc(x.id)}"><span class="tag">${esc(SEARCH_KINDS[x.kind])}</span><b>${esc(x.title || x.body?.slice(0, 40) || 'Untitled')}</b></button>`).join('') || (t.value.trim().length >= 2 ? '<p class="small muted">Nothing found.</p>' : '');
  box.classList.toggle('on', t.value.trim().length >= 2);
};
document.addEventListener('focusout', (e) => { if (e.target.id === 'q') setTimeout(() => $('#search-res')?.classList.remove('on'), 200); });

// ---------------------------------------------------------------------
// Global events
// ---------------------------------------------------------------------
ACTIONS['close-modal'] = () => closeModal();
ACTIONS['auth-view'] = (t) => { S.authView = t.dataset.v; S.authErr = ''; S.authMsg = ''; renderAuth(); };
ACTIONS['nav-open'] = () => { document.body.classList.add('nav-on'); $('#drawer')?.querySelector('a, button')?.focus(); };
ACTIONS['nav-close'] = () => document.body.classList.remove('nav-on');
ACTIONS['sign-out'] = async () => { clearVault(); await db.signOut?.(); Object.assign(S, { session: null, unlocked: false, authView: 'login', authErr: '', authMsg: '', items: [], photos: [] }); render(); };
BINDS['photo-pick'] = async (t, type) => {
  if (type !== 'change' || !t.files.length) return;
  const files = [...t.files]; t.value = '';
  const label = t.closest('label'); label?.classList.add('busy');
  try { if (t.dataset.hook) await PICK_HOOKS[t.dataset.hook]?.(files, t); else if (t.dataset.item) await addPhotos(t.dataset.item, files); } finally { label?.classList.remove('busy'); rerender(); }
};
// Paste a picture: into an open form, or onto the vision board / hyper-focus page.
document.addEventListener('paste', async (e) => {
  if (!S.unlocked) return; const files = [...(e.clipboardData?.files || [])].filter(f => /^image\//.test(f.type) || f.type === 'application/pdf'); if (!files.length) return;
  const edit = $('#modal input[data-bind="ed-files"]'); if (edit) { e.preventDefault(); const dt = new DataTransfer(); files.forEach(f => dt.items.add(f)); edit.files = dt.files; edit.dispatchEvent(new Event('change', { bubbles: true })); return; }
  if (modal().open || /INPUT|TEXTAREA/.test(document.activeElement?.tagName)) return;
  const r = route();
  const hook = r.name === 'home' ? 'vibe' : r.name === 'vision' ? 'vpin' : null;
  if (!hook) return;
  e.preventDefault(); await PICK_HOOKS[hook]?.(files); rerender();
});
document.addEventListener('dragover', (e) => { const z = e.target.closest?.('[data-drop]'); if (z && [...(e.dataTransfer?.types || [])].includes('Files')) { e.preventDefault(); z.classList.add('drag'); } });
document.addEventListener('dragleave', (e) => { e.target.closest?.('[data-drop]')?.classList.remove('drag'); });
document.addEventListener('drop', async (e) => {
  const z = e.target.closest?.('[data-drop]'); if (!z || ![...(e.dataTransfer?.types || [])].includes('Files')) return; e.preventDefault(); z.classList.remove('drag');
  const files = [...(e.dataTransfer?.files || [])].filter(f => /^image\//.test(f.type) || /\.(heic|heif)$/i.test(f.name) || f.type === 'application/pdf'); if (!files.length) return;
  if (DEMO && demoGate('photos')) return;
  if (z.dataset.hook) await PICK_HOOKS[z.dataset.hook]?.(files, z); else if (z.dataset.drop) await addPhotos(z.dataset.drop, files);
  rerender();
});
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-action]');
  if (e.target.closest('.drawer a')) document.body.classList.remove('nav-on');
  if (!t || !ACTIONS[t.dataset.action]) return;
  if (t.tagName !== 'A' && !(t.tagName === 'INPUT' && /checkbox|radio/.test(t.type))) e.preventDefault();
  ACTIONS[t.dataset.action](t, e);
});
for (const type of ['input', 'change']) document.addEventListener(type, (e) => { const b = e.target.dataset?.bind; if (b) BINDS[b]?.(e.target, type, e); });
document.addEventListener('beforeinput', completeWikilinkBrackets);
document.addEventListener('keydown', (e) => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('[role=button][data-action]') && !/BUTTON|A/.test(e.target.tagName)) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); return; }
  if (e.key === 'Escape') { if (document.body.classList.contains('nav-on')) { document.body.classList.remove('nav-on'); return; } }
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) || modal().open;
  if (S.unlocked && (e.ctrlKey || e.metaKey) && e.key === '\\') { e.preventDefault(); ACTIONS['side-toggle'](); return; }
  if (!S.unlocked || typing || e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === '/') { e.preventDefault(); $('#q')?.focus(); }
  else if (k === 'n') { e.preventDefault(); openQuick('note'); }
  else if (k === 'd' && $('#side-dump')) { e.preventDefault(); $('#side-dump').focus(); }
  else if (k === 'h') { e.preventDefault(); location.hash = '#/home'; }
  else if (k === 'p') { e.preventDefault(); location.hash = '#/plan'; }
  else if (k === 'f') { e.preventDefault(); location.hash = '#/learn?tab=estimate'; }
  else if (/^[0-9]$/.test(k)) { const h = HUBS[Number(k)]; if (h) { e.preventDefault(); location.hash = '#/' + h[0]; } }
});
modal().addEventListener('close', () => { const m = modal(); if (m.open) return; /* something new was opened straight after closing: keep it */ m.innerHTML = ''; const fn = m._onClose; m._onClose = null; fn?.(); });
modal().addEventListener('click', (e) => { if (e.target === modal()) closeModal(); });

document.addEventListener('submit', async (e) => {
  const f = e.target; const kind = f.dataset.form; if (!kind) return;
  e.preventDefault();
  if (FORMS[kind]) { const b = f.querySelector('button:not([type="button"])'); if (b?.disabled) return; if (b) b.disabled = true; try { await FORMS[kind](f, e); } finally { if (b?.isConnected) b.disabled = false; } return; }
  const v = (n) => f.elements[n]?.value.trim();
  const busy = (on) => { const b = f.querySelector('button:not([type="button"])'); if (b) b.disabled = on; };
  S.authErr = ''; S.authMsg = ''; busy(true);
  if (f.elements.email) S.authEmail = v('email');
  try {
    if (kind === 'login') { await db.signIn(v('email'), f.elements.password.value); return; }
    if (kind === 'forgot') { await db.sendReset(v('email')); S.authMsg = 'If that email has an account, a reset link is on its way.'; renderAuth(); return; }
    if (kind === 'resend') { await db.resendConfirm(v('email')); S.needConfirm = false; S.authView = 'login'; S.authMsg = 'If that email is waiting to be confirmed, a new link is on its way. Check spam too, then open it on this device.'; renderAuth(); return; }
    if (kind === 'newpass') { await db.updatePassword(f.elements.password.value); S.authView = 'login'; toast('Password saved'); await afterLogin(); return; }
  } catch (err) { busy(false); S.authErr = friendlyAuthError(err.message); renderAuth(); }
});
// ---------------------------------------------------------------------
// Start-up
// ---------------------------------------------------------------------
async function afterLogin() {
  S.me = S.session?.user?.id || null; db.me = S.me;
  S.unlocked = await db.owns();
  if (S.unlocked) {
    await loadData();
    render();
    try { if (await processRecurringTransactions()) rerender(); } catch (e) { fail(e); }
    return;
  }
  render();
}
window.addEventListener('hashchange', () => { clearVault(); closeModal(); document.body.classList.remove('nav-on'); if (S.session && S.unlocked) { renderShell(); window.scrollTo(0, 0); } });
(async function start() {
  try {
    await db.init();
    if (db.mode === 'cloud') {
      db.onAuthChange(async (event, session) => {
        if (event === 'PASSWORD_RECOVERY') { S.session = null; S.authView = 'reset'; renderAuth(); S.session = session; return; }
        if (event === 'SIGNED_IN' && !S.session) { S.session = session; await afterLogin(); }
        if (event === 'SIGNED_OUT') { clearVault(); S.session = null; S.unlocked = false; render(); }
        if (event === 'TOKEN_REFRESHED') S.session = session;
      });
    }
    // A confirmation or reset link that expired (or was already used) comes back with an error in the address.
    { const hp = new URLSearchParams(location.hash.replace(/^#\/?/, '')); const qp = new URLSearchParams(location.search);
      const code = hp.get('error_code') || qp.get('error_code'); const desc = hp.get('error_description') || qp.get('error_description');
      if (code || desc) { history.replaceState(null, '', location.pathname); S.authView = 'resend'; S.authErr = /expired|invalid/i.test(`${code} ${desc}`) ? 'That link has expired or was already used. Enter your email and we’ll send you a fresh one.' : `That link didn’t work${desc ? ` (${desc.replace(/\+/g, ' ')})` : ''}. Enter your email and we’ll send you a fresh one.`; } }
    S.session = await db.session();
    if (S.session && S.authView !== 'reset') await afterLogin(); else if (!S.session) render();
  } catch (e) {
    console.error(e);
    $('#root').innerHTML = `<div class="auth-form" style="min-height:100vh"><div class="auth-card"><h2>${esc(APP)} couldn’t start</h2>
      <p class="small">Check your internet connection and refresh the page. If it keeps happening, the app’s settings may be incomplete.</p>
      <button class="btn solid" onclick="location.reload()">Refresh</button></div></div>`;
  }
})();
export { sparkle, items, today, fmtDay, byId, openEditor };

// Preview mode: picking files (photos, PDFs, backups) is for owners.
document.addEventListener('click', (e) => { const f = e.target.closest?.('input[type=file]'); if (f && DEMO && demoGate(/json/.test(f.accept || '') ? 'restore' : 'photos')) e.preventDefault(); }, true);


// The trip cards sit below the itinerary, after the shell's scroll reset.
window.addEventListener('hashchange', () => {
  const r = route();
  if (r.name !== 'travel' || r.tab !== 'trips') return;
  const section = r.params.get('section');
  if (section === 'budget' || section === 'packing') {
    document.getElementById('trip-' + section)?.scrollIntoView({block:'center'});
  }
});
