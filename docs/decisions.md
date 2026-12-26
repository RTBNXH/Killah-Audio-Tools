# RTBNXH Chain — decisions (DeWayn's answers)

Source: `DESIGN.md` §13, distilled in `DECISIONS-SHORTLIST.md`.
Phase 2 does not start until the big seven are answered (or explicitly deferred).

## The big seven

1. **Name + ticker — ANSWERED 2026-11-29 ~02:31 EST.**
   Chain name: **Killah•Audio•Tools**. Ticker: **KAT**.
2. **Genesis line — ANSWERED 2026-11-29 ~02:33 EST.**
   "29/Nov/2026 — Next Hustle since 1997, one man built his own chain, no permission asked."
   (DeWayn picked option 2 of 3 drafted by A.I.M.)
3. **Money shape — ANSWERED 2026-11-29 ~02:37 EST.**
   - Max supply: **21,000,000 KAT** (Bitcoin's cap).
   - Structure mirrors Bitcoin: halvings from an initial subsidy.
   - Subsidy: **12.5 KAT/block starting, halving every 840,000 blocks
     (~every 4 years, like Bitcoin)** — lands exactly on 21M at 2.5-min
     blocks. (DeWayn: "I'm going to do 12.5" — picked the 4-year option.)
   - Premine: **yes** — DeWayn will pre-mine some for himself and distribute
     over time, like Satoshi did.
   - Premine amount — ANSWERED 2026-11-30 ~09:50 EST: **210,000 KAT (1% of
     the 21M supply)** (options widget, his words).
   - Distribution plan — ANSWERED 2026-11-30 ~09:59 EST: **SLOW DRIP —
     small amounts over years, as DeWayn decides** (options widget, his words).
   - Tail emission: no — implied by the hard 21M cap (a tail would break it).
- OPEN GAP (flagged 2026-11-30): checkpoint BTC fees are paid from the
  treasury, but the premine pool holds KAT — the treasury needs a BTC source
  for checkpoint fees (convert KAT, or fund BTC separately). To be resolved
  before testnet.

## Other decisions from the call (2026-11-29 ~02:37–02:42 EST)

- **GitHub home — RTBNXH.** DeWayn is making a NEW GitHub account named
  **RTBNXH** for the blockchain work. Chain name stays **Killah•Audio•Tools**,
  ticker **KAT** — RTBNXH is the backbone, the chain lives under it; other
  projects (Killah Audio Tools etc.) can spin out as their own repos later.
  GitHub is not connected to Muse yet — once the account exists, connect it
  (https://agent.meta.ai/connectors/connect/github) and A.I.M. uploads the
  Phase 1 files. Account creation in progress ~02:42 EST.
- **Inscriptions — his rules, room to grow.** Static images are fine; NOT
  static-only — his interactive apps are real inscriptions too. No forced
  video, no bloated files. He sets the rules on what gets inscribed; if
  people tag along with their own stuff, that's on them, not the chain's
  core. Build with room to add on later.
- **Security — standing:** no leaks, no cracks, no 51% attacks, no holes.
  (Design §4 layers + testnet attack drills; no honest promise of zero
  51% attacks — see daily note 2026-11-29.)

## Still open — needs his call

- **Merged mining timing — DECIDED 2026-11-30 ~08:27 EST: DAY ONE.** DeWayn picked "Merged mining from day one" (options widget, his words). Design §4.2 had recommended Phase 2 (riskiest consensus code + pools must opt in + BIP 9 / AuxPoW conflict) — his pick overrides the recommendation; Phase 2 planning must now include AuxPoW from genesis and the pool opt-in work.
- **Q4 difficulty retarget — ANSWERED 2026-11-30 ~09:33 EST: DigiShield.** DeWayn picked "DigiShield — the battle-tested one" (options widget, his words). Per DESIGN.md §4.1: damps each change (−25%/+50% per block); most battle-tested on a merge-mined SHA-256-adjacent chain (DigiByte 2014, adopted by Dogecoin). Exact window/damping/FTL parameters to be set by adversarial simulation in Phase 2.
- **Q5 Ordinals/Runes start — ANSWERED 2026-11-30 ~09:34 EST: BOTH FROM THE START.** DeWayn picked "Both from the start" (options widget, his words). First inscription height 0/1 AND first Rune height 0/1. Overrides the DESIGN.md §13 Q16 recommendation (runes later, after the chain is stable).
- **Q17 genesis rune — ANSWERED 2026-11-30 ~09:35 EST: SEED ONE.** DeWayn picked "Seed one — a chain-native rune at genesis" (options widget, his words). A chain-native rune will be seeded at genesis. **Name — ANSWERED 2026-11-30 ~09:36 EST: RTBNXH•GENESIS** (options widget, his words; 13 letters, valid at height 0).
- **Q21 wallet tiers — ANSWERED 2026-11-30 ~09:43 EST: BOTH — PHONES EARN PERKS, DESKTOP NODES EARN REWARDS.** DeWayn picked "Both — phones earn perks, desktop nodes earn rewards" (options widget, his words). Two tiers, matching the DESIGN.md recommended model: Tier 1 light wallet (phone, perks/reputation only) and Tier 2 contributor node (desktop, always-on, reward-eligible). Confirms the design assumption that the rewardable tier is the desktop contributor node, with the wallet as its control panel.
- **Q22 reward currency — ANSWERED 2026-11-30 ~09:44 EST: KAT, THE NATIVE COIN.** DeWayn picked "KAT — the native coin" (options widget, his words). Contributor-node rewards are paid in KAT from the pre-funded Phase A pool/treasury.
- **Q23 Tier 2 bond — ANSWERED 2026-11-30 ~09:46 EST: WATCHED BOND, NO SLASHING.** DeWayn picked "Watched bond — spend it, lose eligibility, no slashing" (options widget, his words). Phase A model per DESIGN.md: bond UTXO watched app-level; spending it = loss of eligibility; no slashing. Bond amount — ANSWERED 2026-11-30 ~09:51 EST: **1,000 KAT** (options widget, his words).
- **Q26 anchor node hardware — ANSWERED 2026-11-30 ~09:47 EST: BOTH.** DeWayn picked "let's do both" (his words). Mini-PC (8–16 GB RAM, 2 TB NVMe) as primary anchor node + Raspberry Pi 5 (8 GB + 1 TB SSD) as the second seed node — matches the design's redundancy requirement (second seed in a different location/power). Small UPS in front of both.
- **Q28 his own fork — ANSWERED 2026-11-30 ~09:48 EST: NOT AVAILABLE YET.** DeWayn: "i don't have that part yet" (his words). His own fork is not ready to share. The Step 0 side-by-side comparison is DEFERRED until he has it — Phase 2 proceeds on the A.I.M.-style design alone, and the comparison gets written up when his fork arrives.
- **Technical defaults — ACCEPTED 2026-11-30 ~09:49 EST (DeWayn: "Take the design defaults for those").**
  - Q13 `enforce_BIP94 = true` from genesis — YES (timewarp defence).
  - Q14 block weight limit — keep **4,000,000 WU** (Bitcoin's limit; changing it changes max inscription size).
  - Q18 OP_RETURN relay policy for runestones — keep **Bitcoin's defaults**.
  - Q20 cadence ratio once merged mining exists — **1:1:1** merged/permissionless/index (Fractal model).
  - Q25 BIP 158 filter type for inscriptions/Runes — **deferred to Phase 2 testing** per DESIGN.md §7.2 (test whether Rune discovery works from basic filters first; do not decide until tested).
- **Q19 checkpoint frequency — ANSWERED 2026-11-30 ~09:53 EST: EVERY BITCOIN BLOCK (~10 MINUTES).** DeWayn picked "Every Bitcoin block — about every 10 minutes" (options widget, his words). Checkpoints of chain tip/state root written into Bitcoin every Bitcoin block. **Payer — ANSWERED 2026-11-30 ~09:54 EST: THE TREASURY, FROM THE PREMINE POOL** (options widget, his words).
- **Q24 epoch length — ANSWERED 2026-11-30 ~09:55 EST: MONTHLY.** DeWayn picked "Monthly" (options widget, his words). Contributor rewards settle monthly. **Budget cap — ANSWERED 2026-11-30 ~09:57 EST: 1,000 KAT PER MONTH** (options widget, his words). At that rate the 210,000 KAT premine pool covers ~17.5 years of rewards.
- **Rewards economics — APPROVED 2026-12-01 ~01:15 EST (DeWayn: "Approve the economics as tested", options widget).** Phase A test values are now LOCKED: score weights **challenge 40% / served bytes 40% / attestation 20%**; caps **per-node 25% of epoch budget, per-IP 40%**; reputation **new node 0.10, +0.10 per clean epoch to max 1.0, ×0.5 on a failed epoch**; epoch budget pro-rata from 1,000 KAT/month (17,280 blocks/month at 150 s). Evidence for the approval: 4 epochs settled on private 3-node regtest, 4.51388886 KAT paid, farm test 10 fake nodes earned 0 KAT, bond rule proven live (spent bond = 0 KAT, no slashing). See `build/STEP5-NOTES.md`. Phase B (consensus carve-out) is NOT approved — it needs its own call.
- **Q27 DNS seed + second seed location — DEFERRED 2026-11-30 ~09:58 EST.** DeWayn: "i don't have one the 8ie8ie site is something else" (his words). No seed domain yet, and 8ie8ieengine.xyz is not the seed — it's the BAW site. DNS seed domain and second seed node location deferred until he has a domain / decides the location.
- GATE STATUS 2026-11-30 ~09:59 EST: all 28 DESIGN.md §13 questions are now
  answered or explicitly deferred. Phase 2 Step 0 gate is met (decisions.md
  complete; version pinning is the remaining Step 0 task; fork comparison
  deferred until DeWayn's own fork is ready).
- **Q29 premine total — ANSWERED 2026-11-30 ~13:14 EST: 21M TOTAL, PREMINE INSIDE IT.**
  DeWayn picked "21M total, premine inside it" (options widget, his words).
  Total max supply is 21,000,000 KAT; the 210,000 KAT premine sits inside it
  (block 1 coinbase, unchanged); mining emission is 20,790,000 KAT.
  Consequence: the subsidy schedule must be adjusted so emission totals
  20,790,000 (the halving schedule stays 840,000 blocks; the arithmetic points
  to a 12.375 KAT starting subsidy — 12.375 × 840,000 × 2 = 20,790,000 — to be
  confirmed by the fix task). MAX_MONEY becomes 21,000,000 KAT. Fix to be done
  after Step 3 finishes, so it does not touch the build Step 3 is working with.
- **Q29 FIX — DONE 2026-11-30 ~14:30 EST (after Step 3 finished).** Arithmetic
  confirmed: 12.375 × 840,000 × 2 = 20,790,000 emission; + 210,000 premine =
  21,000,000 total exactly. Code: `src/consensus/amount.h` MAX_MONEY
  21,210,000 → 21,000,000; `src/validation.cpp` starting subsidy 12.5 →
  12.375 KAT (`12375 * COIN / 1000` = 1,237,500,000 sats); `src/kernel/chainparams.cpp`
  money comment updated. Rebuilt clean (BUILD_EXIT:0), verified on private
  regtest: block-1 coinbase 210,012.375 KAT, blocks 2–4 12.375 KAT each;
  regtest + mainnet geneses unchanged. Full record: `build/Q29-FIX-NOTES.md`.

## Wallet — UniSat-style, new workstream 2026-11-30
- **Ask (DeWayn, 2026-11-30 ~13:37 EST):** build a wallet like UniSat (https://unisat.io/download) — iOS + Android + a web-based version where users create an account online. Security standing line (his words): very secure, no cracks, no leaks, no holes, no back doors — this is people's money. Same standard for all three versions. UniSat's own model (read from their download page the same day): 100% non-custodial, open-source and audited, privacy-first.
- **Custody — DECIDED 2026-11-30 ~13:40 EST: NON-CUSTODIAL.** DeWayn picked "Non-custodial — keys never leave my device" (options widget, his words). Keys are generated and held on the user's own device/browser; no server ever sees private keys or seed phrases. Matches the design's Neutrino light-wallet direction (DESIGN.md §7) and UniSat's model. Custodial accounts (server holds keys) explicitly rejected.
- **Chains — DECIDED 2026-11-30 ~13:40 EST: KAT + BITCOIN.** DeWayn picked "KAT + Bitcoin" (options widget, his words). The wallet holds both chains: KAT (native) and Bitcoin (his people hold BTC assets like BAW too).
- **Build order (recommendation, not decided):** web wallet first (browser-native, like his other tools), then iOS + Android from the same code.
- **KAT token logo — DECIDED 2026-11-30 ~14:30 EST:** DeWayn uploaded the KAT emblem (black panther head on red circle, cyan pulse/heartbeat line) and said "use this the logo for the KAT token". Source file: `~/workspace/user/media_library/image/KAT_Emblem.png` (PNG 672×672, 391,457 bytes, md5 63115b3dfb7a4d15495c9c8f48da93c0). Copies: `~/workspace/rtbnxh-chain/assets/kat-emblem.png` (chain asset) and `~/workspace/kat-wallet/assets/kat-emblem.png` (wallet UI). Note: the GitHub push path rejects binary files, so the PNG cannot be pushed to the repos by the agent — it lives in the workspace and the wallet; DeWayn can drag-drop it into a repo if he wants it on a GitHub page.

## Master Blueprint check — 2026-11-30 ~16:24 EST
- DeWayn pasted "Master Blueprint: Sovereign UTXO Blockchain" (3 sections), saved verbatim at `~/workspace/rtbnxh-chain/MASTER-BLUEPRINT.md`. Checked line by line against what is built/decided — **nothing contradicts; nothing new to build**:
  - §1 Fork + 100M units/coin: DONE (Step 2 fork; COIN inherited). Private ord index (no hosted-API filtering): DONE (Step 3 ord fork); standing rule — no hosted indexer without his yes. On-chain state, no off-chain scaling layers: LOCKED (inscription layer only, no smart contracts).
  - §2 UTXO locking: DONE (ord-wiring run, verified 13/13 tests). PSBT pipeline: PENDING — next wallet run. Hardware-bound keys: mobile later; web vault AES-256-GCM + PBKDF2 600k DONE.
  - §3 DigiShield difficulty (CPU→GPU evolution): DONE (Step 2). 21M cap + halvings: DONE (Q29 fix, 12.375 KAT). Premine governance (210K inside 21M, slow drip): DECIDED.
- **Ask (DeWayn, 2026-11-30 ~14:36 EST):** create markets for the KAT blockchain (may integrate with other markets later, ours first). He pasted the full Ordinals/Runes ecosystem list (PSBT order-book marketplaces: Magic Eden, OKX, UniSat, Gamma, Ordzaar, Satflow, Ordswap/ORDX, Scarce.City, Trio, BitX; AMM DEXs: Nexus/DotSwap, Saturn, RunesDEX, Luminex, Liquidium; indexers: ord, Best in Slot, Ordiscan, Hiro, UniSat API, OPI, Sandshrew/Metashrew, Titan, Ord.io, NOWNodes/QuickNode) and asked for ideas for OUR markets + how people inscribe/etch Runes and inscribe Ordinals.
- **Scope — LOCKED: Runes + Ordinals ONLY.** Runes IS the token mechanism; no separate token standard. (DeWayn corrected himself mid-message: "nah let's not we just going to stick with runes runes and ordinals".)
- **Fees — OPEN, his call before mainnet:** we can earn from transaction fees; the markets build carries a fee-model proposal (marketplace % in KAT to treasury, etch/inscribe service fee, AMM swap-fee split) as PROPOSED numbers on regtest only. No fee numbers are decided yet.
- **Build:** marketplace (PSBT order book) + inscriber/etcher v1 in build now (~/workspace/kat-markets/); AMM is the second market — mechanism (UTXO bundling vs multi-sig vault pools vs execution layer) is DeWayn's pick after the plan lands.
- **Landscape update (DeWayn, 2026-11-30 ~15:07 EST):** Magic Eden EXITED Bitcoin + EVM to refocus on Solana/iGaming; volume shifted to Horizon Market, BeFi Labs (Runes spot/perps), and in-wallet aggregators (Satsdaq, Oyl, Xverse). **Graveyard effect (design direction):** big marketplaces drowned in illiquid inscriptions/tokens after hype cooled — our markets build against that: curated launchpad, utility-first listings (functional inscriptions/apps), no junk flooding. Perps are a later-phase idea only.
- **Wallet security additions (DeWayn, 2026-11-30 ~15:07 EST):** strict UTXO coin control (freeze inscription/Rune UTXOs so they never get spent as fees) + UTXO splitting — added to the ord-wiring run. PSBT signing/validation and explicit backup verification during onboarding are the NEXT wallet run (the marketplace needs PSBT to execute swaps). Already covered in v1: CSPRNG BIP-39, AES-256-GCM + PBKDF2 600k vault, no plaintext keys.

## SLIP-0044 coin type — DECIDED 2026-12-01 ~07:15 EST (delegated to A.I.M.)
- **Coin type 3001.** DeWayn said "You make the coin type number" (2026-12-01 ~07:10 EST) — the choice was delegated to A.I.M.
- Method: pulled the live SLIP-0044 registry from satoshilabs/slips that morning (1,489 entries). The old placeholder **314 was already taken — by MOAC** — so shipping on it would have collided with MOAC wallets' derivation paths. 3001 is the next free number at the sequential assignment frontier (3000 taken, 3001/3002 free) and was verified free in the registry file dated 2026-12-01.
- Applied: `~/workspace/kat-wallet/src/core.js` lines 25/31/37 (katMain, katTest, katRegtest) — `coinType: 3001`, placeholder note replaced. Bundle + standalone rebuilt (standalone md5 36924d89be4f487900b016f09d32677b, 6,393,761 B). `npm test` 92 pass, 0 fail, 1 skipped (the 1 fail on the first run after the edit was the stale bundle still deriving 314 paths — fixed by the rebuild, not by a test change).
- Derivation path is now `m/86'/3001'/account'/change/index` (BIP86 Taproot). Any address derived before this change (under 314) is a different address — nothing on regtest held real funds, so nothing was lost.
- Still owed (formal step, not blocking testnet): register 3001 for KAT in the public SLIP-0044 registry (PR to satoshilabs/slips) so no later coin takes it.

## AuxPoW cadence (Q2) — DECIDED 2026-12-01 ~08:02 EST
- **1:1:1 cadence is a pool-side convention, not a consensus rule.** DeWayn picked option (a) from AUXPOW-DESIGN.md §8.2 Q2 ("Pool-side convention — simplest, unenforceable"). A KAT node cannot distinguish a real Bitcoin parent from a dummy parent from the block alone, so no consensus mechanism enforces the cadence. The ratio stands as the target for pools; the node does not check it. This does not block AuxPoW itself.

## SLIP-0044 registration PR — FILED 2026-12-01 ~08:24 EST
- PR #2112: https://github.com/satoshilabs/slips/pull/2112 — "Add KAT (Killah Audio Tools) coin type 3001". Open, 1 commit (3608f42), 1 file changed, no conflicts. Waiting on the SLIP maintainers to merge. Coin type 3001 is used in the wallet already; registration is the public record so nobody else takes it.

## KAT Lair — pool name — DECIDED 2026-12-01 ~15:19 EST
- **Pool name: KAT Lair.** DeWayn picked it from four options (KAT Lair, Panther Pool, Hustle Hash, Blaze Pool). Replaces the working title "K.A.T. Pool" in the dashboard, onboarding, config, coinbase tag, and readiness docs (PUBLIC-POOL-READINESS.md D3 + M10, MAINNET-READINESS.md §1 #3).
- **Coinbase tag:** new pool blocks carry `KAT Lair` (config-core.json `coinbaseTag`, 8 chars like the old tag). Old regtest blocks carry `KAT Pool` — that is history, not an error.
- **Emblem:** the KAT emblem (black panther head on red circle, cyan pulse) is the pool's mark — already inlined in the dashboard + onboarding headers (verified: inlined bytes md5 63115b3dfb7a4d15495c9c8f48da93c0, matches the source PNG); a file copy now lives at `~/workspace/kat-pool/assets/kat-emblem.png` (same md5 as the chain/wallet copies).

## D1 — Premine beneficiary — DECIDED 2026-12-01 ~17:08 EST — Option A
- **Decision: Option A — consensus-locked payout to DeWayn's confirmed KAT address.** DeWayn picked A from the premine decision package (PREMINE-DECISION-PACKAGE-2026-12-01.md). The block-1 coinbase will pay the 210,000 KAT premine to a fixed output locked in consensus code.
- **Not yet built — two things needed first:** (1) his confirmed KAT wallet address (generated in the KAT Wallet, coin type 3001, derivation m/86'/3001'/... — the BTC Taproot address on file must NOT be used; it is a different chain); (2) the governance policy (D13, currently draft) approved, since Option A is a consensus code change that must go through it, with new tests + independent verification + review.
- Options B (locked-down launch) and C (decide later) are closed by this decision. Do NOT design or implement the fix until the address is confirmed and D13 is approved.

## Mainnet difficulty floor — LOCKED 2026-12-17 23:18 EST (pending outside audit)
- DeWayn: "Go ahead and lock the floor and add the testnet seed record for me."
- Locked design: mainnet `powLimit=0x1f0fffff` (~4,096 expected hashes, = testnet floor), `fPowGenesisToFloor` height-1 rule (block 1 takes floor exactly, DigiShield from height 2, genesis hash unchanged, no mainnet min-difficulty escape), `nMinimumChainWork=0xa000`. Lowering powLimit alone would not fix block 1 (DigiShield derives from genesis nBits).
- Simulation + unit tests PASS 2026-12-17 (`production/SEED-AND-MAINNET-FLOOR-2026-12-17.md`). Implemented in source, not deployed/packaged.
- Lock is pending independent outside audit. **Mainnet NO-GO unchanged** — no mainnet block 1 until audit + all readiness gates + DeWayn explicit go-ahead.
- DNS seed: `testnet-seed.8ie8ieengine.xyz` A → 3.143.3.104 TTL 300 authorized; `seed.8ie8ieengine.xyz` reserved for mainnet, do not create yet.
