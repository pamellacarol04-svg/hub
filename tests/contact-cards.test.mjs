import assert from 'node:assert/strict';
import test from 'node:test';

globalThis.location = { hash: '#/career?tab=crm', pathname: '/', search: '' };
const { S, addDays, today } = await import('../js/core.js');
const previousDocument = globalThis.document;
globalThis.document = { addEventListener() {} };
const { VIEWS_WORK } = await import('../js/views/work.js');
if (previousDocument === undefined) delete globalThis.document;
else globalThis.document = previousDocument;

test('contact cards present relationship status and follow-up details in the new layout', () => {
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

    assert.match(crm, /class="contact late"/);
    assert.match(crm, /class="contact-cover"/);
    assert.match(crm, /class="contact-tag">Mentor<\/span>/);
    assert.match(crm, /class="contact-tag contact-status is-late">Retorno atrasado<\/span>/);
    assert.match(crm, /Designer, Juniper Studio/);
    assert.match(crm, /Último contato<\/dt><dd>4 dias atrás/);
    assert.match(crm, /Ask about pricing workshops\./);
    assert.match(crm, /data-action="talked" data-id="contact-layout-test"/);
  } finally {
    S.items = previousItems;
  }
});

test('contact without a planned return clearly shows that the date is unset', () => {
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

    assert.match(crm, /class="contact-tag contact-status">Sem retorno<\/span>/);
    assert.match(crm, /<dt>Retorno<\/dt><dd[^>]*>—<\/dd>/);
  } finally {
    S.items = previousItems;
  }
});
