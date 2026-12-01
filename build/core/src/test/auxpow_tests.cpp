// Copyright (c) 2014-2025 Daniel Kraft
// Distributed under the MIT/X11 software license, see the accompanying
// file COPYING or http://www.opensource.org/licenses/mit-license.php.

#include <arith_uint256.h>
#include <auxpow.h>
#include <chainparams.h>
#include <coins.h>
#include <consensus/merkle.h>
#include <interfaces/mining.h>
#include <node/context.h>
#include <validation.h>
#include <pow.h>
#include <primitives/block.h>
#include <rpc/auxpow_miner.h>
#include <script/script.h>
#include <streams.h>
#include <util/check.h>
#include <util/strencodings.h>
#include <util/time.h>
#include <uint256.h>
#include <univalue.h>

#include <test/util/setup_common.h>
#include <test/util/txmempool.h>

#include <boost/test/unit_test.hpp>

#include <algorithm>
#include <vector>

/* Bitcoin Core v29.0 removed the public valtype alias (it survives only as
   a local typedef in script/interpreter.cpp).  Use a test-local alias so
   this port of Namecoin's test stays close to the upstream file.  */
using valtype = std::vector<unsigned char>;

/* No space between BOOST_AUTO_TEST_SUITE and '(', so that extraction of
   the test-suite name works with grep as done in the Makefile.  */
BOOST_AUTO_TEST_SUITE(auxpow_tests)

/* ************************************************************************** */

/**
 * Tamper with a uint256 (modify it).
 * @param num The number to modify.
 */
static void
tamperWith (uint256& num)
{
  arith_uint256 modifiable = UintToArith256 (num);
  modifiable += 1;
  num = ArithToUint256 (modifiable);
}

/**
 * Helper class that is friend to CAuxPow and makes the internals accessible
 * to the test code.
 */
class CAuxPowForTest : public CAuxPow
{

public:

  explicit inline CAuxPowForTest (CTransactionRef txIn)
    : CAuxPow (std::move (txIn))
  {}

  using CAuxPow::coinbaseTx;
  using CAuxPow::vMerkleBranch;
  using CAuxPow::vChainMerkleBranch;
  using CAuxPow::nChainIndex;
  using CAuxPow::parentBlock;

  using CAuxPow::CheckMerkleBranch;

};

/**
 * Utility class to construct auxpow's and manipulate them.  This is used
 * to simulate various scenarios.
 */
class CAuxpowBuilder
{
public:

  /** The parent block (with coinbase, not just header).  */
  CBlock parentBlock;

  /** The auxpow's merkle branch (connecting it to the coinbase).  */
  std::vector<uint256> auxpowChainMerkleBranch;
  /** The auxpow's merkle tree index.  */
  int auxpowChainIndex;

  /**
   * Initialise everything.
   * @param baseVersion The parent block's base version to use.
   * @param chainId The parent block's chain ID to use.
   */
  CAuxpowBuilder (int baseVersion, int chainId);

  /**
   * Set the coinbase's script.
   * @param scr Set it to this script.
   */
  void setCoinbase (const CScript& scr);

  /**
   * Build the auxpow merkle branch.  The member variables will be
   * set accordingly.  This has to be done before constructing the coinbase
   * itself (which must contain the root merkle hash).  When we have the
   * coinbase afterwards, the member variables can be used to initialise
   * the CAuxPow object from it.
   * @param hashAux The merge-mined chain's block hash.
   * @param h Height of the merkle tree to build.
   * @param index Index to use in the merkle tree.
   * @return The root hash, with reversed endian.
   */
  valtype buildAuxpowChain (const uint256& hashAux, unsigned h, int index);

  /**
   * Build the finished CAuxPow object.  We assume that the auxpowChain
   * member variables are already set.  We use the passed in transaction
   * as the base.  It should (probably) be the parent block's coinbase.
   * @param tx The base tx to use.
   * @return The constructed CAuxPow object.
   */
  CAuxPow get (const CTransactionRef tx) const;

  /**
   * Build the finished CAuxPow object from the parent block's coinbase.
   * @return The constructed CAuxPow object.
   */
  inline CAuxPow
  get () const
  {
    assert (!parentBlock.vtx.empty ());
    return get (parentBlock.vtx[0]);
  }

  /**
   * Returns the finished CAuxPow object and returns it as std::unique_ptr.
   */
  inline std::unique_ptr<CAuxPow>
  getUnique () const
  {
    return std::unique_ptr<CAuxPow>(new CAuxPow (get ()));
  }

  /**
   * Build a data vector to be included in the coinbase.  It consists
   * of the aux hash, the merkle tree size and the nonce.  Optionally,
   * the header can be added as well.
   * @param header Add the header?
   * @param hashAux The aux merkle root hash.
   * @param h Height of the merkle tree.
   * @param nonce The nonce value to use.
   * @return The constructed data.
   */
  static valtype buildCoinbaseData (bool header, const valtype& auxRoot,
                                    unsigned h, int nonce);

};

CAuxpowBuilder::CAuxpowBuilder (int baseVersion, int chainId)
  : auxpowChainIndex(-1)
{
  parentBlock.SetBaseVersion(baseVersion, chainId);
}

void
CAuxpowBuilder::setCoinbase (const CScript& scr)
{
  CMutableTransaction mtx;
  mtx.vin.resize (1);
  mtx.vin[0].prevout.SetNull ();
  mtx.vin[0].scriptSig = scr;

  parentBlock.vtx.clear ();
  parentBlock.vtx.push_back (MakeTransactionRef (std::move (mtx)));
  parentBlock.hashMerkleRoot = BlockMerkleRoot (parentBlock);
}

valtype
CAuxpowBuilder::buildAuxpowChain (const uint256& hashAux, unsigned h, int index)
{
  auxpowChainIndex = index;

  /* Just use "something" for the branch.  Doesn't really matter.  */
  auxpowChainMerkleBranch.clear ();
  for (unsigned i = 0; i < h; ++i)
    auxpowChainMerkleBranch.push_back (ArithToUint256 (arith_uint256 (i)));

  const uint256 hash
    = CAuxPowForTest::CheckMerkleBranch (hashAux, auxpowChainMerkleBranch,
                                         index);

  valtype res = ToByteVector (hash);
  std::reverse (res.begin (), res.end ());

  return res;
}

CAuxPow
CAuxpowBuilder::get (const CTransactionRef tx) const
{
  LOCK(cs_main);

  CAuxPowForTest res(tx);
  res.vMerkleBranch = TransactionMerklePath (parentBlock, 0);

  res.vChainMerkleBranch = auxpowChainMerkleBranch;
  res.nChainIndex = auxpowChainIndex;
  res.parentBlock = parentBlock;

  return res;
}

valtype
CAuxpowBuilder::buildCoinbaseData (bool header, const valtype& auxRoot,
                                   unsigned h, int nonce)
{
  valtype res;

  if (header)
    res.insert (res.end (),
                pchMergedMiningHeader,
                pchMergedMiningHeader + sizeof (pchMergedMiningHeader));
  res.insert (res.end (), auxRoot.begin (), auxRoot.end ());

  int size = (1 << h);
  for (int i = 0; i < 4; ++i)
    {
      res.insert (res.end (), size & 0xFF);
      size >>= 8;
    }
  for (int i = 0; i < 4; ++i)
    {
      res.insert (res.end (), nonce & 0xFF);
      nonce >>= 8;
    }

  return res;
}

/* ************************************************************************** */

BOOST_FIXTURE_TEST_CASE (check_auxpow, BasicTestingSetup)
{
  const Consensus::Params& params = Params ().GetConsensus ();
  CAuxpowBuilder builder(5, 42);
  CAuxPow auxpow;

  const uint256 hashAux = ArithToUint256 (arith_uint256(12345));
  const int32_t ourChainId = params.nAuxpowChainId;
  const unsigned height = 30;
  const int nonce = 7;
  int index;

  valtype auxRoot, data;
  CScript scr;

  /* Build a correct auxpow.  The height is the maximally allowed one.  */
  index = CAuxPow::getExpectedIndex (nonce, ourChainId, height);
  auxRoot = builder.buildAuxpowChain (hashAux, height, index);
  data = CAuxpowBuilder::buildCoinbaseData (true, auxRoot, height, nonce);
  scr = (CScript () << 2809 << 2013);
  scr = (scr << OP_2 << data);
  builder.setCoinbase (scr);
  BOOST_CHECK (builder.get ().check (hashAux, ourChainId, params));

  /* An auxpow without any inputs in the parent coinbase tx should be
     handled gracefully (and be considered invalid).  */
  CMutableTransaction mtx(*builder.parentBlock.vtx[0]);
  mtx.vin.clear ();
  builder.parentBlock.vtx.clear ();
  builder.parentBlock.vtx.push_back (MakeTransactionRef (std::move (mtx)));
  builder.parentBlock.hashMerkleRoot = BlockMerkleRoot (builder.parentBlock);
  BOOST_CHECK (!builder.get ().check (hashAux, ourChainId, params));

  /* Check that the auxpow is invalid if we change either the aux block's
     hash or the chain ID.  */
  uint256 modifiedAux(hashAux);
  tamperWith (modifiedAux);
  BOOST_CHECK (!builder.get ().check (modifiedAux, ourChainId, params));
  BOOST_CHECK (!builder.get ().check (hashAux, ourChainId + 1, params));

  /* Non-coinbase parent tx should fail.  Note that we can't just copy
     the coinbase literally, as we have to get a tx with different hash.  */
  const CTransactionRef oldCoinbase = builder.parentBlock.vtx[0];
  builder.setCoinbase (scr << 5);
  builder.parentBlock.vtx.push_back (oldCoinbase);
  builder.parentBlock.hashMerkleRoot = BlockMerkleRoot (builder.parentBlock);
  auxpow = builder.get (builder.parentBlock.vtx[0]);
  BOOST_CHECK (auxpow.check (hashAux, ourChainId, params));
  auxpow = builder.get (builder.parentBlock.vtx[1]);
  BOOST_CHECK (!auxpow.check (hashAux, ourChainId, params));

  /* The parent chain can't have the same chain ID.  */
  CAuxpowBuilder builder2(builder);
  builder2.parentBlock.SetChainId (100);
  BOOST_CHECK (builder2.get ().check (hashAux, ourChainId, params));
  builder2.parentBlock.SetChainId (ourChainId);
  BOOST_CHECK (!builder2.get ().check (hashAux, ourChainId, params));

  /* Disallow too long merkle branches.  */
  builder2 = builder;
  index = CAuxPow::getExpectedIndex (nonce, ourChainId, height + 1);
  auxRoot = builder2.buildAuxpowChain (hashAux, height + 1, index);
  data = CAuxpowBuilder::buildCoinbaseData (true, auxRoot, height + 1, nonce);
  scr = (CScript () << 2809 << 2013);
  scr = (scr << OP_2 << data);
  builder2.setCoinbase (scr);
  BOOST_CHECK (!builder2.get ().check (hashAux, ourChainId, params));

  /* Verify that we compare correctly to the parent block's merkle root.  */
  builder2 = builder;
  BOOST_CHECK (builder2.get ().check (hashAux, ourChainId, params));
  tamperWith (builder2.parentBlock.hashMerkleRoot);
  BOOST_CHECK (!builder2.get ().check (hashAux, ourChainId, params));

  /* Build a non-header legacy version and check that it is also accepted.  */
  builder2 = builder;
  index = CAuxPow::getExpectedIndex (nonce, ourChainId, height);
  auxRoot = builder2.buildAuxpowChain (hashAux, height, index);
  data = CAuxpowBuilder::buildCoinbaseData (false, auxRoot, height, nonce);
  scr = (CScript () << 2809 << 2013);
  scr = (scr << OP_2 << data);
  builder2.setCoinbase (scr);
  BOOST_CHECK (builder2.get ().check (hashAux, ourChainId, params));

  /* However, various attempts at smuggling two roots in should be detected.  */

  const valtype wrongAuxRoot
    = builder2.buildAuxpowChain (modifiedAux, height, index);
  valtype data2
    = CAuxpowBuilder::buildCoinbaseData (false, wrongAuxRoot, height, nonce);
  builder2.setCoinbase (CScript () << data << data2);
  BOOST_CHECK (builder2.get ().check (hashAux, ourChainId, params));
  builder2.setCoinbase (CScript () << data2 << data);
  BOOST_CHECK (!builder2.get ().check (hashAux, ourChainId, params));

  data2 = CAuxpowBuilder::buildCoinbaseData (true, wrongAuxRoot, height, nonce);
  builder2.setCoinbase (CScript () << data << data2);
  BOOST_CHECK (!builder2.get ().check (hashAux, ourChainId, params));
  builder2.setCoinbase (CScript () << data2 << data);
  BOOST_CHECK (!builder2.get ().check (hashAux, ourChainId, params));

  data = CAuxpowBuilder::buildCoinbaseData (true, auxRoot, height, nonce);
  builder2.setCoinbase (CScript () << data << data2);
  BOOST_CHECK (!builder2.get ().check (hashAux, ourChainId, params));
  builder2.setCoinbase (CScript () << data2 << data);
  BOOST_CHECK (!builder2.get ().check (hashAux, ourChainId, params));

  data2 = CAuxpowBuilder::buildCoinbaseData (false, wrongAuxRoot,
                                             height, nonce);
  builder2.setCoinbase (CScript () << data << data2);
  BOOST_CHECK (builder2.get ().check (hashAux, ourChainId, params));
  builder2.setCoinbase (CScript () << data2 << data);
  BOOST_CHECK (builder2.get ().check (hashAux, ourChainId, params));

  /* Verify that the appended nonce/size values are checked correctly.  */

  data = CAuxpowBuilder::buildCoinbaseData (true, auxRoot, height, nonce);
  builder2.setCoinbase (CScript () << data);
  BOOST_CHECK (builder2.get ().check (hashAux, ourChainId, params));

  data.pop_back ();
  builder2.setCoinbase (CScript () << data);
  BOOST_CHECK (!builder2.get ().check (hashAux, ourChainId, params));

  data = CAuxpowBuilder::buildCoinbaseData (true, auxRoot, height - 1, nonce);
  builder2.setCoinbase (CScript () << data);
  BOOST_CHECK (!builder2.get ().check (hashAux, ourChainId, params));

  data = CAuxpowBuilder::buildCoinbaseData (true, auxRoot, height, nonce + 3);
  builder2.setCoinbase (CScript () << data);
  BOOST_CHECK (!builder2.get ().check (hashAux, ourChainId, params));

  /* Put the aux hash in an invalid merkle tree position.  */

  auxRoot = builder.buildAuxpowChain (hashAux, height, index + 1);
  data = CAuxpowBuilder::buildCoinbaseData (true, auxRoot, height, nonce);
  builder2.setCoinbase (CScript () << data);
  BOOST_CHECK (!builder2.get ().check (hashAux, ourChainId, params));

  auxRoot = builder.buildAuxpowChain (hashAux, height, index);
  data = CAuxpowBuilder::buildCoinbaseData (true, auxRoot, height, nonce);
  builder2.setCoinbase (CScript () << data);
  BOOST_CHECK (builder2.get ().check (hashAux, ourChainId, params));
}

/* ************************************************************************** */
/**
 * Mine a block (assuming minimal difficulty) that either matches
 * or doesn't match the difficulty target specified in the block header.
 * @param block The block to mine (by updating nonce).
 * @param ok Whether the block should be ok for PoW.
 * @param nBits Use this as difficulty if specified.
 */
static void
mineBlock (CBlockHeader& block, bool ok, int nBits = -1)
{
  if (nBits == -1)
    nBits = block.nBits;

  arith_uint256 target;
  target.SetCompact (nBits);

  block.nNonce = 0;
  while (true)
    {
      const bool nowOk = (UintToArith256 (block.GetHash ()) <= target);
      if ((ok && nowOk) || (!ok && !nowOk))
        break;

      ++block.nNonce;
    }

  if (ok)
    BOOST_CHECK (CheckProofOfWork (block.GetHash (), nBits, Params().GetConsensus()));
  else
    BOOST_CHECK (!CheckProofOfWork (block.GetHash (), nBits, Params().GetConsensus()));
}

BOOST_FIXTURE_TEST_CASE (auxpow_pow, BasicTestingSetup)
{
  /* Use regtest parameters to allow mining with easy difficulty.  */
  SelectParams (ChainType::REGTEST);
  const Consensus::Params& params = Params ().GetConsensus ();

  const arith_uint256 target = (~arith_uint256 (0) >> 1);
  CBlockHeader block;
  block.nBits = target.GetCompact ();

  /* Verify the block version checks.  */

  block.nVersion = 1;
  mineBlock (block, true);
  BOOST_CHECK (CheckProofOfWork (block, params));

  block.nVersion = 2;
  mineBlock (block, true);
  BOOST_CHECK (!CheckProofOfWork (block, params));

  block.SetBaseVersion (2, params.nAuxpowChainId);
  mineBlock (block, true);
  BOOST_CHECK (CheckProofOfWork (block, params));

  block.SetChainId (params.nAuxpowChainId + 1);
  mineBlock (block, true);
  BOOST_CHECK (!CheckProofOfWork (block, params));

  /* Check the case when the block does not have auxpow (this is true
     right now).  */

  block.SetChainId (params.nAuxpowChainId);
  block.SetAuxpowVersion (true);
  mineBlock (block, true);
  BOOST_CHECK (!CheckProofOfWork (block, params));

  block.SetAuxpowVersion (false);
  mineBlock (block, true);
  BOOST_CHECK (CheckProofOfWork (block, params));
  mineBlock (block, false);
  BOOST_CHECK (!CheckProofOfWork (block, params));

  /* ****************************************** */
  /* Check the case that the block has auxpow.  */

  CAuxpowBuilder builder(5, 42);
  CAuxPow auxpow;
  const int32_t ourChainId = params.nAuxpowChainId;
  const unsigned height = 3;
  const int nonce = 7;
  const int index = CAuxPow::getExpectedIndex (nonce, ourChainId, height);
  valtype auxRoot, data;

  /* Valid auxpow, PoW check of parent block.  */
  block.SetAuxpowVersion (true);
  auxRoot = builder.buildAuxpowChain (block.GetHash (), height, index);
  data = CAuxpowBuilder::buildCoinbaseData (true, auxRoot, height, nonce);
  builder.setCoinbase (CScript () << data);
  mineBlock (builder.parentBlock, false, block.nBits);
  block.SetAuxpow (builder.getUnique ());
  BOOST_CHECK (!CheckProofOfWork (block, params));
  mineBlock (builder.parentBlock, true, block.nBits);
  block.SetAuxpow (builder.getUnique ());
  BOOST_CHECK (CheckProofOfWork (block, params));

  /* Mismatch between auxpow being present and block.nVersion.  Note that
     block.SetAuxpow sets also the version and that we want to ensure
     that the block hash itself doesn't change due to version changes.
     This requires some work arounds.  */
  block.SetAuxpowVersion (false);
  const uint256 hashAux = block.GetHash ();
  auxRoot = builder.buildAuxpowChain (hashAux, height, index);
  data = CAuxpowBuilder::buildCoinbaseData (true, auxRoot, height, nonce);
  builder.setCoinbase (CScript () << data);
  mineBlock (builder.parentBlock, true, block.nBits);
  block.SetAuxpow (builder.getUnique ());
  BOOST_CHECK (hashAux != block.GetHash ());
  block.SetAuxpowVersion (false);
  BOOST_CHECK (hashAux == block.GetHash ());
  BOOST_CHECK (!CheckProofOfWork (block, params));

  /* Modifying the block invalidates the PoW.  */
  block.SetAuxpowVersion (true);
  auxRoot = builder.buildAuxpowChain (block.GetHash (), height, index);
  data = CAuxpowBuilder::buildCoinbaseData (true, auxRoot, height, nonce);
  builder.setCoinbase (CScript () << data);
  mineBlock (builder.parentBlock, true, block.nBits);
  block.SetAuxpow (builder.getUnique ());
  BOOST_CHECK (CheckProofOfWork (block, params));
  tamperWith (block.hashMerkleRoot);
  BOOST_CHECK (!CheckProofOfWork (block, params));
}

/* ************************************************************************** */

/**
 * Helper class that is friend to AuxpowMiner and makes the tested methods
 * accessible to the test code.
 */
class AuxpowMinerForTest : public AuxpowMiner
{

private:

  /** Node (with chainman and mempool) used for the test.  */
  const node::NodeContext& node;

public:

  explicit AuxpowMinerForTest (const node::NodeContext& n)
    : node(n)
  {}

  using AuxpowMiner::cs;
  using AuxpowMiner::lookupSavedBlock;

  const CBlock*
  getCurrentBlock (const CScript& scriptPubKey, uint256& target)
  {
    return AuxpowMiner::getCurrentBlock (*node.chainman,
                                         *Assert (node.mining),
                                         *node.mempool,
                                         scriptPubKey, target);
  }

};

BOOST_FIXTURE_TEST_CASE (auxpow_miner_blockRegeneration, TestChain100Setup)
{
  /* TestChain100Setup does not set up the mining interface; create it.  */
  m_node.mining = interfaces::MakeMining (m_node);

  AuxpowMinerForTest miner(m_node);
  LOCK (miner.cs);

  /* Construct a first block.  */
  CScript scriptPubKey;
  uint256 target;
  const CBlock* pblock1 = miner.getCurrentBlock (scriptPubKey, target);
  BOOST_CHECK (pblock1 != nullptr);
  const uint256 hash1 = pblock1->GetHash ();

  /* Verify target computation.  */
  arith_uint256 expected;
  expected.SetCompact (pblock1->nBits);
  BOOST_CHECK (target == ArithToUint256 (expected));

  /* Calling the method again should return the same, cached block a second
     time (even if we advance the clock, since there are no new
     transactions).  */
  SetMockTime (GetTime () + 100);
  const CBlock* pblock = miner.getCurrentBlock (scriptPubKey, target);
  BOOST_CHECK (pblock == pblock1 && pblock->GetHash () == hash1);

  /* Mine a block, then we should get a new auxpow block constructed.  Note that
     it can be the same *pointer* if the memory was reused after clearing it,
     so we can only verify that the hash is different.  */
  CreateAndProcessBlock ({}, scriptPubKey);
  const CBlock* pblock2 = miner.getCurrentBlock (scriptPubKey, target);
  BOOST_CHECK (pblock2 != nullptr);
  const uint256 hash2 = pblock2->GetHash ();
  BOOST_CHECK (hash2 != hash1);

  /* Add a new transaction to the mempool.  */
  TestMemPoolEntryHelper entry;
  CMutableTransaction mtx;
  mtx.vout.emplace_back (1234, scriptPubKey);
  {
    LOCK2 (cs_main, m_node.mempool->cs);
    AddToMempool (*m_node.mempool, entry.FromTx (mtx));
  }

  /* We should still get back the cached block, for now.  */
  SetMockTime (GetTime () + 60);
  pblock = miner.getCurrentBlock (scriptPubKey, target);
  BOOST_CHECK (pblock == pblock2 && pblock->GetHash () == hash2);

  /* With time advanced too far, we get a new block.  This time, we should also
     definitely get a different pointer, as there is no clearing.  The old
     blocks are freed only after a new tip is found.  */
  SetMockTime (GetTime () + 1);
  const CBlock* pblock3 = miner.getCurrentBlock (scriptPubKey, target);
  BOOST_CHECK (pblock3 != pblock2 && pblock3->GetHash () != hash2);
}

BOOST_FIXTURE_TEST_CASE (auxpow_miner_createAndLookupBlock, TestChain100Setup)
{
  /* TestChain100Setup does not set up the mining interface; create it.  */
  m_node.mining = interfaces::MakeMining (m_node);

  AuxpowMinerForTest miner(m_node);
  LOCK (miner.cs);

  CScript scriptPubKey;
  uint256 target;
  const CBlock* pblock = miner.getCurrentBlock (scriptPubKey, target);
  BOOST_CHECK (pblock != nullptr);

  BOOST_CHECK (miner.lookupSavedBlock (pblock->GetHash ().GetHex ()) == pblock);
  BOOST_CHECK_THROW (miner.lookupSavedBlock ("foobar"), UniValue);
}

/* ************************************************************************** */
/**
 * KAT-specific unit tests for the AuxPoW design matrix (AUXPOW-DESIGN.md
 * section 7.1).  Namecoin's test file does not cover the version helpers,
 * the expected-index function, serialisation round-trips or the dummy
 * auxpow construction, so they are tested here.
 */

BOOST_FIXTURE_TEST_CASE (version_helpers, BasicTestingSetup)
{
  const Consensus::Params& params = Params ().GetConsensus ();
  const int32_t ourChainId = params.nAuxpowChainId;
  BOOST_CHECK_EQUAL (ourChainId, 0x4B41);

  /* The KAT block version: base 4, auxpow flag, chain ID 0x4B41.  */
  CPureBlockHeader header;
  header.SetBaseVersion (4, ourChainId);
  BOOST_CHECK_EQUAL (header.GetBaseVersion (), 4);
  BOOST_CHECK_EQUAL (header.GetChainId (), ourChainId);
  BOOST_CHECK (!header.IsAuxpow ());
  BOOST_CHECK (!header.IsLegacy ());
  BOOST_CHECK_EQUAL (header.nVersion, 0x4B410004);

  header.SetAuxpowVersion (true);
  BOOST_CHECK (header.IsAuxpow ());
  BOOST_CHECK_EQUAL (header.GetBaseVersion (), 4);
  BOOST_CHECK_EQUAL (header.GetChainId (), ourChainId);
  BOOST_CHECK_EQUAL (header.nVersion, 0x4B410104);

  header.SetAuxpowVersion (false);
  BOOST_CHECK (!header.IsAuxpow ());
  BOOST_CHECK_EQUAL (header.nVersion, 0x4B410004);

  /* Changing the chain ID keeps the base version and flag.  */
  header.SetAuxpowVersion (true);
  header.SetChainId (0x0001);
  BOOST_CHECK_EQUAL (header.GetChainId (), 0x0001);
  BOOST_CHECK_EQUAL (header.GetBaseVersion (), 4);
  BOOST_CHECK (header.IsAuxpow ());
  BOOST_CHECK_EQUAL (header.nVersion, 0x00010104);

  /* Version 1 is the legacy version (no chain ID, no auxpow).  */
  CPureBlockHeader legacy;
  legacy.nVersion = 1;
  BOOST_CHECK (legacy.IsLegacy ());
  BOOST_CHECK (!legacy.IsAuxpow ());
  BOOST_CHECK_EQUAL (legacy.GetChainId (), 0);
  BOOST_CHECK_EQUAL (legacy.GetBaseVersion (), 1);

  /* Static helper agrees with the instance method.  */
  BOOST_CHECK_EQUAL (CPureBlockHeader::GetBaseVersion (0x4B410104), 4);
  BOOST_CHECK_EQUAL (CPureBlockHeader::GetBaseVersion (1), 1);
}

BOOST_FIXTURE_TEST_CASE (expected_index_deterministic, BasicTestingSetup)
{
  const int32_t chainId = Params ().GetConsensus ().nAuxpowChainId;

  /* Height 0: the tree has a single leaf, so the index is always 0.  */
  for (uint32_t nonce : {0u, 1u, 7u, 12345u, 0xdeadbeefu})
    BOOST_CHECK_EQUAL (CAuxPow::getExpectedIndex (nonce, chainId, 0), 0);

  /* Deterministic: same inputs always give the same index, and the
     values match the reference implementation.  */
  BOOST_CHECK_EQUAL (CAuxPow::getExpectedIndex (7, chainId, 3), 2);
  BOOST_CHECK_EQUAL (CAuxPow::getExpectedIndex (0, chainId, 1), 1);
  BOOST_CHECK_EQUAL (CAuxPow::getExpectedIndex (7, chainId, 30), 849487882);
  BOOST_CHECK_EQUAL (CAuxPow::getExpectedIndex (42, chainId, 10), 101);
  BOOST_CHECK_EQUAL (CAuxPow::getExpectedIndex (7, chainId, 3),
                     CAuxPow::getExpectedIndex (7, chainId, 3));

  /* The index is always inside the tree.  */
  for (unsigned h : {1u, 2u, 3u, 10u, 30u})
    for (uint32_t nonce : {0u, 1u, 7u, 42u, 999999u})
      {
        const int index = CAuxPow::getExpectedIndex (nonce, chainId, h);
        BOOST_CHECK (index >= 0);
        BOOST_CHECK (index < (1 << h));
      }

  /* The function is not constant: different nonces land on different
     slots, and a different chain ID changes the slot.  */
  bool seenDifferent = false;
  const int first = CAuxPow::getExpectedIndex (0, chainId, 10);
  for (uint32_t nonce = 1; nonce < 100; ++nonce)
    if (CAuxPow::getExpectedIndex (nonce, chainId, 10) != first)
      seenDifferent = true;
  BOOST_CHECK (seenDifferent);
  BOOST_CHECK (CAuxPow::getExpectedIndex (7, chainId, 3)
               != CAuxPow::getExpectedIndex (7, chainId + 1, 3));
}

BOOST_FIXTURE_TEST_CASE (serialise_roundtrip, BasicTestingSetup)
{
  /* A plain header round-trips. Note the version has the chain ID but
     the auxpow flag CLEAR: a flag-set header with no auxpow attached is
     not serialisable (the serializer asserts auxpow != nullptr).  */
  CBlockHeader header;
  header.nVersion = 0x4B410004;
  header.hashPrevBlock = ArithToUint256 (arith_uint256 (111));
  header.hashMerkleRoot = ArithToUint256 (arith_uint256 (222));
  header.nTime = 1796000000;
  header.nBits = 0x207fffff;
  header.nNonce = 42;

  DataStream ss{};
  ss << header;
  CBlockHeader header2;
  ss >> header2;
  BOOST_CHECK_EQUAL (header2.nVersion, header.nVersion);
  BOOST_CHECK (header2.hashPrevBlock == header.hashPrevBlock);
  BOOST_CHECK (header2.hashMerkleRoot == header.hashMerkleRoot);
  BOOST_CHECK_EQUAL (header2.nTime, header.nTime);
  BOOST_CHECK_EQUAL (header2.nBits, header.nBits);
  BOOST_CHECK_EQUAL (header2.nNonce, header.nNonce);
  BOOST_CHECK (header2.GetHash () == header.GetHash ());
  BOOST_CHECK (header2.auxpow == nullptr);

  /* A header with auxpow round-trips, including the auxpow data.  */
  CPureBlockHeader& parent = CAuxPow::initAuxPow (header);
  const uint256 parentHash = parent.GetHash ();
  const uint256 blockHash = header.GetHash ();

  DataStream ss2{};
  ss2 << header;
  CBlockHeader header3;
  ss2 >> header3;
  BOOST_CHECK (header3.auxpow != nullptr);
  BOOST_CHECK (header3.GetHash () == blockHash);
  BOOST_CHECK (header3.auxpow->getParentBlock ().GetHash () == parentHash);
  BOOST_CHECK_EQUAL (header3.auxpow->getParentBlock ().nVersion, 1);

  /* ... and the deserialised auxpow still validates against the block.  */
  const Consensus::Params& params = Params ().GetConsensus ();
  BOOST_CHECK (header3.auxpow->check (blockHash, params.nAuxpowChainId,
                                      params));
}

BOOST_FIXTURE_TEST_CASE (create_init_auxpow, BasicTestingSetup)
{
  const Consensus::Params& params = Params ().GetConsensus ();
  const int32_t ourChainId = params.nAuxpowChainId;

  CBlockHeader header;
  header.SetBaseVersion (4, ourChainId);
  header.hashPrevBlock = ArithToUint256 (arith_uint256 (555));
  header.hashMerkleRoot = ArithToUint256 (arith_uint256 (666));
  header.nTime = 1796000000;
  header.nBits = 0x207fffff;
  header.nNonce = 0;
  BOOST_CHECK (!header.IsAuxpow ());
  BOOST_CHECK (header.auxpow == nullptr);

  /* createAuxPow builds a dummy auxpow committing to the block hash.  */
  header.SetAuxpowVersion (true);
  std::unique_ptr<CAuxPow> auxpow = CAuxPow::createAuxPow (header);
  BOOST_CHECK (auxpow != nullptr);
  BOOST_CHECK (auxpow->check (header.GetHash (), ourChainId, params));
  /* The dummy parent is a minimal version-1 block (no chain ID).  */
  BOOST_CHECK_EQUAL (auxpow->getParentBlock ().GetBaseVersion (), 1);
  BOOST_CHECK_EQUAL (auxpow->getParentBlock ().nVersion, 1);
  BOOST_CHECK_EQUAL (auxpow->getParentBlock ().GetChainId (), 0);

  /* initAuxPow attaches the dummy auxpow to the header in place.  */
  CBlockHeader header2;
  header2.SetBaseVersion (4, ourChainId);
  header2.hashPrevBlock = ArithToUint256 (arith_uint256 (777));
  header2.hashMerkleRoot = ArithToUint256 (arith_uint256 (888));
  header2.nTime = 1796000000;
  header2.nBits = 0x207fffff;
  header2.nNonce = 0;
  header2.SetAuxpowVersion (true);
  const uint256 hashBefore = header2.GetHash ();
  CPureBlockHeader& parent = CAuxPow::initAuxPow (header2);
  BOOST_CHECK (header2.IsAuxpow ());
  BOOST_CHECK (header2.auxpow != nullptr);
  /* Attaching the auxpow does not change the block hash.  */
  BOOST_CHECK (header2.GetHash () == hashBefore);
  BOOST_CHECK_EQUAL (parent.GetBaseVersion (), 1);
  BOOST_CHECK (header2.auxpow->check (hashBefore, ourChainId, params));
  /* The returned parent header is the auxpow's parent block header.  */
  BOOST_CHECK (parent.GetHash ()
               == header2.auxpow->getParentBlock ().GetHash ());
}

/* ************************************************************************** */

BOOST_AUTO_TEST_SUITE_END ()
