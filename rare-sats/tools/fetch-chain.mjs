#!/usr/bin/env node
/* Fetch the full KAT testnet chain (blocks + full txs) from the
 * public gateway into a local cache, then emit a normalized
 * blocks.jsonl the Rare Sats indexer consumes deterministically.
 * Resumable: cached files are never refetched. Fails closed: any
 * block/tx that cannot be fetched after retries aborts the run
 * with the exact height/txid — no gaps are papered over.
 */
import { mkdirSync, existsSync, readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = resolve(ROOT, 'data/chain');
const TXDIR = resolve(CACHE, 'tx');
mkdirSync(TXDIR, { recursive: true });
const BASE = process.env.KAT_GATEWAY || 'https://gateway.8ie8ieengine.xyz';
const GENESIS = '00000000099973128de7aa365e79c0ef1493fd8f1e7ece02b0d7e3ed18f4d878';

async function getJson(path, tries = 8) {
  let lastErr = null;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(BASE + path);
      if (r.status === 429) {
        const j = await r.json().catch(() => null);
        const wait = Math.min(30_000, (j && j.retryAfterMs) || 1000 * (i + 1));
        await new Promise((s) => setTimeout(s, wait));
        continue;
      }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } catch (e) {
      lastErr = e;
      await new Promise((s) => setTimeout(s, Math.min(8000, 500 * 2 ** i)));
    }
  }
  throw new Error(`FETCH_FAILED ${path}: ${lastErr && lastErr.message}`);
}

async function pool(items, n, fn) {
  const queue = [...items];
  const workers = Array.from({ length: n }, async () => {
    while (queue.length) { const it = queue.shift(); await fn(it); }
  });
  await Promise.all(workers);
}

const status = (await getJson('/status'));
if (!status.ok || status.chain !== 'test') throw new Error('GATEWAY_NOT_TESTNET');
if (status.genesisHash !== GENESIS) throw new Error('GENESIS_MISMATCH ' + status.genesisHash);
const tip = status.height;
console.log(`tip=${tip} indexerHeight=${status.indexerHeight} state=${status.indexerState}`);
if (status.indexerState !== 'synced') throw new Error('GATEWAY_INDEXER_NOT_SYNCED');

const heights = Array.from({ length: tip + 1 }, (_, i) => i);
const blocks = new Array(tip + 1);
let fetchedBlocks = 0, fetchedTxs = 0, cachedTxs = 0;
await pool(heights, 6, async (h) => {
  const p = resolve(CACHE, `block-${h}.json`);
  let bj;
  if (existsSync(p)) bj = JSON.parse(readFileSync(p, 'utf8'));
  else { bj = await getJson('/block/' + h); writeFileSync(p, JSON.stringify(bj)); fetchedBlocks++; }
  if (!bj.ok || !bj.block || bj.block.height !== h) throw new Error('BAD_BLOCK ' + h);
  blocks[h] = bj.block;
  if (h % 500 === 0) console.log(`blocks ${h}/${tip}`);
});
const allTxids = [];
for (const b of blocks) for (const id of b.txids) allTxids.push(id);
console.log(`total txs=${allTxids.length}`);
await pool(allTxids, 6, async (txid) => {
  const p = resolve(TXDIR, txid + '.json');
  if (existsSync(p)) { cachedTxs++; return; }
  const tj = await getJson('/tx/' + txid);
  if (!tj.ok || !tj.tx || tj.tx.txid !== txid) throw new Error('BAD_TX ' + txid);
  writeFileSync(p, JSON.stringify(tj));
  fetchedTxs++;
  if ((fetchedTxs + cachedTxs) % 1000 === 0) console.log(`txs ${fetchedTxs + cachedTxs}/${allTxids.length}`);
});
const outPath = resolve(CACHE, 'blocks-normalized.jsonl');
writeFileSync(outPath, '');
for (const b of blocks) {
  const txs = b.txids.map((id) => {
    const t = JSON.parse(readFileSync(resolve(TXDIR, id + '.json'), 'utf8')).tx;
    return {
      txid: t.txid, coinbase: !!t.coinbase,
      vin: t.vin.map((v) => (v.coinbase ? { coinbase: true } : { txid: v.txid, vout: v.vout, valueSat: v.valueSat })),
      vout: t.vout.map((o) => ({ n: o.n, valueSat: o.valueSat, address: o.address ?? null, type: o.type ?? null })),
    };
  });
  appendFileSync(outPath, JSON.stringify({
    height: b.height, hash: b.hash, previousblockhash: b.previousblockhash ?? null, time: b.time, txs,
  }) + '\n');
}
console.log(`DONE tip=${tip} blocks=${blocks.length} txs=${allTxids.length} fetchedBlocks=${fetchedBlocks} fetchedTxs=${fetchedTxs} cachedTxs=${cachedTxs}`);
console.log('normalized:', outPath);
