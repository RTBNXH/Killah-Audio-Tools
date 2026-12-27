# KAT Rare Sats — Deployment (staged, not yet on the anchor)

This wave **stages** the service; it does **not** deploy to the AWS
anchor. The portal page ships with a bundled snapshot (height
labelled on the page) and uses the live API automatically when one
is configured and reachable.

## Local / VM run (works today)

```bash
cd ~/workspace/rtbnxh-chain/rare-sats
node tools/fetch-chain.mjs          # once; resumable; then offline
node tools/build-index.mjs          # writes data/index.json + data/snapshot.json
node tests/run-tests.mjs            # full suite incl. real-chain assertions
node src/api.mjs                    # 127.0.0.1:19931
# env: KAT_RARE_SATS_PORT, KAT_RARE_SATS_INDEX, KAT_RARE_SATS_RATE
```

## Refresh cadence

Re-run `tools/fetch-chain.mjs` (it fetches only new blocks/txs —
cache is append-only) then `tools/build-index.mjs`, and restart the
API or re-point `KAT_RARE_SATS_INDEX` at the new file. For the
portal snapshot, copy `data/snapshot.json` →
`kat-five-guardians/website/rare-sats-snapshot.json` and
`src/history.json` → `website/rare-sats-history.json`, then rebuild
the portal (`tools/build-website.mjs`) so `docs/` picks them up.

## Gateway-side service (when DeWayn approves the anchor deploy)

1. Ship `rare-sats/` (src + data/index.json) to the anchor beside
   the existing services; run under its own systemd unit as a
   non-privileged user, bound to loopback:
   `KAT_RARE_SATS_PORT=19931 node src/api.mjs`.
2. Expose through the existing Caddy proxy as
   `gateway.8ie8ieengine.xyz/rare-sats-api/` → `127.0.0.1:19931`,
   GET-only at the proxy, same rate-limit posture as the gateway.
3. Point the portal page's API base at that path (the page reads
   `?api=` or a `katRareSatsApi` localStorage value today; set the
   production default in the page when the route exists).
4. Index freshness on the anchor can skip the gateway round-trip:
   point a fetcher variant at the local node's RPC
   (`getblock`/`getrawtransaction` verbosity 2) — the normalized
   JSONL contract is the same. (Not built in this wave; the gateway
   fetcher is the proven path.)
5. Rollback: the service is stateless read-only over
   `data/index.json`; reverting is restoring the previous file and
   restarting the unit. The portal keeps working from its snapshot
   throughout.

## What is NOT deployed by design

- No write endpoints, no broadcast relay, no faucet-style actions.
- No wallet packet (PSBT construction/signing) — next phase, in the
  wallet, where keys already live.
