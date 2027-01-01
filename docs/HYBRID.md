# Standalone Ed25519 AND ML-DSA reference

The separate hybrid executable requires both signatures for every supported spend and rotation. Its constructor verifies possession of both initial keys. Rotation requires the current pair plus separate possession proofs from both successors. These proofs bind the account, native asset and Testnet network in dedicated hybrid domains. The classic fee source remains independent from the Ed25519 key registered in the policy.

The standard browser wallet uses a single ML-DSA signer and its existing encrypted backup format. The hybrid Testnet fixture uses disposable keys. A browser integration would need an independent Ed25519 lifecycle, paired encrypted backup and restoration, and two-signer approval tests. This release retains the standalone reference until those gates are met.

```sh
QSHIELD_HYBRID_WASM=deployments/qshield_hybrid_account.wasm \
  QSHIELD_HYBRID_REPORT_PATH=reports/hybrid-rehearsal.json npm run test:hybrid:testnet
npm run verify:evidence -- reports/hybrid-rehearsal.json 73b4ec7dfd46cbcc206127925f80215d1189ff2d364170d62306946adee9f6b7
```

For the disposable Testnet fixture only, set `QSHIELD_EXPLICIT_RESTORE_WASM=1` to approve a separate restoration scoped to the configured code hash if RPC reports it archived. This spends Friendbot test funds on rent. The [current manifest](../deployments/testnet-hybrid.json) includes the executed restoration, all six main receipts, and the independent receipt check. [The report](../reports/hybrid-testnet.json) records 11 rejected enforced simulations and balance/key/epoch checks after rejection batches. The [dedicated Rust tests](../contracts/qshield-account/src/hybrid_test.rs) exercise both signature verifiers and real successor proofs. The local rotation test mocks parent authorization and is separate from the signed Testnet rotation.
