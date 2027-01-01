import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {randomBytes} from 'node:crypto';
import {Address,Contract,Keypair,Operation,TransactionBuilder,authorizeInvocation,hash,nativeToScVal,rpc,scValToNative,xdr} from '@stellar/stellar-sdk';
import {QShieldClient,NATIVE_ASSET,deploymentAddress,type Wallet,type Preview,type ContractAuthorization} from '../packages/sdk/src/client.ts';
import {createKey,exportBackup,importBackup,disposeKey,type KeyMaterial} from '../packages/sdk/src/backup.ts';
import {NETWORK,hex} from '../packages/sdk/src/encoding.ts';
import {hybridProof,hybridAuthorizationValue,hybridSignatures} from '../packages/sdk/src/hybrid.ts';

const wasm=await readFile(process.env.QSHIELD_HYBRID_WASM??'contracts/target/hybrid/wasm32v1-none/release/qshield_account.wasm');
const client=new QShieldClient(hex(hash(wasm)));
const payer=Keypair.random(), ed=Keypair.random(), nextEd=Keypair.random();
const salt=randomBytes(32), account=deploymentAddress(payer.publicKey(),salt);
const token=new Contract(NATIVE_ASSET), contract=new Contract(account);
const wallet:Wallet={address:payer.publicKey(),async sign(envelope){
  const tx=TransactionBuilder.fromXDR(envelope,NETWORK);tx.sign(payer);return tx.toXDR();
}};
type State = Awaited<ReturnType<typeof snapshot>>;
const report={schemaVersion:1,network:'TESTNET',policy:'Ed25519 AND ML-DSA',wasmHash:client.wasmHash,account,asset:NATIVE_ASSET,
  feeSource:wallet.address,transactions:[] as object[],checks:[] as object[],before:null as object|null,after:null as object|null,
  beforeRotation:null as State['evidence']|null,afterRotation:null as State['evidence']|null,
  completedAt:null as string|null,failure:null as string|null};
await mkdir('reports',{recursive:true});
const keys:KeyMaterial[]=[];
let pending='', preview:Preview|undefined;
const save=()=>writeFile(process.env.QSHIELD_HYBRID_REPORT_PATH??'reports/hybrid-testnet.json',JSON.stringify(report,(_key,value)=>typeof value==='bigint'?String(value):value,2)+'\n');
async function make(algorithm:'ML-DSA-44'|'ML-DSA-87'){
  const fresh=createKey(account,algorithm);
  try {
    const password=randomBytes(32).toString('hex');
    const key=await importBackup(await exportBackup(fresh,password),password);
    keys.push(key);return key;
  } finally {disposeKey(fresh);}
}
const address=(a:string)=>new Address(a).toScVal();
const spend=()=>token.call('transfer',address(account),address(wallet.address),nativeToScVal(10000n,{type:'i128'}));
function auth(key:KeyMaterial, signer:Keypair,epoch:number):ContractAuthorization {
  return {key,epoch,sign(payload){
    const both=hybridSignatures(key,signer,epoch,payload);
    return hybridAuthorizationValue(epoch,both.pq,both.ed);
  }};
}
async function confirm(name:string,operation:xdr.Operation,authorization?:ContractAuthorization){
  const receipt=await client.execute(wallet,operation,name,async info=>{preview=info;return true;},async hash=>{pending=hash;},authorization);
  if (receipt.status!=='SUCCESS') throw Error(`${name} failed: ${pending}`);
  report.transactions.push({name,hash:pending,ledger:receipt.ledger,feeStroops:receipt.resultXdr.feeCharged,resources:preview?.resources,
    explorer:`https://stellar.expert/explorer/testnet/tx/${pending}`});
  await save();
  console.log(name,pending);
}
async function rejects(name:string,op:xdr.Operation,key:KeyMaterial,signer:Keypair,epoch:number,omit:'pq'|'ed'|'none',wrongEd=false){
  if(op.body.type!=='invokeHostFunction'||op.body.invokeHostFunctionOp.hostFunction.type!=='hostFunctionTypeInvokeContract') throw Error('Expected invocation');
  const fn=op.body.invokeHostFunctionOp.hostFunction;
  const entry=await authorizeInvocation({publicKey:account,networkPassphrase:NETWORK,
    validUntilLedgerSeq:(await client.server.getLatestLedger()).sequence+30,
    invocation:new xdr.SorobanAuthorizedInvocation({
      function:xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(fn.invokeContract),subInvocations:[],
    }),signer:async(_preimage,payload)=>{
      const signatures=hybridSignatures(key,wrongEd?Keypair.random():signer,epoch,payload);
      const both=hybridAuthorizationValue(epoch,signatures.pq,signatures.ed);
      const signatureScVal=omit==='none'?both:xdr.ScVal.scvMap(both.map!.filter(entry=>String(scValToNative(entry.key))!==(omit==='pq'?'pq_signature':'ed_signature')));
      return {signatureScVal};
    },
  });
  const tx=new TransactionBuilder(await client.server.getAccount(wallet.address),{fee:'1000',networkPassphrase:NETWORK})
    .addOperation(Operation.invokeHostFunction({func:fn,auth:[entry]})).setTimeout(60).build();
  const result=await client.server.simulateTransaction(tx,undefined,'enforce');
  if (!rpc.Api.isSimulationError(result)) throw Error(`${name} unexpectedly accepted`);
  report.checks.push({name,source:'enforced_rpc_simulation',result:'rejected',error:result.error,ledger:result.latestLedger});
}
async function snapshot(key:KeyMaterial,ed:Keypair){
  const state=await client.inspect(account,wallet.address,key.publicKey);
  const live=await client.server.getContractInstance(account);
  const stored=live.storage?.find(entry=>entry.key.type==='scvU32'&&entry.key.u32===0);
  if (!stored||hex(scValToNative(stored.val).ed_public_key)!==hex(ed.rawPublicKey())) throw Error('Unexpected stored Ed25519 signer');
  return {epoch:state.epoch,balance:state.balance,ledger:state.ledger,evidence:{
    policy:{value:{epoch:state.epoch,asset:NATIVE_ASSET,public_key:state.publicKey,ed_public_key:Uint8Array.from(ed.rawPublicKey())},ledger:state.ledger},
    balance:{value:state.balance,ledger:state.ledger},
  }};
}
async function retain(name:string,previous:State,key:KeyMaterial,signer:Keypair) {
  const current=await snapshot(key,signer);
  if(current.epoch!==previous.epoch||current.balance!==previous.balance) throw Error(`${name} changed hybrid state`);
  report.checks.push({name,source:'rpc_ledger_and_simulation',result:'observed',epoch:current.epoch,balance:current.balance,
    beforeLedger:previous.ledger,afterLedger:current.ledger});
}
try {
  const initial=await make('ML-DSA-44'), successor=await make('ML-DSA-87');
  if (!(await fetch(`https://friendbot.stellar.org/?addr=${wallet.address}`)).ok) throw Error('Friendbot failed');
  const upload=Operation.uploadContractWasm({wasm});
  try {
    await confirm('Upload hybrid WASM',upload);
  } catch (error) {
    if (!(error instanceof Error)||!error.message.includes('explicit restore')||pending) throw error;
    report.checks.push({name:'Archived executable stopped upload before approval or journaling',source:'rpc_simulation',result:'rejected'});
    if (process.env.QSHIELD_EXPLICIT_RESTORE_WASM!=='1') throw error;
    const restore=await client.restoreWasm(wallet,async info=>{preview=info;return true;},async txHash=>{pending=txHash;});
    if (restore.status!=='SUCCESS') throw Error('Explicit hybrid WASM restoration did not confirm');
    const restored=await client.server.getLedgerEntries(xdr.LedgerKey.contractCode(new xdr.LedgerKeyContractCode({hash:hash(wasm)})));
    const entry=restored.entries[0];
    if (entry?.val.type!=='contractCode'||hex(hash(entry.val.contractCode.code))!==client.wasmHash||!entry.liveUntilLedgerSeq||
        entry.liveUntilLedgerSeq<=restored.latestLedger) throw Error('Restored hybrid WASM could not be verified live');
    report.checks.push({name:'Explicit trusted WASM restoration',source:'ledger',result:'confirmed',hash:pending,
      ledger:restore.ledger,liveUntilLedger:entry.liveUntilLedgerSeq,wasmHash:client.wasmHash,
      explorer:`https://stellar.expert/explorer/testnet/tx/${pending}`});
    pending='';
    await confirm('Upload hybrid WASM',upload);
  }
  const proof=hybridProof(initial,ed,NATIVE_ASSET,0,'init');
  await confirm('Deploy hybrid account',Operation.createCustomContract({address:new Address(wallet.address),wasmHash:hash(wasm),salt,
    constructorArgs:[xdr.ScVal.scvBytes(initial.publicKey),xdr.ScVal.scvBytes(ed.rawPublicKey()),address(NATIVE_ASSET),xdr.ScVal.scvBytes(proof.pq),xdr.ScVal.scvBytes(proof.ed)],
  }));
  const initialized=await snapshot(initial,ed);
  if (initialized.epoch!==0||initialized.balance!==0n) throw Error('Invalid hybrid initial state');
  await confirm('Deposit',token.call('transfer',address(wallet.address),address(account),nativeToScVal(10000000n,{type:'i128'})));
  const funded=await snapshot(initial,ed);
  if(funded.balance!==10000000n) throw Error('Hybrid deposit balance mismatch');
  await rejects('Ed25519 only cannot spend',spend(),initial,ed,0,'pq');
  await rejects('ML-DSA only cannot spend',spend(),initial,ed,0,'ed');
  await rejects('Wrong Ed25519 key cannot spend',spend(),initial,ed,0,'none',true);
  await rejects('Wrong ML-DSA key cannot spend',spend(),successor,ed,0,'none');
  await retain('Rejected spending leaves state unchanged',funded,initial,ed);
  await confirm('Spend with both signatures',spend(),auth(initial,ed,0));
  const pre=await snapshot(initial,ed);
  report.before={epoch:pre.epoch,balance:pre.balance,ledger:pre.ledger};
  report.beforeRotation=pre.evidence;
  const nextProof=hybridProof(successor,nextEd,NATIVE_ASSET,0,'rotate');
  const rotate=contract.call('rotate',xdr.ScVal.scvU32(0),xdr.ScVal.scvBytes(successor.publicKey),xdr.ScVal.scvBytes(nextEd.rawPublicKey()),
    xdr.ScVal.scvBytes(nextProof.pq),xdr.ScVal.scvBytes(nextProof.ed));
  await rejects('ML-DSA only cannot rotate',rotate,initial,ed,0,'ed');
  await rejects('Ed25519 only cannot rotate',rotate,initial,ed,0,'pq');
  const malformed=contract.call('rotate',xdr.ScVal.scvU32(0),xdr.ScVal.scvBytes(successor.publicKey),xdr.ScVal.scvBytes(nextEd.rawPublicKey()),
    xdr.ScVal.scvBytes(nextProof.pq),xdr.ScVal.scvBytes(new Uint8Array(64)));
  await rejects('Invalid successor Ed25519 proof',malformed,initial,ed,0,'none');
  const noProof=contract.call('rotate',xdr.ScVal.scvU32(0),xdr.ScVal.scvBytes(successor.publicKey),xdr.ScVal.scvBytes(nextEd.rawPublicKey()),
    xdr.ScVal.scvBytes(new Uint8Array()),xdr.ScVal.scvBytes(nextProof.ed));
  await rejects('Missing successor ML-DSA proof',noProof,initial,ed,0,'none');
  await retain('Rejected rotations leave state unchanged',pre,initial,ed);
  await confirm('Rotate both signers',rotate,auth(initial,ed,0));
  const post=await snapshot(successor,nextEd);
  report.after={epoch:post.epoch,balance:post.balance,ledger:post.ledger};
  report.afterRotation=post.evidence;
  if (post.balance!==pre.balance||post.epoch!==1) throw Error('Rotation continuity failed');
  await rejects('Retired Ed25519 with current ML-DSA',spend(),successor,ed,1,'none');
  await rejects('Retired ML-DSA with current Ed25519',spend(),initial,nextEd,1,'none');
  await retain('Rejected retired hybrid keys leave state unchanged',post,successor,nextEd);
  await confirm('Spend with both successors',spend(),auth(successor,nextEd,1));
  report.completedAt=new Date().toISOString();
} catch(error) {
  report.failure=String(error);throw error;
} finally {
  keys.forEach(disposeKey);
  await save();
}
