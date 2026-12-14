import assert from 'node:assert/strict';
import test from 'node:test';

globalThis.location = { hash: '#/career?tab=crm', pathname: '/', search: '' };
const { S, addDays, today } = await import('../js/core.js');
const previousDocument = globalThis.document;
globalThis.document = { addEventListener() {} };
const { VIEWS_WORK } = await import('../js/views/work.js');
if (previousDocument === undefined) delete globalThis.document;
else globalThis.document = previousDocument;

test('contact cards present relationship category and family sheet access in the new layout', () => {
  const previousItems = S.items;
  S.items = [{
    id: 'contact-layout-test',
    kind: 'contact',
    title: 'Priya Shah',
    cat: 'mentor',
    day: addDays(today(), -4),
    body: 'Ask about pricing workshops.',
    data: {
      company: 'Juniper Studio',
      role: 'Designer',
      next: addDays(today(), -1),
    },
  }];

  try {
    const crm = VIEWS_WORK.career({ tab: 'crm' });

    assert.match(crm, /class="contact"/);
    assert.match(crm, /class="contact-cover"/);
    assert.match(crm, /class="contact-tag">Mentor<\/span>/);
    assert.doesNotMatch(crm, /contact-status|nudge-line|Retorno atrasado|para retornar/);
    assert.match(crm, /Designer, Juniper Studio/);
    assert.doesNotMatch(crm, /contact-meta|Conversamos hoje/);
    assert.ok(crm.includes('#/career?tab=crm&contact=contact-layout-test'));
    assert.match(crm, /class="btn sm contact-edit" data-action="edit"/);
    assert.match(crm, /Ask about pricing workshops\./);
  } finally {
    S.items = previousItems;
  }
});

test('contact cover uses validated HEX colors and omits return labels', () => {
  const previousItems = S.items;
  S.items = [{
    id: 'contact-no-return-test',
    kind: 'contact',
    title: 'Sam Okafor',
    cat: 'client',
    data: {},
  }];

  try {
    const crm = VIEWS_WORK.career({ tab: 'crm' });

    assert.doesNotMatch(crm, /contact-status|Sem retorno/);
    assert.doesNotMatch(crm, /contact-color|> HEX/);
    S.items[0].data.coverColor = 'ffbde8';
    assert.match(VIEWS_WORK.career({ tab: 'crm' }), /style="--tone:#FFBDE8"/);
    S.items[0].data.coverColor = '#000000;display:none';
    assert.doesNotMatch(VIEWS_WORK.career({ tab: 'crm' }), /style="--tone:/);
  } finally {
    S.items = previousItems;
  }
});

test('legacy vault protects document numbers and binds them to the contact', async () => {
  const { unlockContact } = await import('../js/views/family-sheet.js');
  const { DEFS, readForm } = await import('../js/kinds.js');
  const fields = { cpf: 'example-number', street: 'Test street' };
  const salt = new Uint8Array(16), iv = new Uint8Array(12);
  const password = await crypto.subtle.importKey('raw', Buffer.from('test password only'), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' }, password, {name:'AES-GCM',length:256}, false, ['encrypt']);
  const cipher = await crypto.subtle.encrypt({ name:'AES-GCM', iv, additionalData:Buffer.from('contact-v1:one') }, key, Buffer.from(JSON.stringify(fields)));
  const encode = value => Buffer.from(value).toString('base64');
  const box = {version:1,salt:encode(salt),iv:encode(iv),ciphertext:encode(cipher)};
  assert.ok(!JSON.stringify(box).includes(fields.cpf));
  assert.deepEqual((await unlockContact('one', box, 'test password only')), fields);
  await assert.rejects(unlockContact('two', box, 'test password only'));
  await assert.rejects(unlockContact('one', box, 'invalid password'));
  const old = { id: 'one', kind: 'contact', day: '2026-01-01', data: { vault: box, role: 'Designer' } };
  const form = { elements: { title: {value:'Example'}, cat: {value:'mentor'}, body: {value:''} } };
  const { row } = readForm(form, DEFS.contact.fields, old);
  assert.equal(row.day, old.day);
  assert.deepEqual(row.data, old.data);
  assert.deepEqual(DEFS.contact.fields.map(f=>f.k), ['title','cat','d.coverColor','body']);
});

test('contact route shows family data and attachments for the selected contact without a password', async () => {
  const previous = S.items;
  const previousPhotos = S.photos;
  S.photos = [{id:'doc1', item_id:'a', mime:'application/pdf', name:'Identidade.pdf'}, {id:'doc2', item_id:'b',name:'Unrelated.pdf'}];
  const route = id => VIEWS_WORK.career({ tab: 'crm', params: new URLSearchParams({ contact: id }) });
  S.items = [{ id: 'a', kind: 'contact', title: 'Ana & Bia', data: { company: 'Studio', family: { kinship: 'Irmã', cpf: 'test-only' } } },
    { id: 'b', kind: 'task', title: 'Private task' }];
  try {
    const html = route('a');
    assert.match(html, /Ana &amp; Bia/);
    assert.match(html, /Studio/);
    assert.match(html, /Irmã/);
    assert.match(html, /test-only/);
    assert.match(html, /Identidade.pdf/);
    assert.doesNotMatch(html, /Unrelated.pdf|password|cofre/i);
    const { familySheet } = await import('../js/views/family-sheet.js');
    const edit = familySheet('a', true);
    assert.match(edit, /name="cpf" type="text" value="test-only"/);
    assert.match(edit, /name="street"/);
    assert.doesNotMatch(edit, /password/);
    assert.match(route('b'), /Contato não encontrado/);
    assert.match(route('unknown'), /Contato não encontrado/);
    S.items[0].data.vault = { ciphertext: 'hidden-value' };
    assert.match(route('a'), /data-form="family-legacy"/);
    assert.doesNotMatch(route('a'), /hidden-value|name="cpf"|name="street"/);
  } finally { S.items = previous; S.photos = previousPhotos; }
});

test('saving a family sheet only updates that person and keeps previous contact data', async t => {
  const { FORMS } = await import('../js/core.js');
  const { db } = await import('../js/data.js');
  const { familySheet } = await import('../js/views/family-sheet.js');
  const previous = S.items;
  const originalForm = globalThis.FormData;
  t.after(() => { S.items = previous; globalThis.FormData = originalForm; });
  S.items = [{id:'one',kind:'contact',cat:'family',title:'Ana',data:{company:'Studio'}},
    {id:'two',kind:'contact',title:'Maria',data:{}}];
  t.mock.method(db, 'save', async (table, row) => structuredClone(row));
  globalThis.FormData = class {
    get(name) { return ({ street: 'Rua de teste', kinship: 'Prima', fullName: 'Ana' })[name] || ''; }
  };
  await FORMS['family-save']({dataset:{id:'one'},isConnected:false});
  assert.match(familySheet('one'), /Rua de teste/);
  assert.match(familySheet('one'), /Studio/);
  assert.doesNotMatch(familySheet('two'), /Rua de teste|Prima/);
  assert.deepEqual(S.items[1].data, {});
});

test('contact editor validates custom colors and restores category defaults',async()=>{
  const { DEFS, readForm, fieldHtml } = await import('../js/kinds.js');
  const field=DEFS.contact.fields.find(f=>f.k==='d.coverColor');
  assert.match(fieldHtml(field,{data:{coverColor:'#abc123'}}), /value="#ABC123"/);
  const read=value=>readForm({elements:{d__coverColor:{value}}},[field],{kind:'contact',data:{coverColor:'#123456'}});
  assert.equal(read('abc123').row.data.coverColor,'#ABC123');
  assert.equal(read('').row.data.coverColor,null);
  assert.ok(read('oops').error);
});
