// Log in and reset passwords for invited HUB accounts.
import { S, $, esc } from '../core.js';

const art = () => `<div class="auth-art"><div class="aa-stage" aria-hidden="true">
  <span class="aa-note aa-note-vision">visão</span><span class="aa-note aa-note-planning">planejamento</span><span class="aa-note aa-note-habits">hábitos em foco</span>
  <div class="aa-window">
    <div class="aa-chrome"><span>visão · planos · memórias</span><i></i></div>
    <div class="aa-body"><span class="aa-kick">O planejador cerebral completo</span><b class="aa-title">shift<em>.</em></b><span class="aa-tagline">Seu mundo, em um só lugar.</span></div>
  </div>
  <img class="aa-flower" src="./login-flower-capture.jpg" alt="">
  <svg class="aa-sparkle" viewBox="0 0 64 64"><path d="M32 2c5 17 13 25 30 30-17 5-25 13-30 30C27 45 19 37 2 32 19 27 27 19 32 2z"/></svg>
  <p class="aa-lede">Visão, planos, dinheiro, carreira, estudos, saúde, bem-estar, cozinha, casa, viagens, mídia, pessoas, conhecimento, foco e memórias em um único lugar conectado.</p>
</div></div>`;
const msg = () => `${S.authErr ? `<p class="error-text" role="alert">${esc(S.authErr)}</p>` : ''}${S.authMsg ? `<p class="small" role="status">${esc(S.authMsg)}</p>` : ''}`;
const field = (label, input) => `<label class="field"><span>${label}</span>${input}</label>`;

export function renderAuth() {
  const v = S.authView; const email = esc(S.authEmail || '');
  const em = field('E-mail', `<input class="input" type="email" name="email" autocomplete="email" required value="${email}">`);
  const forms = {
    login: `<h2>Bem-vindo <em>de volta</em></h2>${msg()}<form class="stack" data-form="login">${em}${field('Senha', '<input class="input" type="password" name="password" autocomplete="current-password" required>')}<button class="btn solid">Entrar</button></form>
      <p class="small">Acesso somente por convite. Use o e-mail autorizado no Supabase.</p>
      <p class="small"><button class="link" data-action="auth-view" data-v="forgot">Esqueci minha senha</button></p>
      ${S.needConfirm ? '<button class="btn" data-action="auth-view" data-v="resend">Reenviar e-mail de confirmação</button>' : '<p class="small"><button class="link" data-action="auth-view" data-v="resend">Não recebeu o e-mail de confirmação?</button></p>'}`,
    forgot: `<h2>Redefinir sua senha</h2>${msg()}<form class="stack" data-form="forgot">${em}<button class="btn solid">Enviar link de redefinição</button></form>
      <p class="small"><button class="link" data-action="auth-view" data-v="login">Voltar para o login</button></p>`,
    resend: `<h2>Reenviar e-mail de confirmação</h2>${msg()}<p class="small">Informe o e-mail usado no cadastro e enviaremos um novo link de confirmação. Abra-o neste dispositivo e entre novamente.</p><form class="stack" data-form="resend">${em}<button class="btn solid">Enviar novo link</button></form>
      <p class="small"><button class="link" data-action="auth-view" data-v="login">Voltar para o login</button></p>`,
    reset: `<h2>Escolha uma nova senha</h2>${msg()}<form class="stack" data-form="newpass">${field('Nova senha', '<input class="input" type="password" name="password" minlength="8" autocomplete="new-password" required>')}<button class="btn solid">Salvar senha</button></form>`,
  };
  $('#root').innerHTML = `<div class="auth">${art()}<div class="auth-form"><div class="auth-card">${forms[v] || forms.login}</div></div></div>`;
}

export function friendlyAuthError(m = '') {
  S.needConfirm = /email not confirmed/i.test(m);
  if (/invalid login/i.test(m)) return 'That email and password don’t match. Check them, or reset your password.';
  if (/email not confirmed/i.test(m)) return 'Your email isn’t confirmed yet. Tap the link we emailed you, or send yourself a new one below.';
  if (/already registered/i.test(m)) return 'That email already has an account. Log in instead.';
  if (/rate limit|too many/i.test(m)) return 'Too many tries. Wait a minute, then try again.';
  return m || 'Something went wrong. Try again.';
}
