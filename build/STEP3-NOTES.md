# Phase 2 Step 3 — ord fork for KAT: notes

Date: 2026-11-30. Status: **DONE — all exit criteria met on private regtest.**
Binary: `build/ord/target/release/ord`, `ord 0.29.1` (release build).
Fork base: ord 0.29.1, commit `d2ff0a789033e3d784048a23e856f15c54e88806` (verified on clone).
Node: Step 2 forked Core v29.0, `build/core/build/bin/bitcoind`.

## 1. What changed

### ord fork — 10 files, +251/−27 vs pinned 0.29.1 (`git diff --stat` in `build/ord`)

| File | Change |
|---|---|
| `src/chain.rs` | New `Chain::Kat` variant (`--chain kat`, `"kat"`). Maps to `Network::Regtest` / `KnownHrp::Regtest` (see §2). Default RPC port **19443**. `first_inscription_height` 0, `jubilee_height` 0, no content-size limit, data dir `kat`. Embedded KAT regtest genesis block (verified hash, see §4). New helpers `halving_interval()` (840,000), `rune_minimum_at_height()`, `rune_unlock_height()`. Unit tests: `from_str`, `kat_regtest_genesis_block`, `kat_rune_minimum_at_height`. |
| `crates/ordinals/src/rune.rs` | `minimum_at_height` / `unlock_height` generalized into `minimum_at_height_with(first_rune_height, halving_interval, height)` / `unlock_height_with(...)`; the `Network` versions now delegate with Bitcoin's values, so Bitcoin behavior is unchanged. `UNLOCK_INTERVAL` const is now `#[cfg(test)]` only (tests still use it). |
| `src/settings.rs` | RPC chain check accepts KAT node reporting `"regtest"` when ord chain is `kat`, **plus a genesis-hash guard**: fetches block 0 and compares to `Chain::Kat.genesis_block()` — a plain Bitcoin regtest node is rejected. |
| `src/index.rs` | Seeds **RTBNXH•GENESIS** at index creation (mirrors mainnet UNCOMMON•GOODS seeding): Rune(1791491535225194288), id 1:0, number 0, spacers 32, symbol ¤, terms amount 1 / cap u128::MAX / height [0, 840,000), turbo true, divisibility 0, premine 0. `minimum_rune_for_next_block` now uses `chain.rune_minimum_at_height()`. |
| `src/index/updater.rs` | Rune minimum passed to the updater now uses `chain.rune_minimum_at_height()`. |
| `src/wallet.rs` | `is_above_minimum_at_height` uses `chain.rune_minimum_at_height()`. |
| `src/subcommand/wallet/batch_command.rs` | Etch validation uses `chain.first_rune_height()` and `chain.rune_minimum_at_height()`. |
| `src/subcommand/server.rs` | Rune unlock display uses `chain.rune_unlock_height()`. |
| `src/subcommand/wallet/inscriptions.rs` | Explorer URL arm for Kat (`http://localhost/inscription/`, same as regtest). |
| `src/wallet/batch/plan.rs` | `backup_recovery_key`: `internal: Some(false)` → `internal: None` (see §3, Core 29 quirk). Only place in ord that imports a descriptor with a label. |

### Core fork — 1 file changed in Step 3 (rest of the Core diff is Step 2's 8-file fork)

`src/kernel/chainparams.cpp`, **regtest section only**: regtest now uses
Bitcoin's regtest address format instead of the KAT prefixes, so
rust-bitcoin can represent regtest addresses at all:

- base58: P2PKH 109→**111**, P2SH 198→**196**, WIF 241→**239**
- xpub `0x0a4b4156`→`0x043587cf`, xprv `0x0a4b4157`→`0x04358394`
- bech32 HRP `"krt"`→**`"bcrt"`**

Mainnet/test/testnet4/signet untouched (keep `kat`/`tkat`, K prefixes).
Genesis block hash **unchanged**: `52244effc0295b498697a67ca9fae4d9834f5100933cef4c43a66499a08ccce4`
(verified after rebuild: same hash, new addresses `bcrt1q…`/`bcrt1p…`, block mined OK).

## 2. Why `Chain::Kat` maps to Bitcoin regtest (the key design finding)

rust-bitcoin 0.32.102 has a **closed** `Network` enum and a **closed**
`KnownHrp` (Mainnet/Testnets/Regtest only). There is no way to add a
custom network or a `kat`/`krt` HRP without patching/vendoring the bitcoin
crate. Consequences, all verified by reading the pinned sources:

- A `krt1…`/`kat1…` address cannot be parsed or constructed by ord
  (`Address::from_str`, `Address::p2wpkh`/`p2tr` all require `KnownHrp`).
- The KAT node reports RPC chain string `"regtest"`, so ord's chain check
  already had a mapping path — extended here with the genesis-hash guard.
- The regtest address change (§1) is the matching node-side move: KAT
  regtest uses Bitcoin regtest address format. This is standard practice
  for a dev network (Fractal does the same). **KAT mainnet `kat1`
  addresses still need mainnet ord support — a later step** (see §6).
- Sat-index math (`Epoch::STARTING_SATS`, 50 BTC subsidy, halving 210,000)
  assumes Bitcoin supply; see §3 for what that broke.

## 3. Problems found during verification (all resolved in Step 3 except where noted)

### 3a. Sat index panics on KAT supply — sat index is OFF for KAT (expected, recorded)
First server run used `--index-sats` and panicked in
`index_transaction_sats` (`src/index/updater.rs:779`, "insufficient inputs
for transaction outputs"). Cause: block 1's coinbase is 210,012.5 KAT
(12.5 + 210,000 premine); the sat index mints only Bitcoin's 50 BTC of new
sats per block, so it runs out of input sat ranges assigning that coinbase's
outputs. Fix applied: run **without `--index-sats`** (inscriptions and runes
do not need it); server then indexed all 131 blocks cleanly. The plan
already said sat index is off by default — this confirms it is *required* to
be off. Parameterizing `Epoch` (subsidy schedule / `STARTING_SATS` /
halving interval) for KAT is a **later step** (see §6). Sat-specific
features (`ord wallet sats`, sat rarity/epochs) are unavailable on KAT
until then. Cosmetic: the server clock SVG (`src/templates/clock.rs`)
also uses `SUBSIDY_HALVING_INTERVAL` / Bitcoin epochs for its hands —
minute hand rotates per 210,000 blocks instead of 840,000. Cosmetic only.

### 3b. Core 29 `importdescriptors` rejects `internal:false` + label
`ord wallet batch` (and inscribe) failed with `commit tx recovery key
import failed`. Root cause, reproduced directly against the node: Core 29's
`ProcessImportDescriptor` holds `internal` in a `std::optional<bool>` and
checks `if (internal && data.exists("label"))` — the optional is true
whenever the field is *present*, even when false. So `"internal": false`
+ a label is rejected with "Internal addresses should not have a label".
Verified: omitting `internal` (label kept) → `success: true`. Fix: ord now
omits the field (`internal: None`); Core defaults it to false. This is an
ord-vs-Core-29 incompatibility, **not** a KAT-fork bug — it would fail
identically against stock Core 29. The brief's Core-30 caveat is related:
ord 0.29.1 was developed against newer Core; the fork base stays v29.0 and
this one-line ord adaptation keeps it working.

### 3c. Batch terms validation (test setup, not a code bug)
First batch failed validation: `terms.height.start` (0) must be greater
than the reveal height (~116). Seeded genesis terms may start at 0, but a
user-etched rune's mint window must start in the future. Test batch changed
to `height: [120, 840000]`. No code change.

### 3d. Mining helper must anchor mocktime to the chain tip
`mine.sh` originally anchored mocktime to wall-clock time; after the first
110 blocks the tip was ~4.6h ahead, so new blocks failed with
`time-too-new`. Rewritten: mocktime starts from the tip block's timestamp,
+150s per block (KAT 2.5-minute target, DigiShield pacing from Step 2).

## 4. Build results

- `cargo check`: exit 0. Remaining warnings are pre-existing upstream
  (redundant `homepage` in `update-contributors`, unused `tempfile` dep).
- Unit tests: `cargo test --lib chain::` — **3 passed** (incl. the two new
  Kat tests). `cargo test -p ordinals rune::` — **15 passed**.
- `cargo build --release` (CARGO_BUILD_JOBS=2): exit 0, 12m14s first build,
  2m55s rebuild after the plan.rs fix. Binary `build/ord/target/release/ord`
  (32,893,800 bytes), `ord 0.29.1`.
- Two test-assertion corrections made while writing the tests (both caught
  by the tests, both fixed before the release build): `Rune::UNLOCKED` is
  **12**, not 13 (13-letter names are etchable from height 0; the minimum
  descends one letter per 70,000 blocks); `Rune::from_str` rejects `•`
  (spacers belong to `SpacedRune`, not `Rune`).
- Verified rune values (bijective base-26 minus one, confirmed against
  ord's own UNCOMMON•GOODS value 2055900680524219742):
  - **RTBNXH•GENESIS = Rune(1791491535225194288)**, spacers 32, 13 letters.
    Unlock height 0; above the height-0 minimum, so it *could* be etched
    normally — it is seeded anyway, mirroring mainnet.
  - **KILLAH•AUDIO•TOOLS = Rune(19061366328962263929758)**, 16 letters,
    etchable at any height. KAT minimum at height 0 is `ZZZTMGXWFSYU`
    (12 letters); at 70,000 `ZZZTMGXWFSZ`; at 840,000 `Rune(0)`.

## 5. Regtest verification (private only)

Setup: node datadir `build/regtest-ord-node`, ord datadir
`build/regtest-ord-data`, P2P 19444 / RPC 19443, `-txindex=1 -listen=0
-dnsseed=0 -fallbackfee=0.00001`. ord flags: `--chain kat
--bitcoin-rpc-url 127.0.0.1:19443 --cookie-file
build/regtest-ord-node/regtest/.cookie --index-runes` (no `--index-sats`,
see §3a). Server on `--http-port 18080`; wallet commands used
`ORD_SERVER_URL=http://127.0.0.1:18080` (ord has no `--server-url` flag;
wallet reads need the running server, and the server holds the index DB
lock, so `ord runes` / `ord index info` cannot run concurrently — reads
go through the HTTP API). Mining via `build/regtest-ord/mine.sh`
(tip-anchored mocktime, +150s/block). Test wallet "ord" (mnemonic in
`build/regtest-ord/wallet-create.json` — regtest-only test wallet).

Sequence and evidence:

1. Node booted, genesis `52244eff…` (matches Step 2), height 0.
2. `ord wallet create` → wallet `ord` in Core. `wallet receive` →
   `bcrt1p983rgf25k9sf55paq07zcf8pplj5d94mnws5rv3ehrxndn97sdtqtc0a6q`.
3. Mined 110 blocks → height 110. Wallet balance 21,012,500,000,000 sats
   = 210,125 KAT spendable (block 1: 210,012.5 + 9×12.5 mature; the other
   100 coinbases immature at that point — arithmetic checks out).
4. Server indexed to 110. `/runes` listed **RTBNXH•GENESIS**; `/rune/1:0`
   read back: number 0, id 1:0, etching block 1 tx 0, mint [0, 840000),
   amount 1 ¤, cap 340282366920938463463374607431768211455 (u128::MAX),
   mints 0, supply 0, premine 0, divisibility 0, symbol ¤, turbo true,
   etching txid all zeros. **Genesis rune: etched (seeded) and readable. ✓**
5. Batch `build/regtest-ord/etch-kat.yaml` (etch KILLAH•AUDIO•TOOLS,
   supply 1,000,000, premine 0, divisibility 0, symbol K, turbo, terms
   amount 1000 / cap 1000 / height [120, 840000]; inscribe
   `hello-kat.txt`): commit
   `9081c646567ba8b28754fba5b67bdf51f5ea990f9ed79db93dd89b451e9d17ad`
   (8 confirmations), reveal
   `0bb85ac522c327565b581633986d3b4778583c0454436427ff4446101d569d58`,
   inscription `0bb85ac5…d58i0`, total fees 388 sats.
6. Mined to height 129. `/rune/KILLAH•AUDIO•TOOLS`: number 1, id **127:1**,
   etching block 127 tx 1, mint [120, 840000), amount 1000 K, cap 1000,
   mints 0→1 after mint, supply 0→1000 K, premine 0, divisibility 0,
   symbol K, turbo true. **Etched rune: readable. ✓**
7. `/content/0bb85ac5…d58i0` byte-compared against
   `build/regtest-ord/hello-kat.txt` — **identical (194 bytes)**.
   `wallet inscriptions` lists it (postage 10,000 sats).
   **Inscription: created and readable. ✓**
8. `wallet mint --rune KILLAH•AUDIO•TOOLS` → mint tx
   `2c6681e86fe0479ce78f4e375eb1353f7498b582097dfa760ca455e102377db1`
   (pile 1000 K, 2 confirmations). `wallet balance`:
   `"runes": {"KILLAH•AUDIO•TOOLS": "1000"}`, total 21,038,749,999,441
   sats. **Mint works; balances track. ✓**
9. Server restarted with the final (post-fix) binary on the existing
   index: height 131, both runes listed, `/content` still matches,
   wallet balance still shows 1000 KILLAH•AUDIO•TOOLS.
10. Shutdown: ord server stopped, node stopped (`Bitcoin Core stopping`).
    Verified 0 `ord` processes and the regtest-ord-node bitcoind gone.
    (Two unrelated bitcoinds remain running — `kat-wallet` regtest and
    `regtest-wallet-kat` — not started by Step 3, left alone.)

**Nothing was pushed to GitHub.** The ord diff (10 files) and the Core
regtest-address change are uncommitted working-tree changes for the parent
to record and push. No process left running. All coins are regtest-only.

## 6. Decisions needed in later steps (not Step 3)

- **Sat index for KAT**: parameterize `Epoch` (subsidy schedule,
  `STARTING_SATS`, halving interval 840,000, starting subsidy 12.5 KAT,
  premine handling) so `--index-sats` works. Until then sat index stays
  off and sat features are unavailable. (Step 4+; touches consensus-adjacent
  math — do not rush it.)
- **KAT mainnet ord support**: `kat1` bech32 addresses and K-prefixed
  base58/xpub cannot be represented in rust-bitcoin 0.32. Options when
  mainnet matters: patch/vendor the bitcoin crate, or wait for an upstream
  that supports custom networks. Regtest is unaffected.
- **Server clock SVG**: minute hand assumes Bitcoin's 210,000-block
  halving interval (cosmetic).
- **Q29 subsidy fix is still pending and separate**: MAX_MONEY 21,000,000
  KAT total, premine inside it, starting subsidy 12.375 KAT — to be applied
  AFTER Step 3 (per brief), with a rebuild + re-verification. This Step 3
  ran against the Step 2 code (12.5 KAT start, 21.21M max).
- **`ord wallet receive` needs a running server** (`ORD_SERVER_URL` env;
  no `--server-url` flag) and other wallet commands fail with a DB-lock
  error while a batch is in flight — operational notes for Step 4's wallet
  work, not code defects.
