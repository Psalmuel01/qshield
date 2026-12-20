import {inspect} from '../packages/sdk/src/scan.ts';
const address=process.argv[2];if(!address)throw Error('Usage: npm run inspect -- G_ADDRESS');
console.log(JSON.stringify(await inspect(address),null,2));
