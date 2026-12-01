# SBOM — KAT-Ord / KAT Core release artifacts (simple, pinned)

Date: 2026-11-30. Scope: the pinned versions and hashes of the release
artifacts used to build and deploy KAT-Ord (ord 0.29.1 fork) and its
Bitcoin Core v29.0 base. Written as part of the ORD-03 supply-chain
remediation. The authoritative dependency lockfile for the ord tree is
`build/ord/Cargo.lock` (committed in the tree; every build uses
`--locked`). A full crate-level listing can be dumped with
`cargo metadata --format-version 1` in `build/ord`.

Upstream pins (commit/tag objects) are recorded in `PINS.md`; this file
records the *artifact hashes* measured against those pins.

## ord 0.29.1 release (upstream)

- Repository: https://github.com/ordinals/ord
- Tag: `0.29.1`; tag object `5754f92c2188ea6dc8b7d4d906df39960b3a88ef`
- Commit (peeled): `d2ff0a789033e3d784048a23e856f15c54e88806`
- KAT fork diff vs that commit: 10 code files + `README.md` (see
  `build/STEP3-NOTES.md` §1; `git -C build/ord diff --stat
  d2ff0a789033e3d784048a23e856f15c54e88806`).

### Release archive hashes (measured 2026-11-30)

Upstream publishes **no** checksum, signature, or attestation file with
its releases (checked 2026-11-30: `ord-0.29.1-*.tar.gz.sha256`,
`SHA256SUMS`, `*.sig`, `checksums.txt` all 404; the release workflow
`build/ord/.github/workflows/release.yaml` + `bin/package` publishes
only the archive). The hashes below were therefore measured from the
GitHub release asset downloaded over HTTPS on 2026-11-30, and are pinned
in `build/ord/install.sh` (`pinned_sha256()`). A pinned hash detects any
*later* substitution of the artifact; it is not a publisher signature.

| Target | Archive | Size (bytes) | SHA-256 |
|---|---|---|---|
| x86_64-unknown-linux-gnu | `ord-0.29.1-x86_64-unknown-linux-gnu.tar.gz` | 11,712,088 | `9c25c1cf4ab508c0b80648611827448737a09b5b39c39413b097136b22ba31ce` |

Other targets (aarch64-apple-darwin, x86_64-apple-darwin,
x86_64-pc-windows-msvc) have **no pinned hash yet** — `install.sh`
refuses to install them without an explicit `--sha256`. To pin one,
download the archive over HTTPS, record its SHA-256 here and in
`install.sh`, and re-verify the install end to end.

Locally built binary (Step 3, regtest): `build/ord/target/release/ord`,
`ord 0.29.1`, 32,893,800 bytes. No release hash is published for it yet;
see REPRODUCIBLE-BUILD.md for the rebuild procedure.

## Bitcoin Core v29.0 (fork base; bitcoind tarball)

- Repository: https://github.com/bitcoin/bitcoin
- Tag: `v29.0`; tag object `be613e616f499adaf841042de54bdc8e5e885328`
- Commit (peeled): `f490f5562d4b20857ef8d042c050763795fd43da`
- Published hashes: https://bitcoincore.org/bin/bitcoin-core-29.0/SHA256SUMS
  (28 entries; fetched 2026-11-30). `deploy/setup` verifies the tarball
  against this file *and* against the pinned hash below before extracting.

| Artifact | SHA-256 |
|---|---|
| `bitcoin-29.0-x86_64-linux-gnu.tar.gz` | `a681e4f6ce524c338a105f214613605bac6c33d58c31dc5135bbc02bc458bb6c` |

Note: `SHA256SUMS.asc` for this release contains 16 detached PGP
signature blocks, not a clearsigned hash list — verify it with GPG
against the Bitcoin Core release signing keys for the strongest check
(see REPRODUCIBLE-BUILD.md). The hash check in `deploy/setup` is the
automated gate; GPG verification is the manual, stronger step.

## Rust toolchain

- Pinned channel: **1.95.0** (`build/ord/rust-toolchain.toml`;
  `Cargo.toml` declares `rust-version = "1.95.0"`).
- Never build release artifacts with an unpinned `stable` toolchain.
  `deploy/setup` runs `rustup toolchain install 1.95.0` (no
  `rustup update stable`); the Dockerfile builds from the digest-pinned
  `rust:1.85.0-bookworm` image and `cargo build --locked`.

## Docker base images (digest-pinned)

Digests verified 2026-11-30 against Docker Hub
(`hub.docker.com/v2/repositories/library/<repo>/tags/<tag>`) and
independently against the registry API (`docker-content-digest` response
header); both sources agree.

| Image | Tag | Digest (manifest list) |
|---|---|---|
| `rust` | `1.85.0-bookworm` | `sha256:0ff31c9ffa641a62e48d543fb00b4960955ea375f40776f40f585b89e654cc5e` |
| `debian` | `bookworm-slim` | `sha256:e67eeead736ff7bbe258ef088bff683635c561b1fcfefad0806c1df4ab49ce0e` |

Note: `bookworm-slim` is a rolling tag (last updated 2026-11-24 at the
time of pinning); the digest freezes it as of 2026-11-30. Re-pin
deliberately when the base image must move, and record the new digest
here.

## Debian package (Docker runtime stage)

| Package | Version | Source |
|---|---|---|
| `openssl` | `3.0.20-1~deb12u2` | bookworm main (`Packages.gz`, verified 2026-11-30) |

Pinned in `build/ord/Dockerfile`
(`apt-get install -y --no-install-recommends openssl=3.0.20-1~deb12u2`).

## KAT Core fork (for reference)

- Base: Core v29.0, commit `f490f5562d4b20857ef8d042c050763795fd43da`.
- Fork diff: 8 files, +384/−2897 vs base (see `build/STEP2-NOTES.md` §1
  and `build/Q29-FIX-NOTES.md`). No release binary or release hash is
  published for the fork yet; the Step 2 build is a local
  `-DBUILD_TESTS=OFF` CMake build (see REPRODUCIBLE-BUILD.md).
