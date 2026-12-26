# RTBNXH Chain — Design Document (Phase 1)

**Status:** Phase 1 — research + design + scaffold only. Nothing compiled, no testnet, no launch, no outward sends.
**Working home:** `~/workspace/rtbnxh-chain/` (directory name is a working label only — the chain's real name is DeWayn's call).
**Date:** 2026-11-28
**Built from:** five verified research reports (Bitcoin Core fork/consensus, Ordinals/Runes, L2 anchoring, wallet-as-light-node/rewards, set-and-forget ops). Every technical claim below traces to a source cited in §14. Anything marked **RECOMMENDATION** is a recommendation, not a decision — the decisions are DeWayn's (§13).

> DeWayn's own fork was **not found in this workspace** (searched 2026-11-28 — no Bitcoin fork files on disk). It may live on his computer or GitHub. This design is the "A.I.M. style" version, built so the two can be compared once he shares his.

---

## 1. What the chain is — in DeWayn's words, translated once

| DeWayn said | What it means technically |
|---|---|
| Fork Bitcoin, make my own blockchain | A Bitcoin Core fork: same codebase, new chain parameters, new genesis block, own network identity |
| Ordinals and Runes in it, and whatever else fits | Ordinals inscriptions + Runes protocol, via a forked `ord` indexer, running against the fork's node |
| Still part of Bitcoin, like an L2 — Fractal / Stacks style | Anchored to Bitcoin: merged mining and/or hash checkpoints written into Bitcoin; no separate settlement chain, no peg that pretends to be BTC |
| No smart contracts | Inscription layer only. No Clarity, no EVM, no covenants-as-contracts. OP_CAT is out unless DeWayn later asks for it |
| Needs miners or nodes to stay alive; stopped using Amazon (they can take you off) | No cloud dependency for the anchor node. Own hardware, own network entry points |
| My node must survive power cuts without a long resync; touch it only to update | Set-and-forget ops: UPS + clean shutdown, auto-restart, notifier-only updates, fast recovery ladder |
| A wallet that's almost a node access point — open it, it gives the network power | Wallet-as-light-node: Neutrino light client that stays connected, validates headers/filters, relays, optionally serves filters |
| Reward users for that, like miners — not crazy block rewards, but something regardless | Node/wallet rewards for supporting the network / watching the chain; modest, tied to verified service, not self-reported uptime |
| Very easy for the most basic person — "a toddler can do it"; advanced stuff tucked away | Toddler-simple surface UX; advanced controls behind an "Advanced" area; confusion on first try = churn |

---

## 2. Architecture overview

```
                        BITCOIN (L1)
                     ┌──────────────────┐
                     │  hashpower / PoW  │
                     │  (merged mining,  │
                     │   Phase 2)        │
                     │  OP_RETURN        │
                     │  checkpoints      │
                     └──────┬───────────┘
                            │ anchor (one-way: Bitcoin
                            │ never validates this chain)
               ┌────────────▼────────────┐
               │   RTBNXH CHAIN (fork)   │
               │  Bitcoin Core v29.0     │
               │  SHA-256d PoW, per-block│
               │  difficulty retarget    │
               │  SegWit + Taproot from  │
               │  genesis (Ordinals need │
               │  them)                  │
               │  4M WU blocks           │
               └────┬───────────┬────────┘
                    │           │
        ┌───────────▼──┐  ┌─────▼──────────┐
        │  ord (forked)│  │  Anchor node   │
        │  indexer:    │  │  (DeWayn's,    │
        │  inscriptions│  │  archival,     │
        │  + Runes     │  │  unpruned)     │
        └──────┬───────┘  └────────────────┘
               │
     ┌─────────▼──────────┐
     │  Wallet (Neutrino) │
     │  Tier 1: light     │
     │  Tier 2: contributor│
     │  node (rewarded)   │
     └────────────────────┘
```

**Layers and what lives where:**

| Layer | Component | Consensus change? |
|---|---|---|
| Node | Bitcoin Core v29.0 fork (chainparams + difficulty rule) | Yes — the fork itself |
| Indexer | Forked `ord` (new `Chain` variant) | No — indexer-level only |
| Anchoring | Merged mining (Phase 2) + OP_RETURN checkpoints | AuxPoW is a consensus change; checkpoints are not |
| Wallet | Neutrino (BIP 157/158) light client | No — P2P/index config only |
| Rewards | Phase A: app-level epoch settlement. Phase B (only if Phase A proves demand): Dash-style subsidy carve-out | Phase A: no. Phase B: yes, hard fork |
| Ops | systemd, UPS, monitoring, backups | No |

**Sequencing principle (from the research):** launch with *zero* consensus reward changes and *zero* novel consensus rules beyond the fork parameters + one difficulty change. Test the wallet, the indexer, and the reward logic at the application level first, and only then decide — with real data — whether a Dash-style carve-out is worth a hard fork. The most irreversible decisions are the ones made last.

---

## 3. Base: the Bitcoin Core fork

**RECOMMENDATION: fork Bitcoin Core v29.0.** Last version that still contains `checkpointData` (v30 removed checkpoints entirely — re-adding them would be a new consensus change). A verified fork walkthrough exists for v29. Build unmodified v29 first, confirm it compiles and runs, then apply the fork as one clean diff: "v29.0 + parameters + one difficulty change," so anyone can audit exactly what changed. Do not add novel consensus rules in the same commit as the fork. Do not do a global search-and-replace of "bitcoin" first — it touches thousands of files and buries the real consensus diff; do branding last, in one commit.

### 3.1 Chain identity — everything that must change

All values below are Bitcoin mainnet values in v29.0 (`src/kernel/chainparams.cpp`, class `CMainParams`) and what the fork must do with each. **Actual values for the fork (magic bytes, ports, HRP) are not chosen here** — they are mechanical picks a builder can assign, but DeWayn should approve them (§13, Q13).

| Field | Bitcoin v29.0 | Fork must |
|---|---|---|
| `pchMessageStart[0..3]` (magic bytes) | `f9 be b4 d9` | 4 new, unlikely bytes — else nodes try to talk to Bitcoin peers and get banned |
| `nDefaultPort` (P2P) | `8333` | Own unused port |
| RPC port (`chainparamsbase.cpp`) | `8332` | Own port, so fork + Bitcoin node can share a host |
| `bech32_hrp` | `"bc"` | New HRP — else addresses are indistinguishable from Bitcoin's |
| `base58Prefixes` (P2PKH / P2SH / WIF / xpub / xprv) | `0` / `5` / `128` / `0x0488b21e` / `0x0488ade4` | All new — else Bitcoin WIF keys import |
| `genesis` | `(1231006505, 2083236893, 0x1d00ffff, 1, 50 * COIN)` | 3 fresh genesis blocks (main/test/regtest), new timestamp string, new discarded-key pubkey, `nBits 0x1d00ffff` (difficulty 1) |
| `consensus.hashGenesisBlock` + 2 asserts | Bitcoin's genesis hash + merkle root | Must equal the new block's hash/merkle root or the daemon aborts on start (intended fail-safe) |
| `consensus.powLimit` | `00000000ffffffff…` | Keep Bitcoin's floor |
| `consensus.nPowTargetSpacing` | `600` s | **DeWayn's call** — block time (§5) |
| `consensus.nPowTargetTimespan` | `1209600` (14 days) | Only meaningful if Bitcoin's retarget is kept — it is not (§4) |
| `consensus.nSubsidyHalvingInterval` | `210000` | Scale to block time so halvings land ~every 4 years (§6) |
| `BIP34/65/66/CSV/SegwitHeight` | `227931` / `388381` / `363725` / `419328` / `481824` | Set all to 0 or 1 — rules apply from the start. Clear `script_flag_exceptions` (Bitcoin-specific) |
| `vDeployments[DEPLOYMENT_TAPROOT]` | bit 2, min height `709632` | **Always-active from genesis** — load-bearing for Ordinals (§7) |
| `consensus.fPowAllowMinDifficultyBlocks` | `false` (mainnet) | Keep `false` — testnet-only escape hatch |
| `consensus.enforce_BIP94` | `false` (v29 mainnet) | **RECOMMENDATION: `true` from genesis** (timewarp defence, §4) — DeWayn's call |
| `consensus.fPowNoRetargeting` | `false` | Keep `false` (true is regtest-only) |
| `consensus.nMinimumChainWork` | (Bitcoin's cumulative work) | **0 at launch**; raise to a recent block's work at each release (§4.4) |
| `consensus.defaultAssumeValid` | (Bitcoin block 886157) | **Null (`uint256{}`) at launch** — else the node skips script checks up to a Bitcoin block that doesn't exist on this chain |
| `checkpointData` | 13 entries, heights 11111–295000 | **Empty map at launch**; add the fork's own blocks later (§4.4) |
| `m_assumeutxo_data` | Snapshots at 840000, 880000 | **Empty it** — Bitcoin UTXO-set hashes |
| `chainTxData` | tx count / timestamp / rate | Set to zeros |
| `vSeeds` / `vFixedSeeds` | 9 Bitcoin DNS seeds | **Clear both.** Bitcoin's seeds hand out Bitcoin peers. Ship with DeWayn's anchor IP hardcoded; add a fork DNS seed later (§10) |
| `nPruneAfterHeight` / assumed sizes | `100000` / `720` / `14` | Set sizes to 1 at launch |
| `signet_blocks` / `signet_challenge` | `false` / empty | Define the fork's own signet or disable; don't leave Bitcoin's signet params (silent identity leak) |
| `GetBlockSubsidy()` (`src/validation.cpp`) | Bitcoin's halving schedule | Only if the emission schedule differs from Bitcoin's (§6) |
| `GetNextWorkRequired()` (`src/pow.cpp`) | Bitcoin's 2016-block retarget | Replaced by the per-block algorithm (§4) |

### 3.2 Genesis block — how it is made

A genesis block is an ordinary block with no predecessor: a coinbase tx whose input script carries a text string, one output paying a public key, and a header satisfying the difficulty floor. Nothing in Core mines it for you — compute the merkle root from the coinbase, then loop `nNonce` (and `nTime` if the nonce wraps) until the double-SHA-256 of the 80-byte header is below the target. At difficulty 1 (`0x1d00ffff`) that's ~2³² hashes on average — a C miner does it in seconds, a Python script in minutes to hours. Done with a small standalone miner (`genesisgen`-style tooling), not by running the node.

- **Timestamp string (`pszTimestamp`):** Bitcoin's is *"The Times 03/Jan/2009 Chancellor on brink of second bailout for banks."* Pick a new, dated, attributable string — the fork's birth certificate. **DeWayn's call.**
- **Genesis output public key:** conventionally an uncompressed 65-byte key (130 hex chars) whose private key is **discarded** — the genesis coinbase is unspendable in Core regardless (never added to the UTXO set).
- **Write the values in three places** in `chainparams.cpp` (main, test, regtest each have their own genesis): the `CreateGenesisBlock(...)` call, `consensus.hashGenesisBlock`, and the two `assert` lines (block hash + merkle root). If any is wrong, the daemon aborts before opening a socket — intended behavior.
- **Known failure mode:** a truncated 130-hex-char pubkey produces an odd-length hex string and the miner aborts. Write the miner as a clean file with the full key; never assemble it from a heredoc.
- **Boot regtest first, then a private mainnet.**

---

## 4. Consensus — the security design

### 4.1 Difficulty adjustment: do NOT keep Bitcoin's rule

Bitcoin's rule retargets once per 2,016 blocks (14 days), clamped to at most 4× per step. On Bitcoin that's safe. On a small SHA-256 chain it's the main vulnerability, because every ASIC that mines Bitcoin can mine this chain, and hashrate can be rented by the hour.

Worked failure (from the research): chain running at 1 PH/s; a miner points 1 EH/s at it (a rounding error against Bitcoin's ~950–990 EH/s). With Bitcoin's rule, nothing happens to difficulty until 2,016 blocks are found — at 1,000× speed that takes ~20 minutes instead of two weeks. The miner collects two weeks' worth of subsidy in 20 minutes; difficulty then rises by the 4× clamp maximum, not 1,000×; the miner leaves; the honest chain is now at 4× its previous difficulty with its original 1 PH/s, and the next retarget is 2,016 blocks away. **Stall.** The mirror image is the reorg failure: while difficulty is far below the hashrate present, an attacker mines a private chain faster than the public one at almost no cost and publishes it deep enough to reverse settled transactions.

**RECOMMENDATION: per-block retarget — LWMA or DigiShield.** Both adjust every block from a short window. DigiShield (DigiByte 2014, adopted by Dogecoin) damps each change (−25%/+50% per block) and is the most battle-tested on a merge-mined SHA-256-adjacent chain. LWMA (Zawy, 2017–18) weights recent solve times linearly higher; it's the usual choice for very small chains. ASERT (Bitcoin Cash, Nov 2020) is the cleanest mathematically but least tested outside BCH. Exact parameters (LWMA window N, DigiShield damping, future-time limit) **cannot be picked from a table** — they depend on the block time DeWayn chooses and need adversarial simulation against planned rental schedules, not just random volatility. That simulation is a Phase 2 task.

All timestamp-based algorithms share one weakness — **timewarp**: miners set block timestamps, so a majority miner can claim blocks took longer than they did and drive difficulty down. Defences: a tight future-time limit, median-time-past ordering, solve-time caps, and `enforce_BIP94 = true` from genesis.

### 4.2 Consensus options for a small network

**Option A — Pure SHA-256d PoW (RECOMMENDED for launch).** Simplest; no pool cooperation needed; keeps the fork a clean Core fork. Buys *no* security beyond the honest hashrate actually present. The rental market is the number that matters: the three NiceHash SHA-256 markets together list ~19.2 EH/s of rentable hashrate, at a cited snapshot rate of ~$1,770.67 per EH/s per hour (snapshot, not a live quote — re-check at decision time). Arithmetically at that rate: matching a 1 PH/s chain costs ~$1.77/hour; 100 PH/s costs ~$177/hour; 1 EH/s costs ~$1,771/hour. Until honest hashrate is a meaningful fraction of an EH/s, renting a majority costs dollars-to-hundreds per hour. The cited source states it plainly: **"Attack cost is therefore not a defence."** Small chains do get hit — Ethereum Classic (Jan 2019: 15 deep reorgs, 219,500 ETC double-spent; Aug 2020: ~807,000 ETC and ~238,000 ETC), Bitcoin Gold (May 2018: ~$18M), Monero (Aug–Sep 2025: a pool seized >50% and reorged ~18 blocks). A per-block difficulty algorithm raises the cost of a *short rented burst*; it does **not** prevent an attacker who sustains hashrate.

**Option B — Merged mining with Bitcoin (AuxPoW) (RECOMMENDED as the Phase 2 security upgrade, not a launch requirement).** Miners secure two chains with the same work: the aux block hash goes into the Bitcoin coinbase (marker `0xfa 0xbe 0x6d 0x6d`, "mm"; multiple aux chains share a Merkle tree root). ASICs hash the Bitcoin header exactly as normal — no extra energy. The fork must implement: a new block format (AuxPoW data between nonce and tx count — parent coinbase tx, parent block hash, Merkle branches), validation logic ported from Namecoin Core, a chain ID, `getauxblock`-style RPC for pools, and an AuxPoW activation height. **Known sharp edge: BIP 9 (VersionBits) conflicts with classic AuxPoW** — BIP 9 permits `nVersion` values AuxPoW rejects; Namecoin plans a hard fork to move chain ID from the version field to the nonce field or require AuxPoW on every block. Must be resolved before any AuxPoW code is written. Pools must opt in — solo miners can't merged-mine without pool support — so fork security depends on persuading Bitcoin pools, a business task, not a code task. Limits: merged mining borrows Bitcoin's *hashrate*, not its honest majority — a >50% Bitcoin-hashpower coalition could attack the fork for free; and if only one or two pools merge-mine, those pools *are* the fork's security. Precedents: Namecoin (first, activated 11 Oct 2011 at block 19,200), Dogecoin/Litecoin, RSK.

**Option C — Fractal-style cadence mining (the target model once merged mining exists).** Repeat 3-block cycles mixing merged-mined, permissionless, and (Fractal's FIP-101 addition) index-mined blocks, 1:1:1 since FIP-101 (activated block 1,500,000, Feb 2026; index-mining rewards live block 1,764,000, 14 May 2026). The permissionless share is the hedge: if pools drop support, the chain keeps producing blocks on its own hashpower, weaker but alive. Fractal's own figures put permissionless hashpower at ~0.7–1 EH/s vs ~500–600 EH/s merged-mined (April 2025, self-reported — not independently verified). Fractal also re-enabled OP_CAT at launch; OP_CAT is BIP 347 on Bitcoin (spec complete 1 Mar 2026, **not activated on mainnet** — would need a soft fork). **Not recommended for this chain:** DeWayn specified no smart contracts, and covenants are out of scope.

### 4.3 Block time

**RECOMMENDATION: 2.5 minutes** (Litecoin-proven for 15 years; 4× faster first confirmation than Bitcoin; orphan-rate increase modest and understood). Range under consideration: 1–2.5 min. 30 seconds (Fractal's choice) is defensible only if fast inscription confirmation is the priority, and only with a per-block difficulty algorithm and the resync/indexer costs accepted explicitly. 10 minutes is the most conservative and most Bitcoin-faithful, at the cost of slow confirmations on a chain where users expect fast feedback.

Trade-off in one line: shorter blocks = faster first confirmation + more throughput, but less work per block, more orphans, faster chainstate growth (longer resync after a power cut — directly against DeWayn's set-and-forget constraint), and 20× the indexer polling at 30 seconds. Confirmations are not comparable across chains — compare total work behind a transaction, not block count. Halving is counted in *blocks*, not dates: a faster chain halves sooner unless `nSubsidyHalvingInterval` is scaled proportionally (Litecoin: 210,000 → 840,000 to keep the ~4-year cadence).

| Target | Blocks/day | Precedent |
|---|---|---|
| 10 min | 144 | Bitcoin |
| 2.5 min | 576 | Litecoin (2011) |
| 1 min | 1,440 | Dogecoin |
| 30 sec | 2,880 | Fractal Bitcoin |

### 4.4 Subsidy / supply — the shape, not the numbers

`GetBlockSubsidy()` in `src/validation.cpp` computes subsidy from height: halvings = height / `nSubsidyHalvingInterval` (210,000 on Bitcoin), starting at 50 COIN, shifting right one bit per halving. A validating node rejects a block as `bad-cb-amount` if the coinbase pays more. The 21M cap is emergent arithmetic (actual sum: 20,999,999.9769 BTC — satoshi rounding), not a separately enforced counter. Changing initial subsidy, halving interval, or the shift logic changes the total — any non-Bitcoin schedule needs a unit test that sums the total supply.

**RECOMMENDATION: keep Bitcoin's shape** — halvings from an initial subsidy, interval scaled to the chosen block time so halvings land roughly every 4 years. Decide separately: (a) initial subsidy — a round number that, with the chosen interval, produces a legible total (total ≈ initial × interval × 2, minus satoshi rounding); (b) **tail emission yes/no — DeWayn's call**. Bitcoin's schedule ends (~2140, fees only). Monero's template: halvings, then a permanent 0.6 XMR/block floor (~2-min blocks, ~0.85% annual inflation and falling), explicitly so the security budget "cannot dry up on a schedule." Dogecoin's: flat 10,000 DOGE/block forever (~5.26B/year). A tail abandons a hard cap — a narrative consequence for a chain whose pitch is "part of Bitcoin" — but it's the most honest answer to "what pays miners in 20 years when the subsidy is small and fees are thin on a small chain." **No total supply is invented here** — it falls out of the initial subsidy + interval + tail decisions.

### 4.5 History pinning — checkpoints / assumevalid / minimum chain work

Three different tools, often confused. v30 removed checkpoints; v29 still has them — one concrete reason to prefer v29 as the base.

| Tool | What it does | Launch setting |
|---|---|---|
| **Checkpoints** (`checkpointData`, v29 only) | Hardcoded height+hash a node **refuses to reorg past** — forces chain selection. Developer trust baked into consensus. | Empty map. Add the fork's own blocks later, each one public, hash published, height well behind the tip. Never casually. |
| **AssumeValid** (`defaultAssumeValid`) | Skips script/signature checks for blocks that are ancestors of a hardcoded known-good hash (still verifies PoW, headers, structure, Merkle roots, amounts, UTXO existence, double-spends). Performance only — **does not force chain selection**. Introduced Core 0.14.0; cut IBD from ~1.5 days to ~6.5 hours in Core's test. | Null (`uint256{}`) — full validation of everything; the chain is tiny so the cost is negligible. Set to a recent deeply-buried block at each release. |
| **`nMinimumChainWork`** | Minimum cumulative PoW a chain must show to be considered at all; anti-DoS threshold and the burial-depth gate that makes AssumeValid safe. | 0 at launch. Raise in step with AssumeValid at each release. |

None of these prevents a 51% attack by sustained majority hashrate. They raise the cost of rewriting deep history from genesis and of feeding a new node a bogus low-work chain. The live defence is honest hashrate + fast difficulty response + confirmation depth scaled to value.

---

## 5. Ordinals + Runes integration

**Headline finding: no consensus change is needed for Ordinals/Runes — and that is the point.** They are indexer-level conventions on top of ordinary Bitcoin transactions. But `ord` does **not** support a custom chain out of the box, and it actively refuses a mismatch. The fork must fork `ord` too.

### 5.1 How `ord` works

`ord` is a Rust index, block explorer, and CLI wallet for Ordinals (experimental software, no warranty). It does **not** do its own key management — `ord wallet` wraps Bitcoin Core's RPC/wallet; Core itself is not ordinal-aware and does not do sat control (using `bitcoin-cli` directly on an `ord` wallet can lose inscriptions). It pulls blocks from `bitcoind` over RPC, numbers satoshis in mining order, and records inscriptions and Runes in one redb embedded KV database (`index.redb`). Indexing is modular: defaults are `index_sats: false`, `index_runes: false`, `index_addresses: false`, `index_transactions: false`; inscriptions are indexed unless `--no-index-inscriptions` is set.

**What `ord` needs from the node:** a synced `bitcoind` with `-txindex` (`txindex=1` — and Core will not combine a tx index with pruning, so full block history stays on disk); cookie auth (do **not** set `rpcuser`/`rpcpassword` in `bitcoin.conf` — `ord` reads the `.cookie` file); wallet enabled (do **not** set `disablewallet=1`); Bitcoin Core 28+ for making inscriptions; and the REST interface. **Critical:** `ord` calls `getblockchaininfo`, maps the returned `chain` string (`"main"` → Mainnet, `"test"`, `"regtest"`, `"signet"`) to its own `Chain`, and **bails if the RPC chain doesn't match** ("Bitcoin RPC server is on {rpc_chain} but ord is on {ord_chain}"). A forked node that still reports `"main"` would be *accepted as Bitcoin mainnet* by `ord` — and then `ord` would apply Bitcoin's hardcoded heights, genesis, and sat supply. That is the dangerous silent-misconfiguration case. A forked node reporting any other chain string would be *rejected*.

### 5.2 What the chain MUST have for Ordinals

Ordinal numbering is purely interpretive — the handbook's position is that ordinal theory "does not require a separate token, another blockchain, or any changes to Bitcoin." Sats are numbered 0…2,099,999,997,689,999 in mining order, tracked FIFO through inputs→outputs. But inscriptions *as built* require Taproot:

- **SegWit (BIP 141, active block 481,824, Aug 2017):** witness bytes cost 1 WU vs 4 WU otherwise — makes witness data storage economical.
- **Taproot (BIP 341 + BIP 342, active block 709,632, Nov 2021):** BIP 342 removes the 10,000-byte script-size limit for Taproot scripts; size is then bounded only by the 4,000,000 WU block limit. Inscriptions use a Taproot script-path spend (witness carries signature + inscription script + control block). The 520-byte **per-push** limit still applies.

**Therefore the fork must have SegWit and Taproot active — from genesis is simplest (RECOMMENDATION, DeWayn's call).** If Taproot isn't active, `ord`'s P2TR commit/reveal inscription creation can't work as designed, and large inscriptions hit the pre-Taproot 10,000-byte cap. `ord`'s `first_inscription_height` must be set at/after the height Taproot is actually active.

Inscription mechanics (for the record): content lives on-chain in Taproot script-path spend scripts, at the witness discount. Two-phase commit/reveal: (1) commit tx creates a Taproot output committing to a script with the inscription content; (2) reveal tx spends it, publishing content in its witness. Content is serialised in envelopes (`OP_FALSE OP_IF … OP_ENDIF`, effectively no-ops). First push `"ord"`, then tag/value pushes — tag 1 = content type (MIME), tag 0 = body start; other tags: pointer (2), parent (3), metadata (5), metaprotocol (7), content encoding (9), delegate (11), rune (13), properties (17). An inscription is assigned to the first sat of its input unless a pointer field says otherwise; identified as `<reveal-txid>i<index>`. Inscription numbers start at 0 in block/tx/envelope order; cursed inscriptions number from −1 down (those on/after the "jubilee" at block 824,544 are vindicated with positive numbers).

### 5.3 Runes protocol rules

The handbook states: **"`ord` is the normative specification of the Runes protocol. Nothing you read here or elsewhere, aside from the code of `ord`, is a specification."** Summary only — the code governs:

- **Runestones:** stored in a tx output whose scriptPubKey begins with `OP_RETURN` followed by `OP_13`, then data pushes concatenated and decoded into 128-bit LEB128 varints, parsed as tag/value pairs, then edicts. **At most one runestone per tx.** A runestone may etch, mint, and transfer in one tx. A tx output may hold balances of any number of runes. Rune balances ride on UTXOs exactly like BTC balances.
- **Rune ID = `BLOCK:TX`** — block etched in + etching tx's index within that block.
- **Etching:** creates a rune, sets immutable properties. Name: A–Z only, 1–26 letters; spacers (e.g. `UNCOMMON•GOODS`) sit only between two letters, don't count toward length, don't affect uniqueness. Divisibility 0–38. Symbol: one Unicode code point (default `¤`). Optional premine. **Name-length unlock:** at launch (block 840,000) only 13+ letter names were valid; every 17,500 blocks (= 210,000 halving interval ÷ 12) the minimum drops one letter, unlocking from the end of the alphabet; single letters open at the next halving. (One-block discrepancy in sources — 1,049,999 vs 1,050,000 — resolve against `Rune::minimum_at_height` in `ord`.) **Etching commitment (anti-front-running):** the rune name must be committed in a separate Taproot output first, and `ord` only accepts the etching if that commitment has ≥6 confirmations. **Genesis rune (mainnet only):** `ord` seeds its index with `UNCOMMON•GOODS`, Rune ID `1:0`, divisibility 0, premine 0, mint terms amount 1, cap `u128::MAX`, height window [840,000, 1,050,000). Mainnet-specific — the fork must decide: keep, drop, or replace (**DeWayn's call**).
- **Minting:** open mint terms — cap (max mints), amount (fixed units per mint), window as absolute height [start, end) or offset relative to etching block. A mint after the end height produces nothing (fee still paid — not a tx error). Supply identity: `supply == premine + cap × amount`.
- **Transfers:** edicts (rune ID, amount, output number) processed in order; remaining unallocated runes go to the tx's first non-`OP_RETURN` output (or a pointer-specified output). Amount 0 = entire remaining balance. Burn by transferring to an `OP_RETURN` output.
- **Cenotaphs:** malformed runestones (bad opcodes, invalid varints, unrecognised fields, bad edict output, truncated field, etc.). Consequences: input runes **burned**; etched runes **unmintable**; mints count toward cap but are **burned**. Cenotaphs are the upgrade mechanism — unknown **even** tags invalidate a runestone; unknown **odd** tags are ignored ("it's okay to be odd").
- **Activation on Bitcoin:** Runes activated at block 840,000 (20 Apr 2024, 4th halving). In `ord` this is an **indexer-side gate**, not a Core consensus activation: `Chain::Mainnet.first_rune_height() == 210,000 × 4`. `ord` ignores runestones before that height and its wallet refuses etchings below it. **On a new chain, activation is a chosen parameter in the `ord` fork.** The unlock interval derives from the halving interval (210,000 ÷ 12 = 17,500) — if the fork changes the halving interval, the unlock interval and genesis-rune window move with it unless the code is changed.

### 5.4 The `ord` fork — minimum diff

`ord`'s `Chain` is an enum over Bitcoin networks only (mainnet, testnet, testnet4, signet, regtest). A custom chain needs, at minimum:

1. A new `Chain` variant (+ `Network` mapping, bech32 HRP, address prefixes).
2. `first_inscription_height` and `first_rune_height` for the new chain (**DeWayn's call** — see §5.5).
3. Genesis-rune decision (keep `UNCOMMON•GOODS` at `1:0`, drop it, or seed a different rune; adjust its terms window).
4. Sat-index adjustment if the fork changes total supply / subsidy / halving interval (sat-numbering math assumes Bitcoin's 50 BTC → halving every 210,000 blocks; total 2,099,999,997,690,000 sats).
5. `Rune::minimum_at_height` adjustment if the name-unlock cadence should differ from halving-interval/12.
6. RPC chain-string mapping so `getblockchaininfo` from the forked node maps to the new variant instead of bailing.
7. Deploy/config defaults (datadir subfolders, ports: mainnet P2P 8333/RPC 8332, testnet 18333/18332, signet 38333/38332, regtest 18444/18443, testnet4 48333 — the fork needs its own ports).

**Precedent: Fractal Bitcoin did exactly this** — a published variant of `ord` with ordinal activation at block 21,000, rune activation at 84,000, rune-name ticket range adjusted from Bitcoin's `AZ` to Fractal's `az`, and the sats index adjusted for Fractal's different total supply (verified only from Sept 2024 news reports, not from inspection of Fractal's `ord` source — the approach is proven, the exact diff was not verified here).

**Alternatives considered and rejected:** writing a new indexer from scratch (weeks–months; must match `ord` exactly on every edge case — a single divergence = a chain split in what indexers report); reusing Hiro's Ordhook/Runehook (also Bitcoin-network-assuming, same surgery needed; hosted APIs deprecated; related repo archived/read-only 25 Feb 2026 — verify before depending on it); hosted APIs (UniSat/Xverse/Maestro/QuickNode index Bitcoin/Fractal by default, not an arbitrary fork — do not plan around this).

### 5.5 Recommended integration path (RECOMMENDATION — DeWayn's call)

1. **Pin versions first:** one Bitcoin Core base (v29.0 — §3) and one `ord` release, recorded. All constants below must be read from *that* `ord` source (`src/chain.rs`, `crates/ordinals/src/rune.rs`, `src/settings.rs`), not from this document.
2. **Keep Core consensus boring:** preserve tx/block/witness formats, SegWit + Taproot active from genesis, 4M WU block weight, Bitcoin's subsidy/halving schedule initially. Every deviation multiplies the `ord` diff.
3. **Fork `ord`, don't rewrite it:** new `Chain` variant; wire RPC chain-string mapping, bech32 HRP, ports, datadir; set `first_inscription_height` and `first_rune_height` explicitly. **Suggested defaults (RECOMMENDATION ONLY):** inscriptions active from the start of the chain (height 0/1, mirroring regtest), Runes at a later height after the chain is stable — the Fractal pattern (inscriptions 21,000 / runes 84,000) is a usable template for the *shape* of the choice, not a prescription. The rune name clock then runs from the chosen rune height in 17,500-block steps if the halving interval stays 210,000. Decide the genesis rune explicitly.
4. **Indexing policy (RECOMMENDATION):** run `ord` with `--index-runes` on; `--index-sats` **off** initially (by far the most expensive option — only needed for rare-sat hunting / sat-specific inscribing); `--index-addresses` on if the apps need address lookups. Revisit once real usage exists. Index size: no official published size; community snapshots ~68 GB (ord 0.18 index with runes at block 840,000, Apr 2024); ~20 GB without sat index, ~72 GB with it (2023). A fresh chain starts near-zero; a schema-version bump forces a full rebuild, so operators keep two index files during upgrades.
5. **Develop on regtest:** forked Core in regtest + forked `ord` with the new chain mapped to regtest-like activation (0/2), using `ord env`-style local setup; etch/mint/transfer a test rune and inscribe a test file end-to-end before any main-chain height is chosen.
6. **Preserve (do not break):** tx/block formats incl. witness; Taproot script-path spends; `OP_RETURN` outputs + relay standardness (runestones live in `OP_RETURN OP_13 …`; Runes payloads are compact, ~80 bytes, well within Bitcoin's standard limits — but confirm against the fork's own policy; **not verified** what the fork's intended `OP_RETURN` size/policy settings are — needs a decision); the JSON-RPC surface `ord` uses (exact method list must be extracted from the pinned `ord` source before freezing the Core RPC surface — do not remove/rename RPC methods); cookie auth + `txindex=1` + wallet enabled; 4M WU block weight (changing it changes the max inscription size). **Changing the bech32 HRP without updating `ord`'s network mapping breaks address parsing in `ord` — the two changes must land together.** Changing block time doesn't change any `ord` block-height constant, but it changes the *calendar* time of rune name unlocks and mint windows.

---

## 6. Anchoring — how the chain stays "part of Bitcoin"

"Still part of Bitcoin, like an L2" covers at least four different technical claims, in increasing strength: (1) **codebase kinship** — a Core fork, same address format, same tooling (weakest claim, but what makes Ordinals/Runes port over with no rework); (2) **timestamp anchoring** — checkpoints hashed into Bitcoin (proves existence/order; prevents *silent* rewrites only); (3) **security inheritance via merged mining / PoX** — Bitcoin hashpower or BTC spend actually produces the chain's blocks or elects its miners; (4) **settlement/finality on Bitcoin** — reversing a confirmed transaction requires reversing Bitcoin itself. **No deployed model achieves (4) without either a signer set or a Bitcoin consensus change.** Every honest "L2" claim today is really (1) + (2) and/or (3), plus a trust assumption stated plainly.

### 6.1 Models compared

| Model | Strength of Bitcoin tie | Cost | What breaks if Bitcoin miners don't participate |
|---|---|---|---|
| **Merged mining (AuxPoW, Fractal-style cadence)** | Strong for block production: merged blocks carry Bitcoin PoW. Bitcoin never validates the sidechain; tie is one-way. | ~Zero marginal cost to miners (same work, extra reward). Chain pays block rewards/fees in its own coin. | Merged-mined blocks stop; chain falls back to its own permissionless hashpower — much weaker, cheap to attack. Fractal's 2/3 permissionless share is the hedge. |
| **PoX-style anchoring (Stacks)** | Strong for history: every block hash committed in a BTC tx; post-Nakamoto, reorg = Bitcoin reorg (per Stacks' docs). Still not Bitcoin-validated. | One BTC tx + fee per block election; miners must spend real BTC continuously. | No miner BTC commits → no new blocks elected; chain stalls. Also needs the token to hold value. |
| **Periodic OP_RETURN checkpointing** | Weak but real: proves history existed at a Bitcoin height; makes rewrites detectable, cannot prevent them. | One BTC fee per checkpoint; frequency = budget. Cheapest option. | Nothing breaks — the chain keeps running on its own consensus; it just loses the timestamp proof going forward. |
| **Drivechains (BIP 300/301)** | Strongest in theory: miner-enforced two-way peg + blind merged mining. | Miner voting over months for withdrawals; BMM fees to miners. | N/A — cannot be used on Bitcoin today at all. Draft BIPs, no activation path (Bitcoin Core PR 28311 opened as WIP and closed unmerged; mid-2026 BIP-110 signaling well below the 55% threshold). |
| **Federated peg (Liquid)** | Weak: tie is only multisig custody of pegged BTC; federation *is* the security. | Federation operating costs; no miner cost. | Nothing — miners are irrelevant. But 11-of-15 collusion/compromise = loss of pegged BTC. |

**Stacks detail (take the anchoring, leave the smart contracts):** PoX miners submit BTC transactions committing BTC; a sortition function seeded by Bitcoin tx data picks a winner in proportion to BTC committed; the winner produces a Stacks block and earns STX + fees; the spent BTC goes to "stackers" (STX holders locking STX for ~2-week cycles). A hash of each Stacks block is written into the corresponding Bitcoin tx — "the complete history of Stacks block production is embedded in Bitcoin's blockchain." The Nakamoto upgrade (activated late Oct 2024, at Bitcoin block 867,867) decoupled Stacks blocks from Bitcoin's ~10-min interval (~5-second blocks) and claims "100% Bitcoin finality": miners must build on the last confirmed Stacks block, signers must threshold-sign each block at ≥70% quorum. Caveat: this finality rests on the signer set's rules, not on Bitcoin nodes validating Stacks. sBTC (launched 16 Dec 2024) is a 1:1 BTC-backed asset operated by an open-membership signer set (70% approval, 11-of-15 at launch, FROST threshold signatures, 6-Bitcoin-block wait on withdrawals) — a threshold-signer peg, not a Bitcoin-enforced one. **Clarity smart contracts are out** — DeWayn specified no smart contracts. The transferable pieces are (a) per-block hash commitments written into Bitcoin transactions, and (b) the Nakamoto idea of binding fork choice to Bitcoin-anchored history plus a signer quorum.

**Checkpointing detail:** write a hash (chain tip or state root) into a Bitcoin tx, usually an OP_RETURN output (provably unspendable, excluded from the UTXO set, 0 satoshis). A 32-byte SHA-256 hash gives the same integrity guarantee as storing the full data; many hashes Merkle-aggregate into one root per checkpoint. OpenTimestamps (2016) is the canonical example. The oft-cited 80-byte OP_RETURN limit was never a consensus rule — it was mempool relay policy; Core v30 (Oct 2025) raised the default relay limit to 100,000 bytes aggregate across multiple OP_RETURN outputs per tx. Cost is one Bitcoin fee per checkpoint, so frequency is a direct budget choice (every Bitcoin block ≈ every 10 min, hourly, or daily). Relay policy can change again and miners may apply their own policies — re-check at build time.

**Federated peg caution:** Liquid (live since Oct 2018, Elements-based) uses 15 functionaries in HSMs, 11-of-15 signatures per block, same 11-of-15 multisig holding pegged BTC. On 6 Sept 2026 an attacker exploited a range-proof caching bug in Elements to mint ~4,000 unbacked L-BTC; as of 10 Oct 2026 peg-outs were still paused and the peg wallet held ~600 BTC less than L-BTC in circulation (secondary source — not verified against Blockstream's official incident update). A federated model also means named, permissioned operators — the opposite of DeWayn's "wallet as light node / anyone can run a node" direction.

### 6.2 RECOMMENDED anchoring model

**Fractal-style cadence merged mining + periodic OP_RETURN checkpointing, with no peg and no smart contracts.**

- **Base layer:** Bitcoin Core fork, SHA-256d, same address format (so Ordinals/Runes/inscription tooling ports directly).
- **Block production:** cadence-style mix of merged mining (Bitcoin pools secure a share of blocks at ~zero marginal cost — the cheapest strong tie that exists today, needs no Bitcoin consensus change) and permissionless mining (so the chain survives and keeps producing blocks if pools drop support — Fractal's explicit hedge and the single most important lesson from its design). Merged mining is the Phase 2 upgrade (§4.2); launch on pure PoW.
- **Anchoring on top:** periodic OP_RETURN checkpoints of the chain tip/state root into Bitcoin (Stacks-style hash commitment, checkpointing-style cost). Public, Bitcoin-anchored timestamp on the chain's history for one Bitcoin fee per checkpoint, with no token economy and no signer set.
- **Explicitly not recommended:** PoX (second token economy + continuous BTC spend by miners — heavy machinery for a chain whose point is inscriptions, not DeFi yield); drivechains (unavailable — Draft BIPs, no activation path); federated peg (named trusted operators + the Liquid Sept 2026 exploit shows the failure mode, and it contradicts "anyone can run a node/wallet"); OP_CAT-enabled covenants (optional later — OP_CAT is not active on Bitcoin mainnet, and DeWayn specified no smart contracts).

**Open items (DeWayn's call):** block time, merged/permissionless ratio, checkpoint frequency, and whether the chain has its own coin or uses BTC-denominated fees. Pool adoption is the gating unknown: merged mining only works if pools opt in, so the design assumes **zero merged-mining support at launch** and treats any pool participation as added security, not a dependency.

---

## 7. Wallet as a light node

### 7.1 Light-client models — what each actually contributes

|  | SPV (BIP 37 era) | Neutrino (BIP 157/158) | Electrum (public server) | Full node (reference) |
|---|---|---|---|---|
| Validates | Headers + PoW only | Headers + PoW + filter-header chain; still no full script/UTXO validation | Trusts server (+ miners); Merkle proof if requested | Everything |
| Storage | ~70 MB headers | ~60–70 MB headers+filter headers; filters discardable | ~0 | ~783 GB raw blocks Nov 2026, ~897 GiB Core data-dir guideline, growing ~83 GB/yr |
| Ongoing bandwidth | Matched txs only | ~20 KB/block filter + matched blocks (~3–5 MB/day on Bitcoin) | KB per query | ~20 GB down/mo, often 200 GB+ up/mo after sync |
| Privacy | Poor (bloom leak, DoS on server) | Good (client-side matching) | Poor on public server | Best |
| Serves others? | No | No (as client) | No | Yes — blocks, filters, tx relay |
| Contributes to health | ~None | Low — cheap to serve, but still a consumer | None (loads a server) | High |

**SPV:** downloads 80-byte block headers (~4.2 MB/year), verifies PoW/longest chain, requests Merkle proofs for its txs. It does **not** verify the tx itself — it trusts miners validated it; it never checks signatures, script execution, or that inputs are unspent; a full node can lie by omission. **BIP 37 is superseded** — Core disabled serving it by default in 0.19 for DoS reasons. Do not build on it.

**Neutrino (BIP 157/158) — the current best practice and the RECOMMENDED base.** BIP 158 defines compact Golomb-Rice-coded filters on block data; BIP 157 defines the P2P protocol: full nodes generate deterministic filters, light clients download them and fetch full blocks only on match. Filter headers form a chain like block headers, so a client with at least one honest peer can identify the correct filters. Filters are ~15–20 KB each; total ongoing bandwidth ~70 MB/month on Bitcoin; storage tens of MB. Privacy is good (client-side matching — "the server learns nothing about client interests"), and filters are computed once per block for all users (vs. per-client bloom-filter work in BIP 37). Serving side: Core added BIP 158 filter index construction in 0.19.0 (`-blockfilterindex`) and full BIP 157 peer serving in 0.21.0 (`-peerblockfilters`, `NODE_COMPACT_FILTERS` service bit). **No source found quantifying Neutrino battery drain on a phone — do not assume it is negligible.** Intermittent connectivity is a design goal of Neutrino.

**Electrum:** wallet connects to ElectrumX/Fulcrum/electrs servers that maintain an address-indexed DB built from a full node (standard ports 50001 TCP / 50002 SSL). Lowest cost to the user (sync in seconds), worst privacy on public servers ("the server sees all client addresses and queries"), and all work is done by the server operator (ElectrumX index ~75+ GB, initial sync several days) — which is why Electrum servers are scarce and centralising.

### 7.2 What a wallet can realistically do as a "light node"

**Can do:** validate headers and PoW, follow the most-work chain; verify inclusion of its own txs via Merkle proof, and filter-header consistency if at least one honest peer exists; scan privately (Neutrino) for its own inscriptions/Rune balances *if* the filter type covers them (see caveat below); relay its own transactions and gossip new headers/blocks it has seen (light relay, not full validation); act as a reachable peer when online — holding open P2P connections, forwarding `inv`/`headers` announcements, helping new peers find the tip (real uptime value, but *connectivity*, not *validation*); serve compact filters for recent blocks it has cached; run Ordinals/Runes indexer logic locally for its own wallet (track which sats/Rune UTXOs it owns) if it downloads the relevant full blocks on filter match.

**Cannot do (and must not be marketed as doing):** validate full blocks, scripts, signatures, or the UTXO set; enforce the fork's monetary policy/inflation schedule; serve historical blocks; mine, produce blocks, or secure the chain ("Running one is not mining. Nodes verify and relay; miners … are paid"); detect invalid blocks on its own (trusts miners/honest peers — a 51% attacker can feed it a false header chain); count as a full node for decentralisation metrics — counting light wallets as "nodes" inflates the number and misleads users.

**Honest framing:** "wallet-as-light-node" = *a wallet that stays connected, validates headers/filters, relays its own traffic, and optionally serves filters/headers to other light clients while open*. It is a **light peer**, not a full node. The valuable, rewardable tier is one step up: a **pruned full node + filter/Electrum server** running on a desktop / always-on box. Conflating the two tiers is the single biggest design risk.

**Ordinals/Runes filter caveat — OPEN, needs a Phase 2 decision:** the BIP 158 `basic` filter contains scriptPubKeys and spent outpoints, **excluding OP_RETURN**. Whether a given inscription (Taproot witness data) or Rune (OP_RETURN runestone) is discoverable from the basic filter alone is **not settled** — either (a) define a new filter type for this fork that includes inscription/Rune markers, (b) have the wallet fetch full blocks on any filter match and run the indexer locally, or (c) rely on an indexer server. Do not assume basic BIP 158 filters find Runes efficiently. Do not ship a wallet that claims to find Runes from basic filters until that is tested.

### 7.3 RECOMMENDED wallet design

1. **Base wallet: Neutrino (BIP 157/158), not Electrum, not BIP 37.** Best privacy, lowest server trust, cheapest to serve at scale, already in Core. Electrum-compatible server as an *optional* second backend for desktop/power users who run their own server — not the default for phones.
2. **Two tiers, honestly labelled in the UI:**
   - **Tier 1 — Light Wallet (everyone):** header + filter validation, own-tx relay, stays connected while open. **No monetary reward.** Earns non-transferable reputation / perks only (e.g. early access, fee discounts — DeWayn's call). This avoids the farm.
   - **Tier 2 — Contributor Node (opt-in, desktop / always-on):** pruned or full node + `-blockfilterindex=1 -peerblockfilters=1` + optional Electrum server, reachable on the P2P port, serving filters/blocks to light wallets. **This tier is reward-eligible.** It is a real node, not a wallet.
3. **"Contributor mode" in the wallet is a *separate* toggle, off by default, with a plain-language cost notice:** it uses bandwidth/battery while open, and it does not make the phone a full node or a miner. Only enable serving on unmetered / plugged-in connections.
4. **Resolve the Runes-filter question in Phase 2** before promising Rune discovery via Neutrino alone.

---

## 8. Node rewards

### 8.1 The starting fact: Bitcoin full nodes are unpaid

"A node verifies and relays, and it earns nothing at all for doing so, costing you electricity and disk space in exchange for no direct reward whatsoever." "Bitcoin miners earn block rewards and transaction fees. Bitcoin full nodes earn nothing. This asymmetry is one of the most debated design tradeoffs." **No Bitcoin, Litecoin, Fractal, or Dogecoin precedent for paying full nodes or light wallets from the block subsidy was verified.** Adding a node reward is a *departure* from Bitcoin — doable in a fork (Dash did it), but it changes the security model and must be designed as a consensus change, not bolted on silently. Ordinals/Runes themselves are indexer-level, not consensus — "Ordinals changed nothing in the Bitcoin protocol" — so a Rune-denominated reward is an indexer convention, not protocol enforcement.

### 8.2 Precedents

**Dash masternodes — the closest Bitcoin-fork precedent.** Two-tier network: PoW miners (tier 1) + collateralised full nodes (tier 2) providing InstantSend, CoinJoin, governance, ChainLocks. Collateral: 1,000 DASH, transparently held; spend it and the masternode stops working and payment ceases. Payment: originally 45% miner / 45% masternode / 10% budget, one masternode paid per block (~2.6 min) via deterministic queue; since the Dec 2023 v20 hard fork: 20% miners / 20% budget / 60% masternodes. Evolution masternodes (Dash Platform): 4,000 DASH, 4× voting weight. **Proof of Service (PoSe):** score increases by 66% of max per failed DKG session, decreases by 1 per block; reaching max = ban until re-registered; a masternode that stops providing services for more than an hour is removed from the list; quorum members vote a peer bad if it does not relay txs or serve compact block filters — **Dash already ties PoSe to serving BIP 157 filters.** What went right: longest-running paid-node system on a Bitcoin fork; durable always-on second tier; funded governance from the same carve-out. What went wrong: high collateral excludes small holders (pooling services emerged, re-centralising); the reward share drifted over time (45% → 60%) at miners' expense — carve-outs become political; PoSe complexity (LLMQ DKG, quorums, sporks) is large engineering, not a weekend addition. Also: masternodes are *full* nodes — Dash never paid light wallets.

**DePIN — the Sybil caution (Helium, io.net, Filecoin, Grass).** Helium Proof of Coverage: hotspots chosen as challengers/challengees/witnesses to verify coverage. Failure: "Spoofing was catastrophic: 5% of hotspots network-wide confirmed fake; 37% in Hong Kong/Shenzhen. Spoofers placed 5–20 miners in a single room but asserted locations kilometers apart. They formed closed validation loops." "The reward for proving coverage vastly exceeded the reward for actual data transfer." io.net: ~1.8M fake GPUs attempted to connect; post-cleanup only 5,350 cluster-ready GPUs verified per day despite 327,000 registered devices. Filecoin (strongest Sybil design): Proof of Replication + Proof of Spacetime + collateral (~20–30% of expected earnings) + slashing; sealing is slow and compute-intensive precisely to prevent Sybil; WindowPoSt every 24h, faults slashed. Grass: rewards based on uptime/bandwidth create incentives to run multiple nodes from datacentre IPs rather than genuine residential connections. **Pattern, established across all of them:** paying for *verified useful work* (storage, compute consumed, data transferred) can bootstrap real supply fast. Paying for *self-reported* uptime/capacity/presence, without independent verification or collateral at risk, gets farmed at scale. "Reward verified consumption, not self-reported capacity. Any DePIN paying for advertised supply will be Sybil-farmed; proof-of-real-work must precede emissions, not follow a crisis."

### 8.3 Three reward families

**A. Block-subsidy carve-out (consensus-level, Dash-style).** A fixed share of each block's subsidy (+ optionally fees) is paid to a deterministically selected eligible node; miners must include the correct payee or the block is invalid. Pros: trustless once activated; no central payer; predictable with a deterministic queue. Cons: needs a hard fork / consensus change from day one; reduces miner share (political, affects hashpower attraction on a small chain); needs a deterministic registry (collateral UTXOs, registration txs), a payment queue, and PoSe enforcement — the heaviest engineering; if the carve-out is too high, miners leave; too low, nobody runs a node. **All percentages are DeWayn's call.**

**B. Periodic uptime rewards (epoch settlement).** An epoch (e.g. a day — *duration is DeWayn's call*) closes; an indexer/reward service computes each registered node's uptime/quality score and distributes rewards proportionally from a pre-funded pool, a treasury, or a per-epoch emission. Pros: can start *without* a consensus change; allows tuning, caps, and reputation decay; can pay in native coin, a Rune, or non-monetary credits while economics are tested. Cons: who pays and who computes the score is a trust question until enshrined on-chain; epoch rewards invite "be online at measurement time, offline otherwise" gaming unless challenges are random and frequent; needs an anti-farm cap.

**C. Application-level rewards (no consensus, no block subsidy).** Rewards paid by an app / indexer / marketplace / treasury for *useful work actually done*: served N filter requests, answered Rune/Ordinals queries, relayed txs, hosted inscription content, provided bandwidth to other light clients, or held a Rune/inscription granting access. Pros: fastest to ship; reversible; no fork risk; can be denominated in Runes (indexer-level) or fee rebates. Cons: centralised payer unless/until decentralised; rewards only as credible as the payer; if the app stops paying, the incentive vanishes — fine for a trial, fatal as the sole long-term plan. **This is the right starting place.**

### 8.4 What actually proves anything (proof-of-uptime mechanisms)

| Mechanism | What it proves | Weakness |
|---|---|---|
| Self-reported heartbeat ("I'm online") | Almost nothing alone | Trivially faked by 100 scripts on one machine — the io.net failure mode |
| Signed heartbeat + timestamp | A key was online at a time | Still faked at scale; proves a key, not a machine, not useful work |
| Random challenge–response (verifier sends unpredictable nonce, node signs + returns within a window, possibly fetches a random block/filter) | Liveness + possession of chain data at challenge time | Needs unpredictable challenges and multiple independent challengers, or prover and verifier collude |
| Peer attestation / witness | Reachability + service | Closed loops — Helium spoof rings witnessed each other |
| Proof of useful work (served X filter requests, answered Y indexer queries, stored Z bytes, relayed a tx that later confirmed) | Real consumption by real users | Hardest to fake at scale; needs metering and verification, not self-report |
| Dash PoSe / DKG participation | Participation in quorum key generation + serving filters + relaying | Requires full-node + quorum infrastructure; heavy but proven |
| Filecoin PoRep/PoSt | Unique sealed copy held continuously | Slow sealing + SNARKs + collateral; overkill for a light wallet, right model for a storage tier |

**Design rule from all precedents:** reward *verified consumption or verified participation in a quorum*, never *self-reported presence*. If the only check is "wallet was open," the farm will be 100 wallets on one laptop.

### 8.5 Sybil resistance — layered, in order of strength

1. **Collateral / bond (strongest, Dash/Filecoin model).** Locked UTXO/bond per reward-eligible node; spending it removes eligibility. Slashing (loss of part of bond) for provable misbehaviour is stronger than removal but needs consensus — Phase 2 decision. For light wallets, collateral is likely too high a bar — which is why light wallets should *not* be in the same reward tier as full nodes.
2. **Costly identity creation.** PoW per registration, or a small registration fee burned/paid to miners — 100 identities cost 100×. A spam filter, not a guarantee.
3. **Unique-resource proof.** Full-node tier: prove you hold the chainstate/filter index/a recent block (random challenge: "serve me filter for block N" — you can only answer if you have it). Light wallet: no unique resource — a phone wallet's only scarce resource is a distinct IP/device, easily faked, so do not pay light wallets per-identity.
4. **Reputation with time decay.** New nodes earn little; score builds over weeks of reliable service and decays fast on failure.
5. **Per-IP / per-ASN / per-device caps + diversity scoring.** Cap rewards per IP range; reward geographic/network diversity. Gameable via VPNs — a filter, not a guarantee.
6. **Peer-diverse witnessing.** Challenges from *random, independent* peers, not a self-selected set.
7. **Reward caps + diminishing returns per operator.** Pay per *verified useful service delivered*, with a per-epoch cap per identity and a global epoch budget — farming 100 nodes yields at most the cap, not 100×.
8. **Do NOT use:** KYC/phone/email as the sole Sybil defence (burner-able), or "one wallet = one reward" with no cost.

**Hard truth for the wallet tier:** if the wallet is free, anonymous, and earns per-wallet, it *will* be farmed. The only honest options are: (a) pay light wallets nothing monetary, only non-transferable perks/reputation, or (b) require a bond/stake/proven useful work before any monetary reward. **Recommend (a) for launch, (b) only for the full-node tier.**

### 8.6 RECOMMENDED reward design (phased)

**Phase A — Application level only (launch):**
- Reward Tier 2 nodes from a pre-funded pool / treasury via periodic epoch settlement (e.g. daily/weekly — *duration DeWayn's call*) computed by an indexer/reward service.
- Score = *verified* useful work, not self-reported uptime: filter requests served, blocks served, successful random challenge-responses, peer attestations from diverse peers — weighted by reputation that builds slowly and decays fast.
- Cap per node per epoch; cap per IP/ASN; global epoch budget cap. No monetary reward for Tier 1 light wallets.
- Collateral for Tier 2: a watched bond UTXO (app-level first). Amount is DeWayn's call. Spending it = loss of eligibility. No slashing in Phase A.

**Phase B — Consensus carve-out only if Phase A proves demand (DeWayn's decision, after data):**
- Dash-style carve-out of a *small* share of block subsidy to a deterministic queue of eligible Tier 2 nodes, with PoSe-style scoring (participation + serving filters + relaying, ban on repeated failure).
- This is a hard fork. Do not commit to a percentage now. Dash's history — 45/45/10 originally, now 20/20/60 after the Dec 2023 v20 fork — shows the split will be revisited and politicised; pick it with miner + node data, not in advance.

**What NOT to do:** do not pay per wallet-open, per identity, or per self-reported uptime (the Helium/io.net farm pattern); do not count light wallets in "node count" marketing; do not promise "earn like a miner" — miners earn for PoW block production; light wallets do not produce blocks. The honest promise is "earn *something, smaller*, for *supporting* the network" — DeWayn's own framing — and the something should be tied to measured service.

**What needs a fork vs. what doesn't:**

| Item | Level |
|---|---|
| Neutrino / BIP 157/158 support (`-blockfilterindex`, `-peerblockfilters`) | Node software, not a consensus-rule change — already in Core 0.19/0.21; enabling is a config choice |
| New filter type for inscriptions/Runes (if needed) | P2P/index change, likely not consensus — needs node + wallet agreement |
| Ordinals / Runes themselves | Application/indexer level — NO consensus change |
| Block-subsidy carve-out to nodes (Dash-style) | **Consensus — hard fork** |
| PoSe / banning / quorum participation | Consensus + P2P |
| Periodic uptime rewards from treasury/pre-funded pool | Application level first; consensus later if desired |
| Rewards paid in a Rune | Application/indexer level (no consensus enforcement — if indexers disagree, balances disagree) |
| Collateral / registration | Either — watched UTXO (app level, reversible) first; enforced/slashable collateral needs consensus |
| Wallet "contributor mode" | Application/wallet level |

---

## 9. Set-and-forget operations

**Framing fact:** on a *new* chain the history starts at genesis and is tiny, so most of the pain below (multi-day initial sync, 700+ GB chain) is a *Bitcoin mainnet* problem. It becomes DeWayn's problem only as his chain grows — so the design assumes "small now, grows later," and the seed/full-node decisions matter most in the early years.

### 9.1 Power-cut resilience

**What happens on unclean shutdown.** Core keeps state in `blocks/`, `chainstate/` (UTXO set, LevelDB), and `indexes/`. Power loss during a write is a known cause of corrupted chain state; LevelDB "handles most of these gracefully but not all." The typical failure is a LevelDB checksum mismatch in a `chainstate/*.ldb` file, after which `bitcoind` refuses to start and tells the operator to restart with `-reindex` or `-reindex-chainstate`. Other causes: failing SSD/bad sectors, running out of disk (Core checks free space every 5 minutes and shuts itself down when space runs low), out-of-memory kills mid-write.

**Recovery ladder (easiest first):**
1. `-reindex-chainstate` — wipes the UTXO set and rebuilds it from block files already on disk, keeping the block index. Fixes most chainstate corruption. Takes hours on mainnet. **A pruned node cannot use this** — it must use `-reindex`.
2. `-reindex` — wipes and rebuilds block index, chainstate, and optional indexes by re-reading and re-validating every block file. Longer. On an unpruned node it does *not* require re-downloading; on a pruned node it means downloading the whole chain again.
3. Delete and resync from scratch — delete `blocks/`, `chainstate/`, `indexes/` and start over.

**How long a resync takes (mainnet figures — upper bound for the fork):** Jameson Lopp's Dec 2025 test: Core 30.0 fully synced in ~12 hours while checking every signature (fast desktop, NVMe). Raspberry Pi 4 with SSD: first sync ~3–7 days; Pi 5 with 8 GB RAM and USB 3 SSD: ~2–4 days. After first sync, catching up after a few days offline is fast; after months offline, slower but manageable. The fork's chain is tiny at launch, so its resync is far shorter — the numbers above are the ceiling as it grows.

**How to minimize resync time:**
- **`assumevalid` (default on, leave it on).** Skips script/signature checks for blocks that are ancestors of a hardcoded known-good block hash; everything else (PoW, headers, structure, Merkle roots, amounts, UTXO existence, double-spends) is still checked. Cut IBD from ~1.5 days to ~6.5 hours in Core's own test. Old-style checkpoints were removed entirely in Core v30 (Oct 2025); their role is now covered by assumevalid plus headers presync. For the fork, `defaultAssumeValid` must point at a block on **DeWayn's** chain, not Bitcoin's — a fork decision.
- **`dbcache`.** Raises the in-memory UTXO cache; bigger cache = far fewer disk flushes = much faster sync. Core 31.0 raised the default from 450 MiB to 1024 MiB on systems with ≥4 GiB RAM. Rule of thumb: at most ~half of RAM. Trade-off: a larger cache means more unflushed work is lost on an unclean shutdown (longer recovery) — a set-and-forget node should *not* max it out. **RECOMMENDATION: moderate `dbcache` (~1–2 GB), not maximum.**
- **AssumeUTXO (`loadtxoutset`, Core 28.0+).** Loads a snapshot of the UTXO set at a hardcoded height; the node becomes usable in ~90 minutes instead of 10+ hours, then verifies full history in the background. Core only loads a snapshot whose hash matches one hardcoded into the software. For the fork, snapshot heights/hashes are **fork decisions** — none exist until the chain has history worth snapshotting. Not needed at launch; a later-phase option.
- **Pruning does NOT speed up sync** — a pruned node still downloads and validates every block once; it only saves disk afterwards.

**Prevention (the real set-and-forget lever):** reliable hardware — SSD with power-loss protection, plenty of free disk, no networked filesystems or exFAT drives, a UPS, and wallet backups (not chainstate — chainstate is reproducible from the network). **No verified Core feature auto-detects corruption and self-heals without operator action** (`bitcoind` stops and waits; the GUI offers a rebuild). Any "auto-reindex on failure" behaviour would have to be built into the fork's own wrapper/systemd logic — a design decision, not a Core feature.

### 9.2 Storage and pruning — critical for a small network

Mainnet sizes (late 2026, for scale): block data ~771–783 GB, growing ~82–83 GB/year (~6–7 GB/month). Core 31.1/32.1's own budget is ~856–897 GiB for a full archival data directory. A pruned node with `prune=550` needs ~15 GiB total (550 MiB recent blocks + ~14 GiB chainstate).

A pruned node validates *everything* exactly like an archival node; it just deletes old block files after verifying them. It cannot serve historical blocks to other peers and cannot use `txindex`. **Consequence for DeWayn's chain:** in a young network with few nodes, if most nodes prune, new nodes have nobody to download old blocks from — bootstrapping stalls and the network's history becomes fragile. At least a few well-provisioned archival nodes must exist (ideally DeWayn's own node plus any seed nodes he controls). **RECOMMENDATION: DeWayn's own node is unpruned (archival).** Pruning is for other people's low-disk nodes, not for the chain's anchor node. Pruning is one-way in practice — undoing it means downloading the whole chain again.

**Recommended disk sizes:** anchor node (archival): 1 TB SSD minimum at launch, 2 TB to avoid a forced migration as the chain grows (headroom, not day-one need — buying 2 TB once is cheaper than migrating a live archival node later). Ordinary pruned node: 64–128 GB SSD is comfortable; `prune=550` is the minimum, `prune=10000` (~10 GB of blocks) gives a buffer for serving recent history and wallet rescans. **Always SSD, never HDD or SD card for the data directory** — bitcoin.org requires ≥100 MB/s read/write; SD cards corrupt and HDDs make sync many times slower.

### 9.3 Auto-restart and auto-update

**systemd auto-restart (standard pattern):** `/etc/systemd/system/bitcoind.service` — `ExecStart=/usr/local/bin/bitcoind -datadir=/var/lib/bitcoind -daemon=0`; `ExecStop=/usr/local/bin/bitcoin-cli -datadir=/var/lib/bitcoind stop`; `Restart=on-failure`, `RestartSec=30`, generous timeouts (`TimeoutStartSec=15min`, `TimeoutStopSec=15min` — Core can need minutes to flush databases and exit cleanly), `User=bitcoin`, `LimitNOFILE=65536`, hardening (`NoNewPrivileges=true`, `PrivateTmp=true`), `After=network-online.target`, then `systemctl enable --now bitcoind`. The long stop timeout matters: a SIGKILL during shutdown is itself a corruption risk.

**Auto-update — RECOMMENDATION: do NOT fully automate it. Semi-automate instead.** Core has **no built-in auto-update**. Every safe upgrade is manual and identical in shape: (1) `bitcoin-cli stop` and wait for full exit, (2) download the release from the official source only, (3) verify SHA256 checksums **and** GPG signatures against the release-signing keys (checksums alone prove nothing if both files were tampered with), (4) install, (5) restart and check `getblockchaininfo`. An auto-updater that skips signature verification is explicitly warned against. For a consensus-critical fork, a bad auto-update could install a wrong binary or a consensus-breaking version while nobody is watching; version changes can require `-reindex-chainstate`, which an unattended updater would not handle. **Safe middle ground (RECOMMENDATION):** a watchtower-style *notifier*, not an installer — a cron/systemd timer that checks the fork's release feed, verifies nothing, installs nothing, and only sends DeWayn a message ("new version X is out"). He then runs the one-command verified upgrade himself — exactly the "touch it only when I choose to update" behaviour he asked for. If full automation is ever wanted, it must be a script that does GPG + SHA256 verification and aborts on any failure, stops the node cleanly first, keeps the previous binary for rollback, and alerts on failure — a Phase 2 build item, not assumed to exist.

### 9.4 Hardware

| Option | Realistic spec | Verdict |
|---|---|---|
| **Raspberry Pi 5, 8 GB** | 8 GB RAM, 1 TB USB 3 SSD, official PSU, passive cooling case; ~5–15 W | **Best set-and-forget pick.** Handles a pruned or small archival node; mainnet sync 2–4 days, fork sync far shorter. |
| **Raspberry Pi 4, 4–8 GB** | 4 GB minimum (8 GB preferred), 1 TB USB 3 SSD; mainnet sync 3–7 days | Workable, slower. 2 GB Pi 4 is below comfort — avoid. |
| **Mini-PC (x86, e.g. used Intel NUC / mini desktop)** | 8–16 GB RAM, 1–2 TB NVMe SSD, quad-core | **Best overall if budget allows.** Faster sync/reindex, more headroom, standard parts, still ~10–25 W idle. |
| **Old laptop** | 8 GB RAM, SSD swapped in, battery as built-in UPS | Good zero-cost option *if* it has an SSD and 8 GB RAM. Downsides: battery ages/swells if left plugged in 24/7; cooling isn't designed for 24/7 load. |

bitcoin.org minimums (pruned): 2 GB RAM, 7 GB disk at ≥100 MB/s, 400 kbit/s upload, node left running ≥6 hours/day (continuous preferred). **Power-cut mitigations, in priority order:** (1) small UPS so the node can shut down cleanly — cheapest real fix; (2) SSD with power-loss protection (capacitors that finish in-flight writes); (3) old laptop battery as a built-in UPS; (4) ext4 with journaling, never exFAT. A UPS + clean-shutdown hook (`ExecStop` + a UPS daemon triggering `bitcoin-cli stop`) removes most of the §9.1 corruption risk entirely.

### 9.5 Bootstrapping the network

Core finds peers in this order: (1) `peers.dat` from previous runs; (2) `-addnode` / `-connect`; (3) DNS seeds (only when `peers.dat` is empty and no manual nodes are given); (4) hardcoded seed-node IPs compiled into the binary as a last resort; (5) peer gossip (`addr` messages) once connected. **For the fork — all fork decisions, not defaults:** Bitcoin's DNS seeds point at *Bitcoin* nodes and are useless for the fork. The fork needs its own DNS seed domain(s) run by DeWayn (or trusted operators) serving IPs of fork nodes, using `bitcoin-seeder`-style crawler software. Without any seed, a fresh node can *only* join via `-addnode`/`-connect` or a hardcoded IP. **RECOMMENDED launch bootstrap:** ship the release with (a) DeWayn's anchor node IP hardcoded, (b) a fork DNS seed domain once the domain exists, (c) published `-addnode` addresses in the launch docs so anyone can join by config alone. Gossip takes over after first contact. **Chicken-and-egg warning:** if DeWayn's anchor node is the *only* node and it goes down, the network has no entry point. At least one more seed node (a second box, different location/power) is the minimum redundancy — a Phase 2 decision. The fork also needs its own default P2P port (fork decision) so fork traffic and Bitcoin traffic don't mix.

### 9.6 Wallet/keys backup

**There is no seed phrase in Bitcoin Core — the most common misconception.** Core never shows 12/24 words. The backup is a *file*. Since Core 23.0 the default is a *descriptor wallet* stored as SQLite, still called `wallet.dat`, in `~/.bitcoin/wallets/<name>/wallet.dat` on Linux. Legacy Berkeley DB wallets can no longer be created or loaded as of Core 30.0 (they can still be migrated with `migratewallet` — but note a migration bug in 30.0/30.1 that could delete wallet-directory files; migrate on 30.2+ only, after copying the whole wallet directory elsewhere first).

**What must be backed up:** (1) the wallet backup itself — via GUI "Backup Wallet" or `backupwallet` RPC (`bitcoin-cli backupwallet ~/walletbackup.dat`). **Do not copy a live `wallet.dat` by hand while the node is running** — `backupwallet` locks the wallet for a safe copy. (2) The wallet encryption passphrase, stored separately from the backup file. `wallet.dat` is *not* encrypted by default; if encrypted, only the private keys are encrypted (addresses/history remain readable), and a forgotten passphrase makes the keys unusable even with an intact file. After encrypting or changing the passphrase, make a fresh backup. (3) Wallet name and network, recorded separately, plus descriptors if used — a descriptor/watch-only export alone does *not* sign and is not a complete secret backup. **What does NOT need backing up:** the blockchain, chainstate, `peers.dat`, `blocks/` — all reproducible from the network.

**RECOMMENDED routine:** encrypted `backupwallet` output copied to two offline locations (e.g. USB stick kept off-site + encrypted copy elsewhere), passphrase written on paper in a separate place, re-backup after any passphrase change or wallet creation, and a restore test on a spare machine *before* any funds depend on it. Never overwrite the original while testing a restore.

### 9.7 Monitoring — four things only

1. **Is it answering?** `bitcoin-cli getblockchaininfo` succeeds or not — catches a dead/crashed node.
2. **Is it synced?** `blocks == headers` and `verificationprogress` ≈ 1, or `initialblockdownload == false`. Alert if `headers - blocks > 6`.
3. **Is it connected?** `getconnectioncount` — alert if 0 (or below a small threshold) for a sustained period.
4. **Disk space** — alert at >90% used on the data volume; Core shuts itself down when space runs low, so this is the early warning that matters.

**RECOMMENDED simplest setup:** no monitoring stack at all — three cron lines on the node itself plus one daily heartbeat: every 5 min, `getblockchaininfo` or alert (node down); every 15 min, check the `headers - blocks` gap (stuck sync); daily 09:00, disk-use check, alert if >90%; daily 08:00 heartbeat message with current block height — if the heartbeat *doesn't* arrive, the whole box is down, which the other checks can't tell you. Alert channel: a single push endpoint (Telegram via a bot or a push service) — one curl line per check, no extra daemon. Run each command by hand once and confirm the message arrives before trusting it. Next step up (optional): Uptime Kuma for a dashboard + Telegram alerts, or `systemctl is-active bitcoind` + `journalctl -u bitcoind` for service health and logs.

### 9.8 RECOMMENDED set-and-forget ops setup (summary)

1. **Hardware:** mini-PC (8–16 GB RAM, 2 TB NVMe SSD) as primary; or Raspberry Pi 5 8 GB + 1 TB USB 3 SSD as the budget pick. Small UPS in front, with a clean-shutdown hook (`bitcoin-cli stop` on power loss).
2. **Node config:** archival (unpruned) — DeWayn's node is the chain's anchor and must serve old blocks. Moderate `dbcache` (~1–2 GB, not maxed). Leave `assumevalid` default on. `blocksonly` optional if bandwidth is a concern — **not verified for the Runes/Ordinals use case** (inscription indexing may need full transaction relay; decide in Phase 2).
3. **Auto-restart:** systemd unit with `Restart=on-failure`, `RestartSec=30`, `TimeoutStopSec=15min`, dedicated `bitcoin` user. Systemd restarts crashes; it does *not* auto-reindex corruption — document the two-command recovery (`-reindex-chainstate`, then `-reindex`) in the runbook.
4. **Updates:** notifier only (cron check → message to DeWayn). Manual verified upgrade: stop cleanly → download from the fork's release location → verify SHA256 + signatures → install → restart → `getblockchaininfo` check. He touches it when *he* chooses.
5. **Bootstrapping:** anchor node IP hardcoded in the release; fork DNS seed domain once it exists; published `-addnode` addresses; own P2P port (fork decision). Plan a second seed node in a different location.
6. **Backups:** `backupwallet` to two offline copies + passphrase on paper, separately stored; re-backup on passphrase change; restore-test once before funds depend on it. Never back up the chainstate — it's reproducible.
7. **Monitoring:** cron + push alerts for down / behind-by->6-blocks / disk >90% / peer count 0, plus a daily heartbeat. Nothing else to run or maintain.
8. **Growth watch:** disk and chain size checked monthly; the 2 TB drive covers years of growth from a standing start, but the day the chain gets big, the Pi path gets slow and the mini-PC path is the one that scales.

---

## 10. Toddler-simple UX principles

DeWayn's own framing: people get confused by blockchain; when they try something and don't get it, they get discouraged and may not come back. The design consequences:

1. **One screen, one job.** The wallet's home screen does exactly three things: show balance, send, receive. Everything else is one tap away, not on the home screen.
2. **No jargon on the surface.** No "UTXO," "mempool," "confirmations," "gas," or "sats/vB" on the main screens. Plain words: "sent," "received," "waiting," "done." Advanced terms live only in the Advanced area.
3. **No setup maze.** Install → the wallet creates itself → done. No seed-phrase ceremony on first open (Core has no seed phrase anyway — §9.6); backup is offered *after* the first successful use, in plain language, not as a gate.
4. **Contributor mode is one toggle, off by default, with a plain-language cost notice** ("This uses more battery and data while it's on. It helps keep the network running. It doesn't make your phone a miner."). Only enable serving on unmetered/plugged-in connections.
5. **Rewards are shown as what they are, not as income.** "You earned a little for helping keep the network up" — never "earn like a miner," never a projected APY, never a node count that includes light wallets.
6. **Advanced stuff exists but is tucked away.** Node status, peer count, filter settings, contributor stats, inscription/Rune tools — all behind one clearly-labelled "Advanced" area. The basic person never has to see it; the curious person can find it.
7. **Failure states in plain language.** "Couldn't connect — check your internet and try again" instead of an RPC error code. A stuck sync says "Catching up — this can take a while" with a progress bar, not a block-height dump.
8. **The proof is his playthrough.** No harness result substitutes for DeWayn using the wallet himself on his phone — the same rule as every other build.

---

## 11. Security model and known risks (honest list)

- **51% / rental attack (the big one).** Until honest hashrate is a meaningful fraction of an EH/s, renting a majority costs dollars-to-hundreds per hour at cited snapshot rates. Mitigations: per-block difficulty retarget (raises the cost of a short burst), merged mining in Phase 2 (borrows Bitcoin hashrate), checkpoints/assumevalid/minimum-chain-work (pin history), confirmation depth scaled to value. None of these stops a *sustained* majority attacker. **Attack cost is not a defence.**
- **Merged-mining dependence.** If only one or two pools merge-mine, those pools *are* the fork's security. If pools drop support, the chain falls back to its own hashpower. Design assumes zero merged-mining support at launch.
- **Parent-majority attack.** Merged mining borrows Bitcoin's hashrate, not its honest majority — a >50% Bitcoin-hashpower coalition could attack the fork for free.
- **Timewarp.** Timestamp-based difficulty algorithms can be gamed by miners setting timestamps forward. Mitigated by tight future-time limit, median-time-past, solve-time caps, `enforce_BIP94 = true`.
- **BIP 9 vs AuxPoW version-bit conflict.** Must be resolved in the AuxPoW design before any AuxPoW code is written.
- **Reward farming (Sybil).** Any per-wallet/per-uptime reward *will* be farmed (Helium 5–37% fake, io.net 1.8M fake GPUs). Mitigated by the two-tier design, verified-useful-work scoring, caps, reputation decay, and (for the full-node tier) a bond. Light wallets earn no monetary reward.
- **Indexer divergence.** Ordinals/Runes live in indexer conventions, not consensus. If indexers disagree, balances disagree. Mitigated by forking `ord` (the normative implementation) rather than writing a new indexer, and by differential testing against `ord` on Bitcoin history.
- **Silent misconfiguration.** A forked node reporting `"main"` to `ord` would be indexed as Bitcoin mainnet with Bitcoin's heights and genesis. Mitigated by the new `Chain` variant + RPC chain-string mapping, tested on regtest first.
- **Single anchor node.** If DeWayn's node is the only node and it goes down, the network has no entry point. Mitigated by a second seed node in a different location/power.
- **Auto-update risk.** A bad unattended update could install a wrong binary or a consensus-breaking version while nobody watches. Mitigated by notifier-only updates (§9.3).
- **Liquid-style peg risk — avoided by design.** No federated peg, no custodied BTC. There is no peg to exploit.
- **OP_RETURN policy drift.** Core v30 raised the default relay limit to 100,000 bytes aggregate; relay policy can change again and miners may apply their own policies. Re-check checkpoint/runestone relay assumptions at build time.

---

## 12. What was decided in Phase 1 vs. what is still open

**Decided (recommendations, all subject to DeWayn's §13 answers):** base = Bitcoin Core v29.0; per-block difficulty retarget (LWMA or DigiShield), not Bitcoin's 2016-block rule; launch on pure PoW, merged mining as Phase 2; SegWit + Taproot from genesis; fork `ord`, don't rewrite it; anchoring = cadence merged mining (Phase 2) + OP_RETURN checkpoints, no peg, no smart contracts; wallet = Neutrino, two honestly-labelled tiers; rewards = app-level first (Phase A), consensus carve-out only if Phase A proves demand (Phase B); ops = archival anchor node on own hardware + UPS + systemd + notifier-only updates + cron monitoring; UX = toddler-simple surface, advanced tucked away.

**Still open (all §13):** every identity/economic parameter, the difficulty parameters (need simulation), pool adoption, the Runes-filter question, and DeWayn's own fork for comparison.

---

## 13. Decisions that are DeWayn's — exact questions before any code gets compiled

No code gets compiled until these are answered. Nothing below has a default filled in by this design — where a recommendation exists, it is marked as such.

**Identity**
1. What is the chain's **name**?
2. What is its **ticker / currency code**?
3. What is the **genesis timestamp string** (the fork's birth certificate — a dated, attributable line, like Bitcoin's Times headline)?
4. What are the network identity values — or may the builder assign them? (magic bytes, P2P port, RPC port, bech32 HRP, base58 prefixes.) *Builder can assign; DeWayn approves.*
5. Confirm the base version: **Bitcoin Core v29.0**? (v30 removes checkpoints — §4.5.)

**Economics**
6. What is the **block time**? (RECOMMENDATION: 2.5 minutes; range 1–2.5; 30 seconds only with eyes open on resync/indexer cost.)
7. What is the **initial block subsidy**?
8. What is the **halving interval** in blocks? (RECOMMENDATION: scaled so halvings land ~every 4 years — e.g. 840,000 blocks at 2.5 min.)
9. **Tail emission: yes or no?** If yes, what is the **floor amount per block**? (Monero template: halvings, then a small fixed floor.) These three answers + block time determine the total supply — no supply number is set until then.
10. Does the chain have **its own coin, or BTC-denominated fees**? (Affects anchoring and rewards.)

**Consensus**
11. **Difficulty algorithm: LWMA or DigiShield?** (Exact window/damping/FTL parameters need adversarial simulation after the block time is chosen — Phase 2 task.)
12. Launch consensus: **pure PoW** (RECOMMENDATION) **or AuxPoW merged mining from day one**? (Day-one AuxPoW front-loads the riskiest consensus code + a pool-negotiation dependency.)
13. `enforce_BIP94 = true` from genesis? (RECOMMENDATION: yes — timewarp defence.)
14. Block weight limit: keep **4,000,000 WU**? (Changing it changes the max inscription size.)

**Ordinals / Runes**
15. **First inscription height?** (RECOMMENDATION: from the start of the chain, height 0/1.)
16. **First Rune height?** (RECOMMENDATION: later, after the chain is stable — Fractal's 21,000/84,000 pattern is a template for the shape, not a prescription.)
17. **Genesis rune: seed a chain-native rune (like `UNCOMMON•GOODS`), or seed none?**
18. **OP_RETURN relay policy** for runestones — keep Bitcoin's defaults?

**Anchoring**
19. **Checkpoint frequency** into Bitcoin (every Bitcoin block, hourly, daily)? Who pays the BTC fees?
20. Merged/permissionless ratio for the cadence model, once merged mining exists? (Fractal: 1:1:1 with index mining.)

**Wallet + rewards**
21. Is **"wallet open = power/uptime" meant literally for phones**, or is the real goal an always-on desktop contributor node with the wallet as its control panel? (This design assumes the latter is the rewardable tier — confirm.)
22. **What is the reward paid in** — the fork's native coin, a Rune, or non-monetary perks?
23. **Tier 2 bond, if any** — amount, and locked / watched / slashable?
24. **Epoch length and per-epoch budget cap** for Phase A rewards?
25. Does the fork define a **new BIP 158 filter type for inscriptions/Runes**, or does the wallet fetch full blocks on match? (Phase 2 decision — §7.2 caveat.)

**Operations**
26. **Anchor node hardware** — mini-PC (8–16 GB RAM, 2 TB NVMe) or Raspberry Pi 5 8 GB + 1 TB SSD? Plus a small UPS? (RECOMMENDATION: mini-PC primary, Pi 5 budget pick, UPS in front either way.)
27. **DNS seed domain** — what domain, and who operates it? Plus the **second seed node location** for redundancy.
28. Where is **your own fork** — your computer, GitHub, somewhere else? Share it so the two versions can be compared side by side.

---

## 14. Sources

Research reports (full text in the parent agent's context; the Core fork report is also saved at `~/workspace/agents/ea7cfb41-9adf-4551-9818-1cf9133c6c47/subagent-output/82203581-a12b-48f5-9443-e0367d9b4886-report-27c31064bddd.txt`):

- Bitcoin Core fork/consensus: https://github.com/bitcoin/bitcoin/blob/v29.0/src/kernel/chainparams.cpp · https://spearmintcoin.com/articles/how-to-fork-bitcoin-core-v29/ · https://spearmintcoin.com/articles/per-block-difficulty-retargeting/ · https://www.twistcoin.org/audit.html · https://bitcoinwiki.org/wiki/Merged_mining_specification · https://github.com/namecoin/namecoin-core/issues/384 · https://github.com/dogecoin/dogecoin/discussions/2265 · https://thebitcoinmanual.com/articles/assumevalid/
- Ordinals/Runes: https://docs.ordinals.com/inscriptions.html · https://docs.ordinals.com/runes.html · https://docs.ordinals.com/guides/wallet.html · https://docs.rs/crate/ord/0.22.1 · https://github.com/ordinals/ord/pull/3426/files · https://github.com/ordinals/ord/pull/3956
- L2/anchoring: https://fractalbitcoin.io/fractal-primer · https://fractalbitcoin.io/learn/cadence-mining · https://www.stacks.co/blog/proof-of-transfer-pox-how-bitcoin-yield-works-on-stacks · https://github.com/bitcoin/bips/blob/master/bip-0300.mediawiki · https://github.com/bitcoin/bips/blob/master/bip-0301.mediawiki · https://rootstock.io/static/a79b27d4889409602174df4710102056/RS-whitepaper.pdf · https://help.blockstream.com/liquid-network/faqs/what-is-a-liquid-network-functionary
- Wallet/rewards: https://bitcoin.org/bip/157/ · https://raw.githubusercontent.com/TheBlueMatt/bips/master/bip-0158.mediawiki · https://lightning.engineering/posts/2018-09-26-neutrino/ · https://docs.dash.org/en/stable/docs/core/guide/dash-features-proof-of-service.html · https://github.com/dashpay/dash/wiki/Whitepaper · https://www.theblock.co/news/defi/2024-04-28-solana-based-depin-io-net-ceo-claims-network-was-attacked-in-detailed-postmortem-291315 · https://github.com/piiiico/proof-of-commitment/blob/HEAD/knowledge/incentive-mechanism.md · https://academy.binance.com/ka/articles/sybil-attacks-explained
- Ops: https://www.learnbitcoin.com/glossary/corrupted-chain-state · https://bitcoin.org/en/full-node · https://blog.lopp.net/bitcoin-node-sync-with-utxo-snapshots/ · https://www.antoniofeijao.com/blog/2025/10/15/safely-upgrading-bitcoin-core-on-a-raspberry-pi-5/ · https://learn.txid.uk/en/articles/how-to-run-bitcoin-node/

*Phase 1 only. No code was compiled, no testnet was launched, nothing was deployed, no outward messages were sent. Chain identity and economic parameters are DeWayn's calls (§13) and are deliberately left open.*
