# KAT Core fork-source package

**What this is.** A reviewable package of the Killah•Audio•Tools (KAT)
Bitcoin Core fork, produced 2026-11-30 as Phase 2 remediation for audit
finding §5 (KAT Core: Independent Auditability) of the
`SECURITY-AUDIT-BRIEFING-2026-11-30.md`. It lets an independent reviewer
reconstruct the exact fork from the pinned upstream commit, inspect every
KAT change, and rebuild it — without needing access to the builder's
machine.

**What it is not.** It is not a consensus audit, not a launch, and not a
claim that the chain is production-ready. The audit's §5 recommendation
stands: do not claim KAT Core has passed an independent consensus audit
until this material has been reviewed.

## Contents

| File | What it is |
|---|---|
| `CORE-DIFF.patch` | The exact 8-file diff of the fork vs Bitcoin Core v29.0 commit `f490f5562d4b20857ef8d042c050763795fd43da` (3,635 lines, +384/−2897). sha256 `e576c8202a25db3695d019154a186e7c4897d42e839aa773ce5b5309ccf511d7`. |
| `PINS.md` | Copy of the version pins (Core v29.0 + ord 0.29.1, with tag objects and `git ls-remote` verification). |
| `MANIFEST.md` | Every patched file with its sha256, the base commit, and the KAT decision each change implements. |
| `APPLY.md` | Exact reconstruction steps: clone bitcoin/bitcoin at the pinned commit, apply the patch, verify. |
| `BUILD.md` | Reproducible build instructions (OS, toolchain, configure flags, exact commands) + the recorded regtest verification. |
| `SBOM.md` | Software bill of materials: upstream base, toolchain versions, patched-file hashes. |
| `README.md` | This file. |

## What a reviewer can verify from this package

- **The fork is exactly this diff.** `CORE-DIFF.patch` applies cleanly to
  the pinned upstream commit (verified 2026-11-30 in a temporary worktree
  at the base commit: `git apply --check` exit 0, full apply reproduces
  the identical diff stat and identical sha256 for all 8 patched files).
  No hidden changes: the fork tree's `git status` shows only these 8
  modified files.
- **The upstream base is exact.** Core v29.0, commit
  `f490f5562d4b20857ef8d042c050763795fd43da`, confirmed upstream by
  `git ls-remote` on 2026-11-30 (see `PINS.md`).
- **The money rules.** MAX_MONEY 21,000,000 KAT; starting subsidy 12.375
  KAT, halving every 840,000 blocks; premine 210,000 KAT in the block-1
  coinbase only (block 1 = 210,012.375 KAT). Arithmetic: 12.375 × 840,000
  × 2 = 20,790,000 emission + 210,000 premine = 21,000,000 exactly.
  (Q29: premine inside the 21M total — `decisions.md`, `Q29-FIX-NOTES.md`.)
- **The difficulty rule.** DigiShield per-block retarget in `src/pow.cpp`
  (target ±25%/+50% per block), with the divide-first overflow fix; the
  recorded regtest run matches the formula to the digit for blocks 1–4.
- **The genesis values.** Main/test/testnet4/signet share one mined
  genesis block (`00000000099973128de7aa365e79c0ef1493fd8f1e7ece02b0d7e3ed18f4d878`,
  nonce 3940592228, nTime 1795937460); regtest genesis
  `52244effc0295b498697a67ca9fae4d9834f5100933cef4c43a66499a08ccce4`.
- **The chain identity.** Magic bytes, ports, bech32 HRPs, base58 prefixes
  (see `MANIFEST.md`).
- **The build.** Recorded toolchain and commands in `BUILD.md`, with the
  resulting binary sizes and the regtest verification table.

## What is still missing (do not claim otherwise)

- **AuxPoW / merged-mining implementation.** Only the parameter hook
  exists (`nAuxpowChainId` 0x4B41, `fStrictChainId`, `nAuxPowStartHeight`
  in `src/consensus/params.h`). AuxPoW block validation and the
  `getauxblock` RPC are **not implemented** (Step 7 work). Merged mining
  was decided day-one; it is **decided, not implemented**. No reviewer
  can verify merged-mining behavior because there is none to review.
- **KAT consensus tests.** The fork was built with `-DBUILD_TESTS=OFF`.
  No KAT-specific consensus, serialization, or validation tests exist.
- **Checkpoints.** Decided in prose (every Bitcoin block, paid from the
  treasury out of the premine pool) but no checkpoint code exists, and the
  treasury has no BTC source yet (open gap in `decisions.md` Q19 /
  STEP2-NOTES.md §6 item 4).
- **SBOM / release hashes.** This package contains a first SBOM
  (`SBOM.md`) covering the base, toolchain, and patched files — but no
  full dependency-tree SBOM, no build provenance, and no published
  release hashes for the binaries exist yet.
- **Remote-state gap (publication status unverified).** The local chain
  directory `~/workspace/rtbnxh-chain/` is **not a git checkout**, so
  nothing local confirms what is actually on GitHub. Per memory, the
  chain repo `github.com/RTBNXH/Killah-Audio-Tools` went live 2026-11-30
  ~09:29 EST with the Phase 1 commit
  `5be871e25444add5bb764fb211ed5a3e863668a0`, and the Step 2 8-file diff
  was **not pushed by the builder**. Whether the parent pushed it later
  cannot be confirmed from local sources. **Confirm with the parent what
  is actually on GitHub before claiming any publication status.** This
  package is local-only; nothing in it was pushed to GitHub.
- **Activation/fork rules and reorganization handling** beyond what is in
  the diff (BIP heights, Taproot always-active, no active BIP9
  deployments) are decided in prose or deferred, not present as separate
  code.
- **Signet cannot advance past genesis** (signer key discarded); the
  regtest bech32 HRP is `bcrt` as built, not `krt` (see `MANIFEST.md`).
- **Ord fork diff** (10 code files + README vs ord 0.29.1) is a separate
  package; it is not included here.

## How to review

1. Read `MANIFEST.md` for the change-by-change map.
2. Apply `CORE-DIFF.patch` per `APPLY.md` and confirm the hashes.
3. Build per `BUILD.md` and re-run the regtest checks.
4. Read the diff itself — it is 3,635 lines, mostly the deleted seed list;
   the substantive consensus changes are in `src/pow.cpp`,
   `src/validation.cpp`, `src/consensus/amount.h`, and
   `src/kernel/chainparams.cpp`.

## Sources

- Audit brief §5: `~/workspace/SECURITY-AUDIT-BRIEFING-2026-11-30.md`
- Verification matrix §5:
  `~/workspace/security-remediation/SECURITY-VERIFICATION-ORD-CORE.md`
- Build records: `~/workspace/rtbnxh-chain/build/STEP2-NOTES.md`,
  `~/workspace/rtbnxh-chain/build/Q29-FIX-NOTES.md`
- Decisions: `~/workspace/rtbnxh-chain/decisions.md`
- Pins: `~/workspace/rtbnxh-chain/PINS.md` (copied here as `PINS.md`)
- Local fork tree (read-only for this task):
  `~/workspace/rtbnxh-chain/build/core/` — not modified by this package.
