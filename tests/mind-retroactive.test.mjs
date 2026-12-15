import assert from 'node:assert/strict';
import test from 'node:test';

globalThis.location = { search: '', pathname: '/', hash: '#/mind?tab=mood' };
const importDocument = globalThis.document;
globalThis.document = { addEventListener() {} };
const { VIEWS_LIFE } = await import('../js/views/life.js');
if (importDocument === undefined) delete globalThis.document;
else globalThis.document = importDocument;

test('the removed mood and trigger routes fall back to therapy', () => {
  const html = VIEWS_LIFE.mind({ tab: 'mood' });
  assert.doesNotMatch(html, /Como você está|data-form="mood-note"|Humor em cada dia/);
  assert.doesNotMatch(html, /Gatilhos|Registrar gatilho/);
  assert.match(html, /Notas da sessão/);
});

test('old mood and gratitude routes fall back to the first mental wellness tab', () => {
  const html = VIEWS_LIFE.mind({ tab: 'journal' });
  assert.doesNotMatch(html, /Diário e gratidão|grat-write|journal-write|data-kind="journal"/);
  assert.doesNotMatch(html, /data-form="mood-note"|Como você está/);
  assert.match(html, /Notas de terapia/);
});
