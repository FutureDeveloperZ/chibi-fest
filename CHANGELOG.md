# Changelog

Player-facing milestones and notable updates.

## Unreleased (Incremental Strangler Refactor)

- The Mystery Box now rolls. Pay 950, watch the guns cycle and slow down above the open box, then press Interact to take the result within 10 seconds. Only the player who paid can take it.
- Added Goddeath's sword, a wonder weapon found only in the Mystery Box. Each swing cuts everyone in front of you and throws a red wave that passes through zombies and bursts. With no charge left it still cuts.
- 1v1 Duel no longer ends in one shot. Guns, headshots, gun bash and abilities now have their own damage there, so a full-health player survives any single hit. Gun bash now works for both players.
- Shots no longer vanish at a fixed range in Zombies and 1v1 Duel. Guns reach across the map and lose damage with distance instead: shotguns the most, snipers only a little.
- Added Rapture Survival, a solo ten-minute mode in the Ruined Mega-City. Steer with a thumb or keys, level up from three cards and beat the Blacksmith.
- Running while shooting in Rapture Survival now looks right for every NIKKE. Weapons point at the target, recoil plays on each shot, legs follow your movement when strafing or retreating, and floating weapons such as Little Mermaid's bubbles follow the attack.
- Every gun in Zombies and 1v1 Duel is now a handmade NIKKE weapon. The original models are gone from wall buys, the Mystery Box, bots and old saves, and Settings no longer has a Weapons tab.
- Sniper scopes now magnify 4x and Rapi's ACOG 2.5x, with steadier aim to match. Bullet impacts throw soft dust, sparks and chips instead of flat shards.
- Added heavier AR and MG recordings and room-dependent gunshot echoes on both Zombies maps.
- Focused the codebase on Zombies (Nino Theater and Coin Rush), removing unused arena/strike/royale modes, legacy maps and orphaned assets.
- Consolidated project documentation into a checked `docs/` registry (`npm run check:docs`).
- Modularized client features and 3D match presentation for maintainability.

## 2026-12 — Zombies Foundation & Performance

- Added Soline's handgun sidearm (`HG`) as the Zombies starter weapon with a one-handed pistol pose and development practice bot shortcut (`F10`).
- Added co-op downed state and teammate revives with HUD progress ring, world markers and Quick Revive timing.
- Added gun bash melee (`V` / D-pad down / touch button), classic round health & pace scaling, wave pacing and headshot multipliers.
- Added wall-buy ammo coverage checks across all unlockable zones on Nino Theater and Coin Rush.
- Added `?perf` live frame profiler, `?perf&bench` automated benchmark, and `tools/check.mjs --budget` draw/triangle sweep.
- Compressed Nino Theater (`kino.glb`) with meshopt quantization (21.4 MB → 4.4 MB) and added half-resolution mobile environment textures (`-m.webp`), saving ~108.7 MiB on phones.
- Split service worker storage into shell and on-demand revisioned asset caches so first visits only fetch the menu and played maps.
- Added shared-skeleton character emotes, eight-slot emote wheel, dance import pipeline and networked match emote sync.
- Added darker architectural lighting, wall-clipped muzzle flash lights, deck-masked lighting, surface-aware bullet marks and recorded weapon audio samples.
- Retired Zombies map ID `0` (Airfield) with automatic profile migration to Nino Theater (`1`) while keeping Coin Rush (`2`).
