import test from 'node:test';
import assert from 'node:assert/strict';
import { newSalt, vaultKey, seal, unseal } from '../js/password-crypto.js';

test('vault encryption binds a record to its ID, rejects tampering and wrong phrases', async () => {
  const salt = newSalt();
  const key = await vaultKey('frase descartável de demonstração', salt);
  assert.equal(key.extractable, false);
  const entry = { name: 'Rede de teste', secret: 'senha simulada' };
  const box = await seal(key, 'one', entry);
  assert.notEqual(box.iv, (await seal(key, 'one', entry)).iv);
  assert.deepEqual(await unseal(key, 'one', box), entry);
  await assert.rejects(unseal(key, 'two', box));
  await assert.rejects(unseal(key, 'one', { ...box, ciphertext: box.ciphertext.slice(4) }));
  await assert.rejects(unseal(await vaultKey('frase incorreta', salt), 'one', box));
});

test('vault form stores only encrypted fields, locks and reopens without revealing secrets in list', async () => {
  globalThis.location = {hash:'#/documents?tab=passwords',search:'?demo',pathname:'/'};
  globalThis.document = { addEventListener(){}, querySelector(){ return null; } };
  globalThis.window = { addEventListener(){} };
  const { S, FORMS, ACTIONS } = await import('../js/core.js');
  const { db } = await import('../js/data.js');
  const { viewPasswords, clearVault } = await import('../js/views/passwords.js');
  S.items = [];
  S.me = crypto.randomUUID();
  db.save = async (_, row) => structuredClone(row);
  const error = {};
  const form = { isConnected:true, querySelector:()=>error, reset(){}, elements:{
    phrase:{value:'teste exclusivo 1234'},repeat:{value:'teste exclusivo 1234'},understood:{checked:true}
  }};
  try {
    await FORMS['pw-open'](form);
    const passwordsHtml = viewPasswords();
    assert.match(passwordsHtml, /<h1 class="hh-title">Cofre<\/h1>/);
    assert.match(passwordsHtml, /Central de Informações/);
    assert.match(passwordsHtml, /Adicionar registro/);
    assert.match(passwordsHtml, /pw-grid/);
    const values = {label:'Conta fictícia',category:'Login',login:'exemplo-falso',secret:'simulação-123',memo:'observação secreta'};
    await FORMS['pw-entry']({isConnected:false,reportValidity:()=>true,dataset:{},querySelector:()=>error,
      elements:Object.fromEntries(Object.entries(values).map(([name,value])=>[name,{value}]))});
    assert.equal(S.items.length,1);
    globalThis.document.querySelector = sel => sel === '#modal' ? {open:false} : null;
    await FORMS['pw-entry']({isConnected:true,reportValidity:()=>true,dataset:{},querySelector:()=>error,
      elements:Object.fromEntries(Object.entries(values).map(([name,value])=>[name,{value}]))});
    assert.equal(S.items.length,2);
    assert.match(viewPasswords(), /Mostrar senha/);
    assert.match(viewPasswords(), /pw-copy/);
    assert.match(viewPasswords(), /data-action="pw-edit"/);
    assert.doesNotMatch(viewPasswords(), /> Abrir</);
    const stored = JSON.stringify(S.items);
    for (const text of [...Object.values(values),form.elements.phrase.value]) assert.ok(!stored.includes(text));
    clearVault();
    assert.doesNotMatch(viewPasswords(),/Conta fictícia/);
    form.elements.phrase.value = 'frase incorreta';
    await FORMS['pw-open'](form);
    assert.match(error.textContent,/incorreta/);
    form.elements.phrase.value = form.elements.repeat.value;
    await FORMS['pw-open'](form);
    assert.match(viewPasswords(),/Conta fictícia/);
    assert.doesNotMatch(viewPasswords(),/simulação-123/);
    const cards = () => viewPasswords('', '', true);
    const card = {label:'Cartão fictício',bank:'Banco fictício',brand:'Bandeira teste',holder:'Titular teste',expiry:'13/32',secret:'4111 1111 1111 1111'};
    const saveCard = (id = '') => FORMS['pw-entry']({isConnected:true,reportValidity:()=>true,dataset:{card:'true',id},querySelector:()=>error,
      elements:Object.fromEntries(Object.entries(card).map(([name,value])=>[name,{value}]))});
    await saveCard();
    assert.match(error.textContent, /MM\/AA/);
    assert.equal(S.items.length, 2);
    card.expiry = '09/32';
    await saveCard();
    assert.equal(S.items.length, 3);
    const id = S.items.find(row => row.kind === 'passwordEntry' && row.id !== undefined &&
      !stored.includes(row.id)).id;
    for (const value of [...Object.values(card), '4111111111111111']) assert.ok(!JSON.stringify(S.items).includes(value));
    assert.doesNotMatch(viewPasswords(), /Cartão fictício/);
    assert.doesNotMatch(cards(), /Conta fictícia|Titular teste|4111/);
    assert.match(cards(), /cc-face cc-front/);
    assert.match(cards(), /cc-chip/);
    assert.match(cards(), /•••• 1111/);
    clearVault();
    assert.match(cards(), /Cartão fictício/);
    assert.doesNotMatch(cards(), /pw-open|Titular teste|4111|09\/32/);
    const dialog = {open:false, showModal(){this.open=true}, close(){this.open=false}, querySelector(){return null}};
    document.querySelector = sel => sel === '#modal' ? dialog : null;
    ACTIONS['pw-card-reveal']({dataset:{id}});
    assert.match(dialog.innerHTML, /data-request="reveal"/);
    const prompt = {...form, dataset:{request:'reveal',id}, closest:()=>dialog};
    form.elements.phrase.value = 'senha incorreta';
    await FORMS['pw-open'](prompt);
    assert.match(error.textContent, /incorreta/);
    assert.doesNotMatch(cards(), /Titular teste|4111|pw-card-copy/);
    await ACTIONS['pw-card-copy']({dataset:{id,field:'secret'}});
    form.elements.phrase.value = form.elements.repeat.value;
    await FORMS['pw-open'](prompt);
    assert.ok(cards().includes(card.secret));
    assert.match(cards(), /Titular teste/);
    for (const field of ['secret', 'holder', 'expiry']) assert.ok(cards().includes('data-field="' + field + '"'));
    await ACTIONS['pw-card-copy']({dataset:{id,field:'bank'}});
    ACTIONS['pw-card-reveal']({dataset:{id}});
    assert.doesNotMatch(cards(), /Titular teste|4111/);
    ACTIONS['pw-card-reveal']({dataset:{id}});
    assert.ok(dialog.open);
    dialog.close();
    await FORMS['pw-open'](prompt);
    assert.doesNotMatch(cards(), /Titular teste|4111/);
    ACTIONS['pw-card']({dataset:{id}});
    assert.match(dialog.innerHTML, /data-request="edit"/);
    assert.doesNotMatch(dialog.innerHTML, /Titular teste|4111/);
    dialog.close();
    await FORMS['pw-open'](form);
    assert.match(cards(), /Cartão fictício/);
    assert.doesNotMatch(cards(), /Titular teste|4111/);
    card.secret = '9876';
    await saveCard(id);
    assert.match(cards(), /•••• 9876/);
    assert.equal(S.items.length, 3);
  } finally { clearVault(); }
});
