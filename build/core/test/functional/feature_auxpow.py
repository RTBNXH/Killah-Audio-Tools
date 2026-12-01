#!/usr/bin/env python3
# Copyright (c) 2026 The KAT developers
# Distributed under the MIT software license, see the accompanying
# file COPYING or http://www.opensource.org/licenses/mit-license.php.
"""Test AuxPoW (merged mining) on the KAT chain.

Covers AUXPOW-DESIGN.md section 7.2 (regtest scenarios):
  F1  generatetoaddress mines blocks (dummy auxpow, version 0x4B410104)
  F2  createauxblock + submitauxblock with a real merged-mined parent
  F3  block without auxpow is rejected (bad-auxpow)
  F4  block with the wrong chain ID is rejected (bad-auxpow)
  F5  parent block carrying the KAT chain ID is rejected
      (bad-auxpow-parent-chain-id)
  F6  auxpow committing the wrong chain merkle root is rejected
      (bad-auxpow-chain-merkle)
  F7  auxpow with the wrong chain index is rejected
      (bad-auxpow-chain-merkle)
  F8  parent block missing the target is rejected (high-hash)
  F9  submitauxblock for an unknown block hash errors

The parent chain is built in pure Python (no BTC binary in the test
framework): a height-0 chain tree (empty branch), a parent coinbase
whose scriptSig carries the merged-mining header (0xfabe6d6d), the
chain merkle root, the tree size and a nonce, and a parent header
mined to the KAT target.
"""

import time

from test_framework.blocktools import create_block, create_coinbase
from test_framework.messages import (
    CBlockHeader,
    COutPoint,
    CTransaction,
    CTxIn,
    CTxOut,
    hash256,
    ser_compact_size,
    ser_uint256,
    uint256_from_compact,
    uint256_from_str,
)
from test_framework.script import CScript, OP_TRUE
from test_framework.test_framework import BitcoinTestFramework
from test_framework.util import assert_equal, assert_raises_rpc_error

KAT_CHAIN_ID = 0x4B41
# version 4 | auxpow flag (bit 8) | chain ID 0x4B41 << 16
AUXPOW_VERSION = 0x4B410104
MM_HEADER = bytes([0xFA, 0xBE]) + b"mm"  # pchMergedMiningHeader
KAT_SUBSIDY_SATS = 1237500000  # 12.375 KAT per block (pre-halving)


def get_expected_index(nonce, chain_id, height):
    """Mirror of CAuxPow::getExpectedIndex (src/auxpow.cpp)."""
    mod = 1 << height
    rand = nonce
    rand = rand * 1103515245 + 12345
    rand %= mod
    rand += chain_id
    rand = rand * 1103515245 + 12345
    rand %= mod
    return rand


class AuxPowTest(BitcoinTestFramework):
    def set_test_params(self):
        self.num_nodes = 1
        self.setup_clean_chain = True
        # F1/F2 need an address for the coinbase payout.
        self.skip_if_no_wallet()

    def add_options(self, parser):
        self.add_wallet_options(parser)

    # -- KAT coinbase helper -------------------------------------------------

    def make_coinbase(self, height):
        """Build a coinbase paying the KAT subsidy (12.375 KAT).

        create_coinbase computes nValue * COIN, so a fractional nValue
        (12.375) leaves a float that breaks its internal calc_sha256;
        build with an int value first, then fix the value and rehash.
        """
        coinbase = create_coinbase(height, nValue=12)
        coinbase.vout[0].nValue = KAT_SUBSIDY_SATS
        coinbase.rehash()
        return coinbase

    # -- parent-chain helpers (pure Python) ------------------------------

    def build_parent_coinbase(self, aux_hash_hex, *, nonce=0, root_hex=None,
                              size=None):
        """Build the parent chain's coinbase committing to the aux block.

        aux_hash_hex: display-order hex of the KAT block hash.
        root_hex: chain merkle root to commit (display order); defaults to
            the aux hash itself (height-0 chain tree).
        size: chain tree size (1 << height); defaults to 1.
        """
        root = bytes.fromhex(root_hex) if root_hex is not None \
            else bytes.fromhex(aux_hash_hex)
        tree_size = size if size is not None else 1
        mm_data = (MM_HEADER + root
                   + tree_size.to_bytes(4, "little")
                   + nonce.to_bytes(4, "little"))
        # push 44 bytes of merged-mining data
        script_sig = CScript(b"\x2c" + mm_data)
        coinbase = CTransaction()
        coinbase.version = 1
        coinbase.vin.append(
            CTxIn(COutPoint(0, 0xFFFFFFFF), script_sig, 0xFFFFFFFF))
        coinbase.vout.append(CTxOut(0, CScript([OP_TRUE])))  # OP_TRUE
        coinbase.nLockTime = 0
        coinbase.calc_sha256()
        return coinbase

    def build_parent_block(self, coinbase, nbits, *, version=1, ntime=None,
                           mine=True):
        """Build a parent block header around a coinbase.

        With mine=True, find a nonce whose hash meets the target; with
        mine=False, find a nonce whose hash FAILS the target (F8).
        """
        header = CBlockHeader()
        header.nVersion = version
        header.hashPrevBlock = 0
        header.hashMerkleRoot = coinbase.sha256
        header.nTime = ntime if ntime is not None else int(time.time())
        header.nBits = nbits
        header.nNonce = 0
        target = uint256_from_compact(nbits)
        while True:
            header.calc_sha256()
            meets = header.sha256 <= target
            if meets == mine:
                return header
            header.nNonce += 1
            header.sha256 = None

    def serialize_auxpow(self, coinbase, chain_branch, chain_index,
                         parent_header):
        """Serialise a CAuxPow: coinbase, hashBlock (zeros), merkle branch,
        index, chain branch, chain index, parent block header."""
        r = b""
        r += coinbase.serialize_with_witness()
        r += b"\x00" * 32  # hashBlock (serialised as zeros)
        r += ser_compact_size(0)  # vMerkleBranch (coinbase is the only tx)
        r += (0).to_bytes(4, "little")  # nIndex
        r += ser_compact_size(len(chain_branch))
        for h in chain_branch:
            r += ser_uint256(h)
        r += chain_index.to_bytes(4, "little")  # nChainIndex
        r += parent_header.serialize()
        return r

    def build_auxpow_block(self, node, *, version=AUXPOW_VERSION,
                           parent_version=1, root_hex=None, size=None,
                           nonce=0, chain_branch=(), chain_index=0,
                           mine_parent=True):
        """Build a full KAT block (hex) carrying an auxpow.

        root_hex may be a callable taking the aux hash hex and returning
        the root hex to commit (needed when the root depends on the block
        hash, as in F7).
        """
        tmpl = node.getblocktemplate({"rules": ["segwit"]})
        coinbase = self.make_coinbase(tmpl["height"])
        block = create_block(int(tmpl["previousblockhash"], 0x10), coinbase,
                             ntime=tmpl["curtime"], version=version,
                             tmpl=tmpl)
        block.calc_sha256()
        aux_hash_hex = block.hash
        if callable(root_hex):
            root_hex = root_hex(aux_hash_hex)
        parent_coinbase = self.build_parent_coinbase(
            aux_hash_hex, nonce=nonce, root_hex=root_hex, size=size)
        parent = self.build_parent_block(parent_coinbase, block.nBits,
                                         version=parent_version,
                                         mine=mine_parent)
        auxpow = self.serialize_auxpow(parent_coinbase, chain_branch,
                                       chain_index, parent)
        header_bytes = CBlockHeader.serialize(block)
        tx_bytes = (ser_compact_size(len(block.vtx))
                    + b"".join(tx.serialize_with_witness()
                               for tx in block.vtx))
        return (header_bytes + auxpow + tx_bytes).hex()

    # -- scenarios ---------------------------------------------------------

    def run_test(self):
        node = self.nodes[0]
        addr = node.getnewaddress()

        # F1: generatetoaddress mines blocks with the dummy auxpow.
        self.log.info("F1: mining with generatetoaddress (dummy auxpow)")
        self.generatetoaddress(node, 2, addr)
        assert_equal(node.getblockcount(), 2)
        tip = node.getbestblockhash()
        block = node.getblock(tip)
        assert_equal(block["version"], AUXPOW_VERSION)
        assert_equal(block["height"], 2)

        # F2: real merged-mined block via createauxblock / submitauxblock.
        self.log.info("F2: createauxblock + submitauxblock")
        aux = node.createauxblock(addr)
        aux_hash = aux["hash"]
        assert_equal(aux["chainid"], KAT_CHAIN_ID)
        nbits = int(aux["bits"], 0x10)
        parent_coinbase = self.build_parent_coinbase(aux_hash)
        parent = self.build_parent_block(parent_coinbase, nbits)
        auxpow_hex = self.serialize_auxpow(parent_coinbase, (), 0,
                                           parent).hex()
        assert node.submitauxblock(aux_hash, auxpow_hex)
        assert_equal(node.getblockcount(), 3)
        assert_equal(node.getbestblockhash(), aux_hash)
        assert_equal(node.getblock(aux_hash)["version"], AUXPOW_VERSION)

        # F3: block without auxpow is rejected.
        self.log.info("F3: block without auxpow rejected")
        tmpl = node.getblocktemplate({"rules": ["segwit"]})
        coinbase = self.make_coinbase(tmpl["height"])
        block = create_block(int(tmpl["previousblockhash"], 0x10), coinbase,
                             ntime=tmpl["curtime"], version=4, tmpl=tmpl)
        # Mine the KAT header itself, so the only defect is the missing
        # auxpow.
        target = uint256_from_compact(block.nBits)
        while True:
            block.calc_sha256()
            if block.sha256 <= target:
                break
            block.nNonce += 1
            block.sha256 = None
        assert_equal(node.submitblock(block.serialize().hex()), "bad-auxpow")
        assert_equal(node.getblockcount(), 3)

        # F4: block with the wrong chain ID is rejected.
        self.log.info("F4: wrong chain ID rejected")
        block_hex = self.build_auxpow_block(
            node, version=0x00010104)  # version 4 | flag | chain ID 0x0001
        assert_equal(node.submitblock(block_hex), "bad-auxpow")
        assert_equal(node.getblockcount(), 3)

        # F5: parent block carrying the KAT chain ID is rejected.
        # Parent version has the KAT chain ID but the auxpow flag clear,
        # so the parent-chain-ID check inside CAuxPow::check fires.
        self.log.info("F5: parent with KAT chain ID rejected")
        block_hex = self.build_auxpow_block(
            node, parent_version=0x4B410004)
        assert_equal(node.submitblock(block_hex),
                     "bad-auxpow-parent-chain-id")
        assert_equal(node.getblockcount(), 3)

        # F6: auxpow committing the wrong chain merkle root is rejected.
        self.log.info("F6: wrong chain merkle root rejected")
        block_hex = self.build_auxpow_block(node, root_hex="00" * 32)
        assert_equal(node.submitblock(block_hex), "bad-auxpow-chain-merkle")
        assert_equal(node.getblockcount(), 3)

        # F7: auxpow with the wrong chain index is rejected.
        # Height-1 chain tree: branch [H], index 0, but nonce 0 expects
        # index getExpectedIndex(0, 0x4B41, 1) == 1.
        self.log.info("F7: wrong chain index rejected")
        assert_equal(get_expected_index(0, KAT_CHAIN_ID, 1), 1)
        branch_bytes = hash256(b"kat-auxpow-test-branch")
        branch_int = uint256_from_str(branch_bytes)

        def f7_root(aux_hash_hex):
            aux_internal = bytes.fromhex(aux_hash_hex)[::-1]
            root_internal = hash256(aux_internal + branch_bytes)
            return root_internal[::-1].hex()

        block_hex = self.build_auxpow_block(
            node, root_hex=f7_root, size=2, nonce=0,
            chain_branch=[branch_int], chain_index=0)
        assert_equal(node.submitblock(block_hex), "bad-auxpow-chain-merkle")
        assert_equal(node.getblockcount(), 3)

        # F8: parent block missing the target is rejected.
        self.log.info("F8: parent missing the target rejected")
        block_hex = self.build_auxpow_block(node, mine_parent=False)
        assert_equal(node.submitblock(block_hex), "high-hash")
        assert_equal(node.getblockcount(), 3)

        # F9: submitauxblock for an unknown block hash errors.
        self.log.info("F9: submitauxblock with unknown hash errors")
        assert_raises_rpc_error(-8, "block hash unknown",
                                node.submitauxblock, "00" * 32, "00")


if __name__ == "__main__":
    AuxPowTest(__file__).main()
