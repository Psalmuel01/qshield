# Integrate QShield on Stellar Testnet

Use the release artifact and Review callbacks with the SDK. The release manifest identifies the WASM hash, native asset, recorded account and confirmed transactions. Use an independently trusted hash for accounts that accept funds. A node reporting executable bytes and policy is a trusted RPC observation.

## Install and run

Use Node 22.22.0 and Stellar CLI 30.1.0. CI runs host tests with Rust 1.98.1. Byte-for-byte WASM reproduction uses `nightly-2025-09-05` (`af00ff2ce`) with `wasm32v1-none`. Run `bash scripts/reproduce-wasm.sh` to build and compare both artifacts.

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
# Use the pinned release bytes for the disposable Testnet fixture.
mkdir -p contracts/target/wasm32v1-none/release
cp deployments/qshield_account.wasm contracts/target/wasm32v1-none/release/
QSHIELD_ACTIVE_ALGORITHM=ML-DSA-44 QSHIELD_SUCCESSOR_ALGORITHM=ML-DSA-87 \
  QSHIELD_TEST_INTERRUPTED_BROADCAST=1 npm run spike
npm run verify:evidence -- reports/hardened-run.json 694bf61f48722e7854d0209316ffe0d1207a198232e3a93b96d5b294b576ea86
npm run verify:evidence -- reports/latest.json 694bf61f48722e7854d0209316ffe0d1207a198232e3a93b96d5b294b576ea86
npm run bench
```

The rehearsal writes `reports/hardened-run.json`. The verifier checks confirmed receipt hashes, source, ledgers, fees and operations, then reads live state. Journaled hashes are polled after lost send responses. Historical negative simulations remain saved observations. The standard and hybrid manifests name the checked artifacts and available receipt verification.

## Archived and missing state

Treat an archived instance differently from a new account or a reset. Save the old account ID, last verified epoch, evidence and any pending transaction hash. Stop writes if the instance or its policy cannot be re-read. For a trusted archived executable, call `client.restoreWasm(wallet, review, journal)` explicitly and verify the receipt and live code. To restore an existing account instance, use an operator-reviewed Stellar restoration workflow and re-check the exact executable, active fingerprint, epoch and balance before authorizing spending.

After an actual reset or when the prior account is irrecoverable, repeat deployment with a new salt, fresh key backup and explicit review. Verify initial possession and a zero-balance account before funding. The new contract ID is a separate account. Historical evidence remains useful as a dated record.
