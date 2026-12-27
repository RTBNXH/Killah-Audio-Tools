# KAT Rare Sats — Architecture & Identity Model

## Components

```
gateway (read-only chain data)          local cache            indexer
GET /block/:h  ──► tools/fetch-chain.mjs ──► data/chain/*.json ──► src/indexer.mjs
GET /tx/:txid        (resumable, fail-closed)  blocks-normalized.jsonl   (range FIFO)
                                                                          │
                                        data/index.json (canonical state, sha256 state hash)
                                                                          │
                                        src/api.mjs ──► portal rare-sats.html (+ snapshot)
```

- **Fetcher** (`tools/fetch-chain.mjs`): pulls every block and every
  transaction (vin values + vout values) from the public gateway,
  caches per-tx JSON, and emits a normalized JSONL stream. Any
  unfetchable item aborts the run with its exact height/txid — gaps
  are never papered over. Rebuilds after the first fetch are fully
  offline and deterministic.
- **Indexer** (`src/indexer.mjs`): range-based FIFO engine (below).
  In-memory state + a per-height undo journal for reorg rollback.
- **Consensus** (`src/consensus.mjs`): KAT issuance schedule and
  rarity boundaries, derived from the chain source (see
  RARITY-SPEC.md).
- **Exotics** (`src/exotics.mjs`): objective mathematical attributes.
- **Planning** (`src/planning.mjs`): isolation + inscribe-on-sat
  plans. Pure computation — no signing, no broadcasting, ever.
- **API** (`src/api.mjs`): read-only HTTP service (DEPLOYMENT.md).
- **History** (`tools/gather-history.mjs` → `src/history.json`):
  the curated historical archive layer.

## Why not ord / `--index-sats`

Standing rule (finding H-01): ord's `--index-sats` is never run on
KAT, and this system does not build on the ord indexer. The engine
here is KAT-native, compact, and range-based by design (spec §7).

## Satoshi identity model

A sat is identified by its **ordinal** (integer, issuance order).
Derived facts, all computable from the index:

- **Issuance**: block height + position (ordinal − firstSatOfBlock).
- **Satpoint**: `txid:vout:offset` of its current location.
- **Status**: `utxo` · `genesis_unspendable` (ordinal 0's output
  never entered the UTXO set) · `burned` (unspendable output) ·
  `destroyed` (duplicate-txid displacement) · `unissued` shortfalls.
- **Rarity**: from its issuance block (RARITY-SPEC.md).
- **Exotics**: from the integer itself.
- **Provenance**: full transfer lineage (issued / transfer / fee /
  coinbase events) is recorded for every non-COMMON sat — the
  "specials". COMMON sats resolve origin + current location exactly;
  their per-transfer lineage is not retained (documented limit,
  shared by early ord; the range state itself is complete, so a
  future lineage pass can be built without re-indexing raw chain
  data differently).

## FIFO algorithm (ord BIP, KAT issuance)

Per block, in order:

1. For each non-coinbase tx: concatenate input range lists in vin
   order (each input's ranges come from the spent UTXO record);
   assign ranges to outputs in vout order, splitting ranges at
   output boundaries; the leftover ranges are the tx's fee, appended
   to the block fee pool in tx order. Value-carrying outputs with no
   address / `nulldata` type are **burned**. A spend of an unknown
   outpoint, a vin/UTXO value mismatch, or a range-sum mismatch
   aborts indexing (fail-closed — index corruption is never hidden).
2. Coinbase: the implicit input stream is **[issuance range] ++
   [fee ranges in block order]** (ord BIP order: subsidy first, then
   fee inputs). Assign to coinbase outputs in order. Leftover stream
   = unissued shortfall (anomaly-recorded; numbering still advances
   by the scheduled issuance, per the BIP underpayment rule).
3. Duplicate txid: if a new output's outpoint already exists in the
   UTXO map, the old entry's sats are **destroyed** (BIP rule) and
   an anomaly is recorded. (Has not occurred on KAT.)
4. The block's first sat is registered as a special with its rarity
   class before the coinbase assignment, so its placement and every
   later move are tracked.

Integrity identity (tested): at every tip,
`totalIssued == Σ_blocks (coinbaseOut − fees)` computed independently
from raw tx data, and `== Σ issuanceSat(h)` from the consensus
schedule.

## Range store format ("DB schema")

The index persists as one canonical JSON document
(`data/index.json`):

```
{ version, height, tipHash, totalIssuedSat, burnedSat, destroyedSat,
  unissuedSat, txCount,
  utxos:   [ [txid, vout, valueSat, address, type, height, coinbase01,
              [[start,end), ...] ], ... ]            // sorted by outpoint
  specials:[ [ordinal, rarity, status,
              [txid, vout, offset] | null], ... ]     // sorted by ordinal
}
```

`stateHash = sha256(canonical JSON)`. Two independent builds over
the same chain data must produce identical hashes — this is a
release test, not a hope. On-disk at the current tip: see
BENCHMARK.md. The format is deliberately boring: ranges are few
(one per contiguous run per UTXO), so the whole UTXO sat state is
kilobytes-to-megabytes, never per-sat rows.

## Reorganizations

Each applied block stores an undo record (spent UTXO clones,
created outpoint keys, special-record before-images, totals).
`rollbackTo(h)` restores the exact prior state — proven by test:
rolling back to genesis reproduces the fresh genesis-only build's
state hash bit-for-bit. A missing journal entry fails closed with a
full reset rather than a spliced state.

## Security posture

See SECURITY-CHECKLIST.md. In one line: the system reads public
chain data and addresses only; it never sees, asks for, or stores a
private key; planning endpoints return unsigned plans that only a
wallet can turn into transactions, with the owner's authorization.
