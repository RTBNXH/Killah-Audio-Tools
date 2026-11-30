# RTBNXH Chain — working home

Phase 1 (research + design + scaffold) for DeWayn's own Bitcoin fork — the "A.I.M. style" version, built so he can compare it against his own fork.

**Status:** Phase 1 complete. Nothing compiled, no testnet, no launch, no outward sends.

## Files

- **`DESIGN.md`** — the full design: architecture, consensus options with trade-offs, Ordinals/Runes integration, anchoring (how it stays part of Bitcoin), wallet-as-light-node, node rewards, set-and-forget ops, toddler-simple UX, security model, and §13 — the 28 decisions that are DeWayn's before any code gets compiled.
- **`chainparams-scaffold.cpp`** — commented scaffold showing exactly where every chain-identity value goes in a Bitcoin Core v29.0 fork. Placeholders only; not compilable.
- **`PHASE2-PLAN.md`** — the gated build plan (Steps 0–9). Phase 2 does not start until DeWayn answers the §13 questions.

## The design in one paragraph

Bitcoin Core v29.0 fork, SHA-256d PoW, per-block difficulty retarget (LWMA or DigiShield — never Bitcoin's 2016-block rule), 2.5-minute blocks recommended, SegWit + Taproot active from genesis so Ordinals/Runes work, no smart contracts, anchoring via merged mining from day one (his call, 2026-11-30 — overrides the Phase 2 recommendation in DESIGN.md §4.2) + periodic OP_RETURN checkpoints into Bitcoin, wallet built on Neutrino with two honestly-labelled tiers (light wallet earns no money; contributor node earns something small for verified service), rewards app-level first with a Dash-style subsidy carve-out only if the data justifies a hard fork later, and an archival anchor node on DeWayn's own hardware with a UPS, systemd auto-restart, notifier-only updates, and cron monitoring — set and forget.

## What DeWayn must answer before any code gets compiled

The 28 questions in `DESIGN.md` §13 — name, ticker, block time, subsidy, halving interval, tail emission yes/no, difficulty algorithm, genesis timestamp, inscription/Rune activation heights, genesis rune, reward currency and bond, checkpoint frequency, anchor-node hardware, DNS seed domain, and where his own fork lives so the two can be compared.
