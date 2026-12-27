# KAT Rare Sats — Rarity Specification

Status: implemented and tested against the live KAT testnet chain
(chain=test, genesis `00000000099973128de7aa365e79c0ef1493fd8f1e7ece02b0d7e3ed18f4d878`).
Classification is **indexer-derived metadata**: deterministic and
independently reproducible from canonical chain data, **not** a
consensus rule. Testnet coins have no value.

## 1. Numbering (identity)

Every KAT satoshi is numbered in issuance order, starting at 0,
following the ord BIP assignment algorithm with KAT's own issuance
schedule (see IDENTITY-MODEL.md and ARCHITECTURE.md):

- Block 0 issued **1,250,000,000 sats** (12.5 KAT) — its actual
  coinbase output (`CreateGenesisBlock(..., 125 * COIN / 10)` in
  `build/core/src/kernel/chainparams.cpp`).
- Block h ≥ 1 issues `GetBlockSubsidy(h)` (`validation.cpp`):
  1,237,500,000 sats (12.375 KAT) right-shifted per 840,000-block
  halving epoch, **plus** 175,000,000,000 sats (1,750 KAT) at D13-C
  premine tranche heights (h = 17,280·k, k = 1..120,
  `consensus/params.h IsPremineTrancheHeight`).

### Correction to the original brief — read this first

The design brief assumed the 210,000 KAT premine sits in the genesis
coinbase. **The chain code and the live chain say otherwise**, and
this system follows the chain:

- The genesis coinbase output is 12.5 KAT, not 210,000 KAT. Ordinal 0
  is the first sat of that 12.5 KAT output.
- The premine is paid as 120 consensus-locked tranches of 1,750 KAT
  added to the coinbase at heights 17,280, 34,560, …, 2,073,600
  (D13-C). No tranche has been issued yet at the current tip.
- Genesis also differs from `GetBlockSubsidy(0)` (12.375 KAT) by
  +0.125 KAT (12,500,000 sats): the genesis block was created with a
  12.5 KAT reward. KAT numbering follows **actual issuance for
  block 0** and the consensus schedule thereafter, so "total issued"
  always equals the independently computable sum of new sats
  (Σ coinbase outputs − fees). This identity is a required,
  passing test.

## 2. Rarity classes

| Class | Rule (KAT) | Issued so far |
|---|---|---|
| MYTHIC | First sat of the genesis block (ordinal 0) | 1 |
| LEGENDARY | First sat of a block that is **both** a halving boundary (h ≡ 0 mod 840,000) **and** a numbering-epoch boundary (h ≡ 0 mod 2,016) | 0 — first at h = 2,520,000 |
| EPIC | First sat of each halving epoch (h ≡ 0 mod 840,000, h > 0) | 0 — first at h = 840,000 |
| RARE | First sat of each numbering epoch (h ≡ 0 mod 2,016, h > 0) | 1 (h = 2,016) |
| UNCOMMON | First sat of every other block | 1 per block |
| COMMON | Everything else | the rest |

### The RARE adaptation — the honest part

Bitcoin Ordinals defines RARE as the first sat of each
difficulty-adjustment period (2,016 blocks). **KAT has no such
boundary**: KAT uses DigiShield, which retargets *every block*
(`nPowTargetTimespan == nPowTargetSpacing == 150`, so
`DifficultyAdjustmentInterval() == 1`). Applying the Bitcoin rule
literally would make every block's first sat RARE, collapsing RARE
into UNCOMMON and destroying the classification.

KAT therefore defines a **numbering epoch** of 2,016 blocks purely
as a numbering/calendar convention (≈ 3.5 days at 150 s blocks), and
RARE = first sat of each numbering epoch. This is labelled a KAT
convention everywhere it appears — it is **not** a difficulty
boundary, and no KAT document may describe it as one.

LEGENDARY inherits the adaptation: the conjunction of a halving
boundary with a numbering-epoch boundary first occurs at
h = lcm(840,000, 2,016) = **2,520,000** (halving epoch 3). The engine
computes it generally; the interface states "none issued yet" until
then. (On Bitcoin the first legendary sat is a historical debate
point; on KAT it is simply arithmetic, stated in advance.)

### Differences from Bitcoin Ordinals rarity — summary

1. Halving interval 840,000 (not 210,000); subsidy 12.375 KAT.
2. No 2,016-block difficulty boundary exists (DigiShield per-block);
   RARE uses a declared 2,016-block numbering epoch instead.
3. Genesis issuance is 12.5 KAT, diverging +0.125 KAT from the
   subsidy schedule; numbering follows actual issuance at block 0.
4. Premine enters issuance gradually as D13-C tranche sats at
   17,280-block intervals (those blocks' first sats remain
   UNCOMMON — tranche sats are ordinary issuance, numbered in
   coinbase output order like subsidy sats).
5. Duplicate-txid displacement and underpayment rules follow the
   ord BIP unchanged (neither has occurred on KAT; both are
   implemented and the indexer flags them as anomalies).

## 3. Mathematical exotics (objective layer)

Computed from the ordinal integer alone, composable, independently
checkable: `palindrome`, `repeating_digits` (≥3 identical digits),
`round_number` (≥5 trailing zeros), `prime` (exact Miller–Rabin),
`perfect_square`, `perfect_cube`, `fibonacci`. Wallet range scans
skip prime enumeration (primes are dense; prime remains exact on
single-sat lookup) — a documented, deliberate limit.

## 4. Historical layer (separate, curated)

Historical labels (Genesis Era, First Inscription, Town Wave, …)
live in `src/history.json`, each entry pinned to a block /
transaction / inscription / rune reference and labelled
VERIFIED-ON-CHAIN or CREATOR ACCOUNT. They are **not** rarity
classes and never alter numbering. Nothing enters the archive
without a verifiable reference.
