# RTBNXH Chain — the decisions before Phase 2 (shortlist)

Source: `DESIGN.md` §13 (28 questions), distilled 2026-11-28. Nothing here is
decided — every line below is DeWayn's call. Recommendations are marked as
such and come from the design, not from me.

Phase 2 does not start until these are answered (or explicitly deferred).
Answers go in `decisions.md` (Phase 2, Step 0).

## The big seven — answer these first, one at a time

1. **Name + ticker.** What is the chain called, and its currency code?
   (Q1–2)
2. **Genesis line.** The dated, attributable timestamp string — the fork's
   birth certificate, like Bitcoin's Times headline. (Q3)
3. **Money shape.** Block time (recommendation: 2.5 min), initial subsidy,
   halving interval (recommendation: ~840,000 blocks so halvings land ~every
   4 years), tail emission yes/no + floor. These four set the total supply —
   no supply number exists until then. Plus: its own coin, or BTC-denominated
   fees? (Q6–10)
4. **Launch security.** Pure PoW at launch (recommendation) or merged mining
   from day one? Day-one merged mining front-loads the riskiest consensus
   code and a pool negotiation. Difficulty algorithm: LWMA or DigiShield?
   (Q11–12)
5. **Ordinals / Runes start.** First inscription height (recommendation:
   from height 0/1), first Rune height (recommendation: later, once the chain
   is stable), and: seed a chain-native genesis rune, or none? (Q15–17)
6. **Wallet — literal or control panel?** Is "wallet open = power/uptime"
   meant literally for phones, or is the real rewardable tier an always-on
   desktop contributor node with the wallet as its control panel? The design
   assumes the latter. And what is the reward paid in — the fork's native
   coin, a Rune, or non-monetary perks? (Q21–22)
7. **The anchor node.** Mini-PC (8–16 GB RAM, 2 TB NVMe, recommendation)
   or Raspberry Pi 5 8 GB + 1 TB SSD — plus a small UPS either way. And where
   is *your* fork — your computer, GitHub, somewhere else — so the two
   versions can be compared side by side before code is written? (Q26, Q28)

## The rest (builder-assignable or Phase 2 detail)

- Network identity values (magic bytes, ports, bech32 HRP, prefixes) —
  builder can assign, DeWayn approves. (Q4)
- Base version: Bitcoin Core v29.0? (v30 removes checkpoints.) (Q5)
- `enforce_BIP94 = true` from genesis (recommendation: yes — timewarp
  defence); block weight 4,000,000 WU? (Q13–14)
- OP_RETURN relay policy for runestones — Bitcoin defaults? (Q18)
- Checkpoint frequency into Bitcoin + who pays the BTC fees; merged /
  permissionless ratio once merged mining exists. (Q19–20)
- Tier 2 bond, if any (amount, locked/watched/slashable); epoch length and
  per-epoch budget cap for Phase A rewards; new BIP 158 filter type for
  inscriptions/Runes vs full-block fetch. (Q23–25)
- DNS seed domain + operator; second seed node location. (Q27)

## Honest catch carried from Phase 1

A small chain is cheap to attack: matching a 1 PH/s chain costs ~$1.77/hr
rented. Attack cost is not a defence — the fast difficulty retarget and
merged mining later are what matter.
