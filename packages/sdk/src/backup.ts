import {StrKey} from '@stellar/stellar-sdk';
import {algorithms, hex, keyAlgorithm, parseAlgorithm, type Algorithm} from './encoding.ts';

const encoder = new TextEncoder();
const iterations = 600_000;
const legacyFormat = 'qshield-testnet-ml-dsa-65-v1';
const format = 'qshield-testnet-mldsa-v2';
const validated = new WeakSet<KeyMaterial>();
export type KeyMaterial = {account: string; seed: Uint8Array; publicKey: Uint8Array; secretKey: Uint8Array; deploymentSalt?: Uint8Array};
export function createKey(account: string, algorithm: Algorithm = 'ML-DSA-65'): KeyMaterial {
  if (!StrKey.isValidContract(account)) throw Error('Expected a Stellar contract address');
  const seed = crypto.getRandomValues(new Uint8Array(32));
  return {account, seed, ...algorithms[algorithm].keygen(seed)};
}
export function disposeKey(key: KeyMaterial) {
  validated.delete(key);
  key.seed.fill(0);
  key.secretKey.fill(0);
}
export function requireValidatedKey(key: KeyMaterial) {
  if (!validated.has(key)) throw Error('Import and unlock the encrypted backup before signing');
}
function decode(value: unknown, length: number) {
  if (typeof value !== 'string' || value.length !== length * 2 || !/^[0-9a-f]+$/.test(value)) throw Error('Invalid backup encoding');
  return Uint8Array.from(value.match(/../g)!, pair => parseInt(pair, 16));
}
async function derive(password: string, salt: Uint8Array<ArrayBuffer>, usage: 'encrypt' | 'decrypt') {
  const encoded = encoder.encode(password);
  try {
    if (encoded.length < 12 || encoded.length > 1024) throw Error('Use a password of 12 to 1024 UTF-8 bytes');
    const material = await crypto.subtle.importKey('raw', encoded, 'PBKDF2', false, ['deriveKey']);
    return await crypto.subtle.deriveKey({name:'PBKDF2', hash:'SHA-256', salt, iterations}, material, {name:'AES-GCM',length:256}, false, [usage]);
  } finally {
    encoded.fill(0);
  }
}
export async function exportBackup(key: KeyMaterial, password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const header = {format, account:key.account, publicKey:hex(key.publicKey), iterations, algorithm:keyAlgorithm(key.publicKey),
    ...(key.deploymentSalt ? {deploymentSalt:hex(key.deploymentSalt)} : {})};
  const cipher = await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(JSON.stringify(header))}, await derive(password,salt,'encrypt'), Uint8Array.from(key.seed));
  return JSON.stringify({...header,salt:hex(salt),iv:hex(iv),ciphertext:hex(new Uint8Array(cipher))});
}
export async function importBackup(serialized: string, password: string): Promise<KeyMaterial> {
  if (serialized.length > 8192) throw Error('Backup file is too large');
  const data = JSON.parse(serialized);
  if ((data?.format !== format && data?.format !== legacyFormat) || data.iterations !== iterations || !StrKey.isValidContract(data.account)) throw Error('Unsupported backup');
  const salt = decode(data.salt,16), iv = decode(data.iv,12), cipher = decode(data.ciphertext,48);
  const algorithm = data.format === legacyFormat ? 'ML-DSA-65' : parseAlgorithm(data.algorithm);
  const expectedLength = algorithms[algorithm].lengths.publicKey!;
  decode(data.publicKey,expectedLength);
  const base = {format:data.format,account:data.account,publicKey:data.publicKey,iterations};
  const deploymentSalt = data.format === format && data.deploymentSalt !== undefined ? decode(data.deploymentSalt,32) : undefined;
  const header = data.format === legacyFormat ? base : {...base,algorithm,
    ...(deploymentSalt ? {deploymentSalt:hex(deploymentSalt)} : {})};
  const aesKey = await derive(password,salt,'decrypt');
  const plaintext = await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:encoder.encode(JSON.stringify(header))}, aesKey, cipher)
    .catch(()=>{throw Error('Unable to unlock backup. Check the password and file integrity.');});
  const seed = new Uint8Array(plaintext);
  const key = {account:data.account,seed,...algorithms[algorithm].keygen(seed),deploymentSalt};
  if (hex(key.publicKey) !== data.publicKey) {
    disposeKey(key);
    throw Error('Backup public key mismatch');
  }
  validated.add(key);
  return key;
}
