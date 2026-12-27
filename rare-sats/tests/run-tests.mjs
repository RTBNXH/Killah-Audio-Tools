#!/usr/bin/env node
/* KAT Rare Sats test suite: consensus math, synthetic FIFO fixtures,
 * reorg rollback, replay determinism, planning endpoints' core logic,
 * and — when the chain cache exists — real-chain assertions.
 * Exit code 0 only when every check passes. */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  issuanceSat, scheduledSubsidySat, firstSatOfBlock, totalIssuedSat,
  blockFirstSatRarity, firstLegendaryHeight, isPremineTrancheHeight,
} from '../src/consensus.mjs';
import { exoticAttributes } from '../src/exotics.mjs';
import { RareSatIndexer } from '../src/indexer.mjs';
import { isolationPlan, inscribePlan } from '../src/planning.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
let pass = 0, fail = 0;
const failures = [];
function ok(name, cond, extra = '') {
  if (cond) { pass++; console.log('PASS', name); }
  else { fail++; failures.push(name + ' ' + extra); console.log('FAIL', name, extra); }
}
function eq(name, a, b) { ok(name, JSON.stringify(a) === JSON.stringify(b), `got ${JSON.stringify(a)} want ${JSON.stringify(b)}`); }

/* ---------- consensus ---------- */
eq('genesis issuance is actual 12.5 KAT', issuanceSat(0), 1_250_000_000);
eq('block 1 issuance 12.375 KAT', issuanceSat(1), 1_237_500_000);
eq('scheduled subsidy at tranche height', scheduledSubsidySat(17280), 1_237_500_000 + 175_000_000_000);
ok('tranche height predicate', isPremineTrancheHeight(17280) && !isPremineTrancheHeight(17279) && !isPremineTrancheHeight(0) && isPremineTrancheHeight(17280 * 120) && !isPremineTrancheHeight(17280 * 121));
eq('firstSatOfBlock(0)', firstSatOfBlock(0), 0);
eq('firstSatOfBlock(1)', firstSatOfBlock(1), 1_250_000_000);
eq('firstSatOfBlock(2)', firstSatOfBlock(2), 2_487_500_000);
eq('totalIssuedSat(0)', totalIssuedSat(0), 1_250_000_000);
eq('firstSat at halving boundary', firstSatOfBlock(840000), totalIssuedSat(839999));
eq('rarity genesis', blockFirstSatRarity(0), 'MYTHIC');
eq('rarity plain block', blockFirstSatRarity(7), 'UNCOMMON');
eq('rarity epoch 2016', blockFirstSatRarity(2016), 'RARE');
eq('rarity halving', blockFirstSatRarity(840000), 'EPIC');
eq('rarity conjunction', blockFirstSatRarity(2520000), 'LEGENDARY');
eq('first legendary height', firstLegendaryHeight(), 2520000);
ok('no legendary before 2520000 in epoch scan', (() => { for (let h = 1; h < 2520000; h += 2016) { if (blockFirstSatRarity(h) === 'LEGENDARY') return false; } return true; })());
/* supply identity: sum of per-block issuance == closed-form total */
{
  let sum = 0; for (let h = 0; h <= 5000; h++) sum += issuanceSat(h);
  eq('issuance sum identity h<=5000', sum, totalIssuedSat(5000));
  let sum2 = 0; for (let h = 0; h <= 20000; h++) sum2 += issuanceSat(h);
  eq('issuance sum identity across first tranche', sum2, totalIssuedSat(20000));
}

/* ---------- exotics ---------- */
ok('palindrome', exoticAttributes(12321).includes('palindrome'));
ok('repeating digits', exoticAttributes(777).includes('repeating_digits'));
ok('round number', exoticAttributes(1000000).includes('round_number'));
ok('prime', exoticAttributes(104729).includes('prime'));
ok('not prime (1)', !exoticAttributes(1).includes('prime'));
ok('square', exoticAttributes(144).includes('perfect_square'));
ok('cube', exoticAttributes(125).includes('perfect_cube'));
ok('fibonacci + square composable', exoticAttributes(144).includes('fibonacci') && exoticAttributes(144).includes('perfect_square'));
eq('sat 0 exotics (square+cube+fib)', exoticAttributes(0).sort(), ['fibonacci', 'perfect_cube', 'perfect_square']);

/* ---------- synthetic FIFO chain ---------- */
const G = 'addrG', A = 'addrA', A2 = 'addrA2', B = 'addrB', C = 'addrC';
function cb(txid, outs) { return { txid, coinbase: true, vin: [{ coinbase: true }], vout: outs.map(([valueSat, address, type], n) => ({ n, valueSat, address, type: type || 'pubkeyhash' })) }; }
function tx(txid, vin, outs) { return { txid, coinbase: false, vin: vin.map(([t, v, valueSat]) => ({ txid: t, vout: v, valueSat })), vout: outs.map(([valueSat, address, type], n) => ({ n, valueSat, address, type: type || 'pubkeyhash' })) }; }
const b0 = { height: 0, hash: 'h0', previousblockhash: null, txs: [cb('cb0', [[1_250_000_000, G]])] };
const b1 = {
  height: 1, hash: 'h1', previousblockhash: 'h0',
  txs: [
    cb('cb1', [[1_237_500_000, A], [1000, A2]]),
    tx('tx1', [['cb0', 0, 1_250_000_000]], [[600_000_000, B], [649_999_000, C]]),
  ],
};
const b2 = {
  height: 2, hash: 'h2', previousblockhash: 'h1',
  txs: [
    cb('cb2', [[1_237_500_000 + 1_237_500_000, A]]),
    // tx2 spends C's output fully as payment and cb1:0 as second
    // input; outputs cover only the first input, so cb1:0's whole
    // range — led by block 1's UNCOMMON first sat — becomes fee.
    tx('tx2', [['tx1', 1, 649_999_000], ['cb1', 0, 1_237_500_000]], [[649_999_000, B]]),
  ],
};
function buildFixture() { const ix = new RareSatIndexer(); ix.applyBlock(b0); ix.applyBlock(b1); ix.applyBlock(b2); return ix; }
{
  const ix = buildFixture();
  eq('fixture total issued', ix.totalIssuedSat, 1_250_000_000 + 2 * 1_237_500_000);
  const mythic = ix.locateSat(0);
  eq('mythic sat went to first output of tx1', mythic.satpoint, { txid: 'tx1', vout: 0, offset: 0 });
  eq('mythic rarity', mythic.rarity, 'MYTHIC');
  const tail = ix.locateSat(1_249_999_500);
  eq('tail sat rode fee into coinbase output 1', tail.satpoint, { txid: 'cb1', vout: 1, offset: 500 });
  const uncFee = ix.locateSat(1_250_000_000);
  eq('uncommon sat paid as fee lands in cb2 after issuance', uncFee.satpoint, { txid: 'cb2', vout: 0, offset: 1_237_500_000 });
  ok('uncommon history has coinbase+fee+coinbase', (() => { const h = ix.specials.get(1_250_000_000).history.map((e) => e.kind); return h.join(',') === 'coinbase,fee,coinbase'; })());
  const unc = ix.locateSat(1_250_000_000);
  eq('block1 first sat is UNCOMMON, issued into cb1:0', [unc.rarity, ix.specials.get(1_250_000_000).history[0].satpoint], ['UNCOMMON', { txid: 'cb1', vout: 0, offset: 0 }]);
  const inB = ix.locateSat(1000);
  eq('sat 1000 in tx1 output B at offset 1000', inB.satpoint, { txid: 'tx1', vout: 0, offset: 1000 });
  const inC = ix.locateSat(600_000_500);
  eq('sat 600000500 crossed into C then onward via tx2', inC.satpoint, { txid: 'tx2', vout: 0, offset: 500 });
  eq('no anomalies in fixture', ix.anomalies.length, 0);
  /* determinism: independent rebuild → identical hash */
  const ix2 = buildFixture();
  eq('replay determinism (state hash)', ix.stateHash(), ix2.stateHash());
  /* rollback == fresh build of prefix */
  const ixR = buildFixture(); ixR.rollbackTo(0);
  const ixF = new RareSatIndexer(); ixF.applyBlock(b0);
  eq('reorg rollback to genesis == fresh genesis build', ixR.stateHash(), ixF.stateHash());
  const ixR1 = buildFixture(); ixR1.rollbackTo(1);
  const ixF1 = new RareSatIndexer(); ixF1.applyBlock(b0); ixF1.applyBlock(b1);
  eq('reorg rollback to h1 == fresh h1 build', ixR1.stateHash(), ixF1.stateHash());
  /* deserialize round-trip */
  const ixD = RareSatIndexer.deserialize(ix.serialize());
  eq('serialize/deserialize hash stable', ixD.stateHash(), ix.stateHash());
}
/* burn path */
{
  const ix = new RareSatIndexer();
  ix.applyBlock(b0);
  ix.applyBlock({
    height: 1, hash: 'x1', previousblockhash: 'h0',
    txs: [
      cb('cbx', [[1_237_500_000 + 5000, A]]),
      tx('txb', [['cb0', 0, 1_250_000_000]], [[1_249_995_000, B], [5000, null, 'nulldata']]),
    ],
  });
  const burned = ix.locateSat(1_249_997_000);
  eq('sat in nulldata output is burned', burned.status, 'burned');
  eq('burned total', ix.burnedSat, 5000);
}
/* multi-input FIFO order */
{
  const ix = new RareSatIndexer();
  ix.applyBlock({ height: 0, hash: 'g0', previousblockhash: null, txs: [cb('g0cb', [[1_250_000_000, G]])] });
  ix.applyBlock({
    height: 1, hash: 'g1', previousblockhash: 'g0',
    txs: [
      cb('g1cb', [[1_237_500_000, A]]),
      tx('split', [['g0cb', 0, 1_250_000_000]], [[100, B], [1_249_999_900, C]]),
    ],
  });
  ix.applyBlock({
    height: 2, hash: 'g2', previousblockhash: 'g1',
    txs: [
      cb('g2cb', [[1_237_500_000 + 50, A]]),
      tx('merge', [['split', 1, 1_249_999_900], ['split', 0, 100]], [[1_249_999_950, B]]),
    ],
  });
  // merge inputs in order: first split:1 range [100, 1250000000), then split:0 [0,100)
  eq('FIFO merge: sat 150 lands at offset 50', ix.locateSat(150).satpoint, { txid: 'merge', vout: 0, offset: 50 });
  eq('FIFO merge: sat 49 is last sat of merge output', ix.locateSat(49).satpoint, { txid: 'merge', vout: 0, offset: 1_249_999_949 });
  eq('FIFO merge: sat 50 became fee → coinbase after issuance', ix.locateSat(50).satpoint, { txid: 'g2cb', vout: 0, offset: 1_237_500_000 });
  eq('FIFO merge: last 50 sats became fee → coinbase', ix.locateSat(99).satpoint.txid, 'g2cb');
}
/* planning */
{
  const ix = buildFixture();
  const plan = isolationPlan(ix, 1000); // sat 1000 sits in tx1:0 (600M) at offset 1000
  ok('isolation plan ok', plan.ok === true);
  eq('isolation outputs shape', plan.outputs.map((o) => [o.role, o.valueSat]), [['prefix_preserve', 1000], ['dedicated_rare_sat', 10000], ['remainder_preserve', 600_000_000 - 1000 - 10000]]);
  const ip = inscribePlan(ix, 0);
  ok('inscribe plan for spendable mythic-carrying sat', ip.directlyInscibable === true && ip.steps.some((s) => s.action === 'REVEAL'));
  const ixG = new RareSatIndexer(); ixG.applyBlock(b0);
  const ipG = inscribePlan(ixG, 0);
  ok('inscribe plan blocked for genesis sat', ipG.ok === false && ipG.blockers.join(' ').includes('GENESIS_UNSPENDABLE'));
  const isoG = isolationPlan(ixG, 0);
  ok('isolation plan refused for genesis sat', isoG.ok === false);
}

/* ---------- real chain (when cache exists) ---------- */
const chainPath = resolve(ROOT, 'data/chain/blocks-normalized.jsonl');
if (existsSync(chainPath)) {
  const lines = readFileSync(chainPath, 'utf8').split('\n').filter((l) => l.trim());
  const buildReal = () => { const ix = new RareSatIndexer(); for (const l of lines) ix.applyBlock(JSON.parse(l)); return ix; };
  const ix = buildReal();
  const ix2 = buildReal();
  eq('REAL determinism: two builds identical hash', ix.stateHash(), ix2.stateHash());
  /* independent supply sum: Σ (coinbaseOut − fees) straight from raw data */
  let independent = 0;
  for (const l of lines) {
    const b = JSON.parse(l);
    let fees = 0, cbOut = 0;
    for (const t of b.txs) {
      const out = t.vout.reduce((n, o) => n + o.valueSat, 0);
      if (t.coinbase) cbOut = out;
      else { const inn = t.vin.reduce((n, v) => n + (v.valueSat || 0), 0); fees += inn - out; }
    }
    independent += cbOut - fees;
  }
  eq('REAL total issued == independent sum', ix.totalIssuedSat, independent);
  eq('REAL total issued == consensus schedule', ix.totalIssuedSat, totalIssuedSat(ix.height));
  const m = ix.locateSat(0);
  eq('REAL mythic satpoint is genesis coinbase', m.satpoint, { txid: 'ce616b2af3384345925d6a7ad42f304888da902199000c2ef69a294446d7fa46', vout: 0, offset: 0 });
  eq('REAL mythic status', m.status, 'genesis_unspendable');
  let firstOk = true;
  for (const h of [1, 2, 100, 240, 261, 1000, 2016, ix.height]) {
    const loc = ix.locateSat(firstSatOfBlock(h));
    if (!loc || loc.issuedHeight !== h || loc.rarity !== blockFirstSatRarity(h)) { firstOk = false; console.log('  first-sat mismatch at', h, loc); }
  }
  ok('REAL block-first sats classify correctly (incl RARE at 2016)', firstOk);
  eq('REAL rare-at-2016 location rarity', ix.locateSat(firstSatOfBlock(2016)).rarity, 'RARE');
  const dist = ix.overview().rarityDistribution;
  eq('REAL rare count == numbering epochs started', dist.RARE, Math.floor(ix.height / 2016));
  eq('REAL uncommon count == blocks after genesis minus rare openers', dist.UNCOMMON, ix.height - Math.floor(ix.height / 2016));
  eq('REAL mythic count', dist.MYTHIC, 1);
  eq('REAL epic/legendary none yet', [dist.EPIC, dist.LEGENDARY], [0, 0]);
  console.log('REAL overview:', JSON.stringify(ix.overview()));
  console.log('REAL stateHash:', ix.stateHash());
} else {
  console.log('SKIP real-chain tests (no cache yet)');
}

console.log(`\n${pass} passed, ${fail} failed`);
if (failures.length) { console.log('FAILURES:', failures); process.exit(1); }
