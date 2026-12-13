import { ACTIONS, FORMS, esc, icon, toast, fail, rerender, DEMO, confirmButton } from '../core.js';
import { byId, patch, CONTACT_KINDS } from '../kinds.js';
import { photosOf, pickButton, deletePhotos, img, fmtBytes } from '../photos.js';
import { card, hubHead } from './common.js?v=knowledge-library-removed-v1';

// Read-only compatibility for previously protected entries.
const encoder = new TextEncoder();
const decode = text => Uint8Array.from(atob(text), ch => ch.charCodeAt(0));

async function derive(password, salt) {
  const base = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
const algorithm = (id, iv) => ({ name: 'AES-GCM', iv, additionalData: encoder.encode('contact-v1:' + id) });
export async function unlockContact(id, box, password) {
  if (box.version !== 1) throw new Error('Versão desconhecida');
  const salt = decode(box.salt);
  const key = await derive(password, salt);
  const bytes = await crypto.subtle.decrypt(algorithm(id, decode(box.iv)), key, decode(box.ciphertext));
  return JSON.parse(new TextDecoder().decode(bytes));
}

const groups = [
  ['Dados pessoais', [['fullName', 'Nome completo'], ['kinship', 'Parentesco'], ['birth', 'Nascimento', 'date'], ['phone', 'Telefone', 'tel'], ['email', 'E-mail', 'email']]],
  ['Endereço', [['street', 'Rua e número'], ['extra', 'Complemento'], ['district', 'Bairro'], ['zip', 'CEP'], ['city', 'Cidade'], ['state', 'Estado'], ['country', 'País']]],
  ['Documentos', [['cpf', 'CPF'], ['rg', 'RG ou CIN'], ['passport', 'Passaporte'], ['license', 'CNH'], ['other', 'Outros documentos e observações', 'textarea']]],
];
function field([name, label, type = 'text'], raw, edit) {
  const wide = type === 'textarea' ? 'full' : '';
  if (!edit) {
    const value = type === 'date' && raw ? raw.split('-').reverse().join('/') : raw;
    return `<div class="${wide}"><dt class="label">${label}</dt><dd>${esc(value || '—')}</dd></div>`;
  }
  return `<label class="field ${wide}"><span>${label}</span>${wide
    ? `<textarea class="input" name="${name}" rows="4" maxlength="5000">${esc(raw)}</textarea>`
    : `<input class="input" name="${name}" type="${type}" value="${esc(raw)}" maxlength="250">`}</label>`;
}

function panels(values, edit = false) {
  const tag = edit ? 'div' : 'dl';
  return groups.map(([title, fields]) => card(title, `<${tag} class="contact-fields">${fields.map(f => field(f, values[f[0]], edit)).join('')}</${tag}>`)).join('');
}

function attachments(id) {
  const files = photosOf(id);
  const list = files.map(p => `<div class="family-file">
    ${img(p, { ratio: false, alt: '' })}
    <button type="button" class="link-plain" data-action="photo-view" data-id="${esc(p.id)}">${esc(p.name || p.caption || 'Documento')}</button>
    <small>${fmtBytes(p.bytes || 0)}</small>
    <button type="button" class="btn sm ghost" data-action="family-remove" data-contact="${esc(id)}" data-id="${esc(p.id)}" aria-label="Excluir ${esc(p.name || 'documento')}">${icon('trash')}</button>
  </div>`).join('');
  return card('Arquivos', `${list || '<p class="muted">Nenhum arquivo anexado.</p>'}
    <div class="inline">${pickButton(id, 'Anexar documento', { files: true, icon: 'paperclip', cls: 'sm' })}
    <small>Imagens ou PDF de até 8 MB</small></div>
    ${DEMO ? '<p class="small muted">Entre na sua conta para anexar arquivos. Use dados fictícios na prévia.</p>' : ''}`);
}

function content(c, edit) {
  const values = { fullName: c.title, ...c.data?.family };
  if (edit) return `<form data-form="family-save" autocomplete="off" data-id="${esc(c.id)}">
    <div class="family-grid">${panels(values, true)}</div>
    <div class="inline"><button class="btn" type="submit">Salvar ficha</button>
    <button type="button" class="btn ghost" data-action="family-cancel">Cancelar</button></div>
  </form>`;
  const d = c.data || {};
  const previous = [['Empresa', d.company], ['Cargo', d.role], ['Site', c.url], ['Último contato', c.day], ['Retorno', d.next], ['Notas', c.body]].filter(([,v]) => v);
  return `<div class="family-grid">${panels(values)}${attachments(c.id)}</div>
    ${previous.length ? `<details><summary>Informações do contato</summary><dl class="contact-fields">${previous.map(([label, v]) => field(['', label], v, false)).join('')}</dl></details>` : ''}
    ${d.vault ? `<details><summary>Dados protegidos da versão anterior</summary>
      <form class="inline" data-form="family-legacy" data-id="${esc(c.id)}"><label>Senha anterior <input class="input" type="password" name="secret" required></label>
      <button class="btn sm">Consultar</button></form></details>` : ''}`;
}

export function familySheet(id, editing = false) {
  const c = byId(id);
  const back = '<a class="btn sm ghost" href="#/career?tab=crm">← Rede de contatos</a>';
  if (c?.kind !== 'contact') return `${back}<p>Contato não encontrado.</p>`;
  const action = editing ? '' : `<button class="btn sm" data-action="family-edit" data-id="${esc(id)}">${icon('edit')} Editar ficha</button>`;
  return `<div class="family-sheet">${back}${hubHead(4, 'Arquivo familiar', esc(c.title), esc(c.data?.family?.kinship || CONTACT_KINDS[c.cat] || 'Contato'), action)}
    ${content(c, editing)}</div>`;
}

ACTIONS['family-edit'] = b => {
  const sheet = b.closest('.family-sheet');
  sheet.outerHTML = familySheet(b.dataset.id, true);
  document.querySelector('.family-sheet input')?.focus();
};
ACTIONS['family-cancel'] = () => rerender();
FORMS['family-save'] = async f => {
  const c = byId(f.dataset.id);
  if (c?.kind !== 'contact') return;
  const data = new FormData(f);
  const family = Object.fromEntries(groups.flatMap(([,fields]) => fields.map(([key]) => [key, data.get(key).trim()])));
  try {
    await patch(c, { data: { family } });
    if (f.isConnected) { rerender(); toast('Ficha salva.'); }
  } catch (e) { fail(e); }
};
ACTIONS['family-remove'] = b => confirmButton(b, 'Excluir?', async () => {
  const file = photosOf(b.dataset.contact).find(p => p.id === b.dataset.id);
  if (!file || byId(b.dataset.contact)?.kind !== 'contact') return;
  try { await deletePhotos([file]); rerender(); toast('Arquivo excluído.'); } catch (e) { fail(e); }
});
FORMS['family-legacy'] = async f => {
  const c = byId(f.dataset.id);
  try {
    const values = await unlockContact(c.id, c.data.vault, f.elements.secret.value);
    if (f.isConnected) f.outerHTML = `<div class="family-grid">${panels(values)}</div>`;
  } catch { toast('Senha incorreta ou dados indisponíveis.', { error: true }); }
};
