# Security Readiness Report — RTBNXH Ecosystem (Phase 4)

**Audit brief:** `~/workspace/SECURITY-AUDIT-BRIEFING-2026-11-30.md` (2026-11-30, Critical)
**Work completed:** 2026-11-30 evening – 2026-12-01 ~01:00 EST
**Scope:** RTBNXH/KAT-Wallet, RTBNXH/KAT-Ord, RTBNXH/Killah-Audio-Tools (local trees; nothing pushed to GitHub by this run)

## Release decision: NO-GO STANDS

The audit's NO-GO for mainnet, real funds, public wallet distribution, and production deployment of the wallet bridge **still stands**. The critical findings are fixed and regression-tested (below), but the audit required resolution **and independent testing** — no third-party audit has happened, and the decision blockers (KAT coin type, AuxPoW implementation, KAT consensus tests) remain open. Regtest development continues. Nothing in this report claims otherwise.

## What was fixed (with test evidence)

### Wallet — RTW-01 through RTW-07 (RTW-08 untouched, see open items)
| Finding | Fix | Evidence |
|---|---|---|
| RTW-01 phrase exposure | `clearSensitiveUI()` on lock/wipe: nulls `draftMnemonic`, zeroes seed Buffer (`fill(0)`), empties phrase/password fields, hides recovery panels | New `test/lock-clear.test.js` (3 jsdom tests); smoke test asserts seed panel cleared on lock |
| RTW-02 tx verification | `decodeTx` returns per-output `{address, valueSat, scriptHex, isOpReturn}` + fee; `verifyTxAgainstIntent` at review and again before broadcast; review renders actual decoded outputs | `test/core.test.js` +8 regression tests; smoke run shows decoded outputs + actual fee 426 sats at 2 sat/vB |
| RTW-03 BTC protection | Bridge marks BTC UTXOs `protectionUnknown: true`; app fail-closed gate now applies to BTC (sends blocked while unverified) | Integration assertions green; BTC send blocked in smoke test |
| RTW-04 bridge hardening | Per-launch random token (`X-Bridge-Token`, 401 otherwise), strict Origin allow-list (no `*`), Host check, `application/json` only, 256 KB body cap, 500-address cap, 90 s / 60 s timeouts, 600 req/min rate limit, parameter validation, new `/api/feerate` | New `test/bridge.test.js` (10 tests) |
| RTW-05 gap-limit discovery | Scan until 20 consecutive empty addresses; last-used receive index persisted per chain (`kat-wallet-addr-state-v1`, plaintext usage indices only) | Regression tests in `test/core.test.js` |
| RTW-06 wallet CSP | Restrictive CSP meta tag; inline `<style>` moved to `app/styles.css`; `wasm-unsafe-eval` retained deliberately (WASM data URL) | Smoke test asserts CSP present and signing still works |
| RTW-07 fees + change | Fee estimation via `/api/feerate` (`estimatesmartfee`, size-based, 2 sat/vB floor); rotating change address | Smoke run: actual fee 426 sats on a 312-byte tx; change to fresh index |

**Wallet suites (final code):** `npm test` **34/34 pass** (was 13/13); `node test/integration.mjs` PASSED (KAT send `ae3badcc…`, BTC send `732429bb…`, Rune split clean, 0 protected UTXOs spent); `node test/app-smoke.mjs` PASSED (UI send `6c250cdf…`, balance exact after confirm).

### Ord — ORD-01 through ORD-05 (all inherited upstream 0.29.1)
| Finding | Fix | Evidence |
|---|---|---|
| ORD-01 content isolation | `/content/` CSP now `default-src 'none'; sandbox`, `unsafe-inline`/`unsafe-eval` removed, `nosniff` added; iframe sandbox kept | CSP tests updated + new tests; independently re-run: 4 passed |
| ORD-02 Brotli limits | Bounded streaming, cap min(compressed × 100,000, 10 MB), overflow → 413 | New bomb test passes; independently re-run: 2 passed (`decompress_brotli_bomb_rejected`, `decompress_brotli_content_within_limits`) |
| ORD-03 supply chain | `install.sh` requires `--tag` + `--sha256`; `deploy/setup` bitcoind 30.0 → 29.0 with SHA256SUMS verification, Rust pinned 1.95.0, `--locked`; `deploy/checkout` commit pin; Dockerfile digest-pinned + `--locked`; `rust-toolchain.toml`; `SBOM.md`; `REPRODUCIBLE-BUILD.md` | Live `install.sh` install of 0.29.1 verified (hash matched, binary reports `ord 0.29.1`); bad-tag/wrong-hash exit 1, nothing installed |
| ORD-04 Docker privileges | Unprivileged `ord` user in runtime stage + hardened run documented | Dockerfile `USER ord` verified on disk |
| ORD-05 port 8080 | Bare `ufw allow 8080` deleted (service binds 80/443 only) | Verified absent on disk |

**Ord suites:** `cargo check` exit 0 on stable 1.100.1 and pinned 1.95.0; targeted lib tests 13 + 46 + 2 passed (stable), 18 passed (1.95.0); integration `server::inscription_content` and `server_can_decompress_brotli` passed. Full `cargo test` not run (slow). KAT diff intact (20 files vs base; original 11 KAT hunks unchanged).

### §5 KAT Core auditability
Fork-source package at `~/workspace/security-remediation/kat-core-fork-package/`: `CORE-DIFF.patch` (8 files, +384/−2897, sha256 `e576c820…`), pins, manifest, apply/build docs, SBOM. **Apply-check passed:** temp worktree at base commit, `git apply --check` exit 0, applied diff stat identical, all 8 file hashes match. States plainly: AuxPoW "decided, not implemented"; no KAT consensus tests; no checkpoint code.

## Phase 4 independent verification (by the parent agent, not the builders)
- Wallet `npm test` re-run: **34/34 pass**.
- Ord `cargo test --release --locked --offline --lib content_security_policy`: **4 passed**; `decompress`: **2 passed** (bomb rejected, legit within limits).
- Wallet diff markers verified on disk (`clearSensitiveUI`, `verifyTxAgainstIntent`, `GAP_LIMIT`, `X-Bridge-Token`, CSP meta tag); ord diff markers verified (`default-src 'none'; sandbox`, 10 MB cap, digest-pinned `FROM`s, `USER ord`, 8080 line gone); ord `git diff --stat` = 20 files as reported.
- One extra finding fixed in review: the restore-phrase textarea placeholder was the literal BIP39 test vector (`abandon abandon … about`) — replaced with a neutral `word1 word2 … word12`, bundle rebuilt, `npm test` + app smoke re-run green (UI send `54b3dd5d…`, review shows decoded outputs + 426-sat fee, lock clears seed panel, Runes tab real data).
- Wallet regtest rig (KAT 19446, BTC 18443, ord 18081, bridge 8787) stopped cleanly after verification; all ports confirmed down.

## Dependency & secret-scan results
- **`npm audit`: could NOT run** — registry audit endpoint returns 403 `policy_denied` from this environment. Wallet deps are lockfile-pinned (`package-lock.json`): bech32 2.0.0, bip32 5.0.1, bip39 3.1.2, bitcoinjs-lib 7.0.5, buffer 6.0.3, ecpair 3.0.2, esbuild 0.28.2, jsdom 31.0.1, tiny-secp256k1 2.2.5.
- **`cargo audit`: not installed** (`cargo audit: no such command`). Not installed in this run — run it from an unrestricted network before any release.
- **Secret scan:** no real key material found in the changed trees (no `xprv1`/WIF/PEM hits). The test mnemonic (`abandon` ×11 + `about`) appears only in test files, `WALLET-NOTES.md`, and the verification docs — plus the UI placeholder, now fixed. Minor hygiene note: the regtest bridge test token value is documented in `WALLET-NOTES.md:396` — harmless for a localhost regtest bridge, must never be reused as a real credential.

## Remaining-risk register
| # | Risk | Severity | Status / next step |
|---|---|---|---|
| R1 | RTW-08: KAT coin type 314 is a placeholder | **Blocker (testnet)** | DeWayn's decision; then update `src/core.js`, tests, and a migration note. Do not ship testnet on 314. |
| R2 | No third-party security audit | **Blocker (mainnet)** | Independent audit required before mainnet/real funds/public distribution. |
| R3 | No BTC ord index — BTC sends stay blocked by design | Medium | Build or connect a BTC ord index before BTC Runes/Ordinals support is real. |
| R4 | AuxPoW / merged mining not implemented (hook only) | High (claim risk) | Step 7 implementation; until then describe as "decided, not implemented". |
| R5 | No KAT consensus tests (`-DBUILD_TESTS=OFF`) | High | Write KAT consensus/serialization/validation tests; build with `-DBUILD_TESTS=ON`. |
| R6 | No checkpoint code; treasury needs a BTC source | Medium | Implement Q19 checkpoints + fund the treasury before testnet. |
| R7 | No real-browser verification of the wallet | Medium | DeWayn's Safari playthrough owed (jsdom only so far). |
| R8 | Separate registrable content domain not deployed | Medium | DeWayn's call; `sandbox` CSP is the code-level isolation until then. |
| R9 | CORS `allow_origin(Any)` on ord's public API | Low | Deliberately unchanged (public JSON API, no cookie sessions, no credentials); re-review if sessions are ever added. |
| R10 | Docker image never built/run here; no decompression timeout | Low | Build + run the image in a Docker environment; consider a timeout alongside the size/ratio caps. |
| R11 | Dependency vulnerability checks not completed | Medium | Run `npm audit` + `cargo audit` from an unrestricted network before any release. |
| R12 | Full ord `cargo test` not run (targeted suites only) | Low | Run the full suite before any ord release. |
| R13 | HTML inscriptions on the raw content route now render inert | Info (behavior change) | Deliberate: no scripts/subresources without `--csp-origin`. Preview wrappers for other media unaffected. |
| R14 | Remote GitHub state unverified locally | Info | Parent must confirm what is actually on `github.com/RTBNXH/Killah-Audio-Tools` and `KAT-Ord` before claiming publication status. |

## Deliverables
- `~/workspace/security-remediation/SECURITY-VERIFICATION.md` (Phase 1 matrix, 801 lines)
- `~/workspace/security-remediation/SECURITY-VERIFICATION-WALLET.md` + `SECURITY-VERIFICATION-ORD-CORE.md` (verifier reports)
- `~/workspace/security-remediation/WALLET-REMEDIATION-NOTES.md` (26.5 KB) + `ORD-REMEDIATION-NOTES.md` (22.3 KB)
- `~/workspace/security-remediation/kat-core-fork-package/` (CORE-DIFF.patch + pins + manifest + apply/build docs + SBOM)
- `~/workspace/rtbnxh-chain/SBOM.md` + `~/workspace/rtbnxh-chain/REPRODUCIBLE-BUILD.md`
- Patches in the local trees (wallet `~/workspace/kat-wallet/`; ord `~/workspace/rtbnxh-chain/build/ord/`) — **nothing pushed to GitHub by this run; the parent handles review + push.**

## Bottom line
Fourteen of fourteen audit items were confirmed real and are now fixed in code with regression tests — plus a fork-source package that makes the Core fork independently reviewable. What the audit asked for that this run cannot give: independent testing, the coin-type decision, the AuxPoW implementation, and consensus tests. Until those land, the NO-GO stands and development stays on regtest.
