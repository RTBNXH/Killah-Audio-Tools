# AuxPoW (Merged Mining) — Design

**Chain:** Killah•Audio•Tools (KAT), Bitcoin Core v29.0 fork
**Phase:** Phase 2, Step 7 (M-02)
**Status:** DESIGN ONLY — no code changes. This document resolves the PHASE2-PLAN.md Step 7
exit criterion: *"AuxPoW design resolved on paper before any AuxPoW code is written."*
**Date:** 2026-12-01
**Decision behind it:** merged mining from DAY ONE — DeWayn's pick, 2026-11-30 ~08:27 EST
(`decisions.md`: "Merged mining timing — DECIDED DAY ONE"), overriding the Phase 1 design's
recommendation to defer it to Phase 2 (`DESIGN.md` §4.2, Option B).

## 0. Decisions in one page

| # | Decision | Short reason |
|---|---|---|
| D1 | **Require AuxPoW on every block, from genesis (height 0).** No "move chain ID to nonce". | KAT has no pre-AuxPoW history to preserve and no BIP9-signalled deployments. The proven path (Dogecoin, every block since 371,337, Sept 2014). The nonce option is unproven in production and breaks wire-format compatibility with merged-mining tooling. |
| D2 | **Chain ID 0x4B41 ("KA", 19265) in block-version bits 16–31**, auxpow flag bit 8, base version 4. | Namecoin/Dogecoin layout, byte-identical wire format. Version word: `0x4B410104`. |
| D3 | **Port Namecoin Core's `CAuxPow` validator verbatim** (merkle branches, expected-index LCG, strict parent chain-ID check), changing only chain ID, start height (0), and deleting the legacy pre-AuxPoW path. | Battle-tested since 2011; the diff stays reviewable. |
| D4 | **RPC: `createauxblock` + `submitauxblock`** (Namecoin's modern pair). No legacy `getauxblock` in v1. `getblocktemplate` unchanged for template creation; `generatetoaddress` mines via dummy auxpow on regtest. | What current merged-mining pools/proxies speak. |
| D5 | **Permissionless mining continues via dummy auxpow** (Namecoin `createAuxPow`/`initAuxPow` pattern). A dummy parent is mined the same way, at the same cost. | Preserves the 1:1:1 cadence hedge (decisions.md Q20): the chain survives if pools drop support. |
| D6 | **DigiShield retarget is untouched.** AuxPoW changes *which hash* is checked against the target (parent header hash), never the target itself. | Retarget reads `nBits`/`nTime` from the aux header, which AuxPoW does not move. |

## 1. BIP 9 vs AuxPoW — the conflict, resolved

### 1.1 What the conflict actually is

A 32-bit block version is read two ways at once:

- **BIP 9 (VersionBits)** reads signalling bits from a version whose top 3 bits are `001`
  (`VERSIONBITS_TOP_BITS = 0x20000000`, `VERSIONBITS_TOP_MASK = 0xE0000000`,
  `src/versionbits.h:16-18`; the check is at `src/versionbits.cpp:193`).
  `ComputeBlockVersion` builds versions starting from `0x20000000` (`src/versionbits.cpp:225-228`).
- **Classic AuxPoW** (Namecoin `src/primitives/pureheader.h:44-49`) partitions the same word:
  bits 0–7 = base version, **bit 8 = auxpow flag** (`VERSION_AUXPOW = 1 << 8`),
  **bits 16–31 = chain ID** (`VERSION_CHAIN_START = 1 << 16`; `GetChainId() = nVersion / 65536`).

A BIP 9 deployment signalling in bits 16–28 would corrupt the chain ID, and an AuxPoW
chain ID in bits 16–31 makes the top-bits check fail, so BIP 9 never reads signalling from
an AuxPoW block. Namecoin has lived with this since 2011 and plans a hard fork to end it
(two changes, per Dogecoin discussion #2265 and Namecoin issue #384): (a) only accept
AuxPoW-enabled blocks, (b) move chain identification from the version field to the nonce
field. Namecoin's lead developer (domob, issue #384) states the cleaner form of the same
idea: drop the auxpow bit and make every block auxpow, as Xaya already did — and notes
the chain ID arguably need not be encoded in the block at all, since "it only plays into
how the auxpow is validated".

### 1.2 The two options, judged against KAT

**Option A — Move chain ID to nonce.** Reject.
- No production chain has shipped it. It is a plan in a Namecoin issue, not a deployed rule.
- The nonce is the miner's search space. Spending nonce bits on chain ID shrinks the
  per-header search space and complicates stratum (extranonce handling) and every piece
  of merged-mining tooling that expects the Namecoin layout.
- It breaks wire-format compatibility with the merged-mining ecosystem (pools, proxies,
  explorers, `ord` indexers that parse AuxPoW) for no benefit KAT can use: KAT has no
  legacy blocks whose version layout must be preserved.

**Option B — Require AuxPoW on every block.** **CHOSEN (D1).**
- KAT activates AuxPoW at height 0 on every network
  (`src/kernel/chainparams.cpp:141-143` main, `:242-244` testnet, `:334-336` testnet4,
  `:469-471` signet, `:551-553` regtest; `nAuxPowStartHeight = 0`,
  `fStrictChainId = true` on all five). There is no pre-AuxPoW era to migrate, no
  legacy blocks to grandfather, no activation coordination — the exact problems that
  force Namecoin into a hard fork do not exist here.
- KAT has **no BIP9-signalled deployments**: Taproot is `ALWAYS_ACTIVE` and TESTDUMMY is
  `NEVER_ACTIVE` (`src/kernel/chainparams.cpp:123-136` mainnet; same on all networks).
  The chainparams comment already states it: *"KAT has no BIP9-signalled deployments;
  the version field is free for the AuxPoW chain ID"*. Nothing today needs version-bit
  signalling, so nothing is lost by occupying the version.
- It is the proven path: Dogecoin has required AuxPoW on every block since block
  371,337 (September 2014) — twelve years of production. Namecoin's own lead developer
  calls it "what makes most sense for miners anyway" (issue #384).
- Cost, accepted: a miner that wants to mine KAT without a Bitcoin parent must attach
  a **dummy auxpow** (D5) — a solved pattern, same work, same cost (see §5.4). And
  future soft forks cannot use BIP 9 version bits while AuxPoW occupies the version
  (see §1.4).

### 1.3 The version word, exactly

For every KAT AuxPoW block (all networks, all heights):

```
nVersion = base | (1 << 8) | (0x4B41 << 16)
         = 0x00000004 | 0x00000100 | 0x4B410000
         = 0x4B410104
```

- Base version **4** (`VERSIONBITS_LAST_OLD_BLOCK_VERSION`, the last pre-BIP9 version —
  the same base Namecoin uses). `GetBaseVersion() = nVersion % 256 = 4`.
- Bit 8 set = auxpow present. `IsAuxpow() = (nVersion & 0x100) != 0`.
- Bits 16–31 = `0x4B41` = 19265. `GetChainId() = nVersion / 65536 = 0x4B41`.
- BIP 9 non-interference, proved: `0x4B410104 >> 29 = 2` (`0b010`), so
  `(nVersion & 0xE0000000) = 0x40000000 ≠ 0x20000000` — `VersionBitsConditionChecker`
  (`src/versionbits.cpp:193`) never reads signalling from a KAT block. The low 16 bits
  are inert under BIP 9 while AuxPoW is on; bits 0–7 carry the base version only.

### 1.4 Consequence: how future soft forks activate

BIP 9 version-bit signalling is **unavailable** on KAT while D1 stands. That is not a
new constraint in practice: KAT already activates everything by height
(BIP34/65/66/CSV/Segwit height 1, Taproot always-active —
`src/kernel/chainparams.cpp:106-112,133-136`). Future upgrades follow the same rule:
**height-based activation**, decided and published in advance, never version-bit
signalling. If a future upgrade ever needs miner signalling, that is a separate design
(an AuxPoW-aware signalling scheme), not part of Step 7.

### 1.5 What "require AuxPoW on every block" means in validation

- A block at height ≥ `nAuxPowStartHeight` (0 — i.e. every block except genesis, which
  is constructed directly) **without** auxpow data, or with the auxpow flag clear, is
  **invalid** (`bad-auxpow` — new reject reason; see §3.5).
- The genesis block is exempt by construction: it is built by `CreateGenesisBlock`
  in chainparams, not mined through the AuxPoW path, exactly as Namecoin's genesis is
  a legacy block.
- There is no "legacy block" branch in KAT's validator. Namecoin keeps one
  (`IsLegacy()`, `nVersion == 1`) for its pre-19200 history; KAT has no such history,
  so the legacy path is deleted, not ported.

## 2. Chain ID placement — 0x4B41

### 2.1 Where it lives

| Location | Value | Notes |
|---|---|---|
| Block version, bits 16–31 | `0x4B41` (19265) | §1.3. Present in every block header; visible to header-first sync and SPV without the coinbase. |
| Consensus params | `consensus.nAuxpowChainId = 0x4B41` | Already set on all five networks (`src/kernel/chainparams.cpp:141,242,334,469,551`). `fStrictChainId = true`, `nAuxPowStartHeight = 0` on all five. |
| Parent coinbase, chain merkle root | commits the aux header hash | §5. The chain ID also enters the expected-index LCG (§3.2), which binds a given parent coinbase nonce to exactly one slot per chain. |
| `createauxblock` response | `"chainid": 19265` | §4. Pools read it back to confirm they are mining the right chain. |

### 2.2 Why 0x4B41, and why in the version

- `0x4B41` is ASCII `"KA"` (`0x4B` = 'K', `0x41` = 'A') — the KAT initials, chosen at
  fork time and already recorded in the consensus hook
  (`src/consensus/params.h:118-132`; `src/kernel/chainparams.cpp:140-143`).
- It does not collide with any live AuxPoW chain ID: Namecoin `0x0001`, Dogecoin
  `0x0062` (98), and the other scrypt aux chains occupy small numbers; `0x4B41` sits
  far outside that range. (Collision here would mean two chains claiming the same
  merkle slot for the same parent coinbase nonce — the expected-index check in §3.2
  is what makes a collision observable, and 0x4B41 has no neighbour.)
- **Why the version and not the coinbase:** the header is what SPV/header-first clients
  see. Putting the chain ID in the version lets a header-only client identify the chain
  and reject a wrong-chain header without fetching the parent coinbase. The alternative
  Namecoin considered (chain ID only in the auxpow serialisation, issue #384) saves
  nothing for KAT and would make header validation chain-blind. The version placement
  is also what every piece of merged-mining tooling already parses.

### 2.3 The parent chain-ID check (the rule that makes the ID load-bearing)

Ported verbatim from Namecoin `CAuxPow::check`
(`namecoin-core/src/auxpow.cpp:79-85`): if `fStrictChainId` is set and the **parent**
block's chain ID equals our chain ID, reject (`"Aux POW parent has our chain ID"`).
Purpose: a block must never be its own parent — otherwise a KAT block could serve as
its own AuxPoW parent and the work would be self-referential. For a real Bitcoin
parent this never fires (Bitcoin header versions are BIP 9-shaped,
`GetChainId() = 0x2000`, or legacy `1` → `0`). For a dummy parent the miner sets
version `1` → chain ID `0`. KAT keeps `fStrictChainId = true` on **all** networks
including testnet (Namecoin sets it `false` on testnet,
`namecoin-core/src/kernel/chainparams.cpp:346-348`); KAT has no reason to relax it
anywhere, since dummy parents are version `1` by construction.

## 3. Validation rules ported from Namecoin Core

Port from `namecoin-core` master, files `src/auxpow.h`, `src/auxpow.cpp`,
`src/primitives/pureheader.h`, `src/primitives/block.h`, `src/rpc/auxpow_miner.cpp`.
MIT-licensed; keep the copyright headers and attribute Vince Durham (original, 2011)
and Daniel Kraft (modernisation, 2014–2023) in the ported files, as the upstream
headers do. The port is a *copy with KAT constants substituted*, not a rewrite — the
diff must stay reviewable as "Namecoin's code + 0x4B41 + start height 0 − legacy path".

### 3.1 New types

**`CPureBlockHeader`** (`src/primitives/pureheader.h`, new file — port of Namecoin's).
The 80-byte header without auxpow. Splitting it out breaks the cyclic dependency
between auxpow (which references a parent header) and the header (which references
an auxpow). Contents, ported verbatim from
`namecoin-core/src/primitives/pureheader.h:35-273`:
- Fields: `nVersion, hashPrevBlock, hashMerkleRoot, nTime, nBits, nNonce` (same order
  and serialisation as `CBlockHeader` today,
  `src/primitives/block.h:21-37`).
- Constants: `VERSION_AUXPOW = (1 << 8)`, `VERSION_CHAIN_START = (1 << 16)`.
- Methods: `GetBaseVersion()` (`ver % 256`), `SetBaseVersion(base, chainId)`,
  `GetChainId()` (`nVersion / 65536`), `SetChainId(id)`, `IsAuxpow()`
  (`nVersion & 0x100`), `SetAuxpowVersion(bool)`, `IsLegacy()` (`nVersion == 1` —
  ported but never true for a valid KAT block; kept only for the test suite's
  negative cases, see §7).

**`CBlockHeader : public CPureBlockHeader`** (`src/primitives/block.h:21`, modified).
Gains `std::shared_ptr<CAuxPow> auxpow` plus `SetAuxpow(std::unique_ptr<CAuxPow>)`,
which updates the version flag accordingly. Serialisation (port of
`namecoin-core/src/primitives/block.h:73-98`): write the 80-byte pure header, then
**only if `IsAuxpow()`**, write the `CAuxPow`. Headers messages on the P2P network
carry 80-byte headers with no auxpow and still deserialise — header-first sync is
unaffected. Full blocks carry the auxpow between the header and the transaction
count, exactly as the merged-mining spec states (see §5).

**`CBlock`** (`src/primitives/block.h:90-92`, modified only in that its base is now
the auxpow-aware header). Serialisation stays `header, vtx` — the auxpow rides
inside the header serialisation, so no change to the `CBlock` serialise method
itself. Block hash is unchanged: `GetHash()` hashes the 80-byte pure header only.
The auxpow data does **not** contribute to the block hash — which is why the chain
merkle root must commit the header hash (§5), and why a header-only client can
verify the prev-hash chain without auxpow data.

**`CAuxPow`** (`src/auxpow.h` / `src/auxpow.cpp`, new files — port verbatim).
Fields (Namecoin `auxpow.h:71-102`): parent coinbase tx (`coinbaseTx`), coinbase
merkle branch (`vMerkleBranch`), chain merkle branch (`vChainMerkleBranch`), chain
index (`nChainIndex`), parent block header (`parentBlock`, a `CPureBlockHeader`).
Serialisation (Namecoin `auxpow.h:151-184`): coinbase tx (with witness), a zeroed
`hashBlock` placeholder (never verified; zeroed so the format stays compressible
and backwards-compatible), `vMerkleBranch`, `nIndex = 0` (parent coinbase is always
index 0), then `vChainMerkleBranch`, `nChainIndex`, `parentBlock`.

### 3.2 `CAuxPow::check` — the validation, rule by rule

Ported verbatim from `namecoin-core/src/auxpow.cpp:71-256`, with `nChainId = 0x4B41`.
Every rule below is a consensus rule: violating any one rejects the block.

1. **Parent chain-ID check** (§2.3): `fStrictChainId && parentBlock.GetChainId() == nChainId`
   → reject. Prevents self-parenting.
2. **Chain branch length**: `vChainMerkleBranch.size() > 30` → reject. Bounds the
   auxpow size (a 30-deep tree holds 2³⁰ leaves — far beyond any real merged-mining
   set) and the verification work.
3. **Chain merkle root in parent coinbase**: compute
   `CheckMerkleBranch(hashAuxBlock, vChainMerkleBranch, nChainIndex)` — the root of
   the tree whose leaves are aux block header hashes — and require that root to appear
   in the parent coinbase's `scriptSig`. The `hashAuxBlock` is the KAT header hash
   (80-byte header, version flag set — so the hash commits to the chain ID).
4. **Coinbase merkle root**: compute
   `CheckMerkleBranch(coinbaseTx.GetHash(), vMerkleBranch, 0)` and require it to equal
   `parentBlock.hashMerkleRoot`. Proves the parent coinbase is in the parent block.
5. **Coinbase has ≥ 1 input** (else the scriptSig reads below are meaningless).
6. **Merged-mining header placement**: the parent coinbase `scriptSig` must contain
   the 4-byte marker `0xfa 0xbe 'm' 'm'` (`pchMergedMiningHeader`, Namecoin
   `auxpow.h:58`) **exactly once, immediately before** the chain merkle root. If the
   marker is absent (legacy parent coinbases), the root must start within the first
   20 bytes of the scriptSig — the backward-compatibility branch, kept for old
   parents. Multiple markers → reject.
7. **Tree size + nonce**: the 8 bytes after the root are `nSize` (4 bytes LE) then
   `nNonce` (4 bytes LE). Require `nSize == (1u << merkleHeight)` where
   `merkleHeight = vChainMerkleBranch.size()`.
8. **Expected index**: require
   `nChainIndex == getExpectedIndex(nNonce, nChainId, merkleHeight)`, where
   `getExpectedIndex` is the LCG (Namecoin `auxpow.cpp:259-303`):
   `rand = nNonce; rand = rand*1103515245 + 12345; rand %= 2^h; rand += nChainId;
   rand = rand*1103515245 + 12345; rand %= 2^h`. The slot is deterministic per
   (nonce, chain, height): the same parent work cannot be submitted twice for the
   same chain, and two chains rarely collide on a slot.
9. **PoW itself is NOT checked by `check()`** — it only verifies the merkle
   commitments. The PoW check is separate (§3.3) and runs on the **parent** hash.

`CheckMerkleBranch` (Namecoin `auxpow.cpp:306-340`): fold the branch with
`Hash(left, right)` in index order; `nIndex == -1` returns null. Port verbatim.

### 3.3 Where the PoW check moves

Today, `CheckBlockHeader` (`src/validation.cpp:3973-3980`) checks
`CheckProofOfWork(block.GetHash(), block.nBits, ...)` — the header hash against the
target. For an AuxPoW block that check is **wrong**: the aux header hash is not
supposed to meet the target (the parent's work meets it). The wire-in:

- `CheckBlockHeader` (`src/validation.cpp:3973`): if `block.IsAuxpow()`, check
  `CheckProofOfWork(block.auxpow->getParentBlockHash(), block.nBits, ...)` instead
  of the header hash, and then run `block.auxpow->check(block.GetHash(),
  consensus.nAuxpowChainId, consensusParams)`. If the block has no auxpow at a
  height ≥ `nAuxPowStartHeight`, reject (`bad-auxpow`, §1.5).
- The parallel PoW pre-check in `CheckBlock` (`src/validation.cpp:4170`, the lambda
  calling `CheckProofOfWork(header.GetHash(), ...)`) needs the same branch: auxpow
  blocks check the parent hash there too.
- `ProcessNewBlock`'s early PoW skip: `submitauxblock` (§4) passes
  `min_pow_checked = true` (as Namecoin's `submitAuxBlock` does,
  `auxpow_miner.cpp:354`) because the header-hash pre-check would wrongly fail an
  aux block. The real PoW + auxpow checks still run inside `CheckBlock`.
- `ContextualCheckBlockHeader` (`src/validation.cpp:4223-4231`): **unchanged**.
  The `nBits` check (`block.nBits != GetNextWorkRequired(...)`) reads the target from
  the aux header and is unaffected by AuxPoW (see §6).

### 3.4 What is NOT ported from Namecoin (deliberate omissions)

- **Legacy blocks**: Namecoin accepts pre-19200 legacy blocks (`IsLegacy()` path).
  KAT has no pre-AuxPoW history (start height 0), so the legacy path is deleted.
  Any block without auxpow is invalid, full stop (§1.5).
- **Namecoin's `getauxblock` (legacy single-call RPC)**: not ported; the modern
  `createauxblock`/`submitauxblock` pair replaces it (§4).
- **Namecoin's name operations** (`name_new`, `name_firstupdate`, …): unrelated to
  AuxPoW, not in scope.
- **`fStrictChainId = false` on testnet**: Namecoin relaxes it on testnet; KAT keeps
  it `true` everywhere (§2.3).

### 3.5 New reject reasons (wire-visible)

| Reason | When | Existing analogue |
|---|---|---|
| `bad-auxpow` | Block at height ≥ start height has no auxpow, or auxpow flag clear | `bad-version` family |
| `bad-auxpow-parent-chain-id` | Parent block carries our chain ID (§2.3) | Namecoin log `"Aux POW parent has our chain ID"` |
| `bad-auxpow-chain-merkle` | Chain merkle root missing from parent coinbase, branch too long, size/index mismatch (§3.2 rules 2, 3, 7, 8) | `bad-txnmrklroot` family |
| `bad-auxpow-parent-merkle` | Coinbase branch does not resolve to parent merkle root (§3.2 rule 4) | `bad-txnmrklroot` family |
| `bad-auxpow-mm-header` | Multiple `0xfabe6d6d` markers, or marker not immediately before the root (§3.2 rule 6) | — |
| `high-hash` (existing) | Parent block hash does not meet `nBits` target (§3.3) | Already emitted by `CheckBlockHeader` (`src/validation.cpp:3976-3977`) |

All six are consensus rejections (DoS-scored as invalid-header, same as today).

## 4. RPC spec — `createauxblock` / `submitauxblock`

Ported from Namecoin's `src/rpc/auxpow_miner.{h,cpp}` (`AuxpowMiner` class), adapted
to KAT's consensus params. Registered in `src/rpc/mining.cpp` alongside
`getblocktemplate` (`src/rpc/mining.cpp:607`, registered at `:1129`).

### 4.1 `createauxblock <address>`

Returns a block for a pool to merge-mine. The pool hands the returned hash to its
Bitcoin parent (or to a merged-mining proxy), which commits it in the parent
coinbase and returns the auxpow blob; the pool then calls `submitauxblock`.

**Behaviour** (Namecoin `auxpow_miner.cpp:96-227`, `createAuxBlock` `:258-308`):
- Builds a block template for the **next** height (`CreateNewTemplate`) with the
  given coinbase payout script, sets the merkle root, and sets the auxpow version
  (`SetAuxpowVersion(true)` — bit 8 + chain ID in the version, §1.3).
- Caches the block keyed by coinbase scriptPubKey; rebuilds only when the chain tip
  moves or the mempool changed > 60 s ago. The block hash is computed **after** the
  version is set, so the hash commits to the chain ID.
- Pre-checks (`auxMiningCheck`, `auxpow_miner.cpp:49-90`): node connected (unless
  `-mineblocksOnDemand`), not in initial block download, `ActiveHeight() + 1 >=
  nAuxPowStartHeight` (always true on KAT — start height 0 — but the check is kept
  so a future start height would fail loudly instead of silently).

**Response** (field names exactly as Namecoin's, so existing pool software works):

```json
{
  "hash": "<hex> — hash of the aux block header (80-byte header, version set)>",
  "chainid": 19265,
  "previousblockhash": "<hex>",
  "coinbasevalue": 1237500000,
  "bits": "1d00ffff",
  "height": 1234,
  "_target": "<hex — 32-byte target, big-endian hex>"
}
```

- `coinbasevalue` is satoshis in the coinbase's first output (subsidy + fees).
- `bits` is the compact target as 8 hex chars (the aux header's `nBits`).
- `_target` is the full 256-bit target the **parent** hash must meet.

### 4.2 `submitauxblock <hash> <auxpow_hex>`

**Behaviour** (Namecoin `auxpow_miner.cpp:311-356`):
- Looks up the saved block by `hash` (error `RPC_INVALID_PARAMETER, "block hash
  unknown"` if no `createauxblock` issued it — a pool cannot submit a block it
  never asked for).
- Deserialises `auxpow_hex` into a `CAuxPow`, attaches it to a copy of the saved
  block, asserts the block hash still matches, and calls
  `ProcessNewBlock(block, force_processing=true, min_pow_checked=true)`.
  `min_pow_checked=true` skips only the header-hash pre-check (§3.3); full
  validation — auxpow `check()` + parent PoW — still runs in `CheckBlock`.
- Returns `true` if the block was accepted, `false` if it was already known or
  a duplicate; throws on invalid auxpow (the `check()` failures in §3.2 surface
  as the reject reasons in §3.5).

### 4.3 What does NOT change

- **`getblocktemplate`** (`src/rpc/mining.cpp:607`): unchanged in shape. It is still
  the template source for **permissionless** (dummy-auxpow) mining and for
  `generatetoaddress` on regtest. One change inside it: the template's version must
  carry the chain ID + auxpow flag (via the same `ComputeBlockVersion` override
  as §4.1 — see §4.5), because every block is an AuxPoW block.
- **`submitblock`**: unchanged. It still accepts a complete serialised block
  (header + auxpow + txs). Pools that build the whole block themselves submit here;
  pools using the create/submit pair use `submitauxblock`.
- **`getblock` / `getblockheader`**: unchanged. The auxpow is not exposed in the
  JSON by default (Namecoin does not add it either); add an `"auxpow"` hex field to
  `getblock` verbosity 2 only if a consumer needs it — flagged as optional in §8.

### 4.4 `generatetoaddress` on regtest (dummy-auxpow mining)

The KAT rig mines regtest blocks with `generatetoaddress` today. That path **must**
be updated or regtest mining breaks the moment Step 7 lands. Port Namecoin's
`GenerateBlock` (`namecoin-core/src/rpc/mining.cpp:317-365`):

```
block = CreateNewTemplate(...)
block.hashMerkleRoot = BlockMerkleRoot(block)
miningHeader = CAuxPow::initAuxPow(block)   // sets auxpow flag, builds minimal auxpow
while (miningHeader.nNonce < MAX && !CheckProofOfWork(miningHeader.GetHash(), block.nBits, ...))
    ++miningHeader.nNonce
ProcessNewBlock(block, force_processing=true, min_pow_checked=true)
```

`initAuxPow` builds a **minimal dummy parent**: a fake parent coinbase whose
scriptSig commits the aux header hash, an empty chain merkle branch, index 0.
The miner then mines the *dummy parent header* until its hash meets the KAT target.
Same SHA-256d work, same cost — the dummy parent is just a different header to
grind. This is also the exact mechanism the KAT pool uses for permissionless blocks
(D5): the pool's `buildCoinbase`/`submitblock` path gains a dummy-auxpow step
instead of submitting a bare header (see §5.4 and the pool plug note,
`~/workspace/kat-pool/src/pool-core.js:222-234` — note (2) of that plug is
corrected by §5.1 below: the AuxPoW data does **not** go in the KAT coinbase).

### 4.5 `ComputeBlockVersion` override

`VersionBitsCache::ComputeBlockVersion` (`src/versionbits.cpp:225`) currently returns
`VERSIONBITS_TOP_BITS | signalling bits`. For KAT it must return the AuxPoW version
(§1.3): base `4` | auxpow bit | chain ID. Both `getblocktemplate` and
`createauxblock` flow through template creation, so the override lives in one place
and both paths get the right version. Signalling bits are dropped — there are no
BIP 9 deployments to signal for (§1.2).

### 4.6 Miner / pool flow, end to end (merged path)

```
KAT node                          Bitcoin pool / proxy
   |                                        |
   |  createauxblock <kat-addr>              |
   |  -> {hash, chainid, bits, _target}      |
   | --------------------------------------> |  aux hash committed in parent
   |                                        |  coinbase (mm header + root)
   |                                        |  parent block mined (Bitcoin PoW)
   |  <-------------------------------------- auxpow blob (hex)
   |  submitauxblock <hash> <auxpow_hex>      |
   |  -> true  (block accepted, on chain)     |
```

The KAT node never talks to Bitcoin. The pool (or a merged-mining proxy such as
p2pool's merged-mining support) is the bridge. The KAT pool's stratum side needs
the aux parent data in `mining.notify` — that is pool work, not node work; the node
only guarantees the two RPCs above plus `submitblock` for whole blocks.

## 5. Coinbase / scriptSig format

### 5.1 The two coinbases — do not confuse them

| | KAT coinbase (aux chain) | Parent coinbase (Bitcoin) |
|---|---|---|
| Built by | KAT miner / pool (`CreateNewTemplate`) | Bitcoin pool |
| Pays | KAT subsidy (12.375 KAT) + KAT fees | BTC subsidy + BTC fees |
| scriptSig | BIP34 height push + witness commitment + pool tag — **unchanged**. No AuxPoW data. | Carries the merged-mining commitment (§5.2). |
| First output | KAT payout | BTC payout |

The pool plug note (`~/workspace/kat-pool/src/pool-core.js:226-230`) says the AuxPoW
data goes in "the coinbase scriptSig … between the extranonce and the tag". That is
the **parent** coinbase, not the KAT coinbase. The KAT coinbase scriptSig gains
nothing. The KAT pool's `buildCoinbase` does not gain an `auxMerkle` field; instead
the pool gains a create/submit auxpow flow (§4.6) and, for permissionless blocks, a
dummy-parent step (§5.4).

### 5.2 Parent coinbase scriptSig layout (normative)

Bytes, in order (Namecoin `auxpow.cpp:132-251` — the validator reads exactly this):

```
[ ... arbitrary prefix: extranonce, etc. ... ]
0xfa 0xbe 0x6d 0x6d          4 bytes — merged-mining header ("mm")
<chain merkle root>         32 bytes — SHA-256d root, byte-reversed (little-endian)
<size>                      4 bytes LE — number of leaves = 1 << merkleHeight
<nonce>                     4 bytes LE — coinbase nonce for the expected-index LCG
[ ... arbitrary suffix ... ]
```

- The chain merkle root is the root of a Merkle tree whose leaves are the header
  hashes of every aux chain merged-mined in this parent block. KAT's leaf is at
  index `getExpectedIndex(nonce, 19265, merkleHeight)` (§3.2 rule 8).
- The marker must appear **exactly once** and **immediately before** the root
  (§3.2 rule 6). Legacy parents without the marker are accepted only if the root
  starts within the first 20 bytes of the scriptSig.
- `size` must equal `1 << merkleHeight`; `merkleHeight` is `vChainMerkleBranch.size()`,
  capped at 30 (§3.2 rules 2, 7).

### 5.3 Full AuxPoW block, wire layout

```
KAT block (as sent in a "block" P2P message / stored on disk):
  version          4 bytes   0x4B410104
  prev block hash  32 bytes
  merkle root      32 bytes  (of KAT txs)
  timestamp        4 bytes
  bits             4 bytes   (KAT target — DigiShield, §6)
  nonce            4 bytes   (KAT header nonce — NOT mined to meet the target)
  --- auxpow (present iff bit 8 of version set — always, on KAT) ---
  parent coinbase tx            (with witness; hashBlock field zeroed on write)
  coinbase merkle branch        (varint count + hashes; links coinbase -> parent root)
  chain merkle branch           (varint count + hashes; links KAT header -> chain root)
  chain index                   (varint; must equal getExpectedIndex)
  parent block header           (80 bytes: version, prev, merkle root, time, bits, nonce)
  --- transactions ---
  tx count         varint
  txs...
```

The KAT header nonce is free: the PoW is done on the **parent** header's nonce
(and the parent coinbase's extranonce/nonce). The KAT header nonce may be used as
extra search space by the miner, but it is not what satisfies the target.

### 5.4 Dummy auxpow (permissionless mining)

For a block mined without a Bitcoin parent (pool fallback, regtest, solo mining):

- Build the minimal auxpow via `CAuxPow::createAuxPow` / `initAuxPow` (Namecoin
  `auxpow.cpp:343-435`): fake parent coinbase whose scriptSig is the aux header
  hash + `0x01` + 7 zero bytes; empty merkle branches; chain index 0; fake parent
  block with that coinbase as its only tx.
- Mine the **dummy parent header** (`miningHeader.nNonce++` until
  `CheckProofOfWork(miningHeader.GetHash(), nBits)` passes — Namecoin
  `GenerateBlock`, §4.4). The work is identical to mining the KAT header directly:
  same hash function, same target, same expected time. The only cost is the auxpow
  bytes in the block (~200 bytes for the minimal form).
- The dummy parent's version is `1` (chain ID `0`), so the strict parent chain-ID
  check (§2.3) passes.
- A KAT node **cannot distinguish** a dummy parent from a real Bitcoin parent from
  the block alone (see §8, open question Q2 — the cadence question).

## 6. Interaction with DigiShield difficulty

**Short answer: AuxPoW does not change the retarget. It changes which hash is
checked against the target.**

### 6.1 What stays exactly as it is

- `GetNextWorkRequired` (`src/pow.cpp:14-45`) and `CalculateNextWorkRequired`
  (`src/pow.cpp:47-97`): per-block DigiShield retarget from the last solve time,
  amplitude filter 1/8, clamps −25%/+50% (`nMinTimespan`/`nMaxTimespan`,
  `src/pow.cpp:68-77`), divide-first-then-multiply. All inputs are the **aux
  header's** `nBits` and `nTime` — AuxPoW moves neither.
- `PermittedDifficultyTransition` (`src/pow.cpp:99-130`): the validation-side step
  check. Unchanged.
- `ContextualCheckBlockHeader` (`src/validation.cpp:4223-4231`): the `nBits ==
  GetNextWorkRequired(...)` check. Unchanged.
- `nPowTargetSpacing = nPowTargetTimespan = 150` (2.5 min),
  `DifficultyAdjustmentInterval() == 1` (`src/kernel/chainparams.cpp:118-121`).
  Unchanged.
- Chainwork accounting: `nChainWork` accumulates from `nBits` (expected work per
  block), not from who mined it. A merged block and a permissionless block at the
  same `nBits` contribute the same chainwork. Fork choice is unaffected by AuxPoW.

### 6.2 What changes, and only there

- `CheckBlockHeader` (`src/validation.cpp:3973-3980`) and the parallel PoW pre-check
  (`src/validation.cpp:4170`): the hash fed to `CheckProofOfWork` becomes the
  **parent** block hash for AuxPoW blocks (§3.3). The target it is compared against
  is still the aux header's `nBits` — i.e. the KAT difficulty, not Bitcoin's.
  (A merged miner must meet the *KAT* target on the parent header; the parent
  header usually also meets the *Bitcoin* target because it is a real Bitcoin block,
  but KAT does not check that and cannot — it has no Bitcoin chain.)
- `fPowAllowMinDifficultyBlocks`: `false` on mainnet, `true` on test chains
  (inherited upstream rule). The min-difficulty escape in `GetNextWorkRequired`
  (`src/pow.cpp:29-35`) is evaluated on the **aux** header's timestamp, unchanged.

### 6.3 Timing attacks — no new hole, one note

- AuxPoW does not touch block timestamps. The retarget still reads the aux header's
  `nTime`, which is set by the aux miner — a merged miner could lie about it exactly
  as a permissionless miner could today. The existing defences still apply:
  `enforce_BIP94 = true` from genesis (`src/kernel/chainparams.cpp:121`),
  median-time-past ordering, and the DigiShield amplitude filter + clamps.
- The parent header's timestamp is **never** used in the retarget and is not
  validated against the aux header's time. A parent from hours ago is fine as long
  as its hash meets the target — the parent is just a PoW vehicle. (A pool should
  still use a fresh parent, because a stale parent risks the parent being reorged
  out of Bitcoin — but that is the pool's problem, not KAT consensus.)
- The known DigiShield finding stands unchanged: a 1000× rental burst that exits
  stalls the chain ~3.5 days (STEP2-NOTES.md). AuxPoW does not fix that and does not
  worsen it — the stall is a property of the retarget + rental exit, and merged
  mining only helps insofar as real Bitcoin hashrate is actually merge-mining (see
  §8, risk R1).

## 7. Test plan

Prove it on regtest before it touches testnet. Every scenario below is a
**regtest** scenario (KAT regtest node + BTC regtest node, both already on the rig:
KAT RPC 19446, BTC RPC 18443). No test mines on any live chain.

### 7.1 Unit tests (new `src/test/auxpow_tests.cpp`, ported from Namecoin's)

Port Namecoin's `src/test/auxpow_tests.cpp` and adapt constants (chain ID 0x4B41,
start height 0). Minimum coverage:

| Test | What it proves |
|---|---|
| `version_helpers` | `GetChainId(0x4B410104) == 0x4B41`; `IsAuxpow()` true iff bit 8; `GetBaseVersion() == 4`; `SetChainId` round-trip. |
| `expected_index_deterministic` | `getExpectedIndex` is deterministic and in `[0, 2^h)` for a spread of (nonce, height); two chain IDs give different slots for the same nonce (collision resistance of the slot). |
| `check_valid` | A hand-built valid auxpow (real parent coinbase + branches) passes `check()`. |
| `check_parent_chain_id` | Parent header with version chain ID `0x4B41` → `check()` false. |
| `check_branch_too_long` | Chain branch of 31 entries → false. |
| `check_wrong_root` | Chain merkle root not in parent coinbase → false. |
| `check_wrong_parent_root` | Coinbase branch resolving to the wrong parent root → false. |
| `check_mm_header` | Two `0xfabe6d6d` markers → false; marker not immediately before root → false; root past byte 20 with no marker → false. |
| `check_size_nonce` | `nSize != 1 << height` → false; `nChainIndex != getExpectedIndex` → false. |
| `serialise_roundtrip` | `CAuxPow` serialise → deserialise is byte-identical, including the zeroed `hashBlock` field. |
| `create_init_auxpow` | `createAuxPow`/`initAuxPow` produce a valid minimal auxpow that passes `check()` against its own header. |
| `pow_on_parent` | `CheckProofOfWork` passes on a mined parent hash and fails on the aux header hash at the same `nBits` (the point of AuxPoW). |

### 7.2 Functional regtest scenarios (new `test/functional/feature_auxpow.py`)

Setup: KAT regtest node (AuxPoW active from height 0) + BTC regtest node as parent.
The KAT node is started with `-regtest`; the BTC node likewise. No changes to the
BTC node (it never knows about KAT).

| # | Scenario | Expected |
|---|---|---|
| F1 | `generatetoaddress` mines 10 blocks (dummy auxpow path, §4.4). | 10 blocks accepted; every block has auxpow flag set and chain ID `0x4B41` in version; `getblockheader` shows version `0x4B410104`. |
| F2 | `createauxblock` → build a real merged block: hand the aux hash to the BTC regtest node, mine a BTC block whose coinbase commits it (test helper builds the parent coinbase with mm header + root), `submitauxblock`. | Block accepted; `getblock` shows it on the KAT tip; parent hash meets KAT target. |
| F3 | **Negative — no auxpow**: craft a block with the auxpow flag clear (version `0x00000004`) and valid PoW on its own header; submit via `submitblock`. | Rejected `bad-auxpow`. |
| F4 | **Negative — wrong chain ID**: block with chain ID `0x0001` (Namecoin's) in version, otherwise valid auxpow. | Rejected (chain ID mismatch — the `check()` call is made with `nChainId = 0x4B41`; also the header version fails the strict version check). |
| F5 | **Negative — parent is a KAT block**: parent header version carries `0x4B41`. | Rejected `bad-auxpow-parent-chain-id`. |
| F6 | **Negative — bad merkle root**: chain root in parent coinbase does not match the aux header hash. | Rejected `bad-auxpow-chain-merkle`. |
| F7 | **Negative — wrong index**: `nChainIndex` ≠ `getExpectedIndex(nonce, 19265, height)`. | Rejected `bad-auxpow-chain-merkle`. |
| F8 | **Negative — parent hash misses target**: parent header mined to Bitcoin-regtest difficulty but not to the (harder) KAT target. | Rejected `high-hash`. |
| F9 | **Negative — unknown submit**: `submitauxblock` with a hash never issued by `createauxblock`. | RPC error `block hash unknown`. |
| F10 | **Reorg**: mine a competing fork of 3 AuxPoW blocks on top of an older tip; the heavier fork wins. | Reorg succeeds; the losing fork's blocks are invalidated, no auxpow state leaks across the reorg. |
| F11 | **DigiShield still works**: mine blocks with manipulated timestamps across a merged/permissionless mix; verify `nBits` follows the DigiShield step bounds (`PermittedDifficultyTransition`) on every block. | All `nBits` transitions within −25%/+50%. |
| F12 | **ord indexes an AuxPoW block**: inscribe on a block mined via F1/F2; confirm the ord index returns the inscription. | Ordinal/Rune indexing unaffected by auxpow bytes. |
| F13 | **Headers-first sync**: fresh node syncs headers-only from a peer, then fetches full blocks. | Headers (80 bytes, no auxpow) sync; full blocks validate on arrival. |
| F14 | **Pool loop**: KAT pool (stratum) mines 5 blocks against the regtest node via `createauxblock` + dummy parent, submits, payouts settle. | Pool end-to-end green on AuxPoW blocks (pool-core.js plug replaced by the real flow). |

### 7.3 What the tests must NOT do

- No test mines on testnet/mainnet or against Bitcoin mainnet. The "real parent" in
  F2 is a **BTC regtest** block.
- No test assumes a Bitcoin pool exists. F2's parent is built by the test helper.
- The negative tests (F3–F9) are as important as the positive ones: a merged-mining
  implementation that accepts a bad auxpow is worse than no merged mining.

## 8. Risks and open questions

### 8.1 Risks (stated plainly)

| # | Risk | Why it matters |
|---|---|---|
| R1 | **Pool adoption is the gating unknown.** The code makes KAT merge-mineable; it cannot make anyone merge-mine it. | Until a Bitcoin pool opts in, every block is a dummy-auxpow block — i.e. exactly as secure as pure PoW today. Merged mining adds zero security before adoption. Design assumes zero support at launch (DESIGN.md §6.2). |
| R2 | **Borrowed hashrate is not borrowed honesty.** A >50% Bitcoin-hashpower coalition could attack KAT for free; if only one or two pools merge-mine, those pools *are* KAT's security. | Same caveat as Namecoin/Dogecoin. The cadence hedge (permissionless share) limits the damage but does not remove it. |
| R3 | **Light-client PoW check breaks.** Today a header-only client checks `header hash ≤ target`. For AuxPoW blocks the header hash is *not* supposed to meet the target — the parent hash does. | Any SPV/Neutrino code that checks header PoW the old way will reject every KAT block. The KAT wallet's header validation must be taught the AuxPoW rule (§8.2 Q4) before mainnet; until then it must not claim header validation. |
| R4 | **Bigger blocks, slower sync.** Every block carries a parent coinbase tx + two merkle branches (~200–600 bytes typical; more if the parent coinbase is large). | At 150 s spacing that is ~0.5–1 MB/day extra — negligible for full nodes, but it is a wire/storage cost that pure-PoW blocks do not pay. |
| R5 | **Consensus-critical port.** `CAuxPow::check` is 8 rules; a missed rule is a consensus bug (accepting invalid blocks) or a chain split (rejecting valid ones). | Mitigation: port verbatim (§3), the unit-test matrix (§7.1), the negative functional tests (F3–F9), and the third-party audit gate before mainnet. |
| R6 | **AuxPoW data is not counted in block weight — verify.** (Namecoin excludes auxpow from weight; this was *not* verified against Namecoin's `GetBlockWeight` during this design pass.) | If the port counts auxpow toward the 4,000,000 WU limit, large parent coinbases could crowd out KAT transactions; if it excludes it, the limit needs a separate cap. Must be verified against Namecoin's code during implementation, not assumed. |

### 8.2 Open questions — need DeWayn's call (do NOT invent answers)

- **Q1. Parent network mapping.** Which Bitcoin network is the parent for each KAT
  network? Presumed: KAT mainnet ← Bitcoin mainnet; KAT testnet ← Bitcoin testnet;
  KAT regtest ← Bitcoin regtest; KAT signet ← Bitcoin signet. The testnet4 case
  (Bitcoin testnet3 vs testnet4) is undecided. This is a convention for pools/docs,
  not a consensus rule (the node never checks which Bitcoin network the parent came
  from), but it must be written down before pools integrate.
- **Q2. Real vs dummy parents and the 1:1:1 cadence — DECIDED 2026-12-01 ~08:02 EST: option (a) pool-side convention.** DeWayn picked "Pool-side convention — simplest, unenforceable". The 1:1:1 cadence is a pool-side convention, not a consensus rule; it is not enforced by the node. A KAT-only node **cannot**
  distinguish a real Bitcoin parent from a dummy parent from the block alone — the
  validation is identical. Decisions.md Q20 sets the cadence at 1:1:1
  merged/permissionless/index (Fractal model), but no mechanism in this design
  enforces it. Options: (a) cadence as a pool-side convention, not consensus —
  simplest, but unenforceable; (b) require the parent block to be a known Bitcoin
  main-chain block, verified against checkpointed Bitcoin headers — heavy, needs a
  Bitcoin header chain on KAT nodes; (c) drop the cadence ratio as a consensus rule
  and keep it as a monitoring target. **Needs a decision before the cadence rule is
  written; it does not block AuxPoW itself.**
- **Q3. Legacy `getauxblock` alias?** This design ships only
  `createauxblock`/`submitauxblock`. If a specific pool's software only speaks the
  old single-call `getauxblock`, an alias is a small addition — but it should be
  added for a named pool, not speculatively.
- **Q4. Wallet header validation.** How should the KAT wallet (Neutrino/SPV) treat
  AuxPoW headers — verify the parent hash (needs the auxpow data, i.e. full blocks
  for PoW checks), or trust header-chain work as SPV does today? The honest answer
  affects what the wallet may claim about validation. Needs a wallet-design decision;
  the node design does not depend on it.
- **Q5. `getblock` auxpow field.** Should `getblock` (verbosity 2) expose the auxpow
  hex for explorers/indexers? Namecoin does not by default. Optional; decide when
  the explorer needs it.
- **Q6. Pool stratum extension.** The `mining.notify` aux-parent-data extension
  (pool plug note item 4) is pool work with its own design; the node side is
  complete once §4 lands. The pool's stratum design should be written before the
  pool is pointed at a Bitcoin parent.

## Appendix A — Implementation map (files to create / modify)

| File | Action |
|---|---|
| `src/primitives/pureheader.h` | NEW — port of Namecoin's (CPureBlockHeader + version helpers). |
| `src/auxpow.h`, `src/auxpow.cpp` | NEW — port of Namecoin's `CAuxPow` (check, getExpectedIndex, CheckMerkleBranch, createAuxPow, initAuxPow). Constants: chain ID 0x4B41. |
| `src/primitives/block.h` | MODIFY — `CBlockHeader : public CPureBlockHeader` + `auxpow` member + conditional serialisation (§3.1). |
| `src/primitives/block.cpp` | MODIFY — `SetAuxpow` implementation. |
| `src/validation.cpp` | MODIFY — `CheckBlockHeader` (§3.3), `CheckBlock` parallel PoW pre-check (`:4170`), `bad-auxpow*` reject reasons (§3.5). No change to `ContextualCheckBlockHeader` nBits check. |
| `src/rpc/auxpow_miner.h`, `src/rpc/auxpow_miner.cpp` | NEW — port of Namecoin's `AuxpowMiner` (getCurrentBlock, createAuxBlock, submitAuxBlock, auxMiningCheck). |
| `src/rpc/mining.cpp` | MODIFY — register `createauxblock`/`submitauxblock`; `GenerateBlock` uses `initAuxPow` (§4.4). |
| `src/versionbits.cpp` | MODIFY — `ComputeBlockVersion` returns the AuxPoW version (§4.5). |
| `src/node/miner.cpp` | CHECK — template creation must flow through the overridden `ComputeBlockVersion` (no separate version logic). |
| `src/test/auxpow_tests.cpp` | NEW — §7.1 matrix. |
| `test/functional/feature_auxpow.py` | NEW — §7.2 scenarios F1–F14. |
| `src/consensus/params.h`, `src/kernel/chainparams.cpp` | NO CHANGE — hook already in place (§2.1). |
| `src/pow.cpp`, `src/pow.h` | NO CHANGE — DigiShield untouched (§6). |

## Appendix B — Sources

- KAT fork, current tree: `~/workspace/rtbnxh-chain/build/core/` (8-file diff vs
  Core v29.0 — `~/workspace/security-remediation/kat-core-fork-package/CORE-DIFF.patch`).
  Cited files/lines in this doc are from that tree as of 2026-12-01.
- `~/workspace/rtbnxh-chain/decisions.md` (merged mining DAY ONE, 2026-11-30;
  cadence 1:1:1, Q20).
- `~/workspace/rtbnxh-chain/DESIGN.md` §4.2 (Option B), §6 (anchoring), §7 (wallet).
- `~/workspace/rtbnxh-chain/PHASE2-PLAN.md` Step 7 (exit criterion resolved by this doc).
- `~/workspace/kat-pool/src/pool-core.js:222-234` (MERGED_MINING_PLUG — pool-side expectations; §5.1 corrects item 2).
- Namecoin Core, master (fetched 2026-12-01): `src/auxpow.h`, `src/auxpow.cpp`,
  `src/primitives/pureheader.h`, `src/primitives/block.h`,
  `src/rpc/auxpow_miner.cpp`, `src/rpc/mining.cpp` (`GenerateBlock`),
  `src/kernel/chainparams.cpp` (chain ID `0x0001`, start height 19200, strict on mainnet).
- Dogecoin discussion #2265 (BIP 9 vs AuxPoW; Namecoin hard-fork plan: auxpow-only
  blocks + chain ID to nonce) and Namecoin issue #384 ("Fixing versionbits"; domob:
  make every block auxpow, as Xaya did).
- Bitcoin Wiki, "Merged mining specification" (wire layout: auxpow between nonce
  and tx count; `0xfa 0xbe 0x6d 0x6d` marker).
- Precedents: Namecoin (first, AuxPoW from block 19,200, 11 Oct 2011, chain ID 1);
  Dogecoin (AuxPoW on every block since 371,337, Sept 2014, chain ID 98 / `0x0062`,
  parent Litecoin).

---
*End of design. Next step is implementation (Step 7 build) — gated on DeWayn's review
of this document and answers to §8.2 Q1–Q6. No source files were modified to write it.*
