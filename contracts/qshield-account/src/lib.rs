#![no_std]
use soroban_sdk::{
    auth::{Context, CustomAccountInterface},
    contract, contracterror, contractimpl, contracttype,
    crypto::Hash,
    xdr::ToXdr,
    Address, Bytes, BytesN, Env, String, Symbol, TryFromVal, Vec,
};
#[cfg(not(feature = "hybrid"))]
#[contract]
pub struct Account;
#[contracttype]
#[derive(Clone)]
pub struct Policy {
    pub public_key: Bytes,
    pub epoch: u32,
    pub asset: Address,
}
#[contracttype]
#[derive(Clone)]
pub struct Signature {
    pub epoch: u32,
    pub pq_signature: Bytes,
}
#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Fault {
    Missing = 1,
    Stale = 2,
    Context = 3,
    SameKey = 4,
    EpochOverflow = 5,
    WrongAssetOrNetwork = 6,
    UnsupportedKeyOrSignatureLength = 7,
}
fn policy(e: &Env) -> Policy {
    e.storage().instance().get(&0u32).unwrap()
}
fn digest(e: &Env, domain: &[u8], epoch: u32, body: Bytes) -> Bytes {
    let mut b = Bytes::from_slice(e, domain);
    b.append(&e.ledger().network_id().into());
    b.append(&e.current_contract_address().to_xdr(e));
    b.extend_from_array(&epoch.to_be_bytes());
    b.append(&body);
    e.crypto().sha256(&b).to_bytes().into()
}
fn verify(e: &Env, key: &Bytes, message: &Bytes, sig: &Bytes, domain: &[u8]) -> Result<(), Fault> {
    let invalid = |_| Fault::UnsupportedKeyOrSignatureLength;
    let domain = Bytes::from_slice(e, domain);
    match key.len() {
        1312 => e.crypto().ml_dsa_44_verify(
            &BytesN::try_from(key).map_err(invalid)?,
            message,
            &BytesN::try_from(sig).map_err(invalid)?,
            &domain,
        ),
        1952 => e.crypto().ml_dsa_65_verify(
            &BytesN::try_from(key).map_err(invalid)?,
            message,
            &BytesN::try_from(sig).map_err(invalid)?,
            &domain,
        ),
        2592 => e.crypto().ml_dsa_87_verify(
            &BytesN::try_from(key).map_err(invalid)?,
            message,
            &BytesN::try_from(sig).map_err(invalid)?,
            &domain,
        ),
        _ => return Err(Fault::UnsupportedKeyOrSignatureLength),
    }
    Ok(())
}
#[cfg(not(feature = "hybrid"))]
#[contractimpl]
impl Account {
    pub fn __constructor(
        e: Env,
        public_key: Bytes,
        asset: Address,
        proof: Bytes,
    ) -> Result<(), Fault> {
        let testnet = BytesN::from_array(
            &e,
            &[
                206, 224, 48, 45, 89, 132, 77, 50, 189, 202, 145, 92, 130, 3, 221, 68, 179, 63,
                187, 126, 220, 25, 5, 30, 163, 122, 190, 223, 40, 236, 212, 114,
            ],
        );
        let native = Address::from_string(&String::from_str(
            &e,
            "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
        ));
        if e.ledger().network_id() != testnet || asset != native {
            return Err(Fault::WrongAssetOrNetwork);
        }
        let mut body = public_key.clone().to_xdr(&e);
        body.append(&asset.clone().to_xdr(&e));
        let domain = b"qshield.init.pop.v1";
        verify(
            &e,
            &public_key,
            &digest(&e, domain, 0, body),
            &proof,
            domain,
        )?;
        e.storage().instance().set(
            &0u32,
            &Policy {
                public_key,
                epoch: 0,
                asset,
            },
        );
        Ok(())
    }
    pub fn policy(e: Env) -> Policy {
        policy(&e)
    }
    pub fn rotate(
        e: Env,
        expected_epoch: u32,
        public_key: Bytes,
        proof: Bytes,
    ) -> Result<(), Fault> {
        let p = policy(&e);
        if p.epoch != expected_epoch {
            return Err(Fault::Stale);
        }
        if p.public_key == public_key {
            return Err(Fault::SameKey);
        }
        let epoch = p.epoch.checked_add(1).ok_or(Fault::EpochOverflow)?;
        e.current_contract_address().require_auth();
        let mut body = public_key.clone().to_xdr(&e);
        body.append(&p.asset.clone().to_xdr(&e));
        verify(
            &e,
            &public_key,
            &digest(&e, b"qshield.rotate.pop.v1", p.epoch, body),
            &proof,
            b"qshield.rotate.pop.v1",
        )?;
        e.storage().instance().set(
            &0u32,
            &Policy {
                public_key,
                epoch,
                asset: p.asset,
            },
        );
        e.events().publish((Symbol::new(&e, "rotated"),), epoch);
        Ok(())
    }
    pub fn touch_ttl(e: Env) {
        e.storage().instance().extend_ttl(10000, 100000);
    }
}
#[cfg(not(feature = "hybrid"))]
#[contractimpl]
impl CustomAccountInterface for Account {
    type Signature = Signature;
    type Error = Fault;
    fn __check_auth(
        e: Env,
        payload: Hash<32>,
        signature: Signature,
        contexts: Vec<Context>,
    ) -> Result<(), Fault> {
        let p = policy(&e);
        if signature.epoch != p.epoch {
            return Err(Fault::Stale);
        }
        if contexts.len() != 1 {
            return Err(Fault::Context);
        }
        match contexts.get(0).unwrap() {
            Context::Contract(c) => {
                let transfer = c.contract == p.asset
                    && c.fn_name == Symbol::new(&e, "transfer")
                    && c.args.len() == 3
                    && c.args
                        .get(0)
                        .and_then(|v| Address::try_from_val(&e, &v).ok())
                        == Some(e.current_contract_address())
                    && c.args
                        .get(1)
                        .and_then(|v| Address::try_from_val(&e, &v).ok())
                        .is_some()
                    && c.args
                        .get(2)
                        .and_then(|v| i128::try_from_val(&e, &v).ok())
                        .map(|a| a > 0)
                        .unwrap_or(false);
                let rotation = c.contract == e.current_contract_address()
                    && c.fn_name == Symbol::new(&e, "rotate")
                    && c.args.len() == 3;
                if !transfer && !rotation {
                    return Err(Fault::Context);
                }
            }
            _ => return Err(Fault::Context),
        }
        verify(
            &e,
            &p.public_key,
            &digest(&e, b"qshield.auth.v1", p.epoch, payload.to_bytes().into()),
            &signature.pq_signature,
            b"qshield.auth.v1",
        )?;
        Ok(())
    }
}

#[cfg(feature = "hybrid")]
mod hybrid;
#[cfg(all(test, not(feature = "hybrid")))]
mod test;
