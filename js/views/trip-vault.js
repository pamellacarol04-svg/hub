import { S, ACTIONS, BINDS, DEMO, esc, fmtLong, icon, rerender, safeUrl, toast } from '../core.js';
import { addBtn, byId, dget, items, openEditor, TRIP_FOLDERS } from '../kinds.js';
import { nextTrip, trips } from '../hub.js';
import { photosOf, pickButton, PICK_HOOKS } from '../photos.js';

const symbols = { all:'folder', flight:'airplane', stay:'key', insurance:'shield', ticket:'ticket', identity:'passport', car:'car', other:'folder' };
const folderImages = { '':'./trip-vault-all-folder.png', other:'./trip-vault-folder.png', car:'./trip-vault-car-folder.png?v=car-t', stay:'./trip-vault-stay-folder.png', identity:'./trip-vault-identity-folder.png', flight:'./trip-vault-flight-folder.png?v=flight-l', insurance:'./trip-vault-insurance-folder.png', ticket:'./trip-vault-ticket-folder.png' };
const selected = () => trips().find(t => t.id === S.ui.trip) || nextTrip() || trips().at(-1);
const documents = trip => items('tripDoc').filter(d => d.parent_id === trip.id);
const reservations = trip => [...items('stop'), ...items('flight')].filter(s => s.parent_id === trip.id && !dget(s,'private') && (dget(s,'code') || safeUrl(s.url)))
  .sort((a,b) => String(a.day).localeCompare(String(b.day)));
const preset = trip => ({ parent_id:trip.id, cat:S.ui.tripFolder || 'other', data:{ private:S.ui.tripFolder === 'identity' } });

BINDS['tv-trip'] = input => {
  S.ui.trip = input.value;
  S.ui.tripFolder = '';
  rerender();
};
ACTIONS['tv-folder'] = b => { S.ui.tripFolder = b.dataset.cat; rerender(); };
PICK_HOOKS.tripVault = files => {
  const trip = selected();
  if (!trip || !files.length) return;
  if (DEMO) return toast('Entre na sua conta para anexar arquivos.');
  openEditor('tripDoc', { ...preset(trip), title:files[0].name.replace(/\.[^.]+$/, '') }, { files });
};
ACTIONS['tv-copy'] = async b => {
  const code = dget(byId(b.dataset.id),'code');
  if (!code) return;
  try { await navigator.clipboard.writeText(code); toast('Código copiado.'); }
  catch { toast('Selecione o código para copiar manualmente.'); }
};

function codeButton(d) {
  return dget(d,'code') ? `<button class="tv-code" data-action="tv-copy" data-id="${esc(d.id)}" title="Copiar código">${icon('copy')} ${esc(d.data.code)}</button>` : '';
}
function sheet(d) {
  const hidden = dget(d,'private');
  return `<article class="tv-sheet" data-cat="${esc(d.cat || 'other')}">
    <div><small class="tv-category">${esc(TRIP_FOLDERS[d.cat] || 'Outros')}${hidden ? ` · ${icon('lock')} Privado` : ''}</small>
    <h3><button class="link-plain" data-action="edit" data-id="${esc(d.id)}">${esc(d.title)} ${icon('edit')}</button></h3>
    ${hidden ? '<small>Abra o documento para consultar os detalhes.</small>' : `
      ${d.body ? `<p>${esc(d.body)}</p>` : ''}
      <div class="inline">${d.day ? `<small>${fmtLong(d.day)}</small>` : ''}${codeButton(d)}</div>`}
    ${photosOf(d.id).map((file,i) => `<button class="tv-file" data-action="photo-view" data-id="${esc(file.id)}">${icon('paperclip')} ${esc(!hidden && file.name || 'Anexo ' + (i+1))}</button>`).join('')}
    </div></article>`;
}
function itinerary(stops) {
  return `<section class="tv-sheet tv-route" aria-label="Reservas do roteiro">
    ${stops.map(s => `<div class="inline"><button class="link-plain" data-action="edit" data-id="${esc(s.id)}">${esc(s.title)}</button>
    <small>${s.day ? fmtLong(s.day) : ''}</small>
    ${safeUrl(s.url) ? `<a target="_blank" rel="noopener noreferrer" href="${esc(s.url)}">Abrir reserva</a>` : ''}${codeButton(s)}</div>`).join('') ||
    '<div>Adicione um código ou link a uma parada do roteiro para vê-lo aqui.</div>'}</section>`;
}

export function tripPack(trip) {
  const rows = [...documents(trip).filter(d => !dget(d,'private')), ...reservations(trip)];
  return rows.map(d => `<article><h3>${esc(d.title)}</h3>${d.day ? fmtLong(d.day) : ''}
    ${dget(d,'code') ? `<b> · ${esc(d.data.code)}</b>` : ''}
    <p>${esc(d.body || safeUrl(d.url) || '')}</p></article>`).join('');
}
ACTIONS['tv-print'] = () => {
  const trip = selected(), pack = tripPack(trip);
  if (!pack) return toast('Não há registros disponíveis para impressão.');
  const page = document.createElement('section');
  page.className = 'tv-print';
  page.innerHTML = `<h1>${esc(trip.title)}</h1>${pack}`;
  document.body.append(page);
  try { window.print(); } finally { page.remove(); }
};

export function tripVault() {
  const trip = selected();
  if (!trip) return `<p>Crie uma viagem para organizar documentos e reservas.</p>${addBtn('trip','Planejar viagem')}`;
  const docs = documents(trip), filter = S.ui.tripFolder || '';
  const visible = docs.filter(d => !filter || d.cat === filter);
  return `<div class="tv">
    <div class="inline tv-top"><select class="input" aria-label="Viagem" data-bind="tv-trip">${trips().map(t => `<option value="${esc(t.id)}" ${t.id === trip.id ? 'selected' : ''}>${esc(t.title)}</option>`).join('')}</select>
    <button class="btn solid" data-action="tv-print">${icon('printer')} Imprimir resumo</button>
    ${addBtn('tripDoc','Adicionar documento',{preset:preset(trip)})}</div>
    <p>Reúna comprovantes, reservas e instruções. O resumo inclui todas as pastas, exceto itens privados e anexos.</p>
    <div class="tv-folders">${Object.entries({'':'Todos',...TRIP_FOLDERS}).map(([key,label]) => {
      const n = key ? docs.filter(d => d.cat === key).length : docs.length;
      const image=folderImages[key];
      const folderIcon=image?`<img src="${image}" alt="" aria-hidden="true">`:icon(symbols[key||'all']);
      return `<button data-action="tv-folder" data-cat="${key}" aria-pressed="${filter === key}"><span>${folderIcon}</span>${label}<small>${n} ${n === 1 ? 'documento' : 'documentos'}</small></button>`;
    }).join('')}</div>
    ${pickButton('',DEMO ? 'Entre na sua conta para anexar fotos e PDFs. Na prévia, use dados fictícios.' : 'Arraste fotos ou PDFs aqui ou clique para escolher · até 8 MB por PDF',{hook:'tripVault',files:true,icon:'upload',cls:'tv-drop'})}
    <div class="tv-grid">${visible.map(sheet).join('') || '<p>Nenhum documento nesta pasta.</p>'}</div>
    ${itinerary(reservations(trip))}
  </div>`;
}
