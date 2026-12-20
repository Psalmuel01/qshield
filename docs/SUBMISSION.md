# QShield submission packet

**Project name** QShield  
**Network** Stellar Testnet  
**Source** https://github.com/Psalmuel01/qshield  
**Hosted frontend** https://qshield-production-53e50a09.up.railway.app  
**Release source** https://github.com/Psalmuel01/qshield/tree/release/competitive

## Project description

QShield moves test XLM into a Stellar smart account governed by native Soroban ML-DSA verification. Account owners can rotate across ML-DSA-44, ML-DSA-65 and ML-DSA-87 without changing the account address. Transition Lab reconstructs confirmed ledger milestones. Cryptography Lab separates local implementation measurements from confirmed Testnet resource observations.

The standalone hybrid reference requires Ed25519 and ML-DSA together for every authorized spend and rotation. Both successor keys must prove possession. The main browser wallet uses the independently deployed ML-DSA-only release.

## Judge walkthrough

1. Open the landing page and play the illustrative authorization sequence.
2. Open Transition Lab and replay the recorded key rotation. Compare the address and balance before and after, then open the successor spend receipt.
3. In Cryptography Lab, switch between local timings and confirmed Testnet resource measurements. Switch one signature off in the illustrative AND diagram and open the separate confirmed hybrid receipt.
4. In Evidence, verify the recorded transaction receipts against Stellar RPC.
5. To recreate a personal browser run, follow [Freighter approvals](FREIGHTER.md). To reproduce without the extension, use the test commands in [Integration](INTEGRATION.md).

## Public verification targets

- ML-DSA-only contract: `CBJIBTOCVA3RHVBK5DWOSYQAFUHQM5QTZE3Z3XASIR7SSC6QBKWNBCKY`
- Hybrid contract: `CDEGEN6CM64KCOJ7VRA3LT25PYND7UFSRNDFQEJKGUZ5AEBVBNALS7WW`
- Hybrid successor spend: https://stellar.expert/explorer/testnet/tx/77b760b60137799af6325541cb3632463ef706e6ab81f0a4ae1b5ddc282b6a3a
- Dropped-response recovery receipt: https://stellar.expert/explorer/testnet/tx/d261d0b6833648917d80235e77034911b45eefca424b21ce7bc05b6397fd1496

The project is unaudited. Wallet fixture runs use a disposable outer-envelope signer. A real Freighter session requires operator approvals and is reported separately. Testnet history retention and resets can make older receipts unavailable. A 28-second silent walkthrough covers the illustrative authorization flow, recorded transition, measurement tabs, hybrid policy diagram and live receipt recheck. It does not show real extension approvals. No submission has been sent.

Event listing: https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail
