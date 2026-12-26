# Console full-node storage allocation — design + prototype
2026-12-23 · KAT **testnet only** · Pioneer & Creator · mainnet NO-GO unchanged

DeWayn's ask: *"It would be cool if it can be full node for game consoles
if there the proper storage the user could set/adjust allocation of
hardware storage can be used."*

## Plain verdict first
- **Browser (PS/Xbox/TV) today: light client + watch wallet + opt-in miner
  where WebAssembly exists. NOT a full consensus node.** No amount of
  allocated storage changes that until WASM katd validation ships.
- **What shipped in this prototype:** a user-set storage **allocation cap**
  (Settings → 💾 Console node storage allocation) with device probing, so
  the setting, quota reality check, and pruned/archival choice exist and are
  honest *before* the validation engine lands.
- **Native console app** (real full node on console hardware, background
  sync, inbound peers, user-chosen GB on the console drive) requires
  **Sony/Microsoft developer approval + store certification**. There is no
  sideload path on retail PS5/Xbox for a background P2P daemon. Xbox Dev
  Mode exists for development, not distribution to players.
- **Full node today:** portable-drive v41 app (PC/external/thumb drive).

## Platform limits (honest table)
| Surface | Storage the page can use | Runs when closed? | Inbound P2P? | WASM? | Verdict |
|---|---|---|---|---|---|
| PlayStation browser | Browser quota for the site only; no access to console game-drive allocation; quota often unreported | No | No (outbound HTTPS/WS only) | Often blocked/limited — device check on screen decides | Watch/light; mine only if WASM probe passes |
| Xbox Edge | Browser quota; larger than PS in practice, still site-scoped, evictable | No | No | Generally yes | Light + pool/solo mining; pruned validation candidate |
| Smart TV browser | Small site quota, eviction common | No | No | Varies (Samsung Tizen often no Worker) | Watch/light; main-thread miner fallback |
| Native PS/Xbox app | User allocation on console drive, OS-managed | Background limits per platform | Possible with approval | Native code | Real full node — **needs Sony/Microsoft dev + store approval** |
| Portable drive / PC | User's drive, any size | Yes | Yes (19333) | Native katd | **Full node today** |

Key constraint: a web page can never claim a slice of the console's
hardware storage the way a game install does. `navigator.storage` quota is
per-origin, browser-decided, and evictable unless persistent storage is
granted. The allocation slider is therefore a **cap we enforce on
ourselves**, checked against the real quota — never a promise the console
reserved those GB.

## Prototype shipped (gateway wallet, Settings tab)
- Slider 1–50 GB + presets **1 / 5 / 10 / 25 / 50 GB** + custom GB
  (0.1–500) — custom only *fits* if the probed quota allows it; the verdict
  line says ✓ fits / ✗ exceeds with the free-space number.
- Probe (`Check this device's storage`, auto-runs when Settings opens):
  `navigator.storage.estimate()` quota/usage, `persisted()`,
  OPFS (`storage.getDirectory`) presence, IndexedDB open/delete probe.
  Unreported quota (common on consoles) is labelled unproven, not guessed.
- `Ask browser to keep KAT data` → `navigator.storage.persist()`;
  refusal/no-API is reported plainly (treat browser data as cache).
- Mode: **Pruned (recommended)** vs **Archival**; **txindex off by
  default**, opt-in with cost warning.
- Chain-size estimate from live gateway height with a transparent model
  (gateway does not expose datadir bytes): headers 80 B/block, archival
  25 KB avg block assumption, 50 MB UTXO/index overhead, txindex
  ~2 KB/block. At height 1332 (2026-12-23 check): headers ≈ 107 KB,
  pruned ≈ 50 MB, archival ≈ 83 MB. Archival growth ≈ 5.3 GB/year at
  ~150 s blocks under that model; pruned stays near its cap.
- Setting persists on-device (`kat_node_storage`); changing it downloads
  and writes nothing today. Plain label on the card: roadmap pruned
  validation, NOT yet full consensus node, native app needs approval.

## Roadmap to a real console pruned node (browser)
1. **WASM katd validation core**: headers-first sync, RandomX PoW check
   (light mode), script/witness validation, UTXO set in OPFS/IndexedDB
   under the allocation cap, prune block bodies past a keep-window.
   Gate: WASM probe passes (PS browser may fail this — then it stays
   watch-only, honestly labelled).
2. **Block source**: outbound WebSocket to gateway/seed relay (browsers
   cannot accept inbound P2P or raw TCP 19333). Multiple relays +
   header cross-check so one gateway is not trusted blindly; finality
   checkpoints if Guardians gadget activates.
3. **Storage engine**: OPFS preferred (file-like, quota-visible),
   IndexedDB fallback; allocation cap enforced with prune-before-write;
   persistent-storage request on first sync; eviction = resync, never
   fund loss (keys are in the vault, chain data is re-downloadable).
4. **Background reality**: sync/mining only while the page is open.
   Idle-lock keeps it running; console sleep/browser close pauses it.
   Say so in UI; do not claim 24/7 node uptime from a browser tab.
5. **Native app track** (separate decision): Sony/Microsoft dev accounts,
   concept approval, store cert, background-task + storage entitlement
   negotiation. Only this track can offer true user-allocated console
   drive space + always-on full node.

## Safety / honesty rules kept
- Testnet only; allocation never touches keys/seed; chain data is public
  and re-downloadable, eviction cannot lose funds.
- No fake hashrate, no fake "full node" label, no invented quota.
- Mining stays opt-in, payout locked while idle-locked (unchanged).
- Mainnet NO-GO unchanged; outside audit + custody gates still stand.
