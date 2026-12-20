import {StrKey} from '@stellar/stellar-sdk';
/** Read configured classic authorization; never infer PQ protection from an address. */
export async function inspect(address:string){
 if(!StrKey.isValidEd25519PublicKey(address))throw Error('Enter a valid classic G-address. Contract policy inspection is not yet implemented.');
 const response=await fetch(`https://horizon-testnet.stellar.org/accounts/${address}`,{signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw Error(response.status===404?'Account not found on Testnet':`Horizon unavailable (${response.status})`);
 const data=await response.json();
 return {network:'TESTNET',address,observedAt:new Date().toISOString(),lastModifiedLedger:data.last_modified_ledger,nativeBalance:data.balances.find((b:any)=>b.asset_type==='native')?.balance??null,signers:data.signers.map((s:any)=>({type:s.type,key:s.key,weight:s.weight})),thresholds:data.thresholds,finding:data.signers.some((s:any)=>s.type==='ed25519_public_key'&&s.weight>0)?'Classical signer present':'Inspect configured authorization',limitations:['Configured thresholds do not prove whole-account safety.','Contract balances and external policies are not included.']};
}
