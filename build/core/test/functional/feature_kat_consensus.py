#!/usr/bin/env python3
# Copyright (c) 2026 The KAT developers
# Distributed under the MIT software license, see the accompanying
# file COPYING or http://www.opensource.org/licenses/mit-license.php.
"""Test KAT-specific consensus rules live on regtest
(MAINNET-READINESS.md item 9, R5 High).

Unit-test companion: src/test/kat_consensus_tests.cpp (subsidy schedule,
total supply, DigiShield clamp values, genesis values, AuxPoW-required
CheckProofOfWork cases). This file proves the same rules on a running
node, where only live mining can show them:

  K1  genesis block: hash, version, bits, merkle root, 12.5 KAT coinbase
  K2  block-1 coinbase pays 210,012.375 KAT (premine + subsidy);
      blocks 2+ pay exactly 12.375 KAT (premine appears nowhere else)
  K3  every mined block carries AuxPoW version 0x4B410104, and every
      consecutive nBits step stays inside the DigiShield -25%/+50% bounds
  K4  a mined legacy block (version 4, no auxpow, valid PoW on its own
      header) is rejected with bad-auxpow and the tip does not move
  K5  createauxblock reports chain ID 19265 (AuxPoW active from genesis)

The subsidy halving boundaries (840,000 blocks) and the no-tail-emission
rule cannot be mined to on regtest; they are covered by the unit tests.
"""

from decimal import Decimal

from test_framework.blocktools import create_block, create_coinbase
from test_framework.messages import uint256_from_compact
from test_framework.test_framework import BitcoinTestFramework
from test_framework.util import assert_equal

AUXPOW_VERSION = 0x4B410104
KAT_CHAIN_ID = 0x4B41
REGTEST_GENESIS_HASH = "52244effc0295b498697a67ca9fae4d9834f5100933cef4c43a66499a08ccce4"
REGTEST_GENESIS_MERKLE = "ce616b2af3384345925d6a7ad42f304888da902199000c2ef69a294446d7fa46"
REGTEST_GENESIS_TIME = 1795951860
KAT_SUBSIDY_SATS = 1237500000  # 12.375 KAT
KAT_PREMINE_SATS = 210000 * 100000000  # 210,000 KAT


class KatConsensusTest(BitcoinTestFramework):
    def set_test_params(self):
        self.num_nodes = 1
        self.setup_clean_chain = True
        self.skip_if_no_wallet()

    def add_options(self, parser):
        self.add_wallet_options(parser)

    def make_coinbase(self, height, value_sats):
        """Build a coinbase paying value_sats (create_coinbase cannot take
        the fractional 12.375 directly, so fix the value and rehash)."""
        coinbase = create_coinbase(height, nValue=12)
        coinbase.vout[0].nValue = value_sats
        coinbase.rehash()
        return coinbase

    def run_test(self):
        node = self.nodes[0]
        addr = node.getnewaddress()

        # K1: genesis block values.
        self.log.info("K1: regtest genesis block values")
        assert_equal(node.getblockhash(0), REGTEST_GENESIS_HASH)
        genesis_header = node.getblockheader(REGTEST_GENESIS_HASH)
        assert_equal(genesis_header["version"], 1)
        assert_equal(genesis_header["bits"], "207fffff")
        assert_equal(genesis_header["time"], REGTEST_GENESIS_TIME)
        assert_equal(genesis_header["merkleroot"], REGTEST_GENESIS_MERKLE)
        genesis = node.getblock(REGTEST_GENESIS_HASH, 2)
        assert_equal(genesis["tx"][0]["vout"][0]["value"], Decimal("12.5"))

        # Mine 6 blocks, one at a time, with mocktime advancing exactly
        # 150 s per block (the KAT spacing), so every solve after the
        # first is on-time (the first has no previous solve time, so
        # DigiShield treats it as an instant solve — see pow.cpp).
        self.log.info("K2/K3: mining 6 blocks at exactly 150 s spacing")
        mocktime = REGTEST_GENESIS_TIME + 150
        node.setmocktime(mocktime)
        nbits_seen = [genesis_header["bits"]]
        versions_seen = []
        for height in range(1, 7):
            self.generatetoaddress(node, 1, addr)
            assert_equal(node.getblockcount(), height)
            tip_hash = node.getbestblockhash()
            header = node.getblockheader(tip_hash)
            versions_seen.append(header["version"])
            nbits_seen.append(header["bits"])
            block = node.getblock(tip_hash, 2)
            coinbase_value = block["tx"][0]["vout"][0]["value"]
            if height == 1:
                # K2: block 1 pays premine + subsidy.
                assert_equal(coinbase_value, Decimal("210012.375"))
            else:
                # K2: every other block pays exactly the subsidy, no premine.
                assert_equal(coinbase_value, Decimal("12.375"))
            mocktime += 150
            node.setmocktime(mocktime)

        # K3: every mined block is an AuxPoW block with the KAT chain ID.
        for version in versions_seen:
            assert_equal(version, AUXPOW_VERSION)

        # K3: every nBits step is inside the DigiShield -25%/+50% bounds
        # (new target between 3/4 and 3/2 of the old target). The first
        # mined block steps to 0.88x (the genesis special case in pow.cpp:
        # no previous solve time, so timespan 0); later on-time solves
        # drift down by one compact mantissa unit per block — the
        # divide-first remainder in CalculateNextWorkRequired, a relative
        # drift of ~1e-7 per block, far inside the bounds.
        targets = [uint256_from_compact(int(b, 16)) for b in nbits_seen]
        for old, new in zip(targets, targets[1:]):
            assert new * 4 >= old * 3, f"target fell more than 25%: {old} -> {new}"
            assert new * 2 <= old * 3, f"target rose more than 50%: {old} -> {new}"
        # Total drift over the 6 mined blocks is 6 mantissa units out of
        # ~7.4M: the final target is within 0.1% of the first mined one.
        assert targets[-1] * 1000 >= targets[1] * 999

        # K5: AuxPoW is active from genesis (createauxblock chain ID).
        self.log.info("K5: createauxblock reports the KAT chain ID")
        aux = node.createauxblock(addr)
        assert_equal(aux["chainid"], KAT_CHAIN_ID)

        # K4: legacy block (no auxpow, valid PoW on its own header) rejected.
        self.log.info("K4: legacy block without auxpow rejected (bad-auxpow)")
        tmpl = node.getblocktemplate({"rules": ["segwit"]})
        coinbase = self.make_coinbase(tmpl["height"], KAT_SUBSIDY_SATS)
        block = create_block(int(tmpl["previousblockhash"], 0x10), coinbase,
                             ntime=tmpl["curtime"], version=4, tmpl=tmpl)
        target = uint256_from_compact(block.nBits)
        while True:
            block.calc_sha256()
            if block.sha256 <= target:
                break
            block.nNonce += 1
            block.sha256 = None
        assert_equal(node.submitblock(block.serialize().hex()), "bad-auxpow")
        assert_equal(node.getblockcount(), 6)


if __name__ == "__main__":
    KatConsensusTest(__file__).main()
