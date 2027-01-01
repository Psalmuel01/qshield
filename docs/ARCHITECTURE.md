# Architecture and authorization flow

QShield uses a classic Stellar `G…` account for deposits and transaction fees. The separate `C…` contract owns the test XLM and authorizes its own spends. The holder’s imported encrypted backup supplies the local ML-DSA signer. The network does not receive the private seed, password or backup file.

```mermaid
sequenceDiagram
    actor User
    participant UI as Browser or SDK
    participant RPC as Stellar Testnet RPC
    participant F as Classic fee-source signer
    participant SAC as Native XLM SAC
    participant C as QShield account
    User->>UI: Review account, asset, amount and recipient
    UI->>RPC: Simulate and obtain authorization invocation
    UI->>UI: Match invocation and sign locally with ML-DSA
    UI->>RPC: Enforce signed authorization in simulation
    User->>F: Approve the assembled outer envelope
    UI->>UI: Validate wallet signature and journal hash
    UI->>RPC: Submit once, poll that hash
    SAC->>C: Request custom account authorization
    C->>C: Check exact context and epoch, verify with CAP-87
    RPC-->>UI: Ledger result or unknown outcome
```

## Rotation and continuity

1. Select a successor key, validate its encrypted backup, and sign a proof bound to the account, asset and current policy epoch.
2. The current policy signs the exact rotation invocation. The contract verifies the successor proof before updating state.
3. The policy advances one epoch. The account address and token balance are unchanged during the rotation. The classic source pays the fees separately.
4. The rehearsal checks a fresh retired-key authorization in enforced RPC simulation and confirms a successor-key spend on-chain.

The standard browser profile uses one recognized ML-DSA key. The standalone hybrid profile requires both Ed25519 and ML-DSA in distinct hybrid domains. Rotation changes both registered public keys under the current AND policy and two successor proofs. See the [hybrid reference](HYBRID.md).

## Trust boundaries

The browser and CLI keep backup material locally. Freighter receives the assembled envelope for signing. The SDK verifies that the returned envelope hash matches the reviewed transaction and that the expected fee source signed it. RPC is a trusted source of observations, including code, state, simulation and receipts. Contract verification retrieves WASM bytes and checks the pinned hash. The public web server exposes read-only inspection, reports and documentation.

An interrupted response does not establish success or failure. The SDK re-queries the journaled transaction hash. Archived state requires deliberate recovery and fresh policy verification. The code-restoration helper accepts only the configured WASM hash. The browser has no automatic restore or redeploy path.
