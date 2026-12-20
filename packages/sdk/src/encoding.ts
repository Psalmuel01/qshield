import {Address, Networks, hash, xdr} from '@stellar/stellar-sdk';
import {ml_dsa44, ml_dsa65, ml_dsa87} from '@noble/post-quantum/ml-dsa.js';
export const algorithms = {'ML-DSA-44': ml_dsa44, 'ML-DSA-65': ml_dsa65, 'ML-DSA-87': ml_dsa87} as const;
export type Algorithm = keyof typeof algorithms;
export function parseAlgorithm(value: unknown): Algorithm {
  if (value !== 'ML-DSA-44' && value !== 'ML-DSA-65' && value !== 'ML-DSA-87') throw Error('Unsupported ML-DSA parameter set');
  return value;
}
export function keyAlgorithm(publicKey: Uint8Array): Algorithm {
  if (publicKey.length === 1312) return 'ML-DSA-44';
  if (publicKey.length === 1952) return 'ML-DSA-65';
  if (publicKey.length === 2592) return 'ML-DSA-87';
  throw Error('Unsupported ML-DSA public key length');
}
export const NETWORK = Networks.TESTNET;
const utf8 = new TextEncoder();
export function hex(bytes: Uint8Array) {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}
export function concat(...parts: Uint8Array[]) {
  const joined = new Uint8Array(parts.reduce((size, part) => size + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    joined.set(part, offset);
    offset += part.length;
  }
  return joined;
}
export function digest(domain: string, account: string, epoch: number, body: Uint8Array) {
  if (!Number.isInteger(epoch) || epoch < 0 || epoch > 0xffffffff) throw Error('Invalid epoch');
  const epochBytes = new Uint8Array(4);
  new DataView(epochBytes.buffer).setUint32(0, epoch);
  return hash(concat(utf8.encode(domain), hash(utf8.encode(NETWORK)), new Address(account).toScVal().toXdr(), epochBytes, body));
}
export function signAuth(account: string, epoch: number, payload: Uint8Array, secretKey: Uint8Array, algorithm: Algorithm = 'ML-DSA-65') {
  const domain = 'qshield.auth.v1';
  const signature = algorithms[algorithm].sign(digest(domain, account, epoch, payload), secretKey, {context: utf8.encode(domain)});
  return xdr.ScVal.scvMap([
    new xdr.ScMapEntry({key: xdr.ScVal.scvSymbol('epoch'), val: xdr.ScVal.scvU32(epoch)}),
    new xdr.ScMapEntry({key: xdr.ScVal.scvSymbol('pq_signature'), val: xdr.ScVal.scvBytes(signature)}),
  ]);
}
export function possession(account: string, epoch: number, publicKey: Uint8Array, asset: string, secretKey: Uint8Array, purpose: 'rotate' | 'init' = 'rotate', signingAlgorithm = keyAlgorithm(publicKey)) {
  const domain = `qshield.${purpose}.pop.v1`;
  const body = concat(xdr.ScVal.scvBytes(publicKey).toXdr(), new Address(asset).toScVal().toXdr());
  return algorithms[signingAlgorithm].sign(digest(domain, account, epoch, body), secretKey, {context: utf8.encode(domain)});
}
