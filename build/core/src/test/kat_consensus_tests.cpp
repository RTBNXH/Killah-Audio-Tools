// Copyright (c) 2026 The KAT developers
// Distributed under the MIT software license, see the accompanying
// file COPYING or http://www.opensource.org/licenses/mit-license.php.

/**
 * KAT-specific consensus tests (MAINNET-READINESS.md item 9, R5 High).
 *
 * These pin DeWayn's locked decisions (decisions.md) against the fork code:
 *   - 21,000,000 KAT max supply (MAX_MONEY), premine inside the total (Q29)
 *   - 12.375 KAT starting subsidy, halving every 840,000 blocks, no tail
 *   - 210,000 KAT premine in the block-1 coinbase ONLY (slow drip after)
 *   - DigiShield retarget: amplitude filter 1/8, clamps -25% / +50% per block
 *   - 150 s block spacing on every network
 *   - AuxPoW required from genesis (nAuxPowStartHeight 0, chain ID 0x4B41)
 *   - Genesis block hash / values (mainnet + regtest)
 *
 * What this file does NOT cover (already covered elsewhere, do not redo):
 *   - AuxPoW validation matrix: src/test/auxpow_tests.cpp (8/8, 171 asserts)
 *     + test/functional/feature_auxpow.py F1-F9.
 *   - Bitcoin's own pow_tests / validation_tests encode Bitcoin's constants
 *     (50 BTC subsidy, Bitcoin total supply, pre-DigiShield nBits) and can
 *     NEVER pass as written on KAT; they are fork-intentional failures, not
 *     defects. See build/AUXPOW-AUDIT-2026-12-01.md.
 */

#include <arith_uint256.h>
#include <chain.h>
#include <chainparams.h>
#include <common/args.h>
#include <consensus/amount.h>
#include <consensus/params.h>
#include <pow.h>
#include <primitives/block.h>
#include <uint256.h>
#include <util/chaintype.h>
#include <validation.h>

#include <test/util/setup_common.h>

#include <algorithm>
#include <boost/test/unit_test.hpp>
#include <vector>

BOOST_FIXTURE_TEST_SUITE(kat_consensus_tests, BasicTestingSetup)

// KAT money constants (decisions.md Q3 + Q29). Written out literally here so
// the tests fail if the code ever drifts from the locked decisions.
static constexpr CAmount KAT_INITIAL_SUBSIDY = 12375 * COIN / 1000; // 12.375 KAT
static constexpr CAmount KAT_PREMINE = 210000 * COIN;                // 210,000 KAT
static constexpr int KAT_HALVING_INTERVAL = 840000;
static constexpr int64_t KAT_BLOCK_SPACING = 150; // 2.5 minutes

static const Consensus::Params& MainConsensus(const ArgsManager& args)
{
    // CreateChainParams is used (as in pow_tests) so the test reads the real
    // chainparams table, not a hand-built copy of it.
    static const auto params = CreateChainParams(args, ChainType::MAIN);
    return params->GetConsensus();
}

/** Exact total mining emission in satoshis, summed era by era. */
static int64_t TotalEmissionSats(const Consensus::Params& consensus)
{
    int64_t total = 0;
    for (int halvings = 0; halvings < 64; ++halvings) {
        total += (int64_t)KAT_HALVING_INTERVAL *
                 GetBlockSubsidy(halvings * KAT_HALVING_INTERVAL, consensus);
    }
    return total;
}

BOOST_AUTO_TEST_CASE(max_money_is_21m)
{
    BOOST_CHECK_EQUAL(MAX_MONEY, 21000000 * COIN);
    BOOST_CHECK(MoneyRange(0));
    BOOST_CHECK(MoneyRange(MAX_MONEY));
    BOOST_CHECK(!MoneyRange(MAX_MONEY + 1));
    BOOST_CHECK(!MoneyRange(-1));
    // The premine alone must fit inside the cap.
    BOOST_CHECK(KAT_PREMINE < MAX_MONEY);
}

BOOST_AUTO_TEST_CASE(subsidy_schedule)
{
    const Consensus::Params& consensus = MainConsensus(*m_node.args);
    BOOST_CHECK_EQUAL(consensus.nSubsidyHalvingInterval, KAT_HALVING_INTERVAL);

    // Era 0: 12.375 KAT everywhere except block 1 (premine, tested below).
    BOOST_CHECK_EQUAL(GetBlockSubsidy(0, consensus), KAT_INITIAL_SUBSIDY);
    BOOST_CHECK_EQUAL(GetBlockSubsidy(2, consensus), KAT_INITIAL_SUBSIDY);
    BOOST_CHECK_EQUAL(GetBlockSubsidy(100, consensus), KAT_INITIAL_SUBSIDY);
    BOOST_CHECK_EQUAL(GetBlockSubsidy(KAT_HALVING_INTERVAL - 1, consensus),
                      KAT_INITIAL_SUBSIDY);

    // Halving boundaries: exactly at the boundary the subsidy halves, and it
    // stays at the new level until the next boundary.
    BOOST_CHECK_EQUAL(GetBlockSubsidy(KAT_HALVING_INTERVAL, consensus),
                      KAT_INITIAL_SUBSIDY / 2); // 6.1875 KAT
    BOOST_CHECK_EQUAL(GetBlockSubsidy(2 * KAT_HALVING_INTERVAL - 1, consensus),
                      KAT_INITIAL_SUBSIDY / 2);
    BOOST_CHECK_EQUAL(GetBlockSubsidy(2 * KAT_HALVING_INTERVAL, consensus),
                      KAT_INITIAL_SUBSIDY / 4); // 3.09375 KAT
    BOOST_CHECK_EQUAL(GetBlockSubsidy(3 * KAT_HALVING_INTERVAL, consensus),
                      154687500); // 1.546875 KAT
}

BOOST_AUTO_TEST_CASE(premine_block1_only)
{
    const Consensus::Params& consensus = MainConsensus(*m_node.args);

    // Block 1 pays the premine on top of the normal subsidy.
    BOOST_CHECK_EQUAL(GetBlockSubsidy(1, consensus),
                      KAT_INITIAL_SUBSIDY + KAT_PREMINE); // 210,012.375 KAT
    BOOST_CHECK_EQUAL(GetBlockSubsidy(1, consensus) - GetBlockSubsidy(2, consensus),
                      KAT_PREMINE);

    // Nowhere else: genesis height, the block after, every halving boundary,
    // and far-future heights pay exactly the plain halved subsidy.
    BOOST_CHECK_EQUAL(GetBlockSubsidy(0, consensus), KAT_INITIAL_SUBSIDY);
    BOOST_CHECK_EQUAL(GetBlockSubsidy(2, consensus), KAT_INITIAL_SUBSIDY);
    BOOST_CHECK_EQUAL(GetBlockSubsidy(3, consensus), KAT_INITIAL_SUBSIDY);
    for (int h = 1; h <= 32; ++h) {
        const int height = h * KAT_HALVING_INTERVAL;
        BOOST_CHECK_EQUAL(GetBlockSubsidy(height, consensus),
                          KAT_INITIAL_SUBSIDY >> h);
    }
}

BOOST_AUTO_TEST_CASE(subsidy_total_supply)
{
    const Consensus::Params& consensus = MainConsensus(*m_node.args);

    // 12.375 * 840,000 * 2 = 20,790,000 KAT of emission in the ideal
    // (untruncated) arithmetic. Integer halving truncation loses a little:
    // the last paying era pays 1 sat/block, then the subsidy hits 0.
    // Exact era-by-era total, computed from the code under test:
    // 20,789,999.916 KAT of emission.
    BOOST_CHECK_EQUAL(TotalEmissionSats(consensus), 2078999991600000LL);

    // Emission + premine stays inside the 21M cap, 0.084 KAT under it.
    const int64_t total = TotalEmissionSats(consensus) + KAT_PREMINE;
    BOOST_CHECK_EQUAL(total, 2099999991600000LL);
    BOOST_CHECK(total <= MAX_MONEY);
    BOOST_CHECK(MAX_MONEY - total == 8400000); // 0.084 KAT of truncation dust
    BOOST_CHECK(total > MAX_MONEY - COIN);      // within 1 KAT of the cap
}

BOOST_AUTO_TEST_CASE(subsidy_no_tail_emission)
{
    const Consensus::Params& consensus = MainConsensus(*m_node.args);

    // The subsidy right-shifts to 1 sat in era 30 and to 0 in era 31.
    BOOST_CHECK_EQUAL(GetBlockSubsidy(30 * KAT_HALVING_INTERVAL, consensus), 1);
    BOOST_CHECK_EQUAL(GetBlockSubsidy(30 * KAT_HALVING_INTERVAL + KAT_HALVING_INTERVAL - 1,
                                      consensus),
                      1);
    BOOST_CHECK_EQUAL(GetBlockSubsidy(31 * KAT_HALVING_INTERVAL, consensus), 0);

    // No tail emission: once it is 0 it stays 0 forever, including past the
    // 64-halving guard and at extreme heights.
    BOOST_CHECK_EQUAL(GetBlockSubsidy(32 * KAT_HALVING_INTERVAL, consensus), 0);
    BOOST_CHECK_EQUAL(GetBlockSubsidy(100 * KAT_HALVING_INTERVAL, consensus), 0);
    BOOST_CHECK_EQUAL(GetBlockSubsidy(64 * KAT_HALVING_INTERVAL, consensus), 0);
}

BOOST_AUTO_TEST_CASE(chainparams_all_networks)
{
    // The money shape, block spacing, and AuxPoW-from-genesis rules are
    // identical on every network; a drift on any one of them is a bug.
    const ChainType chains[] = {ChainType::MAIN, ChainType::TESTNET,
                                ChainType::TESTNET4, ChainType::SIGNET,
                                ChainType::REGTEST};
    for (const ChainType chain : chains) {
        const auto params = CreateChainParams(*m_node.args, chain);
        const Consensus::Params& consensus = params->GetConsensus();
        BOOST_CHECK_EQUAL(consensus.nSubsidyHalvingInterval, KAT_HALVING_INTERVAL);
        BOOST_CHECK_EQUAL(consensus.nPowTargetSpacing, KAT_BLOCK_SPACING);
        BOOST_CHECK_EQUAL(consensus.nPowTargetTimespan, KAT_BLOCK_SPACING);
        BOOST_CHECK_EQUAL(consensus.DifficultyAdjustmentInterval(), 1);
        BOOST_CHECK_EQUAL(consensus.nAuxpowChainId, 0x4B41);
        BOOST_CHECK(consensus.fStrictChainId);
        BOOST_CHECK_EQUAL(consensus.nAuxPowStartHeight, 0);
        BOOST_CHECK(!consensus.AllowLegacyBlocks(1));
        BOOST_CHECK(!consensus.AllowLegacyBlocks(1000000));
    }
}

BOOST_AUTO_TEST_CASE(genesis_mainnet_values)
{
    const auto params = CreateChainParams(*m_node.args, ChainType::MAIN);
    const CBlock& genesis = params->GenesisBlock();
    // Mined 2026-11-30; verified independently with
    // build/tools/verify_genesis.py (see build/STEP2-NOTES.md section 5).
    BOOST_CHECK_EQUAL(genesis.GetHash().GetHex(),
                      "00000000099973128de7aa365e79c0ef1493fd8f1e7ece02b0d7e3ed18f4d878");
    BOOST_CHECK_EQUAL(genesis.hashMerkleRoot.GetHex(),
                      "ce616b2af3384345925d6a7ad42f304888da902199000c2ef69a294446d7fa46");
    BOOST_CHECK_EQUAL(genesis.nTime, 1795937460U);
    BOOST_CHECK_EQUAL(genesis.nBits, 0x1d00ffffU);
    BOOST_CHECK_EQUAL(genesis.nVersion, 1);
    BOOST_CHECK(genesis.hashPrevBlock.IsNull());
    BOOST_CHECK_EQUAL(genesis.vtx.size(), 1U);
    // Genesis coinbase: 12.5 KAT to an ephemeral key whose private key was
    // never saved. Unspendable in Core (never enters the UTXO set) — the
    // premine does NOT live here, it lives in the block-1 coinbase.
    BOOST_CHECK_EQUAL(genesis.vtx[0]->vout[0].nValue, 125 * COIN / 10);
    BOOST_CHECK_EQUAL(params->GetConsensus().hashGenesisBlock.GetHex(),
                      "00000000099973128de7aa365e79c0ef1493fd8f1e7ece02b0d7e3ed18f4d878");
    // DeWayn's genesis line is embedded in the coinbase scriptSig.
    const CScript& script_sig = genesis.vtx[0]->vin[0].scriptSig;
    const std::string genesis_line = "29/Nov/2026";
    BOOST_CHECK(std::search(script_sig.begin(), script_sig.end(),
                            genesis_line.begin(), genesis_line.end()) !=
                script_sig.end());
}

BOOST_AUTO_TEST_CASE(genesis_regtest_values)
{
    const auto params = CreateChainParams(*m_node.args, ChainType::REGTEST);
    const CBlock& genesis = params->GenesisBlock();
    // Same block as mainnet except time/nonce/bits (regtest mines instantly).
    BOOST_CHECK_EQUAL(genesis.GetHash().GetHex(),
                      "52244effc0295b498697a67ca9fae4d9834f5100933cef4c43a66499a08ccce4");
    BOOST_CHECK_EQUAL(genesis.hashMerkleRoot.GetHex(),
                      "ce616b2af3384345925d6a7ad42f304888da902199000c2ef69a294446d7fa46");
    BOOST_CHECK_EQUAL(genesis.nTime, 1795951860U);
    BOOST_CHECK_EQUAL(genesis.nBits, 0x207fffffU);
    BOOST_CHECK_EQUAL(genesis.nVersion, 1);
    BOOST_CHECK_EQUAL(genesis.vtx[0]->vout[0].nValue, 125 * COIN / 10);
}

/** DigiShield helper: retarget from starting target `start_nbits` after a
 *  solve that took `actual_timespan` seconds. Expected nBits values were
 *  computed offline from the formula in src/pow.cpp (amplitude filter 1/8,
 *  clamps 112..225 on a 150 s timespan, divide-first-then-multiply, result
 *  capped at the pow limit) so the test pins the numbers instead of
 *  re-running the same code. */
static unsigned int DigiShieldNextBits(int64_t actual_timespan,
                                       const Consensus::Params& consensus,
                                       uint32_t start_nbits)
{
    CBlockIndex pindexLast;
    pindexLast.nHeight = 100;
    pindexLast.nTime = 1700000000;
    pindexLast.nBits = start_nbits;
    return CalculateNextWorkRequired(&pindexLast,
                                     pindexLast.nTime - actual_timespan,
                                     consensus);
}

BOOST_AUTO_TEST_CASE(digishield_retarget_clamps)
{
    const Consensus::Params& consensus = MainConsensus(*m_node.args);
    // From the pow limit (0x1d00ffff): downward retargets move freely, any
    // upward retarget caps at the pow limit.
    // Instant solve (0 s): modulated timespan 150 + (0-150)/8 = 132, so the
    // target falls to 132/150 = 0.88 of the old target (difficulty up 12%).
    BOOST_CHECK_EQUAL(DigiShieldNextBits(0, consensus, 0x1d00ffff), 0x1d00e146U);
    // On-time solve (150 s): modulated 150, target unchanged up to the
    // divide-first remainder (0x1d00fffe, one compact step below the limit).
    BOOST_CHECK_EQUAL(DigiShieldNextBits(150, consensus, 0x1d00ffff), 0x1d00fffeU);
    // Fast solve (75 s): modulated 150 + (75-150)/8 = 141, target 0.94x.
    BOOST_CHECK_EQUAL(DigiShieldNextBits(75, consensus, 0x1d00ffff), 0x1d00f0a2U);
    // Slow solve (300 s, 2x spacing): modulated 150 + 150/8 = 168, target
    // would rise to 1.12x — but the old target IS the pow limit, so the
    // result caps at the pow limit instead of exceeding it.
    BOOST_CHECK_EQUAL(DigiShieldNextBits(300, consensus, 0x1d00ffff), 0x1d00ffffU);
    // Very slow solve (100,000 s): modulated clamps to the 225 max, target
    // would rise 1.5x, capped at the pow limit as above.
    BOOST_CHECK_EQUAL(DigiShieldNextBits(100000, consensus, 0x1d00ffff), 0x1d00ffffU);

    // From 0x1c00ffff (256x below the pow limit) the upward moves are
    // visible instead of capped: the 300 s solve lands at 1.12x and the
    // very-slow solve at exactly the +50% clamp (1.5x).
    BOOST_CHECK_EQUAL(DigiShieldNextBits(300, consensus, 0x1c00ffff), 0x1c011eb7U);
    BOOST_CHECK_EQUAL(DigiShieldNextBits(100000, consensus, 0x1c00ffff), 0x1c017ffeU);
    BOOST_CHECK_EQUAL(DigiShieldNextBits(0, consensus, 0x1c00ffff), 0x1c00e146U);

    // The clamp bounds themselves, via the validation-side step check,
    // from 0x1c00ffff (far enough below the limit that the +50% bound is
    // not itself capped): hardest permitted is 3/4 of the old target,
    // easiest is 3/2.
    BOOST_CHECK(PermittedDifficultyTransition(consensus, 101, 0x1c00ffff, 0x1c00bfff));
    BOOST_CHECK(!PermittedDifficultyTransition(consensus, 101, 0x1c00ffff, 0x1c00bffe));
    BOOST_CHECK(PermittedDifficultyTransition(consensus, 101, 0x1c00ffff, 0x1c017ffe));
    BOOST_CHECK(!PermittedDifficultyTransition(consensus, 101, 0x1c00ffff, 0x1c017fff));
    BOOST_CHECK(PermittedDifficultyTransition(consensus, 101, 0x1c00ffff, 0x1c00ffff));
    // From the pow limit itself the easiest bound is capped at the limit:
    // a 1.5x step is NOT permitted there.
    BOOST_CHECK(!PermittedDifficultyTransition(consensus, 101, 0x1d00ffff, 0x1d017ffe));
    BOOST_CHECK(PermittedDifficultyTransition(consensus, 101, 0x1d00ffff, 0x1d00ffff));
}

BOOST_AUTO_TEST_CASE(digishield_get_next_work_uses_last_solve_time)
{
    // GetNextWorkRequired reads the last solve time from pprev, not from a
    // fixed window: a 150 s solve off the previous block keeps nBits.
    const Consensus::Params& consensus = MainConsensus(*m_node.args);
    CBlockIndex pindexPrev;
    pindexPrev.nHeight = 99;
    pindexPrev.nTime = 1700000000 - 150;
    pindexPrev.nBits = 0x1d00ffff;
    CBlockIndex pindexLast;
    pindexLast.nHeight = 100;
    pindexLast.nTime = 1700000000;
    pindexLast.nBits = 0x1d00ffff;
    pindexLast.pprev = &pindexPrev;
    CBlockHeader block;
    block.nTime = 1700000000 + 150;
    BOOST_CHECK_EQUAL(GetNextWorkRequired(&pindexLast, &block, consensus),
                      0x1d00fffeU);
}

BOOST_AUTO_TEST_CASE(digishield_bounds_not_enforced_on_regtest)
{
    // Regtest (and testnet/testnet4) set fPowAllowMinDifficultyBlocks, and
    // PermittedDifficultyTransition returns true unconditionally there — the
    // min-difficulty escape. This pins that behaviour so a functional-test
    // DigiShield check is never written against regtest params by mistake:
    // the bound checks above must use mainnet params.
    const auto regtest = CreateChainParams(*m_node.args, ChainType::REGTEST);
    BOOST_CHECK(regtest->GetConsensus().fPowAllowMinDifficultyBlocks);
    BOOST_CHECK(PermittedDifficultyTransition(regtest->GetConsensus(), 101,
                                             0x1d00ffff, 0x1d000001));
    BOOST_CHECK(!MainConsensus(*m_node.args).fPowAllowMinDifficultyBlocks);
}

BOOST_AUTO_TEST_CASE(auxpow_version_word)
{
    // The KAT version word (AUXPOW-DESIGN.md section 1.3): base 4, auxpow
    // flag bit 8, chain ID 0x4B41 in bits 16-31.
    CBlockHeader header;
    header.nVersion = 0x4B410104;
    BOOST_CHECK_EQUAL(header.GetChainId(), 0x4B41);
    BOOST_CHECK(header.IsAuxpow());
    BOOST_CHECK_EQUAL(header.GetBaseVersion(), 4);
    BOOST_CHECK(!header.IsLegacy());
}

BOOST_AUTO_TEST_CASE(auxpow_required_from_genesis)
{
    const auto regtest = CreateChainParams(*m_node.args, ChainType::REGTEST);
    const Consensus::Params& consensus = regtest->GetConsensus();
    BOOST_CHECK_EQUAL(consensus.nAuxPowStartHeight, 0);
    BOOST_CHECK_EQUAL(consensus.nAuxpowChainId, 0x4B41);

    // (a) Auxpow-flagged version with no auxpow data: rejected bad-auxpow
    // before any PoW check runs.
    {
        CBlockHeader header;
        header.nVersion = 0x4B410104;
        header.nBits = 0x207fffff;
        std::string reason;
        BOOST_CHECK(!CheckProofOfWork(header, consensus, &reason));
        BOOST_CHECK_EQUAL(reason, "bad-auxpow");
    }

    // (b) Wrong chain ID in the version: rejected bad-auxpow.
    {
        CBlockHeader header;
        header.nVersion = 0x00010104; // chain ID 0x0001 (Namecoin's)
        header.nBits = 0x207fffff;
        std::string reason;
        BOOST_CHECK(!CheckProofOfWork(header, consensus, &reason));
        BOOST_CHECK_EQUAL(reason, "bad-auxpow");
    }

    // (c) Legacy version-1 header with valid PoW on its own hash PASSES
    // CheckProofOfWork — the legacy path is PoW-only by design. The
    // rejection of such a block at height >= 1 lives one layer up, in
    // ContextualCheckBlockHeader ("bad-auxpow", validation.cpp), and is
    // covered by the functional test (feature_kat_consensus.py K4), not
    // here: CheckProofOfWork has no height to judge by.
    {
        CBlockHeader header;
        header.nVersion = 1;
        header.hashPrevBlock.SetNull();
        header.hashMerkleRoot = uint256{1};
        header.nTime = 1795951860;
        header.nBits = 0x207fffff; // regtest pow limit: ~1 in 2 hashes pass
        header.nNonce = 0;
        while (!CheckProofOfWork(header.GetHash(), header.nBits, consensus)) {
            ++header.nNonce;
            BOOST_REQUIRE(header.nNonce < 100000);
        }
        std::string reason;
        BOOST_CHECK(CheckProofOfWork(header, consensus, &reason));
        BOOST_CHECK(reason.empty());
    }
}

BOOST_AUTO_TEST_SUITE_END()
