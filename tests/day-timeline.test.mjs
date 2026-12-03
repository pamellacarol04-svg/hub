import assert from 'node:assert/strict';
import test from 'node:test';

globalThis.location = { hash: '#/plan?tab=day', pathname: '/', search: '' };
const importDocument = globalThis.document;
globalThis.document = { addEventListener() {} };
const { tabDay } = await import('../js/views/planners.js?v=plan-quarter-tab-removed-v1');
const { S, today } = await import('../js/core.js');
if (importDocument === undefined) delete globalThis.document;
else globalThis.document = importDocument;

const originalItems = S.items;
const originalUi = S.ui;
test.after(() => {
  S.items = originalItems;
  S.ui = originalUi;
});

function renderDay(blocks = [], expandNight = false) {
  const day = today();
  S.items = blocks;
  S.ui = { pday: day, expandNightTimelineDay: expandNight ? day : null };
  return tabDay();
}

function timeSlots(html) {
  const slots = [...html.matchAll(/<button class="tl-slot"[^>]*data-preset="([^"]+)"[^>]*>/g)]
    .map(([, preset]) => JSON.parse(preset.replaceAll('&quot;', '"')));
  return slots;
}

test('daily timeline compresses 00h–06h when no appointment is scheduled', () => {
  const html = renderDay();
  const slots = timeSlots(html);

  assert.match(html, /class="tl tl-night-compressed" style="--rows:36"/);
  assert.match(html, /Mostrar horários de 00h a 06h/);
  assert.equal(slots.length, 36);
  assert.deepEqual(slots[0].data, { start: '06:00', end: '06:30' });
  assert.deepEqual(slots.at(-1).data, { start: '23:30', end: '23:59' });
});

test('a daytime appointment does not expand the compressed nighttime slots', () => {
  const day = today();
  const html = renderDay([{
    kind: 'block', id: 'day-appointment', day, title: 'Compromisso diurno', cat: 'sky',
    data: { start: '09:00', end: '10:00' },
  }]);

  assert.match(html, /class="tl tl-night-compressed" style="--rows:36"/);
  assert.match(html, /Compromisso diurno/);
  assert.equal(timeSlots(html).length, 36);
});

test('daily timeline expands 00h–06h for a nighttime appointment', () => {
  const day = today();
  const html = renderDay([{
    kind: 'block', id: 'night-appointment', day, title: 'Compromisso noturno', cat: 'sky',
    data: { start: '02:00', end: '03:00' },
  }]);
  const slots = timeSlots(html);

  assert.match(html, /style="--rows:48"/);
  assert.doesNotMatch(html, /tl-night-compressed/);
  assert.equal(slots.length, 48);
  assert.deepEqual(slots[0].data, { start: '00:00', end: '00:30' });
  assert.deepEqual(slots.at(-1).data, { start: '23:30', end: '23:59' });
  assert.match(html, /Compromisso noturno/);
});

test('nighttime can be expanded manually to add a new appointment', () => {
  const html = renderDay([], true);

  assert.match(html, /aria-expanded="true">Recolher horários de 00h a 06h/);
  assert.match(html, /style="--rows:48"/);
  assert.equal(timeSlots(html).length, 48);
});
