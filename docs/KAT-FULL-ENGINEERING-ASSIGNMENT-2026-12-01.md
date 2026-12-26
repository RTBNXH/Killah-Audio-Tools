# KAT | Full Engineering Completion, Security Audit & Mainnet Readiness Assignment

Pasted by DeWayn 2026-12-01 ~14:10 EST. Source: the other AI working on KAT (not A.I.M.). Saved verbatim. DECIDED 2026-12-01 ~14:13 EST: **the other AI runs this assignment, not A.I.M.** A.I.M. stays on its own lanes (rig, sprint follow-ups, SLIP watch, outreach, pushes DeWayn approves) and does not run these phases. Coordination notes: A.I.M.'s push to main (approved by DeWayn before this assignment) finishes first so the other AI starts from fresh code; the assignment's rule 15 (never commit directly to main) governs the other AI's work, not A.I.M.'s approved snapshot pushes.

Project: Killah•Audio•Tools (KAT)
Organization: RTBNXH
Repository: https://github.com/RTBNXH/Killah-Audio-Tools
Mission: Complete the KAT blockchain and its supporting ecosystem to production-grade engineering standards.

## 1. Your role

Operate as a senior blockchain protocol architect, Bitcoin Core engineer, application security auditor, DevOps engineer, and technical project manager.

Your assignment is to independently inspect, test, improve, and complete the KAT ecosystem.

Do not limit this assignment to documentation. Inspect source code, configuration, dependencies, build scripts, tests, APIs, infrastructure, wallet operations, and cross-application integrations.

You are responsible for identifying engineering gaps, proposing solutions, implementing approved changes, testing those changes, and documenting the results.

Primary engineering principle: Function > Fluff.

A feature is not complete because a README says it exists. It is complete only when implementation and repeatable test evidence prove it works.

## 2. Project architecture and current baseline

KAT is an independent Bitcoin-derived Layer 1 blockchain, not a Bitcoin Layer 2.

Current project design:

| Parameter | Design |
|---|---|
| Network | Killah•Audio•Tools |
| Ticker | KAT |
| Maximum supply | 21,000,000 KAT |
| Premine | 210,000 KAT, included in supply |
| Starting subsidy | 12.375 KAT |
| Halving interval | 840,000 blocks |
| Target block time | 150 seconds |
| Difficulty | DigiShield |
| Mining | SHA-256d |
| Merged mining | AuxPoW required from genesis |
| Asset protocols | Ordinals and Runes |
| Base | Bitcoin Core v29.0 |
| Ord implementation | Fork based on ord 0.29.1 |
| Wallet coin type | 3001 proposed, subject to canonical verification |
| Current network | Private regtest |

The network is currently private regtest. There is no publicly launched KAT testnet or mainnet.

Treat every parameter above as a project baseline, not proof of implementation. Verify it against the actual source code and approved decision records.

Important existing workstreams include:

* KAT Core
* KAT Wallet
* KAT-Ord
* KAT-Pool
* KAT-Faucet
* KAT-Explorer
* KAT-Markets
* KAT Rewards
* Bitcoin checkpointing
* SLIP-0044 coin type proposal

Inspect all repositories under RTBNXH that belong to KAT. Do not assume the primary repository contains the entire implementation.

## 3. First assignment: complete repository inventory

Inspect all relevant repositories, branches, commit histories, files, releases, workflows, and dependencies.

Build a complete inventory containing:

* Repository name and purpose.
* Default branch and active development branches.
* Latest commit and last modification.
* Implemented features.
* Incomplete features.
* Missing files and dependencies.
* Existing tests and their coverage.
* Build and deployment procedures.
* Security documentation.
* Open issues and pull requests.
* Dependencies and known vulnerabilities.
* External services and infrastructure requirements.

Identify duplicated implementations, abandoned branches, conflicting specifications, missing repositories, and disconnected components.

Inspect whether any credentials, private keys, seed phrases, API tokens, or other secrets have ever been committed. Check Git history, not just the current files.

Do not publish sensitive findings in public issues.

## 4. Critical priority: blockchain consensus

This is the most important engineering workstream.

### A. Premine and supply integrity

Investigate the exact 210,000 KAT premine implementation.

Determine:

* How the premine is created.
* Which block receives it.
* Which address or output script receives it.
* Whether an arbitrary miner can capture the allocation.
* Whether the allocation can be created twice.
* Whether reorganization or alternate chain construction can duplicate it.
* Whether the implementation violates the 21 million supply cap.

The existing Core patch reportedly adds the premine to the block-1 subsidy. Its comments indicate that the intended beneficiary depends on the owner mining block 1 or a miner adding a premine output.

Treat this as a critical design issue.

Design a deterministic, consensus-enforced allocation mechanism and present it for approval before changing the monetary rules.

Add automated tests proving:

1. The allocation occurs exactly once.
2. The correct beneficiary receives it.
3. An unrelated miner cannot redirect it.
4. The allocation cannot be duplicated.
5. Total issuance never exceeds the approved maximum.

### B. Subsidy and halving verification

Independently verify the entire emission schedule.

Test:

* Genesis and first spendable block.
* First subsidy.
* Every halving boundary.
* Subsidy rounding.
* Final non-zero subsidy.
* Zero-subsidy behavior.
* Maximum money range.
* Total cumulative issuance.
* Premine accounting.
* Block reward validation.

Calculate the total supply using the actual integer monetary units used by the implementation.

Do not rely on a spreadsheet or README calculation alone.

### C. AuxPoW and merged mining

Merged mining is a required KAT design feature.

Investigate whether AuxPoW is actually implemented or whether only configuration parameters and scaffolding exist.

Implement and verify the complete system if incomplete:

* Parent-chain block validation.
* Parent proof-of-work verification.
* Chain ID validation.
* Coinbase commitment validation.
* Merkle proof validation.
* Parent block hash validation.
* Work calculation.
* Block acceptance and rejection.
* Mining RPC/template generation.
* Pool integration.
* Stale parent handling.
* Parent-chain reorganizations.
* Malformed proof rejection.
* Replay and duplicate commitment protection.

Test valid and invalid AuxPoW submissions.

Verify that ordinary miners cannot bypass the merged-mining consensus requirement.

Do not advertise merged mining as operational until the implementation and tests prove it.

### D. DigiShield and difficulty security

Review the actual DigiShield implementation.

Investigate:

* Timestamp manipulation.
* Sudden hash-rate increases.
* Sudden hash-rate decreases.
* Rented-hashrate attacks.
* Difficulty oscillation.
* Long chain stalls.
* Minimum and maximum target handling.
* Compact target conversion.
* Integer overflow and rounding.
* Difficulty recovery after prolonged inactivity.

The project records mention a simulated 1000× hash-rate burst followed by miner exit that can produce a prolonged chain stall.

Reproduce this scenario.

Create automated simulations and report the results.

Do not change the selected difficulty algorithm without documenting the consequences and receiving approval for consensus changes.

### E. Genesis and chain identity

Verify:

* Mainnet genesis hash.
* Testnet genesis hash.
* Regtest genesis hash.
* Network magic bytes.
* Ports.
* Address prefixes.
* Bech32 HRPs.
* Chain parameters.
* Genesis transaction construction.
* Checkpoint consistency.
* Network separation.

The reported mainnet genesis hash is:

00000000099973128de7aa365e79c0ef1493fd8f1e7ece02b0d7e3ed18f4d878

The reported regtest genesis hash is:

52244effc0295b498697a67ca9fae4d9834f5100933cef4c43a66499a08ccce4

Independently reproduce these values. Never assume a reported hash is correct.

## 5. Bitcoin checkpointing

The design calls for checkpoints tied to Bitcoin blocks.

Investigate whether the complete checkpoint mechanism exists.

Review:

* Checkpoint creation.
* Transaction construction.
* Bitcoin transaction funding.
* Confirmation requirements.
* Proof verification.
* KAT block commitment.
* Reorganization handling.
* Conflicting checkpoint handling.
* Missing checkpoint behavior.
* Treasury funding and fee management.
* Key custody.
* Service availability.
* Monitoring and recovery.

Determine whether checkpointing actually adds the intended security or whether it is only a documented concept.

Create a technical specification and implementation plan for anything missing.

The BTC treasury funding source remains unresolved. Do not invent one.

## 6. Wallet security and functionality

Inspect the complete KAT Wallet source.

Review:

* Private key generation.
* Seed generation and backup.
* BIP32/BIP39/BIP86 compatibility where applicable.
* Coin type 3001 consistency.
* Address derivation.
* Address encoding and decoding.
* PSBT construction.
* PSBT signing.
* Transaction verification.
* Fee estimation.
* Coin control.
* UTXO selection.
* Change handling.
* Inscription protection.
* Rune protection.
* Recovery.
* Locking and wiping.
* Browser storage.
* Clipboard exposure.
* Cross-site scripting.
* Malicious transaction handling.
* Dependency vulnerabilities.

Private keys and seed phrases must remain under user control.

No server, pool, marketplace, or external API should receive signing authority.

Test:

* New wallet creation.
* Restore from backup.
* Send and receive.
* Transaction rejection.
* Inscription transfer.
* Rune transfer.
* Insufficient funds.
* Fee edge cases.
* Invalid PSBT.
* Malicious PSBT.
* Reorganization recovery.
* iPhone Safari.
* Desktop browsers.

Investigate the existing medium, low, and informational wallet findings and verify that previously reported fixes actually resolve them.

## 7. Ordinals and Runes

Inspect the KAT-Ord fork.

Verify:

* KAT network compatibility.
* Address HRP handling.
* Ordinal inscription indexing.
* Sat tracking.
* Rune etching.
* Rune minting.
* Rune transfers.
* Rune balances.
* Transaction parsing.
* Reorganization recovery.
* Index database integrity.
* Large inscription handling.
* Content validation.
* Decompression limits.
* Resource exhaustion protection.

Investigate the known kat1 address compatibility issue with rust-bitcoin.

Choose a maintainable implementation rather than introducing an unnecessarily large permanent fork.

Verify the genesis Rune:

RTBNXH•GENESIS

Confirm the correct Rune ID and issuance behavior from actual chain data.

Test the wallet, ord indexer, explorer, and marketplace together.

## 8. Mining pool

Inspect KAT-Pool.

Review:

* Stratum v1.
* Mining job generation.
* Share validation.
* Difficulty adjustment.
* Worker authentication.
* Stale shares.
* Duplicate shares.
* Replay protection.
* Invalid submissions.
* Disconnect handling.
* Payout calculation.
* PPLNS/PPS implementation.
* Ledger integrity.
* Rounding.
* Database transactions.
* Dashboard security.
* API authorization.
* Rate limiting.

Complete the outstanding P-02 Stratum security review.

Verify actual AuxPoW integration with the pool.

Do not assume the reported 32 passing tests prove complete pool security.

Keep proposed pool fees and payout settings clearly separated from approved settings.

## 9. Faucet and rewards

Inspect KAT-Faucet and KAT Rewards.

Review:

* Funding limits.
* Request authentication.
* Abuse protection.
* Rate limiting.
* Sybil resistance.
* IP and wallet abuse.
* Payout accounting.
* Database consistency.
* Transaction verification.
* Ledger reconciliation.
* Reward calculation.
* Epoch transitions.
* Rebonds.
* Snapshot publication.
* Node and IP caps.

Investigate the recorded 2,115-satoshi reconciliation discrepancy.

Reproduce it, identify the cause, correct it, and verify the final accounting.

Do not silently alter approved reward weights or monetary rules.

## 10. Explorer and indexer

Inspect KAT-Explorer.

Verify:

* Block indexing.
* Transaction indexing.
* Address indexing.
* Mempool display.
* Rune indexing.
* Ordinal indexing.
* Balance accuracy.
* Fee estimates.
* Reorganization handling.
* Database recovery.
* API access control.
* Resource limits.
* Content rendering.
* Mobile interface.

Ensure the explorer obtains authoritative information from the correct KAT node and local indexing infrastructure.

Never present stale or unverified data as current.

Clearly distinguish regtest, testnet, and mainnet.

## 11. Marketplace and transaction security

Inspect KAT-Markets.

Review:

* Rune listings.
* Ordinal listings.
* PSBT transactions.
* Buyer and seller authorization.
* Inscription UTXO protection.
* Rune UTXO protection.
* Fee calculation.
* Creator royalties.
* Marketplace fee collection.
* Listing cancellation.
* Transaction expiration.
* Replay protection.
* Double-spend handling.
* Database consistency.
* API security.

Verify the approved fee schedule against actual implementation.

Do not implement or activate an AMM until its mechanism has been explicitly selected and approved.

Test malicious PSBTs and attempts to spend protected inscription or Rune outputs as ordinary transaction inputs.

## 12. Infrastructure and deployment

Audit all runtime and deployment components.

Investigate:

* Dockerfiles.
* Docker Compose.
* Container permissions.
* Network exposure.
* Firewall configuration.
* RPC authentication.
* P2P connectivity.
* DNS seeds.
* Multiple seed nodes.
* TLS.
* Reverse proxies.
* Database permissions.
* Backups.
* Monitoring.
* Log rotation.
* Resource exhaustion.
* Service restart behavior.
* Disaster recovery.

The current development environment is reportedly ephemeral. Verify which data survives restarts and which services need rebuilding.

Create a reproducible recovery procedure.

Do not depend on a single node, single seed server, or single storage location for production infrastructure.

Provision separate seed infrastructure before public testnet.

Investigate the incomplete signet configuration and determine whether it should be repaired or explicitly unsupported.

## 13. Build system, dependencies, and software supply chain

Perform a full engineering supply-chain audit.

Inspect:

* Bitcoin Core dependencies.
* Rust dependencies.
* Node.js dependencies.
* Frontend libraries.
* Build scripts.
* Docker images.
* GitHub Actions.
* Third-party APIs.
* Package lockfiles.
* Dependency versions.
* License compatibility.
* Known CVEs.
* Abandoned dependencies.

Complete:

* Full SBOM.
* Dependency vulnerability scans.
* Secret scanning.
* Static analysis.
* Code formatting.
* Compiler warnings review.
* Reproducible build process.
* Release checksums.
* Build provenance.
* Clean environment rebuild.

Investigate previously blocked npm audit and unavailable cargo audit checks. Do not mark these checks passed because they could not run.

Build the Core fork with tests enabled.

Run the complete upstream and KAT-specific test suites.

## 14. GitHub engineering standards

Improve the repositories as a coordinated development environment.

Add or improve:

* Clear README files.
* Architecture documentation.
* Protocol specifications.
* ADR decision records.
* API documentation.
* Installation guides.
* Developer setup instructions.
* Build instructions.
* Test instructions.
* Security policy.
* Responsible disclosure instructions.
* Contribution guidelines.
* Release notes.
* Changelog.
* CI workflows.
* Issue templates.
* Pull request templates.
* Code ownership rules.
* Branch protection recommendations.

Create one authoritative KAT status document.

Every feature must have one of these statuses:

1. Designed.
2. Implemented.
3. Tested on regtest.
4. Verified on public testnet.
5. Independently audited.
6. Approved for mainnet.

Do not confuse these statuses.

Correct stale values such as 12.5 KAT wherever they appear. Preserve historical decision records but label superseded decisions clearly.

Resolve the coin type 314 versus 3001 conflict using the latest approved decision. Check the status of SLIP-0044 PR #2112 rather than assuming it has been accepted.

## 15. Cross-application integration testing

KAT is an ecosystem, not a collection of disconnected demonstrations.

Test the complete workflow:

1. Start KAT node.
2. Connect wallet.
3. Generate and verify a KAT address.
4. Mine blocks.
5. Receive KAT.
6. Create an inscription.
7. Etch a Rune.
8. Mint a Rune.
9. Transfer the Rune.
10. View the transaction in the explorer.
11. List an asset in the marketplace.
12. Purchase or transfer using PSBT.
13. Verify the resulting balances.
14. Verify the transaction and ownership state across all applications.

Test failures, network interruptions, restarts, reorgs, malformed transactions, and invalid inputs.

Create automated end-to-end tests wherever practical.

## 16. New engineering improvements to investigate

Look beyond existing work and identify additional requirements.

Investigate:

* Network upgrade and soft-fork strategy.
* Version signaling.
* Consensus parameter migration.
* Node version compatibility.
* Long-term database migration.
* Pruning and archival node strategy.
* Mempool policy and DoS protection.
* Transaction relay privacy.
* Peer scoring and Sybil resistance.
* Chain reorganization limits and recovery.
* Mining centralization.
* Hash-rate concentration.
* Mining pool failover.
* Wallet interoperability.
* Hardware wallet support.
* Address format compatibility.
* Block and transaction propagation.
* RPC permission separation.
* Rate limits and resource quotas.
* Indexer synchronization after crashes.
* Metrics and alerting.
* Privacy implications of address indexing.
* Data retention and user privacy.
* Incident response.
* Emergency shutdown and recovery procedures.
* Long-term maintainer and release continuity.

For each proposed addition, explain the security or operational value, implementation cost, and priority.

Do not add complexity without a clear engineering benefit.

## 17. Required automated testing

Build a unified test strategy.

At minimum, create separate suites for:

* Consensus.
* Supply and monetary policy.
* AuxPoW.
* DigiShield.
* Genesis and network identity.
* P2P.
* RPC.
* Wallet.
* PSBT.
* Ordinals.
* Runes.
* Pool.
* Faucet.
* Rewards.
* Explorer.
* Marketplace.
* API security.
* Integration.
* Recovery.
* Deployment.

Every test report must include:

* Exact command.
* Environment.
* Commit hash.
* Tool versions.
* Test count.
* Passed tests.
* Failed tests.
* Skipped tests.
* Error logs.
* Reproduction instructions.

Do not report a test as passing if it was not executed.

## 18. Execution roadmap

Work in the following order.

Phase 1: Discovery and verification

* Inventory every KAT repository.
* Inspect all branches and relevant commit history.
* Establish the actual implementation status.
* Re-run existing tests.
* Reproduce critical findings.
* Identify missing components.
* Create the authoritative engineering backlog.

Deliverable: KAT Technical State of the Project.

Phase 2: Critical consensus corrections

* Resolve premine allocation.
* Verify subsidy and supply.
* Complete AuxPoW.
* Complete consensus test coverage.
* Finish DigiShield adversarial simulations.
* Verify genesis and network identity.

Deliverable: KAT Consensus Completion Report.

Phase 3: Network and application completion

* Implement checkpointing.
* Complete wallet and ord integration.
* Complete pool security.
* Reconcile rewards.
* Complete faucet.
* Complete explorer.
* Complete marketplace.

Deliverable: KAT Integrated Application Test Report.

Phase 4: Production engineering

* Complete CI/CD.
* Complete SBOM.
* Complete dependency audits.
* Complete reproducible builds.
* Complete infrastructure hardening.
* Implement backups and monitoring.
* Complete disaster recovery testing.

Deliverable: KAT Production Engineering Report.

Phase 5: Public testnet

Only after the critical engineering gates pass:

* Provision independent seed nodes.
* Publish testnet binaries.
* Publish testnet documentation.
* Invite independent node operators.
* Monitor network performance.
* Run the network continuously for at least 14 days.
* Test wallet, pool, explorer, Ordinals, Runes, and marketplace workflows.
* Record all incidents and fixes.

Deliverable: KAT Public Testnet Report.

Phase 6: Independent audit and launch review

* Commission independent third-party security audits.
* Resolve critical and high findings.
* Obtain retesting.
* Complete launch readiness checklist.
* Verify backup and recovery.
* Verify monetary policy.
* Verify all network parameters.
* Obtain explicit owner approval.

Deliverable: KAT Mainnet Readiness Assessment.

## 19. Rules for all AI agents and subagents

These instructions are mandatory.

1. Independently verify every subagent result.
2. Never accept an agent’s statement as proof.
3. Read the actual source code.
4. Re-run tests after changes.
5. Verify calculations independently.
6. Never invent test results.
7. Never invent completed features.
8. Never conceal security findings.
9. Never silently modify consensus rules.
10. Never change monetary policy without approval.
11. Never expose secrets in logs or reports.
12. Never commit credentials or private keys.
13. Never force-push.
14. Never overwrite working branches without a backup.
15. Never commit directly to protected main.
16. Use small, reviewable commits.
17. Preserve upstream license obligations.
18. Record every material code change.
19. Keep testnet and mainnet configurations isolated.
20. Never broadcast real-money transactions during development.
21. Never initiate a mainnet launch without explicit owner approval.

For changes affecting supply, premine, consensus, AuxPoW, difficulty, checkpoints, derivation paths, or network identity, stop and present the design decision before implementation.

If GitHub write access is unavailable, prepare patches and complete pull request instructions. Do not claim changes were pushed.

## 20. Required final deliverables

Produce these documents and artifacts:

1. KAT-TECHNICAL-STATE.md
2. KAT-CONSENSUS-AUDIT.md
3. KAT-SECURITY-AUDIT.md
4. KAT-SUPPLY-AND-EMISSION-VERIFICATION.md
5. KAT-AUXPOW-IMPLEMENTATION-REPORT.md
6. KAT-DIGISHIELD-ATTACK-ANALYSIS.md
7. KAT-WALLET-SECURITY-REPORT.md
8. KAT-ORDINALS-RUNES-REPORT.md
9. KAT-POOL-SECURITY-REPORT.md
10. KAT-APPLICATION-INTEGRATION-REPORT.md
11. KAT-INFRASTRUCTURE-READINESS.md
12. KAT-SBOM.md
13. KAT-TEST-RESULTS.md
14. KAT-REPRODUCIBLE-BUILD.md
15. KAT-PUBLIC-TESTNET-PLAN.md
16. KAT-MAINNET-READINESS-CHECKLIST.md
17. Updated repository READMEs and technical documentation.
18. Automated test suites and CI workflows.
19. Reviewable source patches and pull requests.
20. A prioritized list of unresolved owner decisions.

Each report must distinguish verified facts, assumptions, recommendations, completed work, and outstanding work.

## 21. Definition of finished

KAT is finished only when:

* Consensus rules match approved specifications.
* Supply and premine are proven correct.
* AuxPoW is fully implemented and tested.
* DigiShield has passed adversarial testing.
* Bitcoin checkpointing is operational and verified.
* Wallet and ord work together correctly.
* Mining pool is secure and operational.
* Faucet and rewards accounting reconcile.
* Explorer and marketplace operate correctly.
* All critical integrations pass end-to-end testing.
* Dependencies are audited.
* Builds are reproducible.
* Infrastructure has redundancy, monitoring, and recovery.
* Public testnet has completed at least 14 stable days.
* Independent security audits are completed.
* Critical and high findings are resolved and retested.
* Documentation accurately reflects implementation.
* The project owner approves mainnet readiness.

Mainnet remains NO-GO until every mandatory gate is satisfied.

## Final instruction

Start with Phase 1 immediately.

Do not spend the first work session redesigning the interface or polishing branding. Establish the actual engineering state of KAT.

Then work systematically through the highest-risk blockers.

When you discover something that can be fixed safely without changing an owner-approved protocol decision, implement it, test it, and document it.

When you discover something that requires an architectural or monetary decision, stop and present the alternatives, risks, and recommendation.

The objective is to deliver a real, secure, independently verifiable blockchain and supporting creator ecosystem.

Build it correctly. Prove it works. Document the truth. Then release it.
