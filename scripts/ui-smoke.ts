import {chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
const browser=await chromium.launch({headless:true,...(process.env.QSHIELD_BROWSER_PATH?{executablePath:process.env.QSHIELD_BROWSER_PATH}:{})});
await mkdir('output/ui',{recursive:true});
const results:string[]=[];
const check=(ok:boolean,message:string)=>{if(!ok)throw Error(message);results.push(message);};
const base=process.env.QSHIELD_TEST_URL||'http://localhost:3000';
try{
 const page=await browser.newPage();const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base);await page.getByText('Actual CLI rehearsal.',{exact:false}).waitFor();await page.evaluate(()=>document.fonts.ready);
 const account=await page.request.get(base+'/api/report').then(r=>r.json()).then(r=>r.account);
 const diagram=page.getByRole('region',{name:'Illustrative authorization flow'});
 await diagram.getByRole('button',{name:'Contract policy'}).click();
 check(await diagram.getByText('ML-DSA / CONTRACT').isVisible(),'Simulator switches to contract policy');
 await diagram.getByRole('button',{name:'Play flow'}).click();
 await diagram.getByText('SUCCESSOR / POLICY').waitFor();
 check(true,'Simulator replays the complete authorization flow');
 await page.getByRole('button',{name:'Envelope',exact:true}).click();
 check(await page.getByText('Unsigned envelope bytes', {exact:false}).isVisible(),'Benchmark metric switches to envelope size');
 check(await page.locator('[data-bars] meter').count()===3,'Benchmark includes three observed parameter sets');
 await page.emulateMedia({reducedMotion:'reduce'});
 await diagram.getByRole('button',{name:'Classical signer'}).click();
 check(await diagram.getByText('ED25519 / SOURCE').isVisible(),'Reduced-motion simulator still changes states');
 await page.emulateMedia({reducedMotion:'no-preference'});

 for(const width of [1440,768,390,320]){
 await page.setViewportSize({width,height:1000});
 for(const [path,name] of [['/','landing'],['/app','overview'],['/app/lab','lab'],['/app/inspect','inspect'],['/app/create','create'],['/app/manage','wallet'],[`/app/account/${account}`,'account'],[`/app/account/${account}/transition`,'transition'],[`/app/account/${account}/evidence`,'evidence'],['/docs','docs'],['/security','security']]){
 await page.goto(base+path);await page.locator('h1').waitFor();await page.waitForLoadState('networkidle');
 check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`${name} fits ${width}px`);
 if((width===1440||width===768||width===390)&&['landing','transition','overview','inspect','lab'].includes(name))await page.screenshot({path:`output/ui/${name}-${width}.png`,fullPage:true});
 }
 }
 await page.setViewportSize({width:390,height:844});
 await page.goto(base+'/app/lab');
 await page.locator('[data-lab-plot]').getByRole('button',{name:/Ed25519/}).click();
 check(await page.locator('[data-lab-focus]').getByRole('heading',{name:'Ed25519'}).isVisible(),'Lab selects the local Ed25519 baseline');
 await page.getByRole('button',{name:'Confirmed Testnet'}).click();
 check(await page.locator('[data-lab-plot] meter').count()===5,'Network chart includes three ML-DSA and two hybrid spends');
 check(!await page.locator('[data-lab-plot]').getByRole('button',{name:/Ed25519/}).count(),'Local classical baseline is excluded from the network chart');
 await page.getByRole('button',{name:'Ed25519 verified'}).click();
 check(await page.getByText('Signature missing · policy rejects').isVisible(),'Hybrid illustration rejects a missing signer');
 await page.getByRole('heading',{name:'Recorded Testnet result'}).waitFor();
 check(await page.getByRole('link',{name:/Open confirmed hybrid spend/}).isVisible(),'Hybrid evidence links a confirmed spend');
 await page.goto(base+'/app/transition');
 await page.getByRole('button',{name:'Replay recorded rotation'}).click();
 await page.locator('[data-replay-status]').getByText('Successor spend confirmed',{exact:false}).waitFor();
 check(true,'Transition Lab replays the recorded successor confirmation');
 await page.goto(base+'/app');
 await page.locator('[data-receipt="2"]').click();
 check(await page.locator('[data-receipt-detail]').getByText('Deposit test XLM').isVisible(),'Ledger timeline selects the confirmed deposit');
 await page.getByRole('button',{name:'Read live balance'}).click();
 await page.locator('[data-live-status]').getByText('XLM at ledger',{exact:false}).waitFor({timeout:25000});
 check(true,'Balance instrument re-queries Testnet');

 const trigger=page.getByRole('button',{name:'Open workspace navigation'});await trigger.click();await page.getByRole('dialog').waitFor();
 for(let i=0;i<12;i++){await page.keyboard.press('Tab');check(await page.getByRole('dialog').evaluate(el=>el.contains(document.activeElement)),'Drawer traps keyboard focus '+i);}
 await page.keyboard.press('Escape');check(!(await page.getByRole('dialog').isVisible()),'Escape closes drawer');check(await trigger.evaluate(el=>el===document.activeElement),'Drawer restores focus');
 await trigger.click();await page.getByRole('dialog').getByRole('link',{name:'Inspect account',exact:true}).click();await page.getByRole('heading',{name:'Inspect an account.',exact:true}).waitFor();check(!await page.getByRole('dialog').isVisible(),'Drawer navigation closes drawer');
 await page.getByLabel('Public Stellar address').fill('invalid');await page.getByRole('button',{name:'Inspect account',exact:true}).click();await page.locator('#address-error').getByText('Enter a 56-character',{exact:false}).waitFor();check(await page.getByLabel('Public Stellar address').inputValue()==='invalid','Invalid input is retained with inline error');
 const report=await page.request.get(base+'/api/report').then(r=>r.json());await page.getByLabel('Public Stellar address').fill(report.feeSource);await page.getByRole('button',{name:'Inspect account',exact:true}).click();await page.getByRole('heading',{name:'Classical signer present'}).waitFor({timeout:25000});check(true,'Live Testnet inspection succeeds');
 check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Populated inspector fits mobile viewport');
 await page.screenshot({path:'output/ui/inspection-result-390.png',fullPage:true});
 await page.setViewportSize({width:320,height:900});check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Populated inspector fits 320px');
 await page.setViewportSize({width:390,height:844});
 await page.context().grantPermissions(['clipboard-read','clipboard-write']);await page.getByRole('button',{name:'Copy full inspected address'}).click();check((await page.evaluate(()=>navigator.clipboard.readText()))===report.feeSource,'Address copy preserves exact full value');
 await page.getByLabel('Public Stellar address').fill(account);
 await page.getByRole('button',{name:'Inspect account',exact:true}).click();
 await page.getByRole('heading',{name:'Verified QShield executable and policy'}).waitFor({timeout:25000});
 check(true,'Browser reads verified live QShield contract state');
 await page.getByRole('heading',{name:'Signer fingerprint'}).waitFor();
 check(true,'Verified contract displays a signer fingerprint');
 await page.getByLabel('Public Stellar address').fill(report.asset);
 await page.getByRole('button',{name:'Inspect account',exact:true}).click();
 await page.getByRole('heading',{name:'Unknown contract authorization'}).waitFor({timeout:25000});
 check(!(await page.getByRole('link',{name:'Open Testnet wallet'}).count()),'Unknown contract has no verified-wallet action');
 const walletPage=await browser.newPage();
 let releaseBundle!:()=>void;
 const bundleGate=new Promise<void>(resolve=>{releaseBundle=resolve;});
 await walletPage.route('**/wallet.js',async route=>{await bundleGate;await route.continue();});
 await walletPage.goto(base+'/app/manage',{waitUntil:'domcontentloaded'});
 const connect=walletPage.getByRole('button',{name:'Connect Freighter'});
 await connect.waitFor();
 check(await connect.isDisabled(),'Wallet controls stay disabled while the signing module loads');
 releaseBundle();
 await connect.click();
 await walletPage.getByRole('status').filter({hasText:'Install or unlock Freighter'}).waitFor({timeout:15000});
 await walletPage.close();
 check(true,'Wallet module reports missing extension');
 await page.goto(base+`/app/account/${account}/evidence`);await page.getByRole('button',{name:'Recheck Testnet receipts'}).click();await page.getByText('6 of 6 receipts matched.',{exact:false}).waitFor({timeout:45000});check(true,'Browser evidence action rechecks six live receipts');const downloadPromise=page.waitForEvent('download');await page.getByRole('link',{name:'Download JSON'}).click();const dl=await downloadPromise;check(dl.suggestedFilename()==='qshield-transition.json','Evidence JSON download works');
 const explorerLinks=await page.getByRole('link',{name:'Explorer',exact:true}).evaluateAll(links=>links.map(link=>link.getAttribute('href')));
 check(explorerLinks.length===6&&report.transactions.every((tx:{explorer:string})=>explorerLinks.includes(tx.explorer)),'Evidence row explorer links match all six recorded transactions');
 const archived='CBWGPFXXI2LXQJYVZDH4SUDZSZZL6544ZHACF7QRDXZBFZUDTE3WDOJN';
 await page.goto(base+`/app/account/${archived}/evidence`);
 await page.getByRole('link',{name:'Download JSON'}).waitFor();
 check((await page.getByRole('link',{name:'Download JSON'}).getAttribute('href'))?.includes(archived)===true,'Historical account URL preserves its own downloadable report');
 await page.goto(base+'/missing-page');check(await page.getByRole('heading',{name:'This page isn’t here.'}).isVisible(),'Designed 404 renders');check((await page.request.get(base+'/missing-page')).status()===404,'Unknown routes return HTTP 404');
 for(const [path,label] of [['/docs','Architecture showing local contract signing'],['/docs?section=architecture','Spend authorization sequence']]){
   await page.goto(base+path);
   const diagram=page.getByRole('img',{name:new RegExp(label)});
   await diagram.waitFor();
   await diagram.evaluate(img=>(img as HTMLImageElement).decode());
   check(await diagram.evaluate(img=>(img as HTMLImageElement).naturalWidth>0),`${label} renders as an image`);
   check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Documentation diagram stays within mobile layout');
 }
 await page.route('**/api/report',r=>r.fulfill({status:404,contentType:'application/json',body:'{"error":"No report"}'}));await page.goto(base+'/app');await page.getByRole('heading',{name:'Choose an account for Overview.'}).waitFor();check(true,'Missing report renders purposeful empty state');await page.unroute('**/api/report');
 await page.setViewportSize({width:720,height:500});await page.goto(base);await page.waitForLoadState('networkidle');check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Layout reflows at 200%-equivalent desktop viewport');
 check(errors.length===0,'No browser JavaScript errors');
 await writeFile('output/ui/smoke-results.json',JSON.stringify({passed:results.length,checks:results},null,2));console.log(results.join('\n'));console.log(`Passed ${results.length} checks.`);
}finally{await browser.close();}
