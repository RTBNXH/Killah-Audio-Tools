# Mainnet Readiness — Killah•Audio•Tools (KAT)

**Status: NOT mainnet.** Public testnet is live (since mid-December 2026 — AWS anchor + KAT-SEED-2; current height/peers at https://gateway.8ie8ieengine.xyz/api/status). Testnet KAT has no value. Mainnet stays NO-GO until the outside audit happens and the items below clear.

Written 2026-12-01 ~07:10 EST; updated 2026-12-31 (status header, "Where we are", seed item #2 and §3 notes refreshed — the gate itself is unchanged). Sources: `~/workspace/security-remediation/SECURITY-READINESS.md` (blockers R1–R14), `PHASE2-PLAN.md` (Steps 6–9), `decisions.md`, `~/workspace/kat-pool/PUBLIC-POOL-READINESS.md`.

## Where we are

Done and verified: Phase 1 design + all 28 decisions locked; Core v29.0 fork built (genesis mined, DigiShield, premine 210,000 KAT in block 1, 12.375 KAT/block, halving 840,000); ord fork working on regtest (inscribe/etch/mint/transfer proven, genesis rune RTBNXH•GENESIS); wallet v1 + inscriptions + PSBT (audited); rewards Phase A built, tested, economics approved; pool core + payouts + dashboard + integration; faucet; markets; explorer; security remediation RTW-01..07 + ORD-01..05 + H-01 + dep patches — all fixed and independently verified. Testnet decision made.

Since 2026-12-01: public testnet launched on the AWS anchor; second seed KAT-SEED-2 live 2026-12-26; KATLAS, markets, FORGE, names and the Rare KATs indexer running on testnet. Known open issue: the single public gateway flaps (brief unreachable cycles) — gateway redundancy is not built yet.

## 1. DeWayn's calls (only he decides these)

| # | Call | Why it blocks |
|---|---|---|
| 1 | **Coin type** — DECIDED 2026-12-01: **3001** (delegated to A.I.M.). **REGISTRATION PR FILED 2026-12-01 ~08:24 EST: satoshilabs/slips PR #2112** (https://github.com/satoshilabs/slips/pull/2112), open, mergeable; merge watch hook `slips-pr-2112-watch` polls every 6h. | Old placeholder 314 was already taken by MOAC. 3001 verified free in the SLIP-0044 registry that day; applied in the wallet, bundle + standalone rebuilt, tests 92/92 green. |
| 2 | **Seed domain** — RESOLVED 2026-12-17/26: `testnet-seed.8ie8ieengine.xyz` → anchor 3.143.3.104 (live 2026-12-17); second seed KAT-SEED-2 live 2026-12-26 (3.15.14.152, no wallet/keys). `seed.` stays reserved for mainnet and is not created. | Public testnet needed a DNS seed; both testnet seeds are live. |
| 3 | **Pool** — fee (1% proposed), payout scheme (PPLNS proposed), pool name (working title "K.A.T. Pool"), hosting/ports | Needed before the public testnet pool opens |
| 4 | **Faucet** — limits (10 KAT/claim, 1/address/24h, 5/IP/day, 500 KAT/day cap proposed) + 10,000 KAT testnet funding | Needed before public testnet |
| 5 | **Markets** — **FEES APPROVED 2026-12-01**: marketplace 1.5% buyer-side; etch 25 KAT; inscribe 5 KAT; launchpad 50 KAT; AMM swap 0.3% (0.25% LPs / 0.05% treasury); royalty 0–10% default 5%. AMM mechanism still DeWayn's pick (recommendation: multi-sig vault pools first). | Fee numbers locked; AMM mechanism still needed before mainnet markets |
| 6 | **kat1 ord support** — vendored bitcoin-crate patch, or not | Proven blocker: mainnet ord can't use kat1 addresses without it |
| 7 | **Separate content domain** for ord content | Code-level sandbox CSP is the isolation until then (R8) |

## 2. Build work still owed

| # | Work | Note |
|---|---|---|
| 8 | **AuxPoW / merged mining** — **DONE + AUDITED 2026-12-01.** Design (AUXPOW-DESIGN.md) + full Namecoin port implemented, unit tests 8/8 (171 assertions), functional F1–F9 all pass, my own 5-block regtest mine + restart proof. Rig reset to a fresh chain under AuxPoW rules 2026-12-01 ~11:00 EST (wallet KAT 120, pool 110, payouts 110, faucet 121, BTC 1031). Open follow-ups: F10–F14 scenarios, test-suite adaptation. (R4 — High, closed) | Superseded as the live design by the 2026-12-13 lock: current KAT is CPU-only RandomX, AuxPoW inert (see README canonical correction). |
| 9 | **KAT consensus tests** — **DONE 2026-12-01** (verified independently by coordinator). New suites: `build/core/src/test/kat_consensus_tests.cpp` (13 cases) + `build/core/test/functional/feature_kat_consensus.py` (K1–K5), wired into CMakeLists + test_runner. Re-run by coordinator: unit **13/13 cases, 155/155 assertions**; functional **Tests successful, exit 0**; AuxPoW regression still **8/8, 171/171**. Coverage: subsidy 12.375 + halving every 840k; premine 210,000 in block 1 only; total emission 20,999,999.916 KAT (0.084 under 21M cap, integer-halving dust); no tail emission; MAX_MONEY 21M; DigiShield clamps −25%/+50%; chain ID 0x4B41 + AuxPoW start 0 on all 5 networks; mainnet + regtest genesis values. No consensus code changed (tests + wiring only). Notes: `build/KAT-CONSENSUS-TESTS-2026-12-01.md`. Open: halving boundaries can't be mined to on regtest (unit-test only); full suite not re-run (26 known fork-intentional/environmental failures stand). (R5 — High, closed) |
| 10 | **Checkpoint code + treasury BTC source** — **CODE DONE + PROVEN ON REGTEST 2026-12-01** (verified independently by coordinator). Service at `build/checkpoints/` (checkpoint.py + verify.py + checkpoints.json + CHECKPOINTS.md). Two real anchored checkpoints: KAT 120 → BTC tx afc13304… @ BTC 1032; KAT 121 → BTC tx f34d2190… @ BTC 1033; 177 sats each (177 vbytes @ 1 sat/vB); verify.py 2/2 OK re-run by coordinator; OP_RETURN payloads decoded and matched to KAT tips on-chain. **BTC-SOURCE GAP STILL OPEN (DeWayn's call):** treasury holds KAT, not BTC; no conversion / separate BTC treasury / sponsor arrangement decided or built. Cost sketch: ~25,500 sats/day at 1 sat/vB anchoring every Bitcoin block. No scheduler/daemon yet; payload is tip-only (no state root). (R6) |
| 11 | **Rewards Phase A leftovers** — **DONE 2026-12-01** (verified independently by coordinator). (a) `build/rewards/state.json` published via `publish_state.py` — honest fresh-chain state: height 121, 0 epochs settled, pool unfunded, nodes down, all bonds `bond_valid_on_this_chain: false`; old 4 epochs under `archived_old_chain` only. Bridge `/api/contributor` returns `available:true` with the fresh state (verified live by coordinator). (b) Re-bonding flow `rebond.py` + `test_rebond.py` **10/10** (re-run by coordinator); existing suite still **8/8**; live test on a throwaway temp node passed — new bond `9e82fb30…:1`, 1,000 KAT, 1 confirmation, rep reset 0.10 (record `rebond-B-20261201T185820Z.json`, log confirms). `registry.json` untouched. (c) **2,115-sat gap FULLY reconciled, 0 sats unexplained** (`REWARDS-PHASEA-RECONCILIATION-2026-12-01.md`): 1,410 payout fees (141×5 E1–E3 + 705 E4) + 705 fee on pool-wallet tx `4c6637ba` (height 170; amount accounted for, intent undocumented — honest provenance gap). All 6 payout txids + amounts match settlement JSONs; endpoint 9,995.48608999 confirmed in STEP5-NOTES.md; arithmetic re-checked by coordinator. Per-tx fee figures rest on the worker's blk00000.dat parse (parser at /tmp/parse_old_rewards.py). Still open (fresh-chain setup, not this item): fund a new 10,000 KAT pool, re-establish 3 rewards nodes, re-bond A/B, first fresh-chain epoch. Phase B NOT built (not approved). |
| 12 | **Docker** — build + run on a privileged host | Blocked in this VM (proven twice). Plus Dockerfile fixes: ENTRYPOINT, builder base rust:1.95.0. (R10) |
| 13 | **Full ord cargo test + npm audit** — **ORD SUITE DONE 2026-12-01** (verified independently by coordinator from the log file). Full `cargo test`: lib **788 passed**, integration **346 passed**, total **1134 passed, 0 failed** (~7m12s); no bin/doc-test binaries ran. Supersedes the old unverified "787" claim. Log: `~/.tmp-ord-audit/cargo-test-full.log`. No code modified (modified files' mtimes predate the run). **NPM AUDIT STILL BLOCKED:** kat-wallet + kat-markets 403 `policy_denied` (`zz_managed_internal_spaces_package_registries`); kat-pool + kat-faucet ENOLOCK (no lockfile — needs `npm i --package-lock-only`); kat-explorer has no package.json. Needs a registry-policy exception or an approved alternate route. (R11, R12) |
| 14 | **BTC ord index** (or keep BTC sends blocked by design) | Without it, BTC Runes/Ordinals support isn't real. (R3) |
| 15 | **P-02 stratum re-review** — **DONE 2026-12-01** (verified independently by coordinator). Review: `kat-pool/STRATUM-REVIEW-2026-12-01.md` — 12 findings: 1 High (fixed), 3 Medium, 4 Low, 4 Info. HIGH-1 share-credit replay fixed (dup key now work-only at pool-core.js:471; submit requires subscribe+authorize and credits the authorized identity at stratum.js:117-127). Pool suite re-run by coordinator: **36/36** (pool 15 + stratum 3 new + payouts 11 + extranonce 6 + dashboard 1; note `npm test` alone only runs pool.test.js). Live server verified up on 19533/19538, shares.jsonl 0 bytes. OPEN: MEDIUM-1 no DoS/resource limits, MEDIUM-2 MERGED_MINING_PLUG comment still misplaces AuxPoW data in the KAT coinbase (confirmed in source, comment-only), MEDIUM-3 no vardiff, + 4 Lows. |

## 3. Testnet phase (Step 6 + Step 8)

16. **Anchor node on his machines** — mini-PC primary + Pi 5 second seed, UPS in front of both. systemd, monitoring/alerts, backups + restore test, power-cut drill (must come back without a long resync). *(2026-12-31 note: public testnet launched mid-Dec 2026 on the AWS anchor + KAT-SEED-2; the on-his-machines anchor and the drill remain owed.)*
17. **Private testnet → public testnet, 2 weeks stable** — no unexplained stalls, no indexer divergence, reorgs/restarts/upgrades exercised. *(Public testnet is live; the stability clock and the gateway-flap fix are the running items.)*
18. **DeWayn's own playthroughs** — wallet on his phone in Safari (the proof), pool dashboard, faucet, explorer, markets. jsdom/harness results don't substitute.

## 4. The gate (Step 9 — launch readiness)

19. **Third-party security audit** — the hard gate for mainnet, real funds, and public wallet distribution. Nothing so far substitutes for it. (R2 — mainnet blocker)
20. **Launch readiness checklist** — decisions signed off; difficulty simulation reviewed (the 1000× rental-burst stall finding); regtest + testnet end-to-end green; power-cut drill passed; second seed live; wallet playthrough done; reward economics reviewed from real testnet data; runbook written (recovery ladder, upgrade procedure, checkpoint schedule, seed-node ops).
21. **His explicit go-ahead to launch.** A launch without it does not happen.

## Order of operations

1. His calls #1–#2 first (coin type + seed domain unlock testnet). *(Both resolved — see above.)*
2. Build #8–#10 (AuxPoW, consensus tests, checkpoints) — the heavy work.
3. Anchor node + private testnet, then public testnet for 2 weeks.
4. Outside audit (can run in parallel with testnet once the code is stable).
5. Readiness checklist + his go-ahead → mainnet.
