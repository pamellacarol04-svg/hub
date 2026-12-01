import assert from 'node:assert/strict';
import test from 'node:test';

globalThis.location = { search: '', pathname: '/' };
const { blockColor, normalizeHexColor, DEFS } = await import('../js/kinds.js');

test('normalizes six-digit HEX colors with or without a leading hash', () => {
  assert.equal(normalizeHexColor('#a1b2c3'), '#A1B2C3');
  assert.equal(normalizeHexColor('a1b2c3'), '#A1B2C3');
});

test('rejects invalid colors and only returns safe colors for appointments', () => {
  assert.equal(normalizeHexColor('#GGGGGG'), null);
  assert.equal(blockColor({ data: { color: '#12ab34' } }), '#12AB34');
  assert.equal(blockColor({ data: { color: 'red' } }), null);
});

test('block editor and quick capture no longer offer a custom appointment color', async () => {
  assert.equal(DEFS.block.fields.some(field => field.k === 'd.color'), false);

  const previousDocument = globalThis.document;
  const modal = {
    innerHTML: '',
    className: '',
    open: false,
    showModal() { this.open = true; },
    querySelector() { return null; },
  };
  globalThis.document = {
    addEventListener() {},
    querySelector(selector) { return selector === '#modal' ? modal : null; },
  };

  try {
    const { openQuick } = await import('../js/views/common.js');
    openQuick('block');
    assert.doesNotMatch(modal.innerHTML, /Cor do compromisso \(HEX\)|name="color"/);
  } finally {
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  }
});
