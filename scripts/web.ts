import type {IncomingMessage, ServerResponse} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {StrKey} from '@stellar/stellar-sdk';
import {hex} from '../packages/sdk/src/encoding.ts';
import {verifyEvidence} from '../packages/sdk/src/evidence.ts';
import {readContractExecutable,TESTNET_RELEASE,TESTNET_PREVIOUS_RELEASE} from '../packages/sdk/src/releases.ts';
import {QShieldClient} from '../packages/sdk/src/client.ts';
import {inspect} from '../packages/sdk/src/scan.ts';
const docs:Record<string,string>={readme:'README.md',security:'docs/SECURITY.md',integration:'docs/INTEGRATION.md',architecture:'docs/ARCHITECTURE.md',benchmarks:'docs/BENCHMARKS.md',freighter:'docs/FREIGHTER.md',submission:'docs/SUBMISSION.md',status:'STATUS.md',contract:'contracts/qshield-account/src/lib.rs',manifest:'deployments/testnet.json'};
const page=(path:string)=>['/','/app','/app/lab','/app/inspect','/app/create','/app/manage','/app/account','/app/transition','/app/evidence','/app/account/transition','/app/account/evidence','/docs','/security'].includes(path)||/^\/app\/account\/C[A-Z2-7]{55}(\/(transition|evidence))?$/.test(path);
const historicalReports=[
  'reports/archive/2027-01-01-hackathon.json','reports/mldsa44-to-87.json','reports/mldsa87-to-65.json',
];
async function readStandardReport(account:string|null) {
  const current=JSON.parse(await readFile('reports/latest.json','utf8'));
  if (!account||current.account===account) return current;
  if (!StrKey.isValidContract(account)) return null;
  for (const path of historicalReports) {
    const archived=await readFile(path,'utf8').then(raw=>JSON.parse(raw)).catch(()=>null);
    if (archived?.account===account) return archived;
  }
  return null;
}
async function spendBenchmarks() {
 const paths=['reports/mldsa44-to-87.json','reports/mldsa87-to-65.json','reports/latest.json'];
 const sources=await Promise.allSettled(paths.map(async path=>JSON.parse(await readFile(path,'utf8'))));
 const observations=new Map<string,{algorithm:string;hash:string;instructions:number;envelopeBytes:number;actualFeeStroops:number}>();
 for (const source of sources) {
   if (source.status!=='fulfilled') continue;
   const report=source.value;
   if (report.network!=='TESTNET'||report.wasmHash!==TESTNET_RELEASE||!report.completedAt) continue;
   for (const [index,snapshot] of [[3,report.beforeRotation],[5,report.afterRotation]] as const) {
     const algorithm=snapshot?.policy?.value?.algorithm;
     const tx=report.transactions?.[index], resource=report.resourceObservations?.[index];
     if (!/^ML-DSA-(44|65|87)$/.test(algorithm)||!tx||!resource||!(/^[a-f0-9]{64}$/.test(tx.hash))) continue;
     const row={algorithm,hash:tx.hash,instructions:Number(resource.instructions),envelopeBytes:Number(resource.envelopeBytes),actualFeeStroops:Number(tx.actualFeeStroops)};
     if ([row.instructions,row.envelopeBytes,row.actualFeeStroops].every(value=>Number.isSafeInteger(value)&&value>0)) observations.set(algorithm,row);
   }
 }
 return [...observations.values()].sort((a,b)=>a.algorithm.localeCompare(b.algorithm));
}
export async function handleRequest(req:IncomingMessage,res:ServerResponse,url=new URL(req.url??'/','http://localhost')){
 const webRoot=process.env.QSHIELD_WEB_ROOT??'apps/web';
 res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self'; script-src 'self'; connect-src 'self' https://soroban-testnet.stellar.org; img-src 'self'; font-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
 try{
 if(req.method!=='GET'){res.writeHead(405);res.end();return;}
 if(url.pathname==='/api/health'){
   res.setHeader('Content-Type','application/json');
   res.end(JSON.stringify({status:'ok',network:'TESTNET',release:TESTNET_RELEASE,revision:process.env.QSHIELD_RELEASE_REVISION}));
   return;
 }
 if(url.pathname==='/api/lab'){
   const benchmark=JSON.parse(await readFile('reports/benchmark.json','utf8'));
   const validMethods=/^(Ed25519|ML-DSA-(44|65|87))$/;
   const local=benchmark.localMeasurements.filter((row:any)=>
     validMethods.test(row.algorithm) && Number.isSafeInteger(row.signatureBytes) && Number.isSafeInteger(row.publicKeyBytes) &&
     Array.isArray(row.samples) && row.samples.every((sample:any)=>[sample.signMs,sample.verifyMs].every(value=>Number.isFinite(value)&&value>=0)));
   const hybridReport=await readFile('reports/hybrid-testnet.json','utf8').then(value=>JSON.parse(value)).catch(()=>null);
   const spend=hybridReport?.transactions?.find((row:any)=>row.name==='Spend with both successors');
   const hybrid=hybridReport?.network==='TESTNET'&&hybridReport.completedAt&&/^[a-f0-9]{64}$/.test(spend?.hash)&&Number.isSafeInteger(spend.ledger)
     ? {hash:spend.hash,ledger:spend.ledger,rejections:hybridReport.checks.filter((row:any)=>row.result==='rejected').length} : null;
   const network=await spendBenchmarks();
   if(hybrid){
     for(const [name,algorithm] of [['Spend with both signatures','Hybrid 44'],['Spend with both successors','Hybrid 87']]){
       const row=hybridReport.transactions.find((tx:any)=>tx.name===name);
       if(!row||!/^[a-f0-9]{64}$/.test(row.hash)) continue;
       const entry={algorithm,hash:row.hash,instructions:Number(row.resources?.instructions),envelopeBytes:Number(row.resources?.envelopeBytes),actualFeeStroops:Number(row.feeStroops)};
       if([entry.instructions,entry.envelopeBytes,entry.actualFeeStroops].every(value=>Number.isSafeInteger(value)&&value>0))network.push(entry);
     }
   }
   res.setHeader('Content-Type','application/json');
   res.end(JSON.stringify({runtime:benchmark.runtime,platform:benchmark.platform,arch:benchmark.arch,local,network,hybrid}));
   return;
 }
 if(url.pathname==='/api/evidence/verify'){
   const report=await readStandardReport(url.searchParams.get('account'));
   if (!report) {res.writeHead(404,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'Account evidence unavailable'}));return;}
   const release=JSON.parse(await readFile('deployments/testnet.json','utf8'));
   const known=[TESTNET_RELEASE,TESTNET_PREVIOUS_RELEASE];
   if (!known.includes(release.wasmHash) || !known.includes(report.wasmHash)) throw Error('Unrecognized QShield release');
   const result=await verifyEvidence(report,report.wasmHash);
   res.setHeader('Content-Type','application/json');
   res.end(JSON.stringify(result));
   return;
 }
 if(url.pathname==='/api/report'){
 res.setHeader('Content-Type','application/json');
 try{const report=await readStandardReport(url.searchParams.get('account'));
 if(!report) throw Error('Account evidence unavailable');
 const fingerprint=(s:any)=>{const k=s?.policy?.value?.public_key;if(!k)return null;const bytes=Uint8Array.from(Object.keys(k).sort((a,b)=>Number(a)-Number(b)).map(n=>k[n]));return createHash('sha256').update(bytes).digest('hex');};
 res.end(JSON.stringify({...report,spendBenchmarks:await spendBenchmarks(),fingerprints:{before:fingerprint(report.beforeRotation),after:fingerprint(report.afterRotation)}}));
 }catch{res.writeHead(404);res.end(JSON.stringify({error:'No recorded transition report. Run npm run spike to generate Testnet evidence.'}));}return;}
 if(url.pathname==='/api/inspect'){
   const address = url.searchParams.get('address') ?? '';
   res.setHeader('Content-Type','application/json');
   if (StrKey.isValidContract(address)) {
     const release = JSON.parse(await readFile('deployments/testnet.json','utf8'));
     const observer=new QShieldClient(TESTNET_RELEASE);
     await observer.verifyNetwork();
     const executable=await readContractExecutable(address,observer.server);
     if (!executable.knownRelease||!executable.wasmHash) {
       res.end(JSON.stringify({type:'unknown-contract',account:address,wasmHash:executable.wasmHash,observedAt:new Date().toISOString()}));
       return;
     }
     const client=new QShieldClient(executable.wasmHash,observer.server);
     const state = await client.inspect(address,release.feeSource);
     res.end(JSON.stringify({...state,type:'contract',observedAt:new Date().toISOString(),
       publicKey:hex(state.publicKey),fingerprint:createHash('sha256').update(state.publicKey).digest('hex'),balance:String(state.balance)}));
   } else res.end(JSON.stringify(await inspect(address)));
   return;
 }
 if(url.pathname.startsWith('/api/docs/')){const file=docs[url.pathname.slice(10)];if(!file){res.writeHead(404);res.end();return;}res.setHeader('Content-Type','text/plain; charset=utf-8');res.end(await readFile(file));return;}
 let file:string|undefined,type='text/html; charset=utf-8';
 if(url.pathname==='/wallet.js'){file='dist/apps/web/wallet.js';type='text/javascript';}
 else if(['/app.js','/visuals.js','/lab.js','/style.css','/favicon.svg','/social.svg'].includes(url.pathname)){file=webRoot+url.pathname;type=url.pathname.endsWith('.js')?'text/javascript':url.pathname.endsWith('.css')?'text/css':'image/svg+xml';}
 else if(/^\/assets\/[a-z0-9-]+\.(woff2|txt|svg|webp|jpg)$/.test(url.pathname)){file=webRoot+url.pathname;type=url.pathname.endsWith('woff2')?'font/woff2':url.pathname.endsWith('svg')?'image/svg+xml':url.pathname.endsWith('webp')?'image/webp':url.pathname.endsWith('jpg')?'image/jpeg':'text/plain';}
 else {file=webRoot+'/index.html';if(!page(url.pathname))res.statusCode=404;}
 res.setHeader('Content-Type',type);res.end(await readFile(file));
 }catch(error){res.writeHead(400,{'Content-Type':'application/json'});res.end(JSON.stringify({error:error instanceof Error?error.message:'Request failed'}));}
}
