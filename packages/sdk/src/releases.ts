import {rpc,StrKey} from '@stellar/stellar-sdk';
import {QShieldClient,TESTNET_RPC} from './client.ts';
import {hex} from './encoding.ts';

export const TESTNET_RELEASE = '694bf61f48722e7854d0209316ffe0d1207a198232e3a93b96d5b294b576ea86';
export const TESTNET_PREVIOUS_RELEASE = 'e58217da163ab7a8d0e7d598d29d6128ff3a1c7a4831a4f9b50966ca31b2e44a';
export async function readContractExecutable(account: string, server: rpc.Server) {
  if (!StrKey.isValidContract(account)) throw Error('Expected a valid QShield contract address');
  const executable = (await server.getContractInstance(account)).executable;
  const wasmHash=executable.type==='contractExecutableWasm'?hex(executable.wasmHash.toBytes()):null;
  const knownRelease=wasmHash===TESTNET_RELEASE||wasmHash===TESTNET_PREVIOUS_RELEASE;
  return {wasmHash,knownRelease};
}

export async function clientForAccount(account: string, server = new rpc.Server(TESTNET_RPC,{timeout:15000})) {
  const {wasmHash,knownRelease}=await readContractExecutable(account,server);
  if (!knownRelease||!wasmHash) throw Error('Unrecognized QShield executable');
  return new QShieldClient(wasmHash,server);
}
