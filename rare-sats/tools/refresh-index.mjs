#!/usr/bin/env node
/* KAT Rare Sats — index refresh job.
 *
 * Runs the gateway fetcher (incremental: per-block/per-tx cache,
 * only new blocks are pulled) and then rebuilds data/index.json.
 * The API service notices the new index file (mtime) and reloads
 * in place — no restart, no dropped requests.
 *
 * Env: KAT_GATEWAY — gateway base URL (default the public gateway;
 * on the anchor host set http://127.0.0.1:19887 to read the local
 * gateway). Exits non-zero if either step fails, so systemd marks
 * the run failed and the previous index keeps serving. */
import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
for (const step of ['tools/fetch-chain.mjs', 'tools/build-index.mjs']) {
  const r = spawnSync(process.execPath, [resolve(ROOT, step)], {
    cwd: ROOT, stdio: 'inherit', env: process.env,
  });
  if (r.status !== 0) {
    console.error(`refresh: ${step} failed with status ${r.status}`);
    process.exit(r.status || 1);
  }
}
console.log('refresh: index rebuilt');
