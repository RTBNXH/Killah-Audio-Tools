# Version pins — RTBNXH Chain (Killah•Audio•Tools / KAT)

Pinned 2026-11-30. All hashes verified by `git ls-remote` against the
upstream repositories on the date pinned — not from memory.

## Bitcoin Core (base for the fork)

- Repository: https://github.com/bitcoin/bitcoin
- Tag: **v29.0**
- Tag object: `be613e616f499adaf841042de54bdc8e5e885328`
- Commit (peeled, `v29.0^{}`): **`f490f5562d4b20857ef8d042c050763795fd43da`**
- Verified: `git ls-remote --tags https://github.com/bitcoin/bitcoin.git 'refs/tags/v29.0'`, 2026-11-30.
- Per DESIGN.md §3 / decisions.md: Core v29.0 is the fork base.

## ord (Ordinals + Runes indexer, forked in Step 3)

- Repository: https://github.com/ordinals/ord
- Version: **0.29.1** — the latest stable tagged release as of 2026-11-30.
  DESIGN.md §5 names no exact ord release (it references ord 0.22.1 in
  its sources); per the Phase 2 task, the latest stable release was
  chosen and is stated explicitly here.
- Tag object: `5754f92c2188ea6dc8b7d4d906df39960b3a88ef`
- Commit (peeled, `0.29.1^{}`): **`d2ff0a789033e3d784048a23e856f15c54e88806`**
- Verified: `git ls-remote --tags https://github.com/ordinals/ord.git`, 2026-11-30
  (highest version-sorted tag; full tag list ends at 0.29.1).
- Caveat for Step 3: ord 0.29.1's release notes mention updating its
  install script to Bitcoin Core 30. The fork base stays Core v29.0 per
  the design. When forking ord, confirm 0.29.1 works against a Core 29
  RPC surface (its RPC calls are the freeze list in PHASE2-PLAN.md
  Step 3); if it requires Core 30-only RPCs, that is a Step 3 finding,
  not a reason to silently move the base.

## Step 0 status

- `decisions.md` exists; all 28 DESIGN.md §13 questions are answered or
  explicitly deferred (gate status recorded 2026-11-30 ~09:59 EST).
- Fork comparison vs DeWayn's own fork: DEFERRED — his fork is not
  available yet (decisions.md Q28, 2026-11-30 ~09:48 EST). The
  comparison gets written up when his fork arrives; Phase 2 proceeds
  on this design alone.
