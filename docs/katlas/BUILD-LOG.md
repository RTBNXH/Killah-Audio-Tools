# KATLAS BUILD LOG (2026-12-26, authorized "build it all")

Launch height: 2671 (live testnet tip read from gateway /status at build start).
Repo note: ~/workspace/kat-five-guardians has NO local .git (changes are pushed
via the Muse GitHub snapshot sync by the parent) — per-phase "commits" are
recorded here as checkpoints; no local commit hashes exist to report.
Indexer storage note: brief says SQLite tables, but this gateway's indexers
(domains/runes) derive state on read from the confirmed-inscription map with a
parse cache — no SQLite exists in tools/testnet-gateway.mjs. Following the
existing repo pattern (derive-on-read, same as domains); flagged as a
deliberate pattern match, not an omission.

## P1 — indexer (src/katlas.js + gateway routes) — DONE (code+tests)
- src/katlas.js: unlock math (closed-form rank, brute-force verified
  rings 0-3 in tests; genesis 10,000 at launch 2671; +100/block;
  full unlock launch+999,900; cap 100M), claim/build parsing
  (strict keys, 65,000 B cap, palette of 24 block types), registry
  (first-claim-wins, builds judged creator == CURRENT canonical
  owner — mirrors domain site updates; NOTE: a claim transfer
  therefore retires the previous owner's builds from the canonical
  view, same as domains), views (status/plot/build/map/owner).
- Gateway routes in tools/testnet-gateway.mjs: GET /katlas/status,
  /katlas/plot/<n>, /katlas/build/<n>, /katlas/map, /katlas/owner/<addr>.
- tests/katlas.mjs PASS (math, parse, registry, HTTP routes,
  presence). Existing suites re-run: kat-domains PASS,
  kat-namespaces PASS, tools/testnet-gateway.test.mjs fail 0.

## P2 — portal KATLAS tab + map + claim — DONE (code+tests)
## P3 — voxel viewer — DONE (code; canvas isometric, neighbors dimmed)
## P4 — build editor — DONE (code; palette/layers/size guard/owner recheck)
## P5 — presence relay — DONE (code+tests)
- src/katlas-ui.js embedded via tools/build-website.mjs (panel
  #panel-katlas, tab ["katlas","KATLAS"] after Domains). Map:
  canvas, pan/zoom, genesis + frontier from live unlockedCount,
  claimed colored (gold = mine), tap -> plot panel; Claim uses
  FORGE prepare/signAndBroadcast with extraServiceFeeSat =
  100,000,000 (1 KAT) + fresh /katlas/plot preflight immediately
  before prepare; funded FORGE recovery turns Claim/Publish into
  RETRY REVEAL ONLY (never a fresh charge). Viewer: 2D-canvas
  isometric (no WebGL -> never blanks; fallback note element),
  neighbor builds rendered dimmed. Editor: 32x32 grid x 64 layers,
  24-block palette, payload byte counter, >65,000 B publish
  blocked with named feedback, owner re-checked before sign.
  Presence: POST/GET /katlas/presence (gateway, in-memory, 15s
  TTL, exact-Origin POST gate like broadcast); portal labels it
  relay presence, NOT on-chain.
- Portal size cap raised 1168 -> 1192 KB in build-website.mjs
  (repo history-note pattern; new size 1,177,274 B) and the stale
  caps in tests/run.mjs (was 1088 KB) + website/check-site.mjs
  synced to 1192 KB. NOTE: tests/run.mjs was ALREADY failing
  before KATLAS on that stale 1088 KB cap; with the cap synced it
  now proceeds and fails at a PRE-EXISTING assert 'live
  rune/inscription tiles clickable via openLive' —
  openLive("inscriptions" exists nowhere in tools/ or src/
  (portal source drift from an earlier rebuild, unrelated to
  KATLAS; flagged, not fixed here). check-site: 196 ok, no FAIL.
  tests/katlas-ui.mjs PASS (panel/wiring/labels + no tab stripped).
- Embed lesson: build pipeline stripComments only strips
  line-leading // comments; trailing // comments in katlas-ui.js
  broke the minified embed on first build — removed, re-verified
  embedded script parses (node --check).

## Deploys — PENDING (exact blockers)
- Portal (GitHub Pages): website/index.html and docs/index.html
  built byte-identical locally (md5 c20b5be157764add033be83e2ba9086e,
  1,177,274 B). This workspace has no .git; publishing runs through
  the parent's GitHub snapshot sync. Live 8ie8ieengine.xyz checked
  2026-12-26: no panel-katlas yet.
- Gateway (anchor): /katlas/* answers NOT_FOUND live. Deploy =
  apply the katlas diffs onto the HOST gateway file (host carries
  patches the repo lacks — never overwrite wholesale) + add
  src/katlas.js beside it in /opt/kat-services/ + restart
  kat-gateway.service. BLOCKED: SSH from this VM is reset by the
  egress proxy (198.19.0.1:3128) for both the default key and
  ~/.ssh/kat-anchor.pem; AWS reauth also outstanding per parent
  context. Code + tests shipped; deploy pending a working host path.

## P6 — Explorer rebuild + production-cost evaluation — DONE (code+tests)
- Gateway (tools/testnet-gateway.mjs): latestBlocks now exposes
  nonce (already stored from getblock) + intervalSec, and takes
  ?before=<height> pagination; /txs gains cursor pagination
  (?cursor=<height>:<index>, response nextCursor, blockTxIndex per
  tx). Existing /txs array shape preserved (old explorer JS safe).
  Broadcast reuses the existing POST /api/tx/broadcast (exact-
  Origin gated) — no duplicate endpoint added.
- Portal: src/explorer-ui.js + src/kat-evaluation.js embedded;
  new bx app spliced at the TOP of panel-explorer (sub-nav Home |
  Blocks | Transactions | Broadcast + search wired to gateway
  /search; header card with Height/Peers/Mempool/Inscriptions;
  Latest Blocks + Latest Transactions with View All; Blocks table
  Number/Hash/Mined At/Mined In/Tx Count/Size/Nonce/
  Confirmations with Load more; Transactions table Tx Hash/
  Block/Input Count/Output Count/Output (KAT) with cursor Load
  more; Broadcast view with local hex validation + named
  feedback; detail views for block/tx/search). Dark cards
  (#14161c on #0b0b0e), blue accent, tables scroll-x on mobile.
  ALL pre-existing explorer content below it untouched.
- Evaluation (Amendments 1+2): header "KAT Evaluation
  (production-cost model)", value = live production-cost floor
  from /status hashrate (or difficulty-derived), sub-label
  "Production-cost floor — NOT A MARKET PRICE. KAT is not listed
  on any exchange. Testnet coins have no value." No live data ->
  "EVALUATION UNAVAILABLE — live chain data required". No 24h
  change, no arrows, no hype words. "How is this calculated?"
  panel: Layer 1 formula + live inputs + scenario table (at
  147 s avg block: 1 MH/s $0.0055, 10 MH/s $0.0550, 100 MH/s
  $0.5499, 1 GH/s $5.4994 — amendment's ~$0.55/~$5.50), Layer 2
  utility inputs + live counts (inscriptions/trades/listings/
  KATLAS claims), Layer 3 scarcity (20,999,987.541 max, 12.375
  reward, 840,000 halving, premine 210,000 = 120 x 1,750/mo x
  10 y), and the exact reference-range line. Live testnet floor
  at ~3 H/s honestly computes to $0.0000 — not fudged.
- Size cap raised 1192 -> 1216 KB (builder + run.mjs +
  check-site synced, dated history note). Built portal:
  1,203,857 B, md5 8e546cb8487b3982dd6b14ca7311e598,
  website/ = docs/ = lite byte-identical.
- Tests: tests/explorer-p6.mjs PASS (evaluation fixed-input math
  + scenarios + exact labels + unavailability; gateway nonce/
  interval/confirmations + before/cursor pagination over a real
  synced test indexer; built-portal wiring + label asserts + no
  24h-change in bx app + old features intact).

## Final test matrix (2026-12-26)
- tests/katlas.mjs PASS; tests/katlas-ui.mjs PASS;
  tests/explorer-p6.mjs PASS; website/check-site.mjs 196 ok,
  no FAIL; tools/testnet-gateway.test.mjs fail 0;
  tests/kat-domains.mjs PASS; tests/kat-namespaces.mjs PASS.
- tests/run.mjs: fails ONLY at the pre-existing assert 'live
  rune/inscription tiles clickable via openLive' —
  openLive("inscriptions" exists nowhere in tools/ or src/
  (portal-source drift predating KATLAS; was masked by the stale
  1088 KB size-cap abort). NOT fixed: runes tile code is outside
  the KATLAS/P6 scope. Flagged for a separate fix.
- tests/explorer-gateway.mjs: pre-existing fake-DOM drift —
  harness lacked document/window addEventListener used by the
  shipped explorer JS since 2026-12-25; harness repaired here
  (no-op listeners, test-only) taking the suite from 2 oks to
  15 oks; it then fails at a SECOND pre-existing drift
  (line 354, live rune rows /mints 3/ text). Also flagged, not
  fixed (runes rendering, out of scope).

## Deploy status (final)
- Portal: built locally, docs/ synced byte-identical; publishing
  to GitHub Pages runs through the parent's snapshot sync (this
  workspace has no .git). Live 8ie8ieengine.xyz does not have
  the KATLAS tab / bx Explorer yet.
- Gateway: /katlas/* and the new /blocks//txs fields are NOT on
  the anchor yet (live /katlas/status = NOT_FOUND). Deploy =
  apply diffs onto the HOST gateway file in /opt/kat-services/
  (host carries patches the repo lacks — never overwrite
  wholesale), add src/katlas.js beside it, restart
  kat-gateway.service. BLOCKED from this VM: SSH reset by the
  egress proxy for both keys; AWS reauth also outstanding.
  Until then the portal shows honest UNKNOWN for KATLAS and the
  bx Explorer falls back to the fields the live gateway has
  (nonce/interval/cursor simply absent -> UNKNOWN / single page).

## Phone tap-path for DeWayn (after portal publish + gateway deploy)
1. Hard-refresh 8ie8ieengine.xyz -> Explorer tab: new dark
   header on top (Height/Peers/Mempool/Inscriptions live),
   KAT Evaluation value + "How is this calculated?" layers.
2. Blocks -> table loads, Load more pages back; tap a height
   for block detail. Transactions -> table + Load more; tap a
   tx for detail. Broadcast -> paste a signed testnet raw tx
   hex -> Broadcast -> named accept/reject.
3. KATLAS tab: map renders (genesis gold center), tap a genesis
   plot -> Claim (1 KAT + fees itemized) or View; claim one,
   then Build -> editor -> Publish; open the plot on a second
   device for presence dots (labelled relay, not on-chain).

## P7 Kingdom move (DeWayn 2026-12-26 02:57 EST)
Move EVERYTHING in the top-level "Guardians" tab into the "Kingdom" tab as a
selectable "Guardians" sub-tab (Kingdom sub-nav), then remove the top-level
Guardians tab. Same idempotent single-copy declutter pattern the build already
uses for Command/Armory. Baseline before change: build idempotent, portal
1,203,857 B, md5 8e546cb8487b3982dd6b14ca7311e598 (website=docs=lite),
check-site 196 ok / 0 fail, ui-navigation PASS, katlas/katlas-ui/explorer-p6/
kat-domains/kat-namespaces PASS.

### Guardians feature inventory BEFORE (parity checklist — all must survive)
Panel #panel-guardians contents (5,697 B inner):
1. H2 "The Five Guardians" + intro ("Tap a lion for its full breakdown...")
2. Lion strip: 5 cards [data-lion-select=forge|sentinel|pulse|nexus|sovereign]
   with icon faces, part + role labels, aria-pressed state
3. .lion-note (generated icons / final 3D pending)
4. <article id="g-detail"> — JS-rendered lion breakdown: role/part/ability,
   PROTOCOL IT RUNS buttons, docking, palette, inscription status,
   g-actions row, g-function line; updates g-viewer-link href per lion
5. H2 "Fusion prototype v2.1" + description + viewer-guide touch text
6. Generated GUARDIANS NATIVE LION VIEWER (#g-viewer, data-lion-viewer=
   "guardians"): canvas, Fuse into Katordi / Reverse / fusion slider /
   status, 5 focus chips [data-lv-lion], Jaguar Blaze Blade details
   (visual only · NOT MINTED); drag-to-rotate ring; home+guardians viewer
   instances share focus state (__lionViewerFocus/__selectLion)
7. #g-viewer-link -> prototype-v2.1.html?focus=<lion> full-screen
Routes in: top tab; data-goto="guardians" (Home lion strip + Open Guardians
button + inscription-panel chips, many with data-lion); hashes #guardians and
#guardians/<lion>; [data-lion] click -> select+selectLion; More menu
"Guardians" button (data-more-nav="guardians").
Routes out (must keep working from inside Kingdom): g-detail protocol
buttons (forge/mempool/overview/command/ordinals/runes/explorer), viewer
fullscreen link.

### Plan
- build-website.mjs kingdomHtml: add Guardians sub-tab button (after
  Ministries) + #km-sub-guardians subpanel with <!--KM-GUARDIANS-INNER-->.
- kingdomJs subs list += "guardians".
- Declutter move: extract panel-guardians inner (first build) or
  km-sub-guardians inner (rebuilds), remove the section, inject into Kingdom.
- TABS: drop ["guardians","Guardians"]; select(): #guardians[/<lion>] and
  data-goto="guardians" alias to kingdom/guardians (lion focus preserved);
  #kingdom/guardians selects the sub-tab directly.
- More menu: drop the Guardians entry (Kingdom entry already there — same
  precedent as Command/Armory).
- Tests updated for the new structure only (check-site slices + tabs list,
  ui-navigation TABS + hash/kingdom-guardians coverage, katlas-ui panel list).

### P7 implementation + verification (2026-12-26)
- build-website.mjs: kingdomHtml gained the Guardians sub-tab button (after
  Ministries) + #km-sub-guardians subpanel; kingdomJs subs += "guardians";
  declutter move extracts panel-guardians inner (first build) / km-sub-
  guardians inner (rebuilds) and removes the section; TABS drops
  ["guardians","Guardians"]; select() aliases #guardians[/<lion>] and
  data-goto="guardians" to kingdom/guardians with lion focus preserved
  (#kingdom/guardians hits the sub-panel via the existing kingdom/<sub>
  rule); More menu drops its Guardians entry (Kingdom entry already there).
- PARITY: moved inner content BYTE-IDENTICAL to the old panel-guardians
  inner (5,697 B). All 7 inventory items present inside #km-sub-guardians.
- New build: 1,203,889 B (+32 B net), md5 eaf530b8151b0dfa8b87a71fc777e503,
  website = docs = lite byte-identical; build idempotent (2nd run same md5).
- Tests: check-site 197 ok / 0 fail (196 baseline + 1 new Kingdom-move
  check); ui-navigation 364 checks PASS via stub-DOM tap test — Kingdom tab
  -> Guardians sub-tab, lion tap -> breakdown, slider scrub p=0.50, Fuse ->
  target 1, Reverse -> target 0, Home lion card -> Kingdom/Guardians +
  SENTINEL breakdown, #guardians/nexus -> Kingdom/Guardians + NEXUS
  breakdown, #kingdom/guardians -> sub-panel, More menu 8 items all route,
  all 12 remaining tabs route. katlas, katlas-ui, explorer-p6, kat-domains,
  kat-namespaces + 15 more suites PASS.
- Pre-existing failures, verified IDENTICAL on the baseline build (not
  caused by P7): tests/run.mjs openLive abort (line 596, known);
  explorer-gateway /mints 3/; forge-logo-rune-send; forge-signing;
  portal-fixes-2026-12-22; reveal-previews-2026-12-22; runestone
  (desktop copy byte-identical).
- DeWayn phone tap-path: hard-refresh 8ie8ieengine.xyz -> Kingdom tab ->
  Guardians sub-tab -> tap a lion (breakdown + viewer focus); Fuse /
  Reverse / slider in the viewer; Home lion cards also land there.
- Published (GitHub push-files, RTBNXH/KAT-Five-Guardians main):
  04c7063295 docs/index.html; 9860c960dd website/index.html;
  ca6b8c8430 builder + check-site + ui-navigation + katlas-ui.
  Sync record advanced (92 entries).
- LIVE VERIFIED: https://8ie8ieengine.xyz/ served the pre-Kingdom build
  (8e546cb8) for the first ~1 min of Pages rebuild, then flipped to
  eaf530b8151b0dfa8b87a71fc777e503 (1,203,889 B) and stayed there across
  4 fetches over ~3 min — the older in-flight publish had already landed
  BEFORE the P7 pushes (commits 838daf3090/f9e2a41e18), so no late
  overwrite; remote head = ca6b8c8430 (P7 batch 3).
