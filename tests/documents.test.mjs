import assert from 'node:assert/strict';
import test from 'node:test';
globalThis.location = { hash: '#/documents', pathname: '/', search: '?demo' };
globalThis.document = { addEventListener() {} };
const { S, today, addDays, addMonths } = await import('../js/core.js');
const { viewDocuments } = await import('../js/views/documents.js');
const { DEFS, readForm } = await import('../js/kinds.js');
const { HUBS } = await import('../js/hubs.js');
const limit = addMonths(today(), 2);
test('documents expose optional expiry, category and multiple attachments', () => {
  assert.ok(HUBS.some(([route]) => route === 'documents'));
  assert.equal(DEFS.document.files, true);
  assert.equal(DEFS.document.photos, 'many');
  const {row} = readForm({elements:{title:{value:'Exame'},cat:{value:'health'},day:{value:''},d__reference:{value:'123'}}},DEFS.document.fields,{kind:'document'});
  assert.equal(row.day, null);
  assert.equal(row.data.reference, '123');
});
test('expiry includes overdue and exactly two months ahead, ignores later dates and other records', () => {
  S.ui = {}; S.photos = [];
  S.items = [addDays(today(),-1), today(), limit, addDays(limit,1), null].map((day,i)=>({kind:'document',id:String(i),title:'Exame '+i,cat:'health',day}));
  S.items.push({kind:'task',day:today(),title:'Tarefa'});
  const html = viewDocuments();
  const alerts = html.split('class="doc-alert"')[1].split('</div>')[0];
  assert.match(alerts,/Exame 0 · venceu/);
  assert.match(alerts,/Exame 1 · vence/);
  assert.match(alerts,/Exame 2 · vence/);
  assert.doesNotMatch(alerts,/Exame [34]|Tarefa/);
  assert.match(html,/Saúde · 5/);
});
test('documents search and filters preserve file access and escape titles', () => {
  S.ui = { documentCat:'health', documentQuery:'vacinacao' };
  S.items = [{kind:'document',id:'abc',title:'Vacinação <teste>',cat:'health'}, {kind:'document',id:'def',title:'Vacinação antiga',cat:'other'}];
  S.photos = ['image/jpeg','application/pdf'].map((mime,i)=>({id:String(i),item_id:'abc',mime,path:'demo/file'+i}));
  const html = viewDocuments();
  assert.match(html,/Vacinação &lt;teste&gt;/);
  assert.doesNotMatch(html,/Vacinação antiga/);
  assert.match(html,/2 arquivos/);
  assert.match(html,/data-action="photo-view" data-id="1"/);
});
