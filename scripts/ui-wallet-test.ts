import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {build} from 'esbuild';
import {chromium,type BrowserContext,type Page} from '@playwright/test';
import {Keypair,Networks,Transaction,TransactionBuilder} from '@stellar/stellar-sdk';

const base=process.env.QSHIELD_TEST_URL??'http://localhost:3000';
if (new URL(base).hostname!=='localhost') throw Error('Use a local production build for this test');
const source=Keypair.random();
const funding=await fetch(`https://friendbot.stellar.org/?addr=${source.publicKey()}`);
if (!funding.ok) throw Error('Friendbot failed for the disposable browser test identity');

const bundle=await build({
  bundle:true,format:'esm',write:false,
  stdin:{contents:(await readFile('apps/web/wallet.ts','utf8')).replace(
    'wallet=await connect();',
    'wallet={address:await globalThis.qshieldFixtureAddress(),sign:globalThis.qshieldFixtureSign};',
  ),resolveDir:'apps/web',loader:'ts'},
});
const browser=await chromium.launch({headless:true,...(process.env.QSHIELD_BROWSER_PATH?{executablePath:process.env.QSHIELD_BROWSER_PATH}:{})});
const receipts:{action:string;hash:string}[]=[];
const password='browser fixture test passphrase';
const verified=new Set<string>();
const sensitiveValues=new Set([password,'incorrect fixture passphrase',source.secret()]);
const leakedRequests:string[]=[];
let declineNextEnvelope=false;
async function fixturePage(context: BrowserContext) {
  await context.exposeFunction('qshieldFixtureAddress',()=>source.publicKey());
  await context.exposeFunction('qshieldFixtureSign',(envelope:string)=>{
    const tx=TransactionBuilder.fromXDR(envelope,Networks.TESTNET);
    if (!(tx instanceof Transaction) || tx.source!==source.publicKey() || tx.operations.length!==1) throw Error('Unexpected Testnet fixture envelope');
    if (declineNextEnvelope) {declineNextEnvelope=false;throw Error('Test wallet declined envelope');}
    tx.sign(source);
    return tx.toXDR();
  });
  await context.route(base+'/wallet.js',route=>route.fulfill({contentType:'text/javascript',body:bundle.outputFiles[0].text}));
  const page=await context.newPage();
  page.on('request',request=>{
    const content=`${request.url()}\n${request.postData()??''}`;
    if ([...sensitiveValues].some(value=>content.includes(value))) leakedRequests.push(new URL(request.url()).origin);
  });
  const walletLoaded=page.waitForResponse(base+'/wallet.js');
  await page.goto(base+'/app/manage');
  await walletLoaded;
  await page.getByRole('button',{name:'Connect Freighter'}).click();
  await page.locator('#wallet-status').getByText('Connected on Testnet:',{exact:false}).waitFor();
  return page;
}
async function createBackup(page:Page,kind:'initial'|'successor') {
  const initial=kind==='initial';
  await page.locator(initial?'#wallet-parameter':'#wallet-next-parameter').selectOption(initial?'ML-DSA-44':'ML-DSA-87');
  await page.locator(initial?'#wallet-password':'#wallet-next-password').fill(password);
  const pending=page.waitForEvent('download');
  await page.getByRole('button',{name:`Generate ${kind} backup`}).click();
  const download=await pending;
  const path=await download.path();
  if (!path) throw Error('Encrypted backup download missing');
  // Keep only the encrypted bytes in memory so closing a browser context cannot remove the fixture.
  const buffer=await readFile(path);
  sensitiveValues.add(buffer.toString('utf8').trim());
  return {name:download.suggestedFilename(),mimeType:'application/json',buffer};
}
async function approveReviews(page:Page,action:string,intent:string,reviews=1) {
  await page.getByRole('button',{name:`Review ${action}`,exact:true}).click();
  for (let index=0;index<reviews;index++) {
    const dialog=page.locator('#wallet-review');
    await dialog.waitFor({timeout:30000});
    if (!(await dialog.locator('#wallet-source').textContent())?.includes(source.publicKey())) throw Error('Wrong fee source in preview');
    if (!(await dialog.locator('#wallet-intent').textContent())?.includes(intent)) throw Error(`Wrong ${action} intent in preview`);
    if (index===reviews-1 && !/^[a-f0-9]{64}$/.test((await dialog.locator('#wallet-hash').textContent())??'')) throw Error('Missing final reviewed transaction hash');
    await dialog.getByRole('button',{name:'Approve'}).click();
    await dialog.waitFor({state:'hidden'});
  }
}
async function confirm(page:Page,action:string,intent:string,reviews=1) {
  await approveReviews(page,action,intent,reviews);
  const status=page.locator('#wallet-status');
  await status.getByText('Transaction success at ledger',{exact:false}).waitFor({timeout:75000}).catch(async error=>{
    throw Error(`${action}: ${await status.textContent()}`,{cause:error});
  });
  const href=await page.locator('#wallet-receipt').getAttribute('href');
  if (!href || !/\/[0-9a-f]{64}$/.test(href)) throw Error('Confirmed transaction link unavailable');
  receipts.push({action,hash:href.split('/').at(-1)!});
}
async function useBackup(page:Page, backup:Awaited<ReturnType<typeof createBackup>>) {
  await page.locator('#wallet-backup').setInputFiles(backup);
  await page.locator('#wallet-password').fill(password);
}
let account:string|undefined;
await mkdir('reports',{recursive:true});
try {
  const first=await browser.newContext({viewport:{width:390,height:844}});
  let page=await fixturePage(first);
  const initial=await createBackup(page,'initial');
  account=await page.locator('#wallet-account').inputValue();
  await first.close();
  const second=await browser.newContext({viewport:{width:390,height:844}});
  page=await fixturePage(second);
  await useBackup(page,initial);
  await page.locator('#wallet-password').fill('incorrect fixture passphrase');
  await page.getByRole('button',{name:'Review deployment',exact:true}).click();
  await page.locator('#wallet-status').getByText(/password|decrypt|authenticate/i).waitFor();
  if (await page.locator('#wallet-review').isVisible()) throw Error('Wrong password reached approval');
  verified.add('wrong backup password rejected before wallet approval');
  await useBackup(page,initial);
  const deployIntent=`Deploy ${account} with ML-DSA-44`;
  declineNextEnvelope=true;
  await approveReviews(page,'deployment',deployIntent);
  await page.locator('#wallet-status').getByText('Test wallet declined envelope',{exact:false}).waitFor();
  await page.getByRole('button',{name:'Check pending transaction'}).click();
  await page.locator('#wallet-status').getByText('No pending transaction saved in this browser').waitFor();
  verified.add('test envelope refusal produced no pending transaction');
  await useBackup(page,initial);
  await confirm(page,'deployment',deployIntent);
  verified.add('deployed using encrypted backup in a fresh browser context');
  await useBackup(page,initial);
  await page.locator('#wallet-amount').fill('1');
  await confirm(page,'deposit',`Deposit 10000000 stroops to ${account}`);
  await useBackup(page,initial);
  await page.locator('#wallet-amount').fill('0.01');
  await page.locator('#wallet-recipient').fill(source.publicKey());
  const spendIntent=`Spend 100000 stroops from ${account} to ${source.publicKey()}`;
  await confirm(page,'spend',spendIntent,2);
  const successor=await createBackup(page,'successor');
  await useBackup(page,initial);
  await page.locator('#wallet-next-backup').setInputFiles(successor);
  await page.locator('#wallet-next-password').fill(password);
  await confirm(page,'rotation',`Rotate ${account} from epoch 0 to the ML-DSA-87 key with fingerprint`,2);
  await second.close();
  const third=await browser.newContext();
  page=await fixturePage(third);
  await useBackup(page,initial);
  await page.locator('#wallet-amount').fill('0.01');
  await page.locator('#wallet-recipient').fill(source.publicKey());
  await page.getByRole('button',{name:'Review spend',exact:true}).click();
  await page.locator('#wallet-status').getByText('Backup does not match the current on-chain key').waitFor();
  verified.add('retired backup blocked before browser authorization');
  await useBackup(page,successor);
  await confirm(page,'spend',spendIntent,2);
  verified.add('successor backup restored and authorized a spend in a fresh browser context');
  if (await page.locator('#wallet-account').inputValue()!==account) throw Error('Account identity changed');
  verified.add('contract identity unchanged after rotation');
  if (leakedRequests.length) throw Error(`Fixture private values appeared in requests to ${[...new Set(leakedRequests)].join(', ')}`);
  verified.add('checked preview amounts, destinations, rotation policy and final transaction hash');
  verified.add('fixture passwords, backup files and outer secret absent from browser request URLs and bodies');
} finally {
  await browser.close();
  await writeFile(process.env.QSHIELD_BROWSER_REPORT_PATH??'reports/browser-wallet-fixture.json',JSON.stringify({
    network:'TESTNET',transport:'Real Stellar RPC and confirmed transactions',account,feeSource:source.publicKey(),
    wallet:'Test-only outer-envelope signer substituted in the test bundle. Freighter extension approval is not exercised.',
    receipts,verified:[...verified],
  },null,2)+'\n');
}
console.log(`Browser wallet workflow confirmed ${receipts.length} Testnet transactions.`);
