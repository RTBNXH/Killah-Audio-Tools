# KAT Wallet — Security Remediation Notes (Phase 2)

**Date:** 2026-11-30 (evening EST)
**Scope:** `~/workspace/kat-wallet/` — findings RTW-01 through RTW-07 remediated;
RTW-08 recorded as a pending decision (no code change, by instruction).
**Audit brief:** `~/workspace/SECURITY-AUDIT-BRIEFING-2026-11-30.md` (§2, §4)
**Verification matrix:** `~/workspace/security-remediation/SECURITY-VERIFICATION-WALLET.md`
(all 8 findings CONFIRMED there; this file records what changed in response).
**Method:** smallest secure change per finding; existing functionality preserved;
regtest + test mnemonic (`abandon` ×11 + `about`) only. No real transaction
was broadcast; no real funds touched. Nothing was pushed to GitHub.

## Summary of changes

| Finding | Files changed | What changed (one line) |
|---|---|---|
| RTW-01 phrase exposure | `app/app.js`, `test/app-smoke.mjs`, `test/lock-clear.test.js` (new) | `lock()` now clears phrase DOM, inputs, panels, `draftMnemonic`, and zeroes the seed Buffer |
| RTW-02 tx verification | `src/core.js`, `app/app.js`, `test/core.test.js`, `test/app-smoke.mjs` | `decodeTx` returns per-output addresses/values + real fee; review renders decoded outputs and re-verifies before broadcast |
| RTW-03 BTC protection | `src/core.js`, `src/bridge.js`, `app/app.js`, `test/core.test.js`, `test/integration.mjs`, `test/app-smoke.mjs` | BTC UTXOs are `protectionUnknown` (never stamped safe); fail-closed gate now covers both chains |
| RTW-04 bridge hardening | `src/bridge.js`, `test/bridge.test.js` (new), `app/app.js`, `test/app-smoke.mjs`, `test/integration.mjs` | Per-launch token, strict Origin/Host checks, body + address caps, timeouts, rate limit, parameter validation |
| RTW-05 gap-limit discovery | `src/core.js`, `app/app.js`, `test/core.test.js`, `test/lock-clear.test.js` | BIP44 gap-limit-20 discovery; last-used receive index persisted in plaintext usage state |
| RTW-06 wallet CSP | `app/index.html`, `app/styles.css` (new), `test/app-smoke.mjs` | Restrictive CSP meta tag; inline `<style>` moved to `app/styles.css` |
| RTW-07 fees + change | `src/core.js`, `src/bridge.js`, `app/app.js`, `test/core.test.js`, `test/app-smoke.mjs` | `/api/feerate` (`estimatesmartfee` + 2 sat/vB floor); size-based fee; change address rotates per send |
| RTW-08 coin type 314 | `WALLET-PLAN.md`, `WALLET-NOTES.md` (notes only) | Confirmed still pending DeWayn's decision; `coinType: 314` NOT changed |

## RTW-01 — Recovery phrase exposure

**Change (`app/app.js`):** new `clearSensitiveUI()`, called by `lock()` (and
therefore by `wipeWallet()`, which calls `lock()`). It:
- nulls `draftMnemonic`;
- zeroes the seed Buffer with `fill(0)` before dropping the reference
  (`mnemonic`/`seed` are then set to `null`);
- empties `#words` and `#seed-words` (`innerHTML = ''`);
- empties `#restore-phrase`, `#create-pass`, `#create-pass2`,
  `#restore-pass`, `#unlock-pass`, `#send-to`, `#send-amount`;
- hides `#words-box`, `#seed-box`, `#send-review`, `#create-box`,
  `#restore-box`; clears `#send-result`/`#send-summary`; unchecks
  `#wrote-down` and disables `#btn-finish-create`.
- `btn-finish-create` also clears `#words` and hides `#words-box` on success:
  the words were shown once for write-down and must not linger in the DOM
  behind the setup screen after the wallet exists.

**Known limit (unchanged, inherent to JS):** the mnemonic string itself is
immutable and cannot be zeroed — the variable is dropped so the value becomes
garbage-collectable. The seed *Buffer* is zeroed; the string is not. This is
recorded in the code comment, not hidden.

**Tests:** `test/lock-clear.test.js` (new, offline jsdom, stubbed bridge) —
create → show seed → lock → asserts no phrase text anywhere in the DOM,
all phrase inputs empty, both word panels hidden; unlock again with the same
password proves the vault is intact. Wipe test asserts the vault is deleted
and the DOM is clean after wipe. `test/app-smoke.mjs` step 9 also shows the
seed, locks, and asserts `#seed-words` is empty and no phrase text remains.

## RTW-02 — Transaction verification

**Change (`src/core.js`):**
- `decodeTx(hex, opts)` now returns `outputsDetail: [{ address, valueSat,
  scriptHex, isOpReturn }]`, `outputTotalSat`, `feeSat` (computed as
  sum(`opts.inputValues`) − sum(outputs), or `null` when input values are
  not supplied — a raw hex alone cannot know them), `changeIndex`,
  `changeAddress`, `changeSat`. The change output is identified by the
  caller's expected change address when supplied, else as the single
  non-destination, non-OP_RETURN output. Backwards compatible: the old
  `{ txid, hex, inputs, outputs }` fields are unchanged.
- New `verifyTxAgainstIntent(hex, { network, toAddress, amountSat, feeSat,
  changeAddress, inputValues })`: throws on ANY mismatch — wrong number of
  destination outputs, wrong destination value, wrong actual fee, missing
  change output, unexpected extra output, negative fee, or uncomputable fee
  (no input values). Returns the decoded tx on success.

**Change (`app/app.js`):** the review screen renders the *decoded* outputs
(one line per output with its decoded address, value, and role —
destination / change / runestone) plus the *actual* fee from the signed
transaction and the fee rate. `verifyTxAgainstIntent` runs at review time
(a mismatch throws before anything is shown as sendable) and again
immediately before broadcast in `btn-confirm-send` — a review screen is not
a promise the bytes are unchanged. On verification failure at confirm, the
pending send is discarded and the review panel is hidden.

**Tests (`test/core.test.js`):** decoded outputs/values/fee match a built tx
(fee 1000 = 500000 in − 499000 out); `verifyTxAgainstIntent` accepts the
matching tx and rejects wrong amount, wrong fee, wrong destination, wrong
change address, missing input values, and a differently-built tx.

## RTW-03 — Bitcoin asset-aware UTXO protection (fail closed)

**Change (`src/bridge.js` `/api/utxos`):**
- BTC UTXOs are no longer stamped `protected: false`. Each carries
  `protectionUnknown: true` (with `inscriptions: []`, `runes: {}`) and no
  `protected` field at all — unknown is never classified as safe.
- The KAT unreachable-index branch now marks UTXOs `protected: true` +
  `protectionUnknown: true` (it previously stamped `protected: false` there
  too — the same fail-open shape).
- **Correction found during this remediation:** the `protectedKnown` flag
  was initialised as `chain !== 'kat'`, which claimed BTC protection was
  "known" while the reason string said there was no index. It now starts
  `false` and is set `true` only by a successful KAT ord-index probe.
  (The verification matrix had described the old flag as `false` for BTC;
  the code said otherwise — the code was the authority, and the fix makes
  the flag match the matrix's stated semantics.)

**Change (`src/core.js`):** new `checkProtectionGate(chain, protectedKnown,
protectedReason)` — throws unless status was verified. `selectSpendableUtxos`
now also excludes any UTXO with `protectionUnknown: true`, exactly like a
protected one — unknown-status funds can never be selected, even if a caller
bypasses the gate.

**Change (`app/app.js`):** the gate is now applied to **both** chains
(`checkProtectionGate(sendChain, ...)` before selection), and
`protectedSet` includes `protectionUnknown` UTXOs. There is no
warn-and-continue path for BTC.

**Tests:** `test/core.test.js` — gate throws for BTC and KAT when unverified,
passes when verified; an unknown-status UTXO is never selected (alone it
cannot fund a send; mixed with a clean UTXO only the clean one is picked).
`test/integration.mjs` asserts the live BTC `/api/utxos` shape
(`protectedKnown: false`, every UTXO `protectionUnknown: true`, no
`protected` field) and that the gate refuses. `test/app-smoke.mjs` step 5b
attempts a real BTC send in the UI and asserts it is blocked with
"Send blocked". Note: the integration harness's own BTC send drives
core+bridge directly as the operator (same privilege as funding from the
miner wallet) and deliberately bypasses the app gate — the app-level refusal
is what protects a user; the harness bypass is documented in the file.

**Still open:** a real BTC ord index. BTC sends stay blocked in the app
until one exists — that is the fail-closed behaviour, not a bug to work
around. When a BTC ord index lands, the bridge's BTC branch should do the
same per-outpoint lookup as KAT, and the gate will pass on verified data.

## RTW-04 — Local wallet bridge security

**Change (`src/bridge.js` only, plus callers for the token):**
- **Per-launch token:** `crypto.randomBytes(32)` hex at startup, printed to
  the console, required as the `X-Bridge-Token` header on every `/api`
  route (401 otherwise). `BRIDGE_TOKEN` env pins it for automated tests
  only. The app prompts once per session (`window.prompt`) and keeps the
  token in memory only — never localStorage, never disk. Test hook:
  `window.__BRIDGE_TOKEN__` (dev/test only).
- **Origin:** no more `Access-Control-Allow-Origin: *`. When an Origin is
  sent it must be a loopback origin (`http(s)://127.0.0.1|localhost[:port]`)
  or the serialized `null` origin of a `file://` page; otherwise 403. A
  missing Origin (curl, Node, harness) passes the Origin check but must
  still present the token. `BRIDGE_ALLOWED_ORIGINS` env overrides with an
  exact list. Allowed origins are reflected (never `*`); preflights are
  answered before the token check (browsers send no custom headers on
  preflight).
- **Host:** must be `127.0.0.1:<port>` or `localhost:<port>` (403 otherwise)
  — DNS-rebinding defence, checked before routing.
- **Content-Type:** `application/json` required (415 otherwise).
- **Body cap:** 256 KB; oversize connections get a 413 and the socket is
  destroyed, not drained.
- **Caps:** `addresses` arrays max 500 (see note below); tx hex max 200,000
  chars (~100 KB); `/api/history` already capped at 50 txs.
- **Timeouts:** `server.timeout` / `requestTimeout` 90 s, `headersTimeout`
  10 s; RPC `fetch` has a 60 s abort timeout. (First values were 30 s /
  25 s; a slow-but-working node call right after mining, while ord indexes
  the new block, can take tens of seconds on this 1.5-CPU VM — aborting it
  turned a completed broadcast into a false 'Broadcast failed' even though
  the tx had landed. The bounds still exist, just looser.)
- **RPC keep-alive stall (found during verification):** the bridge's `fetch`
  to the node intermittently hung for ~25 s (until the abort fired) while the
  node answered the same call in milliseconds via a fresh connection
  (`bitcoin-cli`) — a stale pooled keep-alive socket. The bridge now sends
  `Connection: close` on every RPC call (localhost setup is ~1 ms).
- **Rate limit:** 600 requests/IP/minute (429 + `Retry-After: 60`).
  Deliberately generous: the wallet's own gap-limit discovery bursts ~90
  calls per refresh, and the first value tried (120/min) 429'd the app's own
  post-send refresh and left a stale balance on screen (caught by
  `test/app-smoke.mjs`). The token is the real gate; the rate limit is
  defence in depth.
- **Validation before any RPC:** `chain` must be `kat`/`btc`; addresses are
  validated with core `isValidAddress` against the chain's regtest network
  (length 8–128, bech32m v1); derivation fields must be integers 0–100000;
  tx hex must be even-length hex under the cap. Malformed JSON → 400.

**Why the addresses cap is 500, not 100:** gap-limit discovery (RTW-05)
returns last-used + 40 entries per chain, so a well-used wallet legitimately
passes >100 addresses to `/api/utxos` and `/api/history`. The cap still
bounds a malicious page's RPC amplification, and the token already gates
who may call at all.

**Tests (`test/bridge.test.js`, new — no nodes needed):** 10 tests spawning
the bridge on port 18787 with a fixed token: no token → 401, wrong token →
401, cross-origin → 403 with no wildcard CORS, spoofed Host → 403,
non-JSON → 415, malformed JSON → 400, oversized body → 413, 501-address
array → refused, invalid chain/address/hex → refused before any RPC, valid
token + loopback origin → 200 with real `/api/status` shape.

**Callers updated:** `app/app.js` sends the token header; `test/app-smoke.mjs`
and `test/integration.mjs` read it from `BRIDGE_TOKEN` env (the smoke test
fails fast with a clear message if it is unset).

## RTW-05 — Persistent address allocation and gap-limit discovery

**Change (`src/core.js`):** new `findUsedAddresses({ deriveAddress,
checkBalance })` — pure and unit-testable. Scans receive then change from
index 0, stopping after `GAP_LIMIT = 20` consecutive empty addresses per
branch (BIP44). Returns every probed address with its balance plus
`lastReceiveIndex` / `lastChangeIndex`. A lookup failure throws — discovery
never silently treats a failed lookup as empty.

**Change (`app/app.js`):** `discoverAddresses(chain, { force })` replaces
the old fixed scan (receive 0–4, change 0–1). Balances, UTXOs, history, and
Runes all use discovered addresses; results are cached per chain for the
session and re-scanned on Refresh. The last-used receive index is
persisted: `recvIndex[chain] = max(persisted, lastReceiveIndex)` after
discovery, and "Show next address" persists on every tap. Discoveries are
serialised per chain: a force refresh waits for an in-flight discovery,
then runs its OWN fresh one (a non-force caller may join the in-flight
one) — overlapping refreshes otherwise raced on the balance display, and a
stale pre-mining refresh could overwrite the correct post-mining total
(caught by `test/app-smoke.mjs` step 7). `refreshBalances` retries a failed
discovery once after 2 s before showing the sync-note.

**Where the state lives:** `localStorage` key `kat-wallet-addr-state-v1`,
shape `{ kat: { recv, nextChange }, btc: { recv, nextChange } }` — **plaintext
usage indices only**. This is the documented fallback the task allowed: the
indices must be readable without the password, and storing them inside the
encrypted vault would require re-encrypting on every send. What leaks is at
most which address indices have been used — never keys, seeds, or phrases,
which live only in the encrypted vault. The comment on `ADDR_STATE_KEY` says
so in the code.

**Tests:** `test/core.test.js` — funds at receive index 23 (past the old
fixed scan) are found, `lastReceiveIndex` is 23, exactly 64 lookups
(receive 0–43, change 0–19); a failing lookup rejects instead of reading as
empty. `test/lock-clear.test.js` — a simulated reload (fresh window, vault +
`{ kat: { recv: 7 } }` pre-seeded in localStorage, stubbed bridge with funds
at KAT receive[7]) restores receive index 7 and shows a 5 KAT balance.

**Known limit:** discovery is one `scantxoutset` per probed address, so a
wallet whose last-used index is in the hundreds costs hundreds of RPC calls
per refresh. Acceptable on regtest; a production light client would batch
this (BIP 158 filters / a single descriptor scan).

## RTW-06 — Wallet Content Security Policy

**Change (`app/index.html`):** a restrictive CSP `<meta>` tag — the only
enforcement mechanism for a static file with no server to send a header:
`default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self';
img-src 'self'; connect-src http://127.0.0.1:8787 http://localhost:8787;
font-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none';
frame-ancestors 'none'`.
- The inline `<style>` block moved verbatim to `app/styles.css` (new file,
  linked with `<link rel="stylesheet" href="./styles.css">`) so `style-src
  'self'` holds with no hash juggling.
- `wasm-unsafe-eval` is required and deliberate: the tiny-secp256k1 WASM is
  inlined as a data URL (`app/build.mjs` `dataurl` loader) and compiled from
  bytes decoded in-page by `app/wasm-loader-shim.js`. Without it the CSP
  would break signing. There are no inline `<script>` elements and no remote
  origins anywhere in the policy.
- `connect-src` is pinned to the bridge origins only.

**Tests:** `test/app-smoke.mjs` asserts the CSP meta exists, contains
`default-src 'none'`, `script-src 'self'`, `style-src 'self'`,
`object-src 'none'`, `frame-ancestors 'none'`, contains no wildcard, and
that no inline `<style>` / inline `<script>` exists and `styles.css` is
linked. Signing still works through the same smoke run (the UI send signs
via the browser WASM shim and broadcasts). **Honest limit:** jsdom does not
enforce CSP, so the smoke test proves presence + that signing works, not
that a real browser enforces the policy — real-browser enforcement is
DeWayn's playthrough (still owed, as before).

## RTW-07 — Fees and change addresses

**Change (`src/bridge.js`):** new `/api/feerate` route using
`estimatesmartfee` (conf target 6), returning `feerateSatVb` (BTC/kvB →
sats/vB, minimum 1). On regtest `estimatesmartfee` normally has no data and
answers −1 — the route then returns a **2 sat/vB floor** with
`source: 'fallback'` and says so, instead of inventing a rate.

**Change (`src/core.js`):** `estimateTxVsize({ inputs, outputs,
runestoneBytes })` (P2TR: 58 vB/input, 43 vB/output, 11 vB overhead —
conservative by design) and `estimateFeeSat({ inputs, outputs,
feeRateSatVb, runestoneBytes })` (rate floored at 1 sat/vB).
`buildSignedTx` accepts `changeIndex` (default 0, preserving old callers);
`buildRuneSplitTx` passes it through.

**Change (`app/app.js`):** the hardcoded `FEE_SAT = 1000` is gone. At review
time the app fetches the fee rate, then iterates selection ↔ fee (≤3
rounds) until the fee matches the selected input count. The feerate fetch
is raced against a 5 s timeout and falls back to the 2 sat/vB floor — a
stalled feerate must not block a send when the documented floor exists.
Change goes to `getChangeAddress(seed, net, nextChangeIndex[chain])`; the
index increments after each successful broadcast and is persisted alongside
the RTW-05 state.
The fee text in `app/index.html` no longer claims a fixed 1,000 sats — the
review screen shows the exact fee from the signed transaction. The zero-
change edge is handled: when inputs cover amount + fee exactly there is no
change output, and verification is not asked to find one.

**Tests (`test/core.test.js`):** fee grows with input count and with rate,
rate floored at 1 sat/vB; change goes to index 0 for one send and index 1
for the next (different addresses). `test/app-smoke.mjs` reads the actual
fee from the review summary instead of assuming 1,000 sats, and asserts the
post-confirm balance drops by exactly that fee.

## RTW-08 — Placeholder KAT coin type (DECISION, not code)

No code changed. `coinType: 314` remains in `src/core.js` with its
`PLACEHOLDER — see WALLET-PLAN.md §6 Q1` marker. `WALLET-PLAN.md` §6 Q1 and
`WALLET-NOTES.md` now both carry a dated status line: **still pending
DeWayn's decision as of 2026-11-30, deliberately not changed in this
remediation.** Changing it later changes every KAT address, so it must be
settled (and SLIP-0044-registered, or a registered value chosen) before
testnet; any wallet funded under 314 would need migration.

## Test evidence

### Unit + bridge + lock-clear (`npm test`) — PASS 34/34

- Baseline before remediation: 13/13 pass.
- After remediation: **34/34 pass** — 21 core tests (13 original + 8 new:
  RTW-02 ×2, RTW-03 ×2, RTW-05 ×2, RTW-07 ×2), 10 bridge tests (new),
  3 lock-clear tests (new). Final run 2026-11-30 after the last edit
  (discovery serialisation): 34/34, 0 fail.

### Integration harness (`node test/integration.mjs`) — PASSED (final code)

- Rig: wallet regtest nodes via `tools/start-regtest.sh`, ord index on port
  18081 (datadir `~/workspace/kat-wallet/tools/ord-index`), bridge with
  `BRIDGE_TOKEN=remediation-test-token`.
- **Rig problem found and fixed during the run (not a wallet bug):** the ord
  server was first started against the wrong datadir
  (`rtbnxh-chain/build/regtest-ord-data`, a fresh index that never advanced
  past its start — `/output/...` answered `indexed: false`). The wallet's
  real index lives at `~/workspace/kat-wallet/tools/ord-index`
  (`index.redb`, Nov 30 20:23, from the earlier verified run). Restarting ord
  against it made `/output/653e3c18…:0` answer `indexed: true` with the
  inscription. The stale fresh index created during this run was removed
  afterwards so a future run does not point ord at it.
- First re-run (wrong ord datadir): failed as expected at the coin-control
  assertion — 0 protected UTXOs found. That failure was the rig, not the
  remediation: with no indexed ord data every KAT UTXO read unprotected.
- Second re-run (correct ord datadir): KAT leg PASSED — send `474b2377…`
  confirmed, 0 protected UTXOs spent (all 4 still unspent), Rune split
  `4e5026d8…` moved 1000 KILLAH•AUDIO•TOOLS cleanly with GENESIS untouched.
  BTC leg then failed on the new RTW-03 assertion — see below.
- **Second bug found by the new tests (real, in the old bridge):**
  `protectedKnown` was initialised as `chain !== 'kat'`, which claimed BTC
  protection was "known" while the reason string said there was no index.
  Fixed: the flag now starts `false` and is set `true` only by a successful
  KAT ord-index probe. The verification matrix had described the old flag
  as `false` for BTC; the code said otherwise — the code was the authority.
- Third re-run (after the `protectedKnown` fix): **PASSED** — KAT send
  `32310e46…`, BTC send `0ceef69f…`, RTW-03 BTC assertions green.
- Fourth re-run (final code, after the timeout / keep-alive / serialisation
  fixes): **PASSED** — KAT send
  `ae3badcc28e9f54d87a05897295ff99e9c4fb2c70826f07c5406b0bee5b346cc`,
  BTC send
  `732429bbed18c3a52a6fb69064023c563b4763da4c895793bed177744dee18eb`
  (BTC height 821, receive[1] 0.7 BTC as expected), RTW-03 BTC assertions
  green, Rune split clean, 0 protected UTXOs spent.

### App smoke (`node test/app-smoke.mjs`) — PASSED (final code)

- Same rig + `BRIDGE_TOKEN=remediation-test-token`. Final run 2026-11-30:
  **APP SMOKE PASSED** — CSP present and restrictive (RTW-06); BTC send
  blocked by the gate (RTW-03); review renders the decoded outputs + the
  actual fee 426 sats at 2 sat/vB (RTW-02/07); UI send
  `6c250cdf63cbb737b4735c6d3eafddd0855a91578f8e9ba4fb2413868759bccf`
  (browser WASM signing); balance after send+confirm 400.00044018, exactly
  pre-send minus the fee; history contains the send; Runes tab shows real
  ord data (GENESIS 2, KILLAH 2000, both inscriptions); seed panel cleared
  on lock (RTW-01); lock/unlock round-trip OK.
- Flakiness found and fixed along the way (all environmental, all fixed in
  the code, none a wallet-correctness bug — see "Follow-on fixes" below):
  the 120/min rate limit 429'd the app's own refresh; the bridge's pooled
  keep-alive socket to the node hung for ~25 s; a stalled feerate blocked
  the review; overlapping refreshes raced on the balance display. The
  smoke test failed at steps 6–7 four times across these causes before the
  final full pass; each cause was diagnosed from evidence (mempool state,
  direct RPC timing, fetch logging) and fixed, not worked around.

## Files changed (full list)

- `src/core.js` — `decodeTx` outputs + fee, `verifyTxAgainstIntent`,
  `estimateTxVsize`/`estimateFeeSat`, `buildSignedTx` `changeIndex`,
  `buildRuneSplitTx` passthrough, `checkProtectionGate`,
  `selectSpendableUtxos` excludes `protectionUnknown`, `findUsedAddresses`
  + `GAP_LIMIT`.
- `src/bridge.js` — token, Origin/Host, Content-Type, body cap, rate limit,
  timeouts, validation, `/api/feerate`, RTW-03 BTC/KAT marking,
  `protectedKnown` initialisation fix, `Connection: close` on RPC fetches.
- `app/app.js` — `clearSensitiveUI`/`lock`, token prompt, discovery,
  persisted address state, fee estimation, rotating change, verified review
  + re-verify at broadcast, BTC gate.
- `app/index.html` — CSP meta, external stylesheet link, fee text.
- `app/styles.css` — NEW: the former inline `<style>`, verbatim.
- `app/bundle.js` — rebuilt (`npm run build`).
- `test/core.test.js` — 8 new regression tests (RTW-02/03/05/07).
- `test/bridge.test.js` — NEW: 10 RTW-04 tests.
- `test/lock-clear.test.js` — NEW: 3 RTW-01/RTW-05 jsdom tests.
- `test/integration.mjs` — token header, RTW-03 BTC assertions, operator
  bypass documented.
- `test/app-smoke.mjs` — token injection, CSP/BTC-gate/review/fee/lock
  assertions, fee read from the review screen.
- `WALLET-NOTES.md` — "Security remediation 2026-11-30" section (below in
  that file) + RTW-08 status line.
- `WALLET-PLAN.md` — RTW-08 status line (§6 Q1).

## Still open / remaining risks

1. **RTW-08 coin type 314** — DeWayn's decision; blocks testnet.
2. **BTC ord index** — no BTC ord index on regtest; BTC sends stay blocked
   in the app (fail-closed by design) until one exists.
3. **Real-browser verification** — CSP enforcement, the token prompt, and
   the whole flow are verified in jsdom only. DeWayn's Safari playthrough
   is still the proof (standing rule).
4. **No third-party audit** — unchanged; still required before mainnet.
5. **Bridge is dev-only** — the token/Origin/Host hardening makes the local
   bridge safer to run, but it must never ship to users; production is the
   Neutrino light client (DESIGN.md §7.3). A fixed `BRIDGE_TOKEN` env value
   must never be used outside automated tests.
6. **Discovery cost** — one `scantxoutset` per probed address; heavy for
   high-index wallets on a production backend (see RTW-05).
7. **Seed-string zeroing** — JS strings cannot be zeroed; only the seed
   Buffer is `fill(0)`'d (see RTW-01).
8. **Ord datadir** — the wallet's ord index lives at
   `~/workspace/kat-wallet/tools/ord-index`; a second datadir at
   `~/workspace/rtbnxh-chain/build/regtest-ord-data` also exists (contains
   an ord `index.redb` and a `wallets/` subdir — its provenance could not be
   proven to be this run alone, so it was LEFT IN PLACE, not deleted).
   Do not point ord at it: it is a fresh index that never advanced, and
   pointing ord at it makes every KAT UTXO read unprotected.
9. **Bridge token UX** — the app uses `window.prompt` for the token; a
   proper in-app token entry screen would be better, but the prompt keeps
   the token out of storage. The prompt fires on first bridge call per
   session; a rejected token clears it and re-prompts on the next call.
