# QShield
## Product requirements & engineering execution specification
**Stellar Hacks: Full Orbit 2026**  
Version 1.0 • 20 December 2026 • Testnet-first • Open source

> **One-line pitch:** The open-source migration and authorization transition toolkit for Stellar, helping teams move assets into post-quantum smart accounts, rehearse a cryptographic key transition, and verify that the old authorization can no longer spend, without moving the smart account's assets again.

**Primary audience:** the implementation agent, engineering contributors, and hackathon judges. All requirements below describe the proposed build, not shipped features. This is a security prototype, not an audited custody product.

---

## 0. Instructions to the implementation agent

You are the senior Rust/Soroban, cryptography, Stellar and TypeScript engineer building QShield. Deliver an end-to-end, reproducible Stellar Testnet product, not a UI mock, research essay, or generic wallet. Treat actual on-chain authorization and reproducibility as the critical path.

1. Inspect the repository before editing. If empty, scaffold the monorepo in §10. Preserve any existing functional work and document deviations.
2. Start with Phase 0 in §16. Verify the live network protocol, SDK release, host function signatures, XDR authorization format, asset contract path, and realistic resource budget. Use official examples and current documentation, not invented APIs.
3. Write and run the smallest working on-chain ML-DSA authorization example. Do not start polishing the dashboard until real authorization succeeds and fails for the right reasons. Record the exact upstream example links, pinned commits, license and any pre-existing work separately; confirm the hackathon’s permitted build period before asserting eligibility.
4. Pin dependency versions and lockfiles. Use maintained cryptography libraries and FIPS 204 test vectors; never implement ML-DSA yourself or improvise signing formats.
5. Implement each P0 requirement and its tests. Commit in small, reviewable increments. Maintain `STATUS.md` with implemented items, exact commands, actual results, transaction hashes, contract IDs, risks and next work.
6. Do not use fake balances, fake contracts, fabricated transaction hashes, simulated success badges, upstream libraries presented as our invention, or mock crypto in the submission path.
7. Never solicit or log mainnet private keys or seed phrases. Default to Testnet, use only owned test accounts, and never test against real third-party funds.
8. If a technical dependency fails, follow the explicit cut rules in §16. Do not silently relax authorization, bypass a failing test, or claim a stubbed feature.
9. Produce the actual submission artifacts in §18. All acceptance gates must refer to the deployed implementation.
10. Mark unfinished features as such. The user will review the scope and implementation; the agent must not expand into unrelated projects.

**Definition of winning:** Judges can clone, test and reproduce the same real on-chain security transition shown in the web demo. A small, correctly implemented protocol that rejects adversarial requests is more valuable than a broad dashboard full of promises.

---

## 1. Context and research evidence

### 1.1 Hackathon

Full Orbit is the final 2026 Stellar Hacks, with an open theme and a reported $10,000 prize pool across ten placements. It emphasizes building with Stellar capabilities shipped this year. The event starts 14 December and ends 29 December 2026. Public sources report scoring dimensions of working product, innovation, market fit and code quality, and require public source, run instructions and a working Testnet or Mainnet deployment.

**Reported deadline:** 29 December, 20:00 UTC / 23:00 Qatar (Asia/Qatar). Confirm the exact cutoff, eligibility, intellectual property rules, and judging weights on the official DoraHacks page. Target submission by 28 December, 18:00 Qatar time, not the deadline. Nine calendar days remain when this document is written; there is no 15-day build window left.

The judging-weight breakdown (30/25/25/20) appears in secondary reporting, so use it as planning guidance, not a verified official rule.

### 1.2 What Stellar has actually shipped

- Bell / Protocol 30 is live on Mainnet. CAP-0087 enables ML-DSA verification within Soroban contracts. The network envelope still uses Ed25519.
- The Rust `soroban-sdk` 30.0.0+ exposes `env.crypto().ml_dsa_44_verify`, `ml_dsa_65_verify` and `ml_dsa_87_verify`. Verify exact argument types and test-mode support against installed SDK. These host calls reject invalid signatures by failing/panicking; do not expect a boolean return.
- A Soroban contract account implements `CustomAccountInterface` with `__check_auth`. Soroban supplies the authorization payload and invocation contexts. It also handles ledger-based expiry and nonces for address authorization.
- Stage 2 (target Q1 2027) is intended to let classic accounts add PQ signers and retain the same address, balance and history, plus hybrid signing. Stage 3 targets readiness in Q2 2027; any actual Ed25519 retirement and dormant-account mechanism depend on future decisions.
- CAP-87 does not turn classic G-addresses or outer transaction-envelope signatures into PQ signatures.
- Parameters: ML-DSA-44 public key 1,312 B / signature 2,420 B; ML-DSA-65 1,952 B / 3,309 B; ML-DSA-87 2,592 B / 4,627 B. Classical Ed25519 is 32 B / 64 B. ML-DSA options share a lattice-based family; selecting a larger parameter set is not independent-algorithm diversification.

### 1.3 Competitive analysis

| Existing alternative | Actual overlap | QShield's response |
|---|---|---|
| Crossmint, Utila | Wallet and institutional infrastructure already supporting PQ signing on Stellar | Be an open, inspectable transition toolkit and reproducible security proof, not a competing custody service. |
| Volta Circuit | Non-custodial multisignature smart wallet and treasury platform already PQ-ready with ML-DSA | Do not claim first PQ wallet, first PQ treasury, or unique hybrid auth. Focus on a guided migration, rehearsed key replacement, negative authorization evidence and publishing an integration test suite. |
| Stellar Smart Account Kit and OpenZeppelin Stellar Contracts | External verifiers, modular context rules, signer rotation, thresholds and policies | These are established building blocks. Integrate where compatible or document exactly why a minimal test prototype is necessary. Do not reinvent a generic smart-account framework. |
| Stellar's official ML-DSA account example | Basic native PQ signature verification | QShield must demonstrate migration AND transition of a live funded account, not simply a host-function call. |
| Stellar readiness dashboard / roadmap | Network-wide transition visibility | Provide per-owner actionable diagnostics and reproducible transaction-level evidence. Do not duplicate the network dashboard. |
| Native Stage 2 account signers | Future seamless classic-account migration | Design a future migration adapter; don't claim an in-place classic-account upgrade today. Keep continuity tests, policy validation and readiness tooling useful after Stage 2. |

**Competitive hypothesis, not a claim of exclusivity:** an open, productized transition-rehearsal workflow with live account evidence and integration fixtures is a distinct angle compared with simply offering PQ signing. Verify competitor features again before using differentiating claims publicly. If an equivalent workflow exists, emphasize portability, reproducibility and the narrow developer integration rather than calling it unique.

### 1.4 Sources (accessed 20 December 2026)

- Stellar Quantum Readiness: https://stellar.org/quantum-readiness
- SDF Quantum Preparedness Update: https://stellar.org/blog/foundation-news/stellars-quantum-preparedness-update
- Stellar Bell upgrade: https://stellar.org/blog/developers/bell-protocol-30-upgrade-guide
- Stellar protocol upgrades: https://stellar.org/protocol-upgrades
- Network status: https://dashboard.stellar.org/
- Soroban authorization / ML-DSA functions: https://developers.stellar.org/docs/learn/fundamentals/contract-development/authorization
- CAP repository (locate CAP-0087 via upgrade guide): https://github.com/stellar/stellar-protocol
- Soroban examples (educational, not independently audited): https://github.com/stellar/soroban-examples
- Smart Account Kit: https://github.com/stellar/smart-account-kit
- OpenZeppelin smart accounts: https://docs.openzeppelin.com/stellar-contracts/accounts/smart-account
- OpenZeppelin authorization flow: https://docs.openzeppelin.com/stellar-contracts/accounts/authorization-flow
- OpenZeppelin signers and verifiers: https://docs.openzeppelin.com/stellar-contracts/accounts/signers-and-verifiers
- NIST FIPS 204: https://csrc.nist.gov/pubs/fips/204/final
- Helius Review (conceptual inspiration, not Stellar authority): https://heliusreview.com/
- Event listing: https://www.risein.com/programs/stellar-hacks-full-orbit
- Deadline listing: https://lumenloop.com/events/stellar-hacks-full-orbit
- Judging and requirements (secondary): https://competehub.dev/en/competitions/dorahacksstellar-hacks-full-orbit

---

## 2. Problem, product hypothesis, and target user

**Problem:** A developer or treasury operator may be able to create a post-quantum signer but cannot readily establish whether the account's whole spending policy enforces it, safely change keys when a cryptographic assumption changes, or prove to colleagues that the prior key has been retired. An unknown or incomplete migration procedure can cause key lockout, incorrect authorization claims, unnecessary transfers and poor operational readiness.

**Product hypothesis:** If developers can assess a legacy account, explicitly fund a verified Soroban account, and rehearse and verify a key transition with actual ledger evidence, they can adopt and evaluate new signing mechanisms with fewer surprises and a repeatable integration path.

**Primary user:** Stellar wallet / fintech / custody integration engineer working on quantum readiness. Secondary user: small treasury or security-conscious developer running a controlled test account.

**Jobs to be done**
- As an engineer, I want to see exactly which authorization types my classic account has before I plan migration.
- As a user, I want to move a small test balance under PQ-protected contract authorization while retaining control of my keys.
- As a security reviewer, I want to prove that a candidate replacement key works, that the account's identity and holdings survive rotation, and that a retired key cannot authorize a fresh request.
- As an integrator, I want to reproduce the authorization flow in code, inspect fees and resource costs, and receive a machine-readable report rather than trust a marketing label.

**Why now:** Stellar's native host verification is a concrete new network capability and SDF's accelerated roadmap makes the short-term adoption gap worth demonstrating. The product is about engineering preparedness, not predicting an imminent quantum attack.

**Positioning:** QShield is a **post-quantum transition lab and open-source migration toolkit**. It is not a replacement for Freighter, an enterprise custodian, or a new consensus mechanism.

---

## 3. North star and success criteria

**North star:** number of independently reproducible, successful on-chain account transitions that include authorization failure evidence for the retired key.

Hackathon acceptance targets (not claimed current traction):
- One deployed, publicly verifiable Protocol 30-compatible QShield contract account on Testnet.
- One real migration of a small XLM amount from an owned classic account to the Stellar Asset Contract (SAC) balance of the smart account.
- At least one real successful PQ-authenticated spend before rotate and after rotate; the smart account contract ID is identical, and balance changes are attributed to transfers, not rotation.
- One successful transition between a pair of distinct ML-DSA keys; support at least two signing parameter sets if Phase 0 passes (44 and 65 recommended; see §8).
- An old-key authorization attempt over a FRESH, otherwise valid invocation fails after rotation, using the old private key and current expiration/nonce. Distinguish rejection due to stale epoch / signer from expired nonce, malformed encoding or insufficient funds.
- One tampered signed invocation fails; one replay fails; hybrid mode rejects an ML-DSA-only or Ed25519-only spend and accepts both when enabled.
- Fresh clone: build contract, run unit tests and run an actual testnet integration path using documented commands. No hand-edited binaries.
- Versioned JSON transition report with source ledger, account ID, key fingerprints, receipt links and observed costs; negative simulations accurately labeled.
- At least three external testers (target) or a documented mentor review, with honest feedback, not invented testimonials.

**Non-goals:** audited production custody; guaranteed perpetual cryptographic safety; recovery of unreachable dormant accounts; network-wide risk or dollar exposure rankings; classic-account in-place PQ upgrade; STARK verifier; x402; confidential payments; cross-chain; token issuance; mainnet funds. No AI layer just to add a buzzword.

---

## 4. Scope and prioritization

| ID | Priority | Deliverable |
|---|---|---|
| P0-01 | Must | Verified ML-DSA host-function spike on current Stellar Testnet |
| P0-02 | Must | Read-only classic account diagnostic plus known QShield account inspection |
| P0-03 | Must | Atomic initialized QShield account deployment and candidate-key possession check before funding |
| P0-04 | Must | Owner-authorized XLM/SAC deposit from G-account into C-account |
| P0-05 | Must | Native Soroban custom-account authorization for test XLM transfer |
| P0-06 | Must | Key/parameter replacement with old-policy authorization, new-key proof of possession and immutable C-address |
| P0-07 | Must | Transition rehearsal and rejection matrix: valid-before, valid-after, retired key rejected, tampered/replayed auth rejected |
| P0-08 | Must | TypeScript SDK, CLI/test runner, versioned evidence report and measured resource footprint |
| P0-09 | Must | Polished Testnet web demo, run instructions, public repo, security limitations |
| P1-01 | Should if proven | Hybrid ML-DSA AND Ed25519 for all supported spend and admin operations, with single-signer rejection demo |
| P1-02 | Should | Encrypted key backup/import, safe local signing UX (required for web funding if no other recoverable key path) |
| P1-03 | Should | Parameter comparison for all supported host functions; downloadable report with QR/link to public contract |
| P1-04 | Should | OpenZeppelin-compatible external ML-DSA verifier adapter with explicit version and integration example |
| P2 | After MVP | Independently authorized recovery design, separate PQ scheme verifier, generalized treasury policies, Stage 2 adapter, full indexer/monitoring, SEP-compatible recovery integration |

P0-06 is non-negotiable: if the budget forces a single ML-DSA parameter set, implement distinct-key rotation within that set, explicitly downgrade the claim to key agility, and do not represent the single-family prototype as arbitrary algorithm agility. If only CLI can reliably sign, keep the web UI for verified read-only evidence and guided workflow, and document exactly where the CLI is needed.

---

## 5. Product story: the judge's journey

1. Open QShield. A prominent Testnet label and short explanation state that only contract authorization is PQ-protected.
2. Inspect an owned, funded G-address. See balances, signer types/weights, threshold and the finding that any active Ed25519 signer relies on classical cryptography. See what cannot be concluded.
3. Create a QShield C-account with an ML-DSA-65 key generated locally; download/confirm a backup or use the CLI key store. Resolve the account and check its deployed code hash and state. Prove local possession on a signed dry-run/initialization proof.
4. Deposit a small amount of test XLM via the native asset's Soroban token contract, after explicitly signing with the G-account. Show confirmed source and destination balances and transaction hash.
5. Send a small amount from C-account to an allowed recipient via the SAC. The fee payer signs the outer envelope, but the C-account's `__check_auth` independently verifies the ML-DSA signature. Inspect actual chain evidence.
6. Open **Transition Lab**. Generate a successor key (prefer a different supported parameter set, e.g. ML-DSA-44 -> ML-DSA-65 or vice versa depending on resource needs). Run a possession/compatibility check. Preview the exact account ID, current and replacement fingerprints, epoch and impact. Authorize rotation using the current policy and the successor's proof.
7. Read the same C-address at the new epoch; assert its asset balance is unchanged because fees are paid outside the C-account. Retired key test: build a fresh transfer attempt signed by the retired key; collect an actual negative simulation or deliberately submitted Testnet failure. Then send the same intended transfer with a fresh valid new-key authorization.
8. Export the signed/unsigned-as-appropriate evidence package: it includes observed receipts, statuses, resource estimates and assumptions. It is an evidence manifest, not an independent cryptographic proof of complete system safety.

**Great 90-second demo:** split screen: left shows old and new public key fingerprints and account ID; right shows ledger receipts. A failed old-key request turns red, the successor succeeds, address stays unchanged. That is the narrative; don't spend 45 seconds on login screens.

---

## 6. UX / information architecture

Build a responsive web app with four routes; use a restrained, technical security-lab aesthetic, typography with accessible contrast, and clear status indicators. Dark or light layout acceptable; no decorative marketing badges, neon clutter, invented statistics, or wallet-like impersonation.

### 6.1 Overview / Inspect
- Input Stellar G or C address and network fixed to Testnet.
- Connect wallet (Freighter-compatible wallet kit if confirmed supported), or use a funded test identity documented for local CLI.
- Inspect display: address, type, ledger/time observed, XLM balance, signer rows including type / weight, thresholds; for supported QShield accounts, signer algorithm, fingerprint, epoch, active policy and known-code verification.
- Use plain labels such as `Classical signer present`, `PQ contract policy verified`, `Unknown contract authorization`, `Inspection incomplete`. No arbitrary percentage "quantum score".
- A short explanation: a G-address contains the public key of the account identity, but signers can be weighted, disabled, hashX or pre-authorized. Report configured conditions and active thresholds rather than infer complete safety.
- Unknown C-address: display contract existence/code if available and mark authorization unknown. Never infer ML-DSA from an event or from a C-prefix.
- Link to Create & migrate, and source docs.

### 6.2 Create & migrate
Stepper: Choose policy → Create keys → Backup & validate → Deploy → Verify → Deposit.
- Policy selection: ML-DSA required by default. Hybrid is shown only if working and tested. No weaker classical-only preset or quiet downgrade.
- Key generation client-side; display fingerprints, never full secrets. Back up before funding; confirm decrypt/import and derive the same public key or run a signed canary.
- Deposit amount small and explicit; show source G-address, destination C-address, native XLM/SAC, source reserve/fee estimate, network and irreversible transfer warning.
- Verify contract exists and approved WASM hash/constructor state before showing deposit controls.
- No "migrate everything", auto-signing or account merge. User explicitly authorizes a test transfer. Show actual balance reconciliation and links.

### 6.3 Account / Transfer
- Account ID, current policy and epoch, active public-key fingerprints, native XLM balance, last observed ledger.
- Recipient G/C validation (reject unsupported M/W formats in MVP with actionable message), decimal XLM input; exact 7 decimal places converted to integer stroops, no floating-point amount arithmetic.
- Transaction preview must decode the actual authorization invocation and validate target, token, sender, recipient and amount, not merely repeat editable form data.
- Sign locally, submit via fee payer, track pending/success/failure/expired/unknown. Refresh confirmed state. Show disambiguation of envelope authorization versus contract authorization.

### 6.4 Transition Lab / Evidence
- Current state and proposed successor side-by-side; exact algorithms and fingerprints; proof-of-possession validation; policy epoch.
- Transition review states: `Draft`, `Candidate proven`, `Awaiting old-policy approval`, `Submitted`, `Confirmed`, `Verification pending`, `Rehearsal passed/failed`.
- Clear warning if active key unavailable: rotation requires current authorized signer(s); QShield cannot recover this account in MVP.
- Show security-test table: current accepted, candidate accepted following rotation, retired rejected fresh, payload mutation rejected, replay rejected, hybrid missing signer rejected (if enabled). For each indicate **local test**, **RPC simulation**, or **ledger transaction** and actual result/reason.
- Display balance continuity and unchanged C-address. Cost panel with bytes, CPU/resource fields where supported, estimated or paid fees labeled distinctly.
- Export JSON manifest and copy public transaction IDs. Reopening a report cannot change facts; reconcile with RPC, label unverified imported evidence.

### 6.5 Global states
Loading, missing account, network mismatch, insufficient XLM, fee or simulation failure, stale policy epoch, invalid key backup, unsupported signer format, rejected wallet prompt, ledger expiry, RPC outage, testnet reset and unknown submission outcome. Always permit refresh and safe retry after checking submission status; do not silently re-sign or duplicate transfer. Every user action has an actionable error message.

---

## 7. Architecture

```mermaid
flowchart LR
  U[User and browser-local key material] --> W[Web app / CLI]
  W --> D[QShield TypeScript SDK]
  D --> H[Read-only Horizon and Soroban RPC]
  D --> S[Local ML-DSA signer]
  D --> T[Stellar SDK XDR and auth entry builder]
  T --> F[User G-account or bounded Testnet fee-payer]
  F --> R[Stellar Testnet RPC]
  R --> A[QShield custom contract account]
  A --> V[CAP-87 ML-DSA host verification]
  A --> E[Ed25519 host verification, optional]
  R --> SAC[Native XLM Stellar Asset Contract]
  W --> M[Evidence manifest / local cache]
  H --> M
```

**Trust boundaries:** private keys remain on the client/CLI. RPC/Horizon supply untrusted data for display/planning; on-chain authorization and confirmed state determine execution. A fee payer can delay/censor submissions and choose whether to pay fees, but cannot produce a valid QShield signature for a different invocation. Envelope is still Ed25519. No backend gets QShield signing secrets.

Use a minimal immutable custom-account prototype with an explicit fixed, reviewable policy for the hackathon unless integrating the maintained OpenZeppelin framework can be proven faster and safer during Phase 0. Prefer reuse of known patched framework when practical. If using OpenZeppelin: follow its actual version-specific AuthDigestPreimage and rule selection binding, adapter serialization and signer verification; do not combine half of its scheme with the minimal custom scheme below. Clearly credit upstream licenses and distinguish audited upstream scope from unaudited QShield code. Use a narrow interface regardless.

---

## 8. Soroban on-chain specification

### 8.1 Modules and account state

**Main crate: `qshield-account`**. A C-account with `CustomAccountInterface`; it holds token balances on the SAC, not a shadow ledger. Use one atomically initialized deployment per account. No unprotected `initialize` function; use the supported constructor/deploy mechanism and check one-time initialization if constructor constraints require a separate flow. No factory admin key, upgrade authority, arbitrary external verifier address, generic arbitrary-call executor or emergency bypass in MVP.

Logical state, expressed as typed Soroban contract data (design, not copy-paste SDK API):
```rust
enum PqAlgorithm { MlDsa44, MlDsa65, MlDsa87 }
enum PolicyMode { PqRequired, HybridAnd } // HybridAnd only if P1 implemented
struct PqSigner {
    algorithm: PqAlgorithm,
    public_key: Bytes,          // exact size validated per algorithm
}
struct PolicyState {
    version: u32,               // format version
    epoch: u32,                 // starts at 0; checked increment
    mode: PolicyMode,
    active_pq: PqSigner,
    ed25519_key: Option<BytesN<32>>,
    allowed_asset: Address,     // fixed native XLM SAC for this deployment
}
```
- Storage: persistent/instance storage according to actual SDK behavior; document TTL extension/restoration, including WASM TTL. Missing/expired config fails closed, never reinitializes or falls back to Ed25519. Verify live state via RPC and view methods.
- `allowed_asset` immutable. Verify its native XLM SAC address deterministically from the target network, not untrusted token metadata.
- Public key fingerprint: sha256 of a versioned algorithm-tagged public-key byte encoding. Fingerprints are display/evidence, not a substitute for stored public keys.
- Schema and epoch are immutable/versioned snapshots. State transition increments epoch exactly once.
- ML-DSA parameters: start with 44 and 65, support 87 only if resource tests pass. Enforce algorithm allowlist in contract, not frontend only.
- An ML-DSA key change within or between parameter sets is a key/parameter transition, not replacement with an independent PQ cryptosystem. Build a typed verifier dispatch and document future integration interface; do not claim future algorithms are implemented.

### 8.2 Contract entrypoints (logical signatures)

| Entry point | Authority | Behavior |
|---|---|---|
| constructor(initial policy, initial proof) | Deployment + valid input possession | Validates size/mode/algorithm, checks initial public-key proof using address if available before construction, writes complete config. If technically unavailable, require post-deploy signed canary before UI funding. |
| get_policy() | Read only | Returns typed current public state and schema version. |
| rotate_pq(expected_epoch, new_algorithm, new_pubkey, successor_proof) | Current account's required authorization AND successor PoP | Validate current epoch, new key size/algorithm/fingerprint, proof over exact proposed next state; reject same key; atomic replace and increment epoch. Existing Ed key and mode remain unchanged. |
| set_policy(...) | P2 unless strictly constrained | Do not implement general policy weakening. Hybrid can be set at construction. |
| touch_ttl() | Anyone, if needed | Safe storage TTL maintenance only, no mutation of auth policy. |
| __check_auth(payload, signatures, contexts) | Soroban auth engine | Applies current account policy; verifies canonical signatures; rejects any unsupported or unauthorized context. |

There must be **no spending path that bypasses this interface**. Standard SAC transfer from the C-account invokes `require_auth` for the sender and triggers the account's check-auth callback. The rotate entrypoint invokes `env.current_contract_address().require_auth()` with its actual arguments; follow SDK rules for the self-authorization tree and test it, including calls originating from another contract. Do not confuse `authorize_as_current_contract` with a user signature. Do not expose public helpers that authorize arbitrary token calls on the account's behalf.

### 8.3 Authorization contexts

P0 supports exactly a single intended direct authorized SAC transfer (from == this C-account, to is accepted recipient, amount > 0) OR a single account rotation invocation (target this C-account and method matches rotate). Match actual Soroban auth-context representation and invocation tree using official SDK examples. Fail closed on unexpected context variants, unknown tokens/functions, extra contexts, approval/allowance, burn, transfer-from, deployments, delegates or arbitrary invocations. Reject unauthorized from addresses and noncanonical arguments. Test nested/co-invocation attempts rather than assume a flat list is safe.

This deliberate lack of generic composability narrows the prototype's attack surface. A future integrator can extend the policy with reviewed context rules. If implementing OpenZeppelin instead, enforce equivalent rules in its framework and inspect the actual auth digests and complete context list.

### 8.4 Signature protocol for the minimal implementation

Do not sign a human-readable amount, arbitrary transaction hash or unchecked frontend JSON. Sign the canonical bytes derived from the actual Soroban authorization payload. Use official network passphrase, XDR credential variant, nonce, expiration and complete authorized invocation. Follow the SDK's current address authorization variants (including address-bound format where applicable); never handwave credential fields. The SDK preflight must verify the actual contract address, decoded auth entry and expected invocation before signing.

Define a versioned QShield message for the minimal contract:
```
AUTH_DOMAIN = UTF8("qshield.auth.v1")
auth_message = SHA256(
    fixed_bytes(AUTH_DOMAIN) ||
    network_id[32] ||
    raw_contract_id[32] ||
    u32_be(policy_epoch) ||
    host_signature_payload[32]
)
```
Use a tested, unambiguous fixed-length encoding. If the SDK cannot safely extract raw contract ID, use the exact same canonical XDR serialization of an agreed typed struct in Rust and TypeScript (document format and test vectors). Obtain actual network ID in the contract using SDK-supported network ID access; the client computes sha256(network passphrase). Use a constant ML-DSA context byte string, e.g. UTF8("qshield.auth.v1"), consistently on both sides, or a verified empty context if library constraints require it. Explicitly document chosen context and FIPS 204 pure ML-DSA mode. Ed25519 in hybrid signs the exact same auth_message; no independent user-visible digest.

`AuthSignature` logical shape: `epoch: u32, pq_signature: Bytes, ed25519_signature: Option<BytesN<64>>`. Contract looks up algorithm/public key only from current verified storage, not caller-selected key/verifier. Fail on mismatch/stale epoch, missing signature, wrong exact lengths, extra unsupported fields/mode, invalid signatures and malformed encoding. In PQ-only mode, reject unexpected Ed25519 signatures. In HybridAnd mode, require both signatures over the same digest. Do not interpret hybrid as OR.

The Soroban host validates expiry and prevents nonce reuse. Set a short bounded expiration (for example +50 ledgers, confirmed below maximum TTL), refuse stale simulation, and never retry with an old signed authorization entry. A policy epoch check additionally invalidates pending signatures across a rotation. Verify on fresh signed requests after rotation. The host payload and application digest use 256-bit hashes; report the security categories of the signature algorithms only, not an end-to-end NIST category for the whole protocol.

### 8.5 Proof of possession and transition ceremony

Before transitioning, require a separate successor proof over a context-bound challenge:
```
ROTATE_DOMAIN = UTF8("qshield.rotate.pop.v1")
pop_message = SHA256(
    fixed_bytes(ROTATE_DOMAIN) ||
    network_id[32] || raw_contract_id[32] ||
    u32_be(current_epoch) || u32_be(next_epoch) ||
    algorithm_tag[1] ||
    sha256(new_public_key_bytes)[32] ||
    policy_mode_tag[1] || sha256(existing_ed_key_or_defined_empty)[32] ||
    raw_allowed_asset_contract_id[32]
)
```
Use explicitly defined algorithm/mode tags and the same stable encodings in Rust and TS. A distinct init domain for initial possession binds network, predicted C-ID, initial policy, asset and key. If constructor cannot access or predict ID reliably, verify a post-deployment signed canary and document this weaker onboarding assurance; never fund an unverified account. Do not reuse auth or PoP signatures across domains. For a framework implementation, use its approved auth format for authority and keep the separate candidate proof purpose distinct.

Rotation procedure:
1. Read state and check expected epoch/algorithm. Generate successor key locally and confirm backup.
2. Sign PoP with successor key; verify via Rust/SDK host or simulation, then pass proof in rotation args.
3. Construct and simulate rotate under current account policy (which binds all rotation arguments, including new key).
4. Authorize with current required keys. Verify successor PoP in contract using proposed algorithm/key. Check epoch, mode and new key. Reject identical key or invalid proof before state mutation.
5. Commit new state and emit event atomically. No balance transfer. On failure state is unchanged.
6. Read confirmed state and re-check code hash, account address, epoch and balance. Old key cannot authorize even a fresh transaction.
7. Demonstrate accepted new-key transaction. A proof of possession is not a proof of secure backup or future recoverability.

Rotation can include two large signatures (old authorization and successor PoP), plus new public key and XDR overhead. Test serialized size and fee estimates before committing to parameters. If two-signature rotation fails network limits, try smaller parameters. Never remove successor proof or weaken the old-policy requirement as a silent workaround. If on-chain PoP cannot fit, a staged on-chain proof followed by separately authorized atomic activation is an acceptable documented alternative, provided the pending candidate is stored with immutable ID/epoch, validated proof, bounded expiry, cannot change active state without old-policy auth, and cannot be replaced by an unproven candidate. Ensure staged storage can't be spammed by unauthorized callers.

**Optional recovery, not MVP:** pre-registered alternate recovery authorization under a separate security policy. Neither rotating a compromised key using that key alone nor switching ML-DSA variants protects against a family-wide break. Hybrid AND provides defense-in-depth under assumptions, but also means loss of either key can lock the account. No undocumented recovery/backdoor. Hash-based independent recovery is a research track requiring replay/front-running/griefing analysis, resource evaluation and review; do not implement casually.

### 8.6 Events and failure behavior

Emit concise typed events for `policy_created` and `pq_rotated`: schema version, epoch, algorithm IDs, fingerprints and account identity if necessary. Do not include private keys, signatures or seeds in events. Standard token transfer events are ledger evidence; do not emit fake transfer successes from the UI.

Use precise contract errors where SDK allows: NotInitialized, UnsupportedAlgorithm, BadKeyLength, BadSignatureLength, InvalidMode, MissingRequiredSigner, StaleEpoch, UnsupportedContext, InvalidTransition, SameKey, InvalidPoP. Host cryptographic verification may trap; preserve that failure rather than catching it as successful verification. Contract tests must distinguish application errors from host traps when possible.

---

## 9. Transaction and key-management requirements

### 9.1 On-chain flows
- **Deploy:** upload/pin the compiled account WASM on Testnet with known deployer; derive deterministic contract ID from salt if supported. Validate constructor success, contract instance/WASM code hash, policy and test signer possession before funding. No externally callable first-writer initialization window.
- **Scan G-account:** Horizon account record provides balance / signer configuration and thresholds. Retrieve raw observations, record ledger/time. Explain uncertainty for nonstandard signers and external balances; do not enumerate others' funds as a migration target.
- **Deposit:** build invocation of native XLM SAC transfer `from=<owned G>, to=<verified C>, amount=<integer>`. Use user wallet or locally controlled G-source to authorize; confirm actual native balance and reserve/fee sufficiency. Provide simulation and explicit confirmation. A classic Payment operation cannot be assumed to send to a C-address; use SAC path and test. Issued assets are P2 because trustlines/authorization/clawback behavior needs explicit handling.
- **Spend / rotate:** build invocation, simulate to get auth entries/resource data, verify decoded invocation, set bounded expiry, compute actual preimage, attach QShield signature ScVal, simulate signed transaction as required to obtain resource data, assemble with proper auth preserved, sign the final outer envelope with the G-source, submit then poll transaction status. Follow installed Stellar JS SDK and official custom auth example; never mutate a signed invocation or silently substitute credentials. Re-simulate safely if expired/stale.
- Fee source uses Ed25519 and sufficient test XLM. The fee payer and contract owner are separate roles. On web prefer user's connected G-account as fee payer (no server key). On CLI support an owned fee-source test identity. Do not build a public sponsor by default. If a relay is strictly needed, constrain it to Testnet and approved targets/functions/size/fees, rate-limit, simulate, reject malformed XDR and never sign arbitrary envelopes; keep relay key out of repo.
- Track actual status with RPC polling, timeout and duplicate check. Use actual recent confirmed balance for before/after; a fee paid by the external source is not taken from the C-account. Link to explorer with correct network and real hash. Handle network resets by regenerating deployment manifest through scripts.

### 9.2 Cryptography / keystore
- Use reputable maintained FIPS 204 ML-DSA implementation for JS or Rust/WASM, e.g. evaluate a pinned `@noble/post-quantum` version for pure ML-DSA and needed context support, or RustCrypto/libcrux. Do not assume APIs, sizes, or context semantics until round-trip with Soroban and test vectors.
- Browser randomness from platform CSPRNG; never use Math.random, fixed seed, demo shared private key or deterministic public demo credentials persisted across users. Test deterministic seeds only in test fixtures.
- Handle private keys as short-lived byte buffers; best-effort zeroization where supported (JS GC means no guarantee). Never log secret values, key material, raw signing callback state or backups. No third-party analytics on signing routes.
- For web-funded flow provide user-password-encrypted export and validated import of key material using well-established AEAD + supported KDF (Web Crypto AES-GCM with randomly generated nonce and salt; use reviewed Argon2id where available, or explicitly chosen calibrated PBKDF2-SHA256 fallback using a documented iteration floor and runtime bounds). Pin a versioned format and algorithm metadata; authenticated associated data binds format and network/account where applicable; reject malformed/unbounded parameters. Never persist plaintext secrets in localStorage, sessionStorage, IndexedDB or server. Don't overstate browser hardware support or encrypted-storage safety.
- CLI can store a local encrypted key file using equivalent format or documented OS keychain/secure mechanism. Use demo test-only ephemeral files with restrictive permissions when encryption is not implemented; never ship unsafe web production behavior. Test fixtures are not wallets.
- Before rotation and funding, require backup confirmation and possession validation of active/new key as appropriate. Password loss is not recoverable. No production claims.

---

## 10. Repository and stack

Suggested TypeScript/Rust monorepo:
```
qshield/
  contracts/
    Cargo.toml
    qshield-account/src/{lib.rs,auth.rs,policy.rs,encoding.rs,storage.rs,test.rs}
    qshield-account/tests/
    ml-dsa-verifier/                 # Optional reusable OZ adapter
  packages/
    sdk/src/{accounts.ts,crypto.ts,encoding.ts,auth.ts,tx.ts,scan.ts,evidence.ts,types.ts}
    cli/src/
  apps/
    web/app/{page.tsx,inspect/,create/,account/[id]/,transition/[id]/}
    web/components/
    web/lib/
  scripts/{deploy.ts,fund.ts,e2e.ts,bench.ts}
  tests/{fixtures/,integration/,adversarial/}
  deployments/testnet.json
  reports/example-transition.json
  docs/{ARCHITECTURE.md,SECURITY.md,THREAT_MODEL.md,DEMO.md,BENCHMARKS.md,INTEGRATION.md}
  .github/workflows/ci.yml
  README.md
  LICENSE
  .env.example
  STATUS.md
  pnpm-workspace.yaml
  pnpm-lock.yaml
  PRD.md
```

- Rust stable toolchain compatible with Stellar CLI and pinned Soroban SDK >=30.0.0; confirm actual compiler/WASM target. Use `stellar contract build` and actual latest-compatible CLI. Pin rust-toolchain and Cargo.lock.
- TypeScript strict, pnpm workspace, compatible pinned Stellar JS SDK (Protocol 30 XDR support), Next.js + React + Tailwind/shadcn. Choose lightweight UI dependencies; no database mandatory.
- Use generated contract bindings or type-safe constructors for ScVal/XDR, not scattered handwritten magic.
- Test framework: cargo test with Soroban testutils, Vitest for SDK/libraries, actual RPC Testnet integration runner, Playwright smoke if time.
- Lint and format (cargo fmt/clippy; TypeScript lint/check; no secrets/dotenv in git; CI).
- Host frontend on a public deployment. No requirement to deploy backend. All user data is local or public ledger data; if browser RPC CORS fails, introduce bounded read-only proxy with no signing secrets.

Configuration (.env.example, actual values verified):
```
NEXT_PUBLIC_STELLAR_NETWORK=TESTNET
NEXT_PUBLIC_STELLAR_RPC_URL=<official/current-testnet-rpc>
NEXT_PUBLIC_HORIZON_URL=<official/current-testnet-horizon>
NEXT_PUBLIC_ACCOUNT_WASM_HASH=<verified deployment>
NEXT_PUBLIC_NATIVE_SAC_ID=<verified testnet native XLM SAC>
# Optional CLI only / no browser bundling
TESTNET_FEE_SOURCE_KEYFILE=
```
No secrets in NEXT_PUBLIC values. The deployment manifest records protocol, contract IDs, WASM hash, source commit, network, deployment tx and observed ledger. Generate it, never manually forge data.

---

## 11. SDK / CLI contract

Public TypeScript interface (conceptual, map to actual API):
```ts
type Algorithm = 'ML-DSA-44' | 'ML-DSA-65' | 'ML-DSA-87';
type Network = 'TESTNET';
type Signer = { algorithm: Algorithm; publicKey: Uint8Array;
  sign(message: Uint8Array, context: Uint8Array): Promise<Uint8Array> };
type Policy = { version: number; epoch: number; mode: 'pq_required' | 'hybrid_and';
  algorithm: Algorithm; pqPublicKey: Uint8Array; edPublicKey?: Uint8Array;
  allowedAsset: string };
interface QShieldClient {
  inspect(address: string): Promise<Inspection>;
  createAccount(input: CreateAccountInput): Promise<ConfirmedDeployment>;
  getPolicy(contractId: string): Promise<Policy>;
  prepareDeposit(input: DepositInput): Promise<UnsignedPlan>;
  prepareSpend(input: SpendInput): Promise<UnsignedPlan>;
  prepareRotation(input: RotationInput): Promise<UnsignedPlan>;
  signPlan(plan: UnsignedPlan, signers: SignerSet): Promise<SignedPlan>;
  submit(plan: SignedPlan, feeSource: FeeSource): Promise<TxReceipt>;
  runRehearsal(input: RehearsalInput): Promise<TransitionReport>;
}
```
Signer abstraction can later support hardware/KMS. Functions validate expected network, contract code hash, policy epoch and actual auth invocation. Use strong types, discriminated errors and decimal strings or bigint stroops for amounts; never mutate user inputs behind confirmation.

CLI target commands: implement documented npm scripts or an actual bin, with names equivalent to:
```bash
pnpm install --frozen-lockfile
pnpm check
pnpm test
pnpm build:contracts
pnpm deploy:testnet
pnpm qshield inspect --address <G_OR_C_ADDRESS>
pnpm qshield create --alg ML-DSA-65
pnpm qshield deposit --from <G_ADDRESS> --to <C_ADDRESS> --xlm 10
pnpm qshield send --account <C_ADDRESS> --to <OWNED_RECIPIENT> --xlm 1
pnpm qshield rotate --account <C_ADDRESS> --next-alg ML-DSA-44
pnpm qshield rehearsal --account <C_ADDRESS> --output reports/transition.json
pnpm bench:testnet
pnpm dev
```
These are required developer command *targets*, not already functioning commands. README must reflect implemented syntax. CLI paths share the same SDK as web; no divergent signing logic. Keep a one-command judge flow (`pnpm demo:testnet`) that creates fresh owned test accounts, obtains test XLM via documented Friendbot flow, deploys, migrates, spends, rotates, checks negative authorization and outputs real evidence. Friendbot availability/rate limits handled gracefully; allow explicit locally owned pre-funded identity. No mainnet switch.

---

## 12. Evidence, diagnostics, data contract and benchmarking

### 12.1 Inspection schema
```json
{
  "schemaVersion": 1,
  "network": "TESTNET",
  "address": "<G or C>",
  "observedLedger": 0,
  "observedAt": "<ISO date>",
  "accountKind": "classic | qshield_contract | unknown_contract",
  "authorizationClassification": "classical_present | qshield_pq_required | qshield_hybrid_and | unknown",
  "source": "horizon | rpc",
  "balances": [{"asset": "XLM", "amount": "<decimal string>"}],
  "configuredSigners": [],
  "thresholds": null,
  "verifiedWasmHash": null,
  "limitations": []
}
```
The zero ledger and placeholders are schema examples only. Never return them as real observations. For classic account scan, parse signer types and active weights/thresholds; non-Ed mechanisms labeled as observed, not claimed quantum-safe. For C-account, verify known expected code and state; if unverified code or missing state, use unknown. No dollar values unless an independently sourced quote with timestamp is included, not necessary.

### 12.2 Transition report schema
```json
{
  "schemaVersion": 1,
  "network": "TESTNET",
  "generatedAt": "<ISO date>",
  "account": {"contractId": "<C>", "wasmHash": "<hex>"},
  "before": {"ledger": 0, "epoch": 0, "algorithm": "<enum>", "fingerprint": "<hex>", "balanceStroops": "<integer string>"},
  "after": {"ledger": 0, "epoch": 1, "algorithm": "<enum>", "fingerprint": "<hex>", "balanceStroops": "<integer string>"},
  "continuity": {"sameContractId": true, "rotationBalanceUnchanged": true},
  "receipts": [{"kind": "deploy|deposit|spend_before|rotation|spend_after", "txHash": "<hash>", "ledger": 0, "status": "SUCCESS", "explorerUrl": "<url>"}],
  "checks": [{"name": "retired_key_fresh_auth", "method": "rpc_simulation|ledger_transaction|local_test", "expected": "REJECT", "observed": "<actual>", "reason": "<actual>", "txHash": null}],
  "metrics": [{"operation": "<name>", "algorithm": "<enum>", "signatureBytes": 0, "serializedTransactionBytes": null, "cpuInstructions": null, "memoryBytes": null, "estimatedFeeStroops": null, "actualFeeStroops": null, "source": "rpc_simulation|ledger", "ledger": 0}],
  "sourceCommit": "<git commit>",
  "limitations": ["Contract-level authorization only; network envelope is classical", "Unaudited prototype"]
}
```
Generate from confirmed RPC observations; omit unknown measurements or use null. Use durable JSON plus human-readable markdown summary. Replay report verifier re-queries hashes and code state, validates network and observed facts where RPC history permits. Persist receipts promptly since RPC retention and Testnet resets limit later reproducibility. Distinguish before/after rotation balance from surrounding spends. Never invent tx hash for simulated failure; save inputs/fingerprints and RPC diagnostic outcome without secrets.

### 12.3 Metrics / experiments
Measure at minimum one real ML-DSA transfer and one rotation. Compare ML-DSA-44/65 (87 if supported) and an Ed25519-only reference benchmark if an isolated baseline is implemented, not a weaker QShield policy. During Phase 0 estimate actual envelope XDR size for single signature, hybrid, and rotation with candidate PoP. Record CPU instructions, memory/read/write dimensions where RPC provides them, min resource fee, base fee, actual fee charged when observable, signature/key bytes, signer latency on named device and elapsed confirmation. Never equate local timing to consensus execution. State fixed overhead and conditions (same token, amount, network, ledger/env). Repeat measurements (target three per variant) if time; use median/range and sample count. If actual network limits prevent a variant, publish the failure and why. The benchmark is evidence of engineering, not manufactured throughput.

---

## 13. Security model

### 13.1 Threats in scope
| Threat | Control |
|---|---|
| Classical key compromise (including future quantum attacker) | Contract spending requires valid ML-DSA; in hybrid mode both algorithms. Ed fee-source compromise cannot authorize C-account spending. |
| Key rotation injection or takeover | Current policy signs exact rotation invocation; successor proves possession; fixed account/network/epoch/domain binding; no initialization race or unauthorized upgrade. |
| Malicious relay/RPC changes recipient, amount, policy or network | SDK verifies exact auth entry against reviewed intent; on-chain payload binds invocation; network and contract identity in digest; no signing arbitrary XDR. RPC can lie about display data; verify code and use trusted/redundant sources where appropriate. |
| Replay of signed authorization | Host consumes address nonce and checks expiration; account epoch binding prevents pre-rotation authorization reuse. |
| Downgrade via supplied signer, auth context or rule | Contract selects registered algorithm and key, strict mode, complete contexts, default deny. No generic execute/backdoor, no Ed-only fallback. |
| Invalid/malformed keys and huge payloads | Exact sizes, algorithm tags, bounded XDR and signature format; no allocation based on untrusted lengths without caps. |
| Key loss / accidental lockout | Backup validation and candidate PoP before state mutation or funding. Hybrid has explicit both-key-loss risk. No untested recovery. |
| XSS / malicious dependency / device compromise | Local signing reduces backend exposure, not device risk. CSP, minimal dependencies, no analytics, lockfiles, secret-free logs, explicit test-only warnings. |
| Testnet reset / expired contract state | Known network manifest, TTL handling, reject missing state, deployment scripts and saved evidence. |
| Asset / token contract deception | Native SAC allowlist and exact invocation validation only. |

### 13.2 Not guaranteed
- No claim Stellar consensus, outer signatures, fee payer, other balances, or privacy cryptography are quantum-resistant.
- No claim ML-DSA can never be broken; ML-DSA-44/65/87 all rely on related lattice assumptions. Key rotation cannot recover from an already successful theft. Hybrid AND can retain protection while at least one required signature remains unforgeable, under correct implementation and no other authorization bypass, but cannot by itself guarantee recovery or safety after an algorithm breaks.
- Contract address continuity exists for transitions *inside the deployed C-account*, not migration of the original G account. Original G balance, transaction history and addresses do not merge into it.
- No independent audit. Testnet/demo only. Never encourage users to place valuable real assets in this prototype.
- No privacy of transfer amounts/activity, no downtime guarantee, no recovery of dormant holders, no system-wide exposure score.

### 13.3 Security review checklist
Check each state-mutating public function for real auth. Confirm no privileged deployer/admin/upgrade path. Review constructor atomicity, error behavior, size bounds, exact serialization, algorithm dispatch, key backup safety, stale epoch handling, native SAC ID, token context matching, nonce/expiration, fee assembly, TTL restoration, self-auth recursion and cross-contract invocation. Identify dependencies and upstream audit scope. Document all known limitations, including open test failures.

---

## 14. Test and acceptance matrix

Do not rely only on `mock_all_auths()` for cryptographic tests. Use actual crypto and `__check_auth` / host auth functionality with real auth entries; if local SDK testutils cannot call host verification, make that case a real Testnet integration gate and state local test coverage separately.

| ID | Scenario | Expected result | Layer |
|---|---|---|---|
| T01 | Known-good FIPS 204 test vector and local signing cross-verified with CAP-87 | Accept | Unit + real testnet |
| T02 | Changed message, wrong key, one-byte-corrupted signature, wrong context, each bad length | Reject | Unit + host test |
| T03 | Unsupported algorithm and invalid policy/Ed-key configuration | Reject without state mutation | Rust |
| T04 | Atomic deployment / spoofed occupied or unexpected-code address | Reject spoof, real deployed state correct | Integration |
| T05 | Deposit approved by owned G-account | C native SAC balance rises exact amount | Testnet |
| T06 | Deposit refused, insufficient funds, invalid destination | No success state or transfer | UI/integration |
| T07 | Valid active PQ signature on SAC transfer | Success; exact expected balances | Testnet |
| T08 | Fee source alone; empty/wrong PQ auth; wrong registered alg | Reject spend | Rust + RPC |
| T09 | Change amount, recipient, token, target or context following signature | Reject | SDK + RPC |
| T10 | Fresh authorization submitted twice, same nonce; expired authorization | Reject second/expired | Testnet or documented faithful integration |
| T11 | Cross-network / cross-account signature and different epoch | Reject | Unit + integration |
| T12 | Unexpected function/context, nested extra use, approval/transfer-from/burn and unauthorized rotation | Reject | Rust + adversarial |
| T13 | Valid new-key proof plus old-policy authorization | Rotation confirms epoch+1; unchanged C-ID and balance | Testnet |
| T14 | Missing or wrong successor proof, wrong expected epoch, same key, modified candidate public key, malformed candidate | Reject; state unchanged | Rust + RPC |
| T15 | Retired key, fresh nonce, expiry and otherwise valid intent; sign correct current message with old key | Reject due to inactive/wrong key | RPC or actual failed tx labeled |
| T16 | Successor signs fresh equivalent spend | Success, same C-ID | Testnet |
| T17 | Stale signed spend from old epoch after rotation | Reject | RPC |
| T18 | Hybrid: both signatures accepted; each missing, wrong Ed signature, wrong PQ signature rejected; rotate requires both existing signatures | Exactly AND | Rust + testnet, only if implemented |
| T19 | Key backup/import, wrong password, mutated backup, unsupported KDF params | Recover same public key / reject tampering; no plaintext persistence | SDK / browser |
| T20 | Expired/missing state, Testnet reset and RPC outage | Fail closed, actionable error; no silent reinit | Unit / integration |
| T21 | Duplicate submission / polling timeout | Check hash, no double blind submission | SDK / UI |
| T22 | JSON report compares actual ledger values, marks simulation as simulation, no secrets | Verified evidence or honest unavailable status | E2E |
| T23 | Fresh clone under documented dependencies | Build, unit tests, integration path reproducible | CI / reviewer |

Critical gate: T01, T05, T07, T13, T15 and T16 must have actual network evidence (T15 may be a real RPC rejection with no submitted transaction). Never substitute local mocked tests for the headline demo. Record negative controls so T15 is not simply bad balance or expired credential. Pair old-key failure with successor success using equivalent fresh requests.

CI should run format, dependency/build checks, Rust tests and SDK tests on each PR. Network E2E manual/scheduled or explicit env-gated workflow with reproducible commands and funded Testnet identity. Provide observed pass/fail totals only after tests run.

---

## 15. Market fit and submission strategy

### Target integrations after hackathon
1. Stellar wallet integration engineers: provide a transition SDK and deterministic tests.
2. Fintech/treasury security teams: rehearse authorization policies against test tokens before migrating actual systems, with evidence for internal reviewers.
3. Ecosystem developer infrastructure: maintain host verification benchmarks and later native classic-account signer migration adapter.

Ask three prospective testers/maintainers:
- Can you discover exactly what current authorization protects?
- Would you rely on tested transition evidence during a key upgrade?
- Which step is hardest: wallet support, signing infrastructure, recovery, or policy review?
- What would block you from integrating this prototype?

Document real responses and changes. No paid users or demand assumed from ecosystem readiness alone.

### Mapping proposed judging criteria
| Criterion | Evidence the judges see |
|---|---|
| Working product | Accessible frontend, real deposit, PQ spend, rotation, failed old-key auth, same account identity, explorer references, reproducible script. |
| Innovation | Operational key-transition ceremony, possession check, old-key negative rehearsal, inspectable evidence; CAP-87 as actual native building block, not novelty claim for smart wallets. |
| Market fit | Concrete wallet/fintech migration job, roadmap timing, competitive comparison, tester feedback and integration guide. |
| Code quality | Minimal threat-model-driven contract, exact authorization encoding and context checks, pinned dependencies, tests, CI, open architecture docs and clear limitations. |

---

## 16. Nine-day implementation schedule (Qatar date)

### Phase 0 / Dec 20: prove the hard part TODAY
- Read CAP-87 and current official ML-DSA-account example; install/pin compatible SDK/CLI, verify Testnet P30.
- Get real ML-DSA key/signature interop; deploy tiny custom account with actual `__check_auth`, fund via native SAC and spend with valid signature.
- Measure XDR size, simulate 44 and 65, estimate 65->44 rotation with candidate PoP; if possible test a hybrid entry. Write `STATUS.md` with actual tx/contract IDs.
- **Gate:** if no real PQ authorization, stop UI work and fix crypto/auth integration. If 65 resource concerns, prefer 44 with measured rationale. If 44/65 rotation can't fit, try staged PoP or single-set distinct-key rotation as specified. If hybrid unavailable, remove from MVP not pretend.

### Dec 21: contract and adversarial authorization
- Implement typed immutable policy, exact digest encoding, strict auth contexts, constructor, storage/TTL, error cases.
- Verify direct SAC spend and no bypass. Add unit and integration tests including adversarial context / nonce / signature mismatch.

### Dec 22: transition
- Implement candidate proof, old-policy-gated rotation, epoch checks, events.
- End-to-end test before and after on real Testnet; prove old-key fresh auth fails, successor succeeds, balance and address continuity.

### Dec 23: SDK + CLI
- Stabilize signer API, preflight, auth entry construction, network config, actual transaction status, inspector and one-command E2E demo.
- Export evidence manifest. Pin deps and produce deployment script. Try fresh clone.

### Dec 24: web onboard and inspect
- Build account diagnostics, key generation, validated backup/import or explicit safe CLI-backed flow, deploy and owner-approved native SAC deposit.
- Wallet connection and explicit transaction previews. Account display with confirmed balances.

### Dec 25: web transfer / Transition Lab
- Hook up live SDK; show actual confirmed transfers, rotation workflow and failure matrix.
- Implement stale policy/refetch and error UX. No fake chain info; if old secret not in browser session, run rejection rehearsal in CLI and import verified evidence rather than silently retain old key.

### Dec 26: benchmark and stretch
- Benchmark resource costs for supported parameters, write `BENCHMARKS.md`; add hybrid AND only if P0 done, tests pass and budget is comfortable.
- Optional OZ verifier adapter, otherwise document compatibility design. Run external tester walkthroughs.

### Dec 27: final hardening
- Full security checklist, adversarial tests, CI, fresh Testnet deployment, frontend deployment, responsive and accessibility check. Verify no secret logging. Audit docs versus actual implementation.
- Record 2–3 minute video from live testnet and collect screenshots. Update all explorer links.

### Dec 28: submit early
- Run judge command from fresh checkout. Publish public repository and deploy link; include contract IDs, successful tx hashes, report, video, docs and exact limitations.
- Target 18:00 Qatar; correct official format and current cutoff on DoraHacks. Do not wait until the final hour.

### Dec 29: contingency only
- Fix critical issues only, verify submission received; preserve original evidence. No late scope expansion.

**Cut order:** dashboards/visual flourishes → hybrid → optional 87/44 parameter comparison → OZ integration adapter → wallet integrations beyond one → live explorer history. Preserve real PQ auth, deposit, key replacement, negative auth evidence, same C-account, transparent limitations, tests and reproducibility. If browser signer is unresolved, deliver actual CLI and backed web inspector/evidence rather than compromised key handling.

---

## 17. Post-hackathon roadmap (not part of MVP)

- Stage 2 migration adapter: when actually activated and SDKs available, support classic account signer addition and in-place retirement with exact native operation support. Retain same scan/evidence pipeline.
- Independent algorithm diversity: evaluate SLH-DSA or other standards only after native or resource-feasible reviewed verifier support. Measure resource costs, not claim implementation.
- Formalized recovery and key loss mechanism with pre-registered alternative signer / hash-based research, explicit threats and security review.
- External verifier adapter for maintained audited smart-account library, safe upgrade integration, account discovery and operational monitoring. Expand token assets after issuer/authorization analysis.
- Production prerequisites: independent audit, secure signer hardware/KMS integration, browser threat review, formalized backup/recovery UX, operational monitoring and supported deployment policy. No mainnet custody until those gates are met.

---

## 18. Deliverables and judge checklist

- [ ] Public Git repository with MIT/Apache-2.0-compatible licensing as applicable and upstream attribution.
- [ ] Live Testnet web app with clear test-only badge and limitations.
- [ ] Current compiled source contract, deployment manifest, code hash, actual C-address, deploy/transfer/rotation tx IDs with real explorer links.
- [ ] One-command documented E2E reproduction, fresh clone verification and no hidden environment secrets.
- [ ] `README.md`: one-sentence product, actual capabilities, architecture, install/build/test/demo commands, documented network config, actual contract references, limitations.
- [ ] `docs/SECURITY.md` and threat model, signature-format test vectors, rejected auth cases, exact upstream dependency versions.
- [ ] `docs/BENCHMARKS.md` with measured results, limits and methodology, not fictional numbers.
- [ ] `docs/INTEGRATION.md`: minimal SDK example, custom auth signing flow, future adapters.
- [ ] Real JSON evidence report and readable transition summary, verified receipt links and labeled negative simulations.
- [ ] 2–3 minute video, actual live workflow and rejection, clearly distinguish any simulation from submitted transaction.
- [ ] Hackathon submission fields and deadline checked directly. External feedback documented honestly.
- [ ] `STATUS.md` with actual implementation status and any scope cuts; no P1 feature advertised unless implemented/tested.

### Proposed submission copy (adapt once functionality is real)

**Short:** QShield helps Stellar teams rehearse and execute a post-quantum authorization transition, with on-chain account continuity and evidence that retired keys cannot authorize new spending.

**Long:** Stellar Protocol 30 introduced post-quantum signature verification for Soroban accounts. But signature support is only one piece of operational readiness. QShield brings account inspection, owner-authorized test asset migration, proof-of-possession-checked key replacement and verifiable transition evidence into one open-source toolkit. The product uses CAP-87 ML-DSA host functions, Soroban custom authorization and the Stellar Asset Contract for actual transfers. Teams can reproduce the flow, inspect resource costs, verify the same smart account survives a key change and test whether the retired key is rejected. This prototype addresses contract-level authorization today while remaining useful when native post-quantum classic-account signing arrives.

### Suggested demo script
- 0:00–0:20: today's transition gap; existing wallet, PQ smart account, explicit distinction between account and network authorization.
- 0:20–0:45: inspect G-account, show actual migration receipt and funded C-account.
- 0:45–1:05: native ML-DSA spend succeeds; show receipt.
- 1:05–1:45: successor proof, old-policy approval and real rotation. Show same C-ID, changed fingerprint, incremented epoch and identical balance at transition.
- 1:45–2:10: old key signs a fresh valid-looking transfer; RPC rejects. New key succeeds. Show source (simulation vs transaction).
- 2:10–2:40: resource comparison, evidence manifest, open-source SDK, future Stage 2 and limits.
- Close: "Don't just enable another signature. Prove the authorization transition works."

---

## 19. Final go/no-go

**Go** if CAP-87 interop, native SAC funding, current-policy-authorized key transition and negative authorization proof work on real Testnet and are reproducible.

**No-go for the full claim** if the project cannot execute real PQ authorization or replace the active key securely. Ship a truthful narrow integration prototype instead of a misleading "quantum-ready wallet." If only one parameter set works, describe key agility, not arbitrary cryptographic agility. If hybrid only has mock tests, do not market it. If the code is unaudited (as expected), label it so.

**Engineering principle:** Stellar already supplies the cryptographic primitive. QShield's contribution is the observable, repeatable operational transition around that primitive — with explicit authorization, safe state changes, and evidence that can be independently checked.

