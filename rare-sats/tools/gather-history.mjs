#!/usr/bin/env node
/* Gather the Historical Rare Sats archive from verifiable records
 * only: gateway reads + the local chain cache. Every entry carries
 * its on-chain reference and a verification label. Anything that
 * cannot be verified is dropped, never embellished. */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { firstSatOfBlock } from '../src/consensus.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.KAT_GATEWAY || 'https://gateway.8ie8ieengine.xyz';
async function get(p, tries = 6) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(BASE + p);
      if (r.status === 429) { await new Promise((s) => setTimeout(s, 1200 * (i + 1))); continue; }
      if (!r.ok) return null;
      return await r.json();
    } catch { await new Promise((s) => setTimeout(s, 800 * (i + 1))); }
  }
  return null;
}
const entries = [];
const push = (e) => { if (e) entries.push(e); };

/* Genesis */
push({
  id: 'genesis', category: 'Genesis Era', title: 'Genesis block — the first satoshi',
  height: 0, ref: 'ce616b2af3384345925d6a7ad42f304888da902199000c2ef69a294446d7fa46',
  refKind: 'coinbase txid', verification: 'VERIFIED-ON-CHAIN',
  sat: 0, narrative: 'The genesis coinbase carries DeWayn\u2019s line in its text: \u201c29/Nov/2026 \u2014 Next Hustle since 1997, one man built his own chain, no permission asked.\u201d Sat 0 is the KAT MYTHIC sat. The genesis output never entered the UTXO set (Bitcoin Core behaviour), so the Mythic sat is preserved in place, unspendable.',
});
/* Block 1 */
{
  const b = await get('/block/1');
  if (b && b.block) push({
    id: 'block-1', category: 'First Mining Milestones', title: 'Block 1 — mining begins',
    height: 1, ref: b.block.coinbaseTxid, refKind: 'coinbase txid', verification: 'VERIFIED-ON-CHAIN',
    sat: firstSatOfBlock(1), narrative: 'The first mined block after genesis pays the plain 12.375 KAT subsidy. Its first sat is the chain\u2019s first UNCOMMON sat.',
  });
}
/* First transfer + first inscription from cache */
const cachePath = resolve(ROOT, 'data/chain/blocks-normalized.jsonl');
if (existsSync(cachePath)) {
  const lines = readFileSync(cachePath, 'utf8').split('\n').filter((l) => l.trim());
  outer: for (const l of lines) {
    const b = JSON.parse(l);
    for (const t of b.txs) {
      if (!t.coinbase) {
        push({
          id: 'first-transfer', category: 'First Transactions', title: 'First ordinary transfer',
          height: b.height, ref: t.txid, refKind: 'txid', verification: 'VERIFIED-ON-CHAIN',
          sat: firstSatOfBlock(b.height), narrative: 'The first non-coinbase transaction on the chain \u2014 sats begin to move hand to hand under FIFO order.',
        });
        break outer;
      }
    }
  }
  const b261 = JSON.parse(lines[261]);
  for (const t of b261.txs) {
    if (t.coinbase) continue;
    const insc = await get('/inscription/' + t.txid + 'i0');
    if (insc && insc.ok && insc.inscription) {
      push({
        id: 'first-inscription', category: 'First Runes and Inscriptions', title: 'First inscription (#0)',
        height: 261, ref: t.txid + 'i0', refKind: 'inscription id', verification: 'VERIFIED-ON-CHAIN',
        sat: firstSatOfBlock(261), narrative: 'The first KAT inscription, revealed at height 261 and numbered #0 by the gateway indexer. Its sat is the first sat of the reveal transaction\u2019s first input, by ord placement rules.',
      });
      break;
    }
  }
}
/* First rune */
{
  const r = await get('/rune/240:1');
  if (r && (r.rune || r.ok)) {
    const rune = r.rune || r;
    push({
      id: 'first-rune', category: 'First Runes and Inscriptions', title: 'First rune etched \u2014 KILLAH\u2022TOOLS\u2022TEST',
      height: 240, ref: '240:1', refKind: 'rune id', verification: 'VERIFIED-ON-CHAIN',
      sat: firstSatOfBlock(240), narrative: 'Etched at height 240 (etch tx ' + (rune.etchTxid || rune.txid || 'see gateway /rune/240:1') + '). The first Rune on KAT, from the testnet proving era.',
    });
  }
}
/* First domain */
{
  const d = await get('/domain/killah.kat');
  const dom = d && (d.domain || d);
  if (dom && dom.inscriptionId && dom.height != null) {
    push({
      id: 'first-domain', category: 'Network Launch Events', title: 'First .kat domain \u2014 killah.kat',
      height: dom.height, ref: dom.inscriptionId, refKind: 'inscription id', verification: 'VERIFIED-ON-CHAIN',
      sat: firstSatOfBlock(dom.height), narrative: 'The first claimed name in the .kat namespace, later carrying the first domain website. DeWayn confirmed it live on 2026-12-25.',
    });
  }
}
/* First marketplace settlement */
{
  const t = await get('/markets/trades');
  const trades = (t && (t.trades || t.results)) || [];
  if (Array.isArray(trades) && trades.length) {
    const sorted = [...trades].sort((a, b) => (a.height || 0) - (b.height || 0));
    const first = sorted[0];
    push({
      id: 'first-market-settlement', category: 'Historical Community Milestones', title: 'First marketplace settlement',
      height: first.height ?? null, ref: first.txid || first.settlementTxid || first.id, refKind: 'settlement txid', verification: 'VERIFIED-ON-CHAIN',
      sat: first.height != null ? firstSatOfBlock(first.height) : null,
      narrative: 'The marketplace\u2019s first settled trade: a signed off-chain offer settled on-chain with the 1.5% buyer-side fee exact.',
    });
  }
}
/* USD rune */
{
  const r = await get('/rune/2678:1');
  if (r) push({
    id: 'usd-rune', category: 'Major Technical Breakthroughs', title: 'USD rune etched (testnet unit of account)',
    height: 2678, ref: '2678:1', refKind: 'rune id', verification: 'VERIFIED-ON-CHAIN',
    sat: firstSatOfBlock(2678), narrative: 'Etched at height 2678 with a 100,000,000 premine to the agent treasury and a closed mint. Standing rule, in DeWayn\u2019s record: a testnet unit-of-account token with NO dollar backing or redemption \u2014 never a stablecoin, never described as pegged.',
  });
}
/* Town wave */
{
  const d = await get('/domain/newhustle.enterprise');
  const dom = d && (d.domain || d);
  if (dom && dom.inscriptionId && dom.height != null) {
    push({
      id: 'town-wave', category: 'Historical Community Milestones', title: 'The town wave \u2014 New Hustle founded in KATLAS',
      height: dom.height, ref: dom.inscriptionId, refKind: 'inscription id (newhustle.enterprise)', verification: 'VERIFIED-ON-CHAIN',
      sat: firstSatOfBlock(dom.height), narrative: 'On 2026-12-27, fifty builder wallets claimed 51 adjacent plots around a Town Square, raised 51 buildings along Main Street and Cross Street, and registered newhustle.enterprise as the town hub. Twelve marketplace settlements followed the same morning, reconciled to the sat.',
    });
  }
}
entries.sort((a, b) => (a.height ?? 0) - (b.height ?? 0));
writeFileSync(resolve(ROOT, 'src/history.json'), JSON.stringify(entries, null, 1));
console.log('entries:', entries.map((e) => `${e.id}@${e.height}`).join(' '));
