import assert from 'node:assert/strict';
import test from 'node:test';
import {StrKey} from '@stellar/stellar-sdk';
import {createKey,disposeKey,exportBackup,importBackup,requireValidatedKey} from './backup.ts';

const account=StrKey.encodeContract(new Uint8Array(32).fill(7));
test('backup unlock restores the signing key and authenticates account metadata',async()=>{
  const fresh=createKey(account);
  assert.throws(()=>requireValidatedKey(fresh));
  const password='example test passphrase';
  const serialized=await exportBackup(fresh,password);
  const imported=await importBackup(serialized,password);
  try {
    assert.deepEqual(imported.publicKey,fresh.publicKey);
    assert.deepEqual(imported.secretKey,fresh.secretKey);
    requireValidatedKey(imported);
    await assert.rejects(importBackup(serialized,'incorrect passphrase'));
    const altered=JSON.parse(serialized);
    altered.account=StrKey.encodeContract(new Uint8Array(32).fill(8));
    await assert.rejects(importBackup(JSON.stringify(altered),password));
    altered.iterations=1;
    await assert.rejects(importBackup(JSON.stringify(altered),password),/Unsupported backup/);
  } finally {
    disposeKey(imported);
    disposeKey(fresh);
  }
  assert.throws(()=>requireValidatedKey(imported));
});

test('44 and 87 backups restore only the authenticated parameter set', async () => {
  for (const parameter of ['ML-DSA-44', 'ML-DSA-87'] as const) {
    const original = createKey(account, parameter);
    const password = 'test-only backup password';
    const serialized = await exportBackup(original, password);
    const restored = await importBackup(serialized, password);
    try {
      assert.deepEqual(restored.publicKey, original.publicKey);
      assert.deepEqual(restored.secretKey, original.secretKey);
      const rewritten = JSON.parse(serialized);
      rewritten.algorithm = 'ML-DSA-65';
      await assert.rejects(importBackup(JSON.stringify(rewritten), password));
    } finally {
      disposeKey(original);
      disposeKey(restored);
    }
  }
});
