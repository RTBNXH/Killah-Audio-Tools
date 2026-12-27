# KAT Rare Sats — API

Base: the Rare Sats service (`src/api.mjs`, default
`http://127.0.0.1:19931`). All endpoints are GET, JSON, read-only.
Every response carries `network: "test"`, the index height/tip the
answer came from, and the standing warning that testnet coins have
no value and rarity is deterministic indexer-derived metadata.

| Endpoint | Returns |
|---|---|
| `GET /health` | `{height, tipHash, stateHash}` |
| `GET /sats/overview` · `GET /rare-sats/overview` | total issued (sat + KAT), UTXO/tx counts, burned/destroyed/unissued totals, rarity distribution (issued + currently-in-UTXO), anomaly count |
| `GET /sats/:ordinal` | sat detail: rarity, exotics, issued height, status, satpoint, address, lineage (non-COMMON) |
| `GET /sats/:ordinal/history` | origin + transfer lineage (full for classified sats; note explains the COMMON-sat limit) |
| `GET /sats/:ordinal/rarity` | rarity class + exotics + issued height |
| `GET /sats/:ordinal/isolation-plan?postageSat=10000&satPerVb=2` | **Plan only.** Exact split of the current UTXO (prefix / dedicated / remainder outputs), dust warnings, fee estimate, `broadcast:false, signed:false` |
| `GET /sats/:ordinal/inscribe-plan?contentBytes=&satPerVb=2` | **Plan only.** Directly-inscribable verdict, blockers (genesis/burned/oversize), ordered steps (isolate → commit → reveal with target input first, pointer 0), fee estimates |
| `GET /blocks/:height/sats` | block's first sat, issuance, first-sat rarity + current location |
| `GET /utxo/:txid/:vout/sats` | the UTXO's sat ranges (with offsets), classified sats inside it (ordinal, rarity, offset), `hasClassified` preservation flag |
| `GET /wallet/:address/rare-sats` | wallet scan from the address alone (no keys): classified sats + display-grade exotics per UTXO, totals |
| `GET /rare-sats/search?q=` | ordinal → sat; 64-hex → tx UTXO ranges; number → block; otherwise address scan |
| `GET /rare-sats/exotics?kind=&limit=&offset=` | paginated exotic sats of a kind with live locations. Prime listing bounded to ordinals ≤ 1,000,000 in this build (stated in the response) |
| `GET /rare-sats/history` | the historical archive entries with references + verification labels |

Validation: malformed ordinals/txids/heights → 400/404 with stable
error codes; pagination clamped (limit ≤ 500); per-IP token-bucket
rate limit (429). Response schemas are deterministic (fixed key
order from the indexer views).

## Preservation semantics (spec §5)

`/utxo/.../sats` `hasClassified` and `/wallet/.../rare-sats` are
the detection layer: a wallet integrating this API must treat any
UTXO with `hasClassified: true` as **protected** — excluded from
ordinary coin selection — exactly like the portal's existing
protected-UTXO rule for inscriptions/runes. The isolation plan is
the deliberate-transfer path. Protection claims in this system are
always tied to these concrete mechanisms; a rarity label alone
never "protects" anything.
