import { cardFace } from './card-face.js?v=inline1';
import { S, DEMO, esc, icon, ACTIONS, FORMS, rerender, toast, fail, confirmButton, modalShell, openModal, closeModal } from '../core.js';
import { allItems, save, remove, byId, normalizeHexColor } from '../kinds.js';
import { vaultHead } from './common.js?v=knowledge-library-removed-v1';
import { newSalt, vaultKey, seal, unseal } from '../password-crypto.js';

const types = ['Login', 'Wi-Fi', 'Identificação', 'Licença', 'Outro'];
const header = () => allItems('passwordVault')[0];
const context = (vault, id) => vault.id + ':' + id;
const warning = DEMO ? '<p class="pw-demo">Use apenas dados fictícios. Na prévia, o cofre desaparece ao recarregar a página.</p>' : '';
let session = null, timeout, generation = 0;

function touch() {
  if (!session) return;
  clearTimeout(timeout);
  timeout = setTimeout(lock, 5 * 60 * 1000);
}
export function clearVault() {
  generation++;
  S.ui.pwRevealed = [];
  session = null;
  clearTimeout(timeout);
  if (document.querySelector('dialog[open] :is([data-form="pw-entry"], [data-form="pw-open"])')) closeModal();
}
function lock() {
  if (!session && !document.querySelector('[data-form="pw-open"]')) return;
  clearVault();
  rerender();
}
ACTIONS['pw-lock'] = lock;
ACTIONS['pw-reveal'] = button => {
  const id = button.dataset.id;
  const revealed = new Set(S.ui.pwRevealed || []);
  revealed.has(id) ? revealed.delete(id) : revealed.add(id);
  S.ui.pwRevealed = [...revealed];
  rerender();
};
ACTIONS['pw-copy'] = async button => {
  const id = button.dataset.id;
  const field = button.dataset.field;
  const entry = id ? session?.records.get(id) : null;
  const value = entry && entry.type !== cardType ? entry[field] : '';
  if (!value) return toast('Nada para copiar.');
  try { await navigator.clipboard.writeText(value); toast('Copiado.'); } catch (error) { fail(error); }
};
for (const event of ['pointerdown','keydown','input']) document.addEventListener(event, touch, true);
document.addEventListener('visibilitychange', () => { if (document.hidden) lock(); });
window.addEventListener('pagehide', lock);

function gate(existing, action = "", id = "") {
  return `<form class="pw-panel" data-form="pw-open" data-request="${action}" data-id="${esc(id)}" autocomplete="off">
    <div class="pw-kicker">${icon('lock')} ${existing ? 'Cofre bloqueado' : 'Configuração do cofre'}</div>
    <h2>${existing ? (action ? 'Confirme sua senha mestra' : 'Desbloqueie seu cofre') : 'Crie sua senha mestra'}</h2>
    <p>${existing ? (action ? 'Neste navegador, o apelido, o banco, a bandeira e os quatro últimos dígitos ficarão visíveis sem senha.' : 'Digite sua senha mestra para acessar os registros. As prévias dos cartões ficam visíveis neste navegador.') : 'As prévias dos cartões ficam visíveis neste navegador. Use uma frase longa e exclusiva, diferente da senha do HUB. A senha mestra não pode ser recuperada ou redefinida.'}</p>
    ${warning}
    <label>Senha mestra${existing ? '' : ' (mínimo de 10 caracteres)'}<input class="input" type="password" name="phrase" minlength="10" required autocomplete="${existing ? 'current-password' : 'new-password'}"></label>
    ${existing ? '' : `<label>Confirme a senha mestra<input class="input" type="password" name="repeat" autocomplete="new-password" required></label>
      <label class="pw-check"><input type="checkbox" name="understood" required>Entendo que, se esquecer a senha mestra, perderei o acesso ao cofre.</label>`}
    <p class="pw-error" role="alert"></p>
    <button class="btn solid" type="submit">${icon('lock')} ${existing ? 'Desbloquear' : 'Criar meu cofre'}</button>
  </form>`;
}

const cardType = 'Cartão de crédito';

// Only masked summaries survive locking. Match each preview to its encrypted revision.
const previews = new Map();
const previewKey = vault => 'hub:card-previews:' + S.me + ':' + vault.id + ':' + vault.data.salt;
const vaultItems = vault => allItems('passwordEntry').filter(x => x.parent_id === vault.id);

function rememberCards() {
  const vault = header();
  if (!vault || session?.owner !== S.me || session.id !== vault.id) return;
  const index = {};
  for (const item of vaultItems(vault)) {
    const entry = session.records.get(item.id);
    if (!entry) continue;
    const card = entry.type === cardType ? {
      name: entry.name, bank: entry.bank, brand: entry.brand, last4: entry.secret.slice(-4)
    } : null;
    index[item.id] = { iv: item.data.iv, card };
  }
  const key = previewKey(vault);
  previews.set(key, index);
  if (!DEMO) {
    try { localStorage.setItem(key, JSON.stringify(index)); } catch { /* In-memory fallback */ }
  }
}

const copyFields = { secret: 'Número', holder: 'Titular', expiry: 'Validade' };

function cardCopyButton(id, entry, field) {
  if (!entry[field]) return '';
  const label = field === 'secret' && entry.secret.length === 4 ? 'final' : copyFields[field].toLowerCase();
  return `<button type="button" class="pw-card-copy" data-action="pw-card-copy" data-id="${esc(id)}" data-field="${field}"
    aria-label="Copiar ${label}" title="Copiar ${label}">${icon('copy')}</button>`;
}

ACTIONS['pw-card-copy'] = async ({ dataset: { id, field } }) => {
  if (!id || session?.visibleCard !== id || session.owner !== S.me || session.id !== header()?.id ||
      !Object.hasOwn(copyFields, field)) return;
  const entry = session.records.get(id);
  if (entry?.type !== cardType || !entry[field]) return;
  try {
    await navigator.clipboard.writeText(entry[field]);
    toast('Copiado.');
  } catch {
    toast('Não foi possível copiar. Verifique a permissão do navegador.', { error: true });
  }
};

function cardList() {
  const rows = [], vault = header();
  const key = vault && previewKey(vault);
  let index = previews.get(key);
  if (key && !DEMO && !index) {
    try { index = JSON.parse(localStorage.getItem(key)); } catch { /* Rebuild on unlock */ }
  }
  const financeCards = allItems('creditcard');
  let missing = false;
  for (const item of vault ? vaultItems(vault) : []) {
    const id = item.id, preview = index?.[id];
    if (!preview || preview.iv !== item.data.iv) { missing = true; continue; }
    if (!preview.card) continue;
    const visible = session?.visibleCard === id && session.records.get(id)?.type === cardType;
    const entry = visible ? session.records.get(id) : preview.card;
    const last4 = String(preview.card.last4).slice(-4);
    const full = visible && entry.secret.length > 4;
    const number = full ? entry.secret.replace(/(\d{4})(?=\d)/g, '$1 ') : '•••• ' + last4;
    const match = financeCards.find(c => c.data?.last4 === last4 &&
      (c.title === entry.name || (entry.bank && c.data.bank === entry.bank)));
    const color = normalizeHexColor(match?.data?.color) || '#DCCEF3';
    rows.push(`<article class="card lined pw-bank-card">
      <div class="credit-card-panel" style="--cc-color:${color}">
        ${cardFace(entry.name, number, visible ? cardCopyButton(id, entry, 'secret') : '')}
        ${visible ? `<div class="pw-card-details">
          <div><span>Titular</span><div class="pw-card-value"><b>${esc(entry.holder || '—')}</b>${cardCopyButton(id, entry, 'holder')}</div></div>
          <div><span>Validade</span><div class="pw-card-value"><b>${esc(entry.expiry || '—')}</b>${cardCopyButton(id, entry, 'expiry')}</div></div>
        </div>` : ''}
      </div>
      <div class="pw-actions">
        <button class="btn sm" data-action="pw-card-reveal" data-id="${esc(id)}">${icon(visible ? 'eyeOff' : 'eye')} ${visible ? 'Ocultar dados' : 'Mostrar dados'}</button>
        <button class="btn sm" data-action="pw-card" data-id="${esc(id)}">${icon('edit')} Editar</button>
      </div>
    </article>`);
  }
  return `<div class="pw-vault-toolbar"><div class="pw-kicker">${icon('lock')} Meus cartões</div>
    <button class="btn solid" data-action="pw-card">${icon('plus')} Adicionar cartão</button></div>
    ${warning}<div class="credit-card-grid">${rows.join('')}${missing ? `<article class="pw-empty">
    <b>Cartões protegidos</b><p>Confirme sua senha uma vez para carregar as prévias neste navegador.</p>
    <button class="btn sm" data-action="pw-card-sync">Carregar cartões</button></article>` : rows.length ? '' : `<article class="pw-empty"><span>${icon('lock')}</span>
    <b>Nenhum cartão no cofre</b><p>Adicione um cartão novo ou use os dados de um cartão de Finanças.</p></article>`}</div>`;
}

function requestCard(action, id = '') {
  if (session) { clearVault(); rerender(); }
  const title = { sync: 'Carregar cartões', reveal: 'Mostrar dados', edit: 'Editar cartão', add: 'Adicionar cartão' };
  openModal(modalShell(title[action], gate(Boolean(header()), action, id)));
}
ACTIONS['pw-card-sync'] = () => requestCard('sync');
ACTIONS['pw-card-reveal'] = ({ dataset: { id } }) => {
  if (session?.visibleCard === id) return lock();
  requestCard('reveal', id);
};
ACTIONS['pw-card'] = ({ dataset: { id } }) => requestCard(id ? 'edit' : 'add', id);

function editCard(id) {
  const entry = session.records.get(id);
  if (id && entry?.type !== cardType) return;
  const cards = entry ? [] : allItems('creditcard');
  openModal(modalShell(entry ? 'Editar cartão' : 'Adicionar cartão', `
    <div class="pw-fields">
      ${warning}
      ${cards.length ? `<label>Preencher com dados de Finanças<select class="input" name="source"><option value="">Cadastrar manualmente</option>
        ${cards.map(c => `<option value="${esc(c.id)}">${esc(c.title)} ${esc(c.data?.last4 || '')}</option>`).join('')}</select></label>` : ''}
      <label>Apelido<input class="input" name="label" required maxlength="120" placeholder="Ex.: Cartão principal"></label>
      <div class="form-grid">
        <label>Banco emissor<input class="input" name="bank" maxlength="80"></label>
        <label>Bandeira<input class="input" name="brand" maxlength="50"></label>
      </div>
      <label>Número completo ou últimos 4 dígitos<input class="input" name="secret" type="password" inputmode="numeric" autocomplete="off" required maxlength="25"></label>
      <button class="btn sm" type="button" data-action="pw-show">Mostrar</button>
      <label>Nome no cartão<input class="input" name="holder" maxlength="120"></label>
      <label>Validade (MM/AA)<input class="input" name="expiry" placeholder="MM/AA" maxlength="5" inputmode="numeric"></label>
      <p class="small muted">Apelido, banco, bandeira e final ficam visíveis sem senha. Não inclua o código de segurança (CVV) nem a senha do cartão.</p>
      <p class="pw-error" role="alert"></p>
    </div>`, `
    ${entry ? '<button class="btn danger" type="button" data-action="pw-delete">Excluir</button>' : ''}
    <button class="btn" type="button" data-action="close-modal">Cancelar</button>
    <button class="btn solid" type="submit">Salvar</button>`,
    { form: 'pw-entry', attrs: `autocomplete="off" data-card="true" data-id="${esc(id)}"` }), { onClose: lock });
  const fields = document.querySelector('form[data-form="pw-entry"]').elements;
  if (entry) {
    fields.label.value = entry.name;
    for (const key of ['bank','brand','secret','holder','expiry']) fields[key].value = entry[key];
  }
  fields.expiry.oninput = () => {
    const digits = fields.expiry.value.replace(/\D/g, '').slice(0, 4);
    fields.expiry.value = digits.replace(/^(\d\d)(\d)/, '$1/$2');
  };
  if (fields.source) fields.source.onchange = () => {
    const card = cards.find(c => c.id === fields.source.value);
    fields.label.value = card?.title || '';
    fields.bank.value = card?.data?.bank || '';
    fields.brand.value = card?.data?.brand || '';
    fields.secret.value = card?.data?.last4 || '';
    fields.holder.value = fields.expiry.value = '';
  };
};

export function viewPasswords(tabs = '', subheading = '', cards = false) {
  if (session && (session.owner !== S.me || session.id !== header()?.id)) clearVault();
  const heading = vaultHead(
    session ? `<button class="btn" data-action="pw-lock">${icon('lock')} Bloquear</button>` : '') + tabs;
  const headingWithSubheading = heading + subheading;
  if (!globalThis.crypto?.subtle) return headingWithSubheading + '<p>Abra o HUB em uma conexão HTTPS para usar o cofre.</p>';
  if (cards) return headingWithSubheading + cardList();
  if (!session) return headingWithSubheading + gate(Boolean(header()));
  const toneByType = { 'Login': 'pink', 'Wi-Fi': 'sky', 'Identificação': 'lilac', 'Licença': 'lime', 'Outro': 'butter' };
  const rows = [...session.records].filter(([, entry]) => entry.type !== cardType).map(([id, entry]) => {
    const tone = toneByType[entry.type] || 'butter';
    const revealed = (S.ui.pwRevealed || []).includes(id);
    return `<article class="pw-playbook pw-tone-${tone}">
      <div class="pw-spiral" aria-hidden="true">${'<i></i>'.repeat(9)}</div>
      <div class="pw-playbook-in">
        <span class="pw-category">${esc(entry.type)}</span>
        <h3>${esc(entry.name)}</h3>
        ${entry.login ? `<div class="pw-value-row"><p class="pw-login">${esc(entry.login)}</p><button type="button" class="pw-copy" data-action="pw-copy" data-id="${esc(id)}" data-field="login" aria-label="Copiar usuário">${icon('copy')}</button></div>` : '<div class="pw-value-row"><p class="pw-login muted">Sem usuário informado</p></div>'}
        <div class="pw-value-row"><p class="pw-secret ${revealed ? '' : 'is-masked'}">${esc(revealed ? entry.secret : '••••••••')}</p><button type="button" class="pw-copy" data-action="pw-copy" data-id="${esc(id)}" data-field="secret" aria-label="Copiar senha">${icon('copy')}</button></div>
        <div class="pw-actions">
          <button class="btn solid sm" data-action="pw-reveal" data-id="${esc(id)}" aria-label="${revealed ? 'Ocultar' : 'Mostrar'} senha de ${esc(entry.name)}">${icon(revealed ? 'eyeOff' : 'eye')} ${revealed ? 'Ocultar senha' : 'Mostrar senha'}</button>
          <button type="button" class="pw-edit" data-action="pw-edit" data-id="${esc(id)}" aria-label="Editar ${esc(entry.name)}">${icon('edit')}</button>
        </div>
      </div>
    </article>`;
  }).join('');
  return headingWithSubheading + `<div class="pw-vault-toolbar">
    <div class="pw-kicker">${icon('key')} Meu cofre</div>
    <button class="btn solid" data-action="pw-edit">${icon('plus')} Adicionar registro</button>
  </div>
  ${warning}
  <div class="pw-grid">${rows || `<article class="pw-empty"><span>${icon('folder')}</span><b>Nenhum registro salvo</b><p>Adicione o primeiro login, senha ou identificação.</p><button class="btn solid sm" data-action="pw-edit">${icon('plus')} Adicionar registro</button></article>`}</div>`;
}

FORMS['pw-open'] = async form => {
  const { request, id: cardId = '' } = form.dataset || {};
  const { phrase, repeat, understood } = form.elements;
  const error = form.querySelector('[role="alert"]');
  const current = header(), owner = S.me, attempt = ++generation;
  if (!current && (phrase.value.trim().length < 10 || !understood.checked || phrase.value !== repeat.value)) {
    error.textContent = phrase.value !== repeat.value ? 'As senhas não coincidem.' : 'Use pelo menos 10 caracteres e confirme que entendeu o aviso.';
    return;
  }
  const valid = () => attempt === generation && owner === S.me && form.isConnected && (!request || form.closest('dialog')?.open);
  error.textContent = '';
  let verified = false;
  try {
    const salt = current ? current.data.salt : newSalt();
    const key = await vaultKey(phrase.value, salt);
    if (!valid()) return;
    let vault = current;
    if (current) {
      if (await unseal(key, current.id, current.data) !== 'hub-vault') throw new Error();
    } else {
      // A stable header ID makes concurrent setup attempts collide instead of splitting the vault.
      const id = owner;
      const box = await seal(key, id, 'hub-vault');
      if (!valid()) return;
      if (!id || byId(id)) throw new Error();
      vault = await save({ id, kind: 'passwordVault', data: { salt, ...box } });
    }
    verified = true;
    const records = new Map();
    for (const item of vaultItems(vault)) {
      if (!valid()) return;
      if (request === 'reveal' && item.id !== cardId) continue;
      records.set(item.id, await unseal(key, context(vault, item.id), item.data));
    }
    if (!valid()) return;
    session = { owner, key: request === 'reveal' ? null : key, id: vault.id, records };
    if (request !== 'reveal') rememberCards();
    form.reset();
    if (request) {
      closeModal();
      if (request === 'sync' || (cardId && records.get(cardId)?.type !== cardType)) return lock();
      if (request === 'reveal') session.visibleCard = cardId;
    }
    touch();
    rerender();
    if (request === 'edit' || request === 'add') editCard(cardId);
  } catch {
    if (valid()) error.textContent = verified ? 'Não foi possível ler todos os registros.' : current ? 'Senha incorreta ou cofre inválido.' : 'Não foi possível criar o cofre. Atualize a página e tente novamente.';
  }
};

ACTIONS['pw-edit'] = button => {
  if (!session) return;
  const id = button.dataset.id;
  const entry = session.records.get(id);
  if (id && (!entry || entry.type === cardType)) return;
  openModal(modalShell(entry ? 'Editar registro' : 'Adicionar registro', `
    <div class="pw-fields">
      <label>Nome<input class="input" name="label" required maxlength="120" placeholder="Ex.: Wi-Fi de casa"></label>
      <label>Categoria<select class="input" name="category">${types.map(type => `<option>${type}</option>`).join('')}</select></label>
      <label>Usuário ou e-mail (opcional)<input class="input" name="login" maxlength="300" autocomplete="off"></label>
      <label>Senha, código ou número<input class="input" type="password" name="secret" maxlength="4096" required autocomplete="off"></label>
      <button type="button" class="btn sm" data-action="pw-show">Mostrar</button>
      <label>Observações<textarea class="input" name="memo" maxlength="3000" rows="3"></textarea></label>
      <p class="pw-error" role="alert"></p>
    </div>`, `
    ${entry ? '<button class="btn danger" type="button" data-action="pw-delete">Excluir</button>' : ''}
    <button class="btn" type="button" data-action="close-modal">Cancelar</button>
    <button class="btn solid" type="submit">Salvar</button>`,
    { form: 'pw-entry', attrs: `autocomplete="off" data-id="${esc(id)}"` }));
  if (entry) {
    const fields = document.querySelector('form[data-form="pw-entry"]').elements;
    fields.label.value = entry.name;
    fields.category.value = entry.type;
    fields.login.value = entry.login;
    fields.secret.value = entry.secret;
    fields.memo.value = entry.memo;
  }
};
ACTIONS['pw-show'] = button => {
  const field = button.form.elements.secret;
  field.type = field.type === 'password' ? 'text' : 'password';
  button.textContent = field.type === 'password' ? 'Mostrar' : 'Ocultar';
};
FORMS['pw-entry'] = async form => {
  const active = session;
  if (!active || !form.reportValidity()) return;
  const { label, category, login, secret, memo } = form.elements;
  const card = form.dataset.card === 'true';
  const { bank, brand, holder, expiry } = form.elements;
  const entry = card ? {
    name: label.value.trim(), type: cardType, bank: bank.value.trim(), brand: brand.value.trim(),
    holder: holder.value.trim(), expiry: expiry.value, secret: secret.value.replace(/[ -]/g, '')
  } : { name: label.value.trim(), type: category.value, login: login.value, secret: secret.value, memo: memo.value };
  const error = form.querySelector('[role="alert"]');
  if (!entry.name) { error.textContent = 'Informe um nome.'; return; }
  if (card && !/^(?:\d{4}|\d{12,19})$/.test(entry.secret)) {
    error.textContent = 'Informe os últimos 4 dígitos ou o número completo do cartão.';
    return;
  }
  if (card && entry.expiry && !/^(0[1-9]|1[0-2])\/\d{2}$/.test(entry.expiry)) {
    error.textContent = 'Use o formato MM/AA para a validade.';
    return;
  }
  const old = byId(form.dataset.id);
  if (old && (active.records.get(old.id)?.type === cardType) !== card) return;
  if (form.dataset.id && (!old || !active.records.has(old.id))) return;
  const id = old?.id || crypto.randomUUID();
  try {
    const data = await seal(active.key, context(active, id), entry);
    if (active !== session || !form.isConnected) return;
    await save({ id, created_at: old?.created_at, kind: 'passwordEntry', parent_id: active.id, data });
    if (active !== session) return;
    active.visibleCard = null;
    active.records.set(id, entry);
    rememberCards();
    if (form.isConnected) closeModal();
    rerender();
  } catch { error.textContent = 'Não foi possível salvar. Tente novamente.'; }
};
ACTIONS['pw-delete'] = button => confirmButton(button, 'Confirmar exclusão', async () => {
  const active = session, id = button.form.dataset.id;
  if (!active?.records.has(id)) return;
  try {
    await remove(id);
    if (active !== session) return;
    active.records.delete(id);
    rememberCards();
    if (button.isConnected) closeModal();
    rerender();
  } catch { toast('Não foi possível excluir o registro.', { error: true }); }
});
