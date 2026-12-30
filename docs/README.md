# Documentation Registry

Every top-level document in `docs/` is registered below. One fact lives in one file; link rather than copy.

## Registry

| File | Contains | Must NOT contain | Load when |
| --- | --- | --- | --- |
| [ARCH_client-and-simulation.md](ARCH_client-and-simulation.md) | Client/canvas/sim boundaries, lighting & impact placement, character rigs and dance import pipeline | Gameplay tuning tables, host deploy steps, open TODOs | Changing simulation architecture, rendering, rigs or emotes |
| [ARCH_networking.md](ARCH_networking.md) | WebSocket rooms, protocol snapshots, client prediction/playback, social relationships | Simulation combat math, Vite/Docker hosting headers | Touching `apps/server/` or `packages/networking/` |
| [LOGIC_zombies.md](LOGIC_zombies.md) | Current Zombies gameplay rules: waves, HP/pace curves, weapons, bash, headshots, barricades, revives, maps | Historical diaries, future plans, rendering shader details | Changing Zombies rules, balance, weapons or stations |
| [LOGIC_survival.md](LOGIC_survival.md) | Rapture Survival rules: run clock, raptures, weapons, upgrades, controls | Map build steps, asset packing commands | Changing Survival rules, balance or HUD |
| [STANDARDS_performance.md](STANDARDS_performance.md) | Performance budgets, `?perf` profiler, `?perf&bench`, draw budget sweep, texture & bake metrics | Gameplay mechanics, hosting headers | Touching maps, textures, shaders, HUD render loops or perf |
| [STANDARDS_art-and-assets.md](STANDARDS_art-and-assets.md) | Visual direction, Zombies key art export commands, audio sample specs, asset inventory | Simulation rules, deployment steps | Updating artwork, audio samples or character/map assets |
| [GUIDE_development.md](GUIDE_development.md) | Content generator (`npm run generate`), adding weapons/maps, solo practice (`/?debug`), character updates | Deployment headers, full test runner architecture | Adding new content, using practice mode or updating characters |
| [GUIDE_testing.md](GUIDE_testing.md) | Test commands, route/presentation checks, room tour, browser verification details | Feature plans, performance reading guide | Running, debugging or adding tests |
| [GUIDE_hosting.md](GUIDE_hosting.md) | Local dev/preview setup, Docker/CDN headers, service worker contract, deployment checks | Gameplay rules, test runner internals | Deploying, debugging caching or editing `tools/cache.mjs` |
| [TODO.md](TODO.md) | Open work only (one line per item) | Completed items, diaries, behaviour specs | Picking up or closing planned work |

## Quick task lookup

| Task | Read |
| --- | --- |
| Zombies rules, weapons, perks, revives, bash | [LOGIC_zombies.md](LOGIC_zombies.md) |
| Rapture Survival rules, waves, upgrades | [LOGIC_survival.md](LOGIC_survival.md), [mega-city specification](maps/mega-city/specification.md) |
| Map edits or new maps | [skills/map-making-guide.md](skills/map-making-guide.md), [STANDARDS_performance.md](STANDARDS_performance.md), `docs/maps/<map>/specification.md` |
| Online co-op, rooms, protocol, prediction | [ARCH_networking.md](ARCH_networking.md) |
| Rendering, decals, muzzle lights, character rigs, emotes | [ARCH_client-and-simulation.md](ARCH_client-and-simulation.md) |
| Performance profiling, draw budgets, mobile textures | [STANDARDS_performance.md](STANDARDS_performance.md) |
| Running tests, practice mode, adding content | [GUIDE_development.md](GUIDE_development.md), [GUIDE_testing.md](GUIDE_testing.md) |
| Hosting, service worker, release checks | [GUIDE_hosting.md](GUIDE_hosting.md) |

## Living docs rules
1. Docs describe only what the code does **now**. Plans go in [TODO.md](TODO.md); player-facing history goes in [CHANGELOG.md](../CHANGELOG.md).
2. Update the owning doc in the same change as code behaviour.
3. Delete [TODO.md](TODO.md) items when finished and document the shipped behaviour in the owning doc.
4. Cite code by file path and symbol name, never line numbers.
5. Mark deliberate invariants with `> STUBBORN_FACT:` so future sessions do not accidentally undo them.
6. Run `npm run check:docs` after any documentation edit.
