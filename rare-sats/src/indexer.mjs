/* KAT Rare Sats — deterministic range-based FIFO satoshi indexer.
 *
 * Implements the ord BIP assignment algorithm adapted to KAT
 * consensus (see consensus.mjs):
 *  - Sats are numbered in issuance order (KAT issuance schedule).
 *  - Non-coinbase tx: input ranges concatenated in vin order are
 *    assigned to outputs in vout order; the leftover is the fee.
 *  - Coinbase tx: implicit input = [new issuance range] followed by
 *    the block's fee ranges in tx order; assigned to coinbase
 *    outputs in order. Leftover issuance = unissued (flagged).
 *  - Duplicate txid: new outputs displace older UTXO entries; the
 *    displaced sats are destroyed (ord BIP rule).
 *  - Outputs with no address / nulldata type carrying value are
 *    burned: their sats leave the UTXO set permanently.
 *  - The genesis coinbase output never enters the real UTXO set
 *    (Bitcoin Core behaviour); it is tracked as a location with
 *    status GENESIS_UNSPENDABLE so ordinal 0 has a true satpoint.
 *
 * Storage is range-based: each UTXO holds a list of [start, end)
 * ordinal ranges, never per-sat rows. Full transfer lineage is
 * maintained for every non-COMMON sat (the "specials": MYTHIC,
 * LEGENDARY, EPIC, RARE, UNCOMMON first-of-block sats); COMMON sats
 * resolve origin + current location on demand from the range state.
 *
 * Reorg support: every applied block records an undo journal;
 * rollbackTo(height) restores the exact prior state.
 */
import { createHash } from 'node:crypto';
import {
  issuanceSat, firstSatOfBlock, blockFirstSatRarity, issuedHeightOf, COIN,
} from './consensus.mjs';
import { exoticAttributes } from './exotics.mjs';

export const INDEX_VERSION = 1;
const key = (txid, vout) => txid + ':' + vout;

export class RareSatIndexer {
  constructor() {
    this.height = -1;
    this.tipHash = null;
    this.utxos = new Map();       // key -> {txid,vout,valueSat,address,type,height,coinbase,genesisUnspendable,ranges:[[s,e),...]}
    this.burnedRanges = [];       // [{range:[s,e), height, txid}]
    this.burnedSat = 0;
    this.destroyedSat = 0;        // duplicate-txid displacement
    this.unissuedSat = 0;         // coinbase underpayment shortfall (numbering still advances)
    this.totalIssuedSat = 0;
    this.specials = new Map();    // ordinal -> {ordinal, rarity, issuedHeight, status, satpoint, history:[]}
    this.specialOrdinals = [];    // sorted array of special ordinals
    this.anomalies = [];          // [{height, kind, detail}]
    this.journal = new Map();     // height -> undo record
    this.hashByHeight = new Map();
    this.txCount = 0;
  }

  /* ---------- range helpers ---------- */
  static rangeLen(r) { return r[1] - r[0]; }
  static rangesTotal(ranges) {
    return ranges.reduce((n, r) => n + (r[1] - r[0]), 0);
  }
  /* Take exactly `count` sats from the front of a range list.
   * Returns {taken, rest}; mutates nothing. */
  static takeRanges(ranges, count) {
    const taken = [];
    let need = count;
    let i = 0;
    while (need > 0 && i < ranges.length) {
      const [s, e] = ranges[i];
      const len = e - s;
      if (len <= need) { taken.push([s, e]); need -= len; i++; }
      else { taken.push([s, s + need]); ranges = [[s + need, e], ...ranges.slice(i + 1)]; return { taken, rest: ranges }; }
    }
    return { taken, rest: ranges.slice(i) };
  }
  /* Merge adjacent ranges (keeps range lists compact). */
  static compact(ranges) {
    const out = [];
    for (const r of ranges) {
      const last = out[out.length - 1];
      if (last && last[1] === r[0]) last[1] = r[1];
      else out.push([r[0], r[1]]);
    }
    return out;
  }

  /* ---------- specials bookkeeping ---------- */
  _specialsInRange(s, e) {
    // binary search over sorted specialOrdinals
    const arr = this.specialOrdinals;
    let lo = 0, hi = arr.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m] < s) lo = m + 1; else hi = m; }
    const out = [];
    for (let i = lo; i < arr.length && arr[i] < e; i++) out.push(arr[i]);
    return out;
  }
  _touchSpecial(undo, ordinal) {
    if (undo && !undo.specialsBefore.has(ordinal)) {
      const cur = this.specials.get(ordinal);
      undo.specialsBefore.set(ordinal, cur ? structuredClone(cur) : null);
    }
  }
  _registerSpecial(undo, ordinal, rarity, height) {
    this._touchSpecial(undo, ordinal);
    if (!this.specials.has(ordinal)) {
      this.specials.set(ordinal, {
        ordinal, rarity, issuedHeight: height,
        status: 'unassigned', satpoint: null, history: [],
      });
      const arr = this.specialOrdinals;
      let lo = 0, hi = arr.length;
      while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m] < ordinal) lo = m + 1; else hi = m; }
      arr.splice(lo, 0, ordinal);
      if (undo) undo.specialsCreated.push(ordinal);
    }
  }
  /* Record that `ranges`, placed starting at output offset
   * `baseOffset` in dest {txid,vout} (or burned / fee), contain the
   * given specials — update their satpoints + lineage. */
  _notePlacement(undo, ranges, dest, height, txid, kind) {
    let offset = dest && Number.isInteger(dest.baseOffset) ? dest.baseOffset : 0;
    for (const [s, e] of ranges) {
      for (const ord of this._specialsInRange(s, e)) {
        const rec = this.specials.get(ord);
        if (!rec) continue;
        this._touchSpecial(undo, ord);
        const satpoint = dest && dest.txid !== undefined
          ? { txid: dest.txid, vout: dest.vout, offset: offset + (ord - s) }
          : null;
        rec.satpoint = satpoint;
        rec.status = kind === 'burned' ? 'burned'
          : kind === 'fee' ? 'in_coinbase_fees'
          : kind === 'destroyed_dup_txid' ? 'destroyed'
          : dest && dest.genesisUnspendable ? 'genesis_unspendable' : 'utxo';
        rec.history.push({ height, txid, kind, satpoint });
      }
      offset += e - s;
    }
  }

  /* ---------- block application ---------- */
  applyBlock(block) {
    const h = block.height;
    if (h !== this.height + 1) {
      throw new Error(`HEIGHT_MISMATCH expected ${this.height + 1} got ${h}`);
    }
    if (h > 0 && block.previousblockhash !== this.tipHash) {
      throw new Error(`PREVHASH_MISMATCH at ${h}`);
    }
    if (!Array.isArray(block.txs) || !block.txs.length || !block.txs[0].coinbase) {
      throw new Error(`BAD_BLOCK ${h}: first tx must be coinbase`);
    }
    const undo = {
      height: h, hash: block.hash,
      spentUtxos: [], createdKeys: [],
      specialsBefore: new Map(), specialsCreated: [],
      burnedRangesBefore: this.burnedRanges.length,
      totalsBefore: {
        burnedSat: this.burnedSat, destroyedSat: this.destroyedSat,
        unissuedSat: this.unissuedSat, totalIssuedSat: this.totalIssuedSat,
        txCount: this.txCount,
      },
      anomaliesBefore: this.anomalies.length,
    };
    const feePool = []; // [{range, fromTxid}]
    let blockFeesSat = 0;
    const [coinbase, ...rest] = block.txs;

    for (const tx of rest) this._applyTx(undo, tx, h, feePool, (f) => { blockFeesSat += f; });

    /* Coinbase: implicit input = issuance range, then fee ranges in
     * block tx order (ord BIP). */
    const first = firstSatOfBlock(h);
    const issuance = issuanceSat(h);
    this._registerSpecial(undo, first, blockFirstSatRarity(h), h);
    let stream = [[first, first + issuance]];
    for (const f of feePool) stream.push(f.range);
    stream = RareSatIndexer.compact(stream);
    const coinbaseOutTotal = coinbase.vout.reduce((n, o) => n + o.valueSat, 0);
    const streamTotal = RareSatIndexer.rangesTotal(stream);
    if (coinbaseOutTotal !== streamTotal) {
      this.anomalies.push({
        height: h, kind: 'COINBASE_VALUE_MISMATCH',
        detail: `coinbase outputs ${coinbaseOutTotal} != issuance+fees ${streamTotal}`,
      });
    }
    this._assignOutputs(undo, coinbase, stream, h, { coinbase: true });
    const leftover = RareSatIndexer.rangesTotal(stream._rest ?? []);
    // _assignOutputs leaves remainder on stream._rest (see below)
    if (leftover > 0) {
      this.unissuedSat += leftover;
      this.anomalies.push({
        height: h, kind: 'COINBASE_UNDERPAY',
        detail: `${leftover} sats of issuance+fees not paid out by coinbase`,
      });
    }
    this.totalIssuedSat += issuance;
    this.txCount += block.txs.length;
    this.height = h;
    this.tipHash = block.hash;
    this.hashByHeight.set(h, block.hash);
    this.journal.set(h, undo);
    return { height: h, feesSat: blockFeesSat, issuanceSat: issuance };
  }

  _applyTx(undo, tx, h, feePool, addFee) {
    let stream = [];
    let inTotal = 0;
    for (const vin of tx.vin) {
      if (vin.coinbase || !vin.txid) throw new Error(`BAD_VIN in ${tx.txid}`);
      const k = key(vin.txid, vin.vout);
      const utxo = this.utxos.get(k);
      if (!utxo) {
        throw new Error(`INDEX_CORRUPT: spend of unknown outpoint ${k} by ${tx.txid} at h${h}`);
      }
      if (vin.valueSat !== utxo.valueSat) {
        throw new Error(`VALUE_MISMATCH ${k}: vin ${vin.valueSat} != utxo ${utxo.valueSat}`);
      }
      if (RareSatIndexer.rangesTotal(utxo.ranges) !== utxo.valueSat) {
        throw new Error(`RANGE_SUM_MISMATCH ${k}`);
      }
      undo.spentUtxos.push(structuredClone(utxo));
      this.utxos.delete(k);
      stream.push(...utxo.ranges);
      inTotal += utxo.valueSat;
    }
    stream = RareSatIndexer.compact(stream);
    const rest = this._assignOutputs(undo, tx, stream, h, {});
    const feeRanges = rest;
    const fee = RareSatIndexer.rangesTotal(feeRanges);
    const outTotal = tx.vout.reduce((n, o) => n + o.valueSat, 0);
    if (inTotal - outTotal !== fee) throw new Error(`FEE_MATH_MISMATCH ${tx.txid}`);
    if (fee > 0) {
      for (const r of feeRanges) feePool.push({ range: r, fromTxid: tx.txid });
      this._notePlacement(undo, feeRanges, null, h, tx.txid, 'fee');
      addFee(fee);
    }
    return fee;
  }

  /* Assign `stream` ranges to tx outputs in order. Returns leftover
   * ranges; also stashes them on stream._rest for the coinbase path. */
  _assignOutputs(undo, tx, stream, h, opts) {
    let rest = stream;
    for (const out of tx.vout) {
      const v = out.valueSat;
      if (v === 0) continue;
      const { taken, rest: r2 } = RareSatIndexer.takeRanges(rest, v);
      rest = r2;
      const takenTotal = RareSatIndexer.rangesTotal(taken);
      if (takenTotal < v) {
        this.anomalies.push({
          height: h, kind: 'OUTPUT_EXCEEDS_STREAM',
          detail: `${tx.txid}:${out.n} wants ${v}, stream had ${takenTotal}`,
        });
      }
      if (!taken.length) continue;
      /* Burned = provably unspendable: OP_RETURN (nulldata). A
       * P2PK output has address null in the gateway view but is a
       * real, spendable output (the genesis output is exactly this;
       * it is tracked separately as genesisUnspendable). */
      const spendable = out.type !== 'nulldata'
        && !(out.address == null && (out.type == null || out.type === 'nonstandard'));
      if (!spendable) {
        this.burnedRanges.push({ range: null, ranges: taken, height: h, txid: tx.txid });
        this.burnedSat += takenTotal;
        this._notePlacement(undo, taken, null, h, tx.txid, 'burned');
        continue;
      }
      const k = key(tx.txid, out.n);
      const existing = this.utxos.get(k);
      if (existing) {
        // Duplicate-txid displacement (ord BIP): old sats destroyed.
        this.destroyedSat += existing.valueSat;
        this._notePlacement(undo, existing.ranges, null, h, tx.txid, 'destroyed_dup_txid');
        this.utxos.delete(k);
        this.anomalies.push({
          height: h, kind: 'DUPLICATE_TXID_DISPLACEMENT', detail: k,
        });
      }
      const rec = {
        txid: tx.txid, vout: out.n, valueSat: v,
        address: out.address ?? null, type: out.type ?? null,
        height: h, coinbase: !!opts.coinbase,
        genesisUnspendable: h === 0 && !!opts.coinbase,
        ranges: RareSatIndexer.compact(taken),
      };
      this.utxos.set(k, rec);
      undo.createdKeys.push(k);
      this._notePlacement(undo, rec.ranges,
        { txid: tx.txid, vout: out.n, baseOffset: 0, genesisUnspendable: rec.genesisUnspendable },
        h, tx.txid, opts.coinbase ? 'coinbase' : 'transfer');
    }
    stream._rest = rest;
    return rest;
  }

  /* ---------- reorg rollback ---------- */
  rollbackTo(target) {
    if (target >= this.height) return;
    while (this.height > target) {
      const undo = this.journal.get(this.height);
      if (!undo) { // fail closed: full reset
        const keep = this.height;
        Object.assign(this, new RareSatIndexer());
        throw new Error(`ROLLBACK_JOURNAL_MISSING at ${keep}; indexer reset`);
      }
      for (const k of undo.createdKeys) this.utxos.delete(k);
      for (const u of undo.spentUtxos) this.utxos.set(key(u.txid, u.vout), u);
      for (const ord of undo.specialsCreated) {
        this.specials.delete(ord);
        const i = this.specialOrdinals.indexOf(ord);
        if (i >= 0) this.specialOrdinals.splice(i, 1);
      }
      for (const [ord, before] of undo.specialsBefore) {
        if (before === null) {
          if (!undo.specialsCreated.includes(ord)) this.specials.delete(ord);
        } else this.specials.set(ord, before);
      }
      this.burnedRanges.length = undo.burnedRangesBefore;
      Object.assign(this, {
        burnedSat: undo.totalsBefore.burnedSat,
        destroyedSat: undo.totalsBefore.destroyedSat,
        unissuedSat: undo.totalsBefore.unissuedSat,
        totalIssuedSat: undo.totalsBefore.totalIssuedSat,
        txCount: undo.totalsBefore.txCount,
      });
      this.anomalies.length = undo.anomaliesBefore;
      this.journal.delete(this.height);
      this.hashByHeight.delete(this.height);
      this.height -= 1;
    }
    this.tipHash = target >= 0 ? (this.hashByHeight.get(target) ?? null) : null;
  }

  /* ---------- queries ---------- */
  locateSat(ordinal) {
    if (!Number.isSafeInteger(ordinal) || ordinal < 0 || ordinal >= this.totalIssuedSat) {
      return null;
    }
    const special = this.specials.get(ordinal);
    if (special && special.satpoint) {
      const u = this.utxos.get(key(special.satpoint.txid, special.satpoint.vout));
      return {
        ordinal, status: special.status, satpoint: special.satpoint,
        address: u ? u.address : null, rarity: special.rarity,
        issuedHeight: special.issuedHeight,
      };
    }
    if (special && special.status === 'burned') {
      return { ordinal, status: 'burned', satpoint: null, address: null, rarity: special.rarity, issuedHeight: special.issuedHeight };
    }
    for (const u of this.utxos.values()) {
      let base = 0;
      for (const [s, e] of u.ranges) {
        if (ordinal >= s && ordinal < e) {
          return {
            ordinal, status: u.genesisUnspendable ? 'genesis_unspendable' : 'utxo',
            satpoint: { txid: u.txid, vout: u.vout, offset: base + (ordinal - s) },
            address: u.address,
            rarity: special ? special.rarity : 'COMMON',
            issuedHeight: issuedHeightOf(ordinal, this.height),
          };
        }
        base += e - s;
      }
    }
    for (const b of this.burnedRanges) {
      for (const [s, e] of b.ranges) {
        if (ordinal >= s && ordinal < e) {
          return { ordinal, status: 'burned', satpoint: null, address: null, rarity: 'COMMON', issuedHeight: issuedHeightOf(ordinal, this.height), burnedAt: { height: b.height, txid: b.txid } };
        }
      }
    }
    return { ordinal, status: 'unissued_or_destroyed', satpoint: null, address: null, rarity: 'COMMON', issuedHeight: issuedHeightOf(ordinal, this.height) };
  }
  satDetail(ordinal) {
    const loc = this.locateSat(ordinal);
    if (!loc) return null;
    const special = this.specials.get(ordinal);
    return {
      ...loc,
      exotics: exoticAttributes(ordinal),
      history: special ? special.history : null,
      historyNote: special
        ? 'Full transfer lineage is recorded for classified (non-COMMON) sats.'
        : 'COMMON sat: origin + current location are exact; per-transfer lineage is recorded for classified sats.',
    };
  }
  utxoSats(txid, vout) {
    const u = this.utxos.get(key(txid, vout));
    if (!u) return null;
    let base = 0;
    const ranges = u.ranges.map(([s, e]) => {
      const r = { start: s, end: e, offsetStart: base, offsetEnd: base + (e - s) };
      base += e - s;
      return r;
    });
    const contained = [];
    for (const r of ranges) {
      for (const ord of this._specialsInRange(r.start, r.end)) {
        const rec = this.specials.get(ord);
        contained.push({ ordinal: ord, rarity: rec.rarity, offset: r.offsetStart + (ord - r.start) });
      }
    }
    return {
      outpoint: key(txid, vout), valueSat: u.valueSat, address: u.address,
      type: u.type, height: u.height, coinbase: u.coinbase,
      genesisUnspendable: u.genesisUnspendable, ranges,
      classifiedSats: contained,
      hasClassified: contained.length > 0,
    };
  }
  walletRareSats(address) {
    const utxos = [];
    let totalSat = 0;
    for (const u of this.utxos.values()) {
      if (u.address !== address) continue;
      totalSat += u.valueSat;
      const view = this.utxoSats(u.txid, u.vout);
      const exotics = [];
      for (const r of view.ranges) {
        // Exotic scan inside this UTXO's ranges, bounded per range.
        for (const ord of this._exoticsInRange(r.start, r.end)) {
          exotics.push({ ordinal: ord, attributes: exoticAttributes(ord, { skipPrime: true }), offset: r.offsetStart + (ord - r.start) });
        }
      }
      if (view.classifiedSats.length || exotics.length) {
        utxos.push({ ...view, exotics });
      }
    }
    return { address, totalSat, rareUtxos: utxos };
  }
  _exoticsInRange(s, e) {
    // Bounded: only cheap generative kinds scanned per range; primes
    // are checked per candidate from generated sets by the caller of
    // the exotics browser, not per wallet range (documented limit).
    const out = [];
    const maxScan = 2_000_000; // skip exotic scan for ranges larger than this (coinbase accumulations)
    if (e - s > maxScan) return out;
    for (let o = s; o < e; o++) {
      const attrs = exoticAttributes(o, { skipPrime: true });
      if (attrs.length) out.push(o);
    }
    return out;
  }
  blockSats(h) {
    if (h < 0 || h > this.height) return null;
    const first = firstSatOfBlock(h);
    return {
      height: h, firstSat: first, issuanceSat: issuanceSat(h),
      firstSatRarity: blockFirstSatRarity(h),
      firstSatLocation: this.locateSat(first),
    };
  }
  overview() {
    const dist = { COMMON: 0, UNCOMMON: 0, RARE: 0, EPIC: 0, LEGENDARY: 0, MYTHIC: 0 };
    let specialCount = 0;
    for (const rec of this.specials.values()) { dist[rec.rarity] += 1; specialCount++; }
    dist.COMMON = this.totalIssuedSat - specialCount;
    const inUtxo = { COMMON: 0, UNCOMMON: 0, RARE: 0, EPIC: 0, LEGENDARY: 0, MYTHIC: 0 };
    for (const rec of this.specials.values()) {
      if (rec.status === 'utxo' || rec.status === 'genesis_unspendable') inUtxo[rec.rarity] += 1;
    }
    return {
      height: this.height, tipHash: this.tipHash,
      totalIssuedSat: this.totalIssuedSat,
      totalIssuedKat: this.totalIssuedSat / COIN,
      utxoCount: this.utxoCountSafe(),
      txCount: this.txCount,
      burnedSat: this.burnedSat, destroyedSat: this.destroyedSat,
      unissuedSat: this.unissuedSat,
      rarityDistribution: dist,
      classifiedInUtxos: inUtxo,
      anomalies: this.anomalies.length,
    };
  }
  utxoCountSafe() { return this.utxos.size; }

  /* ---------- persistence / determinism ---------- */
  canonicalState() {
    const utxos = [...this.utxos.values()]
      .sort((a, b) => (a.txid < b.txid ? -1 : a.txid > b.txid ? 1 : a.vout - b.vout))
      .map((u) => [u.txid, u.vout, u.valueSat, u.address, u.type, u.height, u.coinbase ? 1 : 0, u.ranges]);
    const specials = [...this.specials.values()]
      .sort((a, b) => a.ordinal - b.ordinal)
      .map((s) => [s.ordinal, s.rarity, s.issuedHeight, s.status,
        s.satpoint ? [s.satpoint.txid, s.satpoint.vout, s.satpoint.offset] : null,
        s.history.map((e) => [e.height, e.txid, e.kind,
          e.satpoint ? [e.satpoint.txid, e.satpoint.vout, e.satpoint.offset] : null])]);
    return {
      version: INDEX_VERSION, height: this.height, tipHash: this.tipHash,
      totalIssuedSat: this.totalIssuedSat, burnedSat: this.burnedSat,
      destroyedSat: this.destroyedSat, unissuedSat: this.unissuedSat,
      txCount: this.txCount, utxos, specials,
    };
  }
  stateHash() {
    return createHash('sha256').update(JSON.stringify(this.canonicalState())).digest('hex');
  }
  serialize() { return JSON.stringify(this.canonicalState()); }
  static deserialize(json) {
    const d = typeof json === 'string' ? JSON.parse(json) : json;
    const ix = new RareSatIndexer();
    ix.height = d.height; ix.tipHash = d.tipHash;
    ix.totalIssuedSat = d.totalIssuedSat; ix.burnedSat = d.burnedSat;
    ix.destroyedSat = d.destroyedSat; ix.unissuedSat = d.unissuedSat;
    ix.txCount = d.txCount;
    for (const [txid, vout, valueSat, address, type, height, coinbase, ranges] of d.utxos) {
      ix.utxos.set(key(txid, vout), {
        txid, vout, valueSat, address, type, height,
        coinbase: !!coinbase, genesisUnspendable: height === 0 && !!coinbase, ranges,
      });
    }
    for (const [ordinal, rarity, issuedHeight, status, sp, history] of d.specials) {
      ix.specials.set(ordinal, {
        ordinal, rarity, status,
        issuedHeight: issuedHeight ?? issuedHeightOf(ordinal, d.height),
        satpoint: sp ? { txid: sp[0], vout: sp[1], offset: sp[2] } : null,
        history: (history || []).map(([height, txid, kind, esp]) => ({
          height, txid, kind,
          satpoint: esp ? { txid: esp[0], vout: esp[1], offset: esp[2] } : null,
        })),
      });
      ix.specialOrdinals.push(ordinal);
    }
    ix.specialOrdinals.sort((a, b) => a - b);
    return ix;
  }
}
