# Phase 2 — Steps 0 & 1 completion record

Date: 2026-11-30. No fork changes applied. Nothing pushed to GitHub.
Nothing launched (local regtest daemon only, stopped cleanly afterwards).

## Step 0 — Pins (see PINS.md for the full record)

- Bitcoin Core **v29.0**, commit `f490f5562d4b20857ef8d042c050763795fd43da`
  (tag object `be613e616f499adaf841042de54bdc8e5e885328`).
  Verified via `git ls-remote` and by the clone (`git rev-parse HEAD` +
  `git describe --tags --exact-match` → `v29.0`).
- ord **0.29.1** (latest stable tagged release as of 2026-11-30; DESIGN.md
  §5 names no exact release), commit `d2ff0a789033e3d784048a23e856f15c54e88806`
  (tag object `5754f92c2188ea6dc8b7d4d906df39960b3a88ef`).
  Verified via `git ls-remote` (highest version-sorted tag).
- Step 0 exit criterion: `decisions.md` exists (all 28 §13 questions
  answered or explicitly deferred, gate status 2026-11-30 ~09:59 EST);
  versions pinned in PINS.md; fork comparison DEFERRED (DeWayn's own
  fork not available yet, decisions.md Q28).

## Step 1 — Unmodified Core build + regtest boot

- Source: `build/core/` at the pinned commit, working tree clean
  (`git status --porcelain` empty).
- Configure: `cmake -B build -DCMAKE_BUILD_TYPE=Release -DBUILD_GUI=OFF
  -DBUILD_TESTS=OFF -DBUILD_BENCH=OFF` — exit 0.
- Build: `cmake --build build -j2` — BUILD_EXIT:0.
  Binaries: `build/core/build/bin/bitcoind` (14,683,472 bytes) and
  `build/core/build/bin/bitcoin-cli` (1,226,896 bytes).
  `bitcoind --version` → "Bitcoin Core daemon version v29.0".
- Regtest boot (datadir `build/regtest/`, `-listen=0 -dnsseed=0`):
  `getblockchaininfo` → chain "regtest", blocks 0, bestblockhash
  `0f9188f13cb7b2c71f2a335e3a4fc328bf5beb436012afca590b1a11466e2206`
  (the known regtest genesis hash), difficulty 4.656542373906925e-10.
- Block-production proof: created wallet "test", `generatetoaddress 1`
  → block `41a2fbe548785c68aba3d9045086485aeadad23083cc47c6cb68cd3e905b1575`,
  `getblockchaininfo` → blocks 1.
- Daemon stopped cleanly with `bitcoin-cli stop` ("Bitcoin Core stopping");
  no bitcoind process remains.

## Toolchain / disk notes

- Machine: Ubuntu 24.04 (noble), g++ 13.3.0, CMake 3.28.3, git 2.43.0,
  4 vCPUs visible (1.5 shared), ~7.7 GB RAM with only ~400–700 MB free
  at build time — built with `-j2` to stay inside memory; no OOM kills.
- Build deps installed via apt: libevent-dev, libboost-dev, libsqlite3-dev,
  libzmq3-dev, libminiupnpc-dev, libnatpmp-dev (plus build-essential,
  pkg-config, python3, cmake — already present).
- Disk: `build/` totals 516 MB (full Core clone + build tree + regtest
  datadir). Plenty of headroom (144 GB free).

## Blockers / environment hazards encountered

- Runtime restarts (2×) rolled back /usr: after each restart the six
  -dev packages and the apt lists were gone, while /home persisted.
  First restart killed the build at ~40%; the second killed it at ~58%.
  Recovery each time: re-run `apt-get update` (~8 min through the
  egress proxy at ~150 kB/s), re-install the -dev packages, verify
  headers, resume the incremental build. The second time, the system's
  own os-intent replay restored the packages automatically.
- One real build failure on the first resume: missing
  `boost/signals2/connection.hpp` — caused by the wiped libboost-dev,
  not by the code. Fixed by reinstalling the deps; the resumed build
  then completed with zero errors.
- apt is slow here (egress proxy `hatch-egress-proxy:3128`, ~150 kB/s);
  `apt-get update` takes ~8 minutes. The .deb cache
  (/var/cache/apt/archives, 32 .debs) survives restarts per the
  os-intent replay script.
- Caveat carried to Step 3: ord 0.29.1's release notes mention updating
  its install script to Bitcoin Core 30. The fork base stays Core v29.0;
  confirm 0.29.1 works against a Core 29 RPC surface when forking ord.
