# Security Verification — ORD findings + KAT Core auditability (Phase 1)

Date: 2026-11-30. Scope: verification ONLY — no code changed, nothing pushed.
Audit source: `~/workspace/SECURITY-AUDIT-BRIEFING-2026-11-30.md` (§3 ORD-01–ORD-05, §5).
Local sources verified against: `~/workspace/rtbnxh-chain/build/ord/` (ord 0.29.1 fork,
base commit `d2ff0a789033e3d784048a23e856f15c54e88806`) and
`~/workspace/rtbnxh-chain/build/core/` (Core v29.0 fork, base commit
`f490f5562d4b20857ef8d042c050763795fd43da`).

## Scope note — the ORD findings are upstream ord code, not KAT-introduced

`git -C build/ord diff --stat` against the pinned 0.29.1 commit shows **11 files**
changed (STEP3-NOTES.md says 10 code files + the README header added on top):
`README.md`, `crates/ordinals/src/rune.rs`, `src/chain.rs`, `src/index.rs`,
`src/index/updater.rs`, `src/settings.rs`, `src/subcommand/server.rs` (1 line:
rune-unlock display, `server.rs:1035`), `src/subcommand/wallet/batch_command.rs`,
`src/subcommand/wallet/inscriptions.rs`, `src/wallet.rs`, `src/wallet/batch/plan.rs`.
None of the files that carry the ORD-01–ORD-05 issues (`src/subcommand/server/r.rs`,
`src/inscriptions/inscription.rs`, `Dockerfile`, `install.sh`, `deploy/*`) is
modified by the KAT fork. Every ORD finding below is therefore **inherited
upstream ord 0.29.1 behavior**, present in the KAT-Ord tree exactly as upstream
shipped it. Remediation patches apply cleanly to upstream code, but any fix
should be checked against a later upstream release before being carried as a
permanent fork divergence.

The local ord tree is a private regtest build only (STEP3-NOTES.md §5: server on
`--http-port 18080`, `127.0.0.1:19443` RPC, no public deployment). The audit
reviewed the public repos, which may differ from this local tree; where a file
exists locally it is cited, where it does not the search is recorded.

---

## ORD-01: Inscription Content Isolation — CONFIRMED

**Verdict: CONFIRMED.** Inscription HTML served from the direct content route
executes in the explorer's own origin under a CSP that explicitly allows inline
scripts and `eval`.

### Evidence

Direct content route — `build/ord/src/subcommand/server.rs:332`:
`.route("/content/{inscription_id}", get(r::content))`. The handler
`r::content` (`build/ord/src/subcommand/server/r.rs:232`) delegates to
`content_response` (`r.rs:283`), which sets these headers on **every**
`/content/{id}` response:

- `build/ord/src/subcommand/server/r.rs:295` (no `--csp-origin`):
  `default-src 'self' 'unsafe-eval' 'unsafe-inline' data: blob:`
- `build/ord/src/subcommand/server/r.rs:299` (second CSP header appended,
  same no-origin case):
  `default-src *:*/content/ *:*/blockheight *:*/blockhash *:*/blockhash/ *:*/blocktime *:*/r/ 'unsafe-eval' 'unsafe-inline' data: blob:`
- `build/ord/src/subcommand/server/r.rs:304` (with `--csp-origin`):
  `default-src {origin}/content/ {origin}/blockheight {origin}/blockhash {origin}/blockhash/ {origin}/blocktime {origin}/r/ 'unsafe-eval' 'unsafe-inline' data: blob:`

The response also preserves the inscription's own content type
(`r.rs:319-327`, `inscription.content_type()` → `Content-Type` header, default
`application/octet-stream`), with **no `X-Content-Type-Options`, no sandbox,
and no separate-domain isolation** on this route. An HTML inscription
(`text/html`) fetched at `/content/{id}` therefore runs its scripts in the
explorer origin, with `'unsafe-inline'` and `'unsafe-eval'` both allowed. The
upstream tests lock this in: `server.rs:4810-4817`
(`content_security_policy_no_origin`) asserts exactly the `r.rs:295` string,
and `server.rs:4838-4840` the `ordinals.com` variant.

What origin inscription content executes in: **the explorer's own origin**
(the same origin that serves `/inscription/`, `/runes`, wallet-adjacent pages
and the JSON API) when loaded via `/content/{id}` or `/r/...` content routes.
`--csp-origin` only narrows which origins may be *loaded as resources*; it
does not move inscription execution off the explorer origin.

What is already isolated (the audit's own caveat, verified):

- Embedded previews in explorer pages use sandboxed iframes:
  `build/ord/src/templates/iframe.rs:44` —
  `<iframe sandbox=allow-scripts scrolling=no loading=lazy src=/preview/{id}>`
  (no `allow-same-origin`, so the iframe cannot reach the parent origin).
- The `/preview/{id}` route (`server.rs:274`, handler `server.rs:1588`) serves
  a wrapper page, not raw content, under a per-media CSP from
  `build/ord/src/subcommand/server/server_config.rs:29-63`
  (`preview_content_security_policy`): e.g. `Media::Text`/`Unknown` →
  `default-src 'self'` (`server_config.rs:46,48`); `Media::Code`/`Markdown` →
  `script-src-elem 'self' https://cdn.jsdelivr.net`. `Media::Iframe` bypasses
  the wrapper and serves raw content via `content_response` (`server.rs:1617-1625`).
- All other explorer pages get the restrictive fallback
  `default-src 'self'` via `SetResponseHeaderLayer::if_not_present`
  (`server.rs:357-360`).
- Service workers are rejected (`server.rs:640-646`,
  `reject_service_worker_script_requests`).

Adjacent exposure, not part of the finding but relevant to remediation:
CORS is wide open — `server.rs:366-369` (`CorsLayer::new().allow_methods(GET,
POST).allow_headers(CONTENT_TYPE).allow_origin(Any)`). Any website can read
the public JSON API cross-origin; combined with same-origin script execution
on `/content/`, a malicious inscription could also reach explorer resources
that are same-origin accessible.

### Remediation would need to touch

- `src/subcommand/server/r.rs` (`content_response`, lines 283-360): serve
  inscription content from a separate registrable domain (or at minimum strip
  `'unsafe-inline'`/`'unsafe-eval'` and serve with
  `Content-Security-Policy: sandbox` / `default-src 'none'` on the content
  route); keep the `--csp-origin` substitution logic consistent.
- `src/subcommand/server.rs` route table (`:332`, `:274`) and the
  `preview_content_security_policy` tests (`server.rs:4810-4891`) plus
  `crates/audit-content-security-policy/src/main.rs` (the CSP audit harness).
- Deployment config (`deploy/ord.service`, `deploy/setup`): a second domain
  for content serving; document that wallet services must not share cookies
  with the content domain.
- Regression tests: assert an HTML inscription fetched at `/content/{id}`
  cannot execute script in the explorer origin (CSP header + origin check).

---

## ORD-02: Brotli Decompression Limits — CONFIRMED (server content path); bounded elsewhere

**Verdict: CONFIRMED** for the server-side inscription-content decompression
path. Two other decompression paths in the same tree are already bounded, so
the fix is scoped, not tree-wide.

### Evidence — the unbounded path

`build/ord/src/subcommand/server/r.rs:334-344` (`content_response`, reached
when `--decompress` is on and the client does not accept Brotli):

```rust
let mut decompressed = Vec::new();
brotli::Decompressor::new(body.as_slice(), BROTLI_BUFFER_SIZE)
  .read_to_end(&mut decompressed)
  .map_err(|err| ServerError::Internal(err.into()))?;
```

`read_to_end` into a plain `Vec` with **no maximum output size, no
decompression-ratio limit, and no timeout**. `BROTLI_BUFFER_SIZE` is only the
decoder's internal buffer — `build/ord/src/lib.rs:154`:
`const BROTLI_BUFFER_SIZE: usize = 4096;` — it does not cap output.
Upstream acknowledges the risk in its own help text:
`build/ord/src/subcommand/server.rs:113` and `src/subcommand/env.rs:21`:
"Decompress encoded content. Currently only supports brotli. Be careful using
this on production instances. A decompressed inscription may be arbitrarily
large, making decompression a DoS vector."

Note the KAT-specific amplifier: `src/chain.rs` sets **no content-size limit**
for the KAT chain (STEP3-NOTES.md §1), so a KAT inscription's compressed body
can be large to begin with; the decompressed output is bounded only by what
the indexer stored.

### Evidence — the bounded paths (do NOT need the same fix)

1. Inscription properties decompression —
   `build/ord/src/inscriptions/inscription.rs:352-380` (`properties_cbor`):
   output is capped in a manual read loop:
   ```rust
   let max = value.len()
     .saturating_mul(MAX_PROPERTIES_COMPRESSION_RATIO)
     .min(MAX_COMPRESSED_PROPERTIES_SIZE);
   // loop: if value.len() + n > max { return None; }
   ```
   Constants at `inscription.rs:12-13`:
   `MAX_COMPRESSED_PROPERTIES_SIZE = 4_000_000`, `MAX_PROPERTIES_COMPRESSION_RATIO = 30`.
   The compression side enforces the same pair (`inscription.rs:134-148`,
   `compress_properties`).
2. Compression round-trip check — `inscription.rs:170-176` (`compress`):
   `read_to_end` unbounded, but it decompresses data that was just compressed
   in-memory from a caller-held `Vec<u8>` (bounded by the input already in
   memory); not remotely triggerable beyond the inscription-size limit.
   Low risk; could still use `take()` for defense in depth.

No timeout exists on any of these paths, and no decompression-ratio limit is
enforced on the server content path.

### Remediation would need to touch

- `src/subcommand/server/r.rs:334-344` only (primary fix): replace
  `read_to_end` with bounded streaming (e.g. `Read::take(MAX)` + explicit
  ratio check against `body.len()`), return `413`/`406`-style rejection on
  overflow, and add a decompression timeout. A sensible cap can reuse the
  properties constants' shape (`inscription.rs:12-13`) or a new
  `MAX_DECOMPRESSED_CONTENT_SIZE`.
- Optionally `src/inscriptions/inscription.rs:170-176` (`take()` on the
  round-trip check).
- Regression tests: a small Brotli bomb (high-ratio payload) against
  `/content/{id}` with `--decompress` must be rejected without OOM; a
  legitimate compressed inscription must still serve.

---

## ORD-03: Build and Deployment Supply Chain — CONFIRMED

**Verdict: CONFIRMED.** Installation and deployment scripts download
dependencies without checksum or signature verification, default to unpinned
"latest"/"stable", and the Docker build does not use a locked build.

### Evidence

**`build/ord/install.sh`** (upstream ord's release installer, unmodified by
the KAT fork):

- No checksum/signature verification anywhere in the file: `grep` for
  `sha256|checksum|gpg|cosign` across `install.sh`, `Dockerfile`,
  `deploy/*` returns **zero matches**.
- Default tag is unpinned latest: `install.sh` resolves the tag from
  `https://api.github.com/repos/ordinals/ord/releases/latest` when `--tag`
  is not given, then downloads
  `$releases/download/$tag/$crate-$tag-$target.tar.gz` and extracts it
  straight to the install destination (`tar ... -xz`, `cp`, `chmod 755`) with
  no integrity check. A compromised or swapped release artifact would install
  silently.
- Transport is HTTPS-only (`curl --proto =https --tlsv1.2` / `wget
  --https-only`), which is the only integrity property it has.

**`build/ord/deploy/setup`** (upstream deploy script, unmodified):

- Bitcoind download with **no checksum verification** (`deploy/setup`,
  `version=30.0` block): `wget -O bitcoin.tar.gz
  https://bitcoincore.org/bin/bitcoin-core-$version/bitcoin-$version-x86_64-linux-gnu.tar.gz`
  followed immediately by `tar -xzvf` into `/usr/local/bin` — no
  `SHA256SUMS` fetch, no `sha256sum -c`, no GPG check. Version is a
  hard-coded `30.0`, not the fork's pinned Core v29.0 base.
- Rust toolchain via `curl | sh` (`curl --proto '=https' --tlsv1.2 -sSf
  https://sh.rustup.rs | sh -s -- -y`) and then **`rustup update stable`**
  (unpinned toolchain).
- `cargo build --release` with **no `--locked`** — `Cargo.lock` exists in the
  tree but the build is not forced to honor it exactly.
- `deploy/checkout` clones `https://github.com/$REMOTE.git` and does
  `git checkout -B $BRANCH; git reset --hard origin/$BRANCH` — branch name
  only, no commit/tag pin or verification that the checked-out commit is the
  expected one.

**`build/ord/Dockerfile`** (upstream, unmodified):

- Base images are tag-pinned but not digest-pinned:
  `FROM rust:1.85.0-bookworm AS builder`, `FROM debian:bookworm-slim`.
- `RUN cargo build --bin ord --release` — again no `--locked`.
- `RUN apt-get update && apt-get install -y openssl` — unpinned package
  version.
- `COPY . .` copies the whole tree including `Cargo.lock`, so a locked build
  is *possible* but not enforced.

**`build/core/` (Core fork):** no KAT-authored install script exists. The
upstream `depends/` system is present (`build/core/depends/Makefile`,
`builders/`, `config.guess`, `config.sub`) — Core's own pinned-dependency
build — but the fork's build notes record a manual `apt-get` dependency
install (STEP2-NOTES.md §2: Ubuntu 24.04, g++ 13.3.0, CMake 3.28.3, six
`-dev` packages, no versions pinned in a script) and a `cmake` configure
with no SBOM, provenance, or release-hash publication. No SBOM or
reproducible-build documentation exists anywhere in `build/` for either fork.

### Remediation would need to touch

- `build/ord/install.sh`: require `--tag` or pin a default tag; verify the
  downloaded archive against a published checksum/signature (GitHub release
  attestations or a `SHA256SUMS` file) before extracting.
- `build/ord/deploy/setup`: verify the bitcoind tarball against
  Bitcoin Core's published `SHA256SUMS.asc` (GPG); pin the rust toolchain
  (`rustup toolchain install <pinned>` + `rust-toolchain.toml`); add
  `--locked` to `cargo build`; align the downloaded bitcoind version with
  the fork's pinned Core v29.0 (currently downloads 30.0).
- `build/ord/deploy/checkout`: pin to a commit hash and verify
  `git rev-parse HEAD` after checkout.
- `build/ord/Dockerfile`: digest-pin both `FROM` images, add `--locked`,
  pin the `openssl` package version.
- New: generate and publish an SBOM + build provenance / release hashes for
  the KAT-Ord and KAT Core binaries; document the reproducible build
  procedure (the existing `PINS.md` already pins both upstream commits and
  is the right place to anchor this).

---

## ORD-04: Docker Runtime Privileges — CONFIRMED

**Verdict: CONFIRMED.** The Dockerfile present in the local tree runs the
application as root; it establishes no unprivileged runtime user.

### Evidence

`build/ord/Dockerfile` (complete file, 13 lines, upstream ord's, unmodified
by the KAT fork — it does not appear in `git diff --stat`):

```dockerfile
FROM rust:1.85.0-bookworm AS builder
WORKDIR /usr/src/ord
COPY . .
RUN cargo build --bin ord --release
FROM debian:bookworm-slim
COPY --from=builder /usr/src/ord/target/release/ord /usr/local/bin
RUN apt-get update && apt-get install -y openssl
ENV RUST_BACKTRACE=1
ENV RUST_LOG=info
```

No `USER` directive, no `useradd`/`groupadd`, no `WORKDIR` ownership change
in the runtime stage — the container runs as root by default. No
read-only-filesystem, capability-drop, or `no-new-privileges` settings exist
in the Dockerfile (those would live in the run/compose invocation, and no
compose file or run documentation exists in the tree). Search run for
`Dockerfile` across both local trees: only `build/ord/Dockerfile` exists;
`build/core/` has no Dockerfile (`find` returned no match there).

Contrast — the systemd deployment path *is* hardened, which shows the gap is
Docker-specific: `build/ord/deploy/ord.service` runs as `User=ord`,
`Group=ord`, with `NoNewPrivileges=true`, `PrivateDevices=true`,
`PrivateTmp=true`, `ProtectHome=true`, `ProtectSystem=full`,
`MemoryDenyWriteExecute=true`, `StateDirectoryMode=0700`
(`deploy/ord.service`, `[Service]` section). The Docker runtime has none of
these equivalents.

### Remediation would need to touch

- `build/ord/Dockerfile` only: add a dedicated unprivileged user
  (`useradd`/`USER ord`-style, mirroring `deploy/ord.service`'s `ord` user),
  run the final stage as that user, and document read-only rootfs /
  `--cap-drop=ALL` / `--security-opt=no-new-privileges:true` in the run
  instructions. No application code change needed.

---

## ORD-05: Deployment Port Exposure — CONFIRMED

**Verdict: CONFIRMED.** The deploy script opens TCP 8080 in the host firewall
with no comment and no service in the same deployment that listens on it.

### Evidence

- `build/ord/deploy/setup:35`: `ufw allow 8080` — bare, uncommented, in a
  block that also opens `http`, `https`, and `ssh`. No comment anywhere in
  the file explains what serves on 8080.
- Nothing in the deployment binds 8080. `deploy/ord.service` starts ord
  with `--http --https` and **no `--http-port`**, so ord uses its defaults:
  `build/ord/src/subcommand/server.rs:536-541` (`http_port()`):
  `Some(http_port.unwrap_or(80))` — HTTP on **80**, and
  `server.rs:549-553` (`https_port()`): HTTPS on **443**. The service's
  health check confirms this: `deploy/setup` polls
  `https://$DOMAIN/status`, i.e. 443.
- The only other 8080 references in the tree are documentation/examples, not
  the deployed service: `docs/src/guides/explorer.md:16-18`
  ("To specify a port add the `--http-port` flag: `ord server --http-port
  8080`") and `README.md:370` (a docs-server example:
  `python3 -m http.server --directory docs/build/html --bind 127.0.0.1 8080`).
  `grep -rn 8080` across `build/ord` (excluding `target/`) returns only
  these plus translation files (`docs/po/*`) and unrelated numeric literals
  (`crates/ordinals/src/epoch.rs:26`).
- No other deployment script or doc in the local trees opens 8080:
  `grep -r 8080 build/core` returns no deployment hits (only upstream doc
  literals). There is no KAT-authored deployment script in `build/` at all.
- Local regtest usage is unrelated: STEP3-NOTES.md §5 ran the server on
  `--http-port 18080`, not 8080.

So the audit's wording holds exactly: the port is opened "without sufficient
explanation in the reviewed deployment documentation" — the explanation does
not exist in the script, and the deployed service does not use the port.

### Remediation would need to touch

- `build/ord/deploy/setup:35` only: either delete the `ufw allow 8080`
  line (the deployed service uses 80/443), or — if some deployment variant
  genuinely needs 8080 — add a comment naming the service and restrict it
  (e.g. loopback-only / specific source). One line + one comment; no
  application code change.

---

## Section 5: KAT Core — Independent Auditability

**Verdict: CONFIRMED — the material an independent reviewer needs is not
published in reviewable form.** The design documentation is thorough and the
upstream pins are exact, but the complete fork source, the AuxPoW/merged-mining
implementation, and the consensus tests are not available to a reviewer today.

### What the local records establish

- Fork base is exact and verifiable: Core **v29.0**, commit
  `f490f5562d4b20857ef8d042c050763795fd43da`
  (`~/workspace/rtbnxh-chain/PINS.md`, verified by `git ls-remote` 2026-11-30).
- The fork diff is small and fully enumerated: `git -C build/core diff --stat`
  against base commit `f490f5562d` shows **8 files, +384/−2897** (the bulk is
  2,547 deleted Bitcoin seed lines in `src/chainparamsseeds.h`):
  `src/chainparamsbase.cpp`, `src/chainparamsseeds.h`,
  `src/consensus/amount.h`, `src/consensus/params.h`,
  `src/kernel/chainparams.cpp`, `src/pow.cpp`, `src/pow.h`,
  `src/validation.cpp`. Recorded in `build/STEP2-NOTES.md` §1 and
  `build/Q29-FIX-NOTES.md` (Q29 subsidy fix: MAX_MONEY 21,000,000 KAT,
  starting subsidy 12.375 KAT, premine 210,000 KAT inside the 21M total —
  `build/core/src/consensus/amount.h`, `src/validation.cpp` `GetBlockSubsidy`,
  `src/kernel/chainparams.cpp`).
- AuxPoW / merged mining is a **hook only**: `src/consensus/params.h` adds
  `nAuxpowChainId` (0x4B41 `"KA"`), `fStrictChainId = true`,
  `nAuxPowStartHeight = 0` — but **no consensus code reads these fields yet**
  (STEP2-NOTES.md §1, §2, §6 item 3). Merged mining was decided day-one
  (`decisions.md` line 51, 2026-11-30 ~08:27 EST, overriding DESIGN.md §4.2's
  Phase-2 recommendation), but the full AuxPoW block validation +
  `getauxblock` RPC are explicitly deferred to Step 7. A reviewer today
  cannot verify merged-mining behavior because there is none to review.
- Difficulty logic is implemented and live-verified on private regtest:
  DigiShield per-block retarget in `src/pow.cpp` (with the divide-first
  overflow fix, STEP2-NOTES.md §4), verified against the formula in
  `build/STEP2-NOTES.md` §3 (blocks 1–4 bits/difficulty match to the digit).
  Subsidy/halving logic is in `src/validation.cpp` (`GetBlockSubsidy`,
  12.375 KAT start, halving every 840,000 blocks) and was verified on private
  regtest (`build/regtest-q29/`, Q29-FIX-NOTES.md §4).
- Checkpointing is decided but unfunded/unimplemented: checkpoints every
  Bitcoin block, paid from the treasury out of the premine pool
  (`decisions.md` line 66, Q19) — but the treasury "needs a BTC source
  (convert or fund separately) before testnet" (STEP2-NOTES.md §6 item 4),
  and no checkpoint code exists in the diff.
- The local chain-repo directory (`~/workspace/rtbnxh-chain/`) is **not a
  git checkout** (`git status` → "not a git repository"), so no local
  evidence exists of what has actually been pushed to GitHub after the
  Phase 1 commit. Per MEMORY.md, the chain repo
  `github.com/RTBNXH/Killah-Audio-Tools` went live 2026-11-30 ~09:29 EST
  with the Phase 1 commit `5be871e25444add5bb764fb211ed5a3e863668a0`
  (verified read-back). Per the build notes, the Step 2 8-file diff, the
  Step 3 ord diff, and the Q29 fix were **not pushed by the builder**
  ("Nothing was pushed to GitHub… uncommitted working-tree changes for the
  parent to record and push", STEP3-NOTES.md §5; same for STEP2-NOTES.md).
  Whether the parent pushed them later cannot be confirmed from local
  sources — that is itself an auditability gap to close by checking the
  remote.

### Reviewer can see today vs reviewer cannot see today

| Reviewer CAN see today | Reviewer CANNOT see today |
|---|---|
| Design docs: `DESIGN.md`, `decisions.md` (all 28 §13 questions answered or explicitly deferred, incl. Q29), `PHASE2-PLAN.md`, `MASTER-BLUEPRINT.md`, `PINS.md` — in the local repo tree and, per MEMORY.md, the Phase 1 commit on GitHub | Complete Bitcoin Core fork source — the full Core tree with the 8-file diff applied is local-only (`build/core/`); the public repo holds design docs + (at most) the diff, not a buildable fork tree |
| Exact upstream base commits: Core v29.0 `f490f5562d…` and ord 0.29.1 `d2ff0a7890…` with tag objects, verified by `git ls-remote` (`PINS.md`) | The 8-file Core diff itself on the public repo — build notes say it was not pushed by the builder; push status after 2026-11-30 ~09:29 EST is unverified locally |
| Chain-parameter scaffold `chainparams-scaffold.cpp` (explicitly "SCAFFOLD ONLY. NOT COMPILABLE. NOT A FORK.") | The ord fork diff (10 code files + README) on the public KAT-Ord repo — same unpushed status as the Core diff |
| Subsidy/halving arithmetic and the Q29 decision record (`decisions.md` Q29, `Q29-FIX-NOTES.md`) | AuxPoW / merged-mining implementation — only the parameter hook exists (`src/consensus/params.h`); validation + `getauxblock` are Step 7 work, not written |
| DigiShield design + formula-level simulation (`build/tools/digishield_sim.py`) and live regtest verification notes (`STEP2-NOTES.md` §3–§4) | Reproducible build instructions, SBOM, or release hashes for the fork binaries |
| Genesis values (hashes, nonces, merkle roots for all five networks, `STEP2-NOTES.md` §5) and the genesis-block verification (`build/tools/verify_genesis.py`) | Serialization and validation tests for the fork — Core's upstream tests exist in-tree but no KAT-specific consensus tests were written; the fork was built with `-DBUILD_TESTS=OFF` (STEP2-NOTES.md §2) |
| The decisions that are still open and named as such (premine-total resolved by Q29; treasury BTC gap, DigiShield 1000x-burst stall ~3.5 days, sat-index parameterization, KAT mainnet `kat1` ord support — `STEP2-NOTES.md` §6, `STEP3-NOTES.md` §6) | Activation/fork rules, reorganization handling, and checkpoint implementation — decided in prose (Q19) or deferred, not present as code; signet cannot advance past genesis (private key discarded, STEP2-NOTES.md §2) |
| The ord fork's KAT regtest behavior (RTBNXH•GENESIS seeded, KILLAH•AUDIO•TOOLS etched, inscription byte-identical on read-back — `STEP3-NOTES.md` §5) | An independent review of any of the above — no third party has reviewed the fork source because it is not published in reviewable form |

### Remediation would need to touch (publication, not code)

- Publish the full fork source in reviewable form: either push the complete
  `build/core/` tree (or a patch series) to `RTBNXH/Killah-Audio-Tools` and
  the ord diff to `RTBNXH/KAT-Ord`, with the base commits recorded
  (`PINS.md` already has them), or publish the diffs as reviewable patches.
  Confirm the actual remote state first — the local tree is not a git
  checkout and cannot confirm what is on GitHub today.
- Implement (Step 7) and publish the AuxPoW validation + `getauxblock` RPC
  before any merged-mining claim is made; until then the day-one merged
  mining decision must be described as "decided, not implemented".
- Add KAT-specific consensus/serialization/validation tests and build them
  (`-DBUILD_TESTS=ON`); publish reproducible build instructions + SBOM +
  release hashes.
- Do not claim an independent consensus audit has passed until the above is
  published and reviewed — exactly as the brief's §5 requires.

---

## Summary table

| Finding | Verdict | Key evidence (file:line) | Remediation touch-points |
|---|---|---|---|
| ORD-01 Inscription content isolation | **CONFIRMED** | `build/ord/src/subcommand/server/r.rs:295,299,304` — `/content/` CSP `default-src 'self' 'unsafe-eval' 'unsafe-inline' data: blob:`; route `server.rs:332`; tests lock it in `server.rs:4810-4817`. Previews sandboxed via `templates/iframe.rs:44` (`sandbox=allow-scripts`, no `allow-same-origin`); wrapper CSP in `server_config.rs:29-63` | `r.rs` `content_response` (separate content domain / restrictive CSP); `server.rs` routes + CSP tests; `deploy/*` (second domain); regression tests |
| ORD-02 Brotli decompression limits | **CONFIRMED** (server content path); bounded elsewhere | `r.rs:334-344` — `read_to_end` into `Vec`, no cap; `lib.rs:154` buffer is 4096, not a cap. Bounded: `inscription.rs:352-380` (properties, cap = `len × 30`, min 4,000,000; consts `:12-13`). Upstream admits DoS vector in help text `server.rs:113`, `env.rs:21` | `r.rs:334-344` (bounded streaming + ratio limit + timeout); optionally `inscription.rs:170-176`; regression test with Brotli bomb |
| ORD-03 Build/deployment supply chain | **CONFIRMED** | `install.sh` — latest-tag default, no checksum/signature (zero `sha256\|gpg\|cosign` hits in `install.sh`/`Dockerfile`/`deploy/*`); `deploy/setup` — bitcoind 30.0 tarball with no checksum, `curl\|sh` rustup + `rustup update stable`, `cargo build --release` without `--locked`; `Dockerfile` — tag-pinned, not digest-pinned, no `--locked` | `install.sh`, `deploy/setup`, `deploy/checkout` (commit pin), `Dockerfile` (digests, `--locked`); new SBOM + provenance + reproducible-build docs |
| ORD-04 Docker runtime privileges | **CONFIRMED** | `build/ord/Dockerfile` — complete file, no `USER`, runs as root; no compose/run hardening in tree. Contrast: `deploy/ord.service` runs as `User=ord` + `NoNewPrivileges=true` etc. | `Dockerfile` only (unprivileged user, document read-only rootfs / cap-drop / no-new-privileges) |
| ORD-05 Deployment port exposure | **CONFIRMED** | `deploy/setup:35` — `ufw allow 8080`, uncommented; deployed service binds 80/443 (`server.rs:536-541` default 80, `:549-553` default 443; health check polls `https://$DOMAIN/status`); 8080 appears only as a docs example (`docs/src/guides/explorer.md:16-18`) | `deploy/setup:35` — delete the line, or document + restrict the service that needs it |
| §5 KAT Core auditability | **CONFIRMED** (gap is real) | Base pins exact (`PINS.md`: Core `f490f5562d…`, ord `d2ff0a7890…`); diff enumerated (Core 8 files, ord 11 files) but **not pushed by the builder** (STEP2/STEP3 notes); AuxPoW is a hook only (`src/consensus/params.h`, no consensus code reads the fields); no KAT consensus tests (`-DBUILD_TESTS=OFF`); local chain dir is not a git checkout, so remote state is unverified locally | Publish full fork source + diffs; implement Step 7 AuxPoW; add consensus tests; publish reproducible builds + SBOM; verify remote state before claiming anything is public |

## Notes / caveats

- No code was changed, nothing was pushed, no large trees were downloaded.
  All findings were verified by reading the local trees and running
  `git diff --stat`, `grep`, and `find` against them.
- All five ORD findings are inherited upstream ord 0.29.1 behavior, not
  KAT-introduced changes: the KAT ord diff touches none of the affected
  files except one line in `server.rs` (rune-unlock display, `:1035`).
- The local deployment is private regtest only (ord server on 18080,
  loopback RPC); none of these findings is currently exposed on a public
  service from this tree. They matter for any public KAT-Ord deployment.
- Section 5's "cannot see" column is limited by local evidence: the
  chain-repo directory is not a git checkout, so the actual GitHub remote
  state after 2026-11-30 ~09:29 EST could not be verified here. The parent
  should confirm the remote before reporting publication status.
