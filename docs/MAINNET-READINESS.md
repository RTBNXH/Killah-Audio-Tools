# Mainnet Readiness — Killah•Audio•Tools (KAT)

**Status 2026-12-17 night ET: PUBLIC TESTNET LIVE. MAINNET NO-GO.**
Testnet coins have no value. No mainnet block 1, no real funds, no listing
payments until every gate below clears and DeWayn gives explicit go-ahead.

Supersedes the 2026-12-01 version ("private regtest only / testnet is next"),
which is stale. Sources audited for this update: live gateway check
2026-12-17 ~22:35 ET, `KAT-PHASES-0-10-FULL-RUN-2026-12-17.md`,
`release-audit-package-2026-12-17/05-KNOWN-ISSUES-AND-MAINNET-NO-GO-GATES.md`,
`production/aws-anchor/AWS-SEED-STATUS-2026-12-17.md`, `decisions.md`.

## Verified live (2026-12-17 ~22:35 ET, gateway.8ie8ieengine.xyz/status)

- chain=test, **height 213**, headers 213, **peers 2**, mempool 0,
  indexer synced @213, initialBlockDownload false
- Genesis `00000000099973128de7aa365e79c0ef1493fd8f1e7ece02b0d7e3ed18f4d878`
  (shared across KAT networks — identity is chain+genesis pair, never hash alone)
- Stable gateway `gateway.8ie8ieengine.xyz` (TLS, AWS anchor 3.143.3.104,
  t3.medium us-east-2, P2P 19333 public, RPC loopback only, wallet disabled,
  mining off on anchor, $40/mo budget alarm). Quick-tunnel churn ended.
- `faucetClaim:true`, `txBroadcast:true` (wallet-signed testnet txs only)
- FORGE fees live: inscribe **0.05 KAT/KB + network sat/vB**,
  etch **0.001 KAT flat + network** (re-locked by DeWayn
  2026-12-18, superseding 25 KAT flat); fee recipient set on anchor
- `/runes`: 0 etched yet — first live etch still needs DeWayn's on-screen approval
- Anchor faucet balance **1,000 KAT** at height 213 (two 500 KAT UTXOs,
  heights 203 + 204; first txid
  `0f170805a8969628aa80f9042a555e426da26d2555c240830a9564929dfbaf25`).
  Note: task brief said 500 — live read-back shows a second 500 landed;
  recorded as-is, not reconciled away.
- Desktop seed + AWS anchor synced (peers ≥1 proven 2026-12-17 evening,
  height 165; peers 2 by night). First real public faucet payout proven
  earlier 2026-12-17 (10 KAT, height 116). Extension wallet balance proven
  on DeWayn's screen (20 KAT, height 163–171).

## Architecture (locked, corrected)

- **RandomX standalone/native. NO AuxPoW / merged mining** (locked
  2026-12-13, supersedes 2026-11-30 merged-mining direction; AuxPoW code
  in tree is dead code to remove before audit freeze).
- 12.375 KAT/block, halving every 840,000, DigiShield 150s target.
- **True spendable max 20,999,987.541 KAT** (not exactly 21M; corrected
  2026-12-14 audit). Premine 210,000 KAT, D13-C: 120 × 1,750 KAT monthly
  over 10 years to DeWayn's locked address (local implementation; negative-
  path functional test still owed).
- SLIP-0044 coin type **3001**.
- Testnet difficulty floor fixed `0x1f0fffff`. Mainnet floor **LOCKED
  by DeWayn 2026-12-17 23:18 ET pending outside audit** (same floor +
  genesis-to-floor rule; see production report + decisions.md).
  Implemented in source, not deployed. Mainnet NO-GO.
- Wallet: **KATORDINALS WALLET** (MV3 extension / Tauri desktop / Capacitor
  Android / ephemeral web), non-custodial, keys never leave device.
  No Neutrino claim — not verified as shipped; do not state it.
- FORGE inscription reveal + runestone encoder/indexer + rune etch/mint
  implemented, regtest-proven end-to-end, deployed testnet. Single-tx etch
  has no ord 6-confirmation name commitment yet (testnet only).
- Guardians / Dynamic Consensus Reflex: monitoring + visualizer only,
  never modify consensus.

## Done since 2026-12-01 checklist

- [x] Public testnet live (desktop seed + AWS anchor, synced, peers 2)
- [x] Stable gateway + indexer + explorer/mempool + faucet claim (10 KAT,
  24h cooldown, caps) + broadcast relay, exact-origin gated
- [x] Faucet funded on anchor (1,000 KAT live read-back, above)
- [x] Wallet connect + balance proven on DeWayn's screen; portfolio +
  Send/Receive built (v31 app / extension; desktop exe rebuild + anchor
  deploy of newest gateway code still pending at last report)
- [x] FORGE prepare → wallet PSBT approval → broadcast → confirm;
  reveal/inscribe + indexer read-back regtest-proven
- [x] Second-node sync/reorg proof (local); header-spam hardening;
  faucet claim-race fix
- [x] Pool name decided: **KAT Lair**; Markets fees approved 2026-12-01
  (marketplace 1.5% buyer, etch 25 superseded by 0.001 KAT flat
  FORGE fee 2026-12-18, inscribe superseded by 0.05 KAT/KB
  FORGE fee, launchpad 50, AMM swap 0.3%)
- [x] Outside-audit package prepared (`release-audit-package-2026-12-17/`)

## Remaining blockers (ALL must clear; any one failing = NO-GO)

### DeWayn's calls
- [ ] **DNS seed domain** — authorized 2026-12-17 23:18 ET:
  `testnet-seed.8ie8ieengine.xyz` A → 3.143.3.104 TTL 300. No
  Unstoppable connector/browser access in agent environment, so record
  creation is DeWayn's click (exact steps given); DoH verified
  NXDOMAIN before creation, gateway record live. `seed.` reserved for
  mainnet (do not create yet). Testnet vSeeds baked in source, not
  deployed. Seed2 host still owed (Oracle later, per DeWayn).
- [ ] **Pool parameters** — fee (1% proposed), payout scheme (PPLNS
  proposed), hosting/ports. Name done (KAT Lair).
- [ ] **Markets AMM mechanism** — fees approved; pool/vault design not picked.
  Real treasury address before mainnet.
- [ ] **Mainnet difficulty floor** — **LOCKED 2026-12-17 23:18 ET**
  (floor `0x1f0fffff` + genesis-to-floor height-1 rule + min-chain-work
  `0xa000`; lowering powLimit alone would NOT have fixed block 1).
  Remaining: outside audit validation + checkpoint policy.
- [ ] Open reconciliations: 65 KB vs 365 KB cap; 60/40 protocol premine vs
  D13-C + 1,000 KAT bond; eligibility nulls; checkpoint BTC-fee source;
  kat1 ord support; separate ord content domain.

### Infrastructure & operations
- [ ] 2–3 always-on seed/anchor hosts (today: desktop + 1 AWS anchor);
  external P2P handshake proven via online checker / second open-network
  node (never VM direct-TCP — egress proxy answers, not the node)
- [ ] Public testnet stability window (≥2 weeks, real external users/miners,
  reorgs/restarts/upgrades exercised, indexer consistency, monitoring/bot
  rules live: peers/height/lag/RPC/red flags every 15 min)
- [ ] Recovery runbooks, upgrade procedure, backups + restore/power-cut drill
- [ ] Operator playthroughs on real devices (DeWayn's phone/desktop = proof):
  wallet send/receive all shells, first live etch + live inscription,
  pool dashboard, markets

### Security & correctness gates
- [ ] **Independent third-party security audit** — hard gate for mainnet,
  real funds, public wallet distribution. Internal audits do not substitute.
- [ ] Fork diff committed/tagged; AuxPoW dead code removed;
  **signed reproducible release** verified on a second machine
- [ ] Premine negative-path functional test; full consensus suite green;
  difficulty/hashrate-rental simulations reviewed
- [ ] Known-issues register cleared (F-3 scantxoutset hardening, F-6..F-10,
  header-spam residual) — see release-audit-package 05
- [ ] Wallet audit pass before mainnet keys/store listing; signed packages
  (Windows zip-only, exe + WebView2Loader.dll side by side)

### Launch readiness
- [ ] This checklist signed off with audit findings fixed + re-tested
- [ ] **DeWayn's explicit go-ahead.** A launch without it does not happen.

Standing line: no leaks, no cracks, no 51% attacks, no holes — a goal and
audit standard, never an "unhackable" claim.
