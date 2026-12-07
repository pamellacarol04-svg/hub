import { S, esc, ACTIONS, FORMS, rerender, fail, toast, uid } from '../core.js';
import { D, saveData } from './common.js?v=knowledge-library-removed-v1';

export const HOME_WIDGET_CATALOG = Object.freeze([
  { id: 'greeting', label: 'Saudação', category: 'essentials', selector: '.greet', description: 'Data, cumprimento e mensagem de boas-vindas.', availability: 'available' },
  { id: 'shortcuts', label: 'Atalhos', category: 'essentials', selector: '.home-acts', description: 'Captura rápida de notas, tarefas, compromissos e dinheiro.', availability: 'available' },
  { id: 'focus', label: 'Foco de hoje', category: 'essentials', selector: '.focus-card', description: 'Resumo das reuniões e prioridades de hoje.', availability: 'available' },
  { id: 'meetings', label: 'Reuniões e blocos', category: 'essentials', selector: '.focus-cols > .fc:nth-child(1)', description: 'Compromissos de hoje vindos da agenda existente.', availability: 'available' },
  { id: 'top3', label: 'Top 3', category: 'essentials', selector: '.focus-cols > .fc:nth-child(2)', description: 'Até três tarefas prioritárias de hoje.', availability: 'available' },
  { id: 'planners', label: 'Planejadores', category: 'essentials', selector: '.planners-blk', description: 'Acesso aos planejadores diário, semanal e mensal.', availability: 'available' },
  { id: 'daily', label: 'Hoje', category: 'essentials', selector: '.pcard[href="#/plan?tab=day"]', description: 'Atalho para o planejador diário.', availability: 'available' },
  { id: 'weekly', label: 'Esta semana', category: 'essentials', selector: '.pcard[href="#/plan?tab=week"]', description: 'Atalho para o planejador semanal.', availability: 'available' },
  { id: 'monthly', label: 'Este mês', category: 'essentials', selector: '.pcard[href="#/plan?tab=month"]', description: 'Atalho para o planejador mensal.', availability: 'available' },
  { id: 'inbox', label: 'Caixa de entrada', category: 'essentials', selector: '.inbox-card', description: 'Capturas ainda não organizadas.', availability: 'available' },
  { id: 'money', label: 'Dinheiro deste mês', category: 'life', selector: '.money-card', description: 'Entradas, gastos e transações do mês atual.', availability: 'available' },
  { id: 'calendar', label: 'Calendário', category: 'essentials', selector: '.w-cal', description: 'Calendário do mês com acesso ao planejador diário.', availability: 'available' },
  { id: 'vision-board', label: 'Quadro de visão', category: 'decor', selector: '.home-vb-widget', description: 'Quadro visual existente com imagens, afirmações e cartões.', availability: 'available' },
  { id: 'day-clock', label: 'Relógio do dia', category: 'essentials', selector: '.day-clock', description: 'Relógio de 24 horas com os compromissos de hoje.', availability: 'available' },
  { id: 'weather', label: 'Clima', category: 'life', selector: null, description: 'Planejado; ainda não há integração de clima no Home.', availability: 'planned' },
  { id: 'academic-progress', label: 'Progresso acadêmico', category: 'academic', selector: null, description: 'Planejado; não conectado aos dados acadêmicos no Home.', availability: 'planned' },
  { id: 'career-pipeline', label: 'Pipeline de carreira', category: 'career', selector: null, description: 'Planejado; não conectado aos dados de carreira no Home.', availability: 'planned' },
]);

export const HOME_STUDIO_PRESETS = Object.freeze([
  { id: 'paper', label: 'Papel' },
  { id: 'minimal', label: 'Minimalista' },
  { id: 'pastel', label: 'Pastel' },
  { id: 'editorial', label: 'Editorial' },
  { id: 'botanical', label: 'Botânico' },
  { id: 'midnight', label: 'Meia-noite' },
  { id: 'ocean', label: 'Oceano' },
  { id: 'sunshine', label: 'Sol' },
  { id: 'rose', label: 'Rosa' },
  { id: 'monochrome', label: 'Monocromático' },
  { id: 'my-style', label: 'Meu Estilo' },
]);

const CUSTOM_TYPES = new Set(['note', 'quote', 'checklist', 'links']);
const PRESET_IDS = new Set(HOME_STUDIO_PRESETS.map(({ id }) => id));
const MAX_TITLE = 120;
const MAX_TEXT = 4000;
const MAX_ITEMS = 50;

export function normalizeHomeStudioType(type) {
  return CUSTOM_TYPES.has(String(type || '').toLowerCase()) ? String(type).toLowerCase() : 'note';
}

export function normalizeHomeStudioPreset(preset) {
  return PRESET_IDS.has(String(preset || '')) ? String(preset) : 'paper';
}

export function safeHomeStudioHref(value) {
  const href = String(value ?? '').trim();
  if (!href || /[\u0000-\u0020\\]/.test(href)) return '';
  if (href.startsWith('#')) return href;
  try {
    const url = new URL(href);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}

const cleanText = (value, max = MAX_TEXT) => String(value ?? '').slice(0, max);
const cleanList = (items) => (Array.isArray(items) ? items : []).slice(0, MAX_ITEMS);

export function normalizeHomeStudioWidget(widget = {}) {
  const source = widget && typeof widget === 'object' && !Array.isArray(widget) ? widget : {};
  const type = normalizeHomeStudioType(source.type);
  const normalized = {
    id: cleanText(source.id || uid(), 80),
    type,
    title: cleanText(source.title || (type === 'quote' ? 'Citação' : type === 'checklist' ? 'Lista' : type === 'links' ? 'Links' : 'Nota'), MAX_TITLE),
    preset: normalizeHomeStudioPreset(source.preset ?? currentPreset()),
  };
  if (type === 'checklist') {
    normalized.items = cleanList(source.items).map((item) => ({
      text: cleanText(typeof item === 'string' ? item : item?.text),
      done: Boolean(typeof item === 'object' && item?.done),
    })).filter((item) => item.text.trim());
  } else if (type === 'links') {
    normalized.links = cleanList(source.links).map((item) => ({
      label: cleanText(typeof item === 'string' ? item : item?.label, 300),
      href: safeHomeStudioHref(typeof item === 'object' ? item?.href : ''),
    })).filter((item) => item.label.trim() || item.href);
  } else {
    normalized.body = cleanText(source.body);
    if (type === 'quote') normalized.byline = cleanText(source.byline, 200);
  }
  return normalized;
}

const textLines = (value) => esc(value).replace(/\r?\n/g, '<br>');

function renderWidget(widget) {
  const item = normalizeHomeStudioWidget(widget);
  const title = esc(item.title);
  let content = '';
  if (item.type === 'checklist') {
    content = item.items.length
      ? `<ul class="home-studio-checklist">${item.items.map((row, index) => `<li><button type="button" data-action="home-studio-check-toggle" data-id="${esc(item.id)}" data-index="${index}" aria-pressed="${row.done}" aria-label="${row.done ? 'Desmarcar' : 'Marcar'}: ${esc(row.text)}">${row.done ? '✓' : '○'}</button><span>${esc(row.text)}</span></li>`).join('')}</ul>`
      : '<p class="home-studio-empty">Esta lista ainda está vazia.</p>';
  } else if (item.type === 'links') {
    content = item.links.length
      ? `<ul class="home-studio-links">${item.links.map((link) => {
        const href = safeHomeStudioHref(link.href);
        return `<li>${href ? `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(link.label || href)}</a>` : `<span>${esc(link.label || 'Link indisponível')}</span>`}</li>`;
      }).join('')}</ul>`
      : '<p class="home-studio-empty">Adicione um link para começar.</p>';
  } else {
    content = item.body ? `<p>${textLines(item.body)}</p>` : '<p class="home-studio-empty">Adicione seu texto no Widget Studio.</p>';
    if (item.type === 'quote' && item.byline) content += `<footer>${esc(item.byline)}</footer>`;
  }
  return `<article class="home-studio-widget home-studio-${item.type}" data-home-studio-widget="${esc(item.id)}" data-home-studio-preset="${item.preset}"><h2>${title}</h2>${content}</article>`;
}

export function renderHomeStudioWidgets() {
  const widgets = Array.isArray(D().homeStudioWidgets) ? D().homeStudioWidgets : [];
  return widgets.map(renderWidget).join('');
}

const selectedId = (main, explicit) => {
  const id = explicit
    || S.ui.homeStudioSelectedWidgetId
    || S.ui.homeLayoutSelectedId
    || main?.querySelector?.('.home-layout-widget.is-selected, .home-vb-widget.is-selected, .day-clock.is-selected')?.dataset?.homeLayoutId
    || null;
  return ({ top: 'top3', dayClock: 'day-clock', homeVisionBoard: 'vision-board' })[id] || id;
};

const customWidgets = () => (Array.isArray(D().homeStudioWidgets) ? D().homeStudioWidgets : []).map(normalizeHomeStudioWidget);
const selectedWidget = (id) => customWidgets().find((widget) => widget.id === id);
const catalogEntry = (id) => HOME_WIDGET_CATALOG.find((widget) => widget.id === id);
const currentPreset = () => normalizeHomeStudioPreset(D().homeStudioAppearance?.preset);

function renderCatalog() {
  const query = String(S.ui.homeStudioSearch || '').trim().toLowerCase();
  const category = S.ui.homeStudioCategory || 'all';
  const list = HOME_WIDGET_CATALOG.filter((widget) => (category === 'all' || widget.category === category)
    && (!query || `${widget.label} ${widget.description} ${widget.category}`.toLowerCase().includes(query)));
  const custom = customWidgets().filter((widget) => !query || `${widget.title} ${widget.type}`.toLowerCase().includes(query));
  const entryMarkup = (widget) => `<li><button type="button" class="home-studio-catalog-item" data-action="home-studio-select" data-id="${esc(widget.id)}" aria-pressed="${S.ui.homeStudioSelectedWidgetId === widget.id}"><b>${esc(widget.label)}</b><small>${esc(widget.description)}</small><span>${widget.availability === 'available' ? 'Disponível' : 'Planejado'}</span></button></li>`;
  return `<section aria-labelledby="home-studio-catalog-title"><h3 id="home-studio-catalog-title">Catálogo</h3>${list.length ? `<ul class="home-studio-catalog">${list.map(entryMarkup).join('')}</ul>` : '<p>Nenhum componente corresponde à busca.</p>'}
    <h3>Meus widgets</h3>${custom.length ? `<ul class="home-studio-catalog">${custom.map((widget) => entryMarkup({ ...widget, label: widget.title, description: `Widget personalizado · ${widget.type}`, availability: 'available' })).join('')}</ul>` : '<p>Seus widgets personalizados aparecerão aqui.</p>'}
  </section>`;
}

function renderEditor(id) {
  const widget = selectedWidget(id);
  if (widget) {
    if (!S.ui.homeStudioEditing) {
      return `<section class="home-studio-editor" aria-labelledby="home-studio-editor-title"><h3 id="home-studio-editor-title">${esc(widget.title)}</h3>${renderWidget(widget)}
        <div class="home-studio-tools"><button type="button" class="btn solid" data-action="home-studio-edit" data-id="${esc(widget.id)}">Editar</button><button type="button" class="btn" data-action="home-studio-duplicate" data-id="${esc(widget.id)}">Duplicar</button><button type="button" class="btn" data-action="home-studio-delete" data-id="${esc(widget.id)}">Excluir</button></div>
      </section>`;
    }
    const body = widget.type === 'checklist'
      ? widget.items.map((item) => `${item.done ? '[x] ' : '[ ] '}${item.text}`).join('\n')
      : widget.type === 'links'
        ? widget.links.map((link) => `${link.label} | ${link.href}`).join('\n')
        : widget.body;
    return `<section class="home-studio-editor" aria-labelledby="home-studio-editor-title"><h3 id="home-studio-editor-title">Editar widget</h3>
      <form data-form="home-studio-save" data-id="${esc(widget.id)}">
        <label>Título<input class="input" name="title" maxlength="${MAX_TITLE}" value="${esc(widget.title)}" required></label>
        <label>${widget.type === 'checklist' ? 'Itens (um por linha)' : widget.type === 'links' ? 'Links (rótulo | URL, um por linha)' : 'Texto'}<textarea class="input" name="body" maxlength="${MAX_TEXT}" rows="5"${widget.type === 'links' ? ' placeholder="Ex.: Aula 1 | https://exemplo.com"' : ''}>${esc(body)}</textarea></label>
        ${widget.type === 'quote' ? `<label>Autoria<input class="input" name="byline" maxlength="200" value="${esc(widget.byline || '')}"></label>` : ''}
        <button type="button" class="btn solid" data-action="home-studio-save" data-id="${esc(widget.id)}">Salvar widget</button>
      </form>
      <div class="home-studio-tools"><button type="button" class="btn" data-action="home-studio-duplicate" data-id="${esc(widget.id)}">Duplicar</button><button type="button" class="btn" data-action="home-studio-delete" data-id="${esc(widget.id)}">Excluir</button></div>
    </section>`;
  }
  const builtIn = catalogEntry(id);
  if (builtIn) {
    const available = builtIn.availability === 'available';
    return `<section class="home-studio-editor" aria-labelledby="home-studio-editor-title"><h3 id="home-studio-editor-title">${esc(builtIn.label)}</h3><p>${esc(builtIn.description)}</p>
      <p>${available ? 'Componente existente do Home. O Studio não altera seus dados nem sua implementação.' : 'Este componente está planejado e ainda não está integrado.'}</p>
      ${available ? `<button type="button" class="btn" data-action="home-studio-restore" data-id="${esc(builtIn.id)}">Restaurar aparência</button>` : ''}
    </section>`;
  }
  return `<section class="home-studio-editor"><p>Selecione um componente ou crie um widget personalizado.</p></section>`;
}

export function renderHomeStudioPanel(options = {}) {
  const id = selectedId(options.main, options.selectedWidgetId);
  const categories = [['all', 'Todos'], ['essentials', 'Essenciais'], ['academic', 'Acadêmico'], ['career', 'Carreira'], ['life', 'Vida'], ['decor', 'Decoração']];
  const activeCategory = S.ui.homeStudioCategory || 'all';
  const preset = currentPreset();
  return `<section class="home-studio-panel" aria-labelledby="home-studio-title" data-home-studio-preset="${preset}">
    <header><div><p class="label">Personalização do Home</p><h2 id="home-studio-title">Widget Studio</h2></div><button type="button" class="icon-btn" data-action="home-studio-close" aria-label="Fechar Widget Studio">×</button></header>
    <form class="home-studio-search" data-form="home-studio-search"><label>Buscar widgets<input class="input" name="query" type="search" value="${esc(S.ui.homeStudioSearch || '')}" placeholder="Ex.: calendário"></label><button type="button" class="btn" data-action="home-studio-search">Buscar</button></form>
    <div class="home-studio-filters" role="group" aria-label="Filtrar por categoria">${categories.map(([value, label]) => `<button type="button" data-action="home-studio-filter" data-category="${value}" aria-pressed="${activeCategory === value}">${label}</button>`).join('')}</div>
    <div class="home-studio-columns">${renderCatalog()}${renderEditor(id)}</div>
    <section class="home-studio-appearance" aria-labelledby="home-studio-appearance-title"><h3 id="home-studio-appearance-title">Aparência</h3><div role="group" aria-label="Predefinição visual">${HOME_STUDIO_PRESETS.map(({ id: presetId, label }) => `<button type="button" class="btn" data-action="home-studio-preset" data-preset="${presetId}" aria-pressed="${preset === presetId}">${label}</button>`).join('')}</div><button type="button" class="btn" data-action="home-studio-restore">Restaurar aparência padrão</button></section>
    <section class="home-studio-create" aria-label="Criar widget personalizado"><h3>Novo widget</h3>${['note', 'quote', 'checklist', 'links'].map((type) => `<button type="button" class="btn" data-action="home-studio-add" data-type="${type}">Adicionar ${type === 'note' ? 'nota' : type === 'quote' ? 'citação' : type === 'checklist' ? 'lista' : 'coleção de links'}</button>`).join('')}</section>
  </section>`;
}

async function persistWidgets(widgets) {
  await saveData({ homeStudioWidgets: widgets.map(normalizeHomeStudioWidget) });
}

function readWidgetForm(form, existing) {
  const title = String(form.elements.title?.value || '').trim().slice(0, MAX_TITLE);
  const rawBody = String(form.elements.body?.value || '').slice(0, MAX_TEXT);
  if (!title) throw new Error('Dê um título ao widget antes de salvar.');
  const widget = { ...existing, title };
  if (existing.type === 'checklist') {
    widget.items = rawBody.split(/\r?\n/).map((line) => {
      const match = line.match(/^\s*\[(x| )\]\s*(.*)$/i);
      return { text: (match ? match[2] : line).trim(), done: Boolean(match && match[1].toLowerCase() === 'x') };
    }).filter((item) => item.text).slice(0, MAX_ITEMS);
  } else if (existing.type === 'links') {
    const links = rawBody.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).slice(0, MAX_ITEMS).map((line) => {
      const split = line.indexOf('|');
      const label = (split < 0 ? line : line.slice(0, split)).trim();
      const href = safeHomeStudioHref(split < 0 ? line : line.slice(split + 1).trim());
      if (!href) throw new Error(`URL não permitida: ${split < 0 ? line : line.slice(split + 1).trim()}. Use http, https ou um link interno com #.`);
      return { label: label || href, href };
    });
    widget.links = links;
  } else {
    widget.body = rawBody;
    if (existing.type === 'quote') widget.byline = String(form.elements.byline?.value || '').slice(0, 200);
  }
  return normalizeHomeStudioWidget(widget);
}

async function saveSelectedWidget(form, id) {
  const widgets = customWidgets();
  const index = widgets.findIndex((widget) => widget.id === (id || form?.dataset?.id));
  if (index < 0) throw new Error('O widget selecionado não existe mais.');
  widgets[index] = readWidgetForm(form, widgets[index]);
  await persistWidgets(widgets);
  S.ui.homeStudioSelectedWidgetId = widgets[index].id;
  S.ui.homeStudioEditing = false;
  toast('Widget salvo.');
  rerender();
}

ACTIONS['home-studio-open'] = () => {
  if (!S.ui.homeStudioSelectedWidgetId && !S.ui.homeLayoutSelectedId) S.ui.homeStudioSelectedWidgetId = 'greeting';
  S.ui.homeStudioOpen = true;
  rerender();
};
ACTIONS['home-studio-toggle'] = () => {
  const opening = !S.ui.homeStudioOpen;
  if (opening && !S.ui.homeStudioSelectedWidgetId && !S.ui.homeLayoutSelectedId) S.ui.homeStudioSelectedWidgetId = 'greeting';
  S.ui.homeStudioOpen = opening;
  rerender();
};
ACTIONS['home-studio-close'] = () => {
  S.ui.homeStudioOpen = false;
  rerender();
};
ACTIONS['home-studio-select'] = (button) => {
  S.ui.homeStudioSelectedWidgetId = button.dataset.id || null;
  S.ui.homeStudioEditing = false;
  rerender();
};
ACTIONS['home-studio-search'] = (button) => {
  const form = button.closest?.('form');
  S.ui.homeStudioSearch = String(button.dataset.query ?? form?.elements?.query?.value ?? '').trim();
  S.ui.homeStudioCategory = button.dataset.category || S.ui.homeStudioCategory || 'all';
  rerender();
};
ACTIONS['home-studio-filter'] = (button) => {
  S.ui.homeStudioCategory = button.dataset.category || 'all';
  rerender();
};
ACTIONS['home-studio-add'] = async (button) => {
  try {
    const type = normalizeHomeStudioType(button.dataset.type);
    const widget = normalizeHomeStudioWidget({ id: uid(), type });
    await persistWidgets([...customWidgets(), widget]);
    S.ui.homeStudioSelectedWidgetId = widget.id;
    S.ui.homeStudioOpen = true;
    S.ui.homeStudioEditing = true;
    toast('Widget personalizado adicionado.');
    rerender();
  } catch (error) { fail(error); }
};
ACTIONS['home-studio-edit'] = (button) => {
  S.ui.homeStudioSelectedWidgetId = button.dataset.id || null;
  S.ui.homeStudioEditing = true;
  rerender();
};
ACTIONS['home-studio-save'] = async (button) => {
  const form = button.closest?.('form');
  try {
    if (!form) throw new Error('Não foi possível encontrar o formulário do widget.');
    await saveSelectedWidget(form, button.dataset.id);
  } catch (error) { fail(error); }
};
FORMS['home-studio-save'] = async (form) => {
  try { await saveSelectedWidget(form, form.dataset.id); } catch (error) { fail(error); }
};
ACTIONS['home-studio-duplicate'] = async (button) => {
  try {
    const original = selectedWidget(button.dataset.id);
    if (!original) throw new Error('Selecione um widget personalizado válido para duplicar.');
    const duplicate = normalizeHomeStudioWidget({ ...original, id: uid(), title: `${original.title} (cópia)`.slice(0, MAX_TITLE) });
    await persistWidgets([...customWidgets(), duplicate]);
    S.ui.homeStudioSelectedWidgetId = duplicate.id;
    S.ui.homeStudioEditing = true;
    toast('Widget duplicado.');
    rerender();
  } catch (error) { fail(error); }
};
ACTIONS['home-studio-delete'] = async (button) => {
  try {
    const widgets = customWidgets();
    const next = widgets.filter((widget) => widget.id !== button.dataset.id);
    if (next.length === widgets.length) throw new Error('O widget selecionado não existe mais.');
    await persistWidgets(next);
    S.ui.homeStudioSelectedWidgetId = null;
    toast('Widget excluído.');
    rerender();
  } catch (error) { fail(error); }
};
ACTIONS['home-studio-restore'] = async (button = {}) => {
  try {
    const appearance = { ...(D().homeStudioAppearance || {}) };
    if (button.dataset?.id) {
      const widgets = { ...(appearance.widgets || {}) };
      delete widgets[button.dataset.id];
      appearance.widgets = widgets;
    } else {
      appearance.preset = 'paper';
      appearance.widgets = {};
    }
    await saveData(button.dataset?.id
      ? { homeStudioAppearance: appearance }
      : { homeStudioAppearance: appearance, homeStudioWidgets: customWidgets().map((widget) => ({ ...widget, preset: 'paper' })) });
    toast('Aparência restaurada.');
    rerender();
  } catch (error) { fail(error); }
};
ACTIONS['home-studio-preset'] = async (control) => {
  try {
    const preset = normalizeHomeStudioPreset(control.value || control.dataset?.preset);
    await saveData({
      homeStudioAppearance: { ...(D().homeStudioAppearance || {}), preset },
      homeStudioWidgets: customWidgets().map((widget) => ({ ...widget, preset })),
    });
    toast('Predefinição visual atualizada.');
    rerender();
  } catch (error) { fail(error); }
};
ACTIONS['home-studio-check-toggle'] = async (button) => {
  try {
    const widgets = customWidgets();
    const widget = widgets.find((item) => item.id === button.dataset.id && item.type === 'checklist');
    const index = Number(button.dataset.index);
    if (!widget || !Number.isInteger(index) || !widget.items[index]) throw new Error('Este item da lista não está disponível.');
    widget.items[index].done = !widget.items[index].done;
    await persistWidgets(widgets);
    rerender();
  } catch (error) { fail(error); }
};

FORMS['home-studio-search'] = (form) => {
  S.ui.homeStudioSearch = String(form.elements.query?.value || '').trim();
  S.ui.homeStudioCategory = String(form.elements.category?.value || S.ui.homeStudioCategory || 'all');
  rerender();
};
