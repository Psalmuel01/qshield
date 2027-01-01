# QShield implementation status

## January 1 submission check

- A fresh ML-DSA-44 → ML-DSA-87 Testnet run preserved contract `CBWGPFXXI2LXQJYVZDH4SUDZSZZL6544ZHACF7QRDXZBFZUDTE3WDOJN`. It confirmed spends before and after rotation. A fresh retired-key authorization was rejected by enforced RPC simulation. `reports/latest.json` records the run and `reports/verification-2027-01-01.json` independently verified all six receipts on January 1.
- Before the refresh, the December primary receipts were unavailable through the configured RPC, while its current account state was observable. The December reports remain useful as dated observations.
- The original Railway domain returns 404. Railway rejected redeployment because the trial expired, and Vercel requires a signed-in account for this deployment. A public demo URL, installed Freighter walkthrough and final video remain release gates.
- Open PRD work includes the remaining T09 token/target/context cases, T12 nested and delegated contexts, and T20 reset handling evidence. P1-04 is the optional OpenZeppelin adapter. The PRD also targets three external testers or a documented mentor review.

The current Testnet release accepts a single registered key in ML-DSA-44, ML-DSA-65 or ML-DSA-87. Testnet confirmed complete 44 → 87 and 87 → 65 transitions. The browser UI also confirmed deployment, deposit, two spends and rotation with a disposable outer-envelope signer.

## PRD acceptance map

| PRD item | Status | Verification |
|---|---|---|
| P0-01 native ML-DSA | Verified | All three parameters passed local NIST ACVP verification and signed real Testnet spends with native CAP-87. |
| P0-02 account diagnostics | Verified | Live Horizon G-account and verified C-account inspection. Known release code hash, retrieved WASM hash, native asset policy, epoch and live balance. |
| P0-03 atomic deploy and initial possession | Verified | Constructor requires Testnet native SAC and an account-bound initial proof. Testnet rejected wrong asset/wrong proof. SDK checked code, initial public key, epoch and zero balance before deposit. |
| P0-04 owner-approved deposit | Verified | Exact XLM deposit confirmed for multiple SDK runs and the browser workflow. A disposable classic signer approved browser test envelopes. |
| P0-05 native PQ spend | Verified | Confirmed Testnet spends for 44, 65 and 87. Browser spends used local ML-DSA signatures and a separate disposable outer signer. |
| P0-06 key and parameter rotation | Verified | Native current-policy approval and successor possession. Both cross-parameter runs retained the C-address and 0.9990000 XLM balance around rotation and advanced epoch from 0 to 1. |
| P0-07 rejection matrix | Verified for headline path, additional cases tracked below | Real signed spends before and after rotation. Retired-key rejection, stale epoch, expired authorization, tampered amount and used nonce tested in enforced RPC. The expanded run also rejected wrong-network/account signatures, empty contract signatures, wrong parameter signatures, fee-source-only spends, unauthorized rotation and invalid candidate proofs. |
| P0-08 SDK, CLI, evidence and measurements | Substantial | Independent operations, verified intent and policy, bounded expiry, pending-hash journal and recovery, versioned JSON and independent receipt verification of WASM upload, constructor key, rotation epoch and successor key, confirmed fees and ledger numbers. Measured charged fees, request size and resource limits. RPC exposed no host-memory figure. |
| P0-09 web and release | Hosting and manual wallet gates open | The HTTPS candidate was verified in December and needs redeployment. Release branch CI, a clean public clone, the deployment manifest, and a short walkthrough have been verified. External feedback and a real Freighter approval run remain open. |
| P1-02 encrypted key backup | Verified | Web Crypto AES-GCM/PBKDF2, authenticated parameter set and deployment salt, legacy 65 import, wrong-password and metadata-tampering controls. Browser deployed from an imported backup in a fresh context and spent using the successor backup in another fresh context. |
| P1-03 parameter comparison | Verified | All three parameter sets have confirmed native spend receipts and local benchmark samples. Reports include Testnet explorer links and downloadable evidence. |
| P1-01 hybrid | Verified on Testnet, separate CLI reference | Both keys required for spends and rotation. Both successor proofs checked, with eight negative RPC controls. Browser wallet remains on the existing ML-DSA-only executable. |
| P1-04 OpenZeppelin adapter | Open | No integration is advertised. |

## Current release evidence

- Contract `CBJIBTOCVA3RHVBK5DWOSYQAFUHQM5QTZE3Z3XASIR7SSC6QBKWNBCKY`.
- WASM SHA-256 `694bf61f48722e7854d0209316ffe0d1207a198232e3a93b96d5b294b576ea86`.
- `reports/mldsa44-to-87.json` documents the December 44 → 87 run. `reports/mldsa87-to-65.json` documents 87 → 65. The January 44 → 87 run is in `reports/latest.json`.
- `reports/verification.json` and `reports/verification-mldsa87-to-65.json` record twelve independently rechecked confirmed transactions and live policy.
- `reports/browser-wallet-fixture.json` records five confirmed browser transactions. After rotation, the browser rejected the retired backup before signing and restored the successor in a fresh context. The test substitutes only the disposable outer signer. It does not exercise the Freighter extension.
- `deployments/testnet.json` records exact hashes and ledgers. The previous release remains inspectable and existing ML-DSA-65 backups remain importable.

## Expanded acceptance matrix

| Criteria | Observed result |
|---|---|
| T01–T03 | ACVP samples for all three parameter sets passed local Rust host and SDK conformance checks. Real Testnet spends verified generated signatures. Wrong local verification domain, wrong key, corrupted signature, altered payload, malformed signature length and unsupported key length rejected. |
| T04–T06 | Occupied address and unexpected executable rejected. Exact deposit confirmed. Declined deposit, insufficient funds and an unverified destination rejected before submission. |
| T07–T10 | Real active spend. Empty signature, fee source alone, wrong parameter set, changed amount/recipient, replayed nonce and expiry rejected. SDK tests flat exact invocations. A complete post-signature token/target/context mutation matrix remains open. |
| T11–T12 | Wrong network, wrong account and stale epoch denied by Testnet RPC. Rust tests extra contexts, approval, wrong asset, wrong sender and zero amount. Testnet rejected unauthorized rotation and native burn. Full nested invocation and delegated allowance coverage remains open. |
| T13–T17 | Cross-parameter rotations and successor spends confirmed. Wrong/missing/modified proof, wrong epoch, same key and malformed candidate rejected without changing epoch or observed balance. Retired and stale authorization rejected. |
| T18 | Verified by the separate hybrid Testnet fixture. Both required on spending and rotation. Single-signer, wrong Ed25519, stale signer and invalid successor proof cases rejected. |
| T19 | Wrong password, altered metadata/parameter and KDF downgrade rejected. Backups restored across fresh browser contexts. |
| T20–T21 | Recovery tests verify expired hashes clear only when complete RPC history covers the pending window. Unknown outcomes retain the hash and the browser blocks another submission. Missing state and RPC outage fail closed in SDK tests. A real Testnet acceptance fixture dropped the response after an accepted submission. Recovery confirmed the original journaled hash with exactly one broadcast. A real Testnet reset remains untested. |
| T22–T23 | Eighteen receipts for three benchmark/matrix runs independently verified. Saved balance and negative simulation observations labeled separately. Clean public clone passed installation, tests and build. The hosted reader rechecked all six receipts from the primary run. Manual external review remains open. |

The full adversarial run is in `reports/adversarial-matrix.json`. The separate re-query is in `reports/verification-adversarial-matrix.json`.

## Reproduce

```sh
npm ci
npm run lint
npm test
npm run build
npm run test:contrast
cargo test --locked --manifest-path contracts/Cargo.toml
stellar contract build --manifest-path contracts/qshield-account/Cargo.toml
QSHIELD_ACTIVE_ALGORITHM=ML-DSA-44 QSHIELD_SUCCESSOR_ALGORITHM=ML-DSA-87 npm run spike
npm run verify:evidence -- reports/latest.json 694bf61f48722e7854d0209316ffe0d1207a198232e3a93b96d5b294b576ea86
npm run bench
npm run start:production
```

With the production app running, use `npm run test:ui` for the browser smoke suite and `npm run test:ui:wallet` for the opt-in Friendbot-funded live browser fixture. Nine SDK tests and four Rust tests passed. See the benchmark and integration guides for measurements and exact workflow details.

## Dark workspace redesign

The public site now uses self-hosted Geist and IBM Plex Mono, with a labeled illustrative authorization simulator and a Canvas signal overlay. The dashboard and Transition Lab show recorded Testnet receipts, a replay of confirmed rotation milestones, before/after balance snapshots with an explicit live read, and resource comparisons extracted from confirmed Testnet samples. Wallet activity shows actual confirmation or failure responses from the current session. Contract, SDK and signer behavior were preserved.

Reviewed landing and Transition Lab renders at 1440px and 390px, plus responsive checks at 768px and 320px. The production smoke suite passed 77 checks and the contrast script passed 18 designated pairs. The separate browser Testnet regression confirmed five transactions after the redesign using a disposable outer-envelope signer. Its results are in `reports/browser-wallet-redesign.json`.

## Competitive release verification

- The public repository baseline CI run [50595332659](https://github.com/Psalmuel01/qshield/actions/runs/50595332659) passed before the release changes.
- The separate hybrid executable was deployed on Stellar Testnet. See `deployments/testnet-hybrid.json` and `reports/hybrid-testnet.json`.
- `reports/release-acceptance.json` records one-broadcast recovery of transaction `d261d0b6833648917d80235e77034911b45eefca424b21ce7bc05b6397fd1496` at ledger 6345534.
- The production wallet identifies extension approvals, validates the Testnet network and times out before submission if no signed envelope is returned. A real extension session still requires manual approvals. The procedure is in `docs/FREIGHTER.md`.
- `reports/browser-wallet-release.json` records five new confirmed Testnet transactions from the patched production build using a disposable outer-envelope signer. Fresh contexts restored the initial and successor backups. The retired backup was rejected before signing, and the contract ID stayed the same.
- The Cryptography Lab compares archived local timings and raw signature sizes with separate confirmed Testnet spend observations, and labels its hybrid decision diagram illustrative.

### Public release candidate

- The Railway production image was built from the tracked archive at `a787713` on `release/competitive`. Deployment ID `508d7ba9-1c37-4179-9ef2-4c437a5743fd` reported success.
- HTTPS frontend: https://qshield-production-53e50a09.up.railway.app. The health endpoint, Lab API and public Testnet read endpoints were checked.
- A fresh public clone of `a787713` passed lockfile installation, lint, nine SDK tests, production build and 18 contrast checks. Four local Rust tests passed and the default WASM still reproduces the previous deployed artifact byte for byte.
- The local and hosted production browser suites each passed 87 checks across 320, 390, 768 and 1440px. The hosted run rechecked six Testnet receipts and verified that wallet controls remain disabled until the signing module loads. See `reports/hosted-ui-release.json`.
- The [deployed revision’s CI](https://github.com/Psalmuel01/qshield/actions/runs/50596879224) and the separate [manual Testnet CI](https://github.com/Psalmuel01/qshield/actions/runs/50596454277) passed.
- The submission packet lives in `docs/SUBMISSION.md`. The draft release contains the 28-second walkthrough and three evidence reports. Manual Freighter approval, the outstanding T09/T12 context cases, a live Testnet-reset rehearsal and final submission remain open.
