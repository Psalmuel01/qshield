# QShield

[Hosted Stellar Testnet demo](https://qshield-beta.vercel.app) · [Cryptography Lab](https://qshield-beta.vercel.app/app/lab)

A Stellar Testnet transition lab: fund a custom account, spend with ML-DSA, replace its signing key, observe rejection of the retired key, and spend with its successor at the same contract address.

**Testnet prototype. See STATUS.md for the PRD acceptance map.** The web app includes an editorial landing page, responsive workspace, live classic-account inspector, and read-only smart-account, transition and evidence views. The browser and CLI implement encrypted backups and independent operations. The released contract supports ML-DSA-44, ML-DSA-65 and ML-DSA-87. Real Freighter approval verification, hybrid authorization and some acceptance tests remain open. See [STATUS.md](STATUS.md) and [security limits](docs/SECURITY.md).

## Run

Requirements: Node 22.12+ (22.22.0 used), Rust with `wasm32v1-none`, Stellar CLI 30.1.0. The original machine's global CLI is 27; a project-local official 30.1.0 binary was downloaded to ignored `.tools/stellar`.

```sh
nvm use
npm ci
npm run check
npm test
stellar contract build --manifest-path contracts/qshield-account/Cargo.toml
# Or: .tools/stellar contract build --manifest-path contracts/qshield-account/Cargo.toml
npm run spike
npm run dev
```

Open http://localhost:3000 for the public site, or http://localhost:3000/app for the workspace. The server binds only to localhost. No database, analytics or server-side signing API.

`npm run spike` uses the official Testnet RPC and Friendbot. It generates ephemeral in-memory keys and free Testnet funds; it never requests existing keys. **All keys are discarded on exit and remaining test funds become inaccessible.** This is a reproducible integration fixture, not a recoverable wallet. The script records receipts incrementally in `reports/hardened-run.json`. Set `QSHIELD_REPORT_PATH` to retain multiple runs. `reports/latest.json` holds the published local reference fixture used by the evidence pages. After a timeout, use the recorded transaction hash and journal to check the outcome before retrying.

```sh
npm run inspect -- G_PUBLIC_TESTNET_ADDRESS
```

Inspect reads classic account signers, thresholds and native balance from official Testnet Horizon. It does not establish whole-account safety or verify arbitrary contract authorization.

## Architecture

- `contracts/qshield-account`: SDK 30.1.0 WASM custom account; one registered key across three ML-DSA parameter sets, strict transfer/rotation contexts, candidate proof, monotonic epochs, no privileged upgrade.
- `packages/sdk/src`: canonical digest/signature encoding and read-only classic account diagnostics.
- `scripts/spike.ts`: controlled Testnet transaction assembly, authorization, submission, polling and evidence generation.
- `scripts/web.ts`, `apps/web`: shared request handler, browser Testnet wallet, and evidence dashboard. `scripts/serve.ts` runs the handler as a local Node HTTP service.
- `reports`: actual observations, including a preserved failed attempt. Negative RPC simulations are not submitted transactions.

The digest uses canonical ScVal address XDR in both languages. See [encoding and security model](docs/SECURITY.md). Contract-level verification uses established Stellar host functions; signing uses pinned noble ML-DSA. No new cryptographic algorithms are implemented.

## Actual evidence

`reports/phase0-transition.json` preserves a successful live flow: upload, deploy, deposit, active-key spend, rotation, retired-key rejection in simulation, successor spend. `reports/latest.json` adds balance/epoch observations and resource estimates when the enhanced run completes. Explorer links are recorded per receipt. Testnet resets and RPC retention limit later replay of observations.

The public Testnet demo and short recorded walkthrough are available. The real Freighter approval recording, mentor feedback and hackathon submission are pending. See the [submission packet](docs/SUBMISSION.md).

## Frontend development and verification

The refreshed dark interface uses self-hosted Geist and IBM Plex Mono, with shared design tokens and Lucide icons. Font and icon licenses are shipped under `apps/web/assets`. All account/transition views explicitly identify recorded observations; current policy and balance are not inferred from historical evidence.

```sh
npm run build
npm run start:production
npm run lint
npm run test:contrast
npx playwright install chromium
npm run test:ui
```

The production build bundles the frontend and Node service under `dist`. Start from the repository root so the service can read actual reports and documentation. `PORT` overrides the local port; `QSHIELD_TEST_URL` selects the UI test target. `QSHIELD_BROWSER_PATH` optionally selects an installed test browser executable. Screenshots and observed UI check results are saved in `output/ui`.

To publish to Vercel, sign in and link this checkout to your QShield project, then run the prebuilt deployment:

```sh
npm run build:vercel
npx vercel@69.12.0 deploy --prebuilt --prod --archive=tgz
```

The Vercel bundle serves the same handler and public evidence as the Node deployment. No QShield database or private signing credentials are required on the server.

The existing lightweight Node/HTML frontend is retained; no Next.js migration or cryptographic changes were needed for this redesign. Use the browser wallet at `/app/manage` or the reusable CLI described in [integration documentation](docs/INTEGRATION.md). Real extension approval requires a funded Testnet Freighter account.
