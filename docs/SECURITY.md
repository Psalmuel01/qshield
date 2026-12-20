# Security and implementation limits

Testnet engineering prototype. No independent audit; do not use for custody.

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

## Limits

This release supports ML-DSA-44, ML-DSA-65 and ML-DSA-87. The contract does not provide a recovery signer or hybrid policy. Losing the active encrypted backup or its password can permanently prevent spending. The browser path has been exercised in headless Chromium for live reads, unavailable-extension handling and confirmed transactions with a disposable test-only outer signer. A real Freighter session still needs end-to-end verification.

RPC and Testnet resets can make historical evidence unavailable. A saved RPC simulation is an observation. The outer envelope and network consensus use classical signing. The deployment and contract are unaudited.
