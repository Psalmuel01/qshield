import {readFile} from 'node:fs/promises';
import {verifyEvidence} from '../packages/sdk/src/evidence.ts';
const [path='reports/hardened-run.json',trustedHash]=process.argv.slice(2);
if (!trustedHash) throw Error('Usage: npm run verify:evidence -- REPORT_PATH TRUSTED_WASM_SHA256');
const result=await verifyEvidence(JSON.parse(await readFile(path,'utf8')),trustedHash);
console.log(JSON.stringify(result,null,2));
if ([...result.receipts,...result.supplementalReceipts].some(receipt=>receipt.verification!=='verified') || result.currentState.verification!=='observed') process.exitCode=1;
