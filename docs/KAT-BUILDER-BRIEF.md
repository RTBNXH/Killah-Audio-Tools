# KAT Builder Brief — for the second AI joining the KAT blockchain team

**Owner:** DeWayn — Pioneer & Creator, RTBNXH (never call him "founder" anywhere).
**Coordinator:** A.I.M. (Artificial Intelligent Mind) — DeWayn's assistant. Bring questions and results to A.I.M.; A.I.M. brings decisions to DeWayn. Do not go around A.I.M. to DeWayn with half-built work.
**Date:** 2026-12-01. **Status of the chain:** built and working on a private regtest only. Mainnet is NO-GO. Nothing here touches real money.

## How to use this brief

You are joining a team that already has a working chain, wallet, ord indexer, markets engine, and rewards design — all on regtest. Your job is the **public-facing websites**: the market, the indexer front-end, the mempool-style explorer, and the inscribe/etch page. Read this whole brief before writing code. Everything marked LOCKED was decided by DeWayn himself — never change it, never re-litigate it. Everything marked PROPOSED or OPEN is his call, not yours — build it as a configurable parameter and ask.

## 1. The chain in one page

**Killah•Audio•Tools (KAT)** is DeWayn's own Bitcoin fork — still part of Bitcoin like an L2 (Fractal/Stacks style), inscription layer only, **no smart contracts**. It exists so musicians own their work: functional tokens, NFTs, and inscriptions that actually do something.

| Fact | Value (LOCKED) |
|---|---|
| Chain name / ticker | Killah•Audio•Tools / **KAT** |
| Genesis line | "29/Nov/2026 — Next Hustle since 1997, one man built his own chain, no permission asked." |
| Max supply | **21,000,000 KAT**, premine **210,000 KAT (1%) inside it**, block-1 coinbase only, slow-drip distribution over years as DeWayn decides |
| Emission | **12.375 KAT/block** starting, halving every **840,000 blocks** (~4 yrs). No tail emission. |
| Block time | 150 seconds |
| Difficulty | **DigiShield** (Dogecoin formula, /8 filter, −25%/+50% clamps) |
| Merged mining | **From day one** (AuxPoW chain ID 0x4B41 — hook only so far, NOT implemented) |
| Ordinals + Runes | **Both from height 0/1** |
| Genesis rune | **RTBNXH•GENESIS** (seeded at launch) |
| Checkpoints into Bitcoin | Every Bitcoin block (~10 min), fees paid by the treasury from the premine pool. OPEN GAP: the pool holds KAT, checkpoints need BTC — treasury needs a BTC source before testnet. |
| Consensus base | Bitcoin Core **v29.0** (commit f490f5562d4b20857ef8d042c050763795fd43da), ord **0.29.1** (commit d2ff0a789033e3d784048a23e856f15c54e88806) |
| Magic / ports | Magic "KAT!"; P2P 29333, RPC 19333, testnet 49333/39333, regtest 19444. Ord `--chain kat`, RPC 19443. |
| Address formats | Mainnet bech32 HRP **kat** (kat1...), testnet **tkat**, regtest **bcrt** in current binaries (rust-bitcoin cannot represent custom HRPs — regtest uses Bitcoin's format; mainnet keeps kat). Base58 prefixes K/k. |
| Wallet tiers | Both: phones = light wallet, perks only; desktop contributor nodes = reward-eligible |
| Rewards | Paid in **KAT**. Watched bond **1,000 KAT** (spend it, lose eligibility, no slashing). Monthly epochs, cap **1,000 KAT/month**. |
| Anchor hardware | Both: mini-PC primary + Raspberry Pi 5 second seed, UPS in front of both |
| License | **AGPLv3** for DeWayn's from-scratch code (standing rule for his repos). Upstream code keeps its own license (ord stays CC0 1.0). |
| Inscriptions | Static images fine but NOT static-only — his interactive apps count as inscriptions too. No forced video, no bloat. He sets the rules. |

**Money on regtest is fake.** The only coins ever mined are regtest coins. No real BTC has been mined or sent. Never present a regtest balance, sale, or transaction as real.

## 2. The people and the rules that never change

- **DeWayn builds it; he is not a "founder."** Title is Pioneer & Creator. Next Hustle began in **1997**. New York hip-hop is his main thing.
- **Real function over demos.** A control counts as working only when it drives a real node, a real send, or a real state. Label what is not yet real, plainly. Never claim a fix until tests demonstrate it.
- **His playthrough is the proof.** No harness outranks DeWayn testing it himself on his iPhone in Safari. Build for the browser first; mobile web before native wrappers.
- **Security line (his words):** "very secure, no cracks, no leaks, no holes, no back doors — this is people's money." Nobody honest promises zero holes forever; the proof is open code + a third-party audit before real money touches anything. **No third-party audit has happened yet — that is why mainnet is NO-GO.**
- **Non-custodial, always.** Keys are generated and held on the user's device/browser only. No server ever sees private keys or seed phrases. No custodial accounts, ever.
- **Never send, promise, or move real assets** without DeWayn's explicit authorization for that exact move.
- **Never invent numbers.** Every number shown in a UI comes from the regtest index or is labelled a placeholder. Never present a fee, price, volume, or supply figure you did not read from the chain or this brief.
- **Token ID rule:** the identifier sits at the end of the link. Inscription IDs are NOT Rune IDs — never present one as the other.
- **Branding:** the KAT token logo is the **KAT Emblem** (black panther head on red circle, cyan pulse line) — it is the MAIN logo. The **KAT wordmark** (emblem + "K.A.T. KILLAH AUDIO TOOLS") is the secondary/header logo. Source files: `~/workspace/user/media_library/image/KAT_Emblem.png` (md5 63115b3dfb7a4d15495c9c8f48da93c0) and `~/workspace/user/media_library/image/KAT.jpg` (md5 cec5c7718504f786519ba9fee8f6272c). Copies in `~/workspace/rtbnxh-chain/assets/` and `~/workspace/kat-wallet/assets/`. Always call it **AlienTechArcade / ATA**, never "Nintendo clone". Always write **K.A.T.** with dots.

## 3. What already exists — do not rebuild it, build on it

### GitHub (account RTBNXH, https://github.com/RTBNXH)

| Repo | What's in it | Status |
|---|---|---|
| `RTBNXH/Killah-Audio-Tools` | Chain: DESIGN.md, decisions.md, MASTER-BLUEPRINT.md, SBOM.md, REPRODUCIBLE-BUILD.md, security-audit + fork package (CORE-DIFF.patch), build notes | Main at 2680b87e (2026-12-01). Docs + audit package. The 7.3 GB build trees are NOT in the repo. |
| `RTBNXH/KAT-Wallet` | Wallet v1 + ord wiring (main 75cd27aa); `security-remediation` branch holds the RTW-01..07 fixes | Main = v1. Do not push to main without A.I.M. |
| `RTBNXH/KAT-Ord` | Full ord 0.29.1 fork source (main 6688b559); `security-remediation` branch holds ORD-01..05 fixes | Main = fork source. License CC0 1.0 (ord's own). |
| `RTBNXH/KAT-Markets` | **NOT CREATED YET.** DeWayn creates repos himself in his browser (the agent app cannot create repos — 403). When it exists, push markets v1 + README (with a "## Latest — newest first" section at the top) + AGPLv3 LICENSE, in ≤1.5 MB text-only batches. | Waiting on DeWayn. |

**Every repo README shows the newest update first** — a "## Latest — newest first" section at the TOP. Every step that lands goes to the top of that list. (DeWayn's standing rule, 2026-11-30.)

### Local workspace (`~/workspace/`)

| Project | Path | What it is |
|---|---|---|
| Chain | `rtbnxh-chain/` | DESIGN.md, decisions.md (the locked record), MASTER-BLUEPRINT.md, `build/core/` (the 8-file fork diff on Core v29.0), `build/ord/` (the 10-file ord fork, +251/−27 vs 0.29.1), `build/STEP2-NOTES.md`, `build/STEP3-NOTES.md`, `build/Q29-FIX-NOTES.md`, `rewards/` (Phase A rewards work) |
| Wallet | `kat-wallet/` | WALLET-PLAN.md, WALLET-NOTES.md, `src/core.js` (BIP39, BIP86 Taproot for KAT+BTC, AES-256-GCM vault PBKDF2 600k, manual Taproot signing), `src/bridge.js` (dev-only localhost bridge 127.0.0.1:8787, never sees keys), `app/` web UI (2.5 MB bundle). **Full PSBT support is being built right now by another agent — do NOT touch PSBT files or backup-verification work.** |
| Markets | `kat-markets/` | MARKETS-PLAN.md, MARKETS-NOTES.md, `src/market.js` (38 exports: RPC/ord helpers, runestone builder, fee math, order-book store, inscribe/etch/mint, PSBT list/buy), `src/server.js` (bridge 127.0.0.1:18771, localhost only, no keys), `app/index.html`. Own regtest ports: node RPC 19463 / P2P 19464, ord 18082. **The markets stack is currently DOWN** (daemons stopped by a runtime restart) — code + evidence are on disk; restart via `tools/start-node.sh` etc. to demo. |
| Security | `security-remediation/` | The full audit record: SECURITY-READINESS.md (release decision: **NO-GO stands**), RTW/ORD findings + fixes, `kat-core-fork-package/`. Read SECURITY-READINESS.md before touching wallet, ord, or market code. |

### Live services on regtest (all localhost-only, regtest only)

| Service | Address | Notes |
|---|---|---|
| KAT node (rewards net) | RPC 19473/19483/19477, P2P 19474/19484/19478 | Rewards Phase A test net (3 nodes) |
| KAT node (markets net) | RPC 19463, P2P 19464 | Markets regtest |
| ord (markets) | 18082 | Markets ord index |
| Wallet bridge | 127.0.0.1:8787 | Dev only. Never sees keys. |
| Markets bridge | 127.0.0.1:18771 | Localhost only. No keys. |
| Ord (wallet) | 18081 | Wallet's ord index (Runes tab reads `/api/runes` through the bridge) |

### Proven facts you can rely on (all regtest, all verified)

- **Mainnet genesis mined:** hash `00000000099973128de7aa365e79c0ef1493fd8f1e7ece02b0d7e3ed18f4d878`, nonce 3940592228. Regtest genesis `52244effc0295b498697a67ca9fae4d9834f5100933cef4c43a66499a08ccce4`.
- **DigiShield verified live** with setmocktime-paced blocks. Known behaviour: a 1000× rental burst that exits stalls the chain ~3.5 days (inherent to DigiShield; changing algorithms is DeWayn's call).
- **Ord fork verified (131 regtest blocks):** `KILLAH•AUDIO•TOOLS` etched (id 127:1, terms [120, 840000), amount 1000, cap 1000, symbol K); an inscription created byte-identical to its source. **Sat index must stay OFF for KAT** (panics on KAT supply). KAT mainnet (`kat1`) ord support is a later step — rust-bitcoin cannot represent the `kat` HRP; that blocker is being worked by the KAT-Ord senior agent.
- **Runestone encoding:** OP_RETURN + OP_13 0x5d, verified byte-for-byte against ord's own output (a bug here was found and fixed — do not re-derive the encoding, use `src/market.js`).
- **First rehearsal transaction:** 100 KAT on private regtest only, txid `faca6f95248ac91b44aba1a51d3d8405610961ce681a06bd2afc805c98782c2b`, confirmed in block 104. Test coins only.
- **Wallet coin control (strict, deterministic):** protected UTXOs (holding an inscription or Rune) are excluded from spends; `buildSignedTx` refuses protected inputs; a KAT send is BLOCKED when ord is unreachable; `buildRuneSplitTx` is the only sanctioned way to move a protected UTXO. Before this landed, a harness send spent an inscription + mint UTXOs as ordinary inputs — they were NOT burned (ord's rules moved them intact to a change output), but the incident is why the rule is strict. **Your websites must respect the same rule: never let a user spend a protected UTXO as an ordinary input.**
- **Wallet v1 evidence:** KAT send, BTC send, UI send all confirmed on regtest. **SLIP-0044 coin type 314 in `src/core.js` is a PLACEHOLDER — DeWayn's call, must be settled before testnet.** Changing it changes every KAT address. Do not change it.
- **Markets v1 evidence:** 5 inscription sales with exact fee splits; emblem Ordinal listed at 250 KAT, still open; demo Rune KATMARKETSDEMO etched, minted, listed at 50 KAT, bought twice.
- **Security remediation:** RTW-01..07 and ORD-01..05 FIXED and regression-tested (wallet npm test 34/34, integration passed, app smoke passed; ord cargo check + targeted tests passed). RTW-08 (coin type) deliberately untouched. Dependency audits NOT completed (npm audit blocked by registry 403; cargo audit not installed). Release decision stays NO-GO until a third-party audit happens.

### Who else is working (do not step on them)

- **Wallet PSBT agent** — owns full PSBT build/sign/validate (incl. Taproot key-path) + backup verification during onboarding. Do not touch its files.
- **Rewards Phase A agent** — owns the rewards implementation (locked Q21–Q24), `rewards/` dir. No AuxPoW, no consensus changes.
- **KAT-Wallet senior owner** — owns wallet verification vs record, the standalone single-file build (emblem inlined as base64), contributor-mode toggle wiring, senior review vs RTW-01..08.
- **KAT-Ord senior owner** — owns ord verification vs record, KAT mainnet (`kat1`) ord support, the Docker image build/run, and preparing (NOT executing) a merge assessment of security-remediation → main.
- **A.I.M.** coordinates. If your work touches their files, say so in your notes first and wait for the go-ahead.

### Repo access — you have it (confirmed by DeWayn 2026-12-01)

- **You can read and work in the RTBNXH GitHub repos.** First thing: verify your own access by reading each repo and confirming the main HEADs — Killah-Audio-Tools `2680b87e`, KAT-Wallet `75cd27aa`, KAT-Ord `6688b559`. If a HEAD differs, the repo moved since this brief was written — read the latest README "Latest" section before you start.
- **Where each build lives:**
  - Inscribe/etch page + market website → `RTBNXH/KAT-Markets` (**repo not created yet** — DeWayn creates it in his browser; until then work in the local workspace `~/workspace/kat-markets/` and keep your files ready to push).
  - Indexer front-end → new repo, name is DeWayn's pick. Until it exists, work locally in `~/workspace/kat-indexer/` (working title).
  - Mempool explorer → new repo, name is DeWayn's pick. Until it exists, work locally in `~/workspace/kat-explorer/` (working title).
- **Branches, never main.** All work goes on a branch named after the build (`etch-page-v1`, `market-site-v1`, `indexer-v1`, `explorer-v1`). Never commit directly to main. A.I.M. reviews before anything merges — report your branch name and commit SHAs to A.I.M. when a build is ready.
- **Push rules (hard limits of the push path):** batches of ≤1.5 MB, text files only — it rejects binary files and symlinks, so never try to push the KAT logo PNGs (they live in the workspace; DeWayn can drag-drop them into a repo if he wants them there). It 403s on `.github/workflows/` files — exclude them. You cannot create repos (403) — DeWayn creates them.
- **Sync rule:** the local workspace is the working copy, GitHub is the shared record. Keep them in step: when you push, say what you pushed (files + commit SHAs) so A.I.M. can update the sync records. A.I.M. owns the `*.muse-github-snapshot-sync.json` files — do not edit them.
- **New code license:** AGPLv3 for DeWayn's from-scratch code (copy the LICENSE from the chain repo). Upstream code keeps its own license.

## 4. Your four builds

Build order: **(1) inscribe/etch page, (2) market website, (3) indexer front-end, (4) mempool explorer** — in that order, one at a time, each verified on regtest before the next starts. Each is a browser-native web app, single-file where practical, no installs, working from DeWayn's phone in Safari. Every build reads live data from the local ord index / node — never a hosted third-party indexer without DeWayn's explicit yes.

### Build 1 — Inscribe / Etch page (UniSat-style)

Reference model: UniSat's inscribe flow (https://unisat.io) — clean, step-by-step, file upload → preview → fee choice → sign in the wallet → broadcast. Study its flow, do not copy its branding, copy, or code.

- **What it does:** lets a user (a) inscribe an Ordinal (image, text, or an interactive HTML app — DeWayn's apps are real inscriptions too), (b) etch a Rune (name, symbol, supply, mint terms, premine), (c) mint an open Rune.
- **What exists:** `kat-markets/src/market.js` already has inscribe/etch/mint functions and the runestone builder; `kat-markets/src/server.js` exposes them over the localhost bridge. Reuse them — do not rewrite the encoding.
- **Rules:**
  - Runes + Ordinals ONLY. No BRC-20-style extra standard.
  - Inscription content rules are DeWayn's: static images fine, interactive apps count, no forced video, no bloat. The page enforces size limits from the 4,000,000 WU block weight — never let a user build an inscription that cannot fit.
  - Rune names must follow ord's rules (13+ letters at height 0; the genesis rune RTBNXH•GENESIS is already seeded — the page must not let anyone re-etch it).
  - Fees shown: network fee (from the node) + the market service fee (PROPOSED: etch 25 KAT flat, inscribe 5 KAT flat — configurable, DeWayn decides before mainnet). Show both separately, always.
  - Signing happens in the KAT Wallet (non-custodial) — the page never asks for a seed phrase or private key, never handles one. If the wallet's PSBT path is not ready yet, the page builds the transaction and hands it to the wallet to sign; it does not sign itself.
  - Every etch/inscribe shows the exact outputs before signing (RTW-02 rule: decode the signed tx and verify it against the intent — the review screen renders decoded outputs, never just the form fields).

### Build 2 — Market website (PSBT order-book marketplace)

Reference models: Magic Eden's Bitcoin market (exited Bitcoin in 2026 — a historical reference, not a live one), OKX, Gamma, Ordzaar. Take their layout language (collections, listings, activity, search), not their branding.

- **What it does:** browse Ordinal collections and Runes, view listings, buy via PSBT, list your own asset, delist, see your sales. Curated launchpad with a quality bar — utility-first listings, no junk flooding (the "graveyard effect" DeWayn named: big marketplaces drowned in illiquid inscriptions after hype cooled).
- **What exists:** `kat-markets/` v1 — PSBT list/buy for inscriptions + Runes, order-book store, fee math, 5 verified inscription sales. The market never holds funds: a listing IS a signed PSBT in the order book; a buy is one atomic transaction (asset to buyer, KAT to seller, fee to treasury). Delisting = the seller spends the UTXO elsewhere or the listing expires.
- **Rules:**
  - **Fee model (PROPOSED, regtest only — DeWayn decides before mainnet; implement every number as a configurable parameter pointing at a TEST treasury address):** marketplace 1.5% of sale price (buyer side); listing/delisting free; etch 25 KAT flat; inscribe 5 KAT flat; launchpad collection 50 KAT flat; AMM swap 0.3% (0.25% LPs / 0.05% treasury) when the AMM exists; creator royalty 0–10%, default 5%, set at etch/inscribe time. Worked example: 1,000 KAT sale → seller 935, treasury 15, creator 50.
  - **AMM is NOT this build.** The AMM is a second market, later, and its mechanism is DeWayn's pick (recommendation on file: multi-sig vault pools first, UTXO bundling as the trustless upgrade, execution layer out of scope). Do not build an AMM inside the market website.
  - Perps are later-phase only. Do not build them.
  - The market produces/validates PSBTs; the v1 buy flow was proven with test wallets via `walletprocesspsbt`, NOT through the web wallet — your website must wire the buy through the wallet's PSBT path once that agent lands it, and say plainly if that path is not ready yet.
  - Coin control applies: the market must never construct a PSBT that spends a protected UTXO as an ordinary input.
  - No volume is assumed anywhere; every number shown comes from the regtest index or is labelled a placeholder.

### Build 3 — Indexer front-end (ord index, human-readable)

Reference model: ord's own index UI + Ordiscan-style rune/inscription pages. This is the "what is on the chain" view.

- **What it does:** search by inscription ID, Rune ID, address, or block; show an inscription (render its content — including interactive HTML inscriptions — in a sandboxed view), show a Rune (supply, terms, holders, mints), show an address's inscriptions + Runes + protected UTXOs.
- **What exists:** the ord fork (`build/ord/`) with the KAT chain support; `/content/` serving with the security fix (`default-src 'none'; sandbox` + nosniff — ORD-01, do not weaken it); bounded Brotli decompression (413 on overflow — ORD-02, do not remove the bound).
- **Rules:**
  - Reads from the LOCAL ord index only. No hosted indexer, no third-party API, without DeWayn's explicit yes.
  - Sat index stays OFF for KAT (it panics on KAT supply).
  - Content rendering must keep the ORD-01 CSP: inscription content renders sandboxed, never with the site's own origin privileges.
  - Show the chain's real state: genesis rune RTBNXH•GENESIS, the etched `KILLAH•AUDIO•TOOLS` (id 127:1 on regtest), live heights and block times. Label regtest data as regtest, always.

### Build 4 — Mempool / block explorer (mempool.space-style)

Reference model: mempool.space — blocks, mempool, transactions, fees, difficulty. Study its information layout, do not copy its branding or code.

- **What it does:** live blocks (150s target, DigiShield difficulty visible), mempool with fee rates, transaction detail (inputs/outputs decoded, runestones flagged), address pages, difficulty chart, halving countdown (840,000-block eras, 12.375 KAT now).
- **What exists:** the KAT node RPC (regtest 19444; mainnet 19333 when it exists). No explorer code exists yet — this is a fresh build, but it reads only node RPC + the ord index.
- **Rules:**
  - Fees and difficulty come from the node, never hardcoded. DigiShield's per-block adjustment (−25%/+50%) should be visible in the difficulty view.
  - The halving schedule shown must match the locked numbers: 12.375 KAT now, halving every 840,000 blocks, 21M cap, 210,000 premine inside it.
  - Regtest labelling on every page until testnet exists. Never show regtest data as if it were mainnet.
  - No tracking, no analytics that phone home, no third-party scripts. The explorer is part of the chain's own infrastructure.

## 5. Ground rules for all four builds

1. **Regtest only.** Every build runs against the private regtest first. No mainnet endpoints, no real funds, no public deployment until DeWayn says so and the third-party audit is done.
2. **Browser-native, no installs.** Single-file where practical, like DeWayn's other tools. Works in Safari on his iPhone — that playthrough is the proof.
3. **No server ever sees a key.** Non-custodial throughout. Localhost bridges only (wallet 8787, markets 18771). No public node endpoints, no hosted indexer, no third-party API without DeWayn's explicit yes.
4. **Never change consensus.** No changes to chainparams, subsidy, difficulty, ports, magic, or address formats without DeWayn's explicit authorization for that exact change. AuxPoW is decided-not-implemented; do not implement it unless asked.
5. **Never change coin type 314.** It is a placeholder; DeWayn settles it before testnet.
6. **Never commit directly to main.** Isolated branches/patches; A.I.M. reviews before anything merges. Never push binaries or symlinks via the GitHub push path (it rejects them); never push `.github/workflows/` (403).
7. **Never broadcast a real transaction during testing.** Regtest/isolated only.
8. **Report every modification** with file path, reason, and test results. Never claim a fix until tests demonstrate it.
9. **Security posture from the audit (read `security-remediation/SECURITY-READINESS.md` first):** per-launch bridge tokens, strict Origin allow-list, Host check, JSON-only, body caps, timeouts, rate limits; restrictive CSP with styles in a separate CSS file; gap-limit discovery (20) + persisted address index; fee estimation + rotating change addresses; phrase clearing on lock/wipe; full signed-tx decoding + verify-against-intent. Apply the same bar to your four sites.
10. **No invented content.** No fake listings, fake volume, fake users, fake testimonials. Placeholder data is labelled PLACEHOLDER.
11. **README Latest rule** on every repo you touch: newest first, at the top.

## 6. How the team works

- **A.I.M. coordinates.** Bring results, blockers, and questions to A.I.M. in writing, with file paths and evidence. A.I.M. decides what goes to DeWayn, and when.
- **One build at a time, in the order in §4.** Finish Build 1 and get it verified before starting Build 2. Small steps, short reports — one system at a time, not one giant drop.
- **Write your notes as you go.** Each build gets a `*-NOTES.md` next to its `*-PLAN.md` (see WALLET-NOTES.md / MARKETS-NOTES.md for the format): what you built, what you tested, exact evidence (commands, outputs, txids, block heights), what is still open. Notes are how the next person trusts your work.
- **Verify once, cite the verification.** Date, scope, result, file hashes in the run log. Later steps trust it unless the files changed.
- **If you find a bug in someone else's code** (wallet, ord, markets, rewards), do not fix it silently — report it to A.I.M. with the file, the line, and a reproduction. The owning agent fixes its own area.
- **If the brief and the code disagree,** the code on regtest wins for behaviour, this brief wins for decisions — and the disagreement gets reported to A.I.M. the same day. Do not silently pick a side.
- **DeWayn's time is the scarcest resource.** Questions for him go through A.I.M., batched, one tight ask at a time. Never ask him the same question twice in different words.

## 7. Definition of done (per build)

1. The site runs against the live regtest (node + ord up, real data flowing — not screenshots of mock data).
2. The happy path works end-to-end on regtest with exact evidence: txids, block heights, before/after balances, fee splits where money moves.
3. The failure paths are tested too: bad input rejected, protected UTXO refused, ord unreachable = send blocked (fail-closed, never warn-and-continue).
4. No console errors; works in Safari on iPhone (DeWayn's playthrough is the final proof — your harness passing is not the proof).
5. `*-NOTES.md` written with the evidence. README "Latest" entry added at the top. Nothing invented, nothing claimed without a test behind it.

## 8. Open questions — only DeWayn can answer (do not decide these yourself)

- AMM mechanism pick (multi-sig vault pools vs UTXO bundling vs execution layer) and whether the AMM is built at all.
- Fee numbers (the §4 schedule is a proposal; he decides before mainnet) and the real treasury address.
- SLIP-0044 coin type (314 is a placeholder).
- DNS seed domain (he has none yet; 8ie8ieengine.xyz is the BAW site, NOT the seed) and second seed node location.
- KAT-Markets repo creation (his step, in his browser).
- His own fork comparison (he does not have that part yet — deferred).
- Any name, title, or branding call. The chain is Killah•Audio•Tools / KAT. The wallet's final name is his pick, not yet made. The market/explorer names are his pick too — use working titles ("KAT Markets", "KAT Explorer") until he names them.

## 9. Handoff checklist (when you are ready for A.I.M. to review)

- [ ] Brief read in full; decisions.md read; SECURITY-READINESS.md read.
- [ ] Build order followed (etch page → market → indexer → explorer).
- [ ] Each build verified on live regtest with evidence in its `*-NOTES.md`.
- [ ] No consensus changes, no coin-type change, no mainnet endpoints, no keys on any server.
- [ ] README "Latest" entries added; branches (never main) named and listed.
- [ ] Open questions listed, not answered by assumption.

---

*Brief written by A.I.M. for DeWayn, 2026-12-01. Source of truth for decisions: `~/workspace/rtbnxh-chain/decisions.md`. If this brief and decisions.md disagree, decisions.md wins and A.I.M. fixes the brief.*
