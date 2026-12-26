# 2 — Mining (testnet, CPU RandomX)
Mining is opt-in, off by default. Testnet KAT has no value — you are helping test the chain.
1. Start the node first (guide 01) and check STATUS.
2. Run `MINE-KAT-TESTNET.bat`. It creates a miner wallet and mines 1 RandomX block
   to a fresh `tkat1` address. Floor is ~4,096 hashes; time varies seconds to minutes.
   DigiShield retargets every block toward 150-second spacing, so blocks get harder
   as more miners join. Wide variance is normal.
3. `BLOCK FOUND` = working. Reward is 12.375 KAT and needs 100 confirmations before
   it can be spent — a fresh coinbase showing immature is correct, not a bug.
4. Mine to your wallet instead: copy your `tkat1...` Receive address, then
   `kat-cli.exe -datadir="%USERPROFILE%\.kat-testnet" -conf=kat.conf generatetoaddress 1 YOUR_tkat1_ADDRESS 2000000`
5. Keep the PC awake while mining (sleep = node offline). Mining uses CPU — expect
   fan/heat; stop if the machine struggles. One block at a time is fine for testing.
Premine note: block 1 pays no premine. The 210,000 KAT premine is locked in consensus
as 120 × 1,750 KAT monthly starting height 17,280 — miners cannot redirect it.
