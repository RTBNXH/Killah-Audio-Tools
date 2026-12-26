# 1 — Install (Windows testnet)
> Testnet only. Coins have no value. Only download from DeWayn/RTBNXH links and check SHA256SUMS.
1. Unzip everything. Do not run files from inside the zip.
2. Node: open `1-KAT-TESTNET-NODE-WINDOWS`, double-click `START-KAT-TESTNET.bat`.
   SmartScreen may warn (unsigned build): More info → Run anyway, only if the hash matches.
   Data lives in `%USERPROFILE%\.kat-testnet`. P2P port 19333, RPC 127.0.0.1:19332 (never forward RPC).
3. Check: `STATUS-KAT-TESTNET.bat` should show chain "test", blocks, peers.
   Peers 0 at first is expected — there are no public seeds yet. A single node still
   mines and holds the real testnet chain locally.
4. Wallet extension: unzip the wallet zip, browser → Extensions → Developer mode →
   Load unpacked → that folder. Create/restore, pick KAT Testnet, Receive shows `tkat1...`.
   Never use a mainnet seed here. Never share recovery words.
5. Portal: open the 8IE8IE Engine link DeWayn sent, check the TESTNET banner, Connect Wallet.
6. Stop cleanly with `STOP-KAT-TESTNET.bat`. Do not just kill katd mid-write if you can avoid it.
Desktop app note: v15 lagged and v16 froze — use the v10 rollback numbered-bat flow
(`KAT-TESTNET-ROLLBACK-v10.zip`): `1-START-SEED.bat` → `8-MINE-KAT.bat` → Enter → `1` → `1` LIGHT.
