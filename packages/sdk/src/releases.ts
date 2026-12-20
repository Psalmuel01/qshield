import {rpc,StrKey} from '@stellar/stellar-sdk';
import {QShieldClient,TESTNET_RPC} from './client.ts';
import {hex} from './encoding.ts';

export const TESTNET_RELEASE = '694bf61f48722e7854d0209316ffe0d1207a198232e3a93b96d5b294b576ea86';
export const TESTNET_PREVIOUS_RELEASE = 'e58217da163ab7a8d0e7d598d29d6128ff3a1c7a4831a4f9b50966ca31b2e44a';
export async function clientForAccount(account: string, server = new rpc.Server(TESTNET_RPC,{timeout:15000})) {
  if (!StrKey.isValidContract(account)) throw Error('Expected a valid QShield contract address');
  const executable = (await server.getContractInstance(account)).executable;
  if (executable.type !== 'contractExecutableWasm') throw Error('Unrecognized QShield executable');
  const observedHash = hex(executable.wasmHash.toBytes());
  if (observedHash !== TESTNET_RELEASE && observedHash !== TESTNET_PREVIOUS_RELEASE) {
    throw Error('Unrecognized QShield executable');
  }
  return new QShieldClient(observedHash,server);
}
