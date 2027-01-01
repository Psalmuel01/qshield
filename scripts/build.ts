import {build} from 'esbuild';
import {cp,mkdir,writeFile} from 'node:fs/promises';
await mkdir('dist/apps/web',{recursive:true});
await cp('apps/web','dist/apps/web',{recursive:true});
await build({entryPoints:['apps/web/app.js'],outfile:'dist/apps/web/app.js',bundle:true,minify:true,target:'es2022'});
await build({entryPoints:['apps/web/wallet.ts'],outfile:'dist/apps/web/wallet.js',bundle:true,minify:true,format:'esm',target:'es2022'});
await build({entryPoints:['scripts/serve.ts'],outfile:'dist/server.mjs',platform:'node',format:'esm',bundle:true,packages:'external',target:'node22'});
await writeFile('dist/BUILD.txt',`QShield frontend build\nNode ${process.version}\n`);
console.log('Production assets and server built in dist/. Run npm run start:production from the repository root.');
