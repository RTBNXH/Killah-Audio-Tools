// ============================================================================
// CHAINPARAMS SCAFFOLD — RTBNXH Chain (working name only)
// ============================================================================
// SCAFFOLD ONLY. NOT COMPILABLE. NOT A FORK. DO NOT BUILD FROM THIS FILE.
//
// Purpose: show exactly where every chain-identity value goes in a
// Bitcoin Core v29.0 fork (src/kernel/chainparams.cpp, class CMainParams),
// so DeWayn can see every decision point in one place.
//
// Every value marked  /* DEWAYN'S CALL */  is unfilled on purpose —
// Phase 1 invents no name, ticker, block time, supply, or reward numbers.
// Values marked  /* RECOMMENDED */  are the design's recommendation from
// DESIGN.md §3–§6; they are still DeWayn's call, not decisions.
// Values marked  /* MECHANICAL */  are picks a builder can assign;
// DeWayn approves them.
//
// How to use in Phase 2 (see PHASE2-PLAN.md):
//   1. DeWayn answers the §13 questions in DESIGN.md.
//   2. Pin Bitcoin Core v29.0, verify it builds unmodified.
//   3. Copy these values into the real src/kernel/chainparams.cpp.
//   4. Mine the genesis block(s) offline with a standalone miner
//      (genesisgen-style tooling), fill in hash + merkle root + asserts.
//   5. Boot regtest first, then a private mainnet.
// ============================================================================

class CMainParams : public CChainParams
{
public:
    CMainParams()
    {
        strNetworkID = "main";

        // --- Network identity ---------------------------------------------
        // Magic bytes: 4 new, unlikely bytes. If unchanged, nodes try to
        // talk to Bitcoin peers and get banned.
        // Bitcoin: f9 be b4 d9
        pchMessageStart[0] = 0x00; // /* MECHANICAL: pick 4 new bytes */
        pchMessageStart[1] = 0x00; // /* MECHANICAL */
        pchMessageStart[2] = 0x00; // /* MECHANICAL */
        pchMessageStart[3] = 0x00; // /* MECHANICAL */

        nDefaultPort = 0;          // /* MECHANICAL: own unused P2P port (Bitcoin: 8333) */
        // RPC port lives in src/chainparamsbase.cpp (Bitcoin mainnet: 8332).
        // Change it so the fork and a Bitcoin node can share a host.
        // /* MECHANICAL: own RPC port */

        // --- Addresses -----------------------------------------------------
        // Bech32 human-readable part. Bitcoin: "bc".
        bech32_hrp = "";          // /* MECHANICAL: new HRP, e.g. 2-4 lowercase letters */

        // Base58 prefixes. Bitcoin: P2PKH 0, P2SH 5, WIF 128,
        // xpub 0x0488b21e, xprv 0x0488ade4. Change ALL of them, or
        // Bitcoin WIF keys will import.
        base58Prefixes[PUBKEY_ADDRESS] = 0;   // /* MECHANICAL */
        base58Prefixes[SCRIPT_ADDRESS] = 0;   // /* MECHANICAL */
        base58Prefixes[SECRET_KEY]     = 0;   // /* MECHANICAL */
        base58Prefixes[EXT_PUBLIC_KEY] = 0;   // /* MECHANICAL */
        base58Prefixes[EXT_SECRET_KEY] = 0;   // /* MECHANICAL */

        // --- Genesis block -------------------------------------------------
        // Mine offline with a standalone miner. nBits 0x1d00ffff = difficulty 1.
        // Timestamp string: the fork's birth certificate.
        //   /* DEWAYN'S CALL: genesis timestamp string */
        // Genesis output pubkey: uncompressed 65-byte key, private key DISCARDED
        // (the genesis coinbase is unspendable in Core regardless).
        //   /* DEWAYN'S CALL (or builder-assigned): genesis pubkey */
        genesis = CreateGenesisBlock(
            0,          // nTime    /* fill from miner output */
            0,          // nNonce   /* fill from miner output */
            0x1d00ffff, // nBits    (difficulty 1)
            1,          // nVersion
            50 * COIN   // genesis reward (unspendable; Bitcoin uses 50 * COIN)
        );
        consensus.hashGenesisBlock = uint256(); // /* fill: genesis block hash */
        // assert(consensus.hashGenesisBlock == uint256("...")); // /* fill */
        // assert(genesis.hashMerkleRoot == uint256("..."));     // /* fill */
        // If any of the three values is wrong, the daemon aborts before
        // opening a socket. That is the intended fail-safe.

        // --- Proof of work --------------------------------------------------
        consensus.powLimit = uint256S(
            "00000000ffffffffffffffffffffffffffffffffffffffffffffffffffffffff");
        // Keep Bitcoin's difficulty floor.

        // Block time. Bitcoin: 600 seconds.
        // /* DEWAYN'S CALL: nPowTargetSpacing (RECOMMENDED: 150 = 2.5 min) */
        consensus.nPowTargetSpacing = 0;
        // Retarget window. Only meaningful if Bitcoin's 2016-block retarget
        // is kept — it is NOT (see src/pow.cpp: per-block LWMA/DigiShield).
        // Leave nPowTargetTimespan at spacing * 2016 for reference only.
        consensus.nPowTargetTimespan = 0; // /* = nPowTargetSpacing * 2016 */

        // Halving interval. Bitcoin: 210000 blocks (~4 years at 10 min).
        // Scale to block time so halvings land ~every 4 years.
        //   2.5-min blocks -> 840000. 1-min blocks -> 2100000.
        // /* DEWAYN'S CALL: nSubsidyHalvingInterval */
        consensus.nSubsidyHalvingInterval = 0;

        // --- Soft forks: active from the start ------------------------------
        // Set ALL of these to 0 or 1 so BIP34, BIP65/66, CSV, and SegWit
        // rules apply from the start. Also clear script_flag_exceptions
        // (the two Bitcoin-specific exceptions in v29.0).
        consensus.BIP34Height            = 0; // /* 0 or 1 */
        consensus.BIP65Height            = 0; // /* 0 or 1 */
        consensus.BIP66Height            = 0; // /* 0 or 1 */
        consensus.CSVHeight              = 0; // /* 0 or 1 */
        consensus.SegwitHeight           = 0; // /* 0 or 1 */
        consensus.MinBIP9WarningHeight   = 0; // /* 0 or 1 */

        // Taproot (BIPs 340-342): ALWAYS-ACTIVE from genesis.
        // Load-bearing for Ordinals (inscription commit/reveal needs
        // Taproot script-path spends). Do not gate it behind a height.
        consensus.vDeployments[Consensus::DEPLOYMENT_TAPROOT].bit        = 2;
        consensus.vDeployments[Consensus::DEPLOYMENT_TAPROOT].nStartTime = 0; // always active
        consensus.vDeployments[Consensus::DEPLOYMENT_TAPROOT].nTimeout    = 0; // always active
        consensus.vDeployments[Consensus::DEPLOYMENT_TAPROOT].min_activation_height = 0;

        // Timewarp defence.
        // /* DEWAYN'S CALL: enforce_BIP94 (RECOMMENDED: true from genesis) */
        consensus.enforce_BIP94 = false; // /* set true per decision */

        consensus.fPowAllowMinDifficultyBlocks = false; // keep false (mainnet)
        consensus.fPowNoRetargeting            = false; // keep false (regtest only)

        // BIP9 signalling window. Only relevant if a future BIP9 deployment
        // is kept. Bitcoin: 1815 / 2016 (90% of 2016).
        consensus.nRuleChangeActivationThreshold = 1815;
        consensus.nMinerConfirmationWindow       = 2016;

        // --- History pinning: all EMPTY at launch ---------------------------
        // Minimum cumulative work. 0 at launch; raise to a recent block's
        // work at each release, in step with defaultAssumeValid.
        consensus.nMinimumChainWork = uint256(); // 0 at launch
        // AssumeValid: null at launch (full validation of everything —
        // the chain is tiny so the cost is negligible). Set to a recent
        // deeply-buried block at each release. Must NEVER point at a
        // Bitcoin block.
        consensus.defaultAssumeValid = uint256(); // null at launch
        // Checkpoints (v29 only — v30 removed them): empty map at launch.
        // Add the fork's own blocks later, each one public, hash published,
        // height well behind the tip. Never casually.
        checkpointData = {}; // empty at launch
        // AssumeUTXO snapshots: empty. Bitcoin's (840000, 880000) are
        // Bitcoin UTXO-set hashes and must NOT be carried over.
        m_assumeutxo_data = {}; // empty at launch
        // Sync-progress estimate only.
        chainTxData = {0, 0, 0.0}; // zeros at launch

        // --- Peers / seeds ---------------------------------------------------
        // Bitcoin's DNS seeds hand out BITCOIN peers. Clear both lists.
        // Ship with DeWayn's anchor node IP hardcoded; add a fork DNS
        // seed domain once it exists; publish -addnode addresses.
        vSeeds = {};       // /* DEWAYN'S CALL: fork DNS seed domain(s), later */
        vFixedSeeds = {};  // /* anchor node IP(s) hardcoded at release */

        // --- Sizing estimates (cosmetic at launch) ---------------------------
        nPruneAfterHeight          = 100000;
        m_assumed_blockchain_size  = 1;  // GB, at launch
        m_assumed_chain_state_size = 1;  // GB, at launch

        // Signet: define the fork's own signet or disable that chain type.
        // Do NOT leave Bitcoin's signet parameters (silent identity leak).
        consensus.signet_blocks   = false;
        consensus.signet_challenge = {};
    }
};

// ============================================================================
// OTHER FILES THAT CHANGE (see DESIGN.md §3.1 for the full table)
// ============================================================================
// src/chainparamsbase.cpp
//   RPC ports + data-directory subfolders (mainnet RPC 8332 -> own port).
//
// src/chainparamsseeds.h
//   Generated fixed-seed list; regenerate from contrib/seeds once seed
//   nodes exist.
//
// src/validation.cpp — GetBlockSubsidy()
//   ONLY if the emission schedule differs from Bitcoin's halvings.
//   Initial subsidy + halving interval + tail emission are DEWAYN'S CALL.
//   Any non-Bitcoin schedule needs a unit test that sums the total supply.
//
// src/pow.cpp — GetNextWorkRequired() / CalculateNextWorkRequired()
//   Replace Bitcoin's 2016-block retarget with a per-block algorithm:
//   LWMA or DigiShield (RECOMMENDED). Exact window/damping/FTL parameters
//   need adversarial simulation against planned rental schedules —
//   a Phase 2 task. Do NOT pick them from a table.
//
// src/consensus/params.h, src/kernel/chainparams.h
//   Struct definitions for the fields above — read before editing.
//
// src/consensus/amount.h
//   COIN (100,000,000 satoshis) and MAX_MONEY sanity check. Do NOT confuse
//   MAX_MONEY with the supply cap — the cap is emergent from
//   GetBlockSubsidy, not a separate counter.
//
// Branding (LAST, in one commit):
//   CMake project name, binary names (bitcoind -> new daemon name),
//   PACKAGE_NAME, user agent, signed-message prefix, config file name,
//   data directory (~/.bitcoin -> new directory), GUI/man/help strings.
//   Do NOT do a global search-and-replace of "bitcoin" first.
//
// test/functional/
//   The functional test framework hard-codes ports, regtest genesis,
//   subsidy, and binary names. Expect a day of test triage after the
//   parameter change.
// ============================================================================
// ORD FORK — separate codebase (see DESIGN.md §5.4)
// ============================================================================
// In the forked ord repo, the minimum diff is:
//   1. New Chain variant (+ Network mapping, bech32 HRP, address prefixes).
//   2. first_inscription_height + first_rune_height for the new chain.
//      /* DEWAYN'S CALL (RECOMMENDED: inscriptions from height 0/1;
//         Runes later, after the chain is stable — Fractal 21,000/84,000
//         is a template for the shape, not a prescription) */
//   3. Genesis-rune decision: keep UNCOMMON•GOODS at 1:0, drop it, or
//      seed a different rune. /* DEWAYN'S CALL */
//   4. Sat-index adjustment if total supply / subsidy / halving interval
//      differ from Bitcoin's (sat math assumes 50 BTC halving every
//      210,000 blocks; total 2,099,999,997,690,000 sats).
//   5. Rune::minimum_at_height adjustment if the name-unlock cadence
//      should differ from halving-interval/12 (17,500 blocks on Bitcoin).
//   6. RPC chain-string mapping so getblockchaininfo from the forked node
//      maps to the new variant instead of bailing.
//   7. Deploy/config defaults (datadir subfolders, ports).
// ============================================================================
