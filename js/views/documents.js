import { S, esc, icon, today, addMonths, fmtShort, fmtLong, ACTIONS, BINDS, rerender, DEMO, toast, fail } from '../core.js';
import { items, DOCUMENT_CATEGORIES, addBtn, dget, byId, openEditor, patch } from '../kinds.js';
import { photosOf, img, isPdf, refreshPhotos } from '../photos.js';
import { vaultHead } from './common.js?v=knowledge-library-removed-v1';

const categories = { ...DOCUMENT_CATEGORIES, address: 'Endereços' };
const addressFields = [['Logradouro','street'],['Número','streetNumber'],['Complemento','complement'],['Bairro','district'],['Cidade','city'],['Estado ou UF','state'],['CEP ou código postal','postalCode'],['País','country']];
function fullAddress(doc) {
  const d = doc.data || {};
  return [[d.street, d.streetNumber, d.complement].filter(Boolean).join(', '),
    [d.district, d.city, d.state].filter(Boolean).join(' - '),
    [d.postalCode, d.country].filter(Boolean).join(' · ')].filter(Boolean).join('\n');
}
const copyAddress = doc => `<button type="button" class="doc-date doc-address-copy" data-action="address-copy" data-id="${esc(doc.id)}">${icon('copy')} Copiar endereço</button>`;
ACTIONS['address-copy'] = async button => {
  const doc = byId(button.dataset.id);
  if (doc?.kind !== 'document' || doc.cat !== 'address') return;
  try { await navigator.clipboard.writeText(fullAddress(doc)); toast('Endereço copiado.'); }
  catch { toast('Não foi possível copiar o endereço.', { error: true }); }
};
const symbols = { address: 'mapPin', identity: 'passport', health: 'heart', home: 'house', car: 'car', warranty: 'receipt', other: 'folder' };
const dateLabel = day => `${fmtShort(day)} ${day.slice(0, 4)}`;
const category = doc => Object.hasOwn(categories, doc.cat) ? doc.cat : 'other';
const normalize = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const detailTab = () => S.ui.documentDetailTab || 'overview';
const documentTemplate = doc => dget(doc, 'template') || (/crm/i.test(doc.title) ? 'crm' : /cnh|habilita/i.test(doc.title) ? 'cnh' : /rg|identidade/i.test(doc.title) ? 'rg' : /cpf/i.test(doc.title) ? 'cpf' : /passaport/i.test(doc.title) ? 'passport' : 'custom');
const documentFields = doc => {
  if (doc.cat === 'address') return addressFields.map(([label,key]) => [label,dget(doc,key)]).filter(([,value]) => value);
  const template = documentTemplate(doc);
  const values = dget(doc, 'fields') || {};
  const templates = {
    crm: [['Nome profissional','holder'],['Número de inscrição','number'],['Conselho regional','issuer'],['UF','uf'],['Situação cadastral','status'],['RQE','rqe'],['Link de consulta','url']],
    cnh: [['Nome completo','holder'],['Número de registro','number'],['Categoria','category'],['Primeira habilitação','firstIssue'],['Emissão','issued'],['Validade','validUntil'],['UF','uf']],
    rg: [['Nome completo','holder'],['Número de identificação','number'],['Data de nascimento','birth'],['Órgão emissor','issuer'],['UF','uf'],['Validade','validUntil']],
    cpf: [['Nome completo','holder'],['Número do CPF','number'],['Data de nascimento','birth']],
    passport: [['Nome completo','holder'],['Número do passaporte','number'],['Nacionalidade','nationality'],['Data de nascimento','birth'],['País emissor','issuer'],['Validade','validUntil']],
    custom: [['Nome principal','holder'],['Número de identificação','number'],['Órgão emissor','issuer'],['Validade','validUntil']]
  };
  return (templates[template] || templates.custom).map(([label,key]) => [label, values[key] || dget(doc, key) || (key === 'number' ? dget(doc, 'reference') : '')]);
};

function folder(doc, now, limit) {
  const cat = category(doc), files = photosOf(doc.id);
  const ref = dget(doc, 'reference');
  const expired = doc.day && doc.day < now;
  const status = !doc.day ? 'Sem vencimento' : `${expired ? 'Venceu em' : 'Vence em'} ${dateLabel(doc.day)}`;
  return `<article class="doc-folder" data-category="${cat}" data-action="document-open" data-id="${esc(doc.id)}" role="button" tabindex="0" aria-label="Abrir ${esc(doc.title)}">
    <span class="doc-tab">${categories[cat]}</span>
    <button class="doc-cover" type="button" aria-label="Abrir ${esc(doc.title)}">
      <span class="doc-symbol">${icon(symbols[cat])}</span>
    </button>
    <h3><button type="button" class="link-plain">${esc(doc.title)} ${icon('edit')}</button></h3>
    ${cat === 'address' ? `<small>${esc([doc.data?.district,doc.data?.city,doc.data?.state].filter(Boolean).join(' · '))}</small>${copyAddress(doc)}` : `<small>${files.length ? files.length === 1 ? '1 arquivo' : files.length + ' arquivos' : 'Sem anexos'}${ref ? ' · ' + esc(ref) : ''}</small>
    <span class="doc-date ${expired ? 'expired' : doc.day && doc.day <= limit ? 'soon' : ''}">${esc(status)}</span>`}
    ${files.length > 1 ? `<details><summary>Ver todos os arquivos</summary>${files.map((file,i) => `<button class="link-plain" data-action="photo-view" data-id="${esc(file.id)}">${icon('paperclip')} ${esc(file.name || file.caption || 'Arquivo ' + (i+1))}</button>`).join('')}</details>` : ''}
  </article>`;
}

function results(docs) {
  const now = today(), limit = addMonths(now, 2);
  const needle = normalize(S.ui.documentQuery || '');
  const postal = needle.replace(/[-.\s]/g, '');
  const matches = docs.filter(d => (!S.ui.documentCat || category(d) === S.ui.documentCat)
    && (!needle || normalize([d.title, d.body, dget(d,'reference'), categories[category(d)]].join(' ')).includes(needle)
      || (d.cat === 'address' && (normalize(fullAddress(d).replace(/\n/g, ' ')).includes(needle)
        || (/^\d+$/.test(postal) && (d.data?.postalCode || '').replace(/[-.\s]/g,'').includes(postal))))));
  return matches.map(d => folder(d, now, limit)).join('') || `<p class="empty">${docs.length ? 'Nenhum documento encontrado com estes filtros.' : 'Adicione um documento ou endereço para começar.'}</p>`;
}

ACTIONS['document-filter'] = button => { S.ui.documentCat = button.dataset.cat; rerender(); };
ACTIONS['document-open'] = button => { S.ui.documentDetailTab = 'overview'; location.hash = `#/documents/${encodeURIComponent(button.dataset.id)}`; };
ACTIONS['document-tab'] = button => { S.ui.documentDetailTab = button.dataset.tab; rerender(); };
ACTIONS['document-file-select'] = button => { S.ui.documentFileId = button.dataset.id; rerender(); };
ACTIONS['document-reveal'] = button => { S.ui.documentRevealId = S.ui.documentRevealId === button.dataset.id ? null : button.dataset.id; rerender(); };
ACTIONS['document-copy'] = async button => {
  const value = button.dataset.value || '';
  if (!value) return toast('Nenhuma informação disponível para copiar.');
  try { await navigator.clipboard.writeText(value); toast('Copiado.'); } catch (error) { fail(error); }
};
ACTIONS['document-consult'] = button => {
  const doc = byId(button.dataset.id);
  const url = doc ? dget(doc, 'fields')?.url : '';
  if (url) {
    window.open(url, '_blank', 'noopener,noreferrer');
  } else {
    toast('Nenhum link de consulta disponível.');
  }
};
ACTIONS['document-favorite'] = async button => {
  const doc = byId(button.dataset.id);
  if (!doc) return;
  try {
    await patch(doc, { data: { ...(doc.data || {}), favorite: !dget(doc, 'favorite') } });
    rerender();
  } catch (error) { fail(error); }
};
ACTIONS['document-task'] = button => {
  const doc = byId(button.dataset.id);
  if (!doc) return;
  openEditor('task', { kind: 'task', day: today(), data: { document: doc.id } }, { preset: { day: today(), data: { document: doc.id } } });
};
ACTIONS['document-reminder'] = button => {
  const doc = byId(button.dataset.id);
  if (!doc) return;
  openEditor('block', { kind: 'block', day: doc.day || today(), data: { document: doc.id, appointmentType: 'consulta' }, start: '09:00', end: '09:30' }, { preset: { day: doc.day || today(), data: { document: doc.id } } });
};
BINDS['document-search'] = input => {
  S.ui.documentQuery = input.value;
  document.querySelector('.doc-grid').innerHTML = results(items('document'));
  refreshPhotos();
};

export function viewDocumentDetail(id, tabs = '') {
  const doc = byId(id);
  if (!doc || doc.kind !== 'document') return viewDocuments(tabs);
  const photos = photosOf(doc.id);
  const pdfFiles = photos.filter(p => isPdf(p));
  const coverPhoto = photos.find(p => !isPdf(p));
  const cat = category(doc);
  const fields = documentFields(doc);
  const sensitive = cat !== 'address' && dget(doc, 'sensitive') !== false;
  const revealed = S.ui.documentRevealId === doc.id;
  const tab = detailTab();
  const tabLinks = [['overview','Visão geral'],['files','Arquivos'],['reminders','Lembretes'],['history','Histórico']];
  const expiry = doc.day;
  let expiryStatus = '';
  if (expiry) {
    const days = Math.ceil((new Date(expiry + 'T00:00:00') - new Date(today() + 'T00:00:00')) / 86400000);
    expiryStatus = days < 0 ? 'Vencido' : days === 0 ? 'Vence hoje' : `Válido por ${days} dias`;
  }
  const relatedTasks = items('task').filter(x => dget(x, 'document') === doc.id);
  const relatedEvents = items('block').filter(x => dget(x, 'document') === doc.id);
  const reminders = [...relatedTasks, ...relatedEvents];
  const history = (dget(doc, 'history') || []).slice().sort((a,b) => String(b.at).localeCompare(String(a.at)));
  const overview = `<div class="document-detail-layout">
    <section class="document-detail-card document-info-card">
      <div class="document-card-head"><h2>${cat === 'address' ? esc(doc.title) : 'Informações do Documento'}</h2><button type="button" class="btn sm ghost" data-action="edit" data-id="${esc(doc.id)}">${icon('edit')} Editar</button></div>
      ${cat === 'address' ? copyAddress(doc) : ''}
      <div class="document-info-list">${fields.map(([label,value]) => {
        const isSensitive = /número|cpf|identificação|inscrição|passaporte|registro/i.test(label) && sensitive;
        const displayValue = isSensitive && !revealed ? (value ? '•••• ••••' : 'Não informado') : (value || 'Não informado');
        const copyValue = isSensitive && !revealed ? '' : (value || '');
        return `<div class="document-info-row"><span>${esc(label)}</span>${isSensitive ? `<button type="button" class="document-sensitive-value" data-action="document-reveal" data-id="${esc(doc.id)}" aria-label="${revealed?'Ocultar':'Revelar'} dados sensíveis">${esc(displayValue)}</button>` : `<b>${esc(displayValue)}</b>`}<button type="button" class="icon-btn document-copy-button" data-action="document-copy" data-value="${esc(copyValue)}" aria-label="Copiar ${esc(label)}">${icon('copy')}</button></div>`;
      }).join('')}</div>
      ${doc.body ? `<div class="document-observations"><h3>Observações</h3><p>${esc(doc.body)}</p></div>` : ''}
      ${S.ui.documentRelations ? '' : ''}
    </section>
    <aside class="document-detail-side">
      <section class="document-detail-card document-image-card">
        ${coverPhoto ? img(coverPhoto, { cls: 'document-image-cover', ratio: false, alt: '' }) : `<div class="document-image-empty">${icon('image')}<span>Adicione uma imagem</span></div>`}
        <button type="button" class="btn sm document-image-action" data-action="edit" data-id="${esc(doc.id)}">${icon(coverPhoto ? 'edit' : 'plus')} ${coverPhoto ? 'Trocar imagem' : 'Adicionar imagem'}</button>
      </section>
      ${expiry ? `<section class="document-detail-card"><div class="document-card-head"><h2>Vencimento</h2></div><p class="document-expiry"><b>${esc(fmtShort(expiry))}</b><span>${esc(expiryStatus)}</span></p><button type="button" class="btn sm" data-action="edit" data-id="${esc(doc.id)}">${icon('calendar')} Configurar renovação</button></section>` : ''}
      <section class="document-detail-card"><div class="document-card-head"><h2>Arquivos</h2><button type="button" class="icon-btn" data-action="edit" data-id="${esc(doc.id)}" aria-label="Adicionar arquivo">${icon('plus')}</button></div>
        ${pdfFiles.length ? `<div class="document-file-list">${pdfFiles.slice(0,4).map(p => `<button type="button" class="document-file-row" data-action="photo-view" data-id="${esc(p.id)}"><span>${icon('article')}</span><span><b>${esc(p.name || p.caption || 'Arquivo')}</b><small>PDF</small></span></button>`).join('')}</div>` : '<p class="empty-note">Nenhum PDF anexado.</p>'}
        <button type="button" class="btn sm ghost document-attach-file" data-action="edit" data-id="${esc(doc.id)}">${icon('plus')} Anexar arquivo</button>
      </section>
    </aside>
  </div>`;
  const files = `<div class="document-files-layout"><aside class="document-files-list"><div class="document-card-head"><h2>Arquivos</h2><button type="button" class="btn sm ghost" data-action="edit" data-id="${esc(doc.id)}">${icon('plus')} Adicionar</button></div>
    ${pdfFiles.length ? pdfFiles.map(p => `<button type="button" class="document-files-item ${p.id === (S.ui.documentFileId || pdfFiles[0].id) ? 'is-selected' : ''}" data-action="document-file-select" data-id="${esc(p.id)}"><span>${icon('article')}</span><span><b>${esc(p.name || p.caption || 'Arquivo')}</b><small>PDF${p.bytes ? ` · ${Math.max(1, Math.round(p.bytes/1024))} KB` : ''}</small></span></button>`).join('') : '<p class="empty-note">Nenhum PDF anexado.</p>'}</aside>
    <section class="document-file-viewer">${pdfFiles.length ? (() => { const selected = pdfFiles.find(p => p.id === S.ui.documentFileId) || pdfFiles[0]; return `<iframe class="document-pdf-frame" data-photo="${esc(selected.path)}" title="${esc(selected.name || 'Documento PDF')}"></iframe>`; })() : `<div class="document-file-empty">${icon('folder')}<b>Nenhum PDF selecionado</b><button type="button" class="btn sm" data-action="edit" data-id="${esc(doc.id)}">Adicionar PDF</button></div>`}</section></div>`;
  const remindersTab = `<div class="document-reminders"><div class="document-card-head"><h2>Lembretes e tarefas</h2><div><button type="button" class="btn sm ghost" data-action="document-reminder" data-id="${esc(doc.id)}">${icon('calendar')} Lembrete</button><button type="button" class="btn sm" data-action="document-task" data-id="${esc(doc.id)}">${icon('plus')} Tarefa</button></div></div>${reminders.length ? `<div class="document-timeline">${reminders.sort((a,b)=>String(a.day||'').localeCompare(String(b.day||''))).map(x=>`<article><span class="${x.status==='done'?'done':''}">${icon(x.status==='done'?'check':'calendar')}</span><div><b>${esc(x.title)}</b><small>${esc(x.day ? fmtLong(x.day) : 'Sem data')}</small></div></article>`).join('')}</div>` : '<p class="empty-note">Nenhum lembrete ou tarefa vinculada.</p>'}</div>`;
  const historyTab = `<div class="document-history"><h2>Histórico</h2>${history.length ? `<div class="document-timeline">${history.map(entry=>`<article><span>${icon(entry.icon || 'clock')}</span><div><b>${esc(entry.title)}</b>${entry.description ? `<p>${esc(entry.description)}</p>` : ''}<small>${esc(fmtLong(entry.at.slice(0,10)))}</small></div></article>`).join('')}</div>` : `<div class="document-history-empty">${icon('clock')}<b>Sem alterações registradas</b><p>As próximas alterações aparecerão neste histórico.</p></div>`}</div>`;
  const tabBody = tab === 'files' ? files : tab === 'reminders' ? remindersTab : tab === 'history' ? historyTab : overview;
  return `<section class="document-detail-page">
    <nav class="ftabs document-detail-tabs" aria-label="Seções do documento">${tabLinks.map(([id,label])=>`<button type="button" class="ftab" data-action="document-tab" data-tab="${id}" ${tab===id?'aria-current="page"':''}><span>${label}</span></button>`).join('')}</nav>
    ${tabBody}
  </section>`;
}

export function viewDocuments(tabs = '', subheading = '') {
  const docs = items('document'), now = today(), limit = addMonths(now, 2);
  const alerts = docs.filter(d => d.day && d.day <= limit).sort((a,b) => a.day.localeCompare(b.day));
  const filters = [['', 'Todos'], ...Object.entries(categories)];
  return vaultHead()
    + tabs + subheading + `<section class="doc-library" aria-label="Arquivo pessoal">
      ${alerts.length ? `<div class="doc-alert">${icon('warning')}<strong>Atenção aos vencimentos</strong>
        ${alerts.map(d => `<button class="link-plain" data-action="edit" data-id="${esc(d.id)}">${esc(d.title)} · ${d.day < now ? 'venceu em' : 'vence em'} ${esc(dateLabel(d.day))}</button>`).join('')}</div>` : ''}
      <div class="doc-tools">
        <div class="chips">${filters.map(([id, name]) => `<button class="chip" data-action="document-filter" data-cat="${id}" aria-pressed="${(S.ui.documentCat || '') === id}">${name} · ${id ? docs.filter(d => category(d) === id).length : docs.length}</button>`).join('')}</div>
        <div class="doc-search-actions"><input class="input" type="search" aria-label="Buscar documentos e endereços" placeholder="Documentos e endereços" data-bind="document-search" value="${esc(S.ui.documentQuery)}">${addBtn('address', 'Adicionar endereço', { icon: 'mapPin', cls: 'ghost' })}${addBtn('document', 'Adicionar documento', { preset: { cat: S.ui.documentCat && S.ui.documentCat !== 'address' ? S.ui.documentCat : 'identity' } })}</div>
      </div>
      <div class="doc-grid">${results(docs)}</div>
      ${DEMO ? '<p class="small muted">Use dados fictícios na prévia. Entre na sua conta para anexar arquivos.</p>' : ''}
    </section>`;
}
