# QShield

**Post-quantum transition infrastructure for Stellar.** Rehearse a signing-key change, preserve the smart account’s address, and verify that the retired key can no longer authorize a spend.

[Live Testnet app](https://qshield-beta.vercel.app) · [Transition Lab](https://qshield-beta.vercel.app/app/transition) · [Cryptography Lab](https://qshield-beta.vercel.app/app/lab) · [Evidence](https://qshield-beta.vercel.app/app/evidence) · [PRD acceptance](STATUS.md)

![QShield landing page and authorization visualization](docs/assets/qshield-landing.jpg)

## What it does

- **Inspect.** Read classic account signers, weights, thresholds and XLM balance from Testnet Horizon. For known QShield contracts, verify the fetched WASM, native asset, active signer fingerprint, epoch and balance through Stellar RPC.
- **Deploy, fund and spend.** The browser wallet uses Freighter for the classic fee source and outer envelope. An encrypted local backup supplies the ML-DSA key for the smart account. The SDK validates the exact invocation before signing and journals the transaction hash before submission.
- **Rotate and verify.** Switch between ML-DSA-44, ML-DSA-65 and ML-DSA-87. The current policy approves the change and the successor proves possession. The contract address and balance are preserved during rotation. Fresh retired-key attempts are checked with enforced RPC simulation and successor spends are confirmed on-chain.
- **Compare.** Cryptography Lab separates local signer measurements from Testnet envelope size, reserved instructions and charged fees. The [standalone hybrid reference](docs/HYBRID.md) requires **both Ed25519 and ML-DSA** to approve a spend or rotation. The browser wallet uses a single ML-DSA signer and its encrypted backup format.

The full browser flow has been exercised with a disposable outer-envelope signer. [Installed Freighter verification](docs/FREIGHTER.md) is tracked separately. QShield is an **unaudited Testnet prototype for contract authorization**. Outer envelopes and Stellar network security retain their own assumptions. See the [security model](docs/SECURITY.md).

## Try it

```sh
nvm use                         # 22.22.0
npm ci
npm run build
npm run start:production
```

Open `http://localhost:3000`. No database, credentials or analytics configuration is required. Review public evidence without a wallet. To initiate a transaction, use a disposable funded **Testnet** Freighter account and keep the encrypted backup and password. The CLI integration fixture uses free Friendbot XLM and discards its keys on exit.

```sh
npm run lint
npm test
npm run test:contrast
cargo +1.98.1 test --locked --manifest-path contracts/Cargo.toml
cargo +1.98.1 test --locked --manifest-path contracts/Cargo.toml --features hybrid
```

Reproduce both committed WASM releases using Stellar CLI **30.1.0**, Rust nightly **2025-09-05** (`af00ff2ce`), and `wasm32v1-none`. Host-side Rust tests use **1.98.1**.

```sh
rustup toolchain install nightly-2025-09-05 --profile minimal --target wasm32v1-none
bash scripts/reproduce-wasm.sh
```

For a full Testnet reproduction with the pinned release artifacts, use the [SDK and CLI integration guide](docs/INTEGRATION.md). The guide also covers backup restoration, explicit code restoration, and recovery after an interrupted submission.

## Architecture

```mermaid
flowchart LR
    U[Operator] --> B[QShield browser]
    B --> K[Encrypted backup and local ML-DSA]
    B --> F[Freighter outer-envelope approval]
    K --> S[Reviewed Soroban invocation]
    F --> S
    S --> R[Stellar Testnet RPC]
    R --> A[Native XLM Stellar Asset Contract]
    A --> P[QShield account policy]
    P --> H[CAP-87 native ML-DSA verification]
    R --> E[Receipt verifier and Transition Lab]
```

The [architecture guide](docs/ARCHITECTURE.md) covers the authorization sequence and trust boundaries. The [security notes](docs/SECURITY.md) describe the message encoding, backup format and failure modes.

## On-chain evidence

| Policy | Verified Testnet account | Rotation and successor spend |
|---|---|---|
| Browser and SDK ML-DSA-only | [`CBQR2…HBST`](https://stellar.expert/explorer/testnet/contract/CBQR2ISSQWTTL4MPCFUFGSI5SWCUKVNUMB5P3CKTA43FMSTDJBLHNBST) | [Rotate](https://stellar.expert/explorer/testnet/tx/6c02c221d68efacba40ce1fd14d56929107424a7e84ac78906b118140049b03c) · [Spend](https://stellar.expert/explorer/testnet/tx/ae897ea5fa1e27022ca190aed448dfa210f3b6769c04c2f24d3e9a095b2711f1) |
| Standalone Ed25519 AND ML-DSA | [`CDKTN…36OK`](https://stellar.expert/explorer/testnet/contract/CDKTNPZJLZ4LYUHEDRX34RWBPCYTAPDBVVOULLAKFW7R3OHFQVIE36OK) | [Rotate](https://stellar.expert/explorer/testnet/tx/5d83563a919665f8ccb80b8b01543b129249ca541855250de1fd9d5a63e930de) · [Spend](https://stellar.expert/explorer/testnet/tx/ca220cad1a921cbb33b021836ca3cfe1cfa5029acd79942d04c374487d667a5b) |

The [standard manifest](deployments/testnet.json) and [hybrid manifest](deployments/testnet-hybrid.json) pin artifact hashes, checked source, receipts and verification reports. [Historical deployments](deployments/README.md) remain dated records. RPC retention and Testnet resets can limit re-verification.

![Transition Lab compares the retired and successor policies for the same Testnet account](docs/assets/qshield-transition.jpg)

[Measurements](docs/BENCHMARKS.md) · [Judge walkthrough and demo script](docs/SUBMISSION.md) · [MIT license](LICENSE) · [Upstream attribution](docs/UPSTREAM.md)
