# QShield · Stellar Testnet judge walkthrough

[Public source on main](https://github.com/Psalmuel01/qshield) · [Live app](https://qshield-beta.vercel.app) · [Transition Lab](https://qshield-beta.vercel.app/app/transition) · [Evidence](https://qshield-beta.vercel.app/app/evidence) · [Existing demo video](https://www.youtube.com/watch?v=wPDmWEnJtg8)

## Problem and project description

Stellar wallet and treasury teams need to change a signing key without moving an account again, and they need evidence that the old key can no longer spend. QShield is open-source post-quantum transition infrastructure. It gives operators a workflow to fund a Stellar smart account, spend with a verified ML-DSA key, replace that key under the current policy, and verify the handoff on-chain.

Stellar CAP-87 supplies native ML-DSA verification. QShield adds the operational transition around it: account-bound proof of possession before funding and rotation, exact transaction-intent checks, encrypted local backups, and an evidence report that distinguishes a rejected simulation from a confirmed transaction. Operators can rotate among ML-DSA-44, 65 and 87. A separate Testnet reference requires Ed25519 and ML-DSA together for both spending and rotation.

## Reproduce the judge walkthrough

1. Open [Transition Lab](https://qshield-beta.vercel.app/app/transition) without a wallet. Replay the milestones, look at the unchanged `C…` address and balance, and compare the before/after fingerprints and epochs.
2. Open [Evidence](https://qshield-beta.vercel.app/app/evidence), click **Recheck Testnet receipts**, and download the JSON. Open the explorer receipts below. The retired-key check was a real enforced RPC simulation and was never broadcast.
3. In [Cryptography Lab](https://qshield-beta.vercel.app/app/lab), compare local timings and confirmed Testnet envelope budgets. The AND diagram is illustrative. The hybrid receipts below are ledger results.
4. Reproduce using [the pinned quick start](../README.md#try-it) and [Testnet commands](INTEGRATION.md). The [architecture and authorization flow](ARCHITECTURE.md) show the split between Freighter and the account policy.

| Evidence | Standard | Standalone hybrid |
|---|---|---|
| Account | [CBQR2…HBST](https://stellar.expert/explorer/testnet/contract/CBQR2ISSQWTTL4MPCFUFGSI5SWCUKVNUMB5P3CKTA43FMSTDJBLHNBST) | [CDKTN…36OK](https://stellar.expert/explorer/testnet/contract/CDKTNPZJLZ4LYUHEDRX34RWBPCYTAPDBVVOULLAKFW7R3OHFQVIE36OK) |
| Rotation | [Ledger 6559901](https://stellar.expert/explorer/testnet/tx/6c02c221d68efacba40ce1fd14d56929107424a7e84ac78906b118140049b03c) | [Ledger 6559998](https://stellar.expert/explorer/testnet/tx/5d83563a919665f8ccb80b8b01543b129249ca541855250de1fd9d5a63e930de) |
| Successor spend | [Ledger 6559904](https://stellar.expert/explorer/testnet/tx/ae897ea5fa1e27022ca190aed448dfa210f3b6769c04c2f24d3e9a095b2711f1) | [Ledger 6560000](https://stellar.expert/explorer/testnet/tx/ca220cad1a921cbb33b021836ca3cfe1cfa5029acd79942d04c374487d667a5b) |
| Independently rechecked receipts | [Standard verification](../reports/verification-release-standard.json) | [Hybrid verification](../reports/verification-release-hybrid.json) |

[Parameter sizes and measured fees](BENCHMARKS.md) · [Security limitations](SECURITY.md) · [Acceptance report](../STATUS.md)

## Narrated demo script · 2 minutes 25 seconds

| Time | On screen | Narration |
|---|---|---|
| 0:00–0:20 | Landing page into Transition Lab | “A wallet team can turn on a new signature scheme. The hard part is changing the key safely and showing that the previous key is really out of service. We built QShield to make that handoff repeatable on Stellar.” |
| 0:20–0:45 | Deposit and active-key spend with explorer links | “This is our Testnet run. A classic account funded the smart account with test XLM. The fee source paid for the envelope, and the contract account independently authorized this spend with its ML-DSA-44 key. You can open both receipts from the timeline.” |
| 0:45–1:20 | Rotate, point to account address, balance, fingerprints and epoch | “Watch these two rows. The current key approves the exact rotation. The proposed ML-DSA-87 key proves we hold it before the contract accepts the change. The fingerprint and policy epoch change. At that point the account address and balance stay the same.” |
| 1:20–1:45 | Retired-key rejection beside successor spend | “We made a fresh request with the old key. Stellar RPC rejected its authorization in simulation, so it was never broadcast. With the new key, the equivalent spend confirmed on-chain from the same account.” |
| 1:45–2:05 | Live evidence recheck plus the archived-code restoration receipt | “You can verify the six headline receipts here. We also rehearsed a separate recovery path for archived contract code. The ordinary operation stopped, then an explicit restore made the same trusted executable live again.” |
| 2:05–2:25 | Cryptography Lab source switch and repo | “The lab keeps local signing timings separate from what the network charged. For teams evaluating a two-key policy, the standalone hybrid contract shows Ed25519 and ML-DSA working together. The SDK and reports let you check those claims yourself.” |

The existing submitted-video asset, if used, is the 1:34 narrated recording of the earlier [January 1 rehearsal](../reports/archive/2027-01-01-hackathon.json). This longer script is for a fresh recording. QShield is an unaudited Testnet prototype. Network consensus and outer envelopes have their own security assumptions. The browser wallet uses ML-DSA-only authorization, and installed Freighter approvals are tracked in the audit. Build creation and event submission are separate platform statuses. This release pass did not submit or edit an entry. [Full Orbit event and requirements](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail)
