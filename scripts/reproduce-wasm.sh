#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
export RUSTUP_TOOLCHAIN=${RUSTUP_TOOLCHAIN:-nightly-2025-09-05}
stellar_cli=${STELLAR_CLI:-stellar}
case $(rustc -V) in
  *af00ff2ce*) ;;
  *) printf 'Expected the pinned WASM compiler af00ff2ce.\n' >&2; exit 1 ;;
esac
case $("$stellar_cli" --version) in
  'stellar 30.1.0 '*) ;;
  *) printf 'Expected Stellar CLI 30.1.0.\n' >&2; exit 1 ;;
esac

output=$(mktemp -d)
trap 'rm -rf "$output"' EXIT
manifest=contracts/qshield-account/Cargo.toml
"$stellar_cli" contract build --locked --manifest-path "$manifest" --out-dir "$output/standard"
"$stellar_cli" contract build --locked --manifest-path "$manifest" --features hybrid --out-dir "$output/hybrid"
cmp "$output/standard/qshield_account.wasm" deployments/qshield_account.wasm
cmp "$output/hybrid/qshield_account.wasm" deployments/qshield_hybrid_account.wasm
shasum -a 256 deployments/qshield_account.wasm deployments/qshield_hybrid_account.wasm
