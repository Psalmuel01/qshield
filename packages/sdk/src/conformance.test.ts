import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {ml_dsa44,ml_dsa65,ml_dsa87} from '@noble/post-quantum/ml-dsa.js';

test('published NIST ACVP pure ML-DSA vectors',async()=>{
  const implementations = [['44-',ml_dsa44],['',ml_dsa65],['87-',ml_dsa87]] as const;
  for (const [prefix,implementation] of implementations) {
    for (const name of ['valid','invalid']) {
      const fixture=(part:string)=>readFile(new URL(`../../../contracts/qshield-account/fixtures/${prefix}${name}-${part}.bin`,import.meta.url));
      const [publicKey,message,context,signature]=await Promise.all(['pk','message','context','signature'].map(fixture));
      assert.equal(implementation.verify(signature,message,publicKey,{context}),name==='valid',prefix+name);
    }
  }
});
