import {readFile,writeFile,mkdir,rename} from 'node:fs/promises';
import {randomBytes} from 'node:crypto';
import {Address,Contract,Keypair,Networks,Operation,TransactionBuilder,authorizeEntry,authorizeInvocation,nativeToScVal,rpc,hash,scValToNative} from '@stellar/stellar-sdk';
import {QShieldClient,deploymentAddress,NATIVE_ASSET,type Review,type Wallet} from '../packages/sdk/src/client.ts';
import {createKey,disposeKey,exportBackup,importBackup,type KeyMaterial} from '../packages/sdk/src/backup.ts';
import {hex,keyAlgorithm,parseAlgorithm,possession,signAuth,type Algorithm} from '../packages/sdk/src/encoding.ts';
import {xdr} from '@stellar/stellar-sdk';

const wasm = await readFile('contracts/target/wasm32v1-none/release/qshield_account.wasm');
const client = new QShieldClient(hex(hash(wasm)));
const feeKey = Keypair.random();
const wallet: Wallet = {address:feeKey.publicKey(),async sign(envelope) {
  const tx = TransactionBuilder.fromXDR(envelope,Networks.TESTNET);
  tx.sign(feeKey);
  return tx.toXDR();
}};
const salt = randomBytes(32);
const account = deploymentAddress(wallet.address,salt);
const report: Record<string,any> = {schemaVersion:1,network:'TESTNET',account,wasmHash:client.wasmHash,asset:NATIVE_ASSET,
  feeSource:wallet.address,startedAt:new Date().toISOString(),transactions:[],checks:[],resourceObservations:[],
  limitations:['Controlled Testnet rehearsal with disposable keys','Contract authorization only','Contract policy uses one ML-DSA key at a time']};
const keys: KeyMaterial[] = [];
const reportPath = process.env.QSHIELD_REPORT_PATH ?? 'reports/hardened-run.json';
await mkdir('reports',{recursive:true});
const save = async () => {
  await writeFile(`${reportPath}.tmp`,JSON.stringify(report,(_key,value)=>typeof value==='bigint'?String(value):value,2)+'\n');
  await rename(`${reportPath}.tmp`,reportPath);
};
const review: Review = async preview => {
  report.previews ??= [];
  report.previews.push(preview);
  return true;
};
const journal = async (txHash: string) => {report.pendingHash=txHash;await save();};
type Receipt = Awaited<ReturnType<QShieldClient['execute']>>;
async function confirm(name: string, pending: Promise<Receipt>) {
  const receipt = await pending;
  if (receipt.status !== 'SUCCESS') throw Error(`${name} did not confirm`);
  const txHash = report.pendingHash;
  report.transactions.push({name,hash:txHash,ledger:receipt.ledger,actualFeeStroops:receipt.resultXdr.feeCharged,explorer:`https://stellar.expert/explorer/testnet/tx/${txHash}`});
  const prepared=report.previews.find((entry:any)=>entry.hash===txHash);
  report.resourceObservations.push({name,source:'assembled_envelope',...prepared?.resources});
  delete report.pendingHash;
  await save();
  console.log(`${name}: ${txHash}`);
  return receipt;
}
async function makeKey(algorithm: Algorithm) {
  const fresh = createKey(account,algorithm);
  keys.push(fresh);
  const password = randomBytes(32).toString('hex');
  const key = await importBackup(await exportBackup(fresh,password),password);
  keys.push(key);
  disposeKey(fresh);
  return key;
}
async function simulate(op: xdr.Operation, mode?: rpc.Api.SimulationAuthMode) {
  const tx = new TransactionBuilder(await client.server.getAccount(wallet.address),{fee:'1000',networkPassphrase:Networks.TESTNET})
    .addOperation(op).setTimeout(90).build();
  return client.server.simulateTransaction(tx,undefined,mode);
}
async function expectRejected(name: string, op: xdr.Operation, reason?: string) {
  const result=await simulate(op,'enforce');
  if (!rpc.Api.isSimulationError(result)) throw Error(`${name} unexpectedly accepted`);
  if (reason && !result.error.includes(reason)) throw Error(`${name} failed for an unexpected reason: ${result.error}`);
  report.checks.push({name,outcome:'rejected',source:'rpc_simulation',diagnostic:result.error,ledger:result.latestLedger});
}
async function authorizeOperation(op: xdr.Operation, key: KeyMaterial, epoch: number, options: {
  digestAccount?: string; network?: string; emptySignature?: boolean;
} = {}) {
  if (op.body.type!=='invokeHostFunction' || op.body.invokeHostFunctionOp.hostFunction.type!=='hostFunctionTypeInvokeContract') throw Error('Expected a contract invocation');
  const fn=op.body.invokeHostFunctionOp.hostFunction;
  const auth=await authorizeInvocation({
    publicKey:account,networkPassphrase:options.network??Networks.TESTNET,
    validUntilLedgerSeq:(await client.server.getLatestLedger()).sequence+30,
    invocation:new xdr.SorobanAuthorizedInvocation({
      function:xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(fn.invokeContract),subInvocations:[],
    }),
    signer:async (_preimage,payload)=>({signatureScVal:options.emptySignature?xdr.ScVal.scvVoid():
      signAuth(options.digestAccount??account,epoch,payload,key.secretKey,keyAlgorithm(key.publicKey))}),
  });
  return Operation.invokeHostFunction({func:fn,auth:[auth]});
}
const spendOp=(stroops:bigint,recipient=wallet.address)=>new Contract(NATIVE_ASSET).call('transfer',new Address(account).toScVal(),
  new Address(recipient).toScVal(),nativeToScVal(stroops,{type:'i128'}));
async function signedSpend(key: KeyMaterial, epoch: number, expiryOffset=30) {
  const operation=spendOp(10000n);
  const result=await simulate(operation);
  if (!rpc.Api.isSimulationSuccess(result) || result.result?.auth.length!==1 || operation.body.type!=='invokeHostFunction') throw Error('Expected a fresh transfer authorization');
  const auth=await authorizeEntry(result.result.auth[0],async (_preimage,payload)=>({
    signatureScVal:signAuth(account,epoch,payload,key.secretKey,keyAlgorithm(key.publicKey)),
  }),result.latestLedger+expiryOffset,Networks.TESTNET,account);
  return Operation.invokeHostFunction({func:operation.body.invokeHostFunctionOp.hostFunction,auth:[auth]});
}
function snapshot(state: Awaited<ReturnType<QShieldClient['inspect']>>) {
  return {policy:{value:{algorithm:state.algorithm,epoch:state.epoch,asset:NATIVE_ASSET,public_key:state.publicKey},ledger:state.ledger},
    balance:{value:state.balance,ledger:state.ledger}};
}
function invoke(op: xdr.Operation) {
  if (op.body.type !== 'invokeHostFunction') throw Error('Expected contract invocation');
  return op.body.invokeHostFunctionOp;
}
function replaceInvocation(signed: xdr.Operation, root: xdr.SorobanAuthorizedInvocation, nested: xdr.SorobanAuthorizedInvocation[] = []) {
  const [entry]=invoke(signed).auth;
  return Operation.invokeHostFunction({func:invoke(signed).hostFunction,auth:[new xdr.SorobanAuthorizationEntry({
    credentials:entry.credentials,
    rootInvocation:new xdr.SorobanAuthorizedInvocation({function:root.function,subInvocations:nested}),
  })]});
}
function invocation(op:xdr.Operation) {
  const {hostFunction}=invoke(op);
  if (hostFunction.type !== 'hostFunctionTypeInvokeContract') throw Error('Expected contract function');
  return new xdr.SorobanAuthorizedInvocation({function:xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(hostFunction.invokeContract),subInvocations:[]});
}
async function assertRetained(name:string, before:ReturnType<typeof snapshot>, key:KeyMaterial) {
  const after=snapshot(await client.inspect(account,wallet.address,key.publicKey));
  if (after.policy.value.epoch!==before.policy.value.epoch || after.policy.value.algorithm!==before.policy.value.algorithm ||
      hex(after.policy.value.public_key)!==hex(before.policy.value.public_key) || after.balance.value!==before.balance.value) {
    throw Error(`${name} changed account state`);
  }
  report.checks.push({name,outcome:'observed',source:'rpc_ledger_and_simulation',beforeLedger:before.balance.ledger,
    afterLedger:after.balance.ledger,epoch:after.policy.value.epoch,balanceStroops:after.balance.value,
    keyFingerprint:hex(hash(after.policy.value.public_key))});
}
try {
  await client.verifyNetwork();
  report.networkObservation=await client.server.getNetwork();
  const funding = await fetch(`https://friendbot.stellar.org/?addr=${wallet.address}`);
  if (!funding.ok) throw Error('Friendbot funding failed');
  const activeAlgorithm=parseAlgorithm(process.env.QSHIELD_ACTIVE_ALGORITHM??'ML-DSA-65');
  const successorAlgorithm=parseAlgorithm(process.env.QSHIELD_SUCCESSOR_ALGORITHM??activeAlgorithm);
  const active = await makeKey(activeAlgorithm), successor = await makeKey(successorAlgorithm);
  const unrelatedActive = await makeKey(activeAlgorithm), unrelatedSuccessor = await makeKey(successorAlgorithm);
  await confirm('Upload contract',client.execute(wallet,Operation.uploadContractWasm({wasm}),'Upload pinned contract WASM',review,journal));
  const constructor = (asset: string, proof: Uint8Array) => Operation.createCustomContract({
    address:new Address(wallet.address),wasmHash:hash(wasm),salt,
    constructorArgs:[xdr.ScVal.scvBytes(active.publicKey),new Address(asset).toScVal(),xdr.ScVal.scvBytes(proof)],
  });
  const proof = possession(account,0,active.publicKey,NATIVE_ASSET,active.secretKey,'init');
  for (const [name,op] of [
    ['constructor-wrong-asset',constructor(account,proof)],
    ['constructor-wrong-possession',constructor(NATIVE_ASSET,possession(account,0,active.publicKey,NATIVE_ASSET,unrelatedActive.secretKey,'init'))],
  ] as const) {
    const tx = new TransactionBuilder(await client.server.getAccount(wallet.address),{fee:'1000',networkPassphrase:Networks.TESTNET}).addOperation(op).setTimeout(60).build();
    const result = await client.server.simulateTransaction(tx);
    if (!('error' in result)) throw Error(`${name} unexpectedly accepted`);
    report.checks.push({name,outcome:'rejected',source:'rpc_simulation',diagnostic:result.error});
  }
  await confirm('Deploy account',client.deploy(wallet,active,salt,review,journal));
  await expectRejected('already-occupied-address',constructor(NATIVE_ASSET,proof));
  try {
    await new QShieldClient('0'.repeat(64),client.server).inspect(account,wallet.address,active.publicKey);
    throw Error('Unknown executable unexpectedly trusted');
  } catch (error) {
    if (!(error instanceof Error) || error.message!=='Unrecognized QShield executable') throw error;
    report.checks.push({name:'unexpected-executable',outcome:'rejected',source:'sdk_rpc_read'});
  }
  const initial=await client.inspect(account,wallet.address,active.publicKey);
  if (initial.epoch!==0 || initial.balance!==0n) throw Error('Unexpected initialized state');
  report.checks.push({name:'prefunding-integrity',outcome:'observed',source:'rpc_ledger_and_simulation',ledger:initial.ledger});
  try {
    await client.deposit(wallet,active,10000000n,async()=>false,async()=>{throw Error('Declined deposit reached the submission journal');});
    throw Error('Declined deposit unexpectedly completed');
  } catch (error) {
    if (!(error instanceof Error) || error.message!=='Transaction cancelled') throw error;
    report.checks.push({name:'declined-deposit',outcome:'rejected',source:'sdk_review'});
  }
  try {
    await client.deposit(wallet,{...active,account:'invalid-destination'},10000n,review,journal);
    throw Error('Invalid destination unexpectedly reached approval');
  } catch(error) {
    if (!(error instanceof Error)||!error.message.includes('Import and unlock')) throw error;
    report.checks.push({name:'unverified-invalid-deposit-destination',source:'sdk_validation',outcome:'rejected'});
  }
  await expectRejected('insufficient-deposit',new Contract(NATIVE_ASSET).call('transfer',new Address(wallet.address).toScVal(),
    new Address(account).toScVal(),nativeToScVal(9223372036854775807n,{type:'i128'})));
  await confirm('Deposit test XLM',client.deposit(wallet,active,10000000n,review,journal));
  if ((await client.inspect(account,wallet.address,active.publicKey)).balance!==10000000n) throw Error('Deposit balance mismatch');
  await confirm('Active-key spend',client.spend(wallet,active,wallet.address,10000n,review,journal));
  report.checks.push({name:'active-key-spend',outcome:'confirmed'});
  report.beforeRotation=snapshot(await client.inspect(account,wallet.address,active.publicKey));
  await expectRejected('fee-source-only-spend',spendOp(10000n));
  const anotherAlgorithm=activeAlgorithm==='ML-DSA-44'?'ML-DSA-65':'ML-DSA-44';
  const wrongAlgorithmKey=await makeKey(anotherAlgorithm);
  await expectRejected('empty-contract-signature',await authorizeOperation(spendOp(10000n),active,0,{emptySignature:true}));
  await expectRejected('wrong-registered-algorithm',await authorizeOperation(spendOp(10000n),wrongAlgorithmKey,0),'Auth');
  await expectRejected('wrong-network-signature',await authorizeOperation(spendOp(10000n),active,0,{network:Networks.PUBLIC}),'Auth');
  await expectRejected('wrong-account-signature',await authorizeOperation(spendOp(10000n),active,0,{digestAccount:NATIVE_ASSET}),'Auth');
  const burn=new Contract(NATIVE_ASSET).call('burn',new Address(account).toScVal(),nativeToScVal(10000n,{type:'i128'}));
  await expectRejected('unsupported-native-context',await authorizeOperation(burn,active,0));
  const asset=new Contract(NATIVE_ASSET);
  const owner=new Address(account).toScVal(), delegate=new Address(wallet.address).toScVal();
  const quantity=nativeToScVal(10000n,{type:'i128'});
  const allowanceLedger=(await client.server.getLatestLedger()).sequence+30;
  await expectRejected('unsupported-native-approve',await authorizeOperation(
    asset.call('approve',owner,delegate,quantity,xdr.ScVal.scvU32(allowanceLedger)),active,0),'Auth');
  const delegatedTransfer=asset.call('transfer_from',owner,delegate,delegate,quantity);
  if (process.env.QSHIELD_TEST_LIVE_ALLOWANCE==='1') {
    // A disposable classic owner grants an allowance to the test QShield account.
    // The QShield account itself still has to authorize use as spender.
    const approval=await client.execute(wallet,
      asset.call('approve',delegate,owner,quantity,xdr.ScVal.scvU32(allowanceLedger)),
      'Grant scoped fixture allowance to QShield',review,journal);
    if (approval.status!=='SUCCESS') throw Error('Fixture allowance approval failed');
    report.checks.push({name:'fixture-classic-owner-allowance',source:'ledger',outcome:'confirmed',
      hash:approval.txHash,ledger:approval.ledger});
    delete report.pendingHash;
    const readAllowance=async()=>{
      const result=await simulate(asset.call('allowance',delegate,owner));
      if (!rpc.Api.isSimulationSuccess(result)||!result.result) throw Error('Fixture allowance unavailable');
      return scValToNative(result.result.retval);
    };
    if (await readAllowance()!==10000n) throw Error('Approved allowance fixture did not exist');
    await expectRejected('unsupported-transfer-from-with-funded-allowance',await authorizeOperation(delegatedTransfer,active,0),'Auth');
    if (await readAllowance()!==10000n) throw Error('Rejected transfer-from changed fixture allowance');
    report.checks.push({name:'rejected-delegation-retains-allowance',source:'rpc_ledger_and_simulation',
      outcome:'observed',allowanceStroops:'10000'});
  } else {
    await expectRejected('unsupported-delegated-transfer-from',await authorizeOperation(delegatedTransfer,active,0),'Auth');
  }
  const rotation = (epoch:number, key:Uint8Array, proof:Uint8Array) => new Contract(account).call(
    'rotate',xdr.ScVal.scvU32(epoch),xdr.ScVal.scvBytes(key),xdr.ScVal.scvBytes(proof),
  );
  const wrongProof=possession(account,0,successor.publicKey,NATIVE_ASSET,unrelatedSuccessor.secretKey);
  await expectRejected('wrong-successor-possession',await authorizeOperation(rotation(0,successor.publicKey,wrongProof),active,0),'Crypto');
  const validProof=possession(account,0,successor.publicKey,NATIVE_ASSET,successor.secretKey);
  await expectRejected('unauthorized-rotation',rotation(0,successor.publicKey,validProof),'Auth');
  await expectRejected('rotation-wrong-epoch',await authorizeOperation(rotation(1,successor.publicKey,validProof),active,0));
  await expectRejected('rotation-same-key',await authorizeOperation(rotation(0,active.publicKey,validProof),active,0));
  await expectRejected('rotation-malformed-candidate',await authorizeOperation(rotation(0,new Uint8Array(12),validProof),active,0));
  await expectRejected('rotation-missing-proof',await authorizeOperation(rotation(0,successor.publicKey,new Uint8Array()),active,0));
  await expectRejected('rotation-modified-candidate',await authorizeOperation(rotation(0,unrelatedSuccessor.publicKey,validProof),active,0),'Crypto');
  await assertRetained('pre-rotation-rejections-retain-state',report.beforeRotation,active);
  await confirm('Rotate signing key',client.rotate(wallet,active,successor,review,journal));
  report.afterRotation=snapshot(await client.inspect(account,wallet.address,successor.publicKey));
  if (report.beforeRotation.balance.value!==report.afterRotation.balance.value || report.afterRotation.policy.value.epoch!==1) throw Error('Rotation continuity failed');
  report.checks.push({name:'balance-and-epoch-continuity',outcome:'observed',source:'rpc_simulation'});
  await expectRejected('retired-key-fresh-auth',await signedSpend(active,1));
  await expectRejected('stale-epoch',await signedSpend(successor,0));
  await expectRejected('expired-auth',await signedSpend(successor,1,-1));
  const staleProof=possession(account,0,unrelatedSuccessor.publicKey,NATIVE_ASSET,unrelatedSuccessor.secretKey);
  await expectRejected('stale-successor-proof',await authorizeOperation(rotation(1,unrelatedSuccessor.publicKey,staleProof),successor,1),'Crypto');
  await expectRejected('malformed-successor-proof',await authorizeOperation(rotation(1,unrelatedSuccessor.publicKey,new Uint8Array(12)),successor,1));
  const signed=await signedSpend(successor,1);
  if (!rpc.Api.isSimulationSuccess(await simulate(signed,'enforce'))) throw Error('Unmodified signed transfer control rejected');
  report.checks.push({name:'unmodified-signed-transfer-control',outcome:'accepted',source:'rpc_simulation'});
  const transferRoot=invoke(signed).auth[0].rootInvocation;
  const wrongToken=invocation(new Contract(account).call('transfer',owner,delegate,quantity));
  const wrongTarget=invocation(new Contract(account).call('rotate',xdr.ScVal.scvU32(1),xdr.ScVal.scvBytes(active.publicKey),xdr.ScVal.scvBytes(validProof)));
  await expectRejected('post-signature-token-substitution-in-auth-root',replaceInvocation(signed,wrongToken),'Auth');
  await expectRejected('post-signature-target-substitution-in-auth-root',replaceInvocation(signed,wrongTarget),'Auth');
  await expectRejected('post-signature-nested-context-insertion',replaceInvocation(signed,transferRoot,[transferRoot]),'Auth');
  const changedReceiver=spendOp(10000n,Keypair.random().publicKey());
  if (signed.body.type!=='invokeHostFunction' || changedReceiver.body.type!=='invokeHostFunction') throw Error('Expected native asset transfer');
  await expectRejected('tampered-recipient',Operation.invokeHostFunction({
    func:changedReceiver.body.invokeHostFunctionOp.hostFunction,auth:signed.body.invokeHostFunctionOp.auth,
  }));
  const modified=spendOp(10001n);
  if (signed.body.type!=='invokeHostFunction' || modified.body.type!=='invokeHostFunction') throw Error('Expected native asset transfer');
  await expectRejected('tampered-amount',Operation.invokeHostFunction({
    func:modified.body.invokeHostFunctionOp.hostFunction,auth:signed.body.invokeHostFunctionOp.auth,
  }));
  await assertRetained('post-rotation-rejections-retain-state',report.afterRotation,successor);
  const successorReceipt=await confirm('Successor-key spend',client.spend(wallet,successor,wallet.address,10000n,review,journal));
  if (successorReceipt.envelopeXdr.type!=='envelopeTypeTx') throw Error('Expected standard envelope');
  // Simulate a fresh envelope carrying the already consumed account authorization.
  const afterSpend=snapshot(await client.inspect(account,wallet.address,successor.publicKey));
  await expectRejected('reused-address-authorization',successorReceipt.envelopeXdr.v1.tx.operations[0]);
  await assertRetained('replayed-authorization-retains-state',afterSpend,successor);
  report.checks.push({name:'successor-key-spend',outcome:'confirmed'});
  if (process.env.QSHIELD_TEST_INTERRUPTED_BROADCAST === '1') {
    const source = client.server;
    const original = source.sendTransaction.bind(source);
    let sends=0;
    source.sendTransaction=async tx=>{
      sends++;
      const result=await original(tx);
      if (result.status!=='PENDING' && result.status!=='DUPLICATE') throw Error('Broadcast was not accepted');
      throw Error('Fixture drops the accepted broadcast response');
    };
    try {
      const recovered=await client.spend(wallet,successor,wallet.address,10000n,review,journal);
      if (recovered.status!=='SUCCESS'||sends!==1||report.pendingHash!==recovered.txHash) throw Error('Recovery failed to resolve the original journaled hash');
      report.checks.push({name:'interrupted-broadcast-recovery',source:'ledger',outcome:'confirmed',
        hash:recovered.txHash,ledger:recovered.ledger,broadcasts:sends});
      delete report.pendingHash;
    } finally {source.sendTransaction=original;}
  }
  report.completedAt=new Date().toISOString();
  await save();
} catch (error) {
  report.failure=String(error);
  await save();
  throw error;
} finally {
  keys.forEach(disposeKey);
}
