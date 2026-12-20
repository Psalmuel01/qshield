import {readFile,writeFile} from 'node:fs/promises';
import {createReadStream,createWriteStream,readFileSync} from 'node:fs';
import {createInterface} from 'node:readline/promises';
import {Keypair,TransactionBuilder} from '@stellar/stellar-sdk';
import {QShieldClient,deploymentAddress,type Wallet,type Review,type PendingTransaction} from '../packages/sdk/src/client.ts';
import {createKey,disposeKey,exportBackup,importBackup,type KeyMaterial} from '../packages/sdk/src/backup.ts';
import {NETWORK,hex,parseAlgorithm} from '../packages/sdk/src/encoding.ts';

const [action,configPath]=process.argv.slice(2);
if (!configPath || !action) throw Error('Usage: npm run account -- ACTION CONFIG.json');
const config=JSON.parse(await readFile(configPath,'utf8'));
const client=new QShieldClient(config.wasmHash);
if (action==='status') {
  const saved=JSON.parse(await readFile(config.journal,'utf8'));
  const result=await client.recover(saved);
  console.log(JSON.stringify({hash:saved.hash,status:result.status,...('ledger' in result?{ledger:result.ledger}:{})}));
  process.exit(result.status==='NOT_FOUND'?2:0);
}
const source=Keypair.fromSecret((await readFile(config.feeSourceFile,'utf8')).trim());
const wallet:Wallet={address:source.publicKey(),async sign(envelope){
  const tx=TransactionBuilder.fromXDR(envelope,NETWORK);
  tx.sign(source);
  return tx.toXDR();
}};
if (action==='inspect') {
  await client.verifyNetwork();
  const state=await client.inspect(config.account,wallet.address);
  console.log(JSON.stringify({...state,publicKey:hex(state.publicKey),balance:String(state.balance)},null,2));
  process.exit(0);
}
if (process.stdin.isTTY) throw Error('Pass backup passwords on standard input from a protected file descriptor or a prompt with echo disabled');
const [password,nextPassword]=readFileSync(0,'utf8').replace(/\r?\n$/, '').split(/\r?\n/);
if (!password) throw Error('A backup password is required');
const keys:KeyMaterial[]=[];
try {
  if (action==='new' || action==='new-successor') {
    const salt=crypto.getRandomValues(new Uint8Array(32));
    const account=action==='new'?deploymentAddress(wallet.address,salt):config.account;
    const key=createKey(account,parseAlgorithm(config.algorithm??'ML-DSA-65'));
    keys.push(key);
    if (action==='new') key.deploymentSalt=salt;
    const serialized=await exportBackup(key,password);
    keys.push(await importBackup(serialized,password));
    await writeFile(config.backup,serialized,{mode:0o600,flag:'wx'});
    console.log(JSON.stringify({account,...(action==='new'?{salt:hex(salt)}:{})}));
  } else {
    const review:Review=async preview=>{
      console.log(JSON.stringify(preview,null,2));
      const input=createReadStream('/dev/tty');
      const output=createWriteStream('/dev/tty');
      const tty=createInterface({input,output,terminal:true});
      try {return (await tty.question('Type APPROVE_TESTNET to authorize this operation: '))==='APPROVE_TESTNET';}
      finally {tty.close();input.destroy();output.end();}

    };
    const journal=async (_hash:string,pending:PendingTransaction)=>{
      // Each submission gets its own path. Never replace a journal for an unresolved transaction.
      await writeFile(config.journal,JSON.stringify({network:'TESTNET',...pending}),{mode:0o600,flag:'wx'});
    };
    const key=await importBackup(await readFile(config.backup,'utf8'),password);
    keys.push(key);
    let receipt;
    if (action==='deploy') {
      const salt=key.deploymentSalt ?? (typeof config.salt==='string' && /^[a-f0-9]{64}$/.test(config.salt)
        ? Uint8Array.from(config.salt.match(/../g)!,(part:string)=>parseInt(part,16)) : undefined);
      if (!salt) throw Error('Expected deployment salt');
      receipt=await client.deploy(wallet,key,salt,review,journal);
    } else if (action==='deposit') {
      receipt=await client.deposit(wallet,key,BigInt(config.amountStroops),review,journal);
    } else if (action==='spend') {
      receipt=await client.spend(wallet,key,config.recipient,BigInt(config.amountStroops),review,journal);
    } else if (action==='rotate') {
      const next=await importBackup(await readFile(config.successorBackup,'utf8'),nextPassword);
      keys.push(next);
      receipt=await client.rotate(wallet,key,next,review,journal);
    } else throw Error('Expected new, new-successor, inspect, deploy, deposit, spend, rotate or status');
    console.log(JSON.stringify({status:receipt.status,hash:receipt.txHash,ledger:receipt.ledger}));
    if (receipt.status!=='SUCCESS') process.exitCode=1;
  }
} finally {keys.forEach(disposeKey);}
