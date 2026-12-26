# KAT Phase 9–10 — Ecosystem + Release Candidate

**Date:** 2026-12-17 · **Chain:** Killah•Audio•Tools (KAT) · **Pioneer & Creator:** DeWayn / RTBNXH
**Status: TESTNET RELEASE CANDIDATE (documentation) — MAINNET NO-GO**
**Testnet coins have NO value. Do not buy, sell, or send real funds to testnet addresses.**

> This document is the Phase 9 (ecosystem surface) + Phase 10 (release-candidate
> packaging) record. It describes what exists, what is proven, what is local-only,
> and what is **not built**. Nothing here authorizes a mainnet launch, a real-funds
> wallet release, or a bridge/L2. Status is kept strictly factual: a green harness
> is not a user-device proof, and DeWayn's own playthrough outranks every count here.

---

## 1. Release-candidate snapshot (what this RC is)

| Component | RC state 2026-12-17 | Proven where | Not yet |
|---|---|---|---|
| katd node (RandomX standalone, no AuxPoW bridge) | Testnet params live on DeWayn's desktop as a **single seed** (chain=test, peers 0, height 36 late 2026-12-16) | Desktop seed; local 3-node alpha sync to height 4 (2026-12-16) | Public seeds/hosts, external P2P handshake proof, signed reproducible release, committed fork diff |
| Premine lock D13-C | 210,000 KAT = 120 × 1,750 KAT monthly / 10 years, first tranche height 17,280, to DeWayn's locked kat1 script; block-1 capture removed | Regtest proof + unit tests (local, uncommitted) | Negative-path functional test (miner omits/redirects tranche) |
| Testnet difficulty floor | `0x1f0fffff` (~4,096 expected hashes/block); DigiShield retargets per block toward 150 s | Alpha proof, desktop mining | Mainnet floor — **still Bitcoin difficulty-1, unmineable by CPU RandomX** |
| 8IE8IE Engine portal | TESTNET-locked (tkat1 only) at 8ie8ieengine.xyz + rtbnxh.github.io/KAT-Five-Guardians/ | Live pages; gateway reads desktop node via Cloudflare quick tunnel | Stable gateway host/TLS, cert provisioning confirmed on DeWayn's phone, mobile lions confirmed by DeWayn |
| KATORDINALS WALLET | Pre-audit scaffold; v0.4.3 pre-release published by DeWayn 2026-12-15 (Windows zip + extension v0.4.2 + Android v0.4.0 debug APK) | Extension connect proven in Opera on DeWayn's machine | v0.4.3 run/connect proof, stay-unlocked + side-panel build (local, unpushed), outside audit, store release |
| Faucet | Real-claim wiring pushed live; 10 KAT drip, tkat1 only, 24 h cooldown/caps, immature-until-101 refusal | Local real drips 2×10 KAT confirmed heights 107/108 (2026-12-16) | Public claims refuse until faucet-proxy gateway runs on desktop + new tunnel re-wired + height > 101 |
| Explorer / indexer (KATORDINALS) | One-site explorer (mempool+blocks+inscriptions+runes) proven on private regtest; portal explorer/mempool tabs read via gateway | Regtest live; portal gateway reads | Public indexer host, address index on every chain, re-etch/re-inscribe after markets rebuild |
| Ordinals / Runes (ord fork) | Inscribe/etch/mint/transfer proven on regtest; genesis rune RTBNXH•GENESIS (1:0 on markets regtest) | Regtest; ord cargo suite 1,134 passed (2026-12-01) | kat1 mainnet ord support (vendored bitcoin-crate patch decision), public testnet inscriptions at scale |
| Markets / pool / rewards | Regtest builds; fees approved 2026-12-01 (see §5) | Regtest proofs | Public testnet pool (KAT Lair), AMM mechanism pick, rewards fresh-chain funding/re-bond |
| Desktop app (one window) | **v15 lagged, v16 froze on DeWayn's desktop 2026-12-16 — do not run/re-send v16.** Rollback = KAT-TESTNET-ROLLBACK-v10.zip numbered-bat flow | v10 flow mined to height 29+ on his machine | No v17+ until proven responsive-while-mining on his desktop (separate poller/state.json design held) |
| Bridge / L2 | **Documented only — NO BUILD** (§7) | — | Everything; needs DeWayn decision + audit design first |

**Supply note (reconcile before any public number):** MAX_MONEY = 21,000,000 KAT;
12.375 KAT/block, halving every 840,000 blocks; premine inside the cap.
The 2026-12-14 full audit corrected true spendable max to **20,999,987.541 KAT**;
earlier local notes quote 20,999,999.916 KAT. Quote the audited figure, and
reconcile the delta in the signed release notes — do not publish both.

Genesis line: `29/Nov/2026 — Next Hustle since 1997, one man built his own chain, no permission asked.`
Shared genesis hash prefix `0000000009997312…f4d878` — network identity is proven by
**chain + genesis pair**, never genesis alone (KAT networks share genesis).

---

## 2. Portal — gallery / faucet / explorer status

Portal = **8IE8IE Engine** (never "A.I.E. Engine"), tabbed app, one panel at a time,
TESTNET-locked. Five Guardians (FORGE / SENTINEL / PULSE / NEXUS / SOVEREIGN) are the
main representation and a **monitoring/visualization layer only** — they never modify
consensus; Dynamic Consensus Reflex is a battle-state visualizer, not a difficulty
spike or finality freeze. Placeholder lions until DeWayn supplies his own 3D lions;
engine must accept the swap without redesign. Mobile is the main audience: no blank
screens, 2D fallback when WebGL will not start, and **not mobile-done until DeWayn
confirms lions render/respond on his phone** (open repair since 2026-12-12).

Honesty rules (standing): UNKNOWN / NOT INSCRIBED / NOT_AUTHORIZED where there is no
chain data; never an invented price, volume, order, balance, or live connection.
One directed exception: wallet balance starts at **0 KAT (testnet-labelled)** until
the gateway connects. Faucet/inventory sheets open only via More, never auto-open.

### 2.1 Gallery
- Purpose: browse KAT inscriptions/collectibles with honest ownership state.
- Data path: portal → read-only gateway → desktop katd + KATORDINALS indexer.
  No gateway = gallery shows UNKNOWN/offline, never cached-as-live or invented items.
- Inscription content is untrusted: sandboxed rendering (`default-src 'none'; sandbox`,
  nosniff, sandboxed iframe / `<img>` only, never `innerHTML` of inscription bytes).
  Separate content domain is still an open mainnet item; CSP sandbox is the isolation until then.
- Status: gallery surface exists in portal; public catalogue is only as real as the
  single-seed testnet indexer behind the tunnel. Re-etch/re-inscribe/re-list after the
  2026-12-01 markets-node rebuild is still owed — do not present regtest collections
  as testnet holdings.

### 2.2 Faucet
- Rules (live wiring): **10 KAT per claim, tkat1 addresses only, 24 h cooldown,
  per-IP/daily caps, fail-closed when balance < drip or coins immature (height ≤ 101)**.
  Simulation branch deleted; no gateway = faucet offline, nothing sent.
- Gateway proxies only claim/status/tkat1-balance to the loopback faucet, with
  exact-Origin + rate + body gates; `KAT_FAUCET_PUBLIC=0` kill switch.
  CORS: exact http+https 8ie8ieengine.xyz/www + https rtbnxh.github.io
  (interim http entries to remove once HTTPS is enforced; faucet CORS https-only).
- Proven: local real drips 2×10 KAT confirmed at heights 107/108 (2026-12-16);
  earlier regtest faucet reconciled to the sat (254.62499577 KAT, 2026-12-01).
- **Blocked for public claims today:** portal still points at the old quick tunnel
  whose gateway predates the faucet proxy, so claims refuse/unreachable until the
  faucet-proxy gateway (`advanced\7-START-GATEWAY-TUNNEL.bat` in the v15 folder,
  identity-checked) runs on DeWayn's desktop, a new tunnel URL is sent and re-wired,
  and height passes 101. Quick-tunnel URLs change on restart — re-wire every time;
  tunnel window must stay open. Never claim a payout that has not happened.

### 2.3 Explorer / mempool / indexer
- One site, one shell: Home, Mempool, Blocks, Transactions, Addresses, Inscriptions,
  Runes, Search (height / block hash / txid / tkat1 address / inscription id `…iN` / rune name).
- Bridge is read-only, GET-only, loopback-origin, paginated (25/page), rate-limited;
  fees computed from input values via txindex or `null` + note — never invented.
  Chains without an ord index answer ord endpoints with an honest 502, never an empty list.
- Portal ChainAdapter contract (`kat-five-guardians/API-CONTRACTS.md`):
  `getNetworkInfo, getChainTip, getBlock, getTransaction, getMempoolInfo,
  getMempoolTransactions, getInscription, getInscriptionHistory, getRune,
  getRuneEtching, getOwnership, getIndexerStatus, getNodeStatus` →
  `{ok, reachable, data?, observation, source, observedAt, lastSuccessfulUpdate,
  latency, networkId, errors[]}` with schema validation, 5 s timeout, retry+backoff (2),
  stale handling. UnavailableAdapter returns honest unavailable.
- Status: explorer proven on regtest; portal reads are only as live as the desktop
  seed + tunnel. External P2P reachability/handshake is **unproven** (prove via online
  port checker or a second node on an open network — never direct TCP from this VM,
  whose egress proxy answers instead of the target).

---

## 3. Wallet APIs (KATORDINALS WALLET)

Non-custodial: keys generated/held on the user's device; no server sees seed/private
keys. BIP86 Taproot, SLIP-0044 coin type **3001**, path `m/86'/3001'/account'/change/index`
(registration PR satoshilabs/slips#2112 filed 2026-12-01, merge still owed).
Vault: AES-256-GCM + PBKDF2 600k (web vault); auto-lock default 15 min +
disconnect-from-site pushed live 2026-12-16. **Pre-audit scaffold — GO pre-audit
freeze / NO-GO mainnet-store-live.** Never ship a bare Windows exe: zip only,
exe + `WebView2Loader.dll` side by side, verified inside the actual zip.

### 3.1 Extension provider — `window.cat` === `window.katordinals`
Frozen request-only proxy; presence grants nothing. Before consent `getAccounts()`
is `[]` and signing rejects. Background revalidates session + origin + chain on
**every** request; exact-origin approval; public address only leaves the wallet.

| Method | Behaviour |
|---|---|
| `requestAccounts(chains?)` | Handshake + CONNECT approval popup if origin untrusted; resolves `[activeAddress]`. Chains: `kat:testnet`, `kat:regtest` only — mainnet refused in this RC. |
| `getAccounts()` | Silent probe: `[activeAddress]` if connected, else `[]` (auto-reconnect). |
| `disconnect()` | Revokes this origin's session; fires `accountsChanged []`. |
| `getNetwork()` | Current network name; switch/lock/disconnect fire events below. |
| `getBalance()` | Via gateway when connected; otherwise UNKNOWN/`0 KAT (testnet)` start per DeWayn directive — never invented. |
| `lockStatus()` | Vault lock state; locked sites may queue for unlock approval, disconnected sites may not. |
| `signPsbt({packet})` | **Only signing method.** Packet barrier validates value conservation, chain allowlist, expiry, nonce; SIGN_TX review shows You Send / inputs / fee from packet bytes, red warning on inscribed/locked inputs. `signMessage` is deliberately locked. Nothing broadcasts without explicit user confirmation. |
| `request(method, params)` | Raw IPC allowlist only: `kat_getAccounts \| kat_signPsbt \| kat_lockStatus \| kat_getNetwork \| kat_getBalance \| kat_disconnect`. Anything else rejects; key-material keys reject at any depth. |
| `on(event, fn)` | `accountsChanged` (address array or `[]`), `networkChanged`. |

Desktop connect: `katordinals://` deep link, exact-origin approval, public address
only. Side-panel/sign-without-leaving-page + stay-unlocked-till-timer are built
locally, **not pushed/tagged** — DeWayn's reload test awaited. Do not re-create the
v0.4.3 tag; future `v*` tags auto-build via his committed `release.yml`.

### 3.2 Node / gateway APIs (read-only)
- katd JSON-RPC is **loopback-only** (127.0.0.1:19332 testnet). Never expose RPC;
  only P2P 19333 may be forwarded. RPC credentials come from the node's own
  conf/cookie at runtime — never in code, logs, or docs.
- Gateway/indexer (local starter `3-GATEWAY-INDEXER-LOCAL`): GET-only allowlist
  (`/status`, `/address/<tkat1>`, `/block/<n>`, faucet claim/status/balance proxy),
  fail-closed, no keys. Public gateway still needs a host + TLS + stable domain.
- Coin control is a safety feature, not a nicety: inscription/Rune UTXOs are frozen
  so they are never spent as fees; UTXO splitting supported in wallet core.

---

## 4. Ordinals / Runes

- Scope locked: **Runes + Ordinals only** — Runes is the token mechanism; no separate
  token standard, no smart contracts, inscription layer only. Static and interactive
  inscriptions are both real; no forced video, no bloated files; 4,000,000 WU block
  weight kept. Identifier rule: token/inscription ID sits at the end of the link
  (64-hex txid + `i` + index).
- Both from the start (DeWayn, 2026-11-30): first inscription and first Rune at
  height 0/1 design intent; genesis rune **RTBNXH•GENESIS** seeded (regtest 1:0).
- Proven on regtest: inscribe / etch / mint / transfer end-to-end; ord fork suite
  788 lib + 346 integration = **1,134 passed, 0 failed** (2026-12-01). Ord must run
  with `--cookie-file <datadir>/regtest/.cookie` on the KAT rig; never `--index-sats` (H-01).
- Known limits: kat1 **mainnet** ord support needs the vendored bitcoin-crate patch
  decision (proven blocker); testnet chain=test datadir subdir is `testnet3`, not
  `testnet` — cookie/wallet paths must say `testnet3`. Markets node was rebuilt fresh
  from genesis 2026-12-01 after AuxPoW chainstate loss; re-etch/re-inscribe/re-list
  and fixture updates still owed. AuxPoW itself is superseded: **RandomX standalone/
  native, no AuxPoW bridge** (locked 2026-12-13) — do not deploy the old SHA256d
  AuxPoW binary publicly as the KAT node.
- Fees approved 2026-12-01: marketplace 1.5% buyer-side, etch 25 KAT, inscribe 5 KAT,
  launchpad 50 KAT, AMM swap 0.3%. AMM mechanism + real treasury address still open;
  markets are curated/utility-first (no junk flooding), PSBT order-book first.

---

## 5. Ecosystem map (Phase 9 surface)

RTBNXH = Recording Tools By NextHustle. K.A.T. = Killah Audio Tools (always KILLAH).
Portal (8IE8IE Engine) → gateway → katd testnet seed + KATORDINALS indexer →
wallet (extension/desktop/Android) → faucet / explorer / gallery / markets / pool
(KAT Lair) / rewards. Guardians visualize; they do not secure consensus.
Contributor rewards (Phase A, economics approved 2026-12-01): desktop nodes earn KAT,
phones earn perks; watched bond 1,000 KAT, no slashing; 1,000 KAT/month epoch cap;
score 40/40/20. Phase B consensus carve-out is **not approved, not built**.
Protocol-architecture reconciliation (65 KB moat, smart-staking locks, 60/40
protocol-liquidity vs 210,000 premine + 1,000 bond) is still owed and does not
block the portal; eligibility nulls are DeWayn's decisions — do not fill them.

---

## 6. Beginner guides

Plain-language guides live in [`guides/`](guides/):
[install](guides/01-install.md) · [mining](guides/02-mining.md) ·
[faucet](guides/03-faucet.md) · [wallet backup](guides/04-wallet-backup.md) ·
[troubleshooting](guides/05-troubleshooting.md) ·
[security & testnet warning](guides/06-security-testnet-warning.md).
Rule for every guide: one tight step at a time, exact file names, honest
"peers will be 0 / coins have no value" up front, never ask for seed words.

---

## 7. Bridge / L2 — trust boundaries (DOCUMENTED, NO BUILD)

**Decision recorded here: no bridge and no L2 is built, authorized, or implied by
this RC.** This section exists so nobody mistakes a diagram for a product.

- **What a bridge would have to trust:** whoever holds locked KAT on one side and
  mints/releases on the other (federation multisig, relayer set, or light-client
  verifier), plus the destination chain's finality and the bridge contracts/code.
  A custodial/federated bridge is a custodian: if signers collude or keys leak,
  bridged funds are gone and KAT consensus cannot claw them back. Wrapped KAT is
  an IOU from the bridge, not KAT.
- **What an L2 would have to trust:** sequencer (ordering/censorship), prover/
  validity or fraud-proof window (challenge liveness), data availability (can users
  exit if the operator vanishes?), and upgrade keys. "L2" without a forced-exit
  path that works while the operator is hostile/offline is a custodial account
  with extra steps.
- **KAT-specific boundaries:** KAT is UTXO + inscription-layer only, no smart
  contracts — there is no on-chain verifier to enforce bridge/L2 rules today.
  Guardians/portal/gateway are read-only visualization; they must never become
  signers, relayers, or mint authorities by drift. Premine tranches pay only the
  locked script by consensus; no bridge may intercept, redirect, or "wrap" them.
  Checkpoint-to-Bitcoin anchoring (regtest-proven, treasury BTC source still open)
  is timestamp evidence, not a bridge and not finality.
- **Gates before any build:** DeWayn's explicit pick of model (federated vs
  light-client vs none), written threat model, forced-exit proof on testnet,
  outside audit of bridge/L2 code + key ceremony, caps and kill-switch, and
  labelling wrapped assets as IOUs everywhere. Until then: **no deposits, no
  wrapped KAT, no L2 balances in wallet/portal, no partner claims.**

---

## 8. Release notes — RC 2026-12-17 (testnet)

**Included:** RandomX katd testnet params + difficulty floor; premine lock D13-C;
header-spam hardening (cheap nBits/context checks before RandomX hash, JIT/AES
flags, noexecstack fix); 3-node alpha sync proof; desktop single-seed testnet +
v10 rollback flow; portal TESTNET lock + gateway reads + real-faucet wiring;
wallet v0.4.3 pre-release (extension connect, auto-lock, disconnect-from-site);
explorer/indexer one-site build; beginner guides (§6).

**Known issues:**
1. Single seed, peers 0; no public seeds/hosts/IPs; external handshake unproven.
2. Faucet public claims blocked on faucet-proxy gateway + new tunnel + height > 101.
3. Quick-tunnel URL rotates on restart; portal must be re-wired each time.
4. Desktop app v15/v16 lag/freeze — rollback v10 only; no v17+ until proven on his machine.
5. Wallet v0.4.3 run/connect/balance on DeWayn's machine unproven; side-panel build unpushed.
6. Portal lions on DeWayn's phone unconfirmed; 8ie8ieengine.xyz cert was still provisioning.
7. Fork diff uncommitted (~70 paths); release manifest is UNSIGNED dev manifest;
   signing key + second-machine reproducible build unverified. SmartScreen will warn.
8. Premine negative-path test owed; reorg-under-load + multi-day stability unexercised.
9. Single-thread light-mode mining only (`generatetoaddress`); wide block-time variance
   at floor (5 s–7.5 min observed); coinbase immature for 100 confirmations.
10. Min-difficulty escape: future-dating can claim floor difficulty (bounded by +2 h /
    median-time-past) — standard testnet behaviour, revisit before public target testnet.
11. Supply-figure delta (audited 20,999,987.541 vs older 20,999,999.916) to reconcile in signed notes.
12. npm audit blocked (registry policy / missing lockfiles); Docker build blocked in this VM.

**Security limits (plain):** no leaks/cracks/holes is the standing goal, nothing is
"unhackable", and no outside audit has happened. A small testnet hashrate means a
51% attack is cheap — testnet history can be rewritten; that is why testnet coins
have no value. RPC/faucet loopback-only; tunnel exposes only the gateway allowlist.
Header-spam residual: one valid-shape invalid-PoW header still costs ~74 ms to reject
before ban; IP rotation is bounded, not eliminated. Wallet is pre-audit: do not
store real funds in it. See guide 06.

**Testnet warning (must ship verbatim in every download/README):**
> KAT TESTNET — coins have NO value, history may be reset or reorged, do not send
> real BTC/KAT or reuse a mainnet seed here. Mainnet is NO-GO until an outside
> audit and DeWayn's explicit go-ahead. Never share your recovery words with anyone.

---

## 9. Public testnet checklist (all must be true before inviting the public)

- [ ] 2–3 always-on anchor hosts (mini-PC + Pi 5 per Q26, or VPS) with public IPs,
      UPS, systemd/autostart, backups + restore test, power-cut drill passed.
- [ ] Seed decision: DNS seed domain or published fixed seeds baked into a release;
      anchors peer by addnode and stay synced ≥ 2 weeks, no unexplained stalls.
- [ ] External P2P handshake proven from an open network (online port checker /
      second node), not from this VM. Port 19333 only; RPC never exposed.
- [ ] Stable gateway + indexer host with TLS (no quick tunnel), exact-Origin CORS,
      rate limits, faucet proxy live, kill switch tested, height > 101, faucet funded
      by explicit transfer with caps shown honestly.
- [ ] Signed release: fork diff committed, SHA256SUMS + provenance, GPG signing key,
      reproducible build verified on a second machine, zip contents verified
      (exe + DLL, extension icons) before sending.
- [ ] DeWayn playthroughs passed: portal lions on his phone, wallet connect/balance,
      faucet claim landing in wallet, mining BLOCK FOUND on rollback/current package,
      explorer/gallery showing the same tip as the node.
- [ ] Monitoring live per agreed bot rules (peers/height/lag/RPC/red flags every
      15 min + immediate errors/reorgs, item/stage/blocker) — starts when alpha seeds live.
- [ ] Guides (§6) match the exact shipped files; testnet warning in every README;
      support path + reset/reorg policy published before invites go out.
- [ ] Premine negative-path test, reorg/restart/upgrade drills, indexer-divergence check.

## 10. Mainnet readiness criteria — NO-GO

**Mainnet is NO-GO today. Do not mine mainnet block 1.** Every item below is a hard gate:

1. **Outside third-party security audit** of consensus diff, RandomX integration,
   wallet, gateway/faucet, and ord fork — findings fixed + re-verified. (Hard gate
   for mainnet, real funds, and public wallet distribution.)
2. DeWayn's explicit go-ahead, after the audit — a launch without it does not happen.
3. Mainnet difficulty-floor decision (today: Bitcoin difficulty-1, unmineable by
   CPU RandomX) + difficulty simulation reviewed (incl. rental-burst stall finding).
4. Committed, signed, reproducible release; seed hosts + DNS/fixed seeds; stable
   gateway/faucet/indexer hosting with TLS; checkpoint schedule + treasury BTC source decided.
5. Public testnet ≥ 2 weeks stable (§9 complete), reward economics reviewed from
   real testnet data, runbook written (recovery ladder, upgrade, seed ops).
6. Wallet store-ready: audit, signing certs, backup-verification onboarding,
   kat1 ord support decision, separate inscription content domain.
7. Supply figure reconciled and pinned in signed notes; SLIP-0044 3001 registration merged.
8. Bridge/L2: none at launch unless §7 gates are separately met and audited.

Until all eight clear, the honest label stays: **real testnet, no mainnet, no value,
no promises.** Build functional technology that lasts.

---
*Sources: decisions.md, MAINNET-READINESS.md, ITEM2-PREMINE-LOCK-2026-12-16.md,
ITEMS3-5-PRODUCTION-PATH-2026-12-16.md, kat-testnet-starter/README-CONNECT-EVERYTHING.txt,
kat-explorer/EXPLORER-NOTES.md, kat-faucet/FAUCET-NOTES.md,
katordinals-wallet/provider/PROVIDER-API.md, kat-five-guardians/API-CONTRACTS.md,
and standing memory to 2026-12-17. Verify live heights/peers before quoting them.*
