import {execFileSync} from 'node:child_process';
import {cp,mkdir,rm,writeFile} from 'node:fs/promises';
import {dirname} from 'node:path';
import {build} from 'esbuild';

const output='.vercel/output';
const revision=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const functionRoot=`${output}/functions/qshield.func`;
const files=[
  'dist/apps/web','README.md','STATUS.md','docs',
  'contracts/qshield-account/src/lib.rs','deployments/testnet.json',
  'reports/latest.json','reports/mldsa44-to-87.json','reports/mldsa87-to-65.json',
  'reports/hybrid-testnet.json','reports/benchmark.json','reports/archive/2027-01-01-hackathon.json',
];

await rm(output,{recursive:true,force:true});
await mkdir(functionRoot,{recursive:true});
for (const file of files) {
  const destination=`${functionRoot}/${file}`;
  await mkdir(dirname(destination),{recursive:true});
  await cp(file,destination,{recursive:true});
}
await build({entryPoints:['scripts/vercel-handler.ts'],outfile:`${functionRoot}/index.cjs`,
  platform:'node',format:'cjs',bundle:true,target:'node22',
  define:{'process.env.QSHIELD_RELEASE_REVISION':JSON.stringify(revision)},
  footer:{js:'module.exports = module.exports.default;'}});
await writeFile(`${functionRoot}/.vc-config.json`,JSON.stringify({
  runtime:'nodejs22.x',handler:'index.cjs',launcherType:'Nodejs',shouldAddHelpers:true,
}));
await writeFile(`${output}/config.json`,JSON.stringify({
  version:3,routes:[{src:'(/.*)',dest:'/qshield?__qshield_route=$1'}],
}));
