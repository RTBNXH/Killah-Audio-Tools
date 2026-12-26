# 5 — Troubleshooting
- Peers 0: expected until public seeds exist. Your node still mines locally. To peer
  with a friend, one side forwards TCP 19333 and shares their public IP; the other
  runs ADD-PEER.bat. Never forward RPC 19332.
- App freezes/lags (v15/v16): close it, do not re-run v16. Use KAT-TESTNET-ROLLBACK-v10.zip
  numbered bats. Leave seed + tunnel windows open while testing.
- Balance shows 0 / UNKNOWN: gateway not connected yet — the wallet invents nothing.
  Real balance = node `getbalance` + gateway `/address/<tkat1>`. Coinbase needs 100 confs.
- Faucet refuses: see guide 03 reasons. Claims also refuse if the faucet-proxy gateway
  or tunnel is down — that is fail-closed working, not lost coins.
- Portal blank / lions missing on phone: hard-refresh, try the rtbnxh.github.io link,
  report phone + browser + screenshot to DeWayn. Do not assume it is fixed until it
  renders on your phone.
- SmartScreen / DLL missing: re-download the zip from DeWayn/RTBNXH, verify SHA256SUMS
  (`certutil -hashfile <file> SHA256`), unzip fully, keep exe + WebView2Loader.dll together.
- Node will not start / datadir errors: check no second katd is running, confirm
  `%USERPROFILE%\.kat-testnet` exists, testnet subdir is `testnet3`. Do not delete
  wallet files to "fix" sync — back up first, ask before wiping chainstate.
- Wrong network: testnet addresses start `tkat1`. If you see `kat1` or `bc1`, stop —
  you are on the wrong network for this test.
