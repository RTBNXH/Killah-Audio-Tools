# Killah Audio Tools (KAT) — design and records home

Phase 1 (research + design + scaffold) for DeWayn's own Bitcoin fork — the "A.I.M. style" version, built so he can compare it against his own fork.

> **Status — 2026-12-29:** KAT testnet is live; check current height/peers at https://gateway.8ie8ieengine.xyz/api/status and explore at https://8ie8ieengine.xyz. Testnet KAT has no value. KAT mainnet is NOT live and remains NO-GO until independent review. CPU-only RandomX; AuxPoW inert; 12.375 KAT/block; 150-second target. Build functional technology that lasts.

## Latest — newest first

- **2026-12-29 — KATRUNES terminology + asset-selector spec:** KAT fungible assets display as **KATRUNES** (singular **KatRune**, "Forge a KatRune", KatRune Markets), inscriptions as **Katordinals**, smallest unit as **Katoshi** (1 KAT = 100,000,000 Katoshi), fees **Katoshi/vB**, **Rare KATs** (`rare-sats` API aliases kept) — display only, no consensus/protocol/API change. Asset selector covers KAT / KatRunes / Katordinals / KATLAS / characters / domains (.kat/.kom/.rom/.8ie) with protected-UTXO, PSBT-safety, and TV watch-only rules. `/runes` stays canonical; `/katrunes` alias is pending gateway deploy (404 on audit 2026-12-29), not live. See [`KATRUNES.md`](KATRUNES.md).

- **2026-12-29 — Canonical correction:** older SHA-256d/AuxPoW/merged-mining and 12.5 KAT entries below are superseded history. Current KAT is CPU-only RandomX, AuxPoW inert, 12.375 KAT/block, testnet live, mainnet NO-GO until independent review. Runnable node source is not published here before Block 1.


- **2026-12-01 — AuxPoW workspace inspection:** AuxPoW proven integrated in the workspace (wiring cited file:line); tests re-run — unit 8/8, functional F1–F9 pass; README 12.5 is superseded history, code says 12.375; premine beneficiary still open, needs DeWayn's decision. See `build/AUXPOW-WORKSPACE-INSPECTION-2026-12-01.md`.
- **2026-12-01 — AuxPoW merged mining implemented + audited; KAT consensus tests 13/13; checkpoints proven on regtest (2 anchors); rewards state published + 2,115-sat gap reconciled; SLIP-0044 PR #2112 filed for coin type 3001.**
- **2026-12-01 — Testnet pool decision:** the pool opens to others on the test chain first (test coins, no real money); mainnet stays gated on the outside audit + open blockers. Pool core done (stratum live, 6 blocks found on regtest, 35 shares, 0 rejected) and payouts done (3 cycles confirmed on regtest). Pool repo to be created; work lives in `kat-pool/` for now.
- **2026-12-01 — KAT Builder Brief added:** guide for the second AI joining the team — inscribe/etch page, market website, indexer front-end, mempool explorer, in that order. See `KAT-BUILDER-BRIEF.md`.
- **2026-12-01 — Rewards economics APPROVED:** score weights challenge 40% / served bytes 40% / attestation 20%; caps per-node 25% of epoch budget, per-IP 40%; reputation new node 0.10, +0.10 per clean epoch to max 1.0, ×0.5 on a failed epoch; epoch budget pro-rata from 1,000 KAT/month. Phase B (consensus carve-out) NOT approved — needs its own call. See `decisions.md` and `build/STEP5-NOTES.md`.
- **2026-12-01 — Step 5 done (rewards Phase A):** reward service settled 4 epochs on private 3-node regtest — 4.51388886 KAT paid from the 10,000 KAT pool; farm test passed (10 fake nodes earned 0 KAT); bond rule proven live (spent bond = 0 KAT, no slashing); Tier 1 earned 0 KAT. See `build/STEP5-NOTES.md`.

- **2026-12-01 — Repo catch-up push:** `decisions.md` (Markets section + Master Blueprint check, Nov 30) and the security audit + fork package now on main — `MASTER-BLUEPRINT.md`, `SBOM.md`, `REPRODUCIBLE-BUILD.md`, `build/q29-verify.sh`, `security-audit/` (verification notes + `SECURITY-READINESS.md`, NO-GO stands) and `security-audit/kat-core-fork-package/` (incl. `CORE-DIFF.patch`). See `decisions.md`, `security-audit/SECURITY-READINESS.md`.
- **2026-11-30 — Q29 fix done:** subsidy now 12.375 KAT starting, 21M total exactly (210,000 premine inside it), genesis hashes unchanged. Verified on regtest: block 1 pays 210,012.375 KAT, blocks 2+ pay 12.375 KAT. See `build/Q29-FIX-NOTES.md`.
- **2026-11-30 — Step 3 done:** ord forked for KAT (10 files), RTBNXH•GENESIS seeded and readable, KILLAH•AUDIO•TOOLS etched (id 127:1), inscription created and byte-identical on read-back. See `build/STEP3-NOTES.md`. Q29 subsidy fix now running.
- **2026-11-30 — Step 3 (ord fork) resumed** on DeWayn's go-ahead; genesis rune RTBNXH•GENESIS being seeded; first rehearsal transaction mined + sent on private regtest (100 KAT).
- **2026-11-30 — Wallet decided:** non-custodial, KAT + Bitcoin, web first then iOS/Android. Keys never leave the user's device. Building now in its own repo (see below).
- **2026-11-30 — Q29 answered:** 21M total supply, premine inside it. Subsidy fix (12.375 KAT starting) queued after Step 3.
- **2026-11-30 — Step 2 done:** fork built (8-file diff on Core v29.0), regtest verified, mainnet genesis mined, DigiShield verified live. See `build/STEP2-NOTES.md`.
- **2026-11-30 — Step 1 done:** Core v29.0 + ord 0.29.1 pinned, built clean, 1 regtest block mined. See `PINS.md`, `build/STEP1-NOTES.md`.
- **2026-11-30 — All 28 design questions answered:** chain named Killah•Audio•Tools (KAT), 21M supply, 12.5 KAT/block, halving every 840,000 blocks, premine 210,000 KAT slow drip, merged mining from day one. See `decisions.md`.
- **2026-11-28 — Phase 1 complete:** design + scaffold.

## Desktop App — Reference Build

- **Current reference: KAT-TESTNET-APP-v53 (2027-01-01).** Reference build — DeWayn-verified on his desktop 2027-01-01.
- What v53 adds over v52: seed-phrase (12/24 words) and WIF private-key import that restores the same wallet as the KATORDINALS extension (derivation core byte-identical to the extension's, cross-checked against the extension's own test vectors), create-new-wallet from a seed phrase, a wallet password (node-level encryption) with an unlock prompt before sends and listings, and chain snapshot export/import so a fresh node starts near the tip instead of block 0.
- Package: `KAT-TESTNET-APP-v53.zip` (41,279,828 B) — SHA-256 `4f42dda5d873d0ba0715d80479d699d2b6bbade5f9712c8e6ce1613d05fef132`. Testnet only — testnet KAT has no value, and nothing here touches mainnet.
- Previous reference: v41 (locked 2026-12-23, "Perfect. It works.") — superseded by v53 as the reference build; v41 remains the historical lock.

## Files

- **`DESIGN.md`** — the full design: architecture, consensus options with trade-offs, Ordinals/Runes integration, anchoring (how it stays part of Bitcoin), wallet-as-light-node, node rewards, set-and-forget ops, toddler-simple UX, security model, and §13 — the 28 decisions that are DeWayn's before any code gets compiled.
- **`chainparams-scaffold.cpp`** — commented scaffold showing exactly where every chain-identity value goes in a Bitcoin Core v29.0 fork. Placeholders only; not compilable.
- **`PHASE2-PLAN.md`** — the gated build plan (Steps 0–9). Phase 2 started 2026-11-30 — all §13 questions answered; see `decisions.md`.

## The design in one paragraph

Bitcoin Core v29.0 fork, SHA-256d PoW, per-block difficulty retarget (LWMA or DigiShield — never Bitcoin's 2016-block rule), 2.5-minute blocks recommended, SegWit + Taproot active from genesis so Ordinals/Runes work, no smart contracts, anchoring via merged mining from day one (his call, 2026-11-30 — overrides the Phase 2 recommendation in DESIGN.md §4.2) + periodic OP_RETURN checkpoints into Bitcoin, wallet built on Neutrino with two honestly-labelled tiers (light wallet earns no money; contributor node earns something small for verified service), rewards app-level first with a Dash-style subsidy carve-out only if the data justifies a hard fork later, and an archival anchor node on DeWayn's own hardware with a UPS, systemd auto-restart, notifier-only updates, and cron monitoring — set and forget.

## Decisions — all answered

The 28 questions in `DESIGN.md` §13 — name, ticker, block time, subsidy, halving interval, tail emission yes/no, difficulty algorithm, genesis timestamp, inscription/Rune activation heights, genesis rune, reward currency and bond, checkpoint frequency, anchor-node hardware, DNS seed domain, and where his own fork lives so the two can be compared — **all answered or explicitly deferred by DeWayn, 2026-11-30. See `decisions.md` for the locked record.**
