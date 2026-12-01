# ORD Remediation Notes — Phase 2 (ORD-01 through ORD-05)

Date: 2026-11-30. Author: subagent (Phase 2 remediation).
Scope: `~/workspace/rtbnxh-chain/build/ord/` (ord 0.29.1 fork, base commit
`d2ff0a789033e3d784048a23e856f15c54e88806`).
Sources: `~/workspace/SECURITY-AUDIT-BRIEFING-2026-11-30.md` (§3),
`~/workspace/security-remediation/SECURITY-VERIFICATION-ORD-CORE.md`
(ORD-01..05 sections), `~/workspace/rtbnxh-chain/build/STEP3-NOTES.md`.

All five findings are inherited upstream ord 0.29.1 behavior, not
KAT-introduced: none of the files carrying the issues
(`src/subcommand/server/r.rs`, `src/inscriptions/inscription.rs`,
`Dockerfile`, `install.sh`, `deploy/*`) was modified by the KAT fork.
Patches therefore apply to upstream code. Nothing was pushed to GitHub.
Regtest/test data only; no keys or phrases are in this tree.

## Baseline verification (before and after)

- Before: `git -C build/ord diff --stat d2ff0a78…` = 11 files (10 code +
  `README.md`), 263 insertions / 27 deletions — matches the verification
  matrix exactly.
- After: 20 files changed + 1 new file (`rust-toolchain.toml`,
  untracked). The original 11 files' KAT hunks are intact — verified by
  marker greps in all 11 files (e.g. `Chain::Kat`, `RTBNXH•GENESIS`
  seeding, `rune_unlock_height` at `server.rs:1035`,
  `internal: None` in `wallet/batch/plan.rs`) and by confirming the
  per-file diff stats for the 10 untouched KAT files are unchanged from
  baseline (e.g. `src/chain.rs` 111 lines, `crates/ordinals/src/rune.rs`
  53, `src/index.rs` 60). The only KAT file also touched by remediation
  is `src/subcommand/server.rs` (test updates + no change to the KAT
  line at :1035).

## ORD-01 — Inscription content isolation (CONFIRMED, fixed in code)

### What changed

`src/subcommand/server/r.rs` — `content_response()` (serves `/content/{id}`,
`/r/undelegated-content/{id}`, `/r/sat/…/content`, and `Media::Iframe`
previews):

- **Before:** two `Content-Security-Policy` headers, both containing
  `'unsafe-eval' 'unsafe-inline'`:
  `default-src 'self' 'unsafe-eval' 'unsafe-inline' data: blob:` and
  `default-src *:*/content/ … 'unsafe-eval' 'unsafe-inline' data: blob:`
  (or the `--csp-origin` variant). No `X-Content-Type-Options`, no
  sandbox. An HTML inscription ran its scripts in the explorer origin.
- **After, no `--csp-origin`:** a single header,
  `default-src 'none'; sandbox`.
- **After, with `--csp-origin`:** a single header,
  `default-src {origin}/content/ {origin}/blockheight {origin}/blockhash
  {origin}/blockhash/ {origin}/blocktime {origin}/r/ data: blob:; sandbox`
  — the origin substitution logic is preserved, only the unsafe tokens
  are gone and `sandbox` is added.
- The `sandbox` directive carries **no tokens**: no scripts, opaque
  origin (no `allow-same-origin`), no top-level navigation from inside
  the document. Script execution is blocked even though subresources
  may load from the configured origin — `sandbox` overrides
  `script-src`/`default-src` allowances for scripts.
- Added `X-Content-Type-Options: nosniff` on the same route (prevents
  MIME sniffing of e.g. `text/plain` as HTML).

Unchanged, as instructed: the iframe sandbox in
`src/templates/iframe.rs` (`sandbox=allow-scripts`, no
`allow-same-origin`), and the per-media preview CSP in
`src/subcommand/server/server_config.rs` (`preview_content_security_policy`).
Other first-party CSPs were left alone: the clock SVG and feed
(`server.rs:657,1520`, `default-src 'unsafe-inline'` on ord's own
pages) and the proxy route (`server.rs:2248`, forwards upstream
content). Those serve ord's own content, not untrusted inscriptions.

### Deliberate behavior change

HTML inscriptions served from the raw content route — including
`Media::Iframe` previews, which go through `content_response` — now
render **inert**: no scripts, no external subresources without
`--csp-origin`, no link navigation out of the document. Recursive
inscriptions that depend on executing scripts from `/content/` will
not run there. This is the trade-off the audit asks for; the preview
wrapper pages for other media types are unaffected.

### CORS decision (recorded)

`CorsLayer::allow_origin(Any)` (`server.rs:366-369`) was **left
unchanged**. Reasons: (1) the `/r/*` JSON API is intentionally public
— wallets and explorers read it cross-origin, and changing it would
break the explorer's public API, which the task forbids changing
without showing it still works; (2) CORS alone grants no access to
privileged resources — ord serves no cookie-based sessions, and with
no `allow_credentials` a cross-origin site cannot send credentials;
(3) the script-execution vector the CORS exposure amplified is closed
by the `sandbox` CSP above. If the content domain is split out
(below), CORS should be re-scoped to that deployment at the same time.

### Separate registrable content domain — PENDING (deployment decision)

Not implemented in code. There is no content-domain config option in
this tree (`--csp-origin` only scopes which origin's paths may load as
resources; it does not move execution off the explorer origin). The
`default-src 'none'; sandbox` policy is the code-level isolation that
holds until a second domain is deployed. **Needs DeWayn's call:**
provision a second registrable domain for content serving, point
`--csp-origin` at it, and confirm wallet services share no cookies
with it. No code change is needed for that step beyond the deployment
config (`deploy/ord.service` / `deploy/setup` `CSP_ORIGIN`).

### Tests

- Updated `content_security_policy_no_origin` and
  `content_security_policy_with_origin` (unit, `src/subcommand/server.rs`)
  to the new expected strings.
- New `content_security_policy_never_allows_inline_scripts_or_eval`:
  asserts neither config's CSP contains `'unsafe-inline'` /
  `'unsafe-eval'` and that it contains `sandbox` (uses an HTML
  inscription body).
- New `content_response_has_nosniff`.
- Updated `iframe_preview` (unit, TestServer/mockcore) expected CSP to
  `default-src 'none'; sandbox` — it exercises the `Media::Iframe` path
  through `content_response`.
- Updated `tests/server.rs::inscription_content` (integration,
  mockcore) expected headers: now a single
  `default-src 'none'; sandbox` header instead of two.
- `crates/audit-content-security-policy` (live-host CSP audit harness)
  needs no change: it checks production hosts for the
  `{origin}/content/` needle, which the with-origin policy still
  contains.

## ORD-02 — Brotli decompression limits (CONFIRMED, fixed in code)

### What changed

`src/subcommand/server/r.rs` — the `--decompress` branch of
`content_response()`:

- **Before:** `brotli::Decompressor::read_to_end(&mut Vec)` — unbounded
  output, no size or ratio limit, no timeout. `BROTLI_BUFFER_SIZE`
  (4096) is only the decoder's internal buffer.
- **After:** bounded streaming read in 4 KiB chunks with two caps
  (constants in `src/lib.rs`):
  - `MAX_DECOMPRESSED_CONTENT_SIZE = 10_000_000` (10 MB absolute cap);
  - `MAX_DECOMPRESSION_RATIO = 100_000` (decompressed : compressed).
  - Effective cap per request: `min(compressed_len × 100_000, 10 MB)`.
    Past the cap the request is rejected with **413 Payload Too Large**
    (new `ServerError::PayloadTooLarge` variant in
    `src/subcommand/server/error.rs`) and nothing further is
    materialized. No timeout was added — decompression of a capped
    10 MB output is bounded work; a timeout would be a further
    hardening step, not required to close the OOM vector.
- `src/inscriptions/inscription.rs` — `compress()` round-trip check:
  `read_to_end` replaced with `.take(data.len() as u64 + 1)` defense in
  depth (the output must equal `data`, already in memory; not remotely
  triggerable beyond the inscription-size limit). The already-bounded
  `properties_cbor` path was left alone.

### Why the ratio is 100,000:1 (measured, not guessed)

First attempt used 1000:1 / 100 MB — and the upstream integration test
`server_can_decompress_brotli` failed with 413. Measurement showed
why: Brotli represents long redundant runs in near-constant bytes.
350,000 zero bytes compress to **14 bytes (25,000:1)** at the quality
ord uses (verified with Python `brotli`, quality 11, lgwin 24,
2026-11-30). Any small fixed ratio rejects legitimate redundant
content, because the ratio is unbounded in input size. 100,000:1
clears the upstream test payload with ~4x margin while still
rejecting tiny-input bombs (a 14-byte body may expand to at most
1.4 MB). The absolute 10 MB cap is the real backstop; the ratio is a
secondary tripwire for tiny-input expansion. Content past either cap
is still served raw to clients that accept Brotli — the caps bite
only on the opt-in server-side `--decompress` path.

### Tests

- New `decompress_brotli_content_within_limits` (unit): a small
  Brotli-compressed inscription serves decompressed and byte-identical
  with `--decompress`.
- New `decompress_brotli_bomb_rejected` (unit): 10,000,000 zero bytes
  (≈14 bytes compressed) is rejected as `ServerError::PayloadTooLarge`
  mapping to HTTP 413; the test asserts the payload is actually a
  bomb (`compressed × ratio < plaintext`) so it cannot pass vacuously.
- `server_can_decompress_brotli` (integration, mockcore) passes again
  after the ratio fix — it was the test that caught the too-strict
  first value.

## ORD-03 — Build and deployment supply chain (CONFIRMED, fixed)

### `install.sh`

- `--tag` is now **required**; the silent `latest` lookup via the
  GitHub API was removed. Installing an unpinned release is refused
  (exit 1).
- New `--sha256 HASH` option. The archive is downloaded to a temp
  file and its SHA-256 is verified **before** extraction; a mismatch
  aborts with nothing installed.
- **Verified fact:** upstream ord releases publish **no** checksum,
  signature, or attestation file. Checked 2026-11-30:
  `ord-0.29.1-*.tar.gz.sha256`, `SHA256SUMS`, `*.sig`,
  `checksums.txt` all 404, and the release workflow
  (`.github/workflows/release.yaml` + `bin/package`) publishes only
  the archive. So there is no publisher-supplied hash to check
  against. Instead the script pins hashes measured from the GitHub
  release asset over HTTPS and recorded in `SBOM.md`
  (`pinned_sha256()`); a pinned hash detects later substitution of
  the artifact but is not a publisher signature. For a tag/target
  with no pinned hash, `--sha256` is required.
- Pinned so far (measured 2026-11-30): `0.29.1 /
  x86_64-unknown-linux-gnu` →
  `9c25c1cf4ab508c0b80648611827448737a09b5b39c39413b097136b22ba31ce`
  (11,712,088 bytes; archive contains `ord-0.29.1/ord` + LICENSE +
  Cargo.toml/lock + README).
- Verified end to end: `./install.sh --tag 0.29.1 --to /tmp/ord-test-bin`
  downloaded the real release, printed `SHA-256 verified:
  9c25c1cf…`, installed, and the binary reports `ord 0.29.1`.
  Failure modes verified (all exit 1, nothing installed): no `--tag`;
  unknown tag `9.9.9` (no pinned hash); wrong `--sha256` (mismatch
  reported with both hashes).
- `sh -n install.sh`: syntax OK.

### `deploy/setup`

- Bitcoind version **30.0 → 29.0** (the fork's pinned Core base per
  `PINS.md`).
- The tarball is verified **before extraction**, twice: against
  Bitcoin Core's published
  `https://bitcoincore.org/bin/bitcoin-core-29.0/SHA256SUMS` (28
  entries; fetched 2026-11-30) and against the pinned hash
  `a681e4f6ce524c338a105f214613605bac6c33d58c31dc5135bbc02bc458bb6c`
  recorded in the script and `SBOM.md`. Either check failing aborts
  the deploy (`set -euxo pipefail`). Note: `SHA256SUMS.asc` for 29.0
  contains 16 detached PGP signature blocks, not a clearsigned hash
  list — GPG verification of it against the Bitcoin Core release
  signing keys is documented as the stronger manual step in
  `REPRODUCIBLE-BUILD.md`, not automated (keyserver access in the
  deploy environment is not guaranteed).
- `rustup update stable` replaced with `rustup toolchain install
  1.95.0` (pinned; `rust-toolchain.toml` drives selection).
- `cargo build --release` → `cargo build --locked --release`.
- `bash -n deploy/setup`: syntax OK.

### `deploy/checkout`

- Now takes a required 5th argument, the pinned commit hash:
  `./deploy/checkout <BRANCH> <REMOTE> <CHAIN> <DOMAIN> <COMMIT>`.
  It resolves the commit to a full hash, checks that branch out at
  exactly that commit, verifies `git rev-parse HEAD` equals it, and
  only then runs `deploy/setup` (passing the full hash, not the old
  short hash). Missing `<COMMIT>` exits 1.
- `bash -n deploy/checkout`: syntax OK.

### `Dockerfile`

- Both `FROM` images digest-pinned (digests verified 2026-11-30
  against Docker Hub *and* the registry API
  `docker-content-digest` header; both sources agree):
  `rust:1.85.0-bookworm@sha256:0ff31c9ffa641a62e48d543fb00b4960955ea375f40776f40f585b89e654cc5e`,
  `debian:bookworm-slim@sha256:e67eeead736ff7bbe258ef088bff683635c561b1fcfefad0806c1df4ab49ce0e`.
- `cargo build --locked --bin ord --release`.
- `openssl` version-pinned: `openssl=3.0.20-1~deb12u2` (bookworm main
  `Packages.gz`, verified 2026-11-30), with `--no-install-recommends`
  and apt-list cleanup.

### `rust-toolchain.toml` (new file, `build/ord/`)

- Pins channel `1.95.0` (matches `Cargo.toml` `rust-version =
  "1.95.0"`), components `rustfmt`, `clippy`, profile `minimal`.
  Verified: a plain `cargo check` in the tree now resolves to
  `rustc 1.95.0` (rustup auto-installed it) and passes (see Test
  results).

### SBOM and reproducible-build docs (new files, chain repo root)

- `~/workspace/rtbnxh-chain/SBOM.md` — pinned versions + artifact
  hashes: ord 0.29.1 archive (linux-gnu), Core 29.0 tarball, Rust
  1.95.0, Docker digests, openssl version, KAT Core fork reference.
  Notes that `build/ord/Cargo.lock` is the authoritative dependency
  SBOM source.
- `~/workspace/rtbnxh-chain/REPRODUCIBLE-BUILD.md` — rebuild
  procedure from the pinned commits, install/deploy verification
  steps, the manual GPG step for Core's `SHA256SUMS.asc`, the
  hardened Docker run command, and what is still not reproducible
  (no upstream signed provenance, no published hash for KAT-built
  binaries, KAT diffs unpushed, Core fork built with
  `-DBUILD_TESTS=OFF` and a manual apt install).

## ORD-04 — Docker runtime privileges (CONFIRMED, fixed)

`Dockerfile` only (no application code change):

- Runtime stage creates the unprivileged `ord` user/group
  (`groupadd --system ord`, `useradd --system --gid ord --home-dir
  /var/lib/ord`), owns `/var/lib/ord`, sets `WORKDIR /var/lib/ord`,
  and runs the final stage as `USER ord` — mirroring
  `deploy/ord.service` (`User=ord`, `Group=ord`).
- The Dockerfile header documents the hardened run invocation:
  `--read-only --cap-drop=ALL --cap-add=NET_BIND_SERVICE
  --security-opt=no-new-privileges:true --tmpfs
  /tmp:rw,noexec,nosuid,nodev -v ord-data:/var/lib/ord`.
  `NET_BIND_SERVICE` is the one capability kept because the service
  binds 80/443 as a non-root user (systemd grants the same via
  `AmbientCapabilities=CAP_NET_BIND_SERVICE` in `deploy/ord.service`).
  The data/index directory must be a writable volume under a
  read-only rootfs.
- Not verified by running Docker here (no Docker daemon in this
  environment — see "What is still open"). The Dockerfile was not
  built; digest pins were verified against the registry instead.

## ORD-05 — Deployment port exposure (CONFIRMED, fixed)

`deploy/setup`: the bare `ufw allow 8080` line is **deleted**. No
deployment variant needs it: the deployed service binds 80/443 only
(`deploy/ord.service`: `--http --https`, no `--http-port`; defaults in
`src/subcommand/server.rs:536-541` → 80, `:549-553` → 443), and the
script's health check polls `https://$DOMAIN/status` (443). The only
other 8080 references in the tree are a docs example
(`docs/src/guides/explorer.md`, `--http-port 8080`) and a docs-server
example in `README.md` — neither is the deployed service. A comment
was added at the site recording why the port stays closed. Local
regtest used 18080, unrelated.

## Test results

All runs in `~/workspace/rtbnxh-chain/build/ord`, `cargo … --release
--locked --offline` unless noted. Full `cargo test` was not run (slow:
the lib test binary alone takes ~7.5 min to build); targeted suites
for every touched module were run instead, as instructed.

### `cargo check`

- `cargo check --release --locked --offline` under the pre-existing
  stable toolchain (rustc 1.100.1): **exit 0** in 2m00s. One warning
  was mine (`mut` no longer needed in `inscription.rs` after the
  `take()` change) — fixed; remaining warnings are pre-existing
  upstream (redundant `homepage` in `update-contributors`, unused
  `tempfile` dep).
- `cargo check --release --locked --offline` under the **pinned
  toolchain 1.95.0** (via `rust-toolchain.toml`, rustup auto-install):
  **exit 0** in 4m13s; `rustc 1.95.0 (59807616e 2026-04-14)`.

### Unit tests (`--lib`)

- Filters `content_security_policy content_response decompress`
  (stable 1.100.1): **13 passed, 0 failed** — includes the 5 new
  tests (`content_security_policy_never_allows_inline_scripts_or_eval`,
  `content_response_has_nosniff`,
  `decompress_brotli_content_within_limits`,
  `decompress_brotli_bomb_rejected`, plus the two updated CSP tests)
  and the pre-existing `preview_content_security_policy` and
  cache-control tests.
- Filters `iframe_preview image_preview unknown_preview
  inscriptions::inscription` (stable): **46 passed, 0 failed** —
  covers the updated `iframe_preview`, the untouched `image_preview` /
  `unknown_preview` preview-CSP paths, and the inscription
  properties/compress tests.
- Filters `decompress_brotli` after the ratio fix (stable): **2
  passed** (legit content serves, bomb rejected with 413).
- Pinned-toolchain (1.95.0) run of the combined targeted set
  (`content_security_policy content_response decompress iframe_preview
  image_preview unknown_preview`): **18 passed, 0 failed** in 1.56s
  (test-binary build under the fresh 1.95.0 toolchain took 14m51s;
  `rustc 1.95.0 (59807616e 2026-04-14)`).

### Integration tests (`--test integration`, mockcore, no real node)

- `server::inscription_content`: **passed** (updated single-CSP-header
  assertion).
- `wallet::inscribe::server_can_decompress_brotli`: **passed** after
  the ratio fix (it **failed** with 413 on the first 1000:1 ratio —
  see ORD-02; the failure is what forced the measured re-calibration).

### `cargo fmt --check` (pinned toolchain 1.95.0)

- My changed files are clean. The check flags 3 **pre-existing**
  files (`crates/ordinals/src/rune.rs:119`, `src/chain.rs:242`,
  `src/subcommand/wallet/batch_command.rs:190`) — KAT Step 3 code
  formatted differently by this rustfmt version; left untouched
  (their diffs vs base are unchanged from baseline).

### Script tests

- `install.sh`: syntax OK; live install of 0.29.1 verified (hash
  matched, binary reports `ord 0.29.1`); 3 failure modes exit 1 with
  nothing installed (no `--tag`, unknown tag, wrong `--sha256`).
- `deploy/setup`, `deploy/checkout`: `bash -n` syntax OK. The
  bitcoind SHA-256 verification logic was not executed (it runs on a
  deploy host against a live `bitcoind` install); the hash it checks
  was verified independently against the published SHA256SUMS file
  (see SBOM.md).

## Files changed

| File | Change |
|---|---|
| `src/subcommand/server/r.rs` | ORD-01: restrictive content CSP + `nosniff`. ORD-02: bounded streaming Brotli decompression, 413 on overflow. |
| `src/subcommand/server/error.rs` | ORD-02: new `ServerError::PayloadTooLarge` → HTTP 413. |
| `src/lib.rs` | ORD-02: `MAX_DECOMPRESSED_CONTENT_SIZE` (10 MB), `MAX_DECOMPRESSION_RATIO` (100,000) with measurement rationale. |
| `src/inscriptions/inscription.rs` | ORD-02: `take()` on the compress round-trip check. |
| `src/subcommand/server.rs` | ORD-01/02 tests: updated CSP tests, new CSP/nosniff/decompression tests, updated `iframe_preview`. |
| `tests/server.rs` | ORD-01: `inscription_content` now expects the single restrictive CSP header. |
| `install.sh` | ORD-03: `--tag` required, `--sha256` verification before extraction, pinned-hash table. |
| `deploy/setup` | ORD-03: bitcoind 29.0 + SHA256SUMS/pinned-hash verification, pinned Rust 1.95.0, `--locked`. ORD-05: `ufw allow 8080` removed. |
| `deploy/checkout` | ORD-03: pinned commit argument + `git rev-parse HEAD` verification. |
| `Dockerfile` | ORD-03: digest-pinned base images, `--locked`, pinned openssl. ORD-04: unprivileged `ord` user, hardened run docs. |
| `rust-toolchain.toml` (new) | ORD-03: pins Rust 1.95.0. |
| `~/workspace/rtbnxh-chain/SBOM.md` (new) | ORD-03: pinned versions + artifact hashes. |
| `~/workspace/rtbnxh-chain/REPRODUCIBLE-BUILD.md` (new) | ORD-03: reproducible-build procedure. |

## What is still open

1. **Separate registrable content domain (ORD-01)** — deployment
   decision, needs DeWayn's call (see ORD-01 section). No code
   support exists for it in this tree beyond `--csp-origin`.
2. **Docker image not built or run here** (no Docker daemon in this
   environment). The Dockerfile changes (digest pins, `USER ord`,
   pinned openssl) are verified by inspection + registry digest
   checks, not by a `docker build` / `docker run`.
4. **Upstream publishes no signed release provenance for ord** — the
   pinned-hash mechanism detects later substitution but cannot prove
   the originally-measured artifact is what upstream built. If
   upstream starts publishing checksums/attestations, switch
   `install.sh` to them.
5. **GPG verification of Core's `SHA256SUMS.asc` is manual**, not
   automated in `deploy/setup` (see ORD-03).
6. **Only one ord release target is hash-pinned** (linux-gnu
   0.29.1). Other targets need `--sha256` until pinned.
7. **No timeout on decompression** (ORD-02): the caps bound the
   work, but a per-request decompression timeout was not added.
8. **No published hash for the KAT-built binaries**; KAT diffs remain
   uncommitted working-tree changes, not pushed (per the task: do not
   push).
9. **Full `cargo test` not run** — targeted suites only (see Test
   results). A full run before any release cut is still advisable.
10. **CORS `allow_origin(Any)` deliberately unchanged** (see ORD-01
    decision record); re-scope it if/when the content domain is
    split out.
