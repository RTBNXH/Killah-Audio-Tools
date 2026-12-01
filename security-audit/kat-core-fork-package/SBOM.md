# SBOM — KAT Core fork (Killah•Audio•Tools)

Package date: 2026-11-30. This is a simple, first-pass SBOM: upstream
base, build toolchain, and patched-file hashes. It does **not** cover the
full dependency tree (library versions were not pinned in a script for
the original build), and no build provenance or signed release hashes
exist yet. See `BUILD.md` "Known gaps in reproducibility".

## Upstream base

| Component | Value |
|---|---|
| Upstream project | Bitcoin Core |
| Repository | https://github.com/bitcoin/bitcoin |
| Tag | **v29.0** |
| Tag object | `be613e616f499adaf841042de54bdc8e5e885328` |
| Base commit (peeled, `v29.0^{}`) | **`f490f5562d4b20857ef8d042c050763795fd43da`** |
| Verified | `git ls-remote --tags https://github.com/bitcoin/bitcoin.git 'refs/tags/v29.0'` and `git ls-remote ... 'refs/tags/v29.0^{}'`, 2026-11-30 |

## Related upstream pin (ord fork — NOT part of this package)

| Component | Value |
|---|---|
| Upstream project | ord (Ordinals + Runes indexer) |
| Repository | https://github.com/ordinals/ord |
| Version | 0.29.1 |
| Commit | `d2ff0a789033e3d784048a23e856f15c54e88806` |

Full ord pin details are in `PINS.md`.

## Build toolchain (versions used for the recorded build)

| Tool | Version | Notes |
|---|---|---|
| OS | Ubuntu 24.04 (x86_64) | |
| g++ | 13.3.0 | |
| CMake | 3.28.3 | |
| git | 2.43.0 | |
| libevent (dev) | distro version, unpinned | `libevent-dev` |
| libboost (dev) | distro version, unpinned | `libboost-dev` and related |
| libsqlite3 (dev) | distro version, unpinned | `libsqlite3-dev` |
| libzmq3 (dev) | distro version, unpinned | `libzmq3-dev` |
| libminiupnpc (dev) | distro version, unpinned | `libminiupnpc-dev` |
| libnatpmp (dev) | distro version, unpinned | `libnatpmp-dev` |

Configure flags: `cmake -B build -DCMAKE_BUILD_TYPE=Release
-DBUILD_GUI=OFF -DBUILD_TESTS=OFF -DBUILD_BENCH=OFF`.
Build command: `cmake --build build -j2`.

## Patched files (sha256 of the post-diff file)

These hashes are of the KAT-modified files only. All other files in the
tree are byte-identical to upstream commit
`f490f5562d4b20857ef8d042c050763795fd43da`.

| File | sha256 |
|---|---|
| `src/chainparamsbase.cpp` | `bfde16b642eb27129055cacbbfa838a7b17f29de96262ec240068c99697c5168` |
| `src/chainparamsseeds.h` | `345a49ad932776ab744929d3490c7b86705251686978450002e698557b06f0a7` |
| `src/consensus/amount.h` | `b986496add513ffa1a942838d840343f010eefba2f9162f5beb44962b37b6653` |
| `src/consensus/params.h` | `49e670112f27f7b5bd8d837ab03429ffef4194948d75a79d00a452295a47e6d6` |
| `src/kernel/chainparams.cpp` | `9ebe8732e165cbd7fb4c727437b12988e5e82e416cf6ff3457a26d21449a88a3` |
| `src/pow.cpp` | `580deebb81dd90b06368fd2dbbca997db020c7e64b460662a0413344f1f2d15f` |
| `src/pow.h` | `611584624c5fce30d18993dca91d74470e7ae0a89deb6af0ae80c7d94aa5a3a8` |
| `src/validation.cpp` | `6270a19d0d36c067e0554bc9cd381c4905029df6897d16192b7f185d59ab1b66` |

## Patch file

| Item | Value |
|---|---|
| File | `CORE-DIFF.patch` |
| Lines | 3,635 |
| Diff stat | 8 files, +384 / −2897 |
| sha256 | `e576c8202a25db3695d019154a186e7c4897d42e839aa773ce5b5309ccf511d7` |

## Built artifacts (recorded, not reproduced in this package)

| Binary | Size (bytes) | Notes |
|---|---|---|
| `build/bin/bitcoind` | 14,604,752 | Post-Q29 rebuild, 2026-11-30 19:28 UTC |
| `build/bin/bitcoin-cli` | 1,226,896 | Post-Q29 rebuild |

`bitcoind --version` → `Bitcoin Core daemon version v29.0.0`.
No release hashes were published for these binaries; the sizes above are
from the build notes, not from a re-run.

## What this SBOM does not contain

- Full dependency-tree versions (the six `-dev` packages were installed
  from the distro without version pinning).
- Upstream Core's own vendored dependencies (leveldb, secp256k1, etc.)
  beyond what ships in the v29.0 tree at the pinned commit — a reviewer
  gets those exactly by checking out the pinned commit.
- Build provenance, reproducible-build attestation, or signed hashes.
- The ord fork (separate tree, separate package if needed).
