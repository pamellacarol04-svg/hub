import { S, DEMO, esc, icon, ACTIONS, FORMS, rerender, toast, fail, confirmButton, modalShell, openModal, closeModal } from '../core.js';
import { allItems, save, remove, byId } from '../kinds.js';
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
  session = null;
  clearTimeout(timeout);
  if (document.querySelector('dialog[open] [data-form="pw-entry"]')) closeModal();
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
  const value = entry ? entry[field] : '';
  if (!value) return toast('Nada para copiar.');
  try { await navigator.clipboard.writeText(value); toast('Copiado.'); } catch (error) { fail(error); }
};
for (const event of ['pointerdown','keydown','input']) document.addEventListener(event, touch, true);
document.addEventListener('visibilitychange', () => { if (document.hidden) lock(); });
window.addEventListener('pagehide', lock);

function gate(existing) {
  return `<form class="pw-panel" data-form="pw-open" autocomplete="off">
    <div class="pw-kicker">${icon('lock')} ${existing ? 'Cofre bloqueado' : 'Configuração do cofre'}</div>
    <h2>${existing ? 'Desbloqueie seu cofre' : 'Crie sua senha mestra'}</h2>
    <p>${existing ? 'Digite sua senha mestra para acessar os registros.' : 'Use uma frase longa e exclusiva, diferente da senha do HUB. A senha mestra não pode ser recuperada ou redefinida.'}</p>
    ${warning}
    <label>Senha mestra${existing ? '' : ' (mínimo de 10 caracteres)'}<input class="input" type="password" name="phrase" minlength="10" required autocomplete="${existing ? 'current-password' : 'new-password'}"></label>
    ${existing ? '' : `<label>Confirme a senha mestra<input class="input" type="password" name="repeat" autocomplete="new-password" required></label>
      <label class="pw-check"><input type="checkbox" name="understood" required>Entendo que, se esquecer a senha mestra, perderei o acesso ao cofre.</label>`}
    <p class="pw-error" role="alert"></p>
    <button class="btn solid" type="submit">${icon('lock')} ${existing ? 'Desbloquear' : 'Criar meu cofre'}</button>
  </form>`;
}

export function viewPasswords(tabs = '', subheading = '') {
  if (session && (session.owner !== S.me || session.id !== header()?.id)) clearVault();
  const heading = vaultHead(
    session ? `<button class="btn" data-action="pw-lock">${icon('lock')} Bloquear</button>` : '') + tabs;
  const headingWithSubheading = heading + subheading;
  if (!globalThis.crypto?.subtle) return headingWithSubheading + '<p>Abra o HUB em uma conexão HTTPS para usar o cofre.</p>';
  if (!session) return headingWithSubheading + gate(Boolean(header()));
  const toneByType = { 'Login': 'pink', 'Wi-Fi': 'sky', 'Identificação': 'lilac', 'Licença': 'lime', 'Outro': 'butter' };
  const rows = [...session.records].map(([id, entry]) => {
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
  const { phrase, repeat, understood } = form.elements;
  const error = form.querySelector('[role="alert"]');
  const current = header(), owner = S.me, attempt = ++generation;
  if (!current && (phrase.value.trim().length < 10 || !understood.checked || phrase.value !== repeat.value)) {
    error.textContent = phrase.value !== repeat.value ? 'As senhas não coincidem.' : 'Use pelo menos 10 caracteres e confirme que entendeu o aviso.';
    return;
  }
  const valid = () => attempt === generation && owner === S.me && form.isConnected;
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
    for (const item of allItems('passwordEntry').filter(x => x.parent_id === vault.id)) {
      if (!valid()) return;
      records.set(item.id, await unseal(key, context(vault, item.id), item.data));
    }
    if (!valid()) return;
    session = { owner, key, id: vault.id, records };
    form.reset();
    touch();
    rerender();
  } catch {
    if (valid()) error.textContent = verified ? 'Não foi possível ler todos os registros.' : current ? 'Senha incorreta ou cofre inválido.' : 'Não foi possível criar o cofre. Atualize a página e tente novamente.';
  }
};

ACTIONS['pw-edit'] = button => {
  if (!session) return;
  const id = button.dataset.id;
  const entry = session.records.get(id);
  if (id && !entry) return;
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
  const entry = { name: label.value.trim(), type: category.value, login: login.value, secret: secret.value, memo: memo.value };
  const error = form.querySelector('[role="alert"]');
  if (!entry.name) { error.textContent = 'Informe um nome.'; return; }
  const old = byId(form.dataset.id);
  if (form.dataset.id && (!old || !active.records.has(old.id))) return;
  const id = old?.id || crypto.randomUUID();
  try {
    const data = await seal(active.key, context(active, id), entry);
    if (active !== session || !form.isConnected) return;
    await save({ id, created_at: old?.created_at, kind: 'passwordEntry', parent_id: active.id, data });
    if (active !== session) return;
    active.records.set(id, entry);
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
    if (button.isConnected) closeModal();
    rerender();
  } catch { toast('Não foi possível excluir o registro.', { error: true }); }
});
