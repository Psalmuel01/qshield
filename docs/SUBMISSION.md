# QShield submission packet

**Project name** QShield  
**Network** Stellar Testnet  
**Source** https://github.com/Psalmuel01/qshield  
**Hosted frontend** Add the replacement public URL after the health, wallet and evidence checks pass. The previous Railway URL is offline.

**Release source** https://github.com/Psalmuel01/qshield/tree/release/competitive

## Submission checklist

- [ ] Open the official DoraHacks event while signed in. Confirm the **Submit BUIDL** form is accepting entries and verify its cutoff and required fields. A reported extension lists January 1, 2027 at 17:00 UTC (20:00 in Qatar).
- [ ] Verify the production HTTPS URL in a signed-out browser and on mobile. Open Transition Lab, Cryptography Lab, the wallet, and the evidence download. Submit only a URL that judges can open without an account.
- [ ] In desktop Freighter on Testnet, approve site access and the five transaction envelopes. Record the contract address and transaction links. Restore the successor’s encrypted backup in a fresh browser session and confirm it can spend. See [Freighter walkthrough](FREIGHTER.md).
- [ ] Rerun the Testnet rehearsal and verify the current receipts. Link the spend before rotation, rotation, and successor spend. Pair the retired-key RPC rejection with the valid successor spend and label the rejection as an RPC simulation.
- [ ] Verify public source, license, pinned revision, reproducibility commands, threat model and scope in a signed-out window. Record any open PRD acceptance gates in `STATUS.md`.
- [ ] Record and upload the 2–3 minute walkthrough below. Confirm it plays while signed out. Use the existing silent clip as a fallback only if the portal accepts it.
- [ ] Enter the project name, team details, description, source, demo URL, video and on-chain references in the fields the portal exposes. Submit early and save the submission confirmation and public BUIDL link.

## YouTube walkthrough

**Title** QShield on Stellar Testnet | Rotate a post-quantum key without moving the account

| Time | Show | Say |
|---|---|---|
| 0:00–0:15 | Transition Lab and the public contract address | “Can a Stellar smart account replace its signing key without migrating the account again? QShield makes that transition reproducible and verifiable.” |
| 0:15–0:45 | Funded account, Freighter approval and confirmed pre-rotation spend | “Freighter signs the outer Testnet transaction. QShield authorizes the smart-account spend locally with ML-DSA.” |
| 0:45–1:25 | Rotation confirmation, same contract address and balance, epoch 0 → 1 | “The current policy approves the change. The successor proves possession. The account address and balance stay the same during rotation.” |
| 1:25–1:55 | Fresh retired-key RPC rejection beside the successor’s confirmed spend | “The retired key fails on a fresh authorization request. The successor signs and spends from the same account.” |
| 1:55–2:25 | Evidence verification, explorer and Cryptography Lab | “These are the Testnet receipts. The lab separates local timings from on-chain resource measurements. The report and open-source SDK let you reproduce the transition.” |

Record with a disposable Testnet account. Keep password entry, backups, and extension recovery material out of frame. Cut ledger wait time after preserving the approval and confirmed result. Put the public demo, pinned source revision and explorer links in the description.

## Project description

QShield gives Stellar wallet and treasury teams a way to rehearse a post-quantum key rotation and prove it worked. Move test XLM into a Soroban smart account, spend with a native ML-DSA signature, then replace the signing key while preserving the account address and its balance at rotation. The evidence pairs a fresh retired-key rejection with a confirmed successor spend. The open-source SDK reproduces the flow, and Cryptography Lab shows the measured tradeoffs across ML-DSA-44, ML-DSA-65 and ML-DSA-87.

The standalone hybrid reference requires Ed25519 and ML-DSA together for every authorized spend and rotation. Both successor keys must prove possession. The main browser wallet uses the independently deployed ML-DSA-only release.

## Judge walkthrough

1. Open the landing page and play the illustrative authorization sequence.
2. Open Transition Lab and replay the recorded key rotation. Compare the address and balance before and after, then open the successor spend receipt.
3. In Cryptography Lab, switch between local timings and confirmed Testnet resource measurements. Switch one signature off in the illustrative AND diagram and open the separate confirmed hybrid receipt.
4. In Evidence, verify the recorded transaction receipts against Stellar RPC.
5. To recreate a personal browser run, follow [Freighter approvals](FREIGHTER.md). To reproduce without the extension, use the test commands in [Integration](INTEGRATION.md).

## Public verification targets

- Current ML-DSA-only rehearsal: `CBWGPFXXI2LXQJYVZDH4SUDZSZZL6544ZHACF7QRDXZBFZUDTE3WDOJN`
- Confirmed pre-rotation spend: https://stellar.expert/explorer/testnet/tx/cd5cca3f20050ef60f421041a4aa89fffb4e5b96df013d88630f6f8028620327
- Confirmed rotation: https://stellar.expert/explorer/testnet/tx/6522f8ef8b45ece7460b6aaa63dbbb94d2e39f99f2ed55c9b03d633bac7e619a
- Confirmed successor spend: https://stellar.expert/explorer/testnet/tx/ce5de9507c4ca9d76afbb24aad53af77230f6462c641eb5ec76f013ea41aea57
- Hybrid contract: `CDEGEN6CM64KCOJ7VRA3LT25PYND7UFSRNDFQEJKGUZ5AEBVBNALS7WW`
- Hybrid successor spend: https://stellar.expert/explorer/testnet/tx/77b760b60137799af6325541cb3632463ef706e6ab81f0a4ae1b5ddc282b6a3a
- Dropped-response recovery receipt: https://stellar.expert/explorer/testnet/tx/d261d0b6833648917d80235e77034911b45eefca424b21ce7bc05b6397fd1496

The project is unaudited. Wallet fixture runs use a disposable outer-envelope signer. A real Freighter session requires operator approvals and is reported separately. Testnet history retention and resets can make older receipts unavailable. A 28-second silent walkthrough covers the illustrative authorization flow, recorded transition, measurement tabs, hybrid policy diagram and live receipt recheck. It does not show real extension approvals. No submission has been sent.

Event listing: https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail
