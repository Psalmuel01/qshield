# Upstream attribution

QShield integrates existing primitives; it does not invent ML-DSA or Soroban authorization.

- Official educational custom account reference: https://github.com/stellar/soroban-examples/tree/main/ml_dsa_account (Apache-2.0 repository; reference retrieved December 20, 2026). Exact reference commit not yet recorded; no upstream source copied wholesale.
- Soroban SDK 30.1.0, Stellar JS SDK 17.5.0, Stellar CLI 30.1.0.
- Signing: @noble/post-quantum 0.5.4, using pure ML-DSA-65 with explicit domain contexts.
- CAP-0087: https://github.com/stellar/stellar-protocol/blob/master/core/cap-0087.md
- SDK authorization documentation: https://developers.stellar.org/docs/learn/fundamentals/contract-development/authorization

Hackathon dates and eligibility have not been independently confirmed. No eligibility claim is made.
