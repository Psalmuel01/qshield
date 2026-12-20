# QShield implementation status

The hardened ML-DSA-65 release is deployed on Stellar Testnet. The deployment, funding, active spend, rotation and successor spend are confirmed. The browser workflow is implemented and its live read path is verified. Real Freighter approvals remain an open acceptance gate.

## PRD acceptance map

| PRD item | Status | Evidence or remaining gate |
|---|---|---|
| P0-01 native ML-DSA spike | Verified | Live Protocol 30 rehearsal. NIST ACVP pure ML-DSA-65 group 3 cases 32/33 tested in SDK. Rust host accepts case 32. JS-generated signatures verify on-chain. T01 official vector has local host evidence only. |
| P0-02 account diagnostics | Verified for current release | Live Horizon G-address read and RPC C-address inspection. C-account checks the pinned executable, hashes the deployed WASM bytes, validates native policy, and reads the balance. Tested in Chromium. |
| P0-03 initialized deployment and initial possession | Verified on Testnet | Atomic constructor checks the network, required native SAC and account-bound initial proof. Wrong asset and wrong proof rejected in simulations. Deployment code, epoch, public key and zero balance verified before funding. Occupied-address tests remain open. |
| P0-04 owner-approved XLM deposit | Verified via SDK | The fee source signed the actual native SAC deposit. Exact increase checked. Freighter-funded browser deposit still needs a real extension run. |
| P0-05 PQ spend | Verified via SDK | Confirmed spends under both the initial and successor keys. Browser approvals still need a real extension run. |
| P0-06 rotation | Verified via SDK | Active policy and successor proof required. Same C-address, epoch 0 to 1 and unchanged balance around rotation. Additional malformed-candidate controls remain open. |
| P0-07 authorization matrix | Partial | Wrong initial asset/proof, fee-source-only spending, incorrect successor possession with valid current-key authorization, retired key, stale epoch, expiry, tampered amount and consumed nonce rejected by real RPC. Rust host rejects wrong payload and extra contexts. The full T02/T03/T08/T09/T11/T12/T14 matrix, lifecycle/outage cases and all specified controls have not been exhausted. |
| P0-08 SDK, CLI, evidence and measured resources | Substantial | Typed independent deploy/deposit/spend/rotate, CLI commands and browser connector. Intent checks, epoch validation, expiry, durable hash journal and status recovery. Live receipt verifier and local/runtime benchmarks. Real interruption recovery, multi-wallet interoperability, host memory and complete historical-state verification remain unverified. |
| P0-09 web demo and release | Partial | Production app builds locally and passed 69 Chromium checks across 320, 390, 768 and 1440px. Clean source copy installed and rebuilt the matching release WASM. Repo does not yet have Git metadata or a public remote. Hosting, a real fresh clone, public CI run, external reviewer feedback, eligibility verification and demo recording remain open. |
| P1-02 encrypted backup | Verified in SDK, browser end-to-end pending | AES-256-GCM and fixed PBKDF2-SHA256 format. Round trip, wrong password, tampering and KDF downgrade checks pass. SDK rehearsal uses unlocked backups for each operation. Browser downloads/import are implemented. |
| P1-01/03 hybrid and additional parameters | Open | Only ML-DSA-65 is implemented. ML-DSA-44 and ML-DSA-87 on-chain resource trials and hybrid Ed25519 AND ML-DSA remain open. No cross-parameter or hybrid claim. |

## Recorded Testnet release

Contract: `CATR3QG6GFKOFMMVP2HT744JPS4OPPXOR2O5ZWWFFYO7UXSZ7MXR563Z`

WASM SHA-256: `e58217da163ab7a8d0e7d598d29d6128ff3a1c7a4831a4f9b50966ca31b2e44a`

The saved balance was 0.9990000 XLM immediately before and after rotation. An independent later RPC read observed 0.9980000 XLM at epoch 1 after the successor spend. The account's rehearsal keys were discarded after the run. User accounts created with retained encrypted backups can be unlocked across sessions.

| Operation | Ledger | Transaction hash |
|---|---:|---|
| Upload contract | 6344685 | `ca60b39552c4136f45a5b4ecff71c56842c00af927ca213ef0568276477617a2` |
| Deploy account | 6344686 | `dd6ed4b819df08299d8e3fb79db624994fcf0d8d5cad2d6dce3d953a9badca92` |
| Deposit test XLM | 6344687 | `12296e54bb3b5804d2051d77af22613d44d837f1371497b5607ca773ba5e909a` |
| Active-key spend | 6344689 | `19349cc58d9aca2c3e8a0f1c4e7f73833aad5b057bb6055bdf896696c76aba8d` |
| Rotate signing key | 6344690 | `69f8525cab6c97bdb6e05cf2ebd196df030006faa6bc7f2f2dda5719200ad46b` |
| Successor-key spend | 6344692 | `fac8471569c6f8f1a63e4a4780186d87a51e3fff11e31295f622915d11fa04df` |

Raw observations and links are in `reports/latest.json`. The independent rerun is `reports/verification.json`. `deployments/testnet.json` records the release receipts and artifact hash. The earlier UI and CLI observations are archived in `docs/STATUS-INITIAL.md` and the Phase 0 reports.

## Verification commands

```sh
npm ci
npm run lint
npm test
npm run build
npm run test:contrast
cargo test --locked --manifest-path contracts/Cargo.toml
stellar contract build --manifest-path contracts/qshield-account/Cargo.toml
npm run spike
npm run verify:evidence -- reports/latest.json e58217da163ab7a8d0e7d598d29d6128ff3a1c7a4831a4f9b50966ca31b2e44a
npm run bench
npm run test:ui
```

Six SDK tests, two Rust tests, 18 contrast pairs and the browser suite passed. The clean source copy built the identical 7,904-byte WASM. CI configuration now runs the contract build and tests. GitHub Actions itself has not run. The Dockerfile and demo outline are prepared. Local signing and verification benchmarks compare all three ML-DSA parameter sets. The production dependency audit found no advisories. Docker execution, frontend hosting and a real Freighter transaction session are not yet verified. The local Docker daemon was unavailable.

The production Evidence button rechecked all six receipts successfully against decoded Testnet transactions. Direct browser RPC access also succeeded under the production content security policy. The receipt verifier separately labels live observations and historical simulations.

The later enforced-authorization run in `reports/authorization-controls.json` confirmed the full six-transaction lifecycle. RPC returned `Auth, InvalidAction` for fee-source-only spending and `Crypto, InvalidInput` for an invalid successor proof when the current key signed the exact rotation. The intended valid rotation and successor spend subsequently confirmed.
