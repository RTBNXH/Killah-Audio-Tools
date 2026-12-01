# APPLY.md — reconstruct the KAT Core fork from upstream

This reconstructs the exact Killah•Audio•Tools (KAT) Core fork from the
pinned upstream commit plus the patch in this package. No other source is
needed. Nothing here changes consensus rules — it reproduces them.

## Prerequisites

- `git` (2.43.0 was used; any recent git works)
- Network access to `https://github.com/bitcoin/bitcoin.git`
- ~2 GB free disk for the full clone (see the shallow-clone note below)

## Steps

### 1. Clone Bitcoin Core at the pinned commit

```bash
git clone https://github.com/bitcoin/bitcoin.git kat-core
cd kat-core
git checkout f490f5562d4b20857ef8d042c050763795fd43da
```

That commit is the peeled commit of tag **v29.0** (tag object
`be613e616f499adaf841042de54bdc8e5e885328`). Confirm you are on it:

```bash
git rev-parse HEAD
# expected: f490f5562d4b20857ef8d042c050763795fd43da
```

The base commit was confirmed to exist upstream by
`git ls-remote https://github.com/bitcoin/bitcoin.git 'refs/tags/v29.0^{}'`
on 2026-11-30.

**Shallow-clone alternative** (avoids downloading the full history; the
patch does not need history):

```bash
git clone --depth 1 --branch v29.0 https://github.com/bitcoin/bitcoin.git kat-core
cd kat-core
git rev-parse HEAD   # must be f490f5562d4b20857ef8d042c050763795fd43da
```

Do NOT download a multi-hundred-MB tree when a shallow clone will do.
`git apply` works against the working tree regardless of history depth.

### 2. Apply the patch

From inside the `kat-core` checkout, with `CORE-DIFF.patch` from this
package in the current directory (or adjust the path):

```bash
git apply --check CORE-DIFF.patch   # must exit 0 with no output
git apply CORE-DIFF.patch
```

Verify the result matches the manifest:

```bash
git diff --stat
# expected: 8 files changed, 384 insertions(+), 2897 deletions(-)
```

and spot-check hashes (full list in `MANIFEST.md`):

```bash
sha256sum src/consensus/amount.h src/pow.cpp src/validation.cpp
# expected:
# b986496add513ffa1a942838d840343f010eefba2f9162f5beb44962b37b6653  src/consensus/amount.h
# 580deebb81dd90b06368fd2dbbca997db020c7e64b460662a0413344f1f2d15f  src/pow.cpp
# 6270a19d0d36c067e0554bc9cd381c4905029df6897d16192b7f185d59ab1b66  src/validation.cpp
```

### 3. Build

See `BUILD.md` for the full reproducible build instructions (OS,
dependency versions, configure flags, exact commands).

### 4. Sanity check the built daemon (private regtest only)

```bash
./build/bin/bitcoind --version
# expected: Bitcoin Core daemon version v29.0.0
```

Then run the regtest checks in `BUILD.md` §3. Do not connect to any public
network, do not sync, do not mine on mainnet — this is a private,
unlaunched chain. There are no seed nodes and no public peers.

## What this does NOT give you

- **Merged mining does not work from this package.** The patch carries only
  the AuxPoW parameter hook (`nAuxpowChainId` etc. in
  `src/consensus/params.h`); AuxPoW block validation and the `getauxblock`
  RPC are not implemented (Step 7 work). Do not claim merged mining is
  functional.
- **No KAT consensus tests.** The fork was built with `-DBUILD_TESTS=OFF`
  and no KAT-specific tests exist yet (see `BUILD.md`).
- **No checkpoints, no seeds, no DNS seed.** The chain has no seed nodes
  and no checkpoint code; it cannot bootstrap a public network as-is.
- **Signet cannot advance past genesis** (signer key discarded — see
  `MANIFEST.md`).
