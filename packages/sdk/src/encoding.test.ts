import test from 'node:test';
import assert from 'node:assert/strict';
import {StrKey,hash,Networks} from '@stellar/stellar-sdk';
import {ml_dsa65} from '@noble/post-quantum/ml-dsa.js';
import {digest,possession} from './encoding.ts';
const account=StrKey.encodeContract(Buffer.alloc(32,7));
test('digest binds account, domain, epoch and payload',()=>{
 const base=digest('qshield.auth.v1',account,0,Buffer.alloc(32));
 for(const other of [digest('other',account,0,Buffer.alloc(32)),digest('qshield.auth.v1',account,1,Buffer.alloc(32)),digest('qshield.auth.v1',StrKey.encodeContract(Buffer.alloc(32,8)),0,Buffer.alloc(32)),digest('qshield.auth.v1',account,0,Buffer.alloc(32,1))])assert.notDeepEqual(base,other);
 assert.throws(()=>digest('x',account,-1,Buffer.alloc(0)));
});
test('successor possession uses a separate signing domain',()=>{
 const keys=ml_dsa65.keygen();const sig=possession(account,0,keys.publicKey,account,keys.secretKey);
 assert.equal(sig.length,3309);
 assert.equal(ml_dsa65.verify(sig,digest('qshield.auth.v1',account,0,Buffer.alloc(32)),keys.publicKey,{context:Buffer.from('qshield.auth.v1')}),false);
 keys.secretKey.fill(0);
});
