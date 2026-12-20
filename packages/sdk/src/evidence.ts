import {Address,hash,Transaction,TransactionBuilder,rpc,scValToNative,xdr} from '@stellar/stellar-sdk';
import {NETWORK,hex} from './encoding.ts';
import {QShieldClient,TESTNET_RPC,NATIVE_ASSET} from './client.ts';

type Snapshot = {policy:{value:{epoch:number;asset:string;public_key:Record<string,number>}};balance:{value:string}};
type Manifest = {schemaVersion:number; network:string; account:string; asset?:string; wasmHash:string; feeSource:string;
  beforeRotation?:Snapshot; afterRotation?:Snapshot;
  transactions:{name?:string;hash:string;ledger:number;actualFeeStroops?:string}[];checks?:{name:string;source?:string}[]};

function matchesKey(value: unknown, snapshot?: Snapshot) {
  if (!snapshot) return true;
  if (!(value instanceof Uint8Array)) return false;
  const expected = snapshot.policy.value.public_key;
  return Object.keys(expected).length === value.length && value.every((byte,index)=>expected[index]===byte);
}

function matchesOperation(tx: Transaction, index: number, report: Manifest, returnValue: xdr.ScVal | undefined) {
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
    const [publicKey,asset]=deployment.constructorArgs.map(scValToNative);
    return executable.type==='contractExecutableWasm' && hex(executable.wasmHash.toBytes())===report.wasmHash &&
      asset===NATIVE_ASSET && matchesKey(publicKey,report.beforeRotation);
  }
  if (fn.type!=='hostFunctionTypeInvokeContract') return false;
  const invoked=fn.invokeContract;
  const target=Address.fromScAddress(invoked.contractAddress).toString();
  if (index===4) {
    const [epoch,successor]=invoked.args.map(scValToNative);
    return target===report.account && invoked.functionName.toString()==='rotate' &&
      invoked.args.length===3 && matchesKey(successor,report.afterRotation) &&
      (!report.beforeRotation || epoch===report.beforeRotation.policy.value.epoch) &&
      (!report.afterRotation || epoch+1===report.afterRotation.policy.value.epoch);
  }
  if (target!==NATIVE_ASSET || invoked.functionName.toString()!=='transfer' || invoked.args.length!==3) return false;
  const [from,to,amount]=invoked.args.map(scValToNative);
  return BigInt(amount)>0n && (index===2
    ? from===report.feeSource && to===report.account
    : from===report.account && to===report.feeSource);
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
    const matches=receipt.status==='SUCCESS' && tx instanceof Transaction &&
      hex(tx.hash())===evidence.hash && tx.source===report.feeSource &&
      matchesOperation(tx,index,report,receipt.returnValue) &&
      (evidence.actualFeeStroops===undefined || String(receipt.resultXdr.feeCharged)===evidence.actualFeeStroops);
    receipts.push({...evidence,verification:matches && receipt.status==='SUCCESS' && receipt.ledger===evidence.ledger?'verified':'mismatch'});
  }
  let currentState;
  try {
    const state=await client.inspect(report.account,report.feeSource);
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
  return {savedBalanceContinuity,network:'TESTNET',verifiedAt:new Date().toISOString(),account:report.account,receipts,currentState,
    historicalChecks:(report.checks??[]).filter(check=>check.source?.startsWith('rpc_')).map(check=>({
      name:check.name,verification:'saved_observation',
    }))};
}
