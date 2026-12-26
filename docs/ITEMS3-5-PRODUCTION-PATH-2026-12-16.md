# Items 3–5 Production Path — 2026-12-16

Checklist items **3, 4, 5 of 8** · Stage **Rig → Alpha**
No mainnet, no premine mining, no chain repo push, no commit
(whole KAT fork diff still uncommitted: 70 paths).

## Critical find first: testnet could not be mined at all

Testnet/testnet4 `powLimit` was Bitcoin's SHA256 difficulty-1
(`0x1d00ffff`, ~4.29 billion expected hashes). CPU RandomX could
never mine block 1. **Mainnet still has this exact flaw** — untouched
here per instructions; its difficulty floor is a launch/audit
decision for DeWayn, flagged as a production blocker below.

Fix (testnet + testnet4 only, `src/kernel/chainparams.cpp`):
- Floor target ~2^244, compact `0x1f0fffff`, **~4,096 expected
  hashes/block**, calibrated to measured katd light-mode JIT
  hashrate (~30 H/s on this VM) so one desktop miner produces
  ~150 s spacing at the floor. DigiShield retargets difficulty up
  per block as hashrate joins (max target −25%/block).
- `nMinimumChainWork` was **zero** (headers-presync anti-DoS work
  threshold disabled); now ~10 floor blocks of work (`0xa000`).
- Genesis unchanged (PoW-exempt, hash-pinned
  `00000000099973128de7aa365e79c0ef1493fd8f1e7ece02b0d7e3ed18f4d878`).
- Unit-pinned: new `alpha_testnet_difficulty_floor` test.
  Suite: kat_consensus + pow **30/30 cases, 1,200 assertions pass**.

Known testnet-rule caveat (documented, not hidden): the
min-difficulty escape (block timestamp > prev + 300 s ⇒ floor
difficulty) lets a miner future-date to claim floor difficulty;
sustained flooding is bounded by the +2 h future-time limit and
median-time-past. Standard Bitcoin-testnet behaviour; revisit
before public target testnet.

## Item 3 — Seed/anchor config

- Chainparams: `vSeeds`/`vFixedSeeds` remain **empty** — no seed
  domain or host exists yet (decisions.md Q27 deferred). No IPs
  invented.
- Ready-to-fill templates in `production/`:
  `kat-anchor.conf.template` (listen, unpruned, txindex, RPC
  loopback, banscore=50, buffer caps, mining off),
  `kat-miner.conf.template` (opt-in mining, addnode anchors),
  `kat-user.conf.template` (outbound only, RPC loopback).
- Anchors peer by explicit `addnode` until DeWayn approves a seed
  domain + hosts; then DNS seed / fixed seeds get baked in and
  this becomes a release change.
- **Blocker: 2–3 always-on hosts with public IPs** (mini-PC + Pi 5
  per Q26, or cloud VMs) + seed domain decision. Nothing here can
  go public without them.

## Item 4 — Header-spam DoS + signed release prep

Measured verification cost (light mode, this VM): **2.8 H/s**
interpreter default (~357 ms/header) vs **13.5 H/s** with
recommended flags (JIT + hardware AES, ~74 ms/header). Node mining
measured ~30 H/s single-thread.

Hardening shipped in source:
1. `randomx_pow.cpp`: use `randomx_get_flags()` (JIT/AES) with
   fallback to default flags on allocation failure. Hash output
   identical; verification ~5× cheaper.
2. `validation.cpp` `CheckProofOfWork`: cheap `DeriveTarget`
   range check **before** the RandomX hash — out-of-range nBits
   can no longer force verification work.
3. `HasValidProofOfWork`: whole-batch cheap pre-pass (auxpow flag
   + nBits range for every header) before hashing any header.
4. `AcceptBlockHeader`: cheap contextual checks (exact DigiShield
   nBits, timestamps, checkpoints) now run **before** PoW;
   consensus outcome unchanged, garbage headers rejected cheap.
5. Executable-stack fix: RandomX JIT object lacked
   `.note.GNU-stack`, marking binaries `GNU_STACK RWE`;
   `-Wl,-z,noexecstack` on Linux ⇒ now `RW` (verified readelf).
6. Existing upstream defences confirmed in place: headers presync
   with minimum-work threshold (now non-zero, above), 2,000-header
   message cap, misbehaving-peer disconnect/ban, orphan headers
   never hashed.

Residual DoS surface (honest): one syntactically valid invalid-PoW
header still costs one ~74 ms hash before the peer is banned;
reconnect/IP-rotation spam is bounded by ban + connection limits,
not eliminated. Full-mode (2 GB dataset) verification would cut
cost further but is a memory/ops decision for anchor hosts.

Signed release prep: `production/make-release-manifest.sh`
- Produces SHA256SUMS + provenance (base commit, uncommitted-path
  count, RandomX pin, build stamp); checksum verification tested
  (`sha256sum -c` OK on katd/kat-cli dev copies).
- **Fail-closed:** refuses to GPG-sign while the source tree is
  dirty (currently 70 uncommitted paths); without
  `KAT_RELEASE_GPG_KEY` output is labelled UNSIGNED dev manifest.
- **Blockers: commit the fork diff, DeWayn's release signing key,
  reproducible-build verification on a second machine.**

## Item 5 — Alpha multi-node sync proof (real testnet params)

Script: `production/alpha-sync-proof.sh` — 3 katd nodes,
`chain=test` (KATt magic, tkat1, RandomX, DigiShield, premine
lock in consensus), loopback P2P/RPC, mesh peering, mine on
node1, verify identical tip on node2/node3, restart node3, mine
one more, verify catch-up. **Run completed 2026-12-16, exit 0:**

- Miner `tkat1pagcvkhxhngk9tpc5whycejnrx7z94gw5eps90jgp0ynl5sx5n2esf06qkd`
- Block 1 `41ea9a8f…b2759f` in 37 s; block 2 `531e8c36…f5edc` in
  7 m 34 s (variance + CPU contention on shared VM); block 3
  `6c26ed65…f2736` in 3 m 13 s. All at floor bits `1f0fffff`.
- All 3 nodes: height 3, identical tip `6c26ed65…`, peers=2.
- Node3 restarted clean, rejoined at height 3 same tip.
- Block 4 `308c8ecd…3d92` mined in 5.6 s; final: all 3 nodes
  height 4, identical tip, `initialblockdownload=false`
  (minimum-chain-work floor passed), chainwork
  `0000000000000000000000000000000000000000000000000000000100014001`.
- Binary: katd SHA-256 (dev build, unsigned)
  `1fdcd03e9ae2ac4ddc0e5642c24f7d43de75096f6a43a9e1a5cba656347e5762`.

This is a local alpha proof — **not** a public/shared testnet
(no seeds/hosts yet, Item 3 blocker). Block-time variance at the
floor is wide (5 s–7.5 min observed); DigiShield + more miners
tighten this as hashrate joins, but a single light-mode miner is
not a stable 150 s clock.

## Blockers to production (honest list)

1. **Hosts/seeds:** 2–3 always-on anchor hosts + public IPs +
   seed domain decision (DeWayn). Without these there is no
   shared alpha, only local proof.
2. **Mainnet difficulty floor** still Bitcoin difficulty-1 —
   unmineable by RandomX; needs DeWayn/audit decision before any
   mainnet production claim. Mainnet NO-GO unchanged.
3. **Outside audit (Item 8)** — hard gate for mainnet/real funds.
4. **Signed release:** fork diff uncommitted (70 paths), no
   signing key yet, second-machine reproducible build unverified.
5. **Miner:** only single-thread light-mode `generatetoaddress`
   in katd; no external/full-mode miner integration yet.
6. Premine tranche negative-path functional test still owed
   (from Item 2); reorg-under-load and multi-day stability
   (Items 5–7) not yet exercised.
