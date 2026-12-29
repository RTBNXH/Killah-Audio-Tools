# KAT milestone ledger

Timestamped paper trail for KAT decisions and landings. GitHub PR creation
and merge timestamps are the authoritative receipts; entries here point to
them. Testnet KAT has no value; mainnet remains NO-GO until independent
review.

## 2026-12-29 — KATRUNES / Katordinals / Katoshi terminology

- Ivan decision: KAT fungible assets display as **KATRUNES** (singular
  **KatRune**, "Forge a KatRune", KatRune Markets); inscriptions as
  **Katordinals**; smallest unit **Katoshi** (K-A-T-O-S-H-I;
  1 KAT = 100,000,000 Katoshi); KAT fee rates **Katoshi/vB** (never
  "KAT/vB"); Bitcoin views keep sat / sat/vB.
- Display/specification only: no consensus, protocol, or API change.
  `/runes` stays canonical; `/katrunes` alias pending gateway deploy
  (404 on audit 2026-12-29), not live.
- Ivan go-ahead (repeated 2026-12-29): process cloned repos, no new repo,
  land as documentation PRs on branch `katrunes-display-2026-12-29` in
  Killah-Audio-Tools, Killah-Audio-Tools-Whitepaper, and KAT-Ord.
- Receipt docs: [`KATRUNES.md`](KATRUNES.md), [`KATOSHI.md`](KATOSHI.md).
- **2026-12-29 — Rare KATs naming locked:** "Rare Satoshis" displays as
  **Rare KATs**, unit Katoshi, fees Katoshi/vB; `rare-sats` API
  routes/aliases and JSON fields kept for compatibility.
