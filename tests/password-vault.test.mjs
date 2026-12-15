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
  const { S, FORMS } = await import('../js/core.js');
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
  } finally { clearVault(); }
});
