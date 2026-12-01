# BUILD.md — reproducible build instructions (KAT Core fork)

Source of record: `~/workspace/rtbnxh-chain/build/STEP2-NOTES.md` §2
(original build) and `~/workspace/rtbnxh-chain/build/Q29-FIX-NOTES.md` §3
(rebuild after the Q29 subsidy fix). These instructions reproduce that
build. Nothing here was re-run for this package — the build is recorded,
not re-executed; see the note at the end.

## Environment

- **OS:** Ubuntu 24.04 (x86_64)
- **Toolchain:** g++ **13.3.0**, CMake **3.28.3**, git **2.43.0**
- **Dependencies** (all six `-dev` packages present at build time):
  `libevent`, `libboost`, `libsqlite3`, `libzmq3`, `libminiupnpc`,
  `libnatpmp`. No versions were pinned in a script for the original
  build — that is a gap, not a feature (see "Known gaps" below). Install
  the distro's current versions of those packages on Ubuntu 24.04.
- **Disk:** 143 GB free at build time. Build directory is
  `build/core/build/` inside the fork checkout; binaries land in
  `build/core/build/bin/`.

## Steps

From the fork checkout (base commit + `CORE-DIFF.patch` applied, per
`APPLY.md`):

```bash
# 1. Configure — GUI, tests and bench off
cmake -B build -DCMAKE_BUILD_TYPE=Release -DBUILD_GUI=OFF \
  -DBUILD_TESTS=OFF -DBUILD_BENCH=OFF
# exit 0

# 2. Build (use -jN for your CPU count; the original used -j2)
cmake --build build -j2
# BUILD_EXIT:0
```

After the Q29 fix the rebuild was scoped to the two binaries:

```bash
cmake --build build -j2 --target bitcoind bitcoin-cli
# BUILD_EXIT:0 (~12.5 min on the original 1.5-CPU VM; the amount.h
# change triggered a wide rebuild, 114+ objects)
```

## Expected results

- `build/bin/bitcoind` — **14,604,752 bytes** (post-Q29 rebuild;
  14,608,984 bytes before the Q29 fix)
- `build/bin/bitcoin-cli` — **1,226,896 bytes**
- `bitcoind --version` → `Bitcoin Core daemon version v29.0.0`

## Regtest verification (private only — recorded, not re-run here)

The original build was verified on private regtest (fresh datadirs,
`-listen=0 -dnsseed=0`, daemon stopped cleanly). Summary from
STEP2-NOTES.md §3 and Q29-FIX-NOTES.md §4:

| Check | Result |
|---|---|
| Regtest genesis | `52244effc0295b498697a67ca9fae4d9834f5100933cef4c43a66499a08ccce4` (differs from Core's regtest genesis) |
| Block 1 coinbase | **210,012.375 KAT** (12.375 subsidy + 210,000 premine) |
| Blocks 2–4 coinbase | **12.375 KAT** each |
| DigiShield retarget | Blocks 1–4 bits/difficulty match the formula to the digit (150s spacing; see STEP2-NOTES.md §3) |
| Address HRP | regtest bech32 HRP is `bcrt` as built (see quirk in MANIFEST.md); main `kat`, test chains `tkat` |
| Mainnet genesis smoke | best block `00000000099973128de7aa365e79c0ef1493fd8f1e7ece02b0d7e3ed18f4d878`, height 0 — genesis assert passes |
| Deployments | bip34/66/65/csv buried at height 1, segwit at 0, taproot ALWAYS_ACTIVE at height 0, testdummy defined/inactive, no other active BIP9 deployment |

To reproduce the regtest checks yourself, mine with `setmocktime` pacing
(+150s per block — the DigiShield lesson from Step 2); mining many blocks
in a row without pacing stalls at the pow limit. The original verification
scripts and datadirs live in the local build tree
(`build/regtest3/`, `build/regtest-q29/`, `build/q29-verify.sh`) and are
not part of this package.

## KAT consensus tests — DO NOT EXIST YET

The fork was built with **`-DBUILD_TESTS=OFF`**. No KAT-specific
consensus, serialization, or validation tests were written. Core's
upstream tests exist in-tree but were not built or run for the fork, and
no KAT test covers the subsidy schedule, the DigiShield retarget, the
genesis values, or the AuxPoW hook. **Do not claim any KAT consensus
tests exist.** Adding them (and building with `-DBUILD_TESTS=ON`) is open
remediation work for audit §5.

## Known gaps in reproducibility

- Dependency versions were not pinned in a script (the six `-dev`
  packages were installed by hand from the distro). A future build on a
  newer Ubuntu point release may resolve different versions.
- No SBOM or release-hash publication existed for the original binaries;
  this package's `SBOM.md` records what is known (upstream base,
  toolchain versions, patched-file hashes) but does not cover the
  dependency tree.
- No build provenance (no signed attestation, no reproducible-build
  comparison across two machines) exists yet.
- The original build ran on a VM whose `/usr` was repeatedly wiped by
  runtime restarts and restored by os-intent replay; the deps were
  verified present (6/6) before each build. That fragility is recorded
  in STEP2-NOTES.md and is not part of the build procedure.
