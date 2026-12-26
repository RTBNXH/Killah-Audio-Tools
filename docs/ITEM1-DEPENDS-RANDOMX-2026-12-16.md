# Item 1 Rig→Alpha — depends-vendored RandomX katd — 2026-12-16

Checklist item: **1 of 8** · Stage: **Rig → Alpha** · Status: **DONE locally**
Next: Item 2 (testnet genesis/params + premine lock) — blocked on
DeWayn's kat1 Receive address + D13. No chain repo push, no premine,
no mainnet.

## What was wired

- `depends/packages/randomx.mk` — RandomX **v1.2.3** (latest v1;
  hash-compatible with the v1 semantics katd was integrated/proven
  against). Tarball SHA-256 pinned and verified twice from two
  GitHub endpoints:
  `096af0bbe9d0dfeed6962c8541cd8f705a7ee2cfc2a6f433bcecc56941b720b8`.
  Static lib, `ARCH=default` (portable, runtime CPU dispatch, never
  `-march=native`), prefix-map flags for reproducibility.
  **RandomX v2.0.1 exists but is a different algorithm version —
  not taken; switching is a consensus decision for DeWayn.**
- `depends/packages/packages.mk` + `depends/Makefile` — randomx
  always built, no opt-out (consensus-required).
- `cmake/module/FindRandomX.cmake` + top-level `find_package(RandomX
  MODULE REQUIRED)` + `src/CMakeLists.txt` links `RandomX::RandomX`
  (replaces bare system `randomx`).

## Build (clean, this VM)

- `make -C depends HOST=x86_64-pc-linux-gnu NO_QT=1 NO_ZMQ=1
  NO_USDT=1 NO_BDB=1` — boost/libevent/sqlite/**randomx** staged;
  `librandomx.a` in depends prefix. (Final tar stamp needed
  `TAR_OPTIONS=--no-same-owner` under this VM's root uid — upstream
  stamp rule lacks the flag; packages themselves built clean.)
- `cmake -B build-kat --toolchain depends/.../toolchain.cmake
  -DCMAKE_BUILD_TYPE=Release -DBUILD_GUI=OFF -DWITH_ZMQ=OFF
  -DENABLE_WALLET=ON -DWITH_BDB=OFF` — RandomX found in depends
  prefix, not system.
- `cmake --build build-kat -j2 --target bitcoind bitcoin-cli
  test_bitcoin` — **exit 0**. `ldd bitcoind`: libc/libstdc++/libm
  only — RandomX/libevent/sqlite statically linked, no system
  librandomx dependency (the pre-restart binary broke exactly there).
- bitcoind SHA-256 `dc3f74c79a61f8877b2b64f109aea48ab3e30e743706668d4a5c89e2cc454572`
- Unit: kat_consensus + pow — **29 cases, 1,210 assertions, pass**.

## Regtest proof (loopback RPC, peers, height, sync)

Two fresh regtest nodes, `-bind=127.0.0.1 -rpcbind=127.0.0.1
-rpcallowip=127.0.0.1 -discover=0 -dnsseed=0 -fixedseeds=0`;
`ss` confirms RPC+P2P listening on 127.0.0.1 only.

- Node1 mined 5 RandomX blocks in 4.6s → height 5, peers 0.
- Node2 `addnode 127.0.0.1:18444` → synced to height 5.
- Both: peers=1, identical best hash
  `70ec7b9b6c7fbf9008c74959831253db499d7a89550c6e364ac7a9d787ac5ba3`,
  `initialblockdownload=false`, peer `synced_blocks=5`.
- Clean stop both. Regtest only — no shared testnet exists yet.

## Local commit status (not pushed, not committed)

HEAD `f490f5562d` (upstream v29 merge). Working tree: 70 changed/
untracked paths — the whole KAT fork diff remains uncommitted, so
Item 1 is not separable as its own commit without first committing
the fork diff (repo decision). Item-1 files: `depends/packages/
randomx.mk` + `cmake/module/FindRandomX.cmake` (new),
`depends/Makefile`, `depends/packages/packages.mk`,
`CMakeLists.txt`, `src/CMakeLists.txt` (modified).

## Remaining blockers (honest)

1. Item 2: premine lock needs DeWayn kat1 + D13; testnet
   genesis/params not locked.
2. Header-spam DoS policy before any public P2P (from Dec 14 audit).
3. AuxPoW dead-code deletion; full 681-case suite not run today
   (29 consensus/pow cases run).
4. Windows/macOS/Pi depends builds not run — package is
   cross-platform by construction, unproven per-target.
5. Seeds/anchors, gateway/indexer, outside audit: Items 3–8.
   Mainnet NO-GO.
