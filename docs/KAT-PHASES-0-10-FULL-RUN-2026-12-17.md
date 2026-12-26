# KAT Blockchain — Phases 0–10 Full Run (2026-12-17)

Verdict: real testnet/regtest, internally consistent. **MAINNET NO-GO** — outside audit, DeWayn go-ahead, mainnet difficulty floor, seeds/stable hosting, signed reproducible release still gate it. No simulation represented as live. Live height 83 was DeWayn-reported Dec 17 morning; tunnel later unreachable, current height unverified here.

## Phase 0–1 Audit + consensus
Report: PHASE0-1-AUDIT-2026-12-17.md
Genesis 0000000009997312…f4d878 shared main/test; 12.375 KAT/block; halving 840,000; true spendable max 20,999,987.541 KAT; D13-C premine 120×1,750 locked, bad-premine-tranche enforced; RandomX standalone, AuxPoW rejected; DigiShield 150s; testnet floor 0x1f0fffff. Mainnet flaw: Bitcoin difficulty-1 powLimit + nMinimumChainWork=0 + no seeds = unmineable CPU RandomX.
Tests run: kat_consensus+pow 30/30, 1,200 assertions; fresh regtest 11 blocks (block1 12.375 only, block10 +1,750 tranche); Guardians 134, explorer-gateway 14/14, check-site 157 ok. Wallet npm test red at rc-super-stress stale CSP assertion; later suites individually pass.

## Phase 2–5 One-click app v19
Package: kat-desktop-seed/KAT-TESTNET-APP-v19.zip (40,713,662 B, SHA-256 b39a3d0ac3baf0ac5badaf617fb85bca60f82db9a99be9cbf990a688f495a664, 39/39 internal checksums verified from extract). Not run on Windows — DeWayn desktop is proof.
Dependency-aware START preflight→node→wallets→miner→faucet→gateway→tunnel; safe STOP during START, RESTART, single-piece crash heal with backoff; real dashboard states Running/Starting/Degraded/Failed/Stopped, honest maturity bar; README install/first-run/errors/uninstall; mining address checksum+validateaddress, never silently redirected.
Additions: all numbered actions 1–9 inside Settings (big buttons) + Plugins, pre-enabled, same backend, no separate windows; real Benchmark (block pace, miner log H/s, difficulty, labelled estimates) and Devices (CIM CPU/GPU, live load/RAM, threads/LIGHT-FULL); user-facing "send public link to A.I.M." removed → "Public link ready/copied".
Safety: RPC/faucet loopback only, tunnel gateway only, datadir reused, unknown programs never killed, testnet only.

## Phase 6–8 Wallet/RPC/faucet/independent/security
Report: PHASE6-8-SECURITY-2026-12-17.md
Regtest proof: independent node synced empty→113, identical tips; duplicate/garbage rejected; partition 116 vs 118 reorged to 118; RPC auth 401, loopback only. Limits: regtest≠testnet params, loopback≠external P2P.
Findings fixed after review: F-1 faucet claim race (10 parallel paid 7) → serialized queue + pending-before-send; test now 10 parallel = 1 paid. F-2 gateway indexer chain-shrink orphan UTXOs → rebuild on shrink, prevhash continuity, sync guard. F-5 tkat1q accepted. Tests: faucet 20/20, gateway 11/11, shipped v19 copies same, faucet-proxy 10/10, explorer 14/14.
Remaining: RandomX per-thread 256MB cache/no -par cap (OOM hypothesis), scantxoutset unauthenticated, Origin=CSRF not auth, red wallet suite, ephemeral tunnel in CSP, drifting copies.

## Phase 9–10 Ecosystem + release candidate
Report: PHASE9-10-RELEASE-CANDIDATE-2026-12-17.md; guides/ 01-install…06-security.
Portal TESTNET-locked, Gallery 32 links, faucet/explorer honest UNKNOWN; wallet window.cat APIs signPsbt-only; Ordinals/Runes scope; bridge/L2 trust boundaries documented NO BUILD; release notes, 12 known issues, security limits, testnet warning, 9-gate public testnet checklist, 8-gate mainnet criteria.

## Next (operator)
1. DeWayn Windows run v19: START all-Running, Settings 1→2→8→9, Benchmark/Devices, public link ready.
2. Fresh tunnel URL re-wire portal; verify height/faucet before 101 claims.
3. External P2P handshake proof, seed/anchor hosts, stable TLS gateway.
4. Commit fork diff, signed reproducible release, outside audit before mainnet discussion.
