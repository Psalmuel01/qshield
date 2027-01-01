use super::*;
use ed25519_dalek::{Signer, SigningKey};
use ml_dsa::{ExpandedSigningKey, MlDsa65};
use soroban_sdk::{
    auth::ContractContext,
    testutils::{Address as _, Ledger as _},
    vec, IntoVal,
};

struct Keys {
    pq: ExpandedSigningKey<MlDsa65>,
    ed: SigningKey,
}

impl Keys {
    fn new(seed: u8) -> Self {
        Self {
            pq: ExpandedSigningKey::from_seed(&[seed; 32].into()),
            ed: SigningKey::from_bytes(&[seed; 32]),
        }
    }

    fn policy(&self, e: &Env, asset: &Address, epoch: u32) -> HybridPolicy {
        HybridPolicy {
            asset: asset.clone(),
            epoch,
            public_key: BytesN::<1952>::from_array(e, &self.pq.verifying_key().encode().into())
                .into(),
            ed_public_key: BytesN::from_array(e, &self.ed.verifying_key().to_bytes()),
        }
    }

    fn sign(&self, e: &Env, domain: &[u8], message: &Bytes) -> (Bytes, BytesN<64>) {
        let mut digest = [0; 32];
        message.copy_into_slice(&mut digest);
        let pq = self.pq.sign_deterministic(&digest, domain).unwrap();
        (
            BytesN::<3309>::from_array(e, &pq.encode().into()).into(),
            BytesN::from_array(e, &self.ed.sign(&digest).to_bytes()),
        )
    }
}

fn fixture() -> (Env, Address, Address, Keys) {
    let e = Env::default();
    e.ledger().set_network_id([
        206, 224, 48, 45, 89, 132, 77, 50, 189, 202, 145, 92, 130, 3, 221, 68, 179, 63, 187, 126,
        220, 25, 5, 30, 163, 122, 190, 223, 40, 236, 212, 114,
    ]);
    let account = Address::generate(&e);
    let asset = Address::from_string(&String::from_str(
        &e,
        "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
    ));
    let keys = Keys::new(2);
    let policy = keys.policy(&e, &asset, 0);
    // Build the constructor digest before its instance has been registered.
    let mut body = Bytes::from_slice(&e, INIT);
    body.append(&e.ledger().network_id().into());
    body.append(&account.clone().to_xdr(&e));
    body.extend_from_array(&0u32.to_be_bytes());
    body.append(&key_body(&e, &policy));
    let message = e.crypto().sha256(&body).to_bytes().into();
    let (pq, ed) = keys.sign(&e, INIT, &message);
    e.register_at(
        &account,
        HybridAccount,
        (&policy.public_key, &policy.ed_public_key, &asset, &pq, &ed),
    );
    (e, account, asset, keys)
}

#[test]
fn both_signatures_and_the_exact_context_are_required() {
    let (e, account, asset, keys) = fixture();
    let payload = BytesN::from_array(&e, &[1; 32]);
    let message = e.as_contract(&account, || digest(&e, AUTH, 0, payload.clone().into()));
    let (pq, ed) = keys.sign(&e, AUTH, &message);
    let (wrong_pq, wrong_ed) = Keys::new(9).sign(&e, AUTH, &message);
    let transfer = Context::Contract(ContractContext {
        contract: asset.clone(),
        fn_name: Symbol::new(&e, "transfer"),
        args: vec![
            &e,
            account.into_val(&e),
            Address::generate(&e).into_val(&e),
            1i128.into_val(&e),
        ],
    });
    let valid = || HybridSignature {
        epoch: 0,
        pq_signature: pq.clone(),
        ed_signature: ed.clone(),
    };
    let verify = |signature: HybridSignature, contexts| {
        e.try_invoke_contract_check_auth::<Fault>(
            &account,
            &payload,
            signature.into_val(&e),
            &contexts,
        )
    };
    assert_eq!(verify(valid(), vec![&e, transfer.clone()]), Ok(()));
    for (pq_signature, ed_signature) in [(wrong_pq, ed.clone()), (pq.clone(), wrong_ed)] {
        assert!(verify(
            HybridSignature {
                epoch: 0,
                pq_signature,
                ed_signature
            },
            vec![&e, transfer.clone()]
        )
        .is_err());
    }
    assert_eq!(
        verify(valid(), vec![&e, transfer.clone(), transfer.clone()]),
        Err(Ok(Fault::Context))
    );
    let unsupported = Context::Contract(ContractContext {
        contract: asset,
        fn_name: Symbol::new(&e, "transfer_from"),
        args: vec![&e],
    });
    assert_eq!(
        verify(valid(), vec![&e, unsupported]),
        Err(Ok(Fault::Context))
    );
    assert_eq!(
        verify(
            HybridSignature {
                epoch: 1,
                ..valid()
            },
            vec![&e, transfer]
        ),
        Err(Ok(Fault::Stale))
    );
    let retained = HybridAccountClient::new(&e, &account).policy();
    assert_eq!(retained.epoch, 0);
    assert_eq!(
        retained.public_key,
        keys.policy(&e, &retained.asset, 0).public_key
    );
    assert_eq!(
        retained.ed_public_key,
        keys.policy(&e, &retained.asset, 0).ed_public_key
    );
}

#[test]
fn malformed_successor_proof_preserves_both_keys_and_epoch() {
    let (e, account, asset, _) = fixture();
    let client = HybridAccountClient::new(&e, &account);
    let original = client.policy();
    let keys = Keys::new(11);
    let successor = keys.policy(&e, &asset, 1);
    let message = e.as_contract(&account, || digest(&e, ROTATE, 0, key_body(&e, &successor)));
    let (pq, ed) = keys.sign(&e, ROTATE, &message);
    for proof in [Bytes::new(&e), Bytes::from_slice(&e, &[0; 16])] {
        assert!(client
            .mock_all_auths()
            .try_rotate(
                &0,
                &successor.public_key,
                &successor.ed_public_key,
                &proof,
                &ed
            )
            .is_err());
        let state = client.policy();
        assert_eq!(state.epoch, original.epoch);
        assert_eq!(state.public_key, original.public_key);
        assert_eq!(state.ed_public_key, original.ed_public_key);
    }
    client.mock_all_auths().rotate(
        &0,
        &successor.public_key,
        &successor.ed_public_key,
        &pq,
        &ed,
    );
    assert_eq!(e.auths().len(), 1);
    assert_eq!(e.auths()[0].0, account);
    let state = client.policy();
    assert_eq!(state.epoch, 1);
    assert_eq!(state.public_key, successor.public_key);
    assert_eq!(state.ed_public_key, successor.ed_public_key);
}
