import { esc } from '../core.js';

export function cardFace(title, number, action = '') {
  const digits = `<b class="cc-number">${esc(number)}</b>`;
  return `<div class="cc-stack" aria-label="${esc(title || 'Cartão')}">
    <div class="cc-face cc-front">
      <div class="cc-top"><b>${esc(title || '')}</b><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M8 11a13 13 0 0 1 0 18M16 7a19 19 0 0 1 0 26M24 3a25 25 0 0 1 0 34" /></svg></div>
      <i class="cc-chip" aria-hidden="true"></i>
      ${action ? `<div class="pw-card-value">${digits}${action}</div>` : digits}
    </div>
  </div>`;
}
