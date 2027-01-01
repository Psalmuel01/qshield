import assert from 'node:assert/strict';
import test from 'node:test';
import {Account,Address,Contract,Keypair,Networks,SorobanDataBuilder,StrKey,TransactionBuilder,nativeToScVal,rpc,xdr} from '@stellar/stellar-sdk';
import {checkInvocation,NATIVE_ASSET,QShieldClient} from './client.ts';
import {verifyEvidence} from './evidence.ts';

test('intent validation requires the exact function arguments and a flat authorization tree',()=>{
  const account=StrKey.encodeContract(new Uint8Array(32).fill(7));
  const recipient=StrKey.encodeEd25519PublicKey(new Uint8Array(32).fill(8));
  const args=[new Address(account).toScVal(),new Address(recipient).toScVal(),nativeToScVal(200n,{type:'i128'})];
  const operation=new Contract(NATIVE_ASSET).call('transfer',...args);
  const credentials=xdr.SorobanCredentials.sorobanCredentialsSourceAccount();
  const invocation=new xdr.SorobanAuthorizedInvocation({
    function:xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(new xdr.InvokeContractArgs({
      contractAddress:new Address(NATIVE_ASSET).toScAddress(),functionName:'transfer',args,
    })),subInvocations:[],
  });
  const entry=new xdr.SorobanAuthorizationEntry({credentials,rootInvocation:invocation});
  checkInvocation(entry,operation);
  assert.throws(()=>checkInvocation(entry,new Contract(NATIVE_ASSET).call('transfer',args[0],args[1],nativeToScVal(201n,{type:'i128'}))));
  assert.throws(()=>checkInvocation(entry,new Contract(account).call('transfer',...args)));
  assert.throws(()=>checkInvocation(entry,new Contract(NATIVE_ASSET).call('approve',...args)));
  assert.throws(()=>checkInvocation(new xdr.SorobanAuthorizationEntry({credentials,rootInvocation:new xdr.SorobanAuthorizedInvocation({
    function:invocation.function,subInvocations:[invocation],
  })}),operation));
});

test('a restore preamble stops the transaction without review, signing, or submission',async()=>{
  const server=new rpc.Server('https://soroban-testnet.stellar.org');
  const source=StrKey.encodeEd25519PublicKey(new Uint8Array(32).fill(8));
  server.getNetwork=async()=>({friendbotUrl:'',passphrase:Networks.TESTNET,protocolVersion:'30'});
  server.getAccount=async()=>new Account(source,'1');
  const simulation={
    id:'restore',latestLedger:10,events:[],_parsed:true,transactionData:new SorobanDataBuilder(),minResourceFee:'10',
    result:{auth:[],retval:xdr.ScVal.scvVoid()},
  };
  server.sendTransaction=async()=>assert.fail('Archive must stop submission');
  const client=new QShieldClient('0'.repeat(64),server);
  const embedded=new xdr.SorobanTransactionData({...simulation.transactionData.build().toXdrObject(),
    ext:xdr.SorobanTransactionDataExt.resourceExt(new xdr.SorobanResourcesExtV0({archivedSorobanEntries:[0]})),
    resources:simulation.transactionData.build().resources,
  });
  for (const response of [
    {...simulation,restorePreamble:{minResourceFee:'25',transactionData:new SorobanDataBuilder()}},
    {...simulation,transactionData:new SorobanDataBuilder(embedded)},
  ]) {
    server.simulateTransaction=async()=>response;
    await assert.rejects(client.execute(
      {address:source,sign:async()=>assert.fail('Archive must stop signing')},
      new Contract(NATIVE_ASSET).call('balance',new Address(source).toScVal()),'archived balance',
      async()=>assert.fail('Archive must stop review'),async()=>assert.fail('Archive must stop journaling'),
    ),/explicit restore/);
  }
});

test('reset-equivalent RPC responses preserve historical evidence as unavailable',async()=>{
  const server=new rpc.Server('https://soroban-testnet.stellar.org');
  const account=StrKey.encodeContract(new Uint8Array(32).fill(7));
  const feeSource=StrKey.encodeEd25519PublicKey(new Uint8Array(32).fill(8));
  const wasmHash='0'.repeat(64);
  server.getNetwork=async()=>({friendbotUrl:'',passphrase:Networks.TESTNET,protocolVersion:'30'});
  server.getTransaction=async txHash=>({status:rpc.Api.GetTransactionStatus.NOT_FOUND,txHash,
    oldestLedger:1,latestLedger:10,oldestLedgerCloseTime:100,latestLedgerCloseTime:120});
  server.getContractInstance=async()=>{throw Error('Contract instance was not found');};
  server.sendTransaction=async()=>assert.fail('Evidence verification must never write');
  const transactions=Array.from({length:6},(_,i)=>({hash:String(i+1).repeat(64),ledger:1000+i}));
  const result=await verifyEvidence({schemaVersion:1,network:'TESTNET',account,feeSource,wasmHash,transactions},wasmHash,server);
  assert.equal(result.currentState.verification,'unavailable_or_mismatch');
  assert.deepEqual(result.receipts.map(({hash,ledger})=>({hash,ledger})),transactions);
  assert.ok(result.receipts.every(receipt=>receipt.verification==='unavailable'));
});

test('unknown recovery clears only when complete RPC history covers the expired submission',async()=>{
  const server=new rpc.Server('https://soroban-testnet.stellar.org');
  let oldestLedgerCloseTime=101, latestLedgerCloseTime=150;
  server.getTransaction=async txHash=>({
    status:rpc.Api.GetTransactionStatus.NOT_FOUND,txHash,oldestLedger:1,latestLedger:12,
    oldestLedgerCloseTime,latestLedgerCloseTime,
  });
  const client=new QShieldClient('0'.repeat(64),server);
  const pending={hash:'1'.repeat(64),recordedAt:100,expiresAt:140};
  assert.equal((await client.recover(pending)).status,'NOT_FOUND');
  oldestLedgerCloseTime=90;
  latestLedgerCloseTime=139;
  assert.equal((await client.recover(pending)).status,'NOT_FOUND');
  latestLedgerCloseTime=141;
  assert.equal((await client.recover(pending)).status,'EXPIRED_UNOBSERVED');
});

test('duplicate RPC response and poll timeout retain the original hash without another send',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const server=new rpc.Server('https://soroban-testnet.stellar.org');
  const key=Keypair.random();
  const source=key.publicKey();
  const client=new QShieldClient('0'.repeat(64),server);
  const operation=new Contract(NATIVE_ASSET).call('balance',new Address(source).toScVal());
  client.prepare=async()=>new TransactionBuilder(new Account(source,'1'),{fee:'1000',networkPassphrase:Networks.TESTNET})
    .addOperation(operation).setTimeout(120).build();
  let broadcasts=0, lookups=0, journaled='';
  let firstLookup!:()=>void;
  const started=new Promise<void>(resolve=>{firstLookup=resolve;});
  server.sendTransaction=async tx=>{
    broadcasts++;
    assert.equal(Buffer.from(tx.hash()).toString('hex'),journaled);
    return {status:'DUPLICATE',hash:journaled,latestLedger:5,latestLedgerCloseTime:100};
  };
  server.getTransaction=async txHash=>{
    assert.equal(txHash,journaled);
    if (++lookups===1) firstLookup();
    return {status:rpc.Api.GetTransactionStatus.NOT_FOUND,txHash,oldestLedger:1,latestLedger:5,
      oldestLedgerCloseTime:90,latestLedgerCloseTime:100};
  };
  const rejected=assert.rejects(client.execute({address:source,async sign(envelope){
    const tx=TransactionBuilder.fromXDR(envelope,Networks.TESTNET);
    tx.sign(key);
    return tx.toXDR();
  }},operation,'Testnet fixture',async()=>true,async hash=>{journaled=hash;}),/Outcome unknown/);
  await started;
  for(let i=0;i<35;i++) {
    await new Promise<void>(resolve=>setImmediate(resolve));
    t.mock.timers.tick(1500);
  }
  await rejected;
  assert.match(journaled,/^[a-f0-9]{64}$/);
  assert.equal(broadcasts,1);
  assert.equal(lookups,35);
});

test('missing contract state fails closed without fetching code or balance',async()=>{
  const server=new rpc.Server('https://soroban-testnet.stellar.org');
  server.getContractInstance=async()=>{throw Error('Contract instance was not found');};
  server.getContractWasmByContractId=async()=>{assert.fail('Missing instance must stop WASM lookup');};
  server.simulateTransaction=async()=>{assert.fail('Missing instance must stop simulation');};
  const client=new QShieldClient('0'.repeat(64),server);
  const contract=StrKey.encodeContract(new Uint8Array(32).fill(7));
  const source=StrKey.encodeEd25519PublicKey(new Uint8Array(32).fill(8));
  await assert.rejects(client.inspect(contract,source),/instance was not found/);
});

test('an RPC outage stops a transaction before review, signing, journaling or submission',async()=>{
  const server=new rpc.Server('https://soroban-testnet.stellar.org');
  server.getNetwork=async()=>{throw Error('RPC unavailable');};
  server.sendTransaction=async()=>{assert.fail('Unavailable network must stop submission');};
  const client=new QShieldClient('0'.repeat(64),server);
  const source=StrKey.encodeEd25519PublicKey(new Uint8Array(32).fill(8));
  const token=new Contract(NATIVE_ASSET);
  await assert.rejects(client.execute(
    {address:source,sign:async()=>assert.fail('Unavailable network must stop signing')},
    token.call('balance',new Address(source).toScVal()),'test operation',
    async()=>assert.fail('Unavailable network must stop review'),
    async()=>assert.fail('Unavailable network must stop writing a pending journal'),
  ),/RPC unavailable/);
});
