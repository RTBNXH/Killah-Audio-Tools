/* KAT consensus parameters for satoshi numbering — derived from the
 * actual chain code, not assumed from Bitcoin:
 *  - build/core/src/kernel/chainparams.cpp: genesis created with
 *    genesisReward = 125 * COIN / 10 = 12.5 KAT (all networks).
 *  - build/core/src/validation.cpp GetBlockSubsidy(): initial subsidy
 *    12.375 KAT (12375 * COIN / 1000), right-shifted per halving epoch,
 *    halving interval 840,000 blocks; plus the D13-C premine tranche
 *    (+1,750 KAT) at tranche heights.
 *  - build/core/src/consensus/params.h: nPremineTrancheInterval 17280,
 *    nPremineTranches 120, nPremineTrancheAmount 1750 KAT;
 *    IsPremineTrancheHeight(h): h > 0, h % 17280 == 0, h/17280 <= 120.
 *  - Difficulty: DigiShield retargets EVERY block
 *    (nPowTargetTimespan == nPowTargetSpacing == 150, so
 *    DifficultyAdjustmentInterval() == 1). There is NO 2016-block
 *    difficulty boundary on KAT. See docs/RARITY-SPEC.md for how the
 *    RARE class is adapted, honestly labelled as a KAT convention.
 *
 * ISSUANCE / NUMBERING RULE (KAT adaptation of the ord BIP):
 * Sats are numbered in the order issued. Block 0 issued its actual
 * coinbase output: 1,250,000,000 sats (12.5 KAT). This differs from
 * GetBlockSubsidy(0) = 1,237,500,000 by +12,500,000 sats (0.125 KAT),
 * a discrepancy baked into CreateGenesisBlock (125*COIN/10). KAT
 * numbering follows ACTUAL issuance for block 0 and the consensus
 * subsidy schedule for every later block, so "total issued" always
 * equals the independently computable sum of new sats. For h >= 1,
 * issuance(h) = GetBlockSubsidy(h) including tranche additions.
 * If a future coinbase underpays its schedule, numbering still
 * advances by the scheduled amount (ord BIP rule) and the shortfall
 * is recorded as unissued — the indexer flags it per block.
 */
export const COIN = 100_000_000;
export const GENESIS_ISSUANCE_SAT = 1_250_000_000; // 12.5 KAT, actual
export const BASE_SUBSIDY_SAT = 1_237_500_000;     // 12.375 KAT
export const HALVING_INTERVAL = 840_000;
export const PREMINE_TRANCHE_INTERVAL = 17_280;
export const PREMINE_TRANCHES = 120;
export const PREMINE_TRANCHE_SAT = 175_000_000_000; // 1,750 KAT
export const MAX_MONEY_SAT = 2_099_998_754_100;     // 20,999,987.541 KAT audited spendable max (informational)
/* KAT numbering epoch: 2,016 blocks retained as a numbering/calendar
 * epoch ONLY (not a difficulty boundary — DigiShield adjusts every
 * block). RARE = first sat of each numbering epoch. */
export const NUMBERING_EPOCH = 2_016;

export function isPremineTrancheHeight(h) {
  return h > 0 && h % PREMINE_TRANCHE_INTERVAL === 0
    && h / PREMINE_TRANCHE_INTERVAL <= PREMINE_TRANCHES;
}
/** Consensus subsidy schedule for h >= 0 (GetBlockSubsidy). */
export function scheduledSubsidySat(h) {
  if (!Number.isInteger(h) || h < 0) throw new Error('BAD_HEIGHT');
  const halvings = Math.floor(h / HALVING_INTERVAL);
  if (halvings >= 64) return 0;
  let s = BASE_SUBSIDY_SAT >> halvings; // exact: values stay < 2^53 for all epochs with nonzero subsidy
  // BigInt shift for exactness at deep epochs:
  s = Number(BigInt(BASE_SUBSIDY_SAT) >> BigInt(halvings));
  if (isPremineTrancheHeight(h)) s += PREMINE_TRANCHE_SAT;
  return s;
}
/** New sats actually numbered at height h. */
export function issuanceSat(h) {
  if (h === 0) return GENESIS_ISSUANCE_SAT;
  return scheduledSubsidySat(h);
}
/** First ordinal issued at height h (cumulative issuance before h). */
export function firstSatOfBlock(h) {
  if (!Number.isInteger(h) || h < 0) throw new Error('BAD_HEIGHT');
  if (h === 0) return 0;
  // Sum issuance over full halving epochs before h, then the tail.
  // Closed form per epoch: epoch e covers heights [e*840000, (e+1)*840000)
  // with per-block base subsidy BASE >> e. Height 0 is special-cased:
  // epoch 0's sum uses GENESIS for h=0 and BASE for h>=1.
  let total = 0;
  const fullEpochs = Math.floor((h - 1) / HALVING_INTERVAL); // epochs fully before the epoch containing h-1... computed directly below
  // Direct, obviously-correct accumulation over epochs (<= 64 iterations):
  total = 0;
  let remaining = h; // number of blocks before h: heights 0..h-1
  let e = 0;
  while (remaining > 0) {
    const inEpoch = Math.min(remaining, HALVING_INTERVAL);
    if (e === 0) {
      // heights 0..inEpoch-1: height 0 = GENESIS, rest BASE
      total += GENESIS_ISSUANCE_SAT + (inEpoch - 1) * BASE_SUBSIDY_SAT;
    } else {
      total += inEpoch * Number(BigInt(BASE_SUBSIDY_SAT) >> BigInt(e));
    }
    remaining -= inEpoch;
    e++;
  }
  // Add tranche amounts for tranche heights in [1, h-1]:
  const tranches = Math.min(
    Math.floor((h - 1) / PREMINE_TRANCHE_INTERVAL), PREMINE_TRANCHES);
  if (tranches > 0) total += tranches * PREMINE_TRANCHE_SAT;
  return total;
}
/** Total sats issued in blocks 0..tip inclusive. */
export function totalIssuedSat(tip) {
  if (tip < 0) return 0;
  return firstSatOfBlock(tip + 1);
}
/** Rarity class of the FIRST sat of block h. */
export function blockFirstSatRarity(h) {
  if (h === 0) return 'MYTHIC';
  const halving = h % HALVING_INTERVAL === 0;
  const epoch = h % NUMBERING_EPOCH === 0;
  if (halving && epoch) return 'LEGENDARY';
  if (halving) return 'EPIC';
  if (epoch) return 'RARE';
  return 'UNCOMMON';
}
/** Rarity class of an arbitrary ordinal, given the block it was issued in. */
export function satRarity(ordinal, issuedHeight) {
  if (ordinal === firstSatOfBlock(issuedHeight)) {
    return blockFirstSatRarity(issuedHeight);
  }
  return 'COMMON';
}
/** Height at which an ordinal was issued (binary search over firstSatOfBlock). */
export function issuedHeightOf(ordinal, tip) {
  let lo = 0, hi = tip;
  while (lo < hi) {
    const mid = Math.floor((lo + hi + 1) / 2);
    if (firstSatOfBlock(mid) <= ordinal) lo = mid; else hi = mid - 1;
  }
  return lo;
}
/** First height > 0 that is both a halving boundary and a numbering-epoch boundary. */
export function firstLegendaryHeight() {
  // lcm(840000, 2016): 840000 = 2^6*3*5^4*7, 2016 = 2^5*3^2*7 -> lcm = 2^6*3^2*5^4*7
  return 2_520_000;
}
export const RARITY_CLASSES = ['COMMON', 'UNCOMMON', 'RARE', 'EPIC', 'LEGENDARY', 'MYTHIC'];
