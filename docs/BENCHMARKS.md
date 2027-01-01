# Measured signing and Testnet costs

Local measurements and on-chain observations answer different questions. The classical reference is isolated locally. QShield never configures an Ed25519-only smart-account policy.

## Local signing and verification

[Benchmark data](../reports/benchmark.json) records 17 measured iterations per scheme after three warmups using Node 22.22.0 on macOS arm64. The ML-DSA measurements use the pinned `@noble/post-quantum` implementation. The Ed25519 reference uses Stellar SDK `Keypair` methods. See the [benchmark runner](../scripts/bench.ts). Reported values are medians from this recorded machine and run.

| Scheme | Public key bytes | Signature bytes | Sign ms | Verify ms |
|---|---:|---:|---:|---:|
| Ed25519 (local baseline) | 32 | 64 | 0.46 | 1.23 |
| ML-DSA-44 | 1,312 | 2,420 | 11.27 | 2.83 |
| ML-DSA-65 | 1,952 | 3,309 | 21.68 | 4.40 |
| ML-DSA-87 | 2,592 | 4,627 | 22.64 | 6.96 |

## Confirmed Stellar Testnet samples

The spend comparisons use 10,000 stroops of native XLM on Testnet. The ML-DSA-65 row is from the dated [87 → 65 run](../reports/mldsa87-to-65.json). Other rows are from the [current standard](../reports/latest.json) and [current hybrid](../reports/hybrid-testnet.json) runs. Rotation includes proof of possession and current-policy authorization.

| Policy and operation | Reserved instructions | Disk read bytes | Write bytes | Unsigned envelope bytes | Charged stroops |
|---|---:|---:|---:|---:|---:|
| ML-DSA-44 spend | 2,629,238 | 144 | 440 | 3,332 | 15,445 |
| ML-DSA-65 spend | 3,686,415 | 144 | 440 | 4,224 | 17,807 |
| ML-DSA-87 spend | 5,412,203 | 144 | 440 | 5,540 | 21,093 |
| ML-DSA-44 → 87 rotation | 8,334,250 | 0 | 2,900 | 17,412 | 343,472 |
| Ed25519 AND ML-DSA-44 spend | 3,412,604 | 144 | 440 | 3,424 | 15,881 |
| Ed25519 AND ML-DSA-87 spend | 6,195,570 | 144 | 440 | 5,632 | 21,528 |
| Hybrid 44 → 87 rotation | 9,916,855 | 0 | 2,964 | 17,728 | 343,856 |

Instruction and I/O limits are declared in the assembled envelope. The byte count excludes the outer signature. Fees come from the confirmed transaction result. Resource limits depend on the operation and footprint, and fees depend on ledger conditions. Each row is a single confirmed observation. A three-run network median, host memory usage and consensus throughput are outside the measurements available here.

Run `npm run bench` to recreate local samples. Follow the [integration guide](INTEGRATION.md) for on-chain samples. [Cryptography Lab](https://qshield-beta.vercel.app/app/lab) displays separate local and Testnet series.
