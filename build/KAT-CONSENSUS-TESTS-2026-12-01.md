# KAT consensus tests — item 9 (MAINNET-READINESS.md, R5 High), 2026-12-01

New KAT-specific consensus tests. No AuxPoW rework (auxpow_tests 8/8 + F1–F9
already cover it); no changes to consensus code — tests only.

## Files
- `build/core/src/test/kat_consensus_tests.cpp` — new unit suite (13 cases)
- `build/core/src/test/CMakeLists.txt` — wired in (1 line)
- `build/core/test/functional/feature_kat_consensus.py` — new, scenarios K1–K5
- `build/core/test/functional/test_runner.py` — registered (1 line)

## Coverage (unit, 13 cases)
- MAX_MONEY = 21,000,000 KAT; MoneyRange bounds
- Subsidy: 12.375 KAT era 0; halving boundaries at 840k/1.68M/2.52M blocks
- Premine: block 1 = 210,012.375 KAT; exactly the plain subsidy at heights
  0, 2, 3 and every halving boundary 1–32 (premine nowhere else)
- Total supply: era-by-era emission 20,789,999.916 KAT + premine =
  20,999,999.916 KAT, 0.084 KAT under the 21M cap (integer-halving dust)
- No tail emission: subsidy 1 sat in era 30, 0 from era 31 on, 0 at extreme heights
- Chainparams on all 5 networks: halving 840,000; spacing/timespan 150 s;
  DifficultyAdjustmentInterval 1; chain ID 0x4B41; strict chain ID;
  AuxPoW start height 0; no legacy blocks at height >= 1
- Genesis mainnet: hash 00000000099973…f4d878, merkle ce616b2a…d7fa46,
  time 1795937460, bits 0x1d00ffff, version 1, coinbase 12.5 KAT,
  "29/Nov/2026" in the coinbase scriptSig; regtest genesis hash
  52244eff…a08ccce4, same merkle root, bits 0x207fffff
- DigiShield: retarget values pinned (0 s → 0.88x, 150 s → ~unchanged,
  75 s → 0.94x, 300 s / very slow → +50% clamp, capped at pow limit when
  starting at the limit); PermittedDifficultyTransition bounds 3/4 and 3/2,
  including the pow-limit cap on the easy side; regtest min-difficulty
  escape documented (bounds NOT enforced on regtest — use mainnet params)
- AuxPoW required: 0x4B410104 with no auxpow → bad-auxpow; wrong chain ID
  0x0001 → bad-auxpow; legacy v1 header with valid PoW passes
  CheckProofOfWork by design (rejection lives in ContextualCheckBlockHeader,
  covered functionally by K4)

## Coverage (functional, fresh regtest datadir, K1–K5)
- K1 genesis values; K2 block-1 coinbase 210,012.375 KAT, blocks 2–6
  exactly 12.375 KAT; K3 every mined block version 0x4B410104 and every
  nBits step inside -25%/+50% (6 blocks at 150 s mocktime spacing);
  K4 mined legacy block rejected bad-auxpow, tip unmoved; K5 createauxblock
  chainid 19265.

## Results (run 2026-12-01 ~18:58 EST, existing build dir, -j2, no clean build)
- `bin/test_bitcoin --run_test=kat_consensus_tests` — 13/13 cases, 155/155 assertions, 0 fail
- `python3 test/functional/feature_kat_consensus.py --descriptors` — Tests successful, exit 0
- Regression: `auxpow_tests` still 8/8, 171/171; `feature_auxpow.py` F1–F9 still pass
- Rig nodes untouched (tests used only fresh datadirs under build/, cleaned up)

## Two test bugs found and fixed during the run (code was right both times)
1. My hardcoded 300 s retarget ignored the pow-limit cap: from 0x1d00ffff any
   upward step caps at the limit (observed 0x1d00ffff, not 0x1d011eb7). Fixed by
   testing upward moves from 0x1c00ffff and asserting the cap explicitly.
2. Functional test asserted nBits stays 0x207fffff on on-time solves; the
   divide-first remainder actually shaves one compact mantissa unit per block
   (~1e-7 relative drift). Replaced with the real property: every step inside
   the DigiShield bounds + total drift < 0.1% over 6 blocks.

## Open / not covered
- Halving boundaries cannot be mined to on regtest (840k blocks) — unit-test only.
- Full-suite run not done (26 known fork-intentional/environmental failures per
  AUXPOW-AUDIT-2026-12-01.md); only kat_consensus_tests + auxpow_tests +
  feature_auxpow.py were re-run.
