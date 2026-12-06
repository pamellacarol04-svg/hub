import assert from 'node:assert/strict';
import test from 'node:test';
import { completeWikilinkBrackets } from '../js/wikilinks.js';

function makeTextarea(value, position, { wikilinks = true, maxLength = 20000, selectionEnd = position } = {}) {
  return {
    value,
    selectionStart: position,
    selectionEnd,
    maxLength,
    inputEvents: [],
    matches: selector => wikilinks && selector === '[data-wikilink-input]',
    setRangeText(text, start, end) {
      this.value = this.value.slice(0, start) + text + this.value.slice(end);
      this.selectionStart = this.selectionEnd = start + text.length;
    },
    setSelectionRange(start, end) {
      this.selectionStart = start;
      this.selectionEnd = end;
    },
    dispatchEvent(event) {
      this.inputEvents.push(event);
      return true;
    },
  };
}

function beforeInput(target, data) {
  return {
    target,
    data,
    inputType: 'insertText',
    defaultPrevented: false,
    preventDefault() {
      this.defaultPrevented = true;
    },
  };
}

test('typing the second opening bracket inserts a closing pair and leaves the caret inside', () => {
  const field = makeTextarea('[', 1);
  const event = beforeInput(field, '[');

  assert.equal(completeWikilinkBrackets(event), true);
  assert.equal(event.defaultPrevented, true);
  assert.equal(field.value, '[[]]');
  assert.equal(field.selectionStart, 2);
  assert.equal(field.inputEvents.length, 1);
});

test('typing closing brackets moves over the generated pair without duplicating them', () => {
  const field = makeTextarea('[[Title]]', 7);
  const firstClose = beforeInput(field, ']');
  const secondClose = beforeInput(field, ']');

  assert.equal(completeWikilinkBrackets(firstClose), true);
  assert.equal(field.selectionStart, 8);
  assert.equal(completeWikilinkBrackets(secondClose), true);
  assert.equal(field.selectionStart, 9);
  assert.equal(field.value, '[[Title]]');
});

test('typing two opening brackets wraps the selected text and leaves the caret inside', () => {
  const field = makeTextarea('Before selected word after', 7, { selectionEnd: 20 });
  const firstBracket = beforeInput(field, '[');
  const secondBracket = beforeInput(field, '[');

  assert.equal(completeWikilinkBrackets(firstBracket), true);
  assert.equal(field.value, 'Before [selected word after');
  assert.equal(field.selectionStart, 8);

  assert.equal(completeWikilinkBrackets(secondBracket), true);
  assert.equal(field.value, 'Before [[selected word]] after');
  assert.equal(field.selectionStart, 9);
  assert.equal(field.inputEvents.length, 2);
});

test('does not auto-complete outside a wikilink field', () => {
  const plainField = makeTextarea('[', 1, { wikilinks: false });
  assert.equal(completeWikilinkBrackets(beforeInput(plainField, '[')), false);
  assert.equal(plainField.value, '[');
});
