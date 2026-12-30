# Verification and Testing Guide

Use Node 26, `npm ci` and Chromium (`/usr/bin/chromium` by default; override with `CHROMIUM_PATH`).

## Test commands

| Command | Coverage |
| --- | --- |
| `npm test` | Discover and run Node tests in `tests/` and `packages/content/` |
| `npm run test:quick` | Profiles, client controls, map IDs and weapon feedback |
| `npm run test:maps` | Plan snapshots, station walks, breach routes, map and horde tests |
| `npm run test:multiplayer` | Loopback rooms, co-op revives and network playback |
| `node --import tsx tools/party-check.ts` | Two real browser clients join a loopback room (preview on port 5188), down/revive a teammate and verify cleanup |
| `npm run test:textures` | Full vs half environment texture requests and VRAM estimates (desktop + touch) |
| `npm run test:lighting` | Live shader, shadow, fog, HDRI, reflection, tone-mapping, bloom and motion-blur checks across all three maps (`tools/testing/world-graphics.mjs`) |
| `npx tsx tools/duel/check.mjs` | Reclamation Overpass GLB probes (`tools/duel/probes.mjs`), bot routes (`tools/duel/routes.mjs`), built plan and 14-view High photo sweep |
| `node tools/testing/rifle-grid.mjs` | AR running-fire comparison across the roster in Chromium. Add `--video` to record each page with FFmpeg. |
| `npm run test:visual` | Fixed camera spawn, wall, flash and recovery in Chromium |
| `node tools/ui/lobby.mjs` | Lobby bounds at three UI scales, featured map selection, outfits, emotes and desktop and touch menu navigation |
| `node --import tsx tools/ui/squad.ts` | Four-player room and lineup at nine viewport sizes using the production build, including outfit synchronization and guest departure |
| `npm run test:e2e` | Lobby, solo practice, Survival flow (`tools/testing/survival.mjs`), Mystery Box and visual suites |
| `node tools/check.mjs --budget` | Low phone-size draw-call (`≤ 500`) and triangle (`≤ 230k`) sweep |
| `npm run test:stress` | Deterministic 4-player simulations and 5,000 decal contacts |
| `npm run test:coverage` | Node test coverage in the suite log |
| `npm run lint` | Simulation/engine import boundaries, required assets, Biome lint/format (`biome.json`) and doc integrity |
| `npm run lint:fix` | Auto-format, sort imports and apply safe Biome lint fixes across the repo |
| `npm run check:docs` | `docs/` registry, relative links, backticked paths and no line-number citations |
| `node tools/testing/cache.mjs` | Fresh Fast 4G menu, Coin Rush, graphics warnings, refresh prompt and cache migration |
| `npm run verify` | Full Node, plan, format, boundary, doc, typecheck, browser and production build checks |

## Runner behavior and artifacts
- `tools/test-all.mjs` writes TAP logs and JSON summaries under `.cache/rewrite/reports/`, visual captures to `.cache/rewrite/views/`, and failure traces to `.cache/rewrite/`.
- The runner strips database and Discord credentials, starts loopback services and uses isolated temporary browser profiles.
- `TEST_TIMEOUT_MS` configures subprocess timeout (default 180 s; 600 s for `tour`). `SIM_BUDGET_MS` controls the headless 900-tick budget.
- After an approved map layout change, refresh measured snapshots with `node --import tsx tools/testing/plans.ts --write` and inspect the diff.

## Match entry checks
- `tools/testing/lobby.mjs` checks the Discover cards and Duel badge, responsive Locker grid, weapon and HUD settings navigation, match reveal, countdown and HUD entry on both Zombies maps and 1v1 Duel, including replay, restart and pause navigation. `tools/ui/run.mjs` captures the countdown and pause menu. Add `--touch` to exercise the phone layout.

## Route, visual and weapon checks
- `tools/testing/routes.ts` writes per-floor breach density SVGs and timing JSON under `.cache/rewrite/routes/`, verifying zombie chase routes and reversible 0.5 m survivor grid walks with doors open.
- `tools/testing/views.mjs` compares fixed views against saved PNGs (mean absolute RGB error < 7), verifies reduced flash intensity, settled bullet-mark pixel visibility (`≥ 8` changed pixels in 160×160 center crop), production floor-mask intersections and the Sports Book diagonal view.
- `tests/character-visuals.test.ts` loads Rapi's Red Flavor outfit and checks custom emotes preserve lobby idle mesh visibility including hidden props.
- `tools/testing/rifle-grid.js` (`pageGrid`) compares each outfit against a separate runner at the same speed for 72 simulation ticks. Open the generated index page in `artifacts/rifle-grid/` to search the side-by-side sheets. Mark tiles as Odd and filter to compare those outfits together. Hip travel is peak to peak in centimeters. The check also tests barrel direction, muzzle position, gaze and grip where the rig has those joints. Mechanical rigs without the shared chest are marked MECH.
- `npm run test:weapons` covers panel-corner decal bounds, competing surfaces, clock-reset expiry, close-wall muzzle flash placement, PCM clips, Vorbis take headers and repeat prevention.
- `tools/testing/mystery-box.mjs` rolls the Mystery Box on both maps and swings the sword in first and third person, saving frames to `.cache/rewrite/mystery-box`. It checks that every gun loads, the roll ends on its result and all models are freed. Pass `1` or `2` for one map, and set `VIEW_GPU=1` for sharp frames in seconds on a local GPU.

## Room tour (`npm run test:tour`)
Sweeps all 43 rooms (`docs/maps/nino-theater/cameras.json` and `docs/maps/coin-rush/cameras.json`, 4 corner views + 1 overhead anchor + 1 flash per room at 384×216). Outputs land in `.cache/rewrite/tour/` (`report.json` replaces `partial.json` on completion). Reviewed sheets are indexed in [Nino Theater tour](maps/nino-theater/tour.md) and [Coin Rush tour](maps/coin-rush/tour.md).

## Weapon audio
Run `node tools/testing/practice.mjs` for the stereo rocket blast and four simultaneous shooters in Chromium. It compares the attack and decay of the same AR take across five room types and checks a remote shot below the listener. It uses the simulation to time bursts, including MG spin-up, and checks the offline Web Audio output and voice cleanup. For future changes, compare single shots and bursts at matched loudness and test a full match on hardware.

## Dev Gun & Aim Workbench
In development (`npm run dev`), click **Dev Gun Range** above the lobby outfit selector (the crosshair button in portrait) (or open `/?debug`) to launch the `apps/client/features/dev/practice.ts` workbench. Use `Tab`/`F1` to toggle cursor lock, `[` / `]` or the catalog list to live-swap all 15 custom 1:1 NIKKE weapon models, switch Pack-a-Punch tiers `0–3`, toggle God Mode / Infinite Ammo / Freeze AI, and spawn a stationary Target Dummy ahead of the player while inspecting live ADS mode, FOV, and movement speed.
