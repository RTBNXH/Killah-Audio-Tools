# KATLAS — design talk (DeWayn + A.I.M. as senior devs "Blockamota & Satoshi Nakamota"), 2026-12-26
> STATUS UPDATE 2026-12-26: this design has since been built and is live on the 8IE8IE Engine portal; see BUILD-LOG.md. The status line below is kept as written at the time of the talk.
STATUS: TALK ONLY — no build authorized yet.
- Name LOCKED by DeWayn 2026-12-26: **KATLAS**. Parcels are **Plots**.
- Universe: 100,000,000 Plots hard cap, numbers 0..99,999,999; number = coordinate on 10,000 x 10,000 grid (X = n % 10000, Y = n / 10000).
- Claiming model (proposed, mirrors .kat domains): inscription claim, first confirmed wins, indexer-enforced, cap invalid beyond 100M; Plot is a UTXO asset (transferable/sellable).
- Metaverse: voxel Minecraft/Roblox-style worlds per Plot, browser (Babylon), builds inscribed as voxel data versions (like .kat sites), multiplayer presence later via gateway.
- Unlock model LOCKED by DeWayn 2026-12-26: HYBRID — genesis district = center 10,000 Plots (100x100 downtown) open at launch; then 100 Plots/block unlocking in expanding rings from center; full unlock ~block 999,900 (~4.5 yrs at ~146s/block). Anti-grab: one Plot per claim inscription + network fee.
- Plot size LOCKED by DeWayn 2026-12-26: 32x32 blocks footprint, build height 64. Builds stored as sparse block-change sets, 65,000-byte inscription cap (same as .kat sites).
- Claim fee LOCKED by DeWayn 2026-12-26: 1 KAT per Plot (+ inscription 0.05 KAT/KB + network). Scarcity note: 100M Plots x 1 KAT > total KAT supply (~21M) — whole map can never be bought outright.
- Build publish: standard inscription cost only, no extra protocol fee (senior recommendation, stated in talk).
- ALL CORE LOCKS DONE 2026-12-26. Build NOT yet authorized — DeWayn said talk before build. Phase plan (proposed): P1 indexer claims + grid registry (testnet), P2 portal KATLAS tab with 2D map + claim flow, P3 voxel viewer (Babylon) per-Plot, P4 build editor + publish inscription, P5 multiplayer presence via gateway.

## ADDENDUM 2026-12-26 10:09-10:11 ET — world-building + characters talk (DeWayn)
- World building as designed with DeWayn: claim plot (32x32x64) -> voxel build mode (place/break, palette, drafts free/local) -> publish = sparse block-change inscription <=65,000 B (~10-16k placed blocks) -> city renders all published builds; edits = new version inscriptions.
- Characters: generative trait-layer system (body type incl. male/female/variants, skin, hair+color, face, outfit, accessory, aura), >=1M combinations (8 layers x ~10 = ~100M), Generate button = free unlimited rerolls, or manual per-slot pick. Claiming = inscription (first claimed wins the combo); claimed character = your avatar in the city. Game-wave 12 characters = first collectible set.
- DECISION (DeWayn 10:11): characters are VOXEL style, matching the world/renderer. Not 2D layered.
- Multiplayer presence flagged honestly: needs a presence channel via gateway (touches his no-new-doors rule) — separate design conversation before any build; everything else works without it.
- Status: characters = NEXT build, queued behind the wallet-plots integration (same portal tree). Not yet launched — his word starts it.

## ADDENDUM 2026-12-26 12:38 ET — clothing direction (DeWayn)
Reference sheets supplied: Minecraft item spritesheet + pixel clothing-set sheet (hats/tops/bottoms/shoes + set example). Use as STYLE reference only — original designs, no copied game assets. Four flavor lines for character clothing: (1) RTBNXH/blockchain (KAT gold, runes, waveforms, Guardian motifs; no price/moon/hype graphics), (2) urban hip-hop (oversized hoodies, cargos, snapbacks, high-tops, varsity), (3) rock'n'roll (leather, band tees, ripped jeans, boots), (4) mysterious (hooded cloaks, masks, shadow robes). Coordinated sets + mix-and-match; headwear + footwear become separate layers; old claimed specs must rebuild identical (absent keys = outfit's matching defaults).
