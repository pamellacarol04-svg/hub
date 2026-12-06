import assert from 'node:assert/strict';
import test from 'node:test';

globalThis.location = { search: '', pathname: '/' };
const { S, today, money } = await import('../js/core.js');
const { cardInvoiceDueDate, cardInvoiceLines, cardInvoiceMonth } = await import('../js/hub.js');
const previousDocument = globalThis.document;
globalThis.document = { addEventListener() {} };
const { VIEWS_WORK } = await import('../js/views/work.js');
if (previousDocument === undefined) delete globalThis.document;
else globalThis.document = previousDocument;

test('purchases after the closing day belong to the following invoice month', () => {
  assert.equal(cardInvoiceMonth('2026-11-20', 20), '2026-11');
  assert.equal(cardInvoiceMonth('2026-11-21', 20), '2026-12');
  assert.equal(cardInvoiceMonth('2026-11-26', 6), '2026-12');
  assert.equal(cardInvoiceMonth('invalid', 20), null);
});

test('invoice due date is in the invoice month and clamps to its last day', () => {
  assert.equal(cardInvoiceDueDate({ data: { dueDay: 14 } }, '2026-12'), '2026-12-14');
  assert.equal(cardInvoiceDueDate({ data: { dueDay: 31 } }, '2027-02'), '2027-02-28');
});

test('monthly invoices include installment portions and exclude income and other cards', () => {
  const card = { id: 'card-1', data: { closingDay: 20 } };
  const transactions = [
    { id: 'purchase', kind: 'txn', status: 'out', day: '2026-11-21', title: 'Notebook', amount: 100, data: { card: 'card-1', installments: 3 } },
    { id: 'income', kind: 'txn', status: 'in', day: '2026-11-22', amount: 50, data: { card: 'card-1' } },
    { id: 'other-card', kind: 'txn', status: 'out', day: '2026-11-22', amount: 80, data: { card: 'card-2' } },
  ];

  assert.deepEqual(cardInvoiceLines(card, '2026-12', transactions).map(t => [t.id, t.installmentNumber, t.installmentAmount]), [['purchase', 1, 33.33]]);
  assert.deepEqual(cardInvoiceLines(card, '2027-01', transactions).map(t => [t.installmentNumber, t.installmentAmount]), [[2, 33.33]]);
  assert.deepEqual(cardInvoiceLines(card, '2027-02', transactions).map(t => [t.installmentNumber, t.installmentAmount]), [[3, 33.34]]);
});

test('credit card view totals the next three invoice cycles across cards', () => {
  const originalItems = S.items;
  const originalUi = S.ui;
  const originalHash = globalThis.location.hash;
  const day = today();
  globalThis.location.hash = '#/money?tab=cards';
  S.items = [
    { id: 'card-1', kind: 'creditcard', title: 'Card 1', data: { closingDay: 20 } },
    { id: 'card-2', kind: 'creditcard', title: 'Card 2', data: { closingDay: 20 } },
    { id: 'installment', kind: 'txn', status: 'out', day, title: 'Purchase in installments', amount: 300, data: { card: 'card-1', installments: 3 } },
    { id: 'single', kind: 'txn', status: 'out', day, title: 'Single purchase', amount: 25, data: { card: 'card-1', installments: 1 } },
    { id: 'other-card', kind: 'txn', status: 'out', day, title: 'Other card purchase', amount: 500, data: { card: 'card-2', installments: 1 } },
  ];
  S.ui = { cardYm: 0 };

  try {
    const html = VIEWS_WORK.money({ tab: 'cards' });

    assert.match(html, /Total previsto nas próximas 3 faturas/);
    assert.ok(html.includes(money(825)), 'forecast should sum each card’s next three invoice cycles');
  } finally {
    S.items = originalItems;
    S.ui = originalUi;
    globalThis.location.hash = originalHash;
  }
});

test('credit card actions render at the end of each invoice card', () => {
  const originalItems = S.items;
  const originalUi = S.ui;
  const originalHash = globalThis.location.hash;
  const day = today();
  globalThis.location.hash = '#/money?tab=cards';
  S.items = [
    { id: 'card-1', kind: 'creditcard', title: 'Card 1', data: { closingDay: 20 } },
    { id: 'purchase', kind: 'txn', status: 'out', day, title: 'Purchase', amount: 25, data: { card: 'card-1' } },
  ];
  S.ui = { cardYm: 0 };

  try {
    const html = VIEWS_WORK.money({ tab: 'cards' });
    const tableIndex = html.indexOf('<div class="tbl-wrap">');
    const actionsIndex = html.indexOf('<span class="inline card-invoice-actions">');

    assert.ok(tableIndex >= 0);
    assert.ok(actionsIndex > tableIndex);
    assert.doesNotMatch(html.slice(0, actionsIndex), /credit-card-panel-head[\s\S]*?card-invoice-actions/);
  } finally {
    S.items = originalItems;
    S.ui = originalUi;
    globalThis.location.hash = originalHash;
  }
});
