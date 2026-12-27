# KAT Rare Sats — Security Checklist

Scope: indexer, API, planning layer, portal page. Verified at build
time (2026-12-27); re-check on every release.

- [x] **No private keys anywhere.** No key material is read, derived,
      stored, logged, or requested. Wallet scanning takes an address
      string only. (grep-audited: no `priv`, `seed`, `mnemonic`,
      `wif` handling in `src/`.)
- [x] **No signing.** The service contains no signing code paths.
- [x] **No broadcasting.** The API is GET-only (405 otherwise);
      planning endpoints return unsigned plan objects explicitly
      marked `broadcast:false, signed:false`.
- [x] **Fail-closed indexing.** Unknown-outpoint spends, value
      mismatches, range-sum mismatches, height/prevhash gaps abort
      the build with the exact location. No partial index is served:
      the API loads only a completed `data/index.json`.
- [x] **Deterministic + verifiable.** `stateHash` (sha256 over the
      canonical state) lets any operator prove two builds agree;
      the release test builds the index twice and compares.
- [x] **Canonical vs derived, labelled.** Responses state that
      rarity is indexer-derived metadata, not consensus; the chain
      (via the gateway/node) remains the source of truth.
- [x] **No third-party truth.** Data comes from the project's own
      gateway over the project's own chain; the fetcher verifies
      the genesis hash and `chain=test` before accepting data.
- [x] **Rate limiting + validation.** Per-IP token bucket; strict
      ordinal/txid/height/pagination validation; error bodies carry
      stable codes, never stack traces or upstream detail.
- [x] **Corruption detection.** Per-UTXO range sums must equal UTXO
      values; per-block coinbase value must equal issuance + fees
      (mismatches are recorded as anomalies and surfaced in the
      overview count, never silently absorbed).
- [x] **Reorg safety.** Per-height undo journal; rollback restores
      a bit-identical prior state (hash-tested). Missing journal →
      full reset, never a spliced state.
- [x] **Collectible-loss prevention (mechanism, not labels).**
      UTXO views expose `hasClassified`; the wallet-scan and
      isolation-plan endpoints exist so wallets can exclude
      protected UTXOs from coin selection and route deliberate
      transfers through the planner. A label alone is never claimed
      as protection.
- [x] **Portal page hygiene.** `rare-sats.html` is static + reads a
      same-origin snapshot JSON (or an explicitly configured API
      base). No keys, no signing, no external trackers/fonts/CDNs.
      User input (ordinal/address/txid) is rendered via textContent,
      never innerHTML.
- [ ] **Gateway-side deployment** is staged, not live (see
      DEPLOYMENT.md): before it serves publicly it needs the same
      treatment as the existing gateway — TLS via the anchor's
      proxy, an exact-Origin policy decision, and log review.
- [ ] **Wallet packet integration** (turning plans into PSBTs for
      owner authorization) is the next phase; until then the UI
      labels plan actions as exactly that — plans.
