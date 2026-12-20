# Real Freighter approval walkthrough

Use a desktop browser with the Stellar wallet extension installed. Some versions use the Varial name. Select **Testnet** in the extension and use a disposable funded Testnet account for this rehearsal. Never share a secret key, seed phrase, password or decrypted backup. Use the exact QShield origin you intend to test because the extension authorizes each origin separately.

| Operation | QShield steps | Manual extension action |
|---|---|---|
| Connect | Open **Testnet wallet**, then **Connect Freighter**. Verify the displayed public G-address. | Approve site access if prompted. Previously approved origins may connect without a prompt. |
| Create and test backup | Select ML-DSA-44, generate an initial backup and save the encrypted file. Reload or use a fresh browser context, reconnect the same fee source and import the file with its password. | No wallet approval for key generation or backup import. A fresh context may request site access. |
| Deploy | Review the predicted contract and Testnet transaction. Approve the QShield review dialog. | Approve the outer **deployment** transaction. Wait for the confirmed receipt before funding. |
| Fund | Enter 1 XLM and choose **Review deposit**. Compare the sender, destination and amount. | Approve the outer **deposit** transaction. |
| Spend | Enter the Testnet G-address as recipient and a smaller amount, such as 0.01 XLM. Approve the QShield authorization and final transaction reviews. | Approve the outer **spend** transaction. The ML-DSA signature is produced locally by QShield using the unlocked backup. |
| Rotate | Generate and save a successor backup, select both backups and unlock them. Review the epoch transition and successor fingerprint. | Approve the outer **rotation** transaction. Keep both backups until confirmation. |
| Verify and spend again | Reconnect and open the successor backup in a fresh context. Verify the unchanged contract ID and incremented epoch. Attempt the same review with the retired backup to confirm it is blocked, then use the successor backup to spend. | Approve the outer **successor spend** transaction. A retired-backup rejection should produce no request to sign. |

Record the public contract ID and explorer URLs for the five confirmed transactions. The browser fixture in this repository already produced the same sequence with a disposable outer signer, but the fixture does not prove that the extension approved transactions. Hybrid is a separate on-chain and CLI reference and is not selected by this browser walkthrough.
