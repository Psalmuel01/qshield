# Architecture and authorization flow

QShield uses a classic Stellar `G…` account for deposits and transaction fees. The separate `C…` contract owns the test XLM and authorizes its own spends. The holder’s imported encrypted backup supplies the local ML-DSA signer. The network does not receive the private seed, password or backup file.

![Spend authorization sequence from intent review through local ML-DSA signing, Freighter approval, submission and receipt verification](../apps/web/assets/qshield-authorization-flow.svg)

## Rotation and continuity

1. Select a successor key, validate its encrypted backup, and sign a proof bound to the account, asset and current policy epoch.
2. The current policy signs the exact rotation invocation. The contract verifies the successor proof before updating state.
3. The policy advances one epoch. The account address and token balance are unchanged during the rotation. The classic source pays the fees separately.
4. The rehearsal checks a fresh retired-key authorization in enforced RPC simulation and confirms a successor-key spend on-chain.

The standard browser profile uses one recognized ML-DSA key. The standalone hybrid profile requires both Ed25519 and ML-DSA in distinct hybrid domains. Rotation changes both registered public keys under the current AND policy and two successor proofs. See the [hybrid reference](HYBRID.md).

## Trust boundaries

The browser and CLI keep backup material locally. Freighter receives the assembled envelope for signing. The SDK verifies that the returned envelope hash matches the reviewed transaction and that the expected fee source signed it. RPC is a trusted source of observations, including code, state, simulation and receipts. Contract verification retrieves WASM bytes and checks the pinned hash. The public web server exposes read-only inspection, reports and documentation.

An interrupted response does not establish success or failure. The SDK re-queries the journaled transaction hash. Archived state requires deliberate recovery and fresh policy verification. The code-restoration helper accepts only the configured WASM hash. The browser has no automatic restore or redeploy path.
