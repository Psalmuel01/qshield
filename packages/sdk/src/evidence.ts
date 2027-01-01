import {Address,hash,Transaction,TransactionBuilder,rpc,scValToNative,xdr} from '@stellar/stellar-sdk';
import {NETWORK,hex} from './encoding.ts';
import {QShieldClient,TESTNET_RPC,NATIVE_ASSET} from './client.ts';

type Snapshot = {policy:{value:{epoch:number;asset:string;public_key:Record<string,number>;ed_public_key?:Record<string,number>}};balance:{value:string}};
type Check = {name:string;source?:string;hash?:string;ledger?:number};
type Manifest = {schemaVersion:number; network:string; account:string; asset?:string; wasmHash:string; feeSource:string;
  policy?:'Ed25519 AND ML-DSA';
  beforeRotation?:Snapshot; afterRotation?:Snapshot;
  transactions:{name?:string;hash:string;ledger:number;actualFeeStroops?:string;feeStroops?:string}[];checks?:Check[]};

function matchesKey(value: unknown, snapshot?: Snapshot) {
  if (!snapshot) return true;
  if (!(value instanceof Uint8Array)) return false;
  const expected = snapshot.policy.value.public_key;
  return Object.keys(expected).length === value.length && value.every((byte,index)=>expected[index]===byte);
}

function matchesEdKey(value:unknown,snapshot?:Snapshot) {
  const expected=snapshot?.policy.value.ed_public_key;
  return expected!==undefined && value instanceof Uint8Array && value.length===32 && value.every((byte,index)=>expected[index]===byte);
}

function matchesOperation(tx: Transaction, index: number, report: Manifest, returnValue: xdr.ScVal | undefined) {
  const hybrid=report.policy==='Ed25519 AND ML-DSA';
  const envelope=tx.toEnvelope();
  if (envelope.type!=='envelopeTypeTx' || envelope.v1.tx.operations.length!==1) return false;
  const body=envelope.v1.tx.operations[0].body;
  if (body.type!=='invokeHostFunction') return false;
  const fn=body.invokeHostFunctionOp.hostFunction;
  if (index===0) {
    return fn.type==='hostFunctionTypeUploadContractWasm' && returnValue?.type==='scvBytes' &&
      hex(returnValue.bytes.toBytes())===report.wasmHash &&
      hex(hash(fn.wasm))===report.wasmHash;
  }
  if (index===1) {
    if (fn.type!=='hostFunctionTypeCreateContractV2' || returnValue?.type!=='scvAddress' ||
        scValToNative(returnValue)!==report.account) return false;
    const deployment=fn.createContractV2;
    const executable=deployment.executable;
    const args=deployment.constructorArgs.map(scValToNative);
    return executable.type==='contractExecutableWasm' && hex(executable.wasmHash.toBytes())===report.wasmHash &&
      args.length===(hybrid?5:3) && args[hybrid?2:1]===NATIVE_ASSET && matchesKey(args[0],report.beforeRotation) &&
      (!hybrid||matchesEdKey(args[1],report.beforeRotation));
  }
  if (fn.type!=='hostFunctionTypeInvokeContract') return false;
  const invoked=fn.invokeContract;
  const target=Address.fromScAddress(invoked.contractAddress).toString();
  if (index===4) {
    const [epoch,successor,ed]=invoked.args.map(scValToNative);
    return target===report.account && invoked.functionName.toString()==='rotate' &&
      invoked.args.length===(hybrid?5:3) && matchesKey(successor,report.afterRotation) &&
      (!hybrid||matchesEdKey(ed,report.afterRotation)) &&
      (!report.beforeRotation || epoch===report.beforeRotation.policy.value.epoch) &&
      (!report.afterRotation || epoch+1===report.afterRotation.policy.value.epoch);
  }
  if (target!==NATIVE_ASSET || invoked.functionName.toString()!=='transfer' || invoked.args.length!==3) return false;
  const [from,to,amount]=invoked.args.map(scValToNative);
  return BigInt(amount)>0n && (index===2
    ? from===report.feeSource && to===report.account
    : from===report.account && to===report.feeSource);
}

function matchesAdditionalOperation(tx:Transaction,check:Check,report:Manifest) {
  const envelope=tx.toEnvelope();
  if (envelope.type!=='envelopeTypeTx'||envelope.v1.tx.operations.length!==1) return false;
  const {body}=envelope.v1.tx.operations[0];
  if (check.name==='Explicit trusted WASM restoration') {
    const {ext}=envelope.v1.tx;
    if (body.type!=='restoreFootprint'||ext.type!=='sorobanData') return false;
    const {readOnly,readWrite}=ext.sorobanData.resources.footprint;
    const [code]=readWrite;
    return !readOnly.length&&readWrite.length===1&&code.type==='contractCode'&&hex(code.contractCode.hash.toBytes())===report.wasmHash;
  }
  if(check.name==='fixture-classic-owner-allowance') {
    if(body.type!=='invokeHostFunction'||body.invokeHostFunctionOp.hostFunction.type!=='hostFunctionTypeInvokeContract') return false;
    const call=body.invokeHostFunctionOp.hostFunction.invokeContract;
    const [owner,delegate,amount]=call.args.map(scValToNative);
    return Address.fromScAddress(call.contractAddress).toString()===NATIVE_ASSET&&call.functionName.toString()==='approve'&&
      call.args.length===4&&owner===report.feeSource&&delegate===report.account&&BigInt(amount)===10000n;
  }
  return check.name==='interrupted-broadcast-recovery'&&matchesOperation(tx,5,report,undefined);
}

/** Rechecks historical receipts separately from current state. RPC observations are not consensus proofs. */
export async function verifyEvidence(report: Manifest, trustedWasmHash: string, server=new rpc.Server(TESTNET_RPC)) {
  if (report.schemaVersion!==1 || report.network!=='TESTNET' || report.wasmHash!==trustedWasmHash ||
      (report.asset!==undefined && report.asset!==NATIVE_ASSET) ||
      !Array.isArray(report.transactions) || report.transactions.length!==6) throw Error('Unexpected evidence manifest');
  const client=new QShieldClient(trustedWasmHash,server);
  await client.verifyNetwork();
  const receipts=[];
  for (const [index,evidence] of report.transactions.entries()) {
    const receipt=await client.status(evidence.hash);
    if (receipt.status==='NOT_FOUND') {
      receipts.push({...evidence,verification:'unavailable'});
      continue;
    }
    const tx=TransactionBuilder.fromXDR(receipt.envelopeXdr,NETWORK);
    const expectedFee=evidence.actualFeeStroops??evidence.feeStroops;
    const matches=receipt.status==='SUCCESS' && tx instanceof Transaction &&
      hex(tx.hash())===evidence.hash && tx.source===report.feeSource &&
      matchesOperation(tx,index,report,receipt.returnValue) &&
      (expectedFee===undefined || String(receipt.resultXdr.feeCharged)===expectedFee);
    receipts.push({...evidence,verification:matches && receipt.status==='SUCCESS' && receipt.ledger===evidence.ledger?'verified':'mismatch'});
  }
  const supplementalReceipts=[];
  for (const check of report.checks??[]) {
    if (check.source!=='ledger'||!check.hash||check.ledger===undefined) continue;
    const receipt=await client.status(check.hash);
    let verification='unavailable';
    if (receipt.status!=='NOT_FOUND') {
      const tx=TransactionBuilder.fromXDR(receipt.envelopeXdr,NETWORK);
      verification=receipt.status==='SUCCESS'&&tx instanceof Transaction&&hex(tx.hash())===check.hash&&
        tx.source===report.feeSource&&receipt.ledger===check.ledger&&matchesAdditionalOperation(tx,check,report)?'verified':'mismatch';
    }
    supplementalReceipts.push({name:check.name,hash:check.hash,ledger:check.ledger,verification});
  }
  let currentState;
  try {
    const state=await client.inspect(report.account,report.feeSource);
    if (report.policy==='Ed25519 AND ML-DSA') {
      const {storage}=await server.getContractInstance(report.account);
      const stored=storage?.find(entry=>entry.key.type==='scvU32'&&entry.key.u32===0);
      if (!stored||!matchesEdKey(scValToNative(stored.val).ed_public_key,report.afterRotation)) throw Error('Live hybrid Ed25519 key differs from the report');
    }
    currentState={verification:'observed',algorithm:state.algorithm,epoch:state.epoch,balanceStroops:String(state.balance),observedLedger:state.ledger};
  } catch (error) {
    currentState={verification:'unavailable_or_mismatch',reason:error instanceof Error?error.message:String(error)};
  }
  const before=report.beforeRotation;
  const after=report.afterRotation;
  const savedBalanceContinuity=before&&after ? {
    before:before.balance.value,after:after.balance.value,
    matches:before.balance.value===after.balance.value,
    verification:'saved_observation',
  } : undefined;
  return {savedBalanceContinuity,network:'TESTNET',verifiedAt:new Date().toISOString(),account:report.account,receipts,supplementalReceipts,currentState,
    historicalChecks:(report.checks??[]).filter(check=>check.source?.startsWith('rpc_')||check.source==='enforced_rpc_simulation').map(check=>({
      name:check.name,verification:'saved_observation',
    }))};
}
