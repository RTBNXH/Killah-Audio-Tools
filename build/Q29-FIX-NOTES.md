# Q29 subsidy fix — notes (2026-11-30 ~14:30 EST)

Applies DeWayn's Q29 answer (**21M total, premine inside it**) to the fork.
The fix was queued until Step 3 finished; Step 3 is done and verified, so
the fix proceeded. Nothing launched publicly; private regtest only.

## 1. Arithmetic (confirmed before editing)

- Starting subsidy: **12.375 KAT** = 1,237,500,000 satoshis.
- Emission: 12.375 × 840,000 × 2 = **20,790,000 KAT**.
- Premine: **210,000 KAT** (1% of supply), block-1 coinbase only.
- Total: 20,790,000 + 210,000 = **21,000,000 KAT exactly**.
- Block-1 coinbase: 210,000 + 12.375 = **210,012.375 KAT**.
- Blocks 2+ pay 12.375 KAT, halving every 840,000 blocks (unchanged).

## 2. Files changed (all inside the Step 2 8-file diff — no new files)

| File | Change |
|---|---|
| `build/core/src/consensus/amount.h` | `MAX_MONEY` 21,210,000 → **21,000,000** KAT; comment updated (Q29, premine inside total). |
| `build/core/src/validation.cpp` (`GetBlockSubsidy`, ~line 1947) | Starting subsidy `125 * COIN / 10` (12.5 KAT) → **`12375 * COIN / 1000`** (12.375 KAT = 1,237,500,000 sats, exact — no rounding: 12375 × 100,000,000 / 1000). Comments updated; block-1 coinbase figure 210,012.5 → 210,012.375; total 21,210,000 → 21,000,000. The old "OPEN: confirm whether the 21M cap includes the premine" comment is removed — Q29 answered it. |
| `build/core/src/kernel/chainparams.cpp` (~line 101) | Money comment: 12.5 → 12.375 KAT/block. |

Searched the whole `build/core` tree for any other hardcoded 12.5 KAT,
21,210,000, or 210,012.5 subsidy/supply statements — none remain (the only
other "12.5" hits were unrelated vendor files: leveldb, Qt SVGs, xcode).
The ord fork in `build/ord/` was not touched (it does not depend on the
subsidy). Genesis block, halving interval, DigiShield code, and every other
locked decision untouched.

## 3. Build

- Command: `cmake --build build -j2 --target bitcoind bitcoin-cli`
  (from `build/core/`; deps intact — no `/usr` wipe this run).
- Result: **BUILD_EXIT:0** (~12.5 min; the `amount.h` change triggered a
  wide rebuild, 114+ objects, no OOM — ~800 MB–1 GB free throughout).
- Binaries: `build/bin/bitcoind` (14,604,752 bytes), `build/bin/bitcoin-cli`
  (1,226,896 bytes), both rebuilt 2026-11-30 19:28 UTC.
- `bitcoind --version` → `Bitcoin Core daemon version v29.0.0`.

## 4. Regtest verification (private only)

Script: `build/q29-verify.sh`. Fresh datadir `build/regtest-q29/`,
`-listen=0 -dnsseed=0`, private ports (RPC 19453 / P2P 19454 — the wallet
coordinator's regtest node was live on its own ports at the time).
Blocks mined with `setmocktime` pacing (+150s each, DigiShield lesson
from Step 2).

| Check | Result |
|---|---|
| Regtest genesis | `52244effc0295b498697a67ca9fae4d9834f5100933cef4c43a66499a08ccce4` — **unchanged** ✓ |
| Block 1 coinbase | **210,012.375 KAT** (block `1c7f08f68c4308977c7db8a8c728944782fe2547e32c98a6606ee580909229bd`) ✓ |
| Block 2 coinbase | **12.375 KAT** ✓ |
| Block 3 coinbase | **12.375 KAT** ✓ |
| Block 4 coinbase | **12.375 KAT** ✓ |
| Height reached | 4 ✓ |
| Daemon | stopped cleanly; no Q29 process left running ✓ |

Mainnet genesis smoke check (fresh datadir `build/mainnet-q29-smoke/`):
best block `00000000099973128de7aa365e79c0ef1493fd8f1e7ece02b0d7e3ed18f4d878`
— **unchanged** ✓, daemon stopped cleanly.

## 5. Observation (pre-existing Step 2 state, not changed by this fix)

The fork's regtest bech32 HRP is `bcrt` (`chainparams.cpp:636` — left as
Bitcoin Core's default; main is `kat`, test/testnet4/signet are `tkat`).
The verification miner address was therefore `bcrt1qfvzauar365a9sup0u0lunqdyupr99p7j2pnxjl`.
This is Step 2's as-built state; the subsidy fix does not touch address
encoding. If DeWayn wants regtest HRP `krt`, that is a separate change.

## 6. Records updated

- `decisions.md` Q29 — fix marked DONE with date and new figures.
- `build/STEP2-NOTES.md` — addendum appended (body left as the Step 2 record).
- This file: `build/Q29-FIX-NOTES.md`.
- No GitHub push made by this task (parent records and pushes).
