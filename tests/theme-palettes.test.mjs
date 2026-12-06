import assert from 'node:assert/strict';
import test from 'node:test';

globalThis.location = { hash: '#/settings', pathname: '/', search: '' };
const importDocument = globalThis.document;
globalThis.document = { addEventListener() {} };
const { S, THEMES, applyTheme, isDark, themeId } = await import('../js/core.js');
const { viewSettings } = await import('../js/views/settings.js');
if (importDocument === undefined) delete globalThis.document;
else globalThis.document = importDocument;

test('new palettes are available in settings and the night palette enables dark mode', () => {
  const originalSettings = S.settings;
  const expected = ['brilho', 'chiclete', 'vinca', 'sorvete', 'noite'];

  try {
    for (const id of expected) {
      const theme = THEMES.find(item => item.id === id);
      assert.ok(theme, `${id} is registered`);
      assert.ok(theme.sw.length > 0);
      assert.ok(theme.sw.every(color => /^#[0-9A-F]{6}$/i.test(color)));
    }
    assert.equal(THEMES.find(item => item.id === 'brilho').sw[0], '#FCF8F3');
    assert.equal(THEMES.find(item => item.id === 'chiclete').sw[0], '#FCF8F3');

    S.settings = { ...S.settings, theme: 'noite' };
    assert.equal(themeId(), 'noite');
    assert.equal(isDark(), true);

    const root = {
      dataset: {},
      style: { removeProperty() {} },
      classList: { toggle() {} },
    };
    globalThis.document = {
      documentElement: root,
      querySelector: () => ({ setAttribute() {} }),
    };
    applyTheme();
    assert.equal(root.dataset.theme, 'noite');
    assert.equal(root.style.colorScheme, 'dark');

    const html = viewSettings();
    assert.match(html, /Paletas modo noturno/);
    for (const id of expected) assert.match(html, new RegExp(`data-v="${id}"`));
  } finally {
    S.settings = originalSettings;
    if (importDocument === undefined) delete globalThis.document;
    else globalThis.document = importDocument;
  }
});

test('theme colors use expanded Display P3 values when supported and keep sRGB fallback', () => {
  const originalSettings = S.settings;
  const originalCss = globalThis.CSS;
  const originalGetComputedStyle = globalThis.getComputedStyle;
  const originalDocument = globalThis.document;
  const values = new Map();
  const fallbackColors = {
    '--reference-pink': '#F487B5',
    '--reference-grid': 'rgb(226 112 145 / 14%)',
  };
  const root = {
    dataset: {},
    style: {
      removeProperty: key => values.delete(key),
      setProperty: (key, value) => values.set(key, value),
    },
    classList: { toggle() {} },
  };

  try {
    S.settings = {
      ...originalSettings,
      theme: 'custom',
      data: { ...originalSettings.data, customTheme: { accent: '#A86D8C' } },
    };
    globalThis.CSS = { supports: () => true };
    globalThis.getComputedStyle = () => ({ getPropertyValue: key => values.get(key) || fallbackColors[key] || '' });
    globalThis.document = {
      documentElement: root,
      querySelector: () => ({ setAttribute() {} }),
    };
    applyTheme();
    assert.match(values.get('--accent'), /^color\(display-p3 /);
    assert.match(values.get('--reference-grid'), /^color\(display-p3 /);

    globalThis.CSS = { supports: () => false };
    applyTheme();
    assert.equal(values.get('--accent'), '#A86D8C');
  } finally {
    S.settings = originalSettings;
    if (originalCss === undefined) delete globalThis.CSS;
    else globalThis.CSS = originalCss;
    if (originalGetComputedStyle === undefined) delete globalThis.getComputedStyle;
    else globalThis.getComputedStyle = originalGetComputedStyle;
    globalThis.document = originalDocument;
  }
});
