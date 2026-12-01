# KAT Checkpoints — anchoring the KAT chain tip into Bitcoin

**Status:** working on regtest (2026-12-01). **MAINNET-READINESS item 10 (R6).**
Locked decision: checkpoints into Bitcoin every Bitcoin block (~10 min),
fees paid by the treasury from the premine pool
(`~/workspace/rtbnxh-chain/decisions.md`, Q19; `PHASE2-PLAN.md` Step 7).

## What exists

| File | What it is |
|---|---|
| `checkpoint.py` | The checkpoint service. Reads the KAT tip, builds the OP_RETURN anchor tx, funds/signs/broadcasts it on BTC, confirms it, verifies the OP_RETURN decodes to the exact tip, then records state. Fail-closed throughout. |
| `verify.py` | Read-only verifier. Re-fetches each anchor tx from the BTC node, checks confirmations + OP_RETURN, and checks the KAT node still has the recorded hash at the recorded height — a rewrite after a checkpoint shows up as a mismatch. |
| `checkpoints.json` | Durable state: one record per checkpoint (KAT height/hash, BTC txid/height/blockhash, fee, timestamp, BTC source). Written only after on-chain verification. |

## Payload format (44 bytes, OP_RETURN)

```
"KATCKPT" (7 B magic) | 0x01 (version) | KAT height uint32 LE (4 B) | KAT tip hash (32 B)
```

Example (KAT 121): `4b4154434b50540179000000ac32678d82a408dfbbc59be13149f59868674c3c92e722425585062e10b6cca6`

## Regtest run — verified 2026-12-01

Nodes (restarted with the documented `kat-wallet/tools/start-regtest.sh`
after a runtime restart had stopped them; nothing wiped):
KAT regtest RPC 127.0.0.1:19446, BTC regtest RPC 127.0.0.1:18443.

| # | KAT tip | BTC anchor txid | BTC height | Fee |
|---|---|---|---|---|
| 0 | 120 / `7f17fce1…77b8` | `afc13304a19f10f0a813b168711b4753f90e2e3c3ed43a5454b42c30f6a3ec85` | 1032 | 177 sats |
| 1 | 121 / `ac32678d…cca6` | `f34d219025570c2831f048d39f659bb1ed4adc4871f2ed20f4c0ec362a554cea` | 1033 | 177 sats |

Both verified by `verify.py` (2/2 OK) and independently by `bitcoin-cli`:
BTC height 1033, block `54579699…09f` contains `f34d2190…` as a confirmed tx,
OP_RETURN decodes to KAT height 121 / hash `ac32678d…`. Re-running the
service on an already-anchored tip is a no-op.

Notes from the run:
- `estimatesmartfee` returns "insufficient data" on a quiet regtest
  mempool, so the service falls back to 0.00001 BTC/kvB (the nodes'
  `-fallbackfee`). Fee per anchor: 177 sats at that rate (177 vbytes).
- The BTC node runs **without `-txindex`**: a confirmed tx must be
  fetched as `getrawtransaction <txid> true <blockhash>`. The first
  run failed closed on exactly this (broadcast + mined fine, verification
  aborted before any state was written); fixed in both scripts.
- `--mine-confirm` mines 1 BTC regtest block to confirm the anchor.
  On testnet/mainnet this must become "wait for confirmation" — the
  service never mines outside regtest.

## Usage

```bash
cd ~/workspace/rtbnxh-chain/build/checkpoints
python3 checkpoint.py --mine-confirm   # regtest: anchor current KAT tip
python3 checkpoint.py --dry-run        # payload + fee estimate only
python3 verify.py                      # verify all recorded checkpoints
python3 verify.py --index 1            # verify one checkpoint
```

Fail-closed behaviour: either node unreachable, signing incomplete,
unconfirmed after 60 s, or any OP_RETURN mismatch → non-zero exit and
**no state written**. A checkpoint is recorded only after the anchor is
confirmed on-chain and its OP_RETURN decodes to the exact KAT tip.

## THE BTC-SOURCE GAP — OPEN, NOT CLOSED

**On regtest, the BTC comes from the regtest BTC node's miner wallet**
(mined regtest coins — worthless, created for testing). That is the whole
funding story on regtest, and it does not transfer anywhere else.

**For testnet/mainnet there is no BTC funding path yet.** The locked
decision says the treasury pays checkpoint fees from the premine pool —
but the premine pool holds **KAT, not BTC**. There is no mechanism today
to turn treasury KAT into the BTC that pays a Bitcoin anchor tx. No
exchange/swap path, no BTC donation/funding address, no KAT→BTC
conversion, no separate BTC treasury has been decided or built.
**Nothing in this directory invents one or claims the gap is closed.**

What would close it (all need DeWayn's call — none is decided):
1. **Fund BTC separately** — a dedicated BTC treasury wallet, funded
   out-of-band (e.g. DeWayn sends BTC to it), that the checkpoint
   service spends from. Simplest; needs a real BTC address + funding.
2. **Convert KAT → BTC** — sell/swap treasury KAT for BTC (on-chain
   swap, market, or OTC) and route the BTC to the checkpoint wallet.
   Needs a conversion venue/mechanism and a policy (how much, how often).
3. **Someone else pays** — a sponsor/pool pays anchor fees (e.g. a
   merged-mining pool includes the anchor). Needs an agreement; the
   checkpoint would then depend on a third party.

Until one of these is decided and built, checkpoints work on regtest
only. The service is written so the funding wallet is a single
config point (`BTC_WALLET = "miner"` in `checkpoint.py`); swapping in
a real treasury wallet later is a config change, not a rewrite.

## Cost sketch (for the funding decision)

At the fallback rate used here (1 sat/vB), one anchor ≈ 177 sats.
Every Bitcoin block (~144/day) → ~25,500 sats/day ≈ 0.000255 BTC/day
≈ 0.0077 BTC/month at that rate. Real mainnet fee rates will be
higher and vary; the per-anchor cost is ~177 vbytes × the prevailing
sat/vB. Budget the funding wallet accordingly once a source exists.

## Still open

- BTC funding source for testnet/mainnet (above) — **DeWayn's call**.
- Scheduling: no cron/daemon yet — the service runs on demand.
  Cadence target is every Bitcoin block; a scheduler is a later step.
- No `-txindex` on the BTC node: verification needs the block hash
  from state (handled), but ad-hoc lookups by txid alone will fail.
- Checkpoint format is tip-only (height + hash). A state-root
  checkpoint (per PHASE2-PLAN Step 7 wording) is not included —
  the KAT node exposes no state root today; revisit if one is defined.
