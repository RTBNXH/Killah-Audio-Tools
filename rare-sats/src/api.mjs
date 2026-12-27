#!/usr/bin/env node
/* KAT Rare Sats API — read-only HTTP service over the range index.
 *
 * Endpoints (spec section 9, adapted prefix):
 *   GET /sats/overview
 *   GET /sats/:ordinal
 *   GET /sats/:ordinal/history
 *   GET /sats/:ordinal/rarity
 *   GET /sats/:ordinal/isolation-plan?postageSat=&satPerVb=
 *   GET /sats/:ordinal/inscribe-plan?contentBytes=&satPerVb=
 *   GET /blocks/:height/sats
 *   GET /utxo/:txid/:vout/sats
 *   GET /wallet/:address/rare-sats
 *   GET /rare-sats/search?q=<ordinal|txid|address|height>
 *   GET /rare-sats/exotics?kind=&limit=
 *   GET /rare-sats/history            (historical archive layer)
 *   GET /health
 * Read-only: no signing, no broadcasting, no keys anywhere.
 * Simple per-IP token-bucket rate limit; strict param validation;
 * deterministic response schemas.
 */
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RareSatIndexer } from './indexer.mjs';
import { exoticAttributes, generateExoticCandidates, EXOTIC_KINDS } from './exotics.mjs';
import { isolationPlan, inscribePlan } from './planning.mjs';
import { firstSatOfBlock } from './consensus.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.KAT_RARE_SATS_PORT || 19931);
const INDEX_PATH = process.env.KAT_RARE_SATS_INDEX || resolve(ROOT, 'data/index.json');
const HISTORY_PATH = resolve(ROOT, 'src/history.json');

export function loadIndexer() {
  if (!existsSync(INDEX_PATH)) throw new Error('INDEX_NOT_BUILT: ' + INDEX_PATH);
  return RareSatIndexer.deserialize(readFileSync(INDEX_PATH, 'utf8'));
}
export function loadHistory() {
  if (!existsSync(HISTORY_PATH)) return [];
  return JSON.parse(readFileSync(HISTORY_PATH, 'utf8'));
}

function rateLimiter(limitPerMin = 120) {
  const buckets = new Map();
  return (ip) => {
    const now = Date.now();
    let b = buckets.get(ip);
    if (!b) { b = { tokens: limitPerMin, last: now }; buckets.set(ip, b); }
    b.tokens = Math.min(limitPerMin, b.tokens + (now - b.last) * (limitPerMin / 60000));
    b.last = now;
    if (b.tokens >= 1) { b.tokens -= 1; return true; }
    return false;
  };
}
const ORDINAL_RE = /^\d{1,16}$/;
const TXID_RE = /^[0-9a-f]{64}$/;
function parseOrdinal(s, ix) {
  if (!ORDINAL_RE.test(s)) return null;
  const n = Number(s);
  if (!Number.isSafeInteger(n) || n < 0 || n >= ix.totalIssuedSat) return null;
  return n;
}
function pageParams(url) {
  const limit = Math.min(500, Math.max(1, Number(url.searchParams.get('limit') || 50)));
  const offset = Math.max(0, Number(url.searchParams.get('offset') || 0));
  if (!Number.isFinite(limit) || !Number.isFinite(offset)) return null;
  return { limit, offset };
}

export function createApi(ix, history) {
  const allow = rateLimiter(Number(process.env.KAT_RARE_SATS_RATE || 240));
  const label = () => ({
    network: 'test', environment: 'kat-rare-sats-indexer',
    warning: 'Testnet coins have NO value. Rare-sat classification is deterministic indexer-derived metadata, reproducible from canonical chain data; it is not a consensus rule.',
    indexHeight: ix.height, indexTip: ix.tipHash,
  });
  return createServer((req, res) => {
    const send = (code, obj) => {
      res.writeHead(code, {
        'content-type': 'application/json; charset=utf-8',
        'access-control-allow-origin': '*',
        'access-control-allow-methods': 'GET, OPTIONS',
        'access-control-allow-headers': 'Content-Type',
      });
      res.end(JSON.stringify(obj));
    };
    try {
      const ip = (req.socket.remoteAddress || 'unknown');
      if (!allow(ip)) return send(429, { ok: false, error: 'RATE_LIMITED', ...label() });
      if (req.method === 'OPTIONS') return send(204, {});
      if (req.method !== 'GET') return send(405, { ok: false, error: 'METHOD_NOT_ALLOWED', ...label() });
      const url = new URL(req.url, 'http://localhost');
      const parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);

      if (parts.length === 1 && parts[0] === 'health') {
        return send(200, { ok: true, height: ix.height, tipHash: ix.tipHash, stateHash: ix.stateHash() });
      }
      if (parts[0] === 'sats' && parts[1] === 'overview' && parts.length === 2) {
        return send(200, { ok: true, ...label(), overview: ix.overview() });
      }
      if (parts[0] === 'sats' && parts.length >= 2 && ORDINAL_RE.test(parts[1] || '')) {
        const ord = parseOrdinal(parts[1], ix);
        if (ord === null) return send(404, { ok: false, error: 'SAT_NOT_FOUND', ...label() });
        if (parts.length === 2) {
          return send(200, { ok: true, ...label(), sat: ix.satDetail(ord) });
        }
        if (parts[2] === 'history') {
          const d = ix.satDetail(ord);
          return send(200, { ok: true, ...label(), ordinal: ord, history: d.history, historyNote: d.historyNote, origin: { issuedHeight: d.issuedHeight, firstSatOfIssuanceBlock: firstSatOfBlock(d.issuedHeight) } });
        }
        if (parts[2] === 'rarity') {
          const d = ix.satDetail(ord);
          return send(200, { ok: true, ...label(), ordinal: ord, rarity: d.rarity, exotics: d.exotics, issuedHeight: d.issuedHeight });
        }
        if (parts[2] === 'isolation-plan') {
          const postageSat = Number(url.searchParams.get('postageSat') || 10000);
          const satPerVb = Number(url.searchParams.get('satPerVb') || 2);
          if (!Number.isFinite(postageSat) || !Number.isFinite(satPerVb)) return send(400, { ok: false, error: 'BAD_PARAMS', ...label() });
          return send(200, { ok: true, ...label(), plan: isolationPlan(ix, ord, { postageSat, satPerVb }) });
        }
        if (parts[2] === 'inscribe-plan') {
          const cb = url.searchParams.get('contentBytes');
          const satPerVb = Number(url.searchParams.get('satPerVb') || 2);
          if (!Number.isFinite(satPerVb)) return send(400, { ok: false, error: 'BAD_PARAMS', ...label() });
          return send(200, { ok: true, ...label(), plan: inscribePlan(ix, ord, { satPerVb, contentBytes: cb === null ? null : Number(cb) }) });
        }
        return send(404, { ok: false, error: 'NOT_FOUND', ...label() });
      }
      if (parts[0] === 'blocks' && parts.length === 3 && parts[2] === 'sats') {
        const h = Number(parts[1]);
        if (!Number.isInteger(h) || h < 0) return send(400, { ok: false, error: 'BAD_HEIGHT', ...label() });
        const b = ix.blockSats(h);
        if (!b) return send(404, { ok: false, error: 'BLOCK_NOT_FOUND', ...label() });
        return send(200, { ok: true, ...label(), block: b });
      }
      if (parts[0] === 'utxo' && parts.length === 4 && parts[3] === 'sats') {
        if (!TXID_RE.test(parts[1])) return send(400, { ok: false, error: 'BAD_TXID', ...label() });
        const vout = Number(parts[2]);
        if (!Number.isInteger(vout) || vout < 0) return send(400, { ok: false, error: 'BAD_VOUT', ...label() });
        const u = ix.utxoSats(parts[1], vout);
        if (!u) return send(404, { ok: false, error: 'UTXO_NOT_FOUND', ...label() });
        return send(200, { ok: true, ...label(), utxo: u });
      }
      if (parts[0] === 'wallet' && parts.length === 3 && parts[2] === 'rare-sats') {
        return send(200, { ok: true, ...label(), wallet: ix.walletRareSats(parts[1]) });
      }
      if (parts[0] === 'rare-sats' && parts[1] === 'classified') {
        const pg = pageParams(url);
        if (!pg) return send(400, { ok: false, error: 'BAD_PAGINATION', ...label() });
        const items = ix.specialOrdinals.slice(pg.offset, pg.offset + pg.limit).map((ord) => {
          const sp = ix.specials.get(ord);
          const loc = ix.locateSat(ord);
          return { ordinal: ord, rarity: sp.rarity, issuedHeight: sp.issuedHeight, status: loc.status, satpoint: loc.satpoint, address: loc.address ?? null };
        });
        return send(200, { ok: true, ...label(), total: ix.specialOrdinals.length, items });
      }
      if (parts[0] === 'rare-sats' && parts[1] === 'search') {
        const q = (url.searchParams.get('q') || '').trim();
        if (!q) return send(400, { ok: false, error: 'EMPTY_QUERY', ...label() });
        if (ORDINAL_RE.test(q)) {
          const ord = parseOrdinal(q, ix);
          if (ord === null) return send(404, { ok: false, error: 'SAT_NOT_FOUND', ...label() });
          return send(200, { ok: true, ...label(), kind: 'sat', sat: ix.satDetail(ord) });
        }
        if (TXID_RE.test(q)) {
          // txid: report every live UTXO of that tx with its ranges
          const outs = [];
          for (const u of ix.utxos.values()) if (u.txid === q) outs.push(ix.utxoSats(u.txid, u.vout));
          return send(200, { ok: true, ...label(), kind: 'tx', txid: q, utxos: outs });
        }
        if (/^\d{1,7}$/.test(q)) {
          const b = ix.blockSats(Number(q));
          if (b) return send(200, { ok: true, ...label(), kind: 'block', block: b });
        }
        // otherwise treat as address
        return send(200, { ok: true, ...label(), kind: 'address', wallet: ix.walletRareSats(q) });
      }
      if (parts[0] === 'rare-sats' && parts[1] === 'exotics') {
        const kind = url.searchParams.get('kind') || 'palindrome';
        if (!EXOTIC_KINDS.includes(kind)) return send(400, { ok: false, error: 'BAD_KIND', kinds: EXOTIC_KINDS, ...label() });
        const pg = pageParams(url);
        if (!pg) return send(400, { ok: false, error: 'BAD_PAGINATION', ...label() });
        const all = generateExoticCandidates(kind, ix.totalIssuedSat - 1, 100000);
        const verified = all.filter((o) => exoticAttributes(o).includes(kind));
        const page = verified.slice(pg.offset, pg.offset + pg.limit).map((o) => {
          const loc = ix.locateSat(o);
          return { ordinal: o, attributes: exoticAttributes(o), status: loc.status, satpoint: loc.satpoint, address: loc.address };
        });
        return send(200, { ok: true, ...label(), kind, total: verified.length, results: page, note: kind === 'prime' ? 'Prime listing is bounded to ordinals <= 1,000,000 in this build; single-sat prime checks are exact at any height.' : undefined });
      }
      if (parts[0] === 'rare-sats' && parts[1] === 'history') {
        return send(200, { ok: true, ...label(), entries: history });
      }
      if (parts[0] === 'rare-sats' && parts[1] === 'overview') {
        return send(200, { ok: true, ...label(), overview: ix.overview() });
      }
      return send(404, { ok: false, error: 'NOT_FOUND', ...label() });
    } catch (e) {
      return send(500, { ok: false, error: 'INTERNAL', detail: String(e && e.message || e) });
    }
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const ix = loadIndexer();
  const history = loadHistory();
  const srv = createApi(ix, history);
  srv.listen(PORT, '127.0.0.1', () => {
    console.log(`kat-rare-sats api on 127.0.0.1:${PORT} height=${ix.height} hash=${ix.stateHash()}`);
  });
  /* Live reload: the refresh job rebuilds data/index.json on a
   * timer; when its mtime changes, swap the index state in place
   * (all indexer state lives in own instance fields) so the API
   * tracks the chain tip without a restart. A failed reload keeps
   * the last good index and logs the error. */
  let lastMtime = 0;
  try { lastMtime = statSync(INDEX_PATH).mtimeMs; } catch { /* set below */ }
  setInterval(() => {
    try {
      const m = statSync(INDEX_PATH).mtimeMs;
      if (m === lastMtime) return;
      lastMtime = m;
      const fresh = loadIndexer();
      for (const k of Object.keys(ix)) delete ix[k];
      Object.assign(ix, fresh);
      console.log(`kat-rare-sats index reloaded height=${ix.height} hash=${ix.stateHash()}`);
    } catch (e) {
      console.error('kat-rare-sats reload failed (keeping previous index):', e.message);
    }
  }, 15000).unref();
}
