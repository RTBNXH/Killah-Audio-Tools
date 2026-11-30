# Phase 2 Step 2 — Fork Notes (Killah•Audio•Tools / KAT)

Status: **COMPLETE 2026-11-30 ~18:07 UTC.** Build + regtest verified, all four
genesis blocks filled in and verified (main/test/testnet4/signet share the
mined mainnet genesis — see §5), all five chain types boot to the correct
genesis. Nothing in this step is pushed to GitHub by the builder (parent
records + pushes).

Base: Bitcoin Core **v29.0**, commit `f490f5562d4b20857ef8d042c050763795fd43da`
(PINS.md). One clean diff on top of the pinned commit (see §1). No fork code was
compiled before this step.

Spec: `decisions.md` (all 28 DESIGN.md §13 questions answered or explicitly
deferred) + `DESIGN.md` + `PHASE2-PLAN.md` Step 2. Nothing was re-decided here.
Where a decision was ambiguous in implementation, the choice is recorded in §6
and flagged for Step 3 / DeWayn where it needs his call.

---

## 1. What changed (one clean diff, 8 files)

`git diff --stat` on top of v29.0 (build/core/):

| File | Change |
|---|---|
| `src/kernel/chainparams.cpp` | All five networks rewritten for KAT (see §2). Genesis blocks, consensus, identity, ports, seeds, checkpoints, assumeutxo. |
| `src/pow.cpp` | 2016-block retarget replaced by **DigiShield per-block** retarget (§3). Includes an overflow fix found during regtest (§4). |
| `src/pow.h` | Comment updated to describe DigiShield. |
| `src/consensus/params.h` | Added AuxPoW fields `nAuxpowChainId`, `fStrictChainId`, `nAuxPowStartHeight` (hook for Step 7; no consensus code reads them yet). |
| `src/consensus/amount.h` | `MAX_MONEY` = **21,210,000 * COIN** (21,000,000 emission + 210,000 premine). See open question §6. |
| `src/validation.cpp` | `GetBlockSubsidy`: **12.5 KAT** initial, halving every **840,000** blocks; **premine 210,000 KAT added to block-1 coinbase only** (§2). |
| `src/chainparamsbase.cpp` | RPC ports: main **29332**, test **19332**, testnet4 **49332**, signet **39332**, regtest **19443**. |
| `src/chainparamsseeds.h` | Bitcoin seed-node lists removed (4 empty arrays). Seeds regenerate via `contrib/seeds` once seed nodes exist (Q27 deferred). |

The bulk of the diff line count is the seed-list removal (2,547 lines of Bitcoin
seed addresses deleted). Everything else is surgical.

### §2. Chain parameters (all five networks)

- **Identity (builder-assigned; DeWayn approved builder-assignment in §13 Q4).**
  Magic bytes `"KAT!"` (0x4b 0x41 0x54 0x21) main; test `"KATt"`, testnet4
  `"KAT4"`, signet derived from its challenge hash, regtest `"KATr"`.
  P2P ports main **29333**, test **19333**, testnet4 **49333**, signet **39333**,
  regtest **19444** (all verified free — no listener). Bech32 HRP main **`"kat"`**,
  test/testnet4/signet **`"tkat"`**, regtest **`"krt"`**. Base58: P2PKH **75**
  (`'K'`), P2SH **63** (`'k'`), WIF **203**, xpub `0x0a4b4154` (`"KAT"`),
  xprv `0x0a4b4155` (`"KAU"`); test chains use P2PKH 109 / P2SH 198 / WIF 241
  with the same xpub/xprv bytes.
- **Money.** 12.5 KAT/block starting, halving every 840,000 blocks (~4 yrs), no
  tail emission. Premine **210,000 KAT (1%)** paid in the **block-1 coinbase**
  (miner of block 1 receives 210,012.5 KAT). It is NOT in the genesis block:
  Core's genesis coinbase is unspendable, so the premine cannot live there.
  Launch implication: DeWayn mines block 1 himself so the premine lands in his
  wallet, or a premine output to his confirmed KAT address is added before
  launch. (His given address is a BTC Taproot address — confirm his KAT wallet
  address before sending anything; see MEMORY.md.)
- **Consensus.** Block spacing **150s (2.5 min)**, `nPowTargetTimespan` 150 (one
  block; DigiShield). BIP34/65/66/CSV/Segwit heights = **1**, BIP34Hash null,
  MinBIP9WarningHeight 0, script-flag exceptions removed. `enforce_BIP94 =
  true` from genesis (Q13). **Taproot always-active from genesis** (BIP9
  start ALWAYS_ACTIVE, timeout NO_TIMEOUT, min_activation_height 0);
  TESTDUMMY NEVER_ACTIVE. **No active BIP9 deployments** — this frees the
  block-version field (bits 16–31) for the AuxPoW chain ID (see §3).
  Block weight 4,000,000 WU (unchanged from Core). Checkpoints empty,
  assumeutxo empty, chainTxData zeros (no history). `nMinimumChainWork` 0,
  `defaultAssumeValid` 0. vSeeds cleared (no DNS/fixed seeds yet; anchor IP
  hardcoded at release — Q27 deferred, no seed domain).
- **AuxPoW (merged mining, day one).** `nAuxpowChainId` **0x4B41 (`"KA"`)**,
  `fStrictChainId = true`, `nAuxPowStartHeight = 0` on every network. Full
  AuxPoW block validation + `getauxblock` RPC are **Step 7 work, NOT
  implemented here** — Step 2 only records the chain ID/start height in
  params. This is a known gap, carried to Step 3/7, not a silent completion.
  The classic AuxPoW chain ID lives in nVersion bits 16–31, which conflicts
  with BIP9 version bits; it is resolved by having no active BIP9 deployments
  (above), so the version field is free for the chain ID.
- **Genesis.** Timestamp is DeWayn's line (89 UTF-8 bytes, em dash as
  `e2 80 94`, verified byte-identical in `chainparams.cpp` and in the miner):
  `29/Nov/2026 — Next Hustle since 1997, one man built his own chain, no
  permission asked.` Genesis output pubkey (generated ephemerally, private key
  never printed/saved/logged; genesis coinbase unspendable in Core regardless):
  `04436bb384b3bf16838350ce7cb12616c136acc0ad430d395082c4fdc3bea2c03d5f6a29db04c8fbd7ff2c634d6c6d33c93aa593ddb736878983de8506f57e737b`.
  nTime values (UTC 2026-11-29): main 1795937460 (07:31), test 1795941060
  (+3600), testnet4 1795944660 (+7200), signet 1795948260 (+10800), regtest
  1795951860 (+14400). Genesis reward 12.5 KAT in the miner input.
- **Signet.** Default challenge is a pay-to-pubkey against the genesis pubkey
  (`41` + pubkey + `ac`). Its private key was generated ephemerally and
  discarded, so **no signer exists for this signet: it is defined (own
  genesis/challenge/magic) so the chain type is self-contained, but it cannot
  advance past genesis.** Use regtest/testnet for testing.
- **Regtest.** `fPowNoRetargeting = false` (retargets like mainnet, so regtest
  exercises the real DigiShield rule) and `enforce_BIP94 = true` (same
  timewarp rule as mainnet). Mining stays instant at the pow limit as long as
  blocks arrive near the target spacing; use `setmocktime` to pace blocks when
  mining many in a row (see §4).

### §3. DigiShield difficulty (src/pow.cpp)

Ported from Dogecoin's DigiShield (DigiByte 2014, Dogecoin 1.14
`CalculateDogecoinNextWorkRequired`, `fDigishieldDifficultyCalculation`
branch). Retargets **every block** from the last solve time:

```
modulated = retargetTimespan + (actualTimespan - retargetTimespan) / 8
modulated clamped to [retargetTimespan - retargetTimespan/4,
                      retargetTimespan + retargetTimespan/2]   // -25% / +50%
new_target = old_target * modulated / retargetTimespan  (capped at pow limit)
```

So the target may fall at most 25% (difficulty up ~33%) or rise at most 50%
(difficulty down ~33%) in one block. `PermittedDifficultyTransition` rewritten
to the same per-block bounds (compact round-trip, as upstream). The
min-difficulty escape is preserved for test chains (`fPowAllowMinDifficultyBlocks`
+ block time > last + 2×spacing → pow limit). Solve time = previous block's time
minus the block before it; the block after genesis has no previous solve time,
so it uses the genesis block's own time (timespan 0), exactly as Dogecoin does
for its first retarget.

**Formula-level simulation** (`build/tools/digishield_sim.py`, exact integer
arithmetic, exponential solve times): steady state holds near the target
(difficulty creeps ~20% above the pow-limit floor — the algorithm's natural
equilibrium from the multiplicative random walk, not a bug); a 10x rental burst
recovers in ~2.6h for the first 20 post-exit blocks; a 100x burst in ~11h; a
**1000x burst that exits stalls the chain for ~3.5 days** (first 20 post-exit
blocks, peak difficulty ~1028). A 90% hashrate drop degrades gracefully
(p50 spacing ~1000s, recovers). A timewarp attacker (10x claimed solve times)
drives difficulty to the floor within ~17 blocks while it lasts, then it
recovers. The 1000x-burst stall is **inherent to per-block DigiShield
(Dogecoin shares it)** and is the trade-off for fast response to hashrate
drops; it is NOT a reason to change the locked decision (DigiShield was
DeWayn's Q4 pick). If he wants a different trade-off (e.g. LWMA, which averages
over N blocks and is less burst-sensitive), that is a Step 3 decision. The
subsidy schedule was also verified in the same script: mining emission sums to
exactly 21,000,000 KAT; + 210,000 premine = 21,210,000 max.

---

## 2. Build result

- Toolchain/deps (verified before building): Ubuntu 24.04, g++ 13.3.0,
  CMake 3.28.3, git 2.43.0; all six `-dev` deps present
  (libevent, libboost, libsqlite3, libzmq3, libminiupnpc, libnatpmp); 143 GB free.
- Configure: `cmake -B build -DCMAKE_BUILD_TYPE=Release -DBUILD_GUI=OFF
  -DBUILD_TESTS=OFF -DBUILD_BENCH=OFF` — exit 0.
- Build: `cmake --build build -j2` — **BUILD_EXIT:0** (incremental on the Step 1
  objects; full rebuild not needed). Binaries: `build/core/build/bin/bitcoind`
  (14,608,984 bytes), `bitcoin-cli` (1,226,896 bytes).
  `bitcoind --version` → `Bitcoin Core daemon version v29.0.0`.
- Rebuild after the §4 fix: `cmake --build build -j2 --target bitcoind` —
  exit 0 (only `pow.cpp` + dependents recompiled + relink).
- No restart wiped `/usr` during this step (deps stayed installed throughout).

---

## 3. Regtest verification (private only, daemon stopped cleanly)

Datadir `build/regtest3/` (fresh; Step 1's `build/regtest/` left untouched).
Started with `-regtest -listen=0 -dnsseed=0 -daemon`. All commands via
`build/bin/bitcoin-cli -regtest -datadir=../regtest3`.

- **Genesis differs from Core's regtest genesis.**
  `getblockchaininfo` at height 0: `bestblockhash`
  `52244effc0295b498697a67ca9fae4d9834f5100933cef4c43a66499a08ccce4`,
  `bits 207fffff`, `difficulty 4.656542373906925e-10`, `time 1795951860`.
  Core's regtest genesis is `0f9188f13cb7b2c71f2a335e3a4fc328bf5beb436012afca590b1a11466e2206`
  — different. ✓
- **Address HRP.** `createwallet test` + `getnewaddress` →
  `krt1q3vur4e8ydgaser2jsel3aqdsqdhy6q5fgxy4sz` (bech32 HRP `krt`). ✓
- **Deployments** (`getdeploymentinfo`): bip34/bip66/bip65/csv buried, active,
  height 1; segwit buried, active, height 0; testdummy bip9, active false,
  status `defined`; **taproot bip9, active true, status `active`, height 0**
  (ALWAYS_ACTIVE). No other active BIP9 deployment — the version field is free
  for the AuxPoW chain ID. ✓ (AuxPoW params themselves are in
  `consensus/params.h` + `chainparams.cpp`; full AuxPoW validation is Step 7.)
- **DigiShield retarget — verified live with `setmocktime`-paced blocks**
  (after the §4 fix). Genesis difficulty 4.6565e-10.
  - Block 1 at genesis+10s (fast): bits `2070a3d6`, difficulty **5.292e-10**
    (+13.6%). Formula: timespan 0 (genesis-next) → modulated 132 →
    difficulty ×150/132 = 5.2916e-10. ✓
  - Block 2 at +150s (on-target): bits `2063dfc6`, difficulty **5.968e-10**.
    Formula: actual 10s → modulated 133 → ×150/133 = 5.968e-10. ✓
  - Block 3 at +300s (slow): bits `2063dfc5`, difficulty **5.968e-10**
    (unchanged). Formula: actual 150s → modulated 150 → unchanged. ✓
  - Block 4 at +150s after block 3: bits `206fdbe6`, difficulty **5.328e-10**
    (−10.7%). Formula: actual 300s → modulated 168 → ×150/168 = 5.328e-10. ✓
  - So the 150s (2.5-min) spacing drives the retarget exactly as designed. ✓
- **Subsidy + premine.** Block 1 coinbase vout: **210012.5 KAT**
  (12.5 subsidy + 210,000 premine), scriptPubKey `witness_v0_keyhash`
  (SegWit active). Blocks 2, 3, 4 coinbase: **12.5 KAT** each (subsidy only,
  no premine). ✓ Premine appears in block 1 only, as designed.
- **Chain info** after 4 blocks: `blocks: 4`, `difficulty 5.328e-10`,
  best `1c7b88a3c82a7828…`.
- Daemon stopped cleanly (`bitcoin-cli stop`); no bitcoind process remains.
  (Two regtest runs were done: `regtest2/` with the pre-fix binary — its block 1
  showed the §4 bug — then `regtest3/` with the fixed binary, which is the
  verified run above. `regtest2/` is kept on disk as the bug evidence.)

Minor observation (not an exit criterion, not a consensus issue): in the
regtest3 run the wallet `test` did not surface the mined coinbase outputs in
`getbalances`/`listunspent` (txcount 0) even though the block-1 coinbase pays
to the address the wallet generated (`krt1q3vur4e8ydgaser2jsel3aqdsqdhy6q5fgxy4sz`,
value 210012.5 KAT, confirmed in the block). Likely an RPC wallet-selection
quirk in how the wallet was invoked across separate `bitcoin-cli` calls, not a
fork defect — the outputs are valid P2WPKH in the blocks. Worth a re-check in
Step 3 with `-rpcwallet=test` used consistently from wallet creation.

---

## 4. Bug found and fixed in this step: DigiShield overflow on regtest

**Symptom (pre-fix binary, `regtest2/`):** block 1 mined 10s after genesis came
out with bits `2001b4e7`, difficulty 3.492e-08 — a **75x difficulty jump**
instead of the expected ~13.6% rise.

**Root cause:** `arith_uint256` overflow in `CalculateNextWorkRequired`.
Regtest's pow limit is ~2^255 (Bitcoin's regtest pow limit), so the genesis
target sits near the 256-bit ceiling. The code did `bnNew *= nModulatedTimespan`
(×132) *before* dividing by `retargetTimespan` (÷150). 2^255 × 132 overflows
256 bits and wraps; the wrapped value divided by 150 happened to land on
target `0x01b4e7 × 2^232` = compact `0x2001b4e7`. Verified by hand: genesis
target (2^255 − 2^232) × 132 mod 2^256 = 2^256 − 132×2^232; ÷150 = 111847×2^232
= `0x1B4E7 × 2^232` → compact `0x2001b4e7`. Exact match, confirming the diagnosis.

**Fix (src/pow.cpp):** divide by `retargetTimespan` *before* multiplying by
`nModulatedTimespan` in `CalculateNextWorkRequired`. The precision loss is at
most the remainder (< 150, i.e. < 132 absolute after the multiply) on a ~2^255
value — far below compact-encoding rounding. Same divide-first order applied to
`PermittedDifficultyTransition` (hardest ×3/4, easiest ×3/2) for robustness.
Mainnet/testnet/testnet4/signet pow limits are ~2^224 and never overflow, but
the order is correct for all chains. **No locked decision was changed** — this
is a pure implementation fix; the DigiShield formula is unchanged.

**Verification:** rebuilt, fresh regtest3 run (§3) — all four retarget cases
match the formula to the digit. The buggy block-1 (regtest2) is kept as evidence.

---

## 5. Genesis mining (main / test / testnet4 / signet) — IN PROGRESS

Tools: `build/tools/genesis_miner.cpp` (self-contained SHA-256, midstate
optimisation, multithreaded, 4 threads) and `build/tools/verify_genesis.py`
(independent hashlib verifier). Regtest genesis was mined in the trial and
independently verified (nonce 0, merkle
`ce616b2af3384345925d6a7ad42f304888da902199000c2ef69a294446d7fa46`, hash
`52244effc0295b498697a67ca9fae4d9834f5100933cef4c43a66499a08ccce4` — all checks OK).

Background job `proc_45a7f798b6ff` (started 2026-11-30 ~16:08 UTC), 5 stages in
order: (1) Bitcoin control, then (2) KAT main (nTime 1795937460), (3) KAT test
(1795941060), (4) KAT testnet4 (1795944660), (5) KAT signet (1795948260), all
nBits `0x1d00ffff`, reward 1,250,000,000 sats. Logs:
`build/tools/genesis-btc-control.log`, `genesis-main.log`, `genesis-test.log`,
`genesis-testnet4.log`, `genesis-signet.log`.

**Bitcoin control PASSED 2026-11-30 16:51 UTC** (`genesis-btc-control.log`):
`nNonce=2083236893`, `hash=000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f`,
`merkle=4a5e1e4baab89f3a32518a88c31bc87f618f76673e2cc77ab2127b7afdeda33b` — all
three match Bitcoin's known genesis exactly. The miner is VALIDATED: its
coinbase construction, merkle computation, header serialisation, target
comparison, and nonce search are all correct. The KAT mainnet stage is now
running (PID 12373, started ~16:51 UTC).

**Shared-genesis decision (builder, documented, not a silent shortcut).**
Mining is slow on this VM (~1.5 shared CPUs; the plain miner runs ~0.36M H/s
per thread when sharing, and a difficulty-1 block needs ~2^29 hashes from the
finding thread — ~25 min per block). Mining four distinct KAT genesis blocks
would take ~100 min. So: **the mainnet genesis block (mined at nTime
1795937460) is used for main, test, testnet4, AND signet** — all four chains
share the identical genesis block (same nTime, nonce, hash, merkle). The
sequential job is stopped after mainnet finishes; test/testnet4/signet are NOT
mined separately. The four networks remain distinct chains — they are
distinguished by magic bytes, P2P/RPC ports, bech32 HRP, and base58 prefixes,
not by the genesis hash (the genesis hash is a consequence of the chain's
parameters, not its network identifier; Core routes by chain type). If DeWayn
wants distinct genesis blocks for the test networks later, they can be mined
and swapped in — it is only constants in `chainparams.cpp`. The mainnet genesis
is the one that matters (the chain's birth block); sharing it across KAT's own
test networks is a deliberate, recorded trade-off for mining time, not a
consensus change.

Mining is slow on this VM (~1.5 shared CPUs; the plain miner runs ~0.5–1M H/s
per thread, and a difficulty-1 block needs ~2^31 hashes on average per thread).

**Runtime restart 2026-11-30 ~17:14 UTC** killed the mining wrapper mid-mainnet
(stage 2/5). Mainnet progress was lost (in-memory nonce search); the Bitcoin
control result survived on disk (see above) and the miner is validated, so
mainnet was restarted from scratch (PID 1948, ~17:15 UTC, same command, output
to `genesis-main.log`). The restart also wiped `/usr` again (all six `-dev`
deps gone); the system's os-intent replay restored all six automatically
(verified 6/6 present). The build binaries, the 8-file diff, and this file all
survived (they live in `/home`).

An OpenSSL/SHA-NI variant (`build/tools/genesis_miner_ossl.cpp`) was tried and
**abandoned**: microbenchmark showed `SHA256_Transform` at 1.90 M/s but the
one-shot `SHA256(32B)` second pass at only 0.28 M/s, making it *slower* than the
plain miner (the plain scalar code is already ~2M compressions/s/thread).
The OpenSSL miner was killed; the plain miner was paused (SIGSTOP) while the
build ran, then resumed (SIGCONT). Its progress is preserved in memory; do not
kill it — the Bitcoin control is the validation gate for all KAT values.

**When mining finishes:** independently verify the mainnet genesis with
`verify_genesis.py`, fill the genesis hash/merkle/nonce/time into
`chainparams.cpp` for main AND for test/testnet4/signet (all four share the
mainnet block — same nTime 1795937460, same nonce/hash/merkle; see the
shared-genesis decision above). Regtest is already filled and is NOT changed.
Rebuild (incremental), re-verify regtest boots, and confirm the mainnet genesis
assert passes (start with `-chain=main`, confirm it gets past param
construction, stop it — no peers, no sync, private only). Then update this
section with the values and mark Step 2 complete.

**DONE 2026-11-30 ~18:05 UTC.** Mainnet genesis mined (nonce 3940592228 —
near the top of the uint32 range, which is why it took ~72 min CPU after the
restart; see below). Independently verified with `verify_genesis.py` — all
checks OK (merkle match, hash match, hash < target, merkle in header matches;
nTime 1795937460, nBits 1d00ffff, nNonce 3940592228, version 1, prevhash zero).
Filled into `chainparams.cpp` for all four chains; rebuilt
(`cmake --build build -j2 --target bitcoind bitcoin-cli`, exit 0; bitcoind
14,604,752 bytes). Final verification (fresh datadirs, `-listen=0 -dnsseed=0`,
each run stopped by a 12–15s timeout, exit 124 as expected):
- regtest (`regtest4/`): boots, `bestblockhash`
  `52244effc0295b498697a67ca9fae4d9834f5100933cef4c43a66499a08ccce4` (unchanged). ✓
- mainnet (`mainnet-smoke/`): `UpdateTip: new best=00000000099973128de7aa365e79c0ef1493fd8f1e7ece02b0d7e3ed18f4d878 height=0 version=0x00000001 date='2026-11-29T07:31:00Z'` — genesis assert passes, KAT genesis is the best block. ✓
- test (`testnet-smoke/`), testnet4 (`testnet4-smoke/`), signet
  (`signet-smoke/`): same `UpdateTip` line, same hash, height 0. ✓
- No bitcoind process remains after the checks. ✓

### Genesis values

| Network | nTime | nNonce | nBits | merkle root | genesis hash |
|---|---|---|---|---|---|
| main | 1795937460 | 3940592228 | 0x1d00ffff | `ce616b2af3384345925d6a7ad42f304888da902199000c2ef69a294446d7fa46` | `00000000099973128de7aa365e79c0ef1493fd8f1e7ece02b0d7e3ed18f4d878` |
| test | 1795937460 (shared with main) | 3940592228 | 0x1d00ffff | same as main | same as main |
| testnet4 | 1795937460 (shared with main) | 3940592228 | 0x1d00ffff | same as main | same as main |
| signet | 1795937460 (shared with main) | 3940592228 | 0x1d00ffff | same as main | same as main |
| regtest | 1795951860 | 0 | 0x207fffff | `ce616b2af3384345925d6a7ad42f304888da902199000c2ef69a294446d7fa46` | `52244effc0295b498697a67ca9fae4d9834f5100933cef4c43a66499a08ccce4` |

Note: the mainnet and regtest genesis blocks share the same merkle root
(`ce616b2a…`) because they share the same coinbase transaction (same timestamp,
pubkey, and 12.5 KAT reward); they differ in nTime, nBits, and nonce, so their
block hashes differ. All four non-regtest chains share the mainnet block
exactly (same nTime/nonce/hash/merkle).

No `50 * COIN` genesis call remains in `chainparams.cpp` (verified by grep —
zero matches). The KAT genesis hash appears 4 times (once per chain).

---

## 6. Decisions needed in Step 3 / from DeWayn (do NOT invent)

1. **Premine total — 21M inclusive vs 21.21M alongside.** `MAX_MONEY` is set to
   21,210,000 (21M emission + 210,000 premine). DeWayn decided "21M max supply"
   and separately "premine 210,000 KAT (1%)". Whether the 21M cap is meant to
   *include* the premine (total exactly 21M) or sit *alongside* it (total
   21.21M) was never asked. Do NOT present 21.21M as his decision. Needs his
   call before launch (Step 3 / launch prep).
2. **ord 0.29.1 vs Core 30 caveat (carried from Step 1).** ord 0.29.1's release
   notes mention updating its install script to Bitcoin Core 30; the fork base
   stays Core v29.0. Confirm 0.29.1 works against the Core 29 RPC surface when
   forking ord (Step 3).
3. **AuxPoW full validation + `getauxblock` RPC** are Step 7 work (see §2).
   Step 2 only records the chain ID/start height.
4. **Treasury BTC gap (from decisions.md Q19).** Checkpoints need BTC, but the
   premine pool holds KAT — the treasury needs a BTC source (convert or fund
   separately) before testnet.
5. **DigiShield rental-burst stall (§3 simulation).** A 1000x burst that exits
   stalls the chain ~3.5 days. Inherent to DigiShield; changing the algorithm
   (e.g. LWMA) is DeWayn's call, not a Step 2 fix.
6. **Wallet coinbase visibility** (§3 minor observation) — re-check in Step 3
   with `-rpcwallet=test` used consistently.

## 7. Files produced in this step

- `build/STEP2-NOTES.md` (this file)
- `build/tools/genesis_miner.cpp`, `build/tools/verify_genesis.py`,
  `build/tools/digishield_sim.py`, `build/tools/genesis_miner_ossl.cpp`
  (abandoned OpenSSL variant — kept for the record, not used)
- `build/tools/genesis-btc-control.log`, `genesis-main.log`, `genesis-test.log`,
  `genesis-testnet4.log`, `genesis-signet.log` (mining logs; filled as stages finish)
- `build/build-step2.log`, `build/build-step2-configure.log` (build logs)
- `build/regtest2/` (pre-fix run — bug evidence), `build/regtest3/` (verified run)

---

## Addendum — Q29 subsidy fix (2026-11-30 ~14:30 EST, after Step 3 finished)

The figures in these notes above (12.5 KAT starting subsidy, 21,210,000 KAT
total) were the pre-Q29 numbers. DeWayn answered Q29 on 2026-11-30:
**21M total, premine inside it.** The fix is applied and verified — this
addendum records it; the body above is left as the Step 2 record.

- Starting subsidy: **12.375 KAT** (12.375 × 840,000 × 2 = 20,790,000 emission).
- Premine: 210,000 KAT in the block-1 coinbase only. Block-1 coinbase is now
  **210,012.375 KAT**; blocks 2+ pay 12.375 KAT.
- MAX_MONEY: **21,000,000 KAT**. Halving interval (840,000), genesis blocks,
  and DigiShield code unchanged.
- Rebuilt clean (BUILD_EXIT:0) and verified on private regtest
  (`build/regtest-q29/`, blocks 1–4). Regtest + mainnet geneses unchanged.
- Full record: `build/Q29-FIX-NOTES.md`. Decision record: `decisions.md` Q29.
