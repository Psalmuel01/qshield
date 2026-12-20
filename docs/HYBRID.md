# Hybrid Ed25519 AND ML-DSA

The hybrid executable is independently deployed. Its constructor requires real proofs from both keys and binds their public keys, the native asset, the account ID and Testnet network under `qshield.hybrid.init.v1`. Neither signer can independently authorize a native-asset spend or rotate the account. Rotation authenticates the old pair and verifies two possession proofs over the new pair under `qshield.hybrid.rotate.v1`. The successor policy advances the epoch without replacing the account ID.

The existing ML-DSA-only executable and browser workflow retain their original policy. A classic fee source signs the transaction envelope separately from the stored hybrid Ed25519 key. The CLI test creates disposable keys. Production use would require independent backup and recovery for the Ed25519 signer, which this test fixture does not provide.

```sh
CARGO_TARGET_DIR=contracts/target/hybrid stellar contract build --manifest-path contracts/qshield-account/Cargo.toml --features hybrid
node --import tsx scripts/hybrid-testnet.ts
```

The fixture confirms deposits, two-key spending, two-key rotation and successor spending on Stellar Testnet. It rejects either signer alone, a wrong Ed25519 key, a malformed successor proof, and each retired signer paired with the current other signer. Use only disposable Testnet accounts. The actual receipt and rejection evidence is in `reports/hybrid-testnet.json`.
