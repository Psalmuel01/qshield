# Observed measurements

Single enhanced Testnet run, SDK 30.1.0 / CLI 30.1.0 / Node 22.22.0. These are samples, not comparative benchmarks.

Optimized WASM: 7,541 bytes. ML-DSA-65 public key: 1,952 bytes; signature: 3,309 bytes.

| Operation | Simulated minimum resource fee (stroops) | Envelope bytes before outer signature |
|---|---:|---:|
| Upload | 25789 | 7720 |
| Deploy | 1780726 | 4464 |
| Deposit | 785234 | 660 |
| Spend active | 23003 | 4224 |
| Rotate | 46902 | 14392 |
| Spend successor | 23003 | 4224 |

Source: `reports/latest.json`. Resource fee is an RPC estimate, not actual total fee charged. Envelope sizes were measured before outer-envelope signing. CPU and memory, local signing latency, repeated samples and 44/65 comparison remain unmeasured. No throughput claim.

## Hardened contract run

| Operation | Declared instructions | Write bytes | Unsigned envelope bytes | Charged stroops |
|---|---:|---:|---:|---:|
| Upload contract | 8031885 | 0 | 8080 | 20973 |
| Deploy account | 4118442 | 2188 | 11104 | 1564636 |
| Deposit test XLM | 242286 | 368 | 660 | 680977 |
| Active-key spend | 3673028 | 440 | 4224 | 17803 |
| Rotate signing key | 7420954 | 2260 | 14392 | 39533 |
| Successor-key spend | 3673028 | 440 | 4224 | 17803 |

Independent local timing samples for ML-DSA-44, 65 and 87 are in `reports/benchmark.json`. The command discards three warm-up iterations and records 17 samples per parameter set. Instruction limits describe the reserved envelope budget. The RPC response did not report host memory.

| Local parameter set | Public key bytes | Signature bytes | Median sign ms | Median verify ms |
|---|---:|---:|---:|---:|
| ML-DSA-44 | 1312 | 2420 | 6.27 | 1.96 |
| ML-DSA-65 | 1952 | 3309 | 9.00 | 2.69 |
| ML-DSA-87 | 2592 | 4627 | 11.30 | 4.22 |

Node 22 on macOS arm64. These timings do not measure the on-chain feasibility of 44 or 87.

## Multi-parameter Testnet runs

| Account transition | Operation | Instructions reserved | Unsigned envelope bytes | Charged stroops |
|---|---|---:|---:|---:|
| 44 → 87 | Active-key spend | 2629238 | 3332 | 15546 |
| 44 → 87 | Rotate signing key | 8334250 | 17412 | 945357 |
| 44 → 87 | Successor-key spend | 5412203 | 5540 | 21194 |
| 87 → 65 | Active-key spend | 5412203 | 5540 | 21194 |
| 87 → 65 | Rotate signing key | 9172863 | 15708 | 42926 |
| 87 → 65 | Successor-key spend | 3686415 | 4224 | 17807 |

Single observed transaction per path. Charged fees vary with footprint and ledger conditions. Instructions are declared limits, and unsigned envelope size excludes the outer signature.
