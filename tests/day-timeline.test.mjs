import assert from 'node:assert/strict';
import test from 'node:test';

globalThis.location = { hash: '#/plan?tab=day', pathname: '/', search: '' };
const importDocument = globalThis.document;
globalThis.document = { addEventListener() {} };
const { tabDay, adjustBlock, queueRange, dayMinutes, unscheduledFields } = await import('../js/views/planners.js?v=plan-quarter-tab-removed-v1');
const { DEFS, fieldHtml, readForm } = await import('../js/kinds.js');
const { S, today, hhmm } = await import('../js/core.js');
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

test('moving a block keeps its duration and uses five-minute increments', () => {
  assert.deepEqual(adjustBlock(600, 870, 'move', 28, false), [630, 900]);
  assert.deepEqual(adjustBlock(600, 870, 'move', -800, false), [360, 630]);
  assert.deepEqual(adjustBlock(600, 870, 'move', -800, true), [0, 270]);
  assert.deepEqual(adjustBlock(600, 870, 'move', 800, true), [1169, 1439]);
});

test('each resize handle changes only its endpoint and cannot cross the other', () => {
  assert.deepEqual(adjustBlock(600, 870, 'start', -15, false), [585, 870]);
  assert.deepEqual(adjustBlock(600, 870, 'end', 30, false), [600, 900]);
  assert.deepEqual(adjustBlock(600, 870, 'end', -300, false), [600, 615]);
  assert.deepEqual(adjustBlock(600, 870, 'start', 300, false), [855, 870]);
});

test('scheduled tasks share the timeline with blocks, with duration and separate lanes', () => {
  const day = today();
  const html = renderDay([
    {kind:'task',id:'t1',title:'Tarefa marcada',day,data:{ganttFrom:'11:10',ganttTo:'15:50'}},
    {kind:'block',id:'b1',title:'Reunião',day,data:{start:'12:00',end:'13:00'}},
    {kind:'task',id:'t2',title:'Pendente',day},
    {kind:'capture',id:'c1',title:'Ideia'},
    {kind:'task',id:'t3',title:'Sem data'}
  ]);
  assert.ok(html.includes(`${hhmm('11:10')}–${hhmm('15:50')} · 4h 40m`));
  assert.match(html,/left:calc\(50%/);
  assert.match(html,/Hoje <strong>1/);
  assert.match(html,/Caixa de entrada <strong>2/);
  assert.match(html,/Agendar Pendente/);
  assert.doesNotMatch(html,/Agendar Tarefa marcada/);
});

test('queue drops use the visible range, estimate and five-minute grid', () => {
  assert.deepEqual(queueRange(1/3,false), [720,750]);
  assert.deepEqual(queueRange(0,true,45), [0,45]);
  assert.deepEqual(queueRange(35/36,false), [1410,1439]);
  assert.equal(queueRange(1,false),null);
  assert.doesNotMatch(renderDay(), /day-notes-card|Top <em>3|Mais <em>hoje/);
});

test('daily summary counts overlapping time once and includes the full day', () => {
  assert.equal(dayMinutes([]).free,1440);
  assert.deepEqual(dayMinutes([
    {kind:'task',data:{ganttFrom:'08:30',ganttTo:'10:00'}},
    {kind:'block',data:{start:'09:30',end:'10:30',meet:true}},
    {kind:'block',data:{start:'10:30',end:'11:00'}}
  ]),{task:60,meeting:30,block:30,overlap:30,free:1290});
});

test('returning a block or task clears only its hours and keeps its duration for the next drop', () => {
  for (const [kind,from,to] of [['block','start','end'],['task','ganttFrom','ganttTo']]) {
    const item = {kind,id:'return-item',title:'Teste de retorno',day:today(),status:'todo',
      data:{[from]:'09:00',[to]:'11:00',dayBackground:'#D4D7FC'}};
    const changes = unscheduledFields(item);
    assert.deepEqual(changes,{[from]:'',[to]:'',queuedMinutes:120});
    const html = renderDay([{...item,data:{...item.data,...changes}}]);
    assert.doesNotMatch(html,/class="tl-b /);
    assert.match(html,/aria-label="Agendar Teste de retorno"/);
    assert.deepEqual(queueRange(0,false,changes.queuedMinutes),[360,480]);
  }
});

test('task block color survives editing, sets contrast and can return to the default', () => {
  const field = DEFS.task.fields.find(f => f.k === 'd.dayBackground');
  const edit = (task, value) => readForm({elements:{d__dayBackground:{value}}}, [field], task);
  const task = {kind:'task',id:'t',title:'Teste',day:today(),data:{ganttFrom:'08:00',ganttTo:'08:30'}};
  const {row} = edit(task, '123abc');
  assert.match(fieldHtml(field, row), /value="#123ABC"/);
  assert.match(renderDay([row]), /background-color:#123ABC;color:#fff;/);
  assert.match(renderDay([edit(row, '#FFF1AD').row]), /background-color:#FFF1AD;color:#000;/);
  assert.equal(edit(row, '').row.data.dayBackground, null);
  assert.ok(edit(row, 'invalid').error);
});
