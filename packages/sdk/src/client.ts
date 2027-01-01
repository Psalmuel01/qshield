import {
  Address, Asset, Contract, Keypair, Operation, SorobanDataBuilder, StrKey, Transaction, TransactionBuilder,
  authorizeEntry, hash, nativeToScVal, rpc, scValToNative, xdr,
} from '@stellar/stellar-sdk';
import {NETWORK, hex, keyAlgorithm, possession, signAuth} from './encoding.ts';
import {type KeyMaterial, requireValidatedKey} from './backup.ts';

export const NATIVE_ASSET = Asset.native().contractId(NETWORK);
export const TESTNET_RPC = 'https://soroban-testnet.stellar.org';
const token = new Contract(NATIVE_ASSET);
const address = (value: string) => new Address(value).toScVal();
export type Wallet = {address: string; sign: (envelope: string) => Promise<string>};
export type Preview = {action: string; source: string; feeStroops: string; expiresAt: string; hash: string; resources?: {instructions: number; diskReadBytes: number; writeBytes: number; envelopeBytes: number}};
export type Review = (preview: Preview) => Promise<boolean>;
export type PendingTransaction = {hash: string; expiresAt: number; recordedAt: number};
export type Journal = (hash: string, pending: PendingTransaction) => Promise<void>;
export type ContractAuthorization = {key: KeyMaterial; epoch: number; sign?: (payload: Uint8Array) => xdr.ScVal};
export function deploymentAddress(source: string, salt: Uint8Array) {
  const contractIdPreimage = xdr.ContractIdPreimage.contractIdPreimageFromAddress(
    new xdr.ContractIdPreimageFromAddress({address:new Address(source).toScAddress(),salt}),
  );
  const preimage = xdr.HashIdPreimage.envelopeTypeContractId(new xdr.HashIdPreimageContractId({
    networkId:hash(new TextEncoder().encode(NETWORK)),contractIdPreimage,
  }));
  return StrKey.encodeContract(hash(preimage.toXdr()));
}
function transfer(from: string, to: string, amount: bigint) {
  if (amount <= 0n || amount > 9223372036854775807n || from === to) throw Error('Invalid transfer amount or recipient');
  return token.call('transfer',address(from),address(to),nativeToScVal(amount,{type:'i128'}));
}
export function checkInvocation(entry: xdr.SorobanAuthorizationEntry, op: xdr.Operation) {
  const body = op.body.type === 'invokeHostFunction' ? op.body.invokeHostFunctionOp : undefined;
  const invocation = entry.rootInvocation;
  if (!body || invocation.subInvocations.length !== 0 ||
      invocation.function.type !== 'sorobanAuthorizedFunctionTypeContractFn' ||
      body.hostFunction.type !== 'hostFunctionTypeInvokeContract' ||
      hex(invocation.function.contractFn.toXdr()) !== hex(body.hostFunction.invokeContract.toXdr())) {
    throw Error('RPC authorization does not match the reviewed invocation');
  }
}
export class QShieldClient {
  constructor(readonly wasmHash: string, readonly server = new rpc.Server(TESTNET_RPC, {timeout: 15000})) {
    if (!/^[a-f0-9]{64}$/.test(wasmHash)) throw Error('Expected a trusted WASM hash');
  }
  async verifyNetwork() {
    const network = await this.server.getNetwork();
    if (network.passphrase !== NETWORK || Number(network.protocolVersion) < 30) throw Error('Expected Stellar Testnet Protocol 30 or later');
  }
  async inspect(account: string, source: string, expectedKey?: Uint8Array) {
    if (!StrKey.isValidContract(account)) throw Error('Expected a contract address');
    const instance = await this.server.getContractInstance(account);
    if (instance.executable.type !== 'contractExecutableWasm' || hex(instance.executable.wasmHash.toBytes()) !== this.wasmHash) {
      throw Error('Unrecognized QShield executable');
    }
    const wasm = await this.server.getContractWasmByContractId(account);
    if (hex(hash(wasm)) !== this.wasmHash) throw Error('Deployed WASM hash mismatch');
    const policyValue = instance.storage?.find(entry => entry.key.type === 'scvU32' && entry.key.u32 === 0)?.val;
    if (!policyValue) throw Error('Contract policy unavailable');
    const policy = scValToNative(policyValue);
    if (policy.asset !== NATIVE_ASSET || !(policy.public_key instanceof Uint8Array) ||
        !Number.isInteger(policy.epoch) || policy.epoch < 0 || policy.epoch > 0xffffffff) {
      throw Error('Invalid native asset policy');
    }
    const algorithm=keyAlgorithm(policy.public_key);
    if (expectedKey && hex(expectedKey) !== hex(policy.public_key)) throw Error('Backup does not match the current on-chain key');
    const balance = await this.simulate(source, token.call('balance',address(account)));
    if (!balance.result) throw Error('Native balance unavailable');
    return {account,algorithm,epoch:policy.epoch as number,publicKey:policy.public_key as Uint8Array,
      balance:BigInt(scValToNative(balance.result.retval)),ledger:balance.latestLedger,wasmHash:this.wasmHash};
  }
  private async build(source: string, operation: xdr.Operation) {
    if (!StrKey.isValidEd25519PublicKey(source)) throw Error('Expected a classic fee source');
    const sorobanData=operation.body.type==='restoreFootprint'
      ? new SorobanDataBuilder().setReadWrite([this.codeLedgerKey()]).build()
      : undefined;
    return new TransactionBuilder(await this.server.getAccount(source),{fee:'1000',networkPassphrase:NETWORK,sorobanData})
      .addOperation(operation).setTimeout(120).build();
  }
  private codeLedgerKey() {
    return xdr.LedgerKey.contractCode(new xdr.LedgerKeyContractCode({
      hash:Uint8Array.from(this.wasmHash.match(/../g)!,byte=>parseInt(byte,16)),
    }));
  }
  private async simulate(source: string, operation: xdr.Operation) {
    const result = await this.server.simulateTransaction(await this.build(source,operation));
    requireLiveSimulation(result,'RPC simulation failed');
    return result;
  }
  async prepare(source: string, operation: xdr.Operation, authorization?: ContractAuthorization & {approve: () => Promise<boolean>}) {
    await this.verifyNetwork();
    let tx = await this.build(source,operation);
    let simulation = await this.server.simulateTransaction(tx);
    requireLiveSimulation(simulation,'Initial transaction simulation failed');
    if (operation.body.type==='restoreFootprint') {
      const {readOnly,readWrite}=simulation.transactionData.build().resources.footprint;
      if (readOnly.length || readWrite.length!==1 || hex(readWrite[0].toXdr())!==hex(this.codeLedgerKey().toXdr())) {
        throw Error('Restore footprint does not match the trusted WASM hash');
      }
    }
    if (!authorization && (simulation.result?.auth ?? []).some(entry=>entry.credentials.type!=='sorobanCredentialsSourceAccount')) {
      throw Error('Unexpected extra contract authorization for a source-only operation');
    }
    if (authorization) {
      const {key,epoch} = authorization;
      requireValidatedKey(key);
      const entries = simulation.result?.auth ?? [];
      if (entries.length !== 1) throw Error('Expected exactly one authorization entry');
      const entry = entries[0];
      checkInvocation(entry,operation);
      const credentials = entry.credentials;
      if ((credentials.type !== 'sorobanCredentialsAddress' && credentials.type !== 'sorobanCredentialsAddressV2') ||
          Address.fromScAddress((credentials.type === 'sorobanCredentialsAddress' ? credentials.address : credentials.addressV2).address).toString() !== key.account) {
        throw Error('Unexpected authorization account or credential type');
      }
      if (!(await authorization.approve())) throw Error('Contract authorization cancelled');
      const signed = await authorizeEntry(entry, async (_preimage,payload) => ({
        signatureScVal:authorization.sign?.(payload) ?? signAuth(key.account,epoch,payload,key.secretKey,keyAlgorithm(key.publicKey)),
      }),simulation.latestLedger+30,NETWORK,key.account);
      if (operation.body.type !== 'invokeHostFunction') throw Error('Expected a contract invocation');
      const hostFunction = operation.body.invokeHostFunctionOp.hostFunction;
      tx = await this.build(source,Operation.invokeHostFunction({func:hostFunction,auth:[signed]}));
      simulation = await this.server.simulateTransaction(tx,undefined,'enforce');
      requireLiveSimulation(simulation,'Signed authorization simulation failed');
    }
    return rpc.assembleTransaction(tx,simulation).build();
  }
  status(transactionHash: string) {
    if (!/^[a-f0-9]{64}$/.test(transactionHash)) throw Error('Invalid transaction hash');
    return this.server.getTransaction(transactionHash);
  }
  async recover(pending: PendingTransaction) {
    const receipt = await this.status(pending.hash);
    if (receipt.status !== 'NOT_FOUND') return receipt;
    if (Number.isSafeInteger(pending.expiresAt) && Number.isSafeInteger(pending.recordedAt) &&
        pending.recordedAt < pending.expiresAt &&
        receipt.oldestLedgerCloseTime <= pending.recordedAt &&
        receipt.latestLedgerCloseTime > pending.expiresAt) {
      return {status:'EXPIRED_UNOBSERVED' as const, txHash:pending.hash};
    }
    return receipt;
  }
  async execute(wallet: Wallet, op: xdr.Operation, action: string, review: Review, journal: Journal, auth?: ContractAuthorization) {
    const unsigned = await this.prepare(wallet.address,op,auth && {...auth,approve:()=>review({
      action:`Authorize the contract invocation: ${action}`,source:wallet.address,
      feeStroops:'Pending signed simulation',expiresAt:'30 ledgers from simulation',hash:'Pending final assembly',
    })});
    const transactionHash = hex(unsigned.hash());
    const expiry = Number(unsigned.timeBounds?.maxTime);
    const envelope = unsigned.toEnvelope();
    const extension = envelope.type === 'envelopeTypeTx' ? envelope.v1.tx.ext : undefined;
    const limits = extension?.type === 'sorobanData' ? extension.sorobanData.resources : undefined;
    const resources = limits && {instructions:limits.instructions,diskReadBytes:limits.diskReadBytes,
      writeBytes:limits.writeBytes,envelopeBytes:envelope.toXdr().length};
    if (!(await review({action,source:wallet.address,feeStroops:unsigned.fee,expiresAt:new Date(expiry*1000).toISOString(),hash:transactionHash,resources}))) {
      throw Error('Transaction cancelled');
    }
    const signed = TransactionBuilder.fromXDR(await wallet.sign(unsigned.toXDR()),NETWORK);
    if (!(signed instanceof Transaction) || hex(signed.hash()) !== transactionHash ||
        !signed.signatures.some(sig => Keypair.fromPublicKey(wallet.address).verify(unsigned.hash(),sig.signature.toBytes()))) {
      throw Error('Wallet changed the transaction or did not provide the expected signature');
    }
    if (Date.now() >= expiry*1000) throw Error('Transaction expired before submission');
    await journal(transactionHash,{hash:transactionHash,expiresAt:expiry,recordedAt:Math.floor(Date.now()/1000)});
    try {
      await this.server.sendTransaction(signed);
    } catch {
      // A lost response does not tell us whether the RPC accepted the envelope.
    }
    for (let attempt=0;attempt<35;attempt++) {
      const receipt=await this.status(transactionHash).catch(()=>null);
      if (receipt && receipt.status !== 'NOT_FOUND') return receipt;
      await new Promise(resolve=>setTimeout(resolve,1500));
    }
    throw Error(`Outcome unknown. Check transaction ${transactionHash} before creating a replacement.`);
  }
  deploy(wallet: Wallet, key: KeyMaterial, salt: Uint8Array, review: Review, journal: Journal) {
    requireValidatedKey(key);
    if (deploymentAddress(wallet.address,salt) !== key.account) throw Error('Backup and deployment address do not match');
    const proof = possession(key.account,0,key.publicKey,NATIVE_ASSET,key.secretKey,'init');
    const wasmHash=Uint8Array.from(this.wasmHash.match(/../g)!,byte=>parseInt(byte,16));
    return this.execute(wallet,Operation.createCustomContract({address:new Address(wallet.address),wasmHash,salt,
      constructorArgs:[xdr.ScVal.scvBytes(key.publicKey),address(NATIVE_ASSET),xdr.ScVal.scvBytes(proof)]}),
      `Deploy ${key.account} with ${keyAlgorithm(key.publicKey)} and the native XLM asset`,review,journal);
  }
  restoreWasm(wallet: Wallet, review: Review, journal: Journal) {
    return this.execute(wallet,Operation.restoreFootprint({}),`Restore archived WASM ${this.wasmHash}`,review,journal);
  }
  async deposit(wallet: Wallet, key: KeyMaterial, amount: bigint, review: Review, journal: Journal) {
    requireValidatedKey(key);
    await this.inspect(key.account,wallet.address,key.publicKey);
    return this.execute(wallet,transfer(wallet.address,key.account,amount),`Deposit ${amount} stroops to ${key.account}`,review,journal);
  }
  async spend(wallet: Wallet, key: KeyMaterial, recipient: string, amount: bigint, review: Review, journal: Journal) {
    const state = await this.inspect(key.account,wallet.address,key.publicKey);
    return this.execute(wallet,transfer(key.account,recipient,amount),`Spend ${amount} stroops from ${key.account} to ${recipient}`,review,journal,{key,epoch:state.epoch});
  }
  async rotate(wallet: Wallet, key: KeyMaterial, successor: KeyMaterial, review: Review, journal: Journal) {
    requireValidatedKey(successor);
    if (key.account !== successor.account) throw Error('Successor backup belongs to a different account');
    const state = await this.inspect(key.account,wallet.address,key.publicKey);
    const proof = possession(key.account,state.epoch,successor.publicKey,NATIVE_ASSET,successor.secretKey);
    const op = new Contract(key.account).call('rotate',xdr.ScVal.scvU32(state.epoch),xdr.ScVal.scvBytes(successor.publicKey),xdr.ScVal.scvBytes(proof));
    return this.execute(wallet,op,`Rotate ${key.account} from epoch ${state.epoch} to the ${keyAlgorithm(successor.publicKey)} key with fingerprint ${hex(hash(successor.publicKey))}`,review,journal,{key,epoch:state.epoch});
  }
}

function requireLiveSimulation(result:rpc.Api.SimulateTransactionResponse, error:string): asserts result is rpc.Api.SimulateTransactionSuccessResponse {
  if (!rpc.Api.isSimulationSuccess(result)) throw Error(error);
  const ext=result.transactionData.build().ext;
  if (rpc.Api.isSimulationRestore(result) || (ext.type==='resourceExt' && ext.resourceExt.archivedSorobanEntries.length)) {
    throw Error('Archived Testnet state requires an explicit restore before retrying.');
  }
}
