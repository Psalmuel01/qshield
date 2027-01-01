//! Separate release. A hybrid account cannot opt out of either signature.
use super::*;

const INIT: &[u8] = b"qshield.hybrid.init.v1";
const ROTATE: &[u8] = b"qshield.hybrid.rotate.v1";
const AUTH: &[u8] = b"qshield.hybrid.auth.v1";

#[contract]
pub struct HybridAccount;

#[contracttype]
pub struct HybridPolicy {
    pub asset: Address,
    pub epoch: u32,
    pub public_key: Bytes,
    pub ed_public_key: BytesN<32>,
}

#[contracttype]
pub struct HybridSignature {
    pub epoch: u32,
    pub pq_signature: Bytes,
    pub ed_signature: BytesN<64>,
}

fn state(e: &Env) -> HybridPolicy {
    e.storage().instance().get(&0u32).unwrap()
}

fn verify_both(
    e: &Env,
    state: &HybridPolicy,
    domain: &[u8],
    message: &Bytes,
    pq: &Bytes,
    ed: &BytesN<64>,
) -> Result<(), Fault> {
    e.crypto().ed25519_verify(&state.ed_public_key, message, ed);
    verify(e, &state.public_key, message, pq, domain)
}

fn key_body(e: &Env, state: &HybridPolicy) -> Bytes {
    let mut body = state.public_key.clone().to_xdr(e);
    body.append(&state.ed_public_key.clone().to_xdr(e));
    body.append(&state.asset.clone().to_xdr(e));
    body
}

#[contractimpl]
impl HybridAccount {
    pub fn __constructor(
        e: Env,
        public_key: Bytes,
        ed_public_key: BytesN<32>,
        asset: Address,
        pq_proof: Bytes,
        ed_proof: BytesN<64>,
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
        let initial = HybridPolicy {
            asset,
            epoch: 0,
            public_key,
            ed_public_key,
        };
        let message = digest(&e, INIT, 0, key_body(&e, &initial));
        verify_both(&e, &initial, INIT, &message, &pq_proof, &ed_proof)?;
        e.storage().instance().set(&0u32, &initial);
        Ok(())
    }

    pub fn policy(e: Env) -> HybridPolicy {
        state(&e)
    }

    pub fn rotate(
        e: Env,
        expected_epoch: u32,
        public_key: Bytes,
        ed_public_key: BytesN<32>,
        pq_proof: Bytes,
        ed_proof: BytesN<64>,
    ) -> Result<(), Fault> {
        let current = state(&e);
        if current.epoch != expected_epoch {
            return Err(Fault::Stale);
        }
        if current.public_key == public_key && current.ed_public_key == ed_public_key {
            return Err(Fault::SameKey);
        }
        let epoch = expected_epoch.checked_add(1).ok_or(Fault::EpochOverflow)?;
        e.current_contract_address().require_auth();
        let next = HybridPolicy {
            asset: current.asset,
            epoch,
            public_key,
            ed_public_key,
        };
        let message = digest(&e, ROTATE, expected_epoch, key_body(&e, &next));
        verify_both(&e, &next, ROTATE, &message, &pq_proof, &ed_proof)?;
        e.storage().instance().set(&0u32, &next);
        Ok(())
    }
}

#[contractimpl]
impl CustomAccountInterface for HybridAccount {
    type Signature = HybridSignature;
    type Error = Fault;

    fn __check_auth(
        e: Env,
        payload: Hash<32>,
        signature: HybridSignature,
        contexts: Vec<Context>,
    ) -> Result<(), Fault> {
        let current = state(&e);
        if signature.epoch != current.epoch {
            return Err(Fault::Stale);
        }
        let Some(Context::Contract(call)) = contexts.get(0) else {
            return Err(Fault::Context);
        };
        if contexts.len() != 1 {
            return Err(Fault::Context);
        }
        let account = e.current_contract_address();
        let transfer = call.contract == current.asset
            && call.fn_name == Symbol::new(&e, "transfer")
            && call.args.len() == 3
            && call
                .args
                .get(0)
                .and_then(|v| Address::try_from_val(&e, &v).ok())
                == Some(account.clone())
            && call
                .args
                .get(1)
                .and_then(|v| Address::try_from_val(&e, &v).ok())
                .is_some()
            && call
                .args
                .get(2)
                .and_then(|v| i128::try_from_val(&e, &v).ok())
                .is_some_and(|amount| amount > 0);
        let rotation = call.contract == account
            && call.fn_name == Symbol::new(&e, "rotate")
            && call.args.len() == 5;
        if !transfer && !rotation {
            return Err(Fault::Context);
        }
        let message = digest(&e, AUTH, current.epoch, payload.to_bytes().into());
        verify_both(
            &e,
            &current,
            AUTH,
            &message,
            &signature.pq_signature,
            &signature.ed_signature,
        )
    }
}

#[cfg(test)]
#[path = "hybrid_test.rs"]
mod tests;
