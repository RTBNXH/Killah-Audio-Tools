# 6 — Security & testnet warning
> KAT TESTNET — coins have NO value, history may be reset or reorged, do not send
> real BTC/KAT or reuse a mainnet seed here. Mainnet is NO-GO until an outside
> audit and DeWayn's explicit go-ahead. Never share your recovery words with anyone.
- Nothing is "unhackable" and no outside audit has happened yet. The wallet is
  pre-audit: do not store real funds in it.
- Small testnet hashrate = cheap 51% attack. Testnet history can be rewritten.
  That is exactly why testnet coins must never be sold or trusted as money.
- Only trust downloads/links from DeWayn/RTBNXH; verify SHA256SUMS. Unsigned builds
  trigger SmartScreen — hash mismatch means stop, do not Run anyway.
- RPC and faucet stay on loopback; only P2P 19333 may be forwarded. A tunnel exposes
  only the read-only gateway allowlist — if a page asks for seed words, it is a scam.
- Inscription content is untrusted code/art from strangers: view it sandboxed in the
  portal/explorer, never download-and-run inscription files.
- Bridge/L2 warning: there is NO official KAT bridge or L2. Anyone offering wrapped
  KAT or bridge deposits is not RTBNXH. Wrapped tokens are IOUs from whoever holds
  the locked coins — see the RC doc section 7.
