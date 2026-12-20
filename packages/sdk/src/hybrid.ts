import {Address,Keypair,xdr} from '@stellar/stellar-sdk';
import {algorithms,concat,digest,keyAlgorithm} from './encoding.ts';
import type {KeyMaterial} from './backup.ts';

const encode=new TextEncoder();

export function hybridProof(key: KeyMaterial, ed: Keypair, asset: string, epoch: number, purpose:'init'|'rotate') {
  const domain=`qshield.hybrid.${purpose}.v1`;
  const body=concat(xdr.ScVal.scvBytes(key.publicKey).toXdr(),
    xdr.ScVal.scvBytes(ed.rawPublicKey()).toXdr(),new Address(asset).toScVal().toXdr());
  const message=digest(domain,key.account,epoch,body);
  return {pq:algorithms[keyAlgorithm(key.publicKey)].sign(message,key.secretKey,{context:encode.encode(domain)}),
    ed:ed.sign(message)};
}

export function hybridSignatures(key: KeyMaterial, ed: Keypair, epoch: number, payload: Uint8Array) {
  const domain='qshield.hybrid.auth.v1';
  const message=digest(domain,key.account,epoch,payload);
  return {pq:algorithms[keyAlgorithm(key.publicKey)].sign(message,key.secretKey,{context:encode.encode(domain)}),
    ed:ed.sign(message)};
}

export function hybridAuthorizationValue(epoch:number,pq:Uint8Array,ed:Uint8Array) {
  return xdr.ScVal.scvMap([
    new xdr.ScMapEntry({key:xdr.ScVal.scvSymbol('ed_signature'),val:xdr.ScVal.scvBytes(ed)}),
    new xdr.ScMapEntry({key:xdr.ScVal.scvSymbol('epoch'),val:xdr.ScVal.scvU32(epoch)}),
    new xdr.ScMapEntry({key:xdr.ScVal.scvSymbol('pq_signature'),val:xdr.ScVal.scvBytes(pq)}),
  ]);
}
