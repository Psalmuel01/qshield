import assert from 'node:assert/strict';
import test from 'node:test';
import {Address,Contract,StrKey,nativeToScVal,rpc,xdr} from '@stellar/stellar-sdk';
import {checkInvocation,NATIVE_ASSET,QShieldClient} from './client.ts';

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
  assert.throws(()=>checkInvocation(new xdr.SorobanAuthorizationEntry({credentials,rootInvocation:new xdr.SorobanAuthorizedInvocation({
    function:invocation.function,subInvocations:[invocation],
  })}),operation));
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
