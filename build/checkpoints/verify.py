#!/usr/bin/env python3
"""
Verify KAT checkpoints recorded in checkpoints.json.

For each recorded checkpoint (or one --index / --txid):
  1. Fetch the anchor tx from the BTC node; require >= 1 confirmation.
  2. Decode its OP_RETURN and compare with the recorded KAT height/hash.
  3. Ask the KAT node for the block hash at the recorded KAT height —
     if it differs, history was rewritten AFTER the checkpoint
     (reorg / re-mine); the checkpoint makes that visible.

Exit 0 only if every checked checkpoint verifies. Read-only:
never broadcasts, mines, or writes state.

Usage:
  python3 verify.py [--state checkpoints.json] [--index N] [--txid HEX]
"""

import argparse
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from checkpoint import (FailClosed, rpc, decode_payload, load_state,
                        KAT_RPC_PORT, KAT_DATADIR,
                        BTC_RPC_PORT, BTC_DATADIR, STATE_DEFAULT)


def verify_one(rec):
    problems = []
    txid = rec["btc_txid"]
    # The BTC node runs without -txindex: fetch a confirmed tx with
    # its block hash as the 3rd argument.
    try:
        tx = rpc(BTC_RPC_PORT, BTC_DATADIR, "getrawtransaction",
                 [txid, True, rec.get("btc_blockhash")])
    except FailClosed as e:
        return [f"cannot fetch anchor tx {txid} from BTC node: {e}"]
    conf = tx.get("confirmations", 0)
    if conf < 1:
        problems.append(f"anchor {txid} unconfirmed ({conf} conf)")
    if tx.get("blockhash") != rec.get("btc_blockhash"):
        problems.append(f"anchor {txid} blockhash {tx.get('blockhash')} "
                        f"!= recorded {rec.get('btc_blockhash')}")
    op_returns = [o for o in tx.get("vout", [])
                  if o["scriptPubKey"]["type"] == "nulldata"]
    if len(op_returns) != 1:
        problems.append(f"anchor {txid} has {len(op_returns)} "
                        f"OP_RETURN outputs, expected 1")
        return problems
    body = op_returns[0]["scriptPubKey"]["hex"][2:]
    if body.startswith("2c"):
        body = body[2:]
    elif body.startswith("4c2c"):
        body = body[4:]
    else:
        problems.append(f"unexpected OP_RETURN push encoding: "
                        f"{op_returns[0]['scriptPubKey']['hex']!r}")
        return problems
    if body.lower() != rec["payload_hex"].lower():
        problems.append(f"OP_RETURN {body} != recorded "
                        f"{rec['payload_hex']}")
        return problems
    try:
        h, hh = decode_payload(body)
    except FailClosed as e:
        return [str(e)]
    if h != rec["kat_height"] or hh != rec["kat_hash"]:
        problems.append(f"decoded KAT {h}/{hh} != recorded "
                        f"{rec['kat_height']}/{rec['kat_hash']}")
    # Rewrite detection: does the KAT chain still have this hash
    # at this height?
    try:
        now_hash = rpc(KAT_RPC_PORT, KAT_DATADIR, "getblockhash",
                       [rec["kat_height"]])
    except FailClosed as e:
        return problems + [f"cannot read KAT node: {e}"]
    if now_hash != rec["kat_hash"]:
        problems.append(f"REWRITE DETECTED: KAT height "
                        f"{rec['kat_height']} is now {now_hash}, "
                        f"but checkpoint recorded {rec['kat_hash']}")
    return problems


def main():
    ap = argparse.ArgumentParser(description="Verify KAT checkpoints")
    ap.add_argument("--state", default=STATE_DEFAULT)
    ap.add_argument("--index", type=int, default=None,
                    help="verify only checkpoints[N] (0-based)")
    ap.add_argument("--txid", default=None,
                    help="verify only the checkpoint with this BTC txid")
    args = ap.parse_args()
    try:
        state = load_state(args.state)
    except (OSError, json.JSONDecodeError, FailClosed) as e:
        print(f"FAIL: cannot load state {args.state}: {e}", file=sys.stderr)
        return 1
    recs = state["checkpoints"]
    if args.index is not None:
        if not (0 <= args.index < len(recs)):
            print(f"FAIL: index {args.index} out of range "
                  f"(0..{len(recs) - 1})", file=sys.stderr)
            return 1
        recs = [recs[args.index]]
    if args.txid:
        recs = [r for r in recs if r["btc_txid"] == args.txid]
        if not recs:
            print(f"FAIL: no checkpoint with txid {args.txid}",
                  file=sys.stderr)
            return 1
    if not recs:
        print("no checkpoints recorded yet")
        return 0
    bad = 0
    for i, rec in enumerate(recs):
        problems = verify_one(rec)
        tag = (f"checkpoint #{i}: KAT {rec['kat_height']} "
               f"-> BTC {rec['btc_txid']} @ BTC height "
               f"{rec['btc_height']}")
        if problems:
            bad += 1
            print(f"FAIL {tag}")
            for p in problems:
                print(f"  - {p}")
        else:
            print(f"OK   {tag}")
    if bad:
        print(f"{bad}/{len(recs)} checkpoint(s) FAILED verification")
        return 1
    print(f"all {len(recs)} checkpoint(s) verified")
    return 0


if __name__ == "__main__":
    sys.exit(main())
