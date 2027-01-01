import {Keypair} from '@stellar/stellar-sdk';
import {performance} from 'node:perf_hooks';
import {ml_dsa44,ml_dsa65,ml_dsa87} from '@noble/post-quantum/ml-dsa.js';
import {readFile} from 'node:fs/promises';

const message=crypto.getRandomValues(new Uint8Array(32));
const context=new TextEncoder().encode('qshield.auth.v1');
const algorithms=[['ML-DSA-44',ml_dsa44],['ML-DSA-65',ml_dsa65],['ML-DSA-87',ml_dsa87]] as const;
const localMeasurements=[];
for (const [algorithm,implementation] of algorithms) {
  const key=implementation.keygen();
  const samples=[];
  let signatureBytes=0;
  try {
    for (let sample=0;sample<20;sample++) {
      const start=performance.now();
      const signature=implementation.sign(message,key.secretKey,{context});
      const signMs=performance.now()-start;
      const verifyStart=performance.now();
      if (!implementation.verify(signature,message,key.publicKey,{context})) throw Error('Benchmark signature did not verify');
      if (sample>=3) samples.push({signMs,verifyMs:performance.now()-verifyStart});
      signatureBytes=signature.length;
    }
  } finally {key.secretKey.fill(0);}
  localMeasurements.push({algorithm,publicKeyBytes:key.publicKey.length,signatureBytes,samples});
}
const ed=Keypair.random();
const edSamples=[];
for(let sample=0;sample<20;sample++){
  const start=performance.now();
  const signature=ed.sign(message);
  const signMs=performance.now()-start;
  const verifyStart=performance.now();
  if(!ed.verify(message,signature))throw Error('Ed25519 benchmark verification failed');
  if(sample>=3)edSamples.push({signMs,verifyMs:performance.now()-verifyStart});
}
localMeasurements.unshift({algorithm:'Ed25519',publicKeyBytes:32,signatureBytes:64,samples:edSamples});
const report=JSON.parse(await readFile(process.argv[2]??'reports/latest.json','utf8'));
console.log(JSON.stringify({runtime:process.version,platform:process.platform,arch:process.arch,localMeasurements,
  networkAlgorithms:[report.beforeRotation?.policy?.value?.algorithm,report.afterRotation?.policy?.value?.algorithm],networkMeasurements:report.resourceObservations,confirmedFees:report.transactions.map(
    (tx:{name:string;actualFeeStroops:string})=>({name:tx.name,stroops:tx.actualFeeStroops})),
  limits:'Local implementation timings do not measure Soroban resource feasibility. Host memory was not reported.'},null,2));
