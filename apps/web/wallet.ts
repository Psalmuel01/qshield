import freighter from '@stellar/freighter-api';
import {StrKey,hash} from '@stellar/stellar-sdk';
import {QShieldClient,deploymentAddress,type Wallet,type Preview,type PendingTransaction} from '../../packages/sdk/src/client.ts';
import {createKey,disposeKey,exportBackup,importBackup,type KeyMaterial} from '../../packages/sdk/src/backup.ts';
import {NETWORK,hex,parseAlgorithm} from '../../packages/sdk/src/encoding.ts';

import {clientForAccount,TESTNET_RELEASE} from '../../packages/sdk/src/releases.ts';

const client = new QShieldClient(TESTNET_RELEASE);
const pendingKey = 'qshield.testnet.pending.v1';
const $ = <T extends HTMLElement>(id:string) => document.getElementById(id) as T;
function amount(input: string) {
  if (!/^\d{1,12}(\.\d{1,7})?$/.test(input)) throw Error('Enter an XLM amount with up to seven decimal places');
  const [whole,fraction=''] = input.split('.');
  return BigInt(whole)*10000000n+BigInt(fraction.padEnd(7,'0'));
}
async function walletResponse<T>(request:Promise<T>, delay:number, message:string) {
  let timer:ReturnType<typeof setTimeout>|undefined;
  try {
    return await Promise.race([request,new Promise<never>((_resolve,reject)=>{
      timer=setTimeout(()=>reject(Error(message)),delay);
    })]);
  } finally {clearTimeout(timer);}
}

async function connect(): Promise<Wallet> {
  const installed=await walletResponse(freighter.isConnected(),8000,'Freighter detection timed out. Unlock the extension and retry.');
  if (!installed.isConnected) throw Error('Install or unlock Freighter to connect');
  const connection=await walletResponse(freighter.requestAccess(),120000,'Freighter access approval timed out. Reopen the extension and retry.');
  if (connection.error || !StrKey.isValidEd25519PublicKey(connection.address)) throw Error('Wallet connection was declined or unavailable');
  async function requireTestnet() {
    const network=await walletResponse(freighter.getNetwork(),8000,'Freighter network check timed out.');
    if (network.networkPassphrase!==NETWORK) throw Error('Switch Freighter to Stellar Testnet');
  }
  await requireTestnet();
  return {address:connection.address,async sign(xdr) {
    await requireTestnet();
    const signed=await walletResponse(freighter.signTransaction(xdr,{address:connection.address,networkPassphrase:NETWORK}),
      90000,'Freighter transaction approval timed out. QShield did not submit an envelope.');
    if (signed.error || signed.signerAddress !== connection.address || !signed.signedTxXdr) throw Error('Wallet signature unavailable');
    return signed.signedTxXdr;
  }};
}
async function unlock(file: File | undefined,password: string) {
  if (!file || file.size > 8192) throw Error('Choose a QShield encrypted backup file (maximum 8 KB)');
  return importBackup(await file.text(),password);
}
function download(serialized:string,name:string) {
  const url = URL.createObjectURL(new Blob([serialized],{type:'application/json'}));
  const link=document.createElement('a');
  link.href=url;
  link.download=name;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function mountWallet() {
  const form = $<HTMLFormElement>('wallet-form');
  if (!form) return;
  const fields=$<HTMLFieldSetElement>('wallet-fields');
  const output=$('wallet-status'), reviewDialog=$<HTMLDialogElement>('wallet-review');
  const password=$<HTMLInputElement>('wallet-password'), nextPassword=$<HTMLInputElement>('wallet-next-password');
  const backup=$<HTMLInputElement>('wallet-backup'), nextBackup=$<HTMLInputElement>('wallet-next-backup');
  const reportLink=$<HTMLAnchorElement>('wallet-receipt');
  let wallet: Wallet | undefined;
  let busy=false;
  const announce=(message:string)=>{output.textContent=message;};
  const review = (preview:Preview) => new Promise<boolean>(resolve=>{
    $('wallet-intent').textContent=preview.action;
    $('wallet-fee').textContent=preview.feeStroops;
    $('wallet-source').textContent=preview.source;
    $('wallet-expiry').textContent=preview.expiresAt;
    $('wallet-hash').textContent=preview.hash;
    reviewDialog.returnValue='';
    reviewDialog.addEventListener('close',()=>resolve(reviewDialog.returnValue==='approve'),{once:true});
    reviewDialog.showModal();
  });
  const journal = async (hash:string,pending:PendingTransaction) => {
    localStorage.setItem(pendingKey,JSON.stringify(pending));
    announce(`Preparing to submit. Check transaction ${hash} if confirmation is interrupted.`);
  };
  const showReceipt=(hash:string,ledger:number,status:string)=>{
    reportLink.href=`https://stellar.expert/explorer/testnet/tx/${hash}`;
    reportLink.hidden=false;
    announce(`Transaction ${status.toLowerCase()} at ledger ${ledger}. Hash: ${hash}`);
    const activity = $('wallet-activity');
    if ([...activity.children].some(row=>row.getAttribute('data-hash')===hash)) return;
    const row=document.createElement('li');
    row.dataset.hash=hash;
    const state=document.createElement('strong');
    state.textContent=status==='SUCCESS'?'Confirmed':'Failed';
    state.className=status==='SUCCESS'?'status success':'status danger';
    const position=document.createElement('span');
    position.className='mono';
    position.textContent=`Ledger ${ledger}`;
    const receipt=document.createElement('a');
    receipt.href=reportLink.href;
    receipt.className='text-link';
    receipt.target='_blank';
    receipt.rel='noreferrer';
    receipt.textContent='View receipt';
    row.append(state,position,receipt);
    activity.prepend(row);
    $('wallet-activity-empty').hidden=true;
  };
  async function action(name:string) {
    if (name==='connect') {
      wallet=await connect();
      announce(`Connected on Testnet: ${wallet.address}`);
      return;
    }
    if (name==='status') {
      const pending=localStorage.getItem(pendingKey);
      if (!pending) throw Error('No pending transaction saved in this browser');
      const saved:PendingTransaction=pending.startsWith('{')?JSON.parse(pending):{hash:pending,expiresAt:0,recordedAt:0};
      const receipt=await client.recover(saved);
      if (receipt.status==='NOT_FOUND') throw Error(`Outcome unknown for ${saved.hash}. Check again before sending a replacement.`);
      if (receipt.status==='EXPIRED_UNOBSERVED') announce(`Expired transaction ${saved.hash} was not found in RPC history covering the submission window. Recheck account state before preparing a new transaction.`);
      else showReceipt(saved.hash,receipt.ledger,receipt.status);
      localStorage.removeItem(pendingKey);
      return;
    }
    if (!wallet) throw Error('Connect a funded Stellar Testnet wallet first');
    if (name==='inspect') {
      await client.verifyNetwork();
      const address=$<HTMLInputElement>('wallet-account').value.trim();
      const state=await (await clientForAccount(address,client.server)).inspect(address,wallet.address);
      announce(`Verified ${state.account} · ledger ${state.ledger} · epoch ${state.epoch} · ${state.balance} stroops · ${state.algorithm} key SHA-256 ${hex(hash(state.publicKey))}`);
      return;
    }
    if (name==='create-backup' || name==='successor-backup') {
      const salt=crypto.getRandomValues(new Uint8Array(32));
      const account=name==='create-backup'?deploymentAddress(wallet.address,salt):$<HTMLInputElement>('wallet-account').value.trim();
      const parameterField=name==='create-backup'?'wallet-parameter':'wallet-next-parameter';
      const algorithm=parseAlgorithm($<HTMLSelectElement>(parameterField).value);
      const key=createKey(account,algorithm);
      if (name==='create-backup') key.deploymentSalt=salt;
      const pass=name==='create-backup'?password:nextPassword;
      try {
        const encrypted=await exportBackup(key,pass.value);
        const checked=await importBackup(encrypted,pass.value);
        disposeKey(checked);
        if (name==='create-backup') localStorage.setItem(`qshield.testnet.salt.${account}`,hex(salt));
        $<HTMLInputElement>('wallet-account').value=account;
        download(encrypted,`qshield-${name==='create-backup'?'initial':'successor'}-${account}.json`);
        announce('Encrypted backup downloaded and validated. Select that file and unlock it before authorizing.');
      } finally {disposeKey(key);}
      return;
    }
    if (!navigator.locks) throw Error('This browser lacks the transaction lock. Use a supported browser or the CLI.');
    const connected=wallet;
    await navigator.locks.request('qshield-testnet-write',{ifAvailable:true},async lock=>{
      if (!lock) throw Error('A transaction is being prepared in another tab');
      if (localStorage.getItem(pendingKey)) throw Error('Check the saved pending transaction before preparing another');
      const key=await unlock(backup.files?.[0],password.value);
      let successor:KeyMaterial|undefined;
      try {
        $<HTMLInputElement>('wallet-account').value=key.account;
        let receipt;
        const accountClient=name==='deploy'?client:await clientForAccount(key.account,client.server);
        if (name==='deploy') {
          const saved=localStorage.getItem(`qshield.testnet.salt.${key.account}`);
          const salt=key.deploymentSalt ?? (saved && /^[a-f0-9]{64}$/.test(saved)
            ? Uint8Array.from(saved.match(/../g)!,part=>parseInt(part,16)) : undefined);
          if (!salt) throw Error('Deployment salt is unavailable. Use the backup and browser where the account was prepared.');
          receipt=await client.deploy(connected,key,salt,review,journal);
        } else if (name==='deposit') {
          receipt=await accountClient.deposit(connected,key,amount($<HTMLInputElement>('wallet-amount').value),review,journal);
        } else if (name==='spend') {
          receipt=await accountClient.spend(connected,key,$<HTMLInputElement>('wallet-recipient').value.trim(),amount($<HTMLInputElement>('wallet-amount').value),review,journal);
        } else if (name==='rotate') {
          successor=await unlock(nextBackup.files?.[0],nextPassword.value);
          if (accountClient.wasmHash !== TESTNET_RELEASE && successor.publicKey.length!==1952) {
            throw Error('This older executable requires ML-DSA-65.');
          }
          receipt=await accountClient.rotate(connected,key,successor,review,journal);
        } else throw Error('Unsupported action');
        const pending=localStorage.getItem(pendingKey);
        if (pending) showReceipt(JSON.parse(pending).hash,receipt.ledger,receipt.status);
        localStorage.removeItem(pendingKey);
      } finally {
        disposeKey(key);
        if (successor) disposeKey(successor);
      }
    });
  }
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if (busy || !(event.submitter instanceof HTMLButtonElement)) return;
    busy=true;
    reportLink.hidden=true;
    const buttons=form.querySelectorAll('button');
    buttons.forEach(button=>button.disabled=true);
    announce('Checking Testnet and the requested operation…');
    try {await action(event.submitter.value);}
    catch (error) {announce(error instanceof Error?error.message:'The operation could not complete. Check your wallet and backup.');}
    finally {
      password.value='';
      nextPassword.value='';
      buttons.forEach(button=>button.disabled=false);
      busy=false;
    }
  });
  fields.disabled=false;
  announce('Connect Freighter to get started.');
}
