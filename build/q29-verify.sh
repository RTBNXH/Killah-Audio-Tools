#!/bin/bash
# Q29 fix verification — private regtest + mainnet genesis smoke check.
# Fresh datadirs, private ports (wallet coordinator's regtest node is live),
# daemon stopped cleanly at the end.
set -u
BIN="$HOME/workspace/rtbnxh-chain/build/core/build/bin"
CLI="$BIN/bitcoin-cli"
BASE="$HOME/workspace/rtbnxh-chain/build"
REG_DD="$BASE/regtest-q29"
MAIN_DD="$BASE/mainnet-q29-smoke"
RPC_REG=19453
PORT_REG=19454
RPC_MAIN=29342
PORT_MAIN=29343

fail() { echo "FAIL: $*"; exit 1; }
ok()   { echo "OK: $*"; }

echo "=== 1. Regtest boot + genesis ==="
rm -rf "$REG_DD"; mkdir -p "$REG_DD"
"$BIN/bitcoind" -datadir="$REG_DD" -chain=regtest -listen=0 -dnsseed=0 \
  -rpcport=$RPC_REG -port=$PORT_REG -fallbackfee=0.00001 -daemon
sleep 4
GENESIS=$("$CLI" -datadir="$REG_DD" -chain=regtest -rpcport=$RPC_REG getblockchaininfo | python3 -c "import json,sys; print(json.load(sys.stdin)['bestblockhash'])")
echo "regtest bestblockhash: $GENESIS"
[ "$GENESIS" = "52244effc0295b498697a67ca9fae4d9834f5100933cef4c43a66499a08ccce4" ] \
  || fail "regtest genesis changed (expected 52244eff...08ccce4)"
ok "regtest genesis unchanged"

echo "=== 2. Mine blocks 1-4 (setmocktime-paced +150s, DigiShield) ==="
"$CLI" -datadir="$REG_DD" -chain=regtest -rpcport=$RPC_REG createwallet q29 >/dev/null
ADDR=$("$CLI" -datadir="$REG_DD" -chain=regtest -rpcport=$RPC_REG getnewaddress)
echo "miner address: $ADDR"
NOW=$(date +%s)
for i in 1 2 3 4; do
  "$CLI" -datadir="$REG_DD" -chain=regtest -rpcport=$RPC_REG setmocktime $((NOW + (i-1)*150)) >/dev/null
  H=$("$CLI" -datadir="$REG_DD" -chain=regtest -rpcport=$RPC_REG generatetoaddress 1 "$ADDR" | python3 -c "import json,sys; print(json.load(sys.stdin)[0])")
  VAL=$("$CLI" -datadir="$REG_DD" -chain=regtest -rpcport=$RPC_REG getblock "$H" 2 | python3 -c "import json,sys; print(json.load(sys.stdin)['tx'][0]['vout'][0]['value'])")
  echo "block $i hash $H coinbase value: $VAL KAT"
  if [ "$i" = "1" ]; then
    [ "$VAL" = "210012.375" ] || fail "block-1 coinbase $VAL != 210012.375"
    ok "block-1 coinbase is 210,012.375 KAT (210,000 premine + 12.375 subsidy)"
  else
    [ "$VAL" = "12.375" ] || fail "block-$i coinbase $VAL != 12.375"
    ok "block-$i coinbase is 12.375 KAT"
  fi
done
COUNT=$("$CLI" -datadir="$REG_DD" -chain=regtest -rpcport=$RPC_REG getblockcount)
[ "$COUNT" = "4" ] || fail "blockcount $COUNT != 4"
ok "regtest height 4"

echo "=== 3. Stop regtest daemon ==="
"$CLI" -datadir="$REG_DD" -chain=regtest -rpcport=$RPC_REG stop
sleep 3
pgrep -f "datadir=$REG_DD" >/dev/null && fail "regtest daemon still running"
ok "regtest daemon stopped cleanly"

echo "=== 4. Mainnet genesis smoke check (unchanged?) ==="
rm -rf "$MAIN_DD"; mkdir -p "$MAIN_DD"
"$BIN/bitcoind" -datadir="$MAIN_DD" -chain=main -listen=0 -dnsseed=0 \
  -rpcport=$RPC_MAIN -port=$PORT_MAIN -daemon
sleep 4
MGEN=$("$CLI" -datadir="$MAIN_DD" -chain=main -rpcport=$RPC_MAIN getblockchaininfo | python3 -c "import json,sys; print(json.load(sys.stdin)['bestblockhash'])")
echo "mainnet bestblockhash: $MGEN"
[ "$MGEN" = "00000000099973128de7aa365e79c0ef1493fd8f1e7ece02b0d7e3ed18f4d878" ] \
  || fail "mainnet genesis changed (expected 000000000999...4d878)"
ok "mainnet genesis unchanged"
"$CLI" -datadir="$MAIN_DD" -chain=main -rpcport=$RPC_MAIN stop
sleep 3
pgrep -f "datadir=$MAIN_DD" >/dev/null && fail "mainnet daemon still running"
ok "mainnet daemon stopped cleanly"

echo "=== ALL Q29 CHECKS PASSED ==="
