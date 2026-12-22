# Changelog

Player-facing milestones and notable updates.

## Unreleased (Incremental Strangler Refactor)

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
