# KAT Core fork — file manifest

Package date: 2026-11-30. Fork: Killah•Audio•Tools (KAT), ticker KAT.
Upstream base: Bitcoin Core **v29.0**, commit
`f490f5562d4b20857ef8d042c050763795fd43da` (tag object
`be613e616f499adaf841042de54bdc8e5e885328`; verified by
`git ls-remote https://github.com/bitcoin/bitcoin.git 'refs/tags/v29.0^{}'`,
2026-11-30 — see `PINS.md`).

The fork is a clean diff on top of that commit: **8 files, +384 / −2897**
(the bulk is 2,547 deleted Bitcoin seed lines in `src/chainparamsseeds.h`).
The exact diff is `CORE-DIFF.patch` in this package. It was generated from
the local checkout with:

```
git -C ~/workspace/rtbnxh-chain/build/core diff \
  f490f5562d4b20857ef8d042c050763795fd43da -- <the 8 files below>
```

## Apply-check result

**APPLIED CLEANLY.** Verified 2026-11-30 by creating a temporary worktree at
the base commit (`git worktree add /tmp/kat-core-applycheck
f490f5562d4b20857ef8d042c050763795fd43da`), running
`git apply --check CORE-DIFF.patch` (exit 0), then actually applying it:
the resulting `git diff --stat` is identical to the source diff
(8 files, +384/−2897), and every patched file's sha256 matches the real fork
tree (see hashes below). The temp worktree was removed afterwards. The local
fork tree `~/workspace/rtbnxh-chain/build/core/` was not modified.

Patch file: `CORE-DIFF.patch`, 3,635 lines,
sha256 `e576c8202a25db3695d019154a186e7c4897d42e839aa773ce5b5309ccf511d7`.

## Patched files

sha256 values are of the patched (post-diff) files, taken from the fork tree
2026-11-30 and confirmed identical in the apply-check worktree.

| File | + / − | sha256 (patched file) | What it implements |
|---|---|---|---|
| `src/chainparamsbase.cpp` | 5 / 5 | `bfde16b642eb27129055cacbbfa838a7b17f29de96262ec240068c99697c5168` | RPC ports: main **29332**, test **19332**, testnet4 **49332**, signet **39332**, regtest **19443**. |
| `src/chainparamsseeds.h` | 6 / 2547 | `345a49ad932776ab744929d3490c7b86705251686978450002e698557b06f0a7` | Bitcoin seed-node lists removed (4 empty arrays). Seeds regenerate via `contrib/seeds` once seed nodes exist (Q27 deferred — no seed domain yet). |
| `src/consensus/amount.h` | 5 / 0 | `b986496add513ffa1a942838d840343f010eefba2f9162f5beb44962b37b6653` | `MAX_MONEY` = **21,000,000 KAT**. Q29: premine sits *inside* the 21M total. |
| `src/consensus/params.h` | 14 / 0 | `49e670112f27f7b5bd8d837ab03429ffef4194948d75a79d00a452295a47e6d6` | **AuxPoW hook ONLY**: adds `nAuxpowChainId` (0x4B41 `"KA"`), `fStrictChainId = true`, `nAuxPowStartHeight = 0`. **No consensus code reads these fields yet.** AuxPoW validation + `getauxblock` RPC are NOT implemented (Step 7 work). Merged mining is **decided, not implemented**. |
| `src/kernel/chainparams.cpp` | 233 / 250 | `9ebe8732e165cbd7fb4c727437b12988e5e82e416cf6ff3457a26d21449a88a3` | All five networks rewritten for KAT (see below). |
| `src/pow.cpp` | 98 / 90 | `580deebb81dd90b06368fd2dbbca997db020c7e64b460662a0413344f1f2d15f` | **DigiShield per-block retarget** (replaces 2016-block retarget), incl. the divide-first overflow fix (§4 of STEP2-NOTES.md). |
| `src/pow.h` | 4 / 3 | `611584624c5fce30d18993dca91d74470e7ae0a89deb6af0ae80c7d94aa5a3a8` | Comment updated to describe DigiShield. |
| `src/validation.cpp` | 19 / 2 | `6270a19d0d36c067e0554bc9cd381c4905029df6897d16192b7f185d59ab1b66` | `GetBlockSubsidy`: **12.375 KAT** starting subsidy, halving every **840,000** blocks; **premine 210,000 KAT added to the block-1 coinbase only** (block 1 = 210,012.375 KAT). |

## KAT decisions each change implements

| Decision (source) | Code |
|---|---|
| Q1 — chain name **Killah•Audio•Tools**, ticker **KAT** (`decisions.md`, 2026-11-29) | Identity in `chainparams.cpp`: magic bytes `"KAT!"` (main), `"KATt"` (test), `"KAT4"` (testnet4), `"KATr"` (regtest); bech32 HRP `kat` (main), `tkat` (test/testnet4/signet); base58 P2PKH 75 (`'K'`), P2SH 63 (`'k'`), WIF 203; xpub `0x0a4b4154` (`"KAT"`), xprv `0x0a4b4155` (`"KAU"`). |
| Q2 — genesis line: `29/Nov/2026 — Next Hustle since 1997, one man built his own chain, no permission asked.` (`decisions.md`, 2026-11-29) | Genesis coinbase in `chainparams.cpp`. Genesis hash (main/test/testnet4/signet, shared block): `00000000099973128de7aa365e79c0ef1493fd8f1e7ece02b0d7e3ed18f4d878`, nTime 1795937460, nNonce 3940592228, nBits `0x1d00ffff`, merkle `ce616b2af3384345925d6a7ad42f304888da902199000c2ef69a294446d7fa46`. Regtest genesis: `52244effc0295b498697a67ca9fae4d9834f5100933cef4c43a66499a08ccce4` (nTime 1795951860, nonce 0, same merkle). |
| Q3 money + Q29 — **21,000,000 KAT max, premine inside it**; starting subsidy **12.375 KAT**, halving every **840,000** blocks; premine **210,000 KAT (1%)**, slow-drip distribution over years (`decisions.md` Q3/Q29; `Q29-FIX-NOTES.md`) | `amount.h` (MAX_MONEY), `validation.cpp` (GetBlockSubsidy + block-1 premine). Arithmetic: 12.375 × 840,000 × 2 = 20,790,000 emission + 210,000 premine = 21,000,000 exactly. No tail emission. |
| Q4 — **DigiShield** difficulty retarget (`decisions.md`, 2026-11-30) | `pow.cpp` / `pow.h`. Per-block retarget, target may fall at most 25% (difficulty up ~33%) or rise at most 50% (difficulty down ~33%) per block. Block spacing 150s. Includes the divide-first overflow fix found on regtest (STEP2-NOTES.md §4). |
| Merged mining — **DECIDED day one**, overrides DESIGN.md §4.2 Phase-2 recommendation (`decisions.md`, 2026-11-30 ~08:27 EST) | **Hook only** in `params.h` (chain ID 0x4B41, strict chain ID, start height 0). **AuxPoW block validation and the `getauxblock` RPC are NOT implemented.** No BIP9 deployments are active, so the block-version field (bits 16–31) is free for the AuxPoW chain ID. Full implementation is Step 7 work. Do not describe merged mining as working. |
| Q13 — `enforce_BIP94 = true` from genesis (timewarp defence); Q14 — block weight **4,000,000 WU** kept; Q18 — OP_RETURN relay policy = Bitcoin defaults (`decisions.md`, technical defaults) | `chainparams.cpp`. |
| Q5 — Ordinals + Runes **both from the start**; Q17 — genesis rune **RTBNXH•GENESIS** seeded at genesis | **Not in this diff.** These are ord-indexer / etch-time decisions, not Core consensus parameters. No code for them exists in the Core fork. |
| Q19 — checkpoints **every Bitcoin block (~10 min)**, paid from the treasury out of the premine pool (`decisions.md`) | **Not in this diff.** No checkpoint code exists; checkpoints/assumeutxo are empty in `chainparams.cpp`. Treasury BTC gap is open: the premine pool holds KAT, checkpoints need BTC (STEP2-NOTES.md §6 item 4). |

## Other chain parameters in the diff (`chainparams.cpp`)

- Block spacing **150s (2.5 min)**; `nPowTargetTimespan` 150 (one block).
- BIP34/65/66/CSV/Segwit heights = **1**; BIP34Hash null; MinBIP9WarningHeight 0; script-flag exceptions removed.
- **Taproot always-active from genesis** (BIP9 start ALWAYS_ACTIVE, timeout NO_TIMEOUT, min_activation_height 0); TESTDUMMY NEVER_ACTIVE; **no active BIP9 deployments**.
- Checkpoints empty, assumeutxo empty, chainTxData zeros, `nMinimumChainWork` 0, `defaultAssumeValid` 0.
- P2P ports: main **29333**, test **19333**, testnet4 **49333**, signet **39333**, regtest **19444**.
- Premine is **not** in the genesis block (Core's genesis coinbase is unspendable); it is paid in the **block-1 coinbase**. Launch implication recorded in STEP2-NOTES.md §2: DeWayn mines block 1 himself, or a premine output to his confirmed KAT address is added before launch. His on-file address is a BTC Taproot address — confirm his KAT wallet address before sending anything.
- **Signet cannot advance past genesis**: its default challenge is a pay-to-pubkey against the genesis pubkey; the private key was generated ephemerally and discarded. Use regtest/testnet for testing.
- Known as-built quirk (Q29-FIX-NOTES.md §5): the fork's **regtest bech32 HRP is `bcrt`** (Bitcoin Core's default, left in `chainparams.cpp`), not `krt` as the Step 2 notes originally stated. Main is `kat`, test/testnet4/signet are `tkat`. Changing regtest HRP is a separate, undecided change.
- Known DigiShield trade-off (STEP2-NOTES.md §3, simulation `build/tools/digishield_sim.py`): a 1000x hashrate burst that exits stalls the chain ~3.5 days. Inherent to per-block DigiShield (Dogecoin shares it); changing the algorithm (e.g. LWMA) is DeWayn's call, not a fix in this package.
