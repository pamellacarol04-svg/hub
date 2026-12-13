import { S, esc, icon, today, addMonths, fmtShort, ACTIONS, BINDS, rerender, DEMO } from '../core.js';
import { items, DOCUMENT_CATEGORIES, addBtn, dget } from '../kinds.js';
import { photosOf, img, isPdf, refreshPhotos } from '../photos.js';
import { hubHead } from './common.js?v=knowledge-library-removed-v1';

const symbols = { identity: 'passport', health: 'heart', home: 'house', car: 'car', warranty: 'receipt', other: 'folder' };
const dateLabel = day => `${fmtShort(day)} ${day.slice(0, 4)}`;
const category = doc => Object.hasOwn(DOCUMENT_CATEGORIES, doc.cat) ? doc.cat : 'other';
const normalize = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

function folder(doc, now, limit) {
  const cat = category(doc), files = photosOf(doc.id), cover = files.find(p => !isPdf(p)) || files[0];
  const ref = dget(doc, 'reference');
  const expired = doc.day && doc.day < now;
  const status = !doc.day ? 'Sem vencimento' : `${expired ? 'Venceu em' : 'Vence em'} ${dateLabel(doc.day)}`;
  const action = cover ? 'photo-view' : 'edit';
  return `<article class="doc-folder" data-category="${cat}">
    <span class="doc-tab">${DOCUMENT_CATEGORIES[cat]}</span>
    <button class="doc-cover" data-action="${action}" data-id="${esc(cover?.id || doc.id)}" aria-label="${cover ? 'Abrir anexo de' : 'Editar'} ${esc(doc.title)}">
      ${cover ? img(cover, { ratio: false, alt: '' }) : `<span class="doc-symbol">${icon(symbols[cat])}</span>`}
    </button>
    <h3><button class="link-plain" data-action="edit" data-id="${esc(doc.id)}">${esc(doc.title)} ${icon('edit')}</button></h3>
    <small>${files.length ? files.length === 1 ? '1 arquivo' : files.length + ' arquivos' : 'Sem anexos'}${ref ? ' · ' + esc(ref) : ''}</small>
    <span class="doc-date ${expired ? 'expired' : doc.day && doc.day <= limit ? 'soon' : ''}">${esc(status)}</span>
    ${files.length > 1 ? `<details><summary>Ver todos os arquivos</summary>${files.map((file,i) => `<button class="link-plain" data-action="photo-view" data-id="${esc(file.id)}">${icon('paperclip')} ${esc(file.name || file.caption || 'Arquivo ' + (i+1))}</button>`).join('')}</details>` : ''}
  </article>`;
}

function results(docs) {
  const now = today(), limit = addMonths(now, 2);
  const needle = normalize(S.ui.documentQuery || '');
  const matches = docs.filter(d => (!S.ui.documentCat || category(d) === S.ui.documentCat)
    && (!needle || normalize([d.title, d.body, dget(d,'reference'), DOCUMENT_CATEGORIES[category(d)]].join(' ')).includes(needle)));
  return matches.map(d => folder(d, now, limit)).join('') || `<p class="empty">${docs.length ? 'Nenhum documento encontrado com estes filtros.' : 'Adicione seu primeiro documento para começar.'}</p>`;
}

ACTIONS['document-filter'] = button => { S.ui.documentCat = button.dataset.cat; rerender(); };
BINDS['document-search'] = input => {
  S.ui.documentQuery = input.value;
  document.querySelector('.doc-grid').innerHTML = results(items('document'));
  refreshPhotos();
};

export function viewDocuments(tabs = '') {
  const docs = items('document'), now = today(), limit = addMonths(now, 2);
  const alerts = docs.filter(d => d.day && d.day <= limit).sort((a,b) => a.day.localeCompare(b.day));
  const filters = [['', 'Todos'], ...Object.entries(DOCUMENT_CATEGORIES)];
  return hubHead(null, 'Arquivo pessoal', 'Documentos',
    'Guarde fotos e PDFs e acompanhe os vencimentos. Os avisos aparecem aqui com dois meses de antecedência.',
    addBtn('document', 'Adicionar documento', { preset: { cat: S.ui.documentCat || 'identity' } }))
    + tabs + `<section class="doc-library" aria-label="Arquivo pessoal">
      ${alerts.length ? `<div class="doc-alert">${icon('warning')}<strong>Atenção aos vencimentos</strong>
        ${alerts.map(d => `<button class="link-plain" data-action="edit" data-id="${esc(d.id)}">${esc(d.title)} · ${d.day < now ? 'venceu em' : 'vence em'} ${esc(dateLabel(d.day))}</button>`).join('')}</div>` : ''}
      <div class="doc-tools">
        <div class="chips">${filters.map(([id, name]) => `<button class="chip" data-action="document-filter" data-cat="${id}" aria-pressed="${(S.ui.documentCat || '') === id}">${name} · ${id ? docs.filter(d => category(d) === id).length : docs.length}</button>`).join('')}</div>
        <input class="input" type="search" aria-label="Buscar documentos" placeholder="Buscar documentos" data-bind="document-search" value="${esc(S.ui.documentQuery)}">
      </div>
      <div class="doc-grid">${results(docs)}</div>
      ${DEMO ? '<p class="small muted">Use dados fictícios na prévia. Entre na sua conta para anexar arquivos.</p>' : ''}
    </section>`;
}
