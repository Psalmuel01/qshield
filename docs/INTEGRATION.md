# Integrate QShield on Stellar Testnet

Use the release artifact and Review callbacks with the SDK. The release manifest identifies the WASM hash, native asset, recorded account and confirmed transactions. Use an independently trusted hash for accounts that accept funds. A node reporting executable bytes and policy is a trusted RPC observation.

## Install and run

Use Node 22.22.0, Stellar CLI 30.1.0, and Rust with the `wasm32v1-none` target. CI pins Rust 1.98.1. The supplied release WASM was compiled with rustc 1.91.0-nightly af00ff2ce.

```sh
npm ci
npm run build
npm run start:production
```

Open `/app/manage` on localhost or an HTTPS origin. Connect a funded Freighter Testnet account. Generate the initial key, download the backup, then reselect the file and unlock it to deploy. Transfer and rotation each review the account intent and assembled fees before Freighter signs the outer envelope. After a rotation, use the successor backup. Save the classic fee-source wallet independently.

## SDK example

```ts
import {QShieldClient} from './packages/sdk/src/client.ts';
import {disposeKey, importBackup} from './packages/sdk/src/backup.ts';

const client = new QShieldClient(trustedReleaseHash);
await client.verifyNetwork();
const key = await importBackup(encryptedBackup, password);
try {
  const state = await client.inspect(key.account, wallet.address, key.publicKey);
  console.log(state.epoch, state.balance);
  const result = await client.deposit(wallet, key, 10_000_000n, review, journal);
  if (result.status !== 'SUCCESS') throw Error('Deposit failed');
} finally {
  disposeKey(key);
}
```

`wallet.sign` accepts a Testnet XDR envelope and returns the signed envelope. The SDK verifies the unchanged hash and expected outer signature. `review` presents the intent and requires the operator's decision. `journal` must store the hash and validity window before submission. On interruption, call `recover` against that journal. Do not issue a replacement while the outcome is unknown.

## Independent CLI operations

Run `npm run account -- ACTION CONFIG.json`. Actions are `new`, `new-successor`, `inspect`, `deploy`, `deposit`, `spend`, `rotate` and `status`. The CLI reads passwords from stdin and prompts for approvals via the controlling terminal. Keep password input outside shell history. The first line is the active or newly generated backup password, and the second line is the successor password for rotation. Use a separate private file containing the disposable Testnet fee source's Stellar secret. Do not use Mainnet keys.

Set `algorithm` to select ML-DSA-44, ML-DSA-65 or ML-DSA-87 for new backups. The default is ML-DSA-65. Backup v2 can carry the deployment salt across browser sessions. Config fields are `wasmHash`, `feeSourceFile`, `account`, `backup`, `successorBackup`, `salt`, `amountStroops` as a decimal string, `recipient` and `journal`. Only fields used by the selected action are required. The `new` command prints the public account and deployment salt to carry into configuration. Keep a distinct journal path for each submitted operation. Backup files are written with mode 0600 and never overwritten.

## Evidence and measurements

```sh
npm run spike
npm run verify:evidence -- reports/latest.json 694bf61f48722e7854d0209316ffe0d1207a198232e3a93b96d5b294b576ea86
npm run bench
```

The rehearse command writes its own report in `reports/hardened-run.json`. The verifier checks confirmed receipt hashes, source and ledgers, then reads live state. Historical negative simulations remain saved observations. No memory measurement is inferred from instruction counts or footprint limits.
