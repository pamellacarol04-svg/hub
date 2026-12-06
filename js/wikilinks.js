const pendingSelectionWraps = new WeakMap();

export function completeWikilinkBrackets(event) {
  const field = event.target;
  if (!field.matches?.('[data-wikilink-input]') || event.isComposing || event.inputType !== 'insertText') return false;

  const { value, selectionStart: start, selectionEnd: end } = field;
  const pendingWrap = pendingSelectionWraps.get(field);

  if (pendingWrap) {
    pendingSelectionWraps.delete(field);
    if (
      event.data === '[' &&
      start === end &&
      start === pendingWrap.start + 1 &&
      value.slice(pendingWrap.start, pendingWrap.start + 1 + pendingWrap.text.length) === `[${pendingWrap.text}` &&
      (field.maxLength < 0 || value.length + 3 <= field.maxLength)
    ) {
      event.preventDefault();
      field.setRangeText(`[[${pendingWrap.text}]]`, pendingWrap.start, pendingWrap.start + 1 + pendingWrap.text.length, 'end');
      field.setSelectionRange(pendingWrap.start + 2, pendingWrap.start + 2);
      field.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    }
  }

  if (event.data === '[' && start < end && (field.maxLength < 0 || value.length + 4 <= field.maxLength)) {
    const text = value.slice(start, end);
    event.preventDefault();
    field.setRangeText(`[${text}`, start, end, 'end');
    field.setSelectionRange(start + 1, start + 1);
    pendingSelectionWraps.set(field, { start, text });
    field.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  }

  if (start !== end) return false;

  if (event.data === '[' && value[start - 1] === '[' && (field.maxLength < 0 || value.length + 3 <= field.maxLength)) {
    event.preventDefault();
    field.setRangeText('[]]', start, end, 'end');
    field.setSelectionRange(start + 1, start + 1);
    field.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  }

  if (event.data === ']' && value[start] === ']' && value.slice(0, start).lastIndexOf('[[') > value.slice(0, start).lastIndexOf(']]')) {
    event.preventDefault();
    field.setSelectionRange(start + 1, start + 1);
    return true;
  }

  return false;
}
