# Reproducible build — KAT-Ord / KAT Core

Date: 2026-11-30. Written as part of the ORD-03 supply-chain remediation.
Anchored on `PINS.md` (exact upstream commits) and `SBOM.md` (pinned
versions + artifact hashes). Goal: anyone with the pinned inputs must be
able to rebuild the same binaries and verify them.

## Pinned inputs

| Input | Pin | Where recorded |
|---|---|---|
| ord upstream | 0.29.1, commit `d2ff0a789033e3d784048a23e856f15c54e88806` | `PINS.md`, `SBOM.md` |
| Bitcoin Core upstream | v29.0, commit `f490f5562d4b20857ef8d042c050763795fd43da` | `PINS.md`, `SBOM.md` |
| Rust toolchain | 1.95.0 | `build/ord/rust-toolchain.toml`, `Cargo.toml` (`rust-version`) |
| Rust dependencies | `build/ord/Cargo.lock` (committed) | `build/ord/Cargo.lock` |
| Docker base images | digests in `SBOM.md` | `build/ord/Dockerfile` (`FROM …@sha256:…`) |
| bitcoind tarball | SHA-256 `a681e4f6…` (see `SBOM.md`) | `build/ord/deploy/setup` |
| ord release archive | SHA-256 `9c25c1cf…` (linux-gnu; see `SBOM.md`) | `build/ord/install.sh` |

## Rebuilding ord (KAT-Ord fork)

```sh
git clone https://github.com/ordinals/ord.git kat-ord
cd kat-ord
git checkout d2ff0a789033e3d784048a23e856f15c54e88806
# Apply the KAT diff (10 code files + README; see build/STEP3-NOTES.md §1).
# The working tree in build/ord is that diff applied; it is not yet pushed
# (see "What is still open" in the remediation notes).
rustup toolchain install 1.95.0   # rust-toolchain.toml pins this channel
cargo build --locked --bin ord --release
./target/release/ord --version    # ord 0.29.1
```

Rules: always `--locked` (never let Cargo re-resolve dependencies);
never substitute an unpinned `stable` toolchain. `cargo check` and the
targeted test suites for the remediation are:

```sh
cargo check --release --locked
cargo test --release --locked --lib -- content_security_policy content_response decompress
```

## Verifying a downloaded ord release (install.sh)

```sh
./install.sh --tag 0.29.1 --to ~/bin
```

`--tag` is required (no silent `latest`). The script downloads the
archive to a temp file, verifies its SHA-256 against the pinned hash in
`install.sh`/`SBOM.md` (or an explicit `--sha256`), and only then
extracts. It exits 1 with nothing installed on a missing tag, an
unpinned tag/target without `--sha256`, or a hash mismatch. Upstream
publishes no checksum/signature for its releases (verified 2026-11-30),
so the pinned hash is the verification mechanism — see `SBOM.md` for the
provenance caveat.

## Verifying the bitcoind tarball (deploy/setup)

`deploy/setup` pins Core **v29.0** (the fork base — the old script
downloaded 30.0) and, before extracting, verifies the tarball twice:
against Bitcoin Core's published
`https://bitcoincore.org/bin/bitcoin-core-29.0/SHA256SUMS`, and against
the pinned hash in the script / `SBOM.md`. Either check failing aborts
the deploy (`set -euxo pipefail`).

Stronger, manual step (recommended before any production deploy):
GPG-verify `SHA256SUMS.asc` against the Bitcoin Core release signing
keys (the `.asc` file for 29.0 holds detached signatures from the
release builders):

```sh
gpg --keyserver keyserver.ubuntu.com --recv-keys <bitcoin-core-release-key>
gpg --verify SHA256SUMS.asc SHA256SUMS
```

Key fingerprints are published by Bitcoin Core at
https://bitcoincore.org/en/download/ — import only fingerprints from
that page, never from an unverified source. This step is not yet
automated in `deploy/setup` (keyserver access in the deploy environment
is not guaranteed); the automated SHA-256 gates above are the enforced
minimum.

## Deploying a pinned commit (deploy/checkout)

```sh
./deploy/checkout <BRANCH> <REMOTE> <CHAIN> <DOMAIN> <COMMIT>
# e.g. ./deploy/checkout main ordinals/ord regtest example.com d2ff0a789033e3d784048a23e856f15c54e88806
```

`<COMMIT>` is required. The script resolves it to a full hash, checks
that branch out at exactly that commit, verifies
`git rev-parse HEAD` equals it, and only then runs `deploy/setup`.

## Docker build and hardened run

```sh
docker build -t kat-ord:0.29.1 .
docker run --read-only \
  --cap-drop=ALL --cap-add=NET_BIND_SERVICE \
  --security-opt=no-new-privileges:true \
  --tmpfs /tmp:rw,noexec,nosuid,nodev \
  -v ord-data:/var/lib/ord \
  -p 80:80 -p 443:443 kat-ord:0.29.1 server --http --https
```

The image runs as the unprivileged `ord` user (mirroring
`deploy/ord.service`). `NET_BIND_SERVICE` is the one capability kept,
because the service binds 80/443 as a non-root user (systemd grants the
same via `AmbientCapabilities=CAP_NET_BIND_SERVICE`). The data/index
directory must be a writable volume under a read-only rootfs.

## What is NOT yet reproducible / verified

- **No signed release provenance from upstream ord**: releases carry no
  checksums, signatures, or attestations (verified 2026-11-30). The
  pinned-hash mechanism in `install.sh` detects later substitution but
  cannot prove the originally-measured artifact is what upstream built.
  Re-check the release page when pinning a new version; if upstream
  starts publishing checksums or attestations, switch `install.sh` to
  them.
- **GPG verification of Core's SHA256SUMS.asc is manual** (see above),
  not automated in `deploy/setup`.
- **No published release hash for the KAT-built binaries**: the local
  `target/release/ord` (32,893,800 bytes, Step 3) and the Core fork
  build have no published hash. Publish one (SHA-256 of the binary +
  the exact inputs above) when a release is cut.
- **The KAT diffs are uncommitted working-tree changes** (ord 10 files +
  README, Core 8 files) and have not been pushed; a rebuild from a
  clean clone requires the diff to be published first.
- **Core fork build** was done with `-DBUILD_TESTS=OFF` and a manual
  `apt-get` dependency install (see `build/STEP2-NOTES.md` §2); there
  is no pinned, scripted Core dependency install or Core SBOM yet.
