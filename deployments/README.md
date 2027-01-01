# Testnet deployment inventory

- [Current standard account](testnet.json) and [current hybrid account](testnet-hybrid.json) were rehearsed and independently verified on January 1, 2027. Each manifest ties the account and receipt sequence to the checked source and byte-identical WASM artifact.
- [December 20, 2026 standard](archive/2026-12-20-standard.json), [December 20, 2026 hybrid](archive/2026-12-20-hybrid.json), and [December 20, 2026 ML-DSA-65-only](testnet-mldsa65.json) are historical deployment records. Creation-time source provenance in the earliest manifests was unrecorded.
- The [earlier January 1 hackathon rehearsal](../reports/archive/2027-01-01-hackathon.json) remains available at its [account-specific evidence URL](https://qshield-beta.vercel.app/app/account/CBWGPFXXI2LXQJYVZDH4SUDZSZZL6544ZHACF7QRDXZBFZUDTE3WDOJN/evidence). Its [dated verification](../reports/verification-2027-01-01.json) preserves what the RPC returned at the time.

Explorer links and saved verification results are historical references. The live Evidence page separates unavailable receipts from mismatches. The current manifests record code provenance separately from the freshness of live RPC observations.
