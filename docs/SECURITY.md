# Security and implementation limits

Unaudited Testnet engineering prototype for disposable test funds.

The contract stores one ML-DSA public key, epoch and allowed asset address atomically in its constructor. Its custom authorization accepts exactly one contract context: a positive direct token transfer from this account, or this account's rotation method. Other context variants fail closed. There is no upgrade, recovery, generic execution or deployer privilege. Rotation requires current-account authorization and a separate candidate signature before changing state. Epoch overflow and identical replacement keys are rejected.

## Authorization encoding

Both languages hash: UTF-8 domain || SHA256(Testnet passphrase) || canonical ScVal XDR account address || big-endian u32 epoch || body.

- Authorization domain and pure ML-DSA context: `qshield.auth.v1`; body is the host's 32-byte authorization payload.
- Successor possession domain and context: `qshield.rotate.pop.v1`; body is canonical ScVal XDR of the candidate public key followed by canonical ScVal XDR of the immutable asset address. The next epoch is implicitly current+1; the stored or candidate key length selects the host verifier unambiguously (1312 for 44, 1952 for 65, and 2592 for 87). Each verifier requires its exact corresponding signature length.
- Signature ScVal is a symbol-keyed map with `epoch` (u32) and `pq_signature` (2420, 3309 or 4627 bytes according to the key parameter set).
- Host authorization binds nonce, expiry and invocation. The runner uses expiry +30 ledgers.

## Account integrity and key storage

The constructor is Testnet-only. It accepts only the native XLM SAC, and verifies an ML-DSA proof bound to the predicted contract address, network, initial public key and asset using the separate `qshield.init.pop.v1` domain. The SDK checks the deployed executable hash, downloaded WASM bytes, policy shape and native asset. Deposits also require an imported backup whose public key matches the active policy.

Backup v2 uses Web Crypto AES-256-GCM and PBKDF2-SHA256 with 600,000 iterations, random 16-byte salt and random 12-byte IV. It encrypts the 32-byte key-generation seed and authenticates the format, account, public key, iteration count, parameter set and optional deployment salt. The SDK still imports the original ML-DSA-65 v1 files. Import caps the file size and requires the specified parameters. It regenerates and checks the public key before use. The browser stores public deployment salts and pending transaction metadata. The backup and password remain with the user. In-memory clearing is best effort.

Signed ML-DSA authorization uses a validated invocation and a bounded ledger expiry. The wallet signs an outer envelope with a 120-second time bound. The SDK checks the returned transaction hash and signature and records the hash before network submission. Re-query an unknown outcome and compare the latest account state before attempting a replacement.

## Operational recovery

QShield stops before approval when simulation identifies archived state. It checks both explicit restore preambles and the archived-entry list in Soroban transaction data. The SDK's separate `restoreWasm` operation uses a read-write footprint containing **only** the trusted code hash. It validates that footprint after simulation and requires the normal review, fee-source signature and transaction journal. The browser has no automatic restore or redeploy action. [Stellar state archival](https://developers.stellar.org/docs/learn/fundamentals/contract-development/storage/state-archival)

The hybrid audit observed an archived WASM hash on real Testnet, stopped the upload, then confirmed an [explicit restoration](https://stellar.expert/explorer/testnet/tx/6a7d838bebd578ed76549879b6a0a7b280ddfa52aad16f4ac0caf900e7a9ef15). It re-read the original code hash and its new live-until ledger before deploying a fresh account. The standard contract’s `touch_ttl` was exercised with local host test utilities and retained the policy. An archived, user-owned contract instance requires a separate operator restoration procedure. A whole-network reset has only been modeled with missing-account and unavailable-receipt responses.

## Limits

The browser profile supports one ML-DSA-44, ML-DSA-65 or ML-DSA-87 key at a time. The [separate hybrid reference](HYBRID.md) requires both signatures and both successor proofs. Neither profile has a recovery signer. Losing an active key or backup password can permanently prevent spending. Browser tests use a disposable test-only outer signer for confirmed transactions. Installed Freighter authorization remains a manual verification gate.

RPC availability and Testnet resets can limit historical verification. The evidence verifier distinguishes unavailable receipts, mismatching receipts, saved simulations and current state. The outer envelope and network consensus use classical signing.
