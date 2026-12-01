# Security Verification — KAT Wallet (Phase 1, verification only)

**Audit brief:** `~/workspace/SECURITY-AUDIT-BRIEFING-2026-11-30.md` (§2 RTW-01–04, §4 RTW-05–08)
**Scope verified:** `~/workspace/kat-wallet/` — `src/core.js`, `src/bridge.js`, `app/index.html`, `app/app.js`, `app/build.mjs`, `test/core.test.js`, `test/integration.mjs`, `test/app-smoke.mjs`, `WALLET-NOTES.md`, `WALLET-PLAN.md`
**Date:** 2026-11-30 (evening EST). No code was changed. No transaction was broadcast; no real funds touched. All verification used the test mnemonic (`abandon` ×11 + `about`) and regtest only.
**Baseline confirmed independently:** `npm test` run during this verification — **13/13 pass** (BIP39/BIP86 vectors, vault round-trip, coin-control tests, runestone encoding, `buildRuneSplitTx` shape/guards).

Verdict key: **CONFIRMED** = weakness exists as described · **NOT PRESENT** = code already handles it · **CONDITIONAL** = exists only under named conditions.

---

## RTW-01 — Recovery Phrase Exposure

**Verdict: CONFIRMED**

`lock()` clears the in-memory JS variables but does **not** clear any recovery-phrase content from the DOM, and does not hide the recovery panels.

Evidence — `app/app.js:50-54`:

```js
function lock() {
  mnemonic = null; seed = null; pendingSend = null;
  $('unlock-pass').value = '';
  showScreen('unlock');
}
```

What `lock()` does **not** do (verified by grep across `app/app.js` — no other clearing call sites exist):

- `#words` — the 12 creation words rendered by `$('btn-gen').onclick` (`app/app.js:68`):
  `$('words').innerHTML = draftMnemonic.split(' ').map(...)`. Never cleared by `lock()`, `wipeWallet()`, or any other handler. `showScreen('unlock')` only adds the CSS class `hidden` to `#screen-setup` (`app/app.js:46`, `.hidden { display: none !important; }` in `app/index.html`) — the words remain in the DOM, readable by any script running in the page.
- `#seed-words` — the Advanced "Show my 12 words" panel (`app/app.js:317-319`):
  `$('seed-words').innerHTML = mnemonic.split(' ')...`. Only cleared by the explicit Hide button (`app/app.js:321`: `$('btn-hide-seed').onclick = () => { $('seed-box').classList.add('hidden'); $('seed-words').innerHTML = ''; }`). If the user shows the words and then locks (or wipes) without pressing Hide, the words stay in the DOM inside the hidden `#screen-main`.
- `draftMnemonic` (`app/app.js:56`) is set to `null` only in `btn-finish-create` (`app/app.js:80`); `lock()` and `wipeWallet()` (`app/app.js:119-126`) never clear it — so an abandoned create flow leaves the full phrase in a JS variable after lock/wipe.
- `#restore-phrase` is cleared only on a *successful* restore (`app/app.js:98`); a typed-but-unsubmitted phrase survives lock. `#create-pass` / `#create-pass2` are likewise cleared only on successful finish (`app/app.js:82`).
- The seed `Buffer` is dropped by reference only (`seed = null`); the bytes are not zeroed. This is already acknowledged in `WALLET-NOTES.md` ("Minor hardening note: the seed Buffer reference is dropped on lock but the bytes are not explicitly zeroed (`fill(0)`)").

Positive (not claimed as a failure): no phrase/key is ever logged — grep finds no `console.log` of sensitive values in `app/app.js` or `src/core.js`, and the vault stores only ciphertext (`WALLET-NOTES.md`, security checklist). The smoke test (`test/app-smoke.mjs:134-140`) asserts only that the lock screen appears and unlock works again — it does **not** assert DOM phrase clearing, so no test currently covers this.

**Remediation would need to touch:** `lock()` in `app/app.js` (clear `#words`, `#seed-words`, `#restore-phrase`, `#create-pass`, `#create-pass2`, `#send-to`, `#send-amount`; null `draftMnemonic`; hide `#words-box`/`#seed-box`; zero the seed buffer with `fill(0)` before dropping it), plus a regression test in `test/app-smoke.mjs` asserting no phrase text remains in the DOM after lock and after wipe.

---

## RTW-02 — Transaction Verification

**Verdict: CONFIRMED**

The confirmation screen displays the *intended* destination/amount from the form fields, plus only input/output *counts* from the signed transaction. It never inspects the signed transaction's actual outputs.

Evidence — `src/core.js:214-217` (`decodeTx` returns metadata only):

```js
export function decodeTx(hex) {
  const tx = bitcoin.Transaction.fromHex(hex);
  return { txid: tx.getId(), hex, inputs: tx.ins.length, outputs: tx.outs.length };
}
```

Evidence — `app/app.js:281-285` (the whole review screen):

```js
const decoded = decodeTx(hex);
pendingSend = { hex, chain: sendChain };
const lockedNote = protectedSet.size ? `\nProtected (locked, never spent): ${protectedSet.size} UTXO(s) holding a Rune or inscription` : '';
$('send-summary').textContent =
  `Send ${fmt(amountSat)} ${sendChain.toUpperCase()} to ${to}\nFee ${fmt(FEE_SAT)} ${sendChain.toUpperCase()}\nInputs: ${decoded.inputs} · Outputs: ${decoded.outputs}${lockedNote}\nTx size: ${hex.length / 2} bytes (signed on this device)`;
```

`to` and `amountSat` here come from the form (`$('send-to').value`, `parseFloat($('send-amount').value)`), **not** from the decoded transaction. Nothing in the app or core decodes `tx.outs` into addresses/values, identifies which output is change, computes the actual fee as (sum of inputs − sum of outputs), or compares the signed transaction against the approved intent. `decodeTx` is the only decoder available, and the only test for it (`test/core.test.js:111-115`) asserts it rejects garbage — no test inspects outputs.

Note: the signed transaction *is* built deterministically from those same form values in `buildSignedTx` (`src/core.js:140-194`), so today there is no observed code path that would make the signed tx differ from the form — the gap is the absence of independent verification, exactly as the finding describes. The risk is a future bug or tampered input in the build path going undetected at confirm time.

**Remediation would need to touch:** `decodeTx` in `src/core.js` (return per-output `{ address, valueSat, scriptHex }`, flag the change output, compute actual fee from input values vs output values), the review screen in `app/app.js:281-285` (render decoded outputs, reject on mismatch with intent), and `test/core.test.js` (regression tests: decoded outputs match intent; a tampered/mismatched tx is rejected).

---

## RTW-03 — Bitcoin Asset-Aware UTXO Protection

**Verdict: CONFIRMED** — verified end-to-end through the bridge's `/api/utxos` path and the app's send flow.

### What the bridge does today

`src/bridge.js:163-196` (`/api/utxos`):

```js
let protectedKnown = chain !== 'kat';
let protectedReason = chain !== 'kat' ? 'no ord index for this chain on regtest' : null;
if (chain === 'kat') {
  try {
    await ordJson('/rune/1:0'); // liveness probe
    for (const u of utxos) {
      ...
      u.protected = ins.length > 0 || runeNames.length > 0 || info === null;
      if (info === null) u.protectionUnknown = true;
    }
    protectedKnown = true;
  } catch (e) {
    protectedKnown = false;
    protectedReason = 'ord index unreachable: ' + e.message;
    for (const u of utxos) { u.protected = false; u.inscriptions = []; u.runes = {}; }
  }
} else {
  for (const u of utxos) { u.protected = false; u.inscriptions = []; u.runes = {}; }
}
return { chain, utxos, protectedKnown, protectedReason };
```

So for BTC the bridge is **honest about the unknown**: it returns `protectedKnown: false` with `protectedReason: 'no ord index for this chain on regtest'` — but it still stamps every BTC UTXO `protected: false`, i.e. "safe to spend". The `protected: false` field is the dangerous part: it is a *classification* ("unprotected") derived from *absence of data*, not from a verified lookup.

### What the app does with that

`app/app.js:268-282` (send review):

```js
const res = await bridge('/api/utxos', { chain: sendChain, addresses: scanAddresses(sendChain) });
// Coin control: on KAT the bridge tells us which UTXOs hold an
// inscription or Rune (from the local ord index). If the index is
// unreachable the protection state is UNKNOWN — the send is blocked
// rather than risking a Rune/inscription as an ordinary input.
if (sendChain === 'kat' && !res.protectedKnown) {
  return showErr('Cannot verify which UTXOs hold Runes or inscriptions — ... Send blocked to protect them. ...');
}
const protectedSet = new Set((res.utxos || []).filter((u) => u.protected).map((u) => outpointKey(u.txid, u.vout)));
const amountSat = Math.round(amount * 1e8);
const spendable = selectSpendableUtxos(res.utxos, amountSat, FEE_SAT, protectedSet);
```

The fail-closed gate is **KAT-only** (`sendChain === 'kat'`). For BTC (`sendChain === 'btc'`):

- `res.protectedKnown === false` is ignored — no block, no warning is shown to the user.
- `protectedSet` is empty (every BTC UTXO carries `protected: false`), so `selectSpendableUtxos` (`src/core.js:229-244`) treats **all** BTC UTXOs as spendable, and `buildSignedTx`'s protected-input refusal (`src/core.js:157-163`) never triggers for BTC.
- Net effect: a BTC UTXO holding an Ordinal or a Rune (e.g. BAW on mainnet) would be spent as an ordinary input with no warning. This is exactly the recorded known gap in `WALLET-NOTES.md` ("KNOWN GAP: BTC has no ord index on regtest, so BTC UTXOs carry `protected: false, protectedKnown: false` and BTC sends are NOT gated").

Contrast (KAT path is correctly fail-closed): for KAT, a per-outpoint ord lookup failure sets `u.protected = true` + `protectionUnknown = true` (`src/bridge.js:174-176`), and an unreachable index sets `protectedKnown: false` and the app blocks the send. The KAT behaviour is the model the BTC path lacks.

**Remediation would need to touch:** the bridge (`src/bridge.js:163-196` — do not stamp `protected: false` when status is unknown; e.g. return a distinct `protectionUnknown: true` per UTXO and/or stop returning `protected: false` for BTC), the app send gate (`app/app.js:268-275` — apply the `protectedKnown` block to BTC as well, or at minimum an explicit user warning + opt-in before spending unknown-status BTC UTXOs), and a BTC ord index (per `WALLET-NOTES.md`, pending) so BTC protection can become real rather than just blocked. Regression tests in `test/core.test.js` / `test/integration.mjs`: BTC send with `protectedKnown: false` is refused or warned; a BTC UTXO with unknown status is never silently selected.

---

## RTW-04 — Local Wallet Bridge Security

**Verdict: CONFIRMED**

The bridge binds loopback only, but every other control named in the finding is absent. `src/bridge.js:240-267`:

```js
const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
  if (req.method !== 'POST' || !routes[req.url]) { res.writeHead(404); res.end(JSON.stringify({ error: 'not found' })); return; }
  let body = '';
  req.on('data', (c) => { body += c; });
  req.on('end', async () => {
    try {
      const out = await routes[req.url](body ? JSON.parse(body) : {});
      ...
```

Verified absences, item by item:

| Required control | Present? | Evidence |
|---|---|---|
| Strict Origin validation (no wildcard CORS) | **No** | `src/bridge.js:241`: `Access-Control-Allow-Origin: '*'` — any website the user visits can make cross-origin POSTs to the bridge (loopback is reachable from any browser origin; `*` CORS + `Content-Type: application/json` means a malicious page can call `/api/broadcast` with a pre-signed tx or `/api/history` and read the response). |
| Host header validation | **No** | No `req.headers.host` check anywhere in `src/bridge.js` (grep: zero hits for `host` outside the RPC URL). DNS-rebinding / Host-spoofed requests are not rejected. |
| Per-launch auth token | **No** | No token generation, no `Authorization` header check on bridge requests (the only `Authorization` in the file is the node's RPC cookie, `src/bridge.js:43-46`, which is server-to-node, not client-to-bridge). |
| Require `application/json` / reject other content types | **No** | No `Content-Type` check on the request; `JSON.parse(body)` is attempted regardless. |
| Request-body size limit | **No** | `body += c` accumulates unboundedly (`src/bridge.js:247-248`); no max-bytes check, no connection destroy on oversize. |
| Address-count / response-size limits | **No** | `/api/utxos` loops over an unbounded `addresses` array (`src/bridge.js:155-161`), each triggering a `scantxoutset` RPC; `/api/history` imports all supplied addresses and returns up to 50 txs per chain with no cap on the input list. No timeout on the 120 s rescan wait (`src/bridge.js:128-137`). |
| Request timeouts / rate limits | **No** | No `server.timeout`, no per-request timeout, no rate limiting anywhere in `src/bridge.js`. |
| Chain / address parameter validation | **Partial** | Chain is validated only indirectly: `rpc()` throws `'Unknown chain: ' + chain` (`src/bridge.js:33-34`). Addresses are interpolated into RPC calls without validation (`addr(${a.address})`, `src/bridge.js:140-141`; `encodeURIComponent` is used only for the wallet path, `src/bridge.js:39`). No shape/length validation of `addresses`, `hex`, or `address` fields. |
| Loopback-only binding | **Yes (only control present)** | `src/bridge.js:273-274`: `server.listen(PORT, '127.0.0.1', ...)`; port `8787` (`src/bridge.js:272`, overridable via `BRIDGE_PORT`). |

The bridge header comment (`src/bridge.js:1-11`) itself states it "binds 127.0.0.1 only" and is "DEV ONLY (regtest)" with no server in the production path — so the exposure is bounded to a dev machine, but the finding's point stands: loopback alone does not stop a malicious website in the user's browser from reaching it, and the wildcard CORS actively enables that.

**Remediation would need to touch:** `src/bridge.js` only (server creation + each route): strict Origin allow-list (the wallet app's origin), Host header check (`127.0.0.1:8787` / `localhost:8787`), a random per-launch token (printed at startup, required as a header, stored by the app in memory), `Content-Type: application/json` enforcement, a body-size cap (e.g. 64–256 KB), caps on `addresses` array length and response size, request timeouts + a simple rate limit, and validation of `chain`/`address`/`hex` parameters before any RPC call. Regression tests: a new bridge test (none exists today — `test/` has no bridge tests) asserting cross-origin requests without the token/origin are rejected and oversized/malformed bodies are refused.

---

## RTW-05 — Persistent Address Allocation and Gap-Limit Discovery

**Verdict: CONFIRMED**

Address discovery is a fixed, small, in-memory scan — no persistence, no gap limit.

Evidence — `app/app.js:18-19, 33, 157-170, 201, 207`:

```js
const SCAN_RECEIVE = 5; // receive indices scanned for balances/UTXOs
const SCAN_CHANGE = 2;  // change indices scanned
let recvIndex = { kat: 0, btc: 0 };
function scanAddresses(chain) {
  const out = [];
  for (let i = 0; i < SCAN_RECEIVE; i++) { ... change: 0, index: i ... }
  for (let i = 0; i < SCAN_CHANGE; i++) { ... change: 1, index: i ... }
  return out;
}
$('btn-new-addr').onclick = () => { recvIndex[recvChain]++; showRecvAddr(); };
```

- **No persistence:** `recvIndex` lives only in JS memory. `localStorage` in the app holds only the vault (`VAULT_KEY`, `app/app.js:49,80,96,109,122`) — no stored "last used receive index" per chain. After a reload, the receive address resets to index 0, so the same address is re-shown and re-used across sessions (address reuse), and the "fresh address per tap" behaviour restarts from zero.
- **No gap-limit discovery:** balances/UTXOs/history scan only receive indices 0–4 and change 0–1. There is no scan-until-N-consecutive-empty-addresses (BIP44 gap limit, conventionally 20). Funds received at index 5+ (e.g. after repeated "Show next address" taps across sessions, or from an external wallet using the same seed) are invisible to balances, UTXO selection, and history.
- **Change addresses are equally fixed:** `scanAddresses` covers change 0–1, and `buildSignedTx` always sends change to change index 0 (`src/core.js:169-172` — see RTW-07), so change beyond index 1 is also unscanned.

`WALLET-PLAN.md` does not define a gap-limit or persistence rule for this (grep: no "gap" mentions outside this verification), and no test covers address-index persistence or gap-limit scanning.

**Remediation would need to touch:** `app/app.js` (`scanAddresses` → gap-limit scan, e.g. stop after 20 consecutive empty addresses; persist the last-used receive index per chain alongside the vault, or derive it from on-chain usage), `src/core.js` change-address derivation (see RTW-07), and tests (gap-limit discovery finds funds at a high index; reload restores the last-used address).

---

## RTW-06 — Restrictive Content Security Policy for the Wallet Interface

**Verdict: CONFIRMED** — there is no CSP at all.

Evidence: grep across `app/` (excluding the generated `bundle.js`) and `src/` finds **zero** occurrences of `Content-Security` / `CSP` / `http-equiv`. `app/index.html:1-5` has only `<meta charset>` and `<meta viewport>`; there is no CSP `<meta>` tag and no server to send a CSP header (the app is a static file served ad hoc — see `WALLET-NOTES.md` "How to run it": "open app/index.html in a browser … Serve over HTTP for a phone playthrough").

Relevant context for writing the policy (all verified in the sources):

- `app/index.html` contains a large inline `<style>` block (lines 6–~100) and no inline `<script>` — scripts are loaded from `./bundle.js` (`app/index.html:213`).
- `app/app.js` sets `innerHTML` in several places (e.g. `app/app.js:26,68,296,318`); values passed through it are escaped via `escapeHtml` (`app/app.js:25`) except for the static markup — a CSP alone would not fix an `innerHTML` injection if escaping were ever missed, but the current escaping is the mitigation in place.
- `app/build.mjs:20` inlines the tiny-secp256k1 WASM as a `data:` URL (`loader: { '.wasm': 'dataurl' }`), and `app/wasm-loader-shim.js` instantiates it — a restrictive CSP must account for WASM compilation from a data URL (`wasm-unsafe-eval` / `script-src` handling), or the policy will break signing in the browser. This is a design constraint for the remediation, not a reason to skip the CSP.
- No third-party scripts, analytics, or tracking exist (per `WALLET-NOTES.md` security checklist; the bundle is self-contained), so a tight policy (`default-src 'none'`, `script-src 'self'`, `style-src 'self'` with the inline `<style>` moved to a file or hashed, `connect-src http://127.0.0.1:8787`, `img-src 'self'`, `object-src 'none'`, `base-uri 'none'`) is feasible.

**Remediation would need to touch:** `app/index.html` (CSP `<meta>` tag — the only enforcement mechanism available for a static file — and moving the inline `<style>` to an external stylesheet or adding a hash), `app/build.mjs` / `app/wasm-loader-shim.js` if the WASM data-URL instantiation conflicts with the chosen policy (verify in a real browser), and a smoke test asserting the policy header/meta is present and the app still signs (the existing `test/app-smoke.mjs` exercises the real bundle, so it would catch a CSP-induced signing break).

---

## RTW-07 — Fixed Transaction Fee Assumptions and Repeated Change-Address Derivation

**Verdict: CONFIRMED** — both halves present.

**Fixed fee.** `app/app.js:17`:

```js
const FEE_SAT = 1000;
```

The fee is a hardcoded 1,000 sats for every send regardless of transaction size (input/output count) or network conditions. It is used in selection and signing (`app/app.js:279-280`) and displayed as a fixed fact in the UI (`app/index.html`: "Network fee: 1,000 sats (fixed on regtest)"). There is no fee estimation (no `estimatesmartfee` call in the bridge, no vbyte-based calculation in core or app), no fee-rate input, and no check that 1,000 sats is adequate for a large multi-input transaction — underpayment risks a stuck transaction, overpayment wastes funds on small ones. The dust-change guard (`src/core.js:148`, change < 546 sats rejected) is the only fee-adjacent sanity check.

**Repeated change-address derivation.** `src/core.js:169-172` inside `buildSignedTx`:

```js
if (changeSat > 0) {
  const changeKey = deriveTaproot(seed, network, { account: 0, change: 1, index: 0 });
  tx.addOutput(changeKey.output, BigInt(changeSat));
}
```

Every send returns change to the **same** change address (change index 0, account 0) — no rotation, no tracking of which change index was last used, no parameter for it. Consequences verified in the code: (a) change outputs from all sends accumulate at one address (address reuse, linkability); (b) combined with RTW-05's fixed scan (change 0–1), change handling only works because the address never moves — fixing RTW-07's rotation without fixing RTW-05's discovery would lose change. The two findings are coupled.

**Remediation would need to touch:** `src/core.js` (`buildSignedTx` — accept a change-derivation parameter / next-change-index, and ideally a fee-rate parameter so the fee is computed from estimated vbytes), `app/app.js` (replace `FEE_SAT` with fee estimation via the bridge — e.g. a new `/api/feerate` route using `estimatesmartfee` — or at minimum a size-based fee, and track/persist the next change index), `src/bridge.js` (fee-rate endpoint), and tests (`test/core.test.js`: change goes to a fresh index per send; fee scales with tx size).

---

## RTW-08 — Placeholder KAT Coin-Type Derivation Standard

**Verdict: CONFIRMED** — explicitly recorded as a placeholder in the code itself.

Evidence — `src/core.js:24, 30, 37` (all three KAT networks carry the identical marker):

```js
katMain:    { ..., coinType: 314, slip44Note: 'PLACEHOLDER — see WALLET-PLAN.md §6 Q1', },
katTest:    { ..., coinType: 314, slip44Note: 'PLACEHOLDER — see WALLET-PLAN.md §6 Q1', },
katRegtest: { ..., coinType: 314, slip44Note: 'PLACEHOLDER — see WALLET-PLAN.md §6 Q1', },
```

The coin type feeds every KAT address via the BIP86 path `m/86'/${network.coinType}'/${account}'/${change}/${index}` (`src/core.js:69`). `WALLET-PLAN.md:239-242` (§6 Q1, open question) states:

> **1. KAT SLIP-0044 coin type.** BIP86 derivation needs a coin type for KAT. `314` is used as a clearly-marked placeholder in v1. The correct value [must be registered/verified] … it later changes all addresses, so it must be settled before testnet.

And `WALLET-NOTES.md` ("What's stubbed / pending"): "**KAT SLIP-0044 coin type `314` is a PLACEHOLDER** … It is NOT verified/registered. Changing it later changes every KAT address — it MUST be settled before testnet."

There is no evidence in the tree that 314 is registered to Killah Audio Tools in SLIP-0044 (and 314 is in the range other projects may claim); the finding is therefore confirmed as an open production blocker, not a code bug — the code is honest about it, but the standard is unresolved. Note the blast radius: changing the coin type changes **every** KAT address, so any wallet funded on regtest/testnet under 314 would need migration. This is also why the audit's NO-GO for mainnet stands on this item alone.

**Remediation would need to touch:** a decision + SLIP-0044 registration (or documented selection of a registered value) recorded in `WALLET-PLAN.md` §6 Q1 and `~/workspace/rtbnxh-chain/decisions.md`; then `src/core.js` `NETWORKS` coin types, `WALLET-NOTES.md`, and the test vectors in `test/core.test.js` (KAT HRP test, `test/core.test.js:57-66`) — plus a migration note for any existing 314-derived addresses. No code change should be made until the registered value is settled.

---

## Summary Table

| Finding | Verdict | One-line evidence |
|---|---|---|
| RTW-01 Recovery phrase exposure | **CONFIRMED** | `lock()` (`app/app.js:50-54`) clears JS vars only; `#words` (`app/app.js:68`) and `#seed-words` (`app/app.js:318`) stay in the DOM, hidden by CSS class only; `draftMnemonic` never cleared on lock/wipe. |
| RTW-02 Transaction verification | **CONFIRMED** | `decodeTx` returns only `{txid, hex, inputs, outputs}` (`src/core.js:214-217`); review screen shows form-field destination/amount + counts only (`app/app.js:281-285`). |
| RTW-03 BTC asset-aware UTXO protection | **CONFIRMED** | Bridge stamps all BTC UTXOs `protected: false` with `protectedKnown: false` (`src/bridge.js:187-192`); the app's fail-closed gate is KAT-only (`app/app.js:272`), so BTC sends spend unknown-status UTXOs silently. |
| RTW-04 Local bridge security | **CONFIRMED** | Wildcard CORS `Access-Control-Allow-Origin: '*'` (`src/bridge.js:241`); no Origin/Host validation, no auth token, no Content-Type check, no body-size limit, no rate limit/timeout; loopback bind is the only control (`src/bridge.js:273`). |
| RTW-05 Persistent address allocation / gap limit | **CONFIRMED** | Fixed scan receive 0–4 / change 0–1 (`app/app.js:18-19,157-170`); `recvIndex` in-memory only (`app/app.js:33,207`); no gap-limit scan, no persisted last-used index. |
| RTW-06 Restrictive CSP | **CONFIRMED** | No CSP anywhere — zero `Content-Security` hits in `app/`/`src/`; `app/index.html` has only charset/viewport meta tags; no server to send a CSP header. |
| RTW-07 Fixed fee / repeated change address | **CONFIRMED** | Hardcoded `FEE_SAT = 1000` (`app/app.js:17`), no estimation; change always to `{change: 1, index: 0}` (`src/core.js:170`). |
| RTW-08 Placeholder KAT coin type 314 | **CONFIRMED** | `coinType: 314` + `slip44Note: 'PLACEHOLDER'` on all three KAT networks (`src/core.js:24,30,37`); open question `WALLET-PLAN.md:239-242`; must settle before testnet. |

**Overall:** 8 of 8 findings **CONFIRMED** against the current local source. None were found to be already handled or absent. The KAT-side coin control (ord-backed protection, fail-closed on unreachable index, signer refusal of protected inputs) is genuinely in place and is the correct model for the BTC side — but it does not cover BTC (RTW-03), and the bridge (RTW-04) and the lock/clear behaviour (RTW-01) are the highest-severity items alongside RTW-03, since they are reachable from a web page / a locked-but-inspectable DOM today. RTW-08 is a decision blocker rather than a code defect. No finding requires disputing the audit brief.
