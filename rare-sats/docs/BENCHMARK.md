# KAT Rare Sats — Benchmark (2026-12-27, live testnet data)

Chain at build time: height **3,425**, 10,707 transactions, genesis
verified. Indexer: Node.js, single-threaded, in-memory range state.

| Step | Result |
|---|---|
| Gateway fetch (3,426 blocks + 10,707 txs, 6-way concurrent, resumable cache) | ~9 min wall incl. gateway 429 backoff; cache 64 MB on disk |
| Index build from cache (`tools/build-index.mjs`) | **370–430 ms** apply time (~2 s wall incl. I/O) |
| Full test suite (63 checks incl. two independent real builds) | ~3 s |
| Canonical index (`data/index.json`) | 2.9 MB for 6,265 UTXOs / 3,426 classified sats with full lineage |
| Portal snapshot (`data/snapshot.json`) | 1.1 MB |
| State hash (deterministic) | `9d5b14bba6199289261f0e18e30187b9ab2e8214864ea97f9aa7fe67f1c1bca7` |

Scale notes: range count grows with UTXO fragmentation, not with
supply — at ~4.24 × 10¹² sats issued the entire sat state is 2.9 MB
because sats are stored as ranges. Per-block apply is O(txs × ranges
touched). A mainnet-scale chain (orders of magnitude more txs) would
want the same design with the JSON store swapped for an append-only
binary journal; the range model and the state-hash contract carry
over unchanged.

API latency (local, loaded index): single-sat detail, UTXO view,
block view all < 50 ms; wallet scan over the anchor coinbase
receiver (2,580 rare UTXOs) < 1 s; exotics palindrome listing
generates + verifies 99,991 palindromic ordinals in ~2 s.
