#!/usr/bin/env python3
"""
KAT checkpoint service — anchor the KAT chain tip into Bitcoin via OP_RETURN.

REGTEST ONLY. Never point this at mainnet, real funds, or a production node.

What it does (one run = one checkpoint):
  1. Read the KAT tip (height + block hash) from the KAT node RPC.
  2. Build an OP_RETURN payload: magic "KATCKPT" + version 0x01
     + KAT height (uint32 LE) + KAT tip hash (32 bytes, raw).
  3. Build, fund, sign and broadcast an anchor tx on the BTC node
     (one OP_RETURN output + change back to the funding wallet).
  4. Mine one regtest block so the anchor confirms (regtest only:
     we control block production; on testnet/mainnet this step is
     "wait for confirmation" instead).
  5. Verify the tx is confirmed and the OP_RETURN decodes back to
     the exact KAT tip it was built from.
  6. Append the checkpoint record to checkpoints.json (durable state).

Fail-closed: any RPC error, any mismatch, or any unverified step
aborts BEFORE the state file is written, with a non-zero exit.
An already-anchored tip (same height + hash in state) is a no-op.

BTC SOURCE (regtest): the BTC comes from the regtest BTC node's
miner wallet — mined regtest coins, worthless, created for testing.
For testnet/mainnet there is NO BTC funding path yet: the treasury
holds KAT, not BTC. See CHECKPOINTS.md — the gap is open, not closed.

Usage:
  python3 checkpoint.py [--state checkpoints.json] [--mine-confirm]
  python3 checkpoint.py --dry-run        # build payload + fee estimate only

Defaults assume the rig layout:
  KAT node  127.0.0.1:19446  datadir ~/workspace/rtbnxh-chain/build/regtest-wallet-kat
  BTC node  127.0.0.1:18443  datadir ~/workspace/kat-wallet/tools/btc-regtest
  BTC funding wallet: "miner"
"""

import argparse
import base64
import json
import os
import struct
import sys
import time
import urllib.request
import urllib.error

MAGIC = b"KATCKPT"          # 7 bytes, identifies a KAT checkpoint OP_RETURN
VERSION = 0x01
# OP_RETURN relay limit is 80 bytes; payload is 7 + 1 + 4 + 32 = 44 bytes.
MAX_OP_RETURN = 80

KAT_RPC_PORT = 19446
KAT_DATADIR = os.path.expanduser(
    "~/workspace/rtbnxh-chain/build/regtest-wallet-kat")
BTC_RPC_PORT = 18443
BTC_DATADIR = os.path.expanduser("~/workspace/kat-wallet/tools/btc-regtest")
BTC_WALLET = "miner"

# Fallback fee rate (BTC/kvB) when estimatesmartfee has no data on regtest.
# Matches the -fallbackfee=0.00001 the rig nodes run with.
FALLBACK_FEE_RATE_BTC_KVB = 0.00001
# Change outputs below this are dust; fundrawtransaction enforces it anyway.
MIN_CHANGE_BTC = 0.00001

STATE_DEFAULT = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                             "checkpoints.json")


class FailClosed(Exception):
    """Any failure that must abort the run without writing state."""


def rpc(port, datadir, method, params=None, wallet=None):
    """One JSON-RPC call over HTTP with cookie auth. Raises FailClosed."""
    cookie_path = os.path.join(datadir, "regtest", ".cookie")
    try:
        with open(cookie_path, "r") as f:
            cookie = f.read().strip()
    except OSError as e:
        raise FailClosed(f"cannot read RPC cookie {cookie_path}: {e}")
    url = f"http://127.0.0.1:{port}/"
    if wallet:
        url += f"wallet/{wallet}"
    body = json.dumps({
        "jsonrpc": "1.0", "id": "kat-checkpoint",
        "method": method, "params": params or [],
    }).encode()
    req = urllib.request.Request(url, data=body, headers={
        "Content-Type": "application/json",
        "Authorization": "Basic " + base64.b64encode(
            cookie.encode()).decode(),
    })
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            out = json.load(resp)
    except urllib.error.HTTPError as e:
        raise FailClosed(f"RPC {method} HTTP {e.code}: {e.read()[:300]!r}")
    except urllib.error.URLError as e:
        raise FailClosed(f"RPC {method} unreachable (node down?): {e}")
    if out.get("error"):
        raise FailClosed(f"RPC {method} error: {out['error']}")
    return out["result"]


def build_payload(kat_height, kat_hash_hex):
    """44-byte OP_RETURN payload. Raises FailClosed on bad input."""
    try:
        tip = bytes.fromhex(kat_hash_hex)
    except ValueError:
        raise FailClosed(f"KAT tip hash is not hex: {kat_hash_hex!r}")
    if len(tip) != 32:
        raise FailClosed(f"KAT tip hash is {len(tip)} bytes, expected 32")
    if not (0 <= kat_height < 2**32):
        raise FailClosed(f"KAT height out of uint32 range: {kat_height}")
    payload = MAGIC + bytes([VERSION]) + struct.pack("<I", kat_height) + tip
    assert len(payload) == 44 <= MAX_OP_RETURN
    return payload


def decode_payload(payload_hex):
    """Inverse of build_payload. Returns (height, hash_hex)."""
    raw = bytes.fromhex(payload_hex)
    if len(raw) != 44 or raw[:7] != MAGIC or raw[7] != VERSION:
        raise FailClosed(f"OP_RETURN payload is not a KAT checkpoint: "
                         f"{payload_hex!r}")
    height = struct.unpack("<I", raw[8:12])[0]
    return height, raw[12:44].hex()


def load_state(path):
    if not os.path.exists(path):
        return {"version": 1, "network": "regtest",
                "checkpoints": []}
    with open(path, "r") as f:
        state = json.load(f)
    if not isinstance(state.get("checkpoints"), list):
        raise FailClosed(f"state file {path} is malformed")
    return state


def save_state(path, state):
    tmp = path + ".tmp"
    with open(tmp, "w") as f:
        json.dump(state, f, indent=2)
        f.write("\n")
    os.replace(tmp, path)


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--state", default=STATE_DEFAULT,
                    help="durable checkpoint state file")
    ap.add_argument("--mine-confirm", action="store_true",
                    help="mine 1 regtest BTC block to confirm the anchor "
                         "(regtest only)")
    ap.add_argument("--dry-run", action="store_true",
                    help="build payload + fee estimate only; broadcast nothing")
    args = ap.parse_args()

    try:
        # --- 1. KAT tip (fail closed if the KAT node is unreachable) ---
        kat_info = rpc(KAT_RPC_PORT, KAT_DATADIR, "getblockchaininfo")
        kat_height = kat_info["blocks"]
        kat_hash = kat_info["bestblockhash"]
        print(f"KAT tip: height={kat_height} hash={kat_hash}")

        # --- idempotency: same tip already anchored? ---
        state = load_state(args.state)
        for rec in state["checkpoints"]:
            if (rec["kat_height"] == kat_height
                    and rec["kat_hash"] == kat_hash):
                print(f"already anchored: BTC tx {rec['btc_txid']} "
                      f"at BTC height {rec['btc_height']} — nothing to do")
                return 0

        payload = build_payload(kat_height, kat_hash)
        print(f"OP_RETURN payload ({len(payload)} B): {payload.hex()}")

        # --- 2. BTC chain state + fee estimate ---
        btc_info = rpc(BTC_RPC_PORT, BTC_DATADIR, "getblockchaininfo")
        btc_height_before = btc_info["blocks"]
        print(f"BTC tip before anchor: height={btc_height_before}")
        est = rpc(BTC_RPC_PORT, BTC_DATADIR,
                  "estimatesmartfee", [1])
        fee_rate = est.get("feerate")
        if fee_rate is None or fee_rate <= 0:
            fee_rate = FALLBACK_FEE_RATE_BTC_KVB
            print(f"estimatesmartfee returned {est!r}; "
                  f"using fallback fee rate {fee_rate} BTC/kvB")
        else:
            print(f"estimated fee rate: {fee_rate} BTC/kvB")
        if args.dry_run:
            print("dry run — no transaction built or broadcast")
            return 0

        # --- 3. Build + fund + sign + broadcast the anchor tx ---
        raw = rpc(BTC_RPC_PORT, BTC_DATADIR, "createrawtransaction",
                  [[], [{"data": payload.hex()}]], wallet=BTC_WALLET)
        funded = rpc(BTC_RPC_PORT, BTC_DATADIR, "fundrawtransaction",
                     [raw, {"feeRate": fee_rate}], wallet=BTC_WALLET)
        fee_btc = funded["fee"]
        signed = rpc(BTC_RPC_PORT, BTC_DATADIR,
                     "signrawtransactionwithwallet",
                     [funded["hex"]], wallet=BTC_WALLET)
        if not signed.get("complete"):
            raise FailClosed(f"signing incomplete: {signed}")
        txid = rpc(BTC_RPC_PORT, BTC_DATADIR, "sendrawtransaction",
                   [signed["hex"]])
        print(f"anchor broadcast: txid={txid} fee={fee_btc} BTC "
              f"({fee_btc * 1e8:.0f} sats)")

        # --- 4. Confirm (regtest: mine 1 block; else wait for mempool) ---
        btc_height = None
        btc_blockhash = None
        if args.mine_confirm:
            addr = rpc(BTC_RPC_PORT, BTC_DATADIR, "getnewaddress",
                       [], wallet=BTC_WALLET)
            mined = rpc(BTC_RPC_PORT, BTC_DATADIR,
                        "generatetoaddress", [1, addr])
            btc_blockhash = mined[0]
            btc_height = rpc(BTC_RPC_PORT, BTC_DATADIR,
                             "getblock", [btc_blockhash])["height"]
            print(f"mined confirmation block {btc_blockhash} "
                  f"at BTC height {btc_height}")
        else:
            # Poll the mempool for up to 60 s, then require a confirmation.
            deadline = time.time() + 60
            while time.time() < deadline:
                try:
                    tx = rpc(BTC_RPC_PORT, BTC_DATADIR,
                             "getrawtransaction", [txid, True])
                except FailClosed:
                    time.sleep(2)
                    continue
                if tx.get("confirmations", 0) >= 1:
                    btc_blockhash = tx["blockhash"]
                    btc_height = rpc(BTC_RPC_PORT, BTC_DATADIR,
                                     "getblock",
                                     [btc_blockhash])["height"]
                    break
                time.sleep(2)
            if btc_height is None:
                raise FailClosed(
                    f"anchor {txid} did not confirm within 60 s — "
                    f"state NOT recorded; check the BTC node manually")

        # --- 5. Verify the confirmed tx carries exactly our payload ---
        # NOTE: the BTC node runs without -txindex, so a confirmed tx
        # can only be fetched with its block hash as the 3rd argument.
        tx = rpc(BTC_RPC_PORT, BTC_DATADIR, "getrawtransaction",
                 [txid, True, btc_blockhash])
        if tx.get("confirmations", 0) < 1:
            raise FailClosed(f"anchor {txid} has "
                             f"{tx.get('confirmations', 0)} confirmations")
        op_returns = [o for o in tx["vout"]
                      if o["scriptPubKey"]["type"] == "nulldata"]
        if len(op_returns) != 1:
            raise FailClosed(f"anchor {txid} has {len(op_returns)} "
                             f"OP_RETURN outputs, expected 1")
        got_hex = op_returns[0]["scriptPubKey"]["hex"]
        # scriptPubKey hex is OP_RETURN (6a) + push opcode + payload.
        if not got_hex.startswith("6a"):
            raise FailClosed(f"anchor {txid} OP_RETURN script malformed: "
                             f"{got_hex!r}")
        # Strip "6a" + push-length byte(s): payload is 44 B -> 0x2c push.
        body = got_hex[2:]
        if body.startswith("2c"):
            body = body[2:]
        elif body.startswith("4c2c"):
            body = body[4:]
        else:
            raise FailClosed(f"unexpected OP_RETURN push encoding: "
                             f"{got_hex!r}")
        if body.lower() != payload.hex():
            raise FailClosed(f"OP_RETURN mismatch: on-chain {body} != "
                             f"built {payload.hex()}")
        h, hh = decode_payload(body)
        if h != kat_height or hh != kat_hash:
            raise FailClosed(f"decoded payload {h}/{hh} != KAT tip "
                             f"{kat_height}/{kat_hash}")
        print(f"verified: anchor confirmed ({tx['confirmations']} conf), "
              f"OP_RETURN decodes to KAT height {h}, hash {hh}")

        # --- 6. Record durable state (only after verification) ---
        record = {
            "kat_height": kat_height,
            "kat_hash": kat_hash,
            "btc_txid": txid,
            "btc_height": btc_height,
            "btc_blockhash": btc_blockhash,
            "fee_btc": fee_btc,
            "fee_rate_btc_kvb": fee_rate,
            "payload_hex": payload.hex(),
            "timestamp_utc": time.strftime("%Y-%m-%dT%H:%M:%SZ",
                                           time.gmtime()),
            "btc_source": "regtest miner wallet (mined regtest coins, "
                          "no value)",
        }
        state["checkpoints"].append(record)
        save_state(args.state, state)
        print(f"recorded checkpoint #{len(state['checkpoints'])} "
              f"in {args.state}")
        return 0

    except FailClosed as e:
        print(f"FAIL CLOSED: {e}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
