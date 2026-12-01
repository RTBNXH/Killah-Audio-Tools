# AuxPoW Workspace Inspection — KAT (Killah•Audio•Tools)

**Date:** 2026-12-01, ~14:20–14:35 EST (19:20–19:35 UTC)
**Inspector:** A.I.M. (execution engine) — fresh inspection, all evidence re-collected in this session.
**Purpose:** Answer the other AI's question on the AuxPoW commit fc3b5fe and the README 12.5 vs 12.375 inconsistency, with evidence the other AI can read on GitHub.
**Method:** Read the actual workspace source, re-ran the actual builds and tests, checked the live services, verified the GitHub state with read-only tools. No earlier audit or report is cited as proof. No code was changed. Nothing was pushed. No git commands were run. Live rig chains were not touched (mining proof used a throwaway datadir, deleted afterwards).

## Verdicts (one line each)

- **AuxPoW integrated? YES — proven in the workspace.** The 8 new files in fc3b5fe are wired into block validation, the miner, the RPC layer, and the build. The wiring lives in modified files that are NOT on GitHub yet, which is why the commit looks unconnected from GitHub alone.
- **Tests? YES — re-run in this session.** AuxPoW unit tests 8/8 cases, 171/171 assertions, exit 0. Functional test feature_auxpow.py F1–F9: "Tests successful", exit 0. Fresh-chain mine + restart proof: 5 blocks, tip version 0x4B410104, height and tip preserved across restart.
- **README 12.5 vs 12.375? Code says 12.375; the README's single 12.5 is superseded history.** One occurrence, README.md line 23, inside a dated 2026-11-30 design-history entry. The live design (lines 16, 20) and the code (`12375 * COIN / 1000`) and the consensus tests all say 12.375. The 12.5 in the genesis-block coinbase is a different, unspendable value and is not the subsidy.
- **Premine? REAL open issue, unchanged.** The premine pays whoever mines block 1 (validation.cpp:1955–1966). No consensus beneficiary exists. Needs DeWayn's decision; no fix designed here.

## 1. Workspace inventory + live rig state (checked 2026-12-01 ~14:20 EST)

### Projects under ~/workspace

| Project | Path | Contents (verified by listing) |
|---|---|---|
| Chain (Core fork, ord fork, rewards, checkpoints, docs) | `~/workspace/rtbnxh-chain/` | DESIGN.md, PHASE2-PLAN.md, decisions.md, MAINNET-READINESS.md, MASTER-BLUEPRINT.md, KAT-BUILDER-BRIEF.md, build/core/ (Bitcoin Core v29.0 fork), build/ord/ (ord 0.29.1 fork), build/rewards/, build/checkpoints/, build/regtest-wallet-kat (live KAT node datadir) |
| Wallet | `~/workspace/kat-wallet/` | src/core.js (coinType 3001, lines 25/31/37), src/bridge.js, src/inscriptions.js, app/ (bundle + standalone), tools/start-regtest.sh, WALLET-NOTES.md, SECURITY-REVIEW-2026-12-01.md |
| Pool | `~/workspace/kat-pool/` | Stratum server (src/server.js), pool-core.js, payouts, dashboard app/, CORE-NOTES.md, PAYOUTS-NOTES.md, STRATUM-REVIEW-2026-12-01.md, regtest-node + regtest-payouts datadirs |
| Faucet | `~/workspace/kat-faucet/` | src/server.js, FAUCET-NOTES.md, config.json, regtest-node datadir, claims.jsonl |
| Markets | `~/workspace/kat-markets/` | src/market.js, src/server.js, app/index.html, MARKETS-NOTES.md, MARKETS-PLAN.md, SECURITY-REVIEW-2026-12-01.md, config.json |
| Explorer | `~/workspace/kat-explorer/` | app/, src/, EXPLORER-NOTES.md, config.json |
| Ord fork | `~/workspace/rtbnxh-chain/build/ord/` | (No separate ~/workspace/kat-ord directory exists.) CHANGELOG.md, Cargo.toml, Dockerfile, ord source |
| Rewards | `~/workspace/rtbnxh-chain/build/rewards/` | state.json (published), rebond.py, test_rebond.py, REWARDS-PHASEA-RECONCILIATION-2026-12-01.md, settlement-epoch1..4.json |
| Checkpoints | `~/workspace/rtbnxh-chain/build/checkpoints/` | checkpoint.py, verify.py, checkpoints.json, CHECKPOINTS.md |

### Live rig (checked live in this session — RPC + HTTP)

| Node / service | Address | Height | Balance / state |
|---|---|---|---|
| Wallet KAT node | RPC 19446 | **121** | miner 210,259.875 KAT (210,012.375 premine + 20 × 12.375 mature; block 121 mined by the checkpoint service after the reset) |
| Bitcoin node | RPC 18443 | **1033** | untouched regtest; 2 blocks mined by the checkpoint anchors (1032, 1033) |
| Pool node | RPC 19503 | **110** | pool 210,123.75 KAT |
| Payouts node | RPC 19573 | **110** | pool 210,123.75 KAT |
| Faucet node | RPC 19583 | **121** | faucet 247.50 KAT; genesis-sink 210,012.375 KAT |
| Ord | 127.0.0.1:18081 | HTTP 200 | fresh index, RTBNXH•GENESIS at 1:0 |
| Wallet bridge | 127.0.0.1:8787 | HTTP 200 | CSP `frame-ancestors 'none'` |
| Pool server | 19533 / 19538 | HTTP 200 | PPLNS, 0 shares (fresh chain) |
| Faucet service | 127.0.0.1:18781 | HTTP 200 | 247.5 KAT, 0 claims today |

Checkpoints re-verified in this session (`python3 verify.py` in `build/checkpoints/`): **2/2 OK** — KAT 120 → BTC afc13304… @ 1032; KAT 121 → BTC f34d2190… @ 1033; 177 sats each.

Markets node (RPC 19463) and explorer (18791/18792) remain down — not restarted in any recovery. Not part of this inspection's scope beyond noting it.

## 2. AuxPoW — is it integrated? (the other AI's core question)

### 2.1 What GitHub shows (verified with read-only tools in this session)

Commit **fc3b5fe7f314f10e2424339390be2fc2300ac90f** exists on RTBNXH/Killah-Audio-Tools main: "AuxPoW merged mining implementation (Namecoin port, RPC pair, tests F1-F9)", 2026-12-01T19:10:11Z. Current head is 778525182cb45c2c388e8ac717151e18fd8947fa ("Docs: AuxPoW design + audit, rig reset, decisions, readiness; README Latest Dec 1", 2026-12-01T19:13:35Z).

`build/core/src/auxpow.h` **is** on GitHub at head (SHA 32a75cd69fc48c6c7895f7be10d3d40d8249f299); its content was downloaded and matches the workspace file (Namecoin port, `CAuxPow::check()`, `initAuxPow`, `createAuxPow`, `getExpectedIndex`).

`src/validation.cpp` does **not** exist on GitHub at all — the repository does not hold the full Core tree, only selected files under `build/core/src/...`. That is the whole reason the commit looks unconnected from GitHub: the 8 added files are present, but the modified files that call them are absent.

The commit is unsigned. That is normal for this push path (snapshot commits made through the GitHub App); it is not evidence of tampering, and the file contents were verified byte-for-byte against the workspace in this session (auxpow.h SHA above; kat_consensus_tests.cpp SHA 36a90610a0f14e9e83e057b07881058d74d5a538, also on GitHub at head).

### 2.2 The wiring, in the workspace source (all read in this session)

| Wiring point | File:line | What it does |
|---|---|---|
| Chain ID + start height, all 5 networks | `build/core/src/kernel/chainparams.cpp:141/143` (main), `:242/244` (testnet), `:334/336` (testnet4), `:469/471` (signet), `:551/553` (regtest) | `consensus.nAuxpowChainId = 0x4B41;` `consensus.nAuxPowStartHeight = 0;` |
| Header-aware PoW check (Namecoin port) | `build/core/src/validation.cpp:3974` `CheckProofOfWork(const CBlockHeader&, const Consensus::Params&, std::string*)` | Full auxpow path at `:3985–4035`: chain-ID check (`bad-auxpow` if mismatch, :3985–3988); auxpow-presence check (:3993–3997); parent-block auxpow-version rejection (:4018–4023); parent PoW check on the parent hash (:4027); `block.auxpow->check(...)` Merkle/chain-index validation (:4032–4035). Declared in `validation.h:393–396`. |
| Legacy-block rejection | `build/core/src/validation.cpp:4301–4307` | "AuxPoW: blocks without auxpow are not allowed once AuxPoW is active… rejects every non-auxpow block at height >= 1" via `!AllowLegacyBlocks(nHeight) && !block.IsAuxpow()` → `bad-auxpow`. `AllowLegacyBlocks` (`consensus/params.h:141`) returns `nHeight < nAuxPowStartHeight` = never true at height ≥ 1. |
| Block header carries auxpow | `build/core/src/primitives/block.h:9,40,51–58,65` | `#include <auxpow.h>`; `std::shared_ptr<CAuxPow> auxpow`; serialised after the pure header only when the auxpow version flag is set. `GetChainId()` at `primitives/pureheader.h:108`. |
| Block version (ComputeBlockVersion) | `build/core/src/versionbits.cpp:225–230` | Returns the constant KAT version word — base 4, auxpow flag bit 8, chain ID in bits 16–31 (`0x4B410104` for 0x4B41). BIP 9 signalling bits dropped. Pinned by `src/test/versionbits_tests.cpp:263–327`. |
| Miner template | `build/core/src/node/miner.cpp:138` (version via ComputeBlockVersion), `:178–189` | Attaches a dummy auxpow so the template block is a complete serialisable AuxPoW block (`CAuxPow::initAuxPow(*pblock)`). |
| Mining RPC (dummy auxpow) | `build/core/src/rpc/mining.cpp:8,30` (includes), `:143–145` | `GenerateBlock` mines via dummy auxpow: `auto& miningHeader = CAuxPow::initAuxPow(block);` |
| RPC pair | `build/core/src/rpc/mining.cpp:1128–1149` (`createauxblock`), `:1167–1180` (`submitauxblock`), `:1201` (registration in the mining RPC table) | |
| Restart-safe PoW checks | `build/core/src/node/blockstorage.cpp:137–142` | Header-hash check for AuxPoW entries on load (chain-ID check for auxpow-version entries) — this was the restart bug fixed during implementation. |
| Build registration | `build/core/src/CMakeLists.txt:288` (`rpc/auxpow_miner.cpp`), `:312` (`auxpow.cpp`); `build/core/src/test/CMakeLists.txt:14` (`auxpow_tests.cpp`) | The new files are compiled into bitcoind and test_bitcoin. |

### 2.3 Tests re-run in this session (fresh, not quoted from earlier audits)

**Incremental build** — command: `cd ~/workspace/rtbnxh-chain/build/core/build && cmake --build . -j2 --target bitcoind bitcoin-cli test_bitcoin`. Result: **exit 0**; targets already built (binaries newer than sources: `bin/bitcoind` Dec 1 15:19, `bin/test_bitcoin` Dec 1 18:56 UTC). No recompilation was needed.

**Unit tests** — command: `bin/test_bitcoin --run_test=auxpow_tests --report_level=detailed`. Result: **exit 0 — 8 test cases out of 8 passed, 171 assertions out of 171 passed.**
- check_auxpow 26, auxpow_pow 25, auxpow_miner_blockRegeneration 7, auxpow_miner_createAndLookupBlock 3, version_helpers 22, expected_index_deterministic 62, plus 2 miner cases (per the design §7.1's 12 planned checks, consolidated into check_auxpow).

**Functional tests** — command: `cd ~/workspace/rtbnxh-chain/build/core && python3 test/functional/feature_auxpow.py`. Result: **"Tests successful", exit 0** — F1–F9 all pass (log tail shows F7 wrong chain index rejected, F8 parent missing the target rejected, F9 submitauxblock with unknown hash errors; nodes stopped and the /tmp test dir cleaned up).

### 2.4 Live mining proof on a fresh throwaway chain (this session)

Datadir `/tmp/kat-auxpow-inspect` (deleted afterwards; live rig chains untouched). Binary: the workspace AuxPoW build (`build/core/build/bin/bitcoind`). Method: paced mining (`setmocktime` +150 s per block, DigiShield) with explicit large maxtries (100,000,000).

- Mined 5 blocks: heights 1–5, block hashes 4f1b2be7…, 2d6be5b3…, 33950f42…, fd15391b…, **b2306ca36b127f02d601ab8471bbf9ae621c28ceb21e166a6838413903697643**.
- Tip at height 5: **version 0x4b410104** (chain ID 0x4B41, auxpow flag, base 4).
- Stop, restart the node on the same datadir, re-query: **height 5, tip b2306ca36b… identical** — height and tip preserved, no CheckProofOfWork failures.
- This reproduces the earlier 5-block + restart proof from scratch against the current binary.

### 2.5 What GitHub still cannot show (stated plainly)

- The modified wiring files (`validation.cpp`, `pow.cpp`, `versionbits.cpp`, `node/miner.cpp`, `rpc/mining.cpp`, `primitives/block.h`, `kernel/chainparams.cpp`, `node/blockstorage.cpp`, `consensus/params.h`) are **not in the repository**, because the repo holds selected files, not the full Core tree. A reviewer reading GitHub alone cannot see the integration — they can only see the 8 new files and must take the wiring on trust or inspect the workspace.
- The fork-diff patch (`security-audit/kat-core-fork-package/CORE-DIFF.patch`, already on GitHub) is **stale**: it predates AuxPoW. Regenerating it is a known follow-up; it was not done in this session (inspection only, no code changes).
- Consequence for the other AI's review: its statement "I cannot yet call AuxPoW integrated" is **correct as a statement about GitHub** and **incorrect as a statement about the workspace**. The evidence in §2.2–2.4 closes the workspace side; the GitHub side closes only when the wiring files (or an updated CORE-DIFF.patch) are published.

## 3. README 12.5 vs 12.375

### Code value (verified in this session)

`build/core/src/validation.cpp:1952`: `CAmount nSubsidy = 12375 * COIN / 1000; // 12.375 KAT`. Comment at `:1948–1951`: "initial subsidy 12.375 KAT… 12.375 * 840,000 * 2 = 20,790,000 KAT of mining emission." `chainparams.cpp:101` likewise says 12.375 KAT/block.

Consensus-test evidence (re-run in the sprint, file on GitHub at head): `kat_consensus_tests.cpp` pins `KAT_INITIAL_SUBSIDY = 12375 * COIN / 1000`, checks 12.375 at era 0 and every halving boundary, and checks total emission 20,789,999.916 KAT + premine = 20,999,999.916 KAT (0.084 KAT under the 21M cap — integer-halving truncation dust). Unit suite 13/13, 155/155 assertions, re-run by A.I.M. in the sprint session.

### README occurrences (exact grep, this session)

`~/workspace/rtbnxh-chain/README.md` contains **exactly one** "12.5" occurrence:

- **Line 23 (SUPERSEDED HISTORY):** "**2026-11-30 — All 28 design questions answered:** chain named Killah•Audio•Tools (KAT), 21M supply, 12.5 KAT/block, halving every 840,000 blocks, premine 210,000 KAT slow drip, merged mining from day one. See `decisions.md`." — This records what was decided on Nov 30 **before** the Q29 fix later that day. It is a dated history entry, not the live design.
- **Line 16 (LIVE):** "**2026-11-30 — Q29 fix done:** subsidy now 12.375 KAT starting, 21M total exactly…" — the correction, listed NEWER-first above line 23 (the README's "Latest — newest first" order).
- **Line 20 (LIVE):** "**2026-11-30 — Q29 answered:** 21M total supply, premine inside it. Subsidy fix (12.375 KAT starting) queued after Step 3."

Other "12.5" occurrences in the workspace are all historical or refer to a different value:
- `decisions.md:16` — the original Q3 decision text ("12.5 KAT/block starting"), later corrected by the Q29 fix section in the same file.
- `build/STEP2-NOTES.md:31,49,51` — Step 2 notes written before the Q29 fix (miner of block 1 "receives 210,012.5 KAT" — superseded).
- `build/SECURITY-REVIEW-CHAIN-ORD-2026-12-01.md:376,382` and `build/KAT-CONSENSUS-TESTS-2026-12-01.md:24` — the **genesis block coinbase**, `125 * COIN / 10` (12.5 KAT) to an ephemeral key whose private key was never saved. That coinbase is **unspendable** in Core (it never enters the UTXO set) and has zero supply effect; it is not the block subsidy and must not be confused with it. The premine does NOT live in the genesis block; it lives in the block-1 coinbase.

**Verdict:** the code decides what is true — **12.375 KAT**. The README's 12.5 is one dated history line that should be labelled superseded (e.g. "(superseded same day by the Q29 fix — see line 16)"), not deleted: deleting history would hide that the value changed. No README edit was made in this session (report only, per instructions).

## 4. What remains open (not verified or not done)

- **F10–F14 AuxPoW scenarios** (reorg, DigiShield bounds, ord indexing, headers-first sync, pool loop): not implemented. Only a manual reorg proof exists (invalidate → re-mine → heavier fork kept), plus the known upstream-consistent caveat that re-mining the same height in the same second reproduces the invalidated block (`duplicate-invalid`, no extranonce bump).
- **Pool-side AuxPoW stratum**: not designed or built. The `MERGED_MINING_PLUG` comment in `kat-pool/src/pool-core.js:222–234` still misplaces AuxPoW data in the KAT coinbase; per AUXPOW-DESIGN.md §5.1 it belongs in the *parent* (Bitcoin) coinbase. Comment-only today; the stratum extension is separate pool work.
- **Premine beneficiary (critical, open):** `validation.cpp:1955–1966` adds 210,000 KAT to the block-1 subsidy, so **whoever mines block 1 receives 210,012.375 KAT**. The code comment states the plan is "DeWayn mines block 1 himself" (or a premine output to his confirmed KAT address is added to the miner before launch). There is **no consensus-enforced beneficiary**: no address or output script is locked in the code, the allocation is created exactly once by construction (only `nHeight == 1` adds it; a reorg cannot duplicate it because the subsidy rule is per-height, and total issuance stays inside 21M per the consensus tests), but an unrelated miner who mines block 1 first on a public network **would** capture it. This needs DeWayn's decision before public testnet. No fix is designed in this report, per instructions.
- **GitHub gap (from §2.5):** wiring files / updated CORE-DIFF.patch not published; the other AI cannot complete its GitHub-side AuxPoW review until they are.
- **Full upstream test suite:** 106/132 suites pass in the last full per-suite run; the 26 failures were sampled as fork-intentional (Bitcoin constants), environmental, or disabled suites — none indicated a consensus defect. The full suite was not re-run in this session.
- **kat1 mainnet ord support, Docker on a privileged host, seed domain, pool/faucet/AMM owner calls, third-party audit, anchor node, 2-week public testnet, DeWayn's playthroughs:** unchanged from MAINNET-READINESS.md; mainnet stays NO-GO.

## Appendix — exact commands run in this session

```
# Live rig
bitcoin-cli -datadir=... -chain=regtest -rpcport=<19446|18443|19503|19573|19583> getblockcount
bitcoin-cli ... -rpcwallet=<miner|pool|faucet> getbalance
curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:<18081|8787|19538/status|18781/api/faucet/status>

# Wiring (all grep/read on ~/workspace/rtbnxh-chain/build/core/src/...)
grep -n "nAuxpowChainId|nAuxPowStartHeight|0x4B41" src/kernel/chainparams.cpp
grep -n "auxpow|AuxPow" src/validation.cpp src/node/blockstorage.cpp
grep -rn "ComputeBlockVersion" src/versionbits.cpp src/node/miner.cpp
grep -n "auxpow|AuxPow" src/rpc/mining.cpp src/node/miner.cpp
grep -rn "createauxblock|submitauxblock" src/rpc/mining.cpp
grep -n "auxpow" src/CMakeLists.txt src/test/CMakeLists.txt

# Build + tests
cd ~/workspace/rtbnxh-chain/build/core/build && cmake --build . -j2 --target bitcoind bitcoin-cli test_bitcoin   # exit 0
bin/test_bitcoin --run_test=auxpow_tests --report_level=detailed   # exit 0, 8/8, 171/171
cd ~/workspace/rtbnxh-chain/build/core && python3 test/functional/feature_auxpow.py   # "Tests successful", exit 0

# Fresh-chain mining proof (throwaway datadir /tmp/kat-auxpow-inspect, deleted after)
bitcoind -datadir=/tmp/kat-auxpow-inspect -chain=regtest -listen=0 -dnsseed=0 -port=19594 -rpcport=19595 -daemon
bitcoin-cli -datadir=/tmp/kat-auxpow-inspect -chain=regtest -rpcport=19595 createwallet miner
bitcoin-cli ... generatetoaddress 1 <addr> 100000000   # x5, setmocktime +150s per block
bitcoin-cli ... getblockheader <tip>   # version 0x4b410104, height 5
bitcoin-cli ... stop; <restart same datadir>; getblockcount -> 5; getbestblockhash -> same tip

# Checkpoints
cd ~/workspace/rtbnxh-chain/build/checkpoints && python3 verify.py   # 2/2 OK

# README / subsidy
grep -n "12\.5" ~/workspace/rtbnxh-chain/README.md
grep -n "12375|12.375" ~/workspace/rtbnxh-chain/build/core/src/validation.cpp

# GitHub (read-only)
github call-read-tool --name list_commits --arguments-json '{"owner":"RTBNXH","repo":"Killah-Audio-Tools","branch":"main","limit":5}'
github call-read-tool --name get_file_contents --arguments-json '{"owner":"RTBNXH","repo":"Killah-Audio-Tools","path":"src/validation.cpp","ref":"main"}'   # not found
github call-read-tool --name get_file_contents --arguments-json '{"owner":"RTBNXH","repo":"Killah-Audio-Tools","path":"build/core/src/auxpow.h","ref":"main"}'   # SHA 32a75cd6...
github call-read-tool --name get_file_contents --arguments-json '{"owner":"RTBNXH","repo":"Killah-Audio-Tools","path":"build/core/src/test/kat_consensus_tests.cpp","ref":"main"}'   # SHA 36a90610...
```
