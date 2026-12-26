# Phase 2 Build Plan — RTBNXH Chain

**Status:** Plan only. Phase 1 (research + design + scaffold) is complete — see `DESIGN.md` and `chainparams-scaffold.cpp`.
**Gate:** Phase 2 does not start until DeWayn answers the §13 questions in `DESIGN.md`. No code gets compiled before then. Nothing in this plan launches a chain, deploys anything, or sends any outward message.

**Working order — one system at a time, small steps, verify each step before moving on.** Each step ends with an exit criterion. If a step fails its criterion, stop and report — do not push through.

---

## Step 0 — Decisions + pins (before any code)

- [ ] DeWayn answers all 28 questions in `DESIGN.md` §13 (or explicitly defers the ones marked builder-assignable).
- [ ] Record the answers in `decisions.md` in this directory (new file, Phase 2) — one line per question, with the date.
- [ ] Pin versions and record them: Bitcoin Core base (RECOMMENDED: v29.0) + `ord` release. Record exact commit hashes.
- [ ] Compare against DeWayn's own fork once he shares it (location: his computer / GitHub / elsewhere — §13 Q28). Note where the two designs agree and differ; bring the differences to him before writing code.
- **Exit criterion:** `decisions.md` exists, versions are pinned, fork comparison is written up.

## Step 1 — Build unmodified Core, then fork it

- [ ] Clone Bitcoin Core v29.0. Build unmodified. Run it on regtest. Confirm the build works before touching anything.
- [ ] Apply the fork as one clean diff: "v29.0 + parameters + one difficulty change" (values from `chainparams-scaffold.cpp` + `decisions.md`).
- [ ] Branding last, in one commit (binary names, data directory, user agent, config file name). Do not global search-and-replace "bitcoin" first.
- [ ] Fix the functional test framework fallout (hard-coded ports, regtest genesis, subsidy, binary names) — expect about a day of test triage.
- **Exit criterion:** forked `bitcoind` builds; regtest boots; the diff vs. v29.0 is reviewable as parameters + difficulty only.

## Step 2 — Genesis + difficulty

- [ ] Mine three genesis blocks offline with a standalone miner (main/test/regtest), new timestamp string, new discarded-key pubkey, `nBits 0x1d00ffff`.
- [ ] Fill in genesis hash + merkle root + asserts in `chainparams.cpp`. Boot regtest; confirm the daemon aborts cleanly if any value is wrong (intended fail-safe).
- [ ] Implement the per-block difficulty algorithm (LWMA or DigiShield — per `decisions.md`). **First run the adversarial simulation** against planned rental schedules (rented-hashrate burst, then exit) — exact window/damping/FTL parameters come from the simulation, not from a table.
- [ ] Set `enforce_BIP94`, SegWit/Taproot active from genesis, all historical soft-fork heights to 0/1; clear `script_flag_exceptions`; empty checkpoints / AssumeValid / minimum chain work / AssumeUTXO / seeds.
- **Exit criterion:** private regtest chain produces blocks at the target spacing; difficulty responds within blocks to a simulated hashrate burst and does not stall or oscillate; a second node can join via `-addnode` and sync.

## Step 3 — Fork `ord`, develop on regtest

- [ ] Fork `ord` at the pinned release. Apply the minimum diff from `DESIGN.md` §5.4: new `Chain` variant, network mapping, bech32 HRP, ports, datadir, RPC chain-string mapping, `first_inscription_height` / `first_rune_height`, genesis-rune decision, sat-index adjustment if the supply schedule differs.
- [ ] Read the exact `first_rune_height` / `first_inscription_height` values for testnet/signet/regtest/testnet4 from the pinned `ord` source (only mainnet values were verified in Phase 1). Resolve the one-block rune-name-unlock discrepancy (1,049,999 vs 1,050,000) against `Rune::minimum_at_height`.
- [ ] Extract the exact list of Core RPC methods `ord` calls from the pinned source; freeze the Core RPC surface (do not remove/rename methods).
- [ ] Run forked Core in regtest + forked `ord` with the new chain mapped to regtest-like activation (0/2), `ord env`-style local setup. Indexing policy: `--index-runes` on, `--index-sats` off initially, `--index-addresses` on if the apps need it.
- [ ] End-to-end on regtest: inscribe a test file (commit/reveal), etch a test rune (with the 6-confirmation commitment), mint it, transfer it, and confirm a cenotaph burns correctly. Verify the forked node reporting a non-`"main"` chain string is accepted by the forked `ord` (and that a `"main"`-reporting node is NOT silently indexed as Bitcoin).
- **Exit criterion:** inscribe + etch + mint + transfer all work on regtest; `ord` index matches a hand-checked block; no silent-misconfiguration path remains.

## Step 4 — Wallet (Neutrino) + contributor mode

- [ ] Build the wallet on Neutrino (BIP 157/158). Full node runs `-blockfilterindex=1 -peerblockfilters=1`.
- [ ] Two honestly-labelled tiers in the UI (Tier 1 light wallet; Tier 2 contributor node, opt-in, off by default, plain-language cost notice).
- [ ] **Resolve the Runes-filter question first** (§7.2 caveat): test whether Rune discovery works from basic BIP 158 filters (which exclude OP_RETURN). If not, decide: new filter type vs. full-block fetch on match vs. indexer server. Do not ship a wallet that claims to find Runes from basic filters until tested.
- [ ] Toddler-simple surface per `DESIGN.md` §10; advanced area for node status, peers, filters, contributor stats, inscription/Rune tools.
- [ ] DeWayn's own playthrough on his phone is the proof — no harness result substitutes.
- **Exit criterion:** wallet syncs, sends, receives, and shows Rune balances correctly on regtest; contributor mode toggle works and states its cost plainly; DeWayn has used it himself.

## Step 5 — Rewards, Phase A (application level only)

- [ ] Build the reward service: epoch settlement (duration + budget cap per `decisions.md`) from a pre-funded pool/treasury, computed by an indexer.
- [ ] Score = *verified* useful work only (filter requests served, blocks served, random challenge-responses, peer attestations from diverse peers), weighted by reputation that builds slowly and decays fast. Caps: per node per epoch, per IP/ASN, global epoch budget.
- [ ] Tier 2 bond: watched bond UTXO (app-level first). Spending it = loss of eligibility. No slashing in Phase A. No monetary reward for Tier 1 light wallets — perks/reputation only.
- [ ] Test the farm: spin up many fake wallets/nodes on one machine and confirm they earn ~nothing (self-reported uptime alone scores zero).
- **Exit criterion:** reward payouts match measured service on regtest/testnet; the farm test earns nothing; DeWayn approves the economics from real data before any talk of Phase B.

## Step 6 — Ops: the anchor node (set-and-forget)

- [ ] Hardware per `decisions.md` (RECOMMENDED: mini-PC 8–16 GB RAM, 2 TB NVMe SSD; or Pi 5 8 GB + 1 TB USB 3 SSD). Small UPS + clean-shutdown hook (`bitcoin-cli stop` on power loss).
- [ ] Node config: archival (unpruned), moderate `dbcache` (~1–2 GB), `assumevalid` default on. `blocksonly` only after the Phase 2 check that inscription indexing doesn't need full tx relay.
- [ ] systemd unit (`Restart=on-failure`, `RestartSec=30`, `TimeoutStopSec=15min`, dedicated `bitcoin` user). Document the recovery ladder (`-reindex-chainstate`, then `-reindex`) in the runbook.
- [ ] Updates: notifier only (cron check → message to DeWayn). Manual verified upgrade procedure documented.
- [ ] Bootstrapping: anchor node IP hardcoded in the release; fork DNS seed domain once it exists; published `-addnode` addresses. **Second seed node in a different location/power** — minimum redundancy.
- [ ] Backups: `backupwallet` to two offline copies + passphrase on paper, separately stored; restore-test once before funds depend on it.
- [ ] Monitoring: cron + push alerts (down / behind-by->6-blocks / disk >90% / peer count 0) + daily heartbeat.
- [ ] Power-cut drill: kill power to the anchor node, confirm it comes back without a long resync; record the recovery time.
- **Exit criterion:** anchor node survives a power-cut drill with a short recovery; monitoring alerts fire and the heartbeat arrives; restore test passes.

## Step 7 — Anchoring to Bitcoin (checkpoints + merged mining from day one)

**CORRECTED 2026-11-30: DeWayn decided merged mining from DAY ONE (decisions.md, 2026-11-30 ~08:27 EST), overriding the earlier Phase 2 plan below. AuxPoW is now a genesis feature (Step 2 scope), not a later hard fork.**

- [ ] OP_RETURN checkpoint service: periodic checkpoints of the chain tip/state root into Bitcoin (frequency + payer per `decisions.md`). Verify checkpoints are detectable and that a rewrite after a checkpoint is visible.
- [ ] Merged mining (AuxPoW) from genesis — **front-loaded per DeWayn's day-one decision.** Resolve the BIP 9 vs AuxPoW version-bit conflict first (move chain ID to nonce, or require AuxPoW on every block). Port validation from Namecoin Core; add `getauxblock`-style RPC; set an AuxPoW activation height of 0/1. Pursue pool opt-in as a business task — launch security depends on pools adopting it.
- [ ] Cadence model (Fractal-style 1:1:1 merged/permissionless/index) only once merged mining exists.
- **Exit criterion:** checkpoints verifiable on Bitcoin; AuxPoW design resolved on paper before any AuxPoW code is written.

## Step 8 — Private testnet, then public testnet

- [ ] Private testnet: anchor node + second seed node + a few contributor nodes; run for at least two weeks; exercise reorgs, restarts, power-cut drills, upgrades.
- [ ] Public testnet: invite-only at first; publish `-addnode` addresses and the wallet; watch sync times, orphan rate, indexer load, reward payouts.
- [ ] Re-check at build time: NiceHash rental rates, OP_RETURN relay policy, `ord` upstream changes (schema bumps force reindex), Core v30+ features (if a v30 feature is wanted, the checkpoint strategy must be redesigned).
- **Exit criterion:** two weeks of stable public testnet with no unexplained stalls, no indexer divergence, and DeWayn's own playthrough complete.

## Step 9 — Launch readiness (NOT a launch)

Launch is a separate decision by DeWayn, not part of this plan. Readiness requires ALL of:
- [ ] `decisions.md` complete and signed off by DeWayn.
- [ ] Difficulty simulation results reviewed; no stall/oscillation under simulated rental attack.
- [ ] Regtest + testnet end-to-end (inscribe/etch/mint/transfer/rewards) green.
- [ ] Power-cut drill passed; restore test passed; monitoring proven.
- [ ] Second seed node live in a different location.
- [ ] Wallet playthrough by DeWayn on his phone.
- [ ] Phase A reward economics reviewed from real testnet data.
- [ ] Runbook written (recovery ladder, upgrade procedure, checkpoint schedule, seed-node ops).
- [ ] Explicit go-ahead from DeWayn to launch. (A launch without it does not happen.)

---

## Risks carried from Phase 1 (do not lose track of these)

- 51%/rental attack until honest hashrate is meaningful; attack cost is not a defence.
- Pool adoption for merged mining is unknown — design assumes zero at launch.
- Reward farming if any per-wallet/per-uptime payment slips in.
- Indexer divergence if anything but the normative `ord` implementation is used.
- Silent misconfiguration (forked node reporting `"main"` to `ord`).
- Single anchor node = single point of failure until the second seed node exists.
- Unattended auto-update risk — notifier only, always.
- OP_RETURN relay policy drift; NiceHash rate drift; `ord` schema bumps.

*Phase 2 is design-gated: it starts only when DeWayn answers DESIGN.md §13. Nothing here compiles, launches, deploys, or sends anything.*
