# Rewards Phase A — pool reconciliation (2,115-sat gap), 2026-12-01

**Question:** the old-chain rewards pool was funded with 10,000 KAT, paid out
4.51388886 KAT across epochs 1–4, and ended at 9,995.48608999 KAT —
2,115 sats below (10,000 − payouts). Only epoch 4's 705-sat fee had been
itemized. Where did the other sats go?

**Answer: the gap is FULLY reconciled. Unexplained remainder: 0 sats.**

## Method (files on disk, not memory)

Parsed the old rewards chain directly: `build/regtest-rewards/node1/regtest/blocks/blk00000.dat`
(XOR-obfuscated — key in `xor.dat`, block magic `KATr`), 183 blocks
(heights 0–182), 197 transactions. Every payout txid from
`settlement-epoch{1..4}.json` was located in the chain; every fee was
computed as inputs − outputs from the UTXO set, and the pool's final
UTXOs were traced output-by-output from the funding tx. Cross-checked
against `node1/regtest/debug.log` (`[pool] CommitTransaction` lines) and
the settlement JSONs. Parser kept at `/tmp/parse_old_rewards.py`
(ephemeral scratch; re-runnable from the description above).

## Line items (satoshis; 1 KAT = 100,000,000 sats)

| # | Item | Sats | KAT |
|---|---|---|---|
| 1 | Pool funded, tx `1c2f83ccd292…` height 121, to `bcrt1qddfnx0pyw9qvnp60h97t20kun3h0j33wxu8wqg` | +1,000,000,000,000 | +10,000.00000000 |
| 2 | Epoch 1 payout A, tx `f7cf951ff7e8…` height 135 | −69,444,444 | −0.69444444 |
| 3 | Epoch 1 payout B, tx `61ec53cf8af9…` height 135 | −69,444,444 | −0.69444444 |
| 4 | Epoch 2 payout A, tx `dbe2a461ac85…` height 154 | −69,444,444 | −0.69444444 |
| 5 | Epoch 2 payout B, tx `11cffe79a9c2…` height 154 | −69,444,444 | −0.69444444 |
| 6 | Epoch 3 payout A, tx `4785ac6a4560…` height 169 | −86,805,555 | −0.86805555 |
| 7 | Epoch 4 payout A, tx `8a96cba38b77…` height 182 | −86,805,555 | −0.86805555 |
| 8 | **Payouts subtotal (rows 2–7)** | **−451,388,886** | **−4.51388886** |
| 9 | Payout fees: epochs 1–3, 141 sats each × 5 txs | −705 | −0.00000705 |
| 10 | Payout fee: epoch 4, 705 sats (5 sat/vB × 141 vB — the itemized one) | −705 | −0.00000705 |
| 11 | **Payout fees subtotal (rows 9–10)** | **−1,410** | **−0.00001410** |
| 12 | Pool-wallet tx `4c6637ba3eb1…` height 170 — fee, 705 sats (5 sat/vB × 141 vB) | −705 | −0.00000705 |
| 13 | **Final pool balance** | **999,548,608,999** | **9,995.48608999** |

Check: 1,000,000,000,000 − 451,388,886 − 1,410 − 705 = 999,548,608,999 sats
= 9,995.48608999 KAT — **exactly the balance recorded in STEP5-NOTES.md**.

Gap: 10,000 − 4.51388886 = 9,995.48611114 expected vs 9,995.48608999 actual
→ 0.00002115 KAT = **2,115 sats = 1,410 (payout fees, rows 9–10) + 705
(tx `4c6637ba` fee, row 12)**. Nothing is unexplained.

## The two things that were NOT in the itemized record

1. **Payout fees for epochs 1–3 (705 sats).** Each of the five epoch 1–3
   payout txs paid 141 sats (~1 sat/vB, the then-default wallet fee). Only
   epoch 4's fee (705 sats, after the fee_rate=5 fix) had been written down.
2. **Pool-wallet tx `4c6637ba…` (height 170, fee 705 sats).** Created by the
   pool wallet itself (`[pool] CommitTransaction`, debug.log 2026-12-01
   06:10:52Z): it sent **10,000 sats (0.0001 KAT)** to
   `bcrt1qcg93n32k9auzcpjy3zuf2ejp3v7a8zdtcwhl0c` with change
   9,996.35405259 KAT back to the pool. The 10,000-sat output is **still
   unspent at height 182** and is counted in the pool balance — proven by
   the arithmetic above: the final pool UTXOs are exactly
   `8a96cba3:0` (999,548,598,999 sats, epoch-4 payout change) +
   `4c6637ba:0` (10,000 sats) = 999,548,608,999 sats. **Provenance gap
   (honest): no file records WHY that 10,000-sat send was made.** It
   happened between epoch 3's payout confirmation (height 169) and epoch 4,
   at the same 5 sat/vB rate as the epoch-4 fee fix — most plausibly a
   manual dry-run of the fee fix — but that is an inference, not a record.
   The AMOUNT is fully accounted for; only the intent is undocumented.

## Things checked and ruled OUT as pool spends

- **Bond-rotation txs are not pool money.** `3b9dc0c5…` (bond A rotation),
  `5ba3e4f6…` + `7cf91303…` (bond B rotation), `b9354484…` (B spends its
  bond) spend the contributors' own payout outputs + old bond UTXOs
  (treasury/contrib wallets), not pool UTXOs. They touch the pool only in
  that their inputs include already-paid-out funds.
- **Funding-tx fee (141 sats)** was paid by the treasury wallet, not the
  pool — it never touches the pool balance.
- **No other pool-wallet transaction exists** in heights 0–182: the pool
  wallet's complete spend history is the 6 payouts + `4c6637ba…`.

## Status

- Old-chain pool: **closed, fully reconciled, 0 sats unexplained.**
- The old chain (height 182) is archived history after the 2026-12-01
  AuxPoW reset; the fresh chain has no rewards pool, no settled epochs,
  and no live rewards nodes. See `state.json` (published by
  `publish_state.py`) for the current honest state.
