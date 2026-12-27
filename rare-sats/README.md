# KAT Rare Sats

Satoshi indexing, rarity classification, UTXO preservation, and the
historical archive for the **Killah•Audio•Tools (KAT)** blockchain —
a KAT-native, range-based FIFO indexer (not ord, never `--index-sats`
on KAT), built to the Rare Sats spec of 2026-12-27.

- `docs/RARITY-SPEC.md` — the KAT rarity specification, including
  the DigiShield/numbering-epoch adaptation and the genesis
  correction (premine is D13-C tranches, not a genesis lump).
- `docs/ARCHITECTURE.md` — components, identity model, FIFO
  algorithm, range store format, reorg handling.
- `docs/API.md` — endpoint reference (incl. isolation + inscribe
  planning; plan-only, no signing/broadcasting).
- `docs/SECURITY-CHECKLIST.md` · `docs/DEPLOYMENT.md` · `docs/BENCHMARK.md`
- `src/` — consensus, indexer, exotics, planning, API.
- `tools/` — gateway fetcher, index builder, history gatherer.
- `tests/run-tests.mjs` — 63 checks: consensus math, synthetic FIFO
  fixtures, reorg rollback, replay determinism, and real-chain
  assertions (supply identity to the sat).

Quick start:

```bash
node tools/fetch-chain.mjs     # pull the chain from the gateway (resumable)
node tools/build-index.mjs     # build + snapshot + state hash
node tests/run-tests.mjs       # verify everything
node src/api.mjs               # API on 127.0.0.1:19931
```

Portal: Marketplace → **Rare Sats** tab → `rare-sats.html`
(snapshot-bundled; live API when deployed per DEPLOYMENT.md).

Testnet only. Testnet coins have no value. Rarity is deterministic
indexer-derived metadata, reproducible by any operator from
canonical chain data — not a consensus rule.
