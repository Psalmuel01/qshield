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
const report={network:'TESTNET',policy:'Ed25519 AND ML-DSA',wasmHash:client.wasmHash,account,
  feeSource:wallet.address,transactions:[] as object[],checks:[] as object[],before:null as object|null,after:null as object|null,
  completedAt:null as string|null,failure:null as string|null};
await mkdir('reports',{recursive:true});
const keys:KeyMaterial[]=[];
let pending='', preview:Preview|undefined;
const save=()=>writeFile('reports/hybrid-testnet.json',JSON.stringify(report,(_key,value)=>typeof value==='bigint'?String(value):value,2)+'\n');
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
  report.transactions.push({name,hash:pending,ledger:receipt.ledger,feeStroops:receipt.resultXdr.feeCharged,resources:preview?.resources});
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
  return {epoch:state.epoch,balance:state.balance,ledger:state.ledger};
}
try {
  const initial=await make('ML-DSA-44'), successor=await make('ML-DSA-87');
  if (!(await fetch(`https://friendbot.stellar.org/?addr=${wallet.address}`)).ok) throw Error('Friendbot failed');
  await confirm('Upload hybrid WASM',Operation.uploadContractWasm({wasm}));
  const proof=hybridProof(initial,ed,NATIVE_ASSET,0,'init');
  await confirm('Deploy hybrid account',Operation.createCustomContract({address:new Address(wallet.address),wasmHash:hash(wasm),salt,
    constructorArgs:[xdr.ScVal.scvBytes(initial.publicKey),xdr.ScVal.scvBytes(ed.rawPublicKey()),address(NATIVE_ASSET),xdr.ScVal.scvBytes(proof.pq),xdr.ScVal.scvBytes(proof.ed)],
  }));
  const initialized=await snapshot(initial,ed);
  if (initialized.epoch!==0||initialized.balance!==0n) throw Error('Invalid hybrid initial state');
  await client.deposit(wallet,initial,10000000n,async info=>{preview=info;return true;},async txHash=>{pending=txHash;}).then(receipt=>{
    if(receipt.status!=='SUCCESS')throw Error('Hybrid deposit failed');
    report.transactions.push({name:'Deposit',hash:pending,ledger:receipt.ledger,feeStroops:receipt.resultXdr.feeCharged,resources:preview?.resources});
  });
  await rejects('Ed25519 only cannot spend',spend(),initial,ed,0,'pq');
  await rejects('ML-DSA only cannot spend',spend(),initial,ed,0,'ed');
  await rejects('Wrong Ed25519 key cannot spend',spend(),initial,ed,0,'none',true);
  await confirm('Spend with both signatures',spend(),auth(initial,ed,0));
  report.before=await snapshot(initial,ed);
  const nextProof=hybridProof(successor,nextEd,NATIVE_ASSET,0,'rotate');
  const rotate=contract.call('rotate',xdr.ScVal.scvU32(0),xdr.ScVal.scvBytes(successor.publicKey),xdr.ScVal.scvBytes(nextEd.rawPublicKey()),
    xdr.ScVal.scvBytes(nextProof.pq),xdr.ScVal.scvBytes(nextProof.ed));
  await rejects('ML-DSA only cannot rotate',rotate,initial,ed,0,'ed');
  await rejects('Ed25519 only cannot rotate',rotate,initial,ed,0,'pq');
  const malformed=contract.call('rotate',xdr.ScVal.scvU32(0),xdr.ScVal.scvBytes(successor.publicKey),xdr.ScVal.scvBytes(nextEd.rawPublicKey()),
    xdr.ScVal.scvBytes(nextProof.pq),xdr.ScVal.scvBytes(new Uint8Array(64)));
  await rejects('Invalid successor Ed25519 proof',malformed,initial,ed,0,'none');
  await confirm('Rotate both signers',rotate,auth(initial,ed,0));
  report.after=await snapshot(successor,nextEd);
  const post=report.after as typeof initialized, pre=report.before as typeof initialized;
  if (post.balance!==pre.balance||post.epoch!==1) throw Error('Rotation continuity failed');
  await rejects('Retired Ed25519 with current ML-DSA',spend(),successor,ed,1,'none');
  await rejects('Retired ML-DSA with current Ed25519',spend(),initial,nextEd,1,'none');
  await confirm('Spend with both successors',spend(),auth(successor,nextEd,1));
  report.completedAt=new Date().toISOString();
} catch(error) {
  report.failure=String(error);throw error;
} finally {
  keys.forEach(disposeKey);
  await save();
}
