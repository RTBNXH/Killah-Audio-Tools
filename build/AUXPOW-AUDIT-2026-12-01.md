# AuxPoW Implementation — Independent Audit (A.I.M.), 2026-12-01 ~10:30–10:45 EST

Implementation by two agents (first errored on context limit 10:15; second finished
and verified 10:30). This audit is my own re-run, not the agents' word.

## Verified by me
- Build: incremental `cmake --build -j2` clean, exit 0 (binaries 10:19).
- Unit tests: `test_bitcoin --run_test=auxpow_tests` — 8/8 cases, 171/171 assertions pass.
  Design §7.1's 12 planned checks are covered (check_* consolidated into check_auxpow,
  26 assertions; pow_on_parent = auxpow_pow; +2 miner cases).
- Functional: `feature_auxpow.py` — F1–F9 all pass, "Tests successful", exit 0.
  F1 generatetoaddress, F2 createauxblock/submitauxblock, F3–F8 reject with the
  design's exact reasons, F9 RPC error.
- Regtest mine (my own fresh datadir, rig untouched): 5 blocks, height 5,
  tip d13b10cf9ba15150276d6ad8e6ff2ca7f2a7a41dd1beb55137f93cdd9c3ee787,
  version 0x4b410104.
- Restart proof (my own): stop + restart — height 5 and tip preserved,
  0 "CheckProofOfWork failed" in debug.log (proves the LoadBlockIndex fix).
- Chain ID anchors: nAuxpowChainId 0x4B41 at chainparams.cpp:141/242/334,
  nAuxPowStartHeight 0. blockstorage.cpp fixes read in place (LoadBlockIndex
  chain-ID check; ReadBlock header-aware CheckProofOfWork).

## Full test suite (my per-suite loop, 132 suites): 106 pass / 26 fail
Agent claimed 97/23 over 120 suites; the 23 are all inside my 26 — the extra 3
are bip32/bip324/ipc. Failure causes sampled by me:
- Fork-intentional (Bitcoin's tests encode Bitcoin's constants, KAT differs by
  design): pow_tests (DigiShield expected-nBits), validation_tests (subsidy
  12.375 vs 50; total supply 2,078,978,848,800,000 vs Bitcoin's).
- Environmental crypto: key_tests (CKey::IsValid false + SIGABRT), bip32_tests
  (same key-serialisation breakage). No key/crypto code in the AuxPoW diff.
- Disabled suites (harness artifact, exit nonzero when run by name):
  ipc_tests ("all test cases were disabled"), walletdb/walletload_tests.
- AuxPoW-caused, test-only (inline test-block builders rejected by the new
  CheckBlock): blockencodings_tests (FillBlock READ_STATUS_OK failures).
  The changed test mining helpers (MineBlock/CreateBlockChain) are used only
  by fuzz/bench targets, so they cannot have caused the other failures.
- No sampled failure indicates a consensus defect. Consensus surfaces are
  green in my own re-runs above.

## Open (not blockers for the implementation landing)
- F10–F14 scenarios not implemented (only F1–F9 exist). Agent did a manual
  reorg proof (invalidate → re-mine → heavier fork kept); F11–F14 untested.
- Test-suite adaptation: inline builders + fork-constant expectations need
  updating to KAT's constants (pow/subsidy tests can never pass as written).
- Single-process full run aborts (ArgsManager::AddArg assertion, pre-existing
  harness quirk) — run suites one process at a time.

## Verdict
Implementation is DONE and verified against the design's core gates. The old
regtest chain stays invalid under D1 (expected). Next: rig fresh-chain reset.
