#!/usr/bin/env node
/* Build the Rare Sats index from the normalized chain cache.
 * Writes data/index.json (canonical state), data/snapshot.json
 * (portal bundle), and prints stats + state hash. Run twice and
 * compare hashes for the determinism proof. */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RareSatIndexer } from '../src/indexer.mjs';
import { firstSatOfBlock, blockFirstSatRarity } from '../src/consensus.mjs';
import { exoticAttributes, generateExoticCandidates } from '../src/exotics.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = resolve(ROOT, 'data/chain/blocks-normalized.jsonl');
if (!existsSync(src)) { console.error('MISSING_CHAIN_CACHE — run tools/fetch-chain.mjs first'); process.exit(2); }
const t0 = Date.now();
const ix = new RareSatIndexer();
let lines = 0;
for (const line of readFileSync(src, 'utf8').split('\n')) {
  if (!line.trim()) continue;
  ix.applyBlock(JSON.parse(line));
  lines++;
}
const buildMs = Date.now() - t0;
const ov = ix.overview();
const hash = ix.stateHash();
writeFileSync(resolve(ROOT, 'data/index.json'), ix.serialize());
/* Portal snapshot: overview + every classified sat with location +
 * a bounded exotic showcase + block-first table for recent blocks. */
const classified = [];
for (const rec of ix.specials.values()) {
  classified.push({
    ordinal: rec.ordinal, rarity: rec.rarity, issuedHeight: rec.issuedHeight,
    status: rec.status, satpoint: rec.satpoint,
    address: rec.satpoint
      ? (ix.utxos.get(rec.satpoint.txid + ':' + rec.satpoint.vout)?.address ?? null)
      : null,
  });
}
classified.sort((a, b) => a.ordinal - b.ordinal);
const showcase = [];
for (const kind of ['palindrome', 'repeating_digits', 'round_number', 'perfect_square', 'perfect_cube', 'fibonacci']) {
  for (const ord of generateExoticCandidates(kind, ix.totalIssuedSat - 1, 12)) {
    const loc = ix.locateSat(ord);
    if (loc) showcase.push({ ordinal: ord, kind, attributes: exoticAttributes(ord), status: loc.status, satpoint: loc.satpoint, address: loc.address });
  }
}
const snapshot = {
  generatedAt: new Date().toISOString(),
  height: ix.height, tipHash: ix.tipHash, stateHash: hash,
  overview: ov, classified, showcase,
  genesis: {
    blockHash: '00000000099973128de7aa365e79c0ef1493fd8f1e7ece02b0d7e3ed18f4d878',
    coinbaseTxid: 'ce616b2af3384345925d6a7ad42f304888da902199000c2ef69a294446d7fa46',
    mythicSat: ix.satDetail(0),
  },
  nextMilestones: {
    nextRareHeight: (Math.floor(ix.height / 2016) + 1) * 2016,
    firstEpicHeight: 840000, firstLegendaryHeight: 2520000,
    nextPremineTrancheHeight: 17280,
  },
};
writeFileSync(resolve(ROOT, 'data/snapshot.json'), JSON.stringify(snapshot, null, 1));
console.log(JSON.stringify({
  blocksApplied: lines, buildMs, height: ix.height,
  totalIssuedSat: ix.totalIssuedSat, totalIssuedKat: ix.totalIssuedSat / 1e8,
  utxos: ov.utxoCount, txs: ov.txCount, burnedSat: ov.burnedSat,
  unissuedSat: ov.unissuedSat, anomalies: ix.anomalies.length,
  rarityDistribution: ov.rarityDistribution, stateHash: hash,
}, null, 1));
if (ix.anomalies.length) {
  console.log('ANOMALIES:', JSON.stringify(ix.anomalies.slice(0, 20), null, 1));
}
