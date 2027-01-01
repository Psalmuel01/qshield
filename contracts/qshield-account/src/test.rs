use super::*;
use ml_dsa::{ExpandedSigningKey, MlDsa65};
use soroban_sdk::{
    auth::ContractContext,
    testutils::{storage::Instance as _, Address as _, Ledger as _},
    vec, IntoVal,
};

fn fixture() -> (Env, Address, Address, ExpandedSigningKey<MlDsa65>) {
    let env = Env::default();
    let network = [
        206, 224, 48, 45, 89, 132, 77, 50, 189, 202, 145, 92, 130, 3, 221, 68, 179, 63, 187, 126,
        220, 25, 5, 30, 163, 122, 190, 223, 40, 236, 212, 114,
    ];
    env.ledger().set_network_id(network);
    let account = Address::generate(&env);
    let asset = Address::from_string(&String::from_str(
        &env,
        "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
    ));
    let signer = ExpandedSigningKey::<MlDsa65>::from_seed(&[2u8; 32].into());
    let key: Bytes =
        BytesN::<1952>::from_array(&env, &signer.verifying_key().encode().into()).into();
    let mut body = Bytes::from_slice(&env, b"qshield.init.pop.v1");
    body.append(&Bytes::from_slice(&env, &network));
    body.append(&account.clone().to_xdr(&env));
    body.extend_from_array(&0u32.to_be_bytes());
    body.append(&key.clone().to_xdr(&env));
    body.append(&asset.clone().to_xdr(&env));
    let message = env.crypto().sha256(&body).to_bytes().to_array();
    let proof = signer
        .sign_deterministic(&message, b"qshield.init.pop.v1")
        .unwrap();
    let proof: Bytes = BytesN::<3309>::from_array(&env, &proof.encode().into()).into();
    env.register_at(&account, Account, (&key, &asset, &proof));
    (env, account, asset, signer)
}

#[test]
fn real_host_verification_binds_payload_and_context() {
    let (env, account, asset, signer) = fixture();
    let payload = BytesN::<32>::from_array(&env, &[7; 32]);
    let domain = b"qshield.auth.v1";
    let message = env.as_contract(&account, || digest(&env, domain, 0, payload.clone().into()));
    let mut message_bytes = [0u8; 32];
    message.copy_into_slice(&mut message_bytes);
    let sig = signer.sign_deterministic(&message_bytes, domain).unwrap();
    let signature = Signature {
        epoch: 0,
        pq_signature: BytesN::<3309>::from_array(&env, &sig.encode().into()).into(),
    };
    let transfer = Context::Contract(ContractContext {
        contract: asset.clone(),
        fn_name: Symbol::new(&env, "transfer"),
        args: vec![
            &env,
            account.into_val(&env),
            Address::generate(&env).into_val(&env),
            42i128.into_val(&env),
        ],
    });
    assert_eq!(
        env.try_invoke_contract_check_auth::<Fault>(
            &account,
            &payload,
            signature.clone().into_val(&env),
            &vec![&env, transfer.clone()]
        ),
        Ok(())
    );
    assert!(env
        .try_invoke_contract_check_auth::<Fault>(
            &account,
            &BytesN::from_array(&env, &[8; 32]),
            signature.clone().into_val(&env),
            &vec![&env, transfer.clone()]
        )
        .is_err());
    assert_eq!(
        env.try_invoke_contract_check_auth::<Fault>(
            &account,
            &payload,
            signature.clone().into_val(&env),
            &vec![&env, transfer.clone(), transfer.clone()]
        ),
        Err(Ok(Fault::Context))
    );
    let unrelated_signer = ExpandedSigningKey::<MlDsa65>::from_seed(&[13; 32].into());
    let wrong_key = unrelated_signer
        .sign_deterministic(&message_bytes, domain)
        .unwrap();
    let wrong_context = signer
        .sign_deterministic(&message_bytes, b"other.context")
        .unwrap();
    let mut corrupted: [u8; 3309] = sig.encode().into();
    corrupted[16] ^= 1;
    for bytes in [
        wrong_key.encode().into(),
        wrong_context.encode().into(),
        corrupted,
    ] {
        let bad = Signature {
            epoch: 0,
            pq_signature: BytesN::from_array(&env, &bytes).into(),
        };
        assert!(env
            .try_invoke_contract_check_auth::<Fault>(
                &account,
                &payload,
                bad.into_val(&env),
                &vec![&env, transfer.clone()],
            )
            .is_err());
    }
    for (target, method, from, amount) in [
        (asset.clone(), "approve", account.clone(), 42i128),
        (Address::generate(&env), "transfer", account.clone(), 42i128),
        (asset.clone(), "transfer", Address::generate(&env), 42i128),
        (asset, "transfer", account.clone(), 0i128),
    ] {
        let unexpected = Context::Contract(ContractContext {
            contract: target,
            fn_name: Symbol::new(&env, method),
            args: vec![
                &env,
                from.into_val(&env),
                Address::generate(&env).into_val(&env),
                amount.into_val(&env),
            ],
        });
        assert_eq!(
            env.try_invoke_contract_check_auth::<Fault>(
                &account,
                &payload,
                signature.clone().into_val(&env),
                &vec![&env, unexpected],
            ),
            Err(Ok(Fault::Context))
        );
    }
    let malformed = Signature {
        epoch: 0,
        pq_signature: Bytes::from_slice(&env, &[0; 64]),
    };
    assert_eq!(
        env.try_invoke_contract_check_auth::<Fault>(
            &account,
            &payload,
            malformed.into_val(&env),
            &vec![&env, transfer.clone()],
        ),
        Err(Ok(Fault::UnsupportedKeyOrSignatureLength))
    );
    let network = env.ledger().network_id().to_array();
    env.ledger().set_network_id([9; 32]);
    assert!(env
        .try_invoke_contract_check_auth::<Fault>(
            &account,
            &payload,
            signature.clone().into_val(&env),
            &vec![&env, transfer.clone()],
        )
        .is_err());
    env.ledger().set_network_id(network);
    let stale = Signature {
        epoch: 1,
        ..signature
    };
    assert_eq!(
        env.try_invoke_contract_check_auth::<Fault>(
            &account,
            &payload,
            stale.into_val(&env),
            &vec![&env, transfer]
        ),
        Err(Ok(Fault::Stale))
    );
}

#[test]
fn nist_acvp_pure_mldsa65_vector() {
    let env = Env::default();
    env.crypto().ml_dsa_65_verify(
        &BytesN::from_array(&env, include_bytes!("../fixtures/valid-pk.bin")),
        &Bytes::from_slice(&env, include_bytes!("../fixtures/valid-message.bin")),
        &BytesN::from_array(&env, include_bytes!("../fixtures/valid-signature.bin")),
        &Bytes::from_slice(&env, include_bytes!("../fixtures/valid-context.bin")),
    );
}

#[test]
fn nist_acvp_pure_mldsa44_and_87_vectors() {
    let env = Env::default();
    env.crypto().ml_dsa_44_verify(
        &BytesN::from_array(&env, include_bytes!("../fixtures/44-valid-pk.bin")),
        &Bytes::from_slice(&env, include_bytes!("../fixtures/44-valid-message.bin")),
        &BytesN::from_array(&env, include_bytes!("../fixtures/44-valid-signature.bin")),
        &Bytes::from_slice(&env, include_bytes!("../fixtures/44-valid-context.bin")),
    );
    env.crypto().ml_dsa_87_verify(
        &BytesN::from_array(&env, include_bytes!("../fixtures/87-valid-pk.bin")),
        &Bytes::from_slice(&env, include_bytes!("../fixtures/87-valid-message.bin")),
        &BytesN::from_array(&env, include_bytes!("../fixtures/87-valid-signature.bin")),
        &Bytes::from_slice(&env, include_bytes!("../fixtures/87-valid-context.bin")),
    );
}

#[test]
fn unsupported_key_length_does_not_change_policy() {
    let (env, account, asset, _) = fixture();
    let client = AccountClient::new(&env, &account);
    let original = client.policy();
    let bad_key = Bytes::from_slice(&env, &[0; 1300]);
    let empty_proof = Bytes::new(&env);
    let result = env.as_contract(&account, || {
        Account::__constructor(env.clone(), bad_key, asset, empty_proof)
    });
    assert_eq!(result, Err(Fault::UnsupportedKeyOrSignatureLength));
    assert_eq!(client.policy().public_key, original.public_key);
    assert_eq!(client.policy().epoch, original.epoch);
}

#[test]
fn touching_ttl_extends_instance_lifetime_without_changing_policy() {
    let (env, account, _, _) = fixture();
    let client = AccountClient::new(&env, &account);
    let original = client.policy();
    let remaining = || env.as_contract(&account, || env.storage().instance().get_ttl());
    assert!(remaining() < 10000);
    env.ledger().set_max_entry_ttl(200001);
    client.touch_ttl();
    assert_eq!(remaining(), 100000);
    let renewed = client.policy();
    assert_eq!(renewed.public_key, original.public_key);
    assert_eq!(renewed.epoch, original.epoch);
    assert_eq!(renewed.asset, original.asset);
}

#[contract]
struct RelayFixture;

#[contractimpl]
impl RelayFixture {
    pub fn forward(env: Env, from: Address, asset: Address, to: Address, amount: i128) {
        from.require_auth();
        env.invoke_contract::<()>(
            &asset,
            &Symbol::new(&env, "transfer"),
            (from, to, amount).into_val(&env),
        );
    }
}

#[contract]
struct AssetFixture;

#[contractimpl]
impl AssetFixture {
    pub fn transfer(env: Env, from: Address, _to: Address, amount: i128) {
        from.require_auth();
        env.storage().instance().set(&0u32, &amount);
    }

    pub fn written(env: Env) -> i128 {
        env.storage().instance().get(&0u32).unwrap_or(0)
    }
}

#[test]
fn nested_relay_with_fresh_signed_xdr_is_denied_without_a_state_write() {
    use soroban_sdk::xdr::{
        self, HashIdPreimage, HashIdPreimageSorobanAuthorizationWithAddress, InvokeContractArgs,
        Limits, ScVal, SorobanAddressCredentials, SorobanAuthorizationEntry,
        SorobanAuthorizedFunction, SorobanAuthorizedInvocation, SorobanCredentials, WriteXdr,
    };

    let (env, account, asset, signer) = fixture();
    env.register_at(&asset, AssetFixture, ());
    let relay = env.register(RelayFixture, ());
    let recipient = Address::generate(&env);
    let signed_args = |values: Vec<soroban_sdk::Val>| {
        let args: soroban_sdk::Val = values.into_val(&env);
        let ScVal::Vec(Some(items)) = ScVal::try_from_val(&env, &args).unwrap() else {
            panic!("expected argument vector")
        };
        items.0
    };
    let call = |target: &Address, name: &str, args| SorobanAuthorizedInvocation {
        function: SorobanAuthorizedFunction::ContractFn(InvokeContractArgs {
            contract_address: target.try_into().unwrap(),
            function_name: name.try_into().unwrap(),
            args,
        }),
        sub_invocations: Default::default(),
    };
    let direct = call(
        &asset,
        "transfer",
        signed_args((&account, &recipient, 1i128).into_val(&env)),
    );
    let mut nested = call(
        &relay,
        "forward",
        signed_args((&account, &asset, &recipient, 1i128).into_val(&env)),
    );
    nested.sub_invocations = [direct.clone()].try_into().unwrap();
    let authorize = |invocation: SorobanAuthorizedInvocation, nonce| {
        let address: xdr::ScAddress = (&account).try_into().unwrap();
        let expiration = env.ledger().sequence() + 10;
        let preimage = HashIdPreimage::SorobanAuthorizationWithAddress(
            HashIdPreimageSorobanAuthorizationWithAddress {
                network_id: xdr::Hash(env.ledger().network_id().to_array()),
                nonce,
                signature_expiration_ledger: expiration,
                address: address.clone(),
                invocation: invocation.clone(),
            },
        );
        let serialized = Bytes::from_slice(&env, &preimage.to_xdr(Limits::none()).unwrap());
        let payload = env.crypto().sha256(&serialized).to_bytes();
        let domain = b"qshield.auth.v1";
        let message = env.as_contract(&account, || digest(&env, domain, 0, payload.into()));
        let mut buffer = [0u8; 32];
        message.copy_into_slice(&mut buffer);
        let signed = signer.sign_deterministic(&buffer, domain).unwrap();
        let signature = Signature {
            epoch: 0,
            pq_signature: BytesN::<3309>::from_array(&env, &signed.encode().into()).into(),
        };
        let signature: soroban_sdk::Val = signature.into_val(&env);
        env.set_auths(&[SorobanAuthorizationEntry {
            credentials: SorobanCredentials::AddressV2(SorobanAddressCredentials {
                address,
                nonce,
                signature_expiration_ledger: expiration,
                signature: ScVal::try_from_val(&env, &signature).unwrap(),
            }),
            root_invocation: invocation,
        }]);
    };
    let native = AssetFixtureClient::new(&env, &asset);
    authorize(nested, 1);
    assert!(RelayFixtureClient::new(&env, &relay)
        .try_forward(&account, &asset, &recipient, &1)
        .is_err());
    assert_eq!(native.written(), 0);
    assert_eq!(AccountClient::new(&env, &account).policy().epoch, 0);
    authorize(direct, 2);
    native.transfer(&account, &recipient, &1);
    assert_eq!(native.written(), 1);
}
