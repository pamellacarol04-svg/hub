// Version 1: PBKDF2-SHA256, 600k rounds, 128-bit salt, AES-256-GCM, 96-bit IV.
const utf8 = new TextEncoder();
const encode = bytes => btoa(Array.from(bytes, b => String.fromCharCode(b)).join(''));
const decode = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));
const random = size => crypto.getRandomValues(new Uint8Array(size));

export const newSalt = () => encode(random(16));
export async function vaultKey(phrase, salt) {
  const material = await crypto.subtle.importKey('raw', utf8.encode(phrase), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: decode(salt), iterations: 600000, hash: 'SHA-256' },
    material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
const algorithm = (id, iv) => ({ name: 'AES-GCM', additionalData: utf8.encode('hub-passwords:v1:' + id), iv });
export async function seal(key, id, record) {
  const iv = random(12);
  const bytes = await crypto.subtle.encrypt(algorithm(id, iv), key, utf8.encode(JSON.stringify(record)));
  return { version: 1, iv: encode(iv), ciphertext: encode(new Uint8Array(bytes)) };
}
export async function unseal(key, id, box) {
  if (box.version !== 1) throw new Error('Formato desconhecido');
  const bytes = await crypto.subtle.decrypt(algorithm(id, decode(box.iv)), key, decode(box.ciphertext));
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
}
