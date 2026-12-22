import assert from 'node:assert/strict';
import test from 'node:test';
import { clampSideWidth, readSideWidth, writeSideWidth } from '../js/sidebar-resize.js';

test('sidebar width is clamped to configured and available limits', () => {
  assert.equal(clampSideWidth(100, 1200), 220);
  assert.equal(clampSideWidth(350, 1200), 350);
  assert.equal(clampSideWidth(500, 1200), 420);
  assert.equal(clampSideWidth(500, 700), 380);
});

test('sidebar width persistence ignores invalid or missing values', () => {
  const values = new Map();
  const storage = {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, value); },
  };
  assert.equal(readSideWidth(storage, 1200), null);
  values.set('hub-side-width', 'not-a-number');
  assert.equal(readSideWidth(storage, 1200), null);
  values.set('hub-side-width', '360');
  assert.equal(readSideWidth(storage, 1200), 360);
  writeSideWidth(storage, 301);
  assert.equal(values.get('hub-side-width'), '301');
});
