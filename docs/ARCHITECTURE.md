# Architecture

The classic source account pays fees and authorizes deposits. The native SAC invokes custom-account authorization for a transfer whose sender is the C-account. Soroban supplies the actual authorization payload and context vector. The contract restricts contexts, checks the current epoch, derives its domain-separated digest and invokes native ML-DSA verification selected by the stored public key length.

Rotation calls self require_auth, binding the candidate public key, expected epoch and proof through actual invocation arguments. Candidate possession uses a distinct domain, current epoch, account, network, key and immutable asset binding. State changes only after both verifications. No transfer occurs during rotation.

The read-only web service serves static assets, a saved evidence manifest, and bounded public classic-account reads. It holds no signing keys. User signing and funding are intentionally unavailable until onboarding gates are implemented.
