import assert from 'node:assert/strict';
import test from 'node:test';
globalThis.location = { hash: '#/documents', pathname: '/', search: '?demo' };
globalThis.document = { addEventListener() {} };
const { S, today, addDays, addMonths } = await import('../js/core.js');
const { viewDocuments, viewDocumentDetail } = await import('../js/views/documents.js');
const { DEFS, readForm } = await import('../js/kinds.js');
const { HUBS } = await import('../js/hubs.js');
const limit = addMonths(today(), 2);
test('document tab has a secondary heading below the tabs', () => {
  S.ui = {}; S.photos = []; S.items = [];
  const subheading = '<header class="nb-heading document-tab-heading"><div><svg class="spk tab-spark" viewBox="0 0 40 40" aria-hidden="true"></svg><span class="nb-stamp">Organização</span><h2><mark>Documentos</mark></h2></div></header>';
  const html = viewDocuments('<nav class="ftabs tabs"></nav>', subheading);
  assert.match(html,/class="ftabs tabs"/);
  assert.match(html,/Organização/);
  assert.match(html,/class="spk tab-spark"/);
  assert.match(html,/><mark>Documentos<\/mark><\/h2>/);
});
test('documents expose optional expiry, category and multiple attachments', () => {
  assert.ok(HUBS.some(([route]) => route === 'documents'));
  assert.match(viewDocuments(),/<h1 class="hh-title">Cofre<\/h1>/);
  assert.ok(DEFS.document.fields.find(f => f.k === 'cat').options.some(([id,label]) => id === 'address' && label === 'Endereço'));
  assert.equal(DEFS.document.files, true);
  assert.equal(DEFS.document.photos, 'many');
  assert.match(viewDocuments(),/<span class="nb-stamp">Central de Informações<\/span>/);
  assert.match(viewDocuments(),/doc-search-actions[\s\S]*Adicionar documento/);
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

test('Document cards show category symbols without exposing attached images', () => {
  S.ui = {};
  S.items = [
    {kind:'document',id:'pdf-only',title:'RG',cat:'identity'},
    {kind:'document',id:'with-image',title:'Passaporte',cat:'identity'}
  ];
  S.photos = [
    {id:'pdf',item_id:'pdf-only',mime:'application/pdf',path:'demo/rg.pdf',name:'RG.pdf'},
    {id:'pdf2',item_id:'with-image',mime:'application/pdf',path:'demo/passaporte.pdf',name:'Passaporte.pdf'},
    {id:'image',item_id:'with-image',mime:'image/jpeg',path:'demo/passaporte.jpg',thumb:'demo/passaporte-thumb.jpg'}
  ];

  const html = viewDocuments();
  assert.equal(html.match(/class="doc-symbol"/g)?.length, 2);
  assert.doesNotMatch(html, /<img\b|data-photo=|passaporte-thumb\.jpg|pdf-chip/);
  assert.match(html, /data-action="photo-view" data-id="image"/);
});

test('document cards open a full detail page with all document fields and attachments', () => {
  S.ui = {};
  S.items = [{kind:'document',id:'doc-1',title:'CNH',cat:'identity',day:'2027-01-10',data:{reference:'ABC123'},body:'Original guardado'}];
  S.photos = [{id:'photo-1',item_id:'doc-1',mime:'application/pdf',path:'demo/cnh.pdf',name:'CNH.pdf'}];

  const html = viewDocumentDetail('doc-1');
  assert.match(html,/class="document-detail-page"/);
  assert.match(html,/Informações do Documento/);
  assert.match(html,/Vencimento/);
  assert.match(html,/Número de registro/);
  assert.match(html,/Observações/);
  assert.match(html,/Arquivos/);
  assert.match(html,/Editar/);
});

test('document detail renders CRM fields, tabs and two-column overview', () => {
  S.ui = {};
  S.items = [{kind:'document',id:'crm-1',title:'CRM',cat:'health',body:'Registro profissional',data:{
    template:'crm', issuer:'CRM-SP', status:'Ativa', cardColor:'#DDE8F7',
    fields:{holder:'Dra. Mariana Alves',number:'CRM-SP 123456',issuer:'CRM-SP',uf:'São Paulo',status:'Ativa',rqe:'RQE 45821'}
  }}];
  S.photos = [{id:'crm-pdf',item_id:'crm-1',mime:'application/pdf',path:'demo/crm.pdf',name:'CRM.pdf'}];

  const html = viewDocumentDetail('crm-1');
  assert.match(html,/Dra\. Mariana Alves/);
  assert.match(html,/•••• ••••/);
  assert.match(html,/Visão geral/);
  assert.match(html,/Arquivos/);
  assert.match(html,/Lembretes/);
  assert.match(html,/Histórico/);
  assert.match(html,/document-detail-layout/);
  assert.match(html,/document-detail-side/);
  assert.match(html,/document-image-card/);
  assert.match(html,/Trocar imagem|Adicionar imagem/);
  assert.match(html,/class="ftabs document-detail-tabs"/);
  S.ui.documentDetailTab = 'files';
  const filesHtml = viewDocumentDetail('crm-1');
  assert.match(filesHtml,/class="document-pdf-frame"/);
  assert.match(filesHtml,/data-photo="demo\/crm\.pdf"/);
  assert.match(html,/class="ftab"/);
});

test('files tab lists only PDFs while images remain in overview', () => {
  S.ui = { documentDetailTab: 'files' };
  S.items = [{kind:'document',id:'mixed-files',title:'Documento',cat:'other',data:{template:'custom'}}];
  S.photos = [
    {id:'mixed-image',item_id:'mixed-files',mime:'image/jpeg',thumb:'mixed.jpg',name:'Foto.jpg'},
    {id:'mixed-pdf',item_id:'mixed-files',mime:'application/pdf',path:'mixed.pdf',name:'Documento.pdf'}
  ];
  const html = viewDocumentDetail('mixed-files');
  assert.match(html,/Documento\.pdf/);
  assert.match(html,/document-pdf-frame/);
  assert.doesNotMatch(html,/mixed-image|Foto\.jpg|Imagem<\/small>/);

  S.ui.documentDetailTab = 'overview';
  const overview = viewDocumentDetail('mixed-files');
  assert.match(overview,/document-image-cover/);
});

test('sensitive document numbers are masked by default', () => {
  S.ui = {};
  S.items = [{kind:'document',id:'crm-mask',title:'CRM',cat:'health',data:{template:'crm',fields:{holder:'Dra. Ana',number:'CRM-SP 987654'}}}];
  S.photos = [];
  const html = viewDocumentDetail('crm-mask');
  assert.match(html,/•••• ••••/);
  assert.match(html,/document-reveal/);
  assert.doesNotMatch(html,/CRM-SP 987654/);
});

test('addresses use the document library, preserve postal zeros and support address searches', async () => {
  const { BEFORE, AFTER, editorKind, kindOf } = await import('../js/kinds.js');
  const values = {title:'Casa',d__street:'Rua das Acácias',d__streetNumber:'12A',d__district:'Centro',
    d__postalCode:'01234567',d__city:'São Paulo',d__state:'SP',d__complement:'Bloco <A>'};
  const elements = Object.fromEntries(Object.entries(values).map(([key,value])=>[key,{value}]));
  const {row} = readForm({elements}, DEFS.address.fields, {kind:kindOf('address'),id:'local1'});
  BEFORE.address(row);
  assert.equal(row.kind,'document');
  assert.equal(editorKind(row),'address');
  assert.equal(row.data.postalCode,'01234-567');
  S.ui = {documentCat:'health',documentQuery:'antiga'};
  S.photos = [];
  S.items = [row,{id:'doc2',kind:'document',cat:'other',title:'Outro documento'}];
  AFTER.address(row,true);
  assert.match(viewDocuments(), /Endereços · 1/);
  assert.doesNotMatch(viewDocuments(), /Outro documento|Sem vencimento/);
  for (const query of ['acacias','sao paulo','01234567','Centro','12A']) {
    S.ui.documentQuery = query;
    assert.match(viewDocuments(), /Copiar endereço/);
  }
  const detail = viewDocumentDetail(row.id);
  assert.match(detail,/Bloco &lt;A&gt;/);
  assert.match(detail,/01234-567/);
  assert.match(detail,/Copiar endereço/);
  assert.doesNotMatch(detail,/document-reveal/);
});
