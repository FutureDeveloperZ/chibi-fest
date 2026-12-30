# Performance Standards and Benchmarks

## Hard budgets

| Metric | Target | Enforcement / Check |
| --- | --- | --- |
| Per-view draw calls (Low, phone 844×390 DPR 2 × 0.68) | `≤ 500` calls | `node tools/check.mjs --budget` (`tools/testing/render-budget.ts`) |
| Per-view submitted triangles (Low, phone) | `≤ 230,000` tris | `node tools/check.mjs --budget` |
| Map download payload (compressed) | `≤ 8 MB` per map | `public/environment/kino.glb` (`4.4 MB` via `tools/kino/build.sh`), `public/environment/overpass.glb` (`1.90 MB` via `tools/duel/build.sh`), `public/environment/megacity.glb` (`3.72 MB` via `tools/survival/build.sh`) |
| Phone map texture RGBA8 estimate | `≤ 64 MiB` per map | `npm run test:textures` (`tools/testing/texture-profile.mjs`) |
| Mid-range phone frame time (p95) | `≤ 33 ms` | `?perf&bench` on physical devices (pending) |
| Simulation tick cost | `< 16.67 ms` (60 Hz) | `npm run test:stress` (`SIM_BUDGET_MS`) |

## Gameplay profiler (`?perf`)
Add `?perf` to the URL before starting a match in dev or production. `packages/engine/perf.ts` (`Perf`) loads lazily only when `?perf` is set and has zero cost when off. The overlay refreshes twice a second over a 2 s rolling window, excluding menus, pause, loading and hidden tabs (intervals > 500 ms reset the window). **COPY** and `window.perf.report()` output the last 10 s (p50/p95/worst per bucket + device/GPU/build header).

| Bucket | Measurement |
| --- | --- |
| `frame` | Time between consecutive `Stage` animation callbacks |
| `sim` | Fixed-step `step` loop (excluding event handling) + steps/frame |
| `events` | Match event VFX and audio dispatch |
| `net` | Online input send and snapshot sampling |
| `draw` | CPU time for scene update and both render passes (world + viewmodel) |
| `ui` | Synchronous React HUD commit (`flushSync` every 65 ms) |
| `gpu` | WebGL2 `EXT_disjoint_timer_query_webgl2` (4-slot pool; `n/a` on iOS Safari) |
| `idle` | Remaining frame time after measured CPU buckets |

### Reading a capture
- **GPU ≈ frame** → pixel fill or shader bound → lower resolution or lighten materials.
- **draw high, GPU low** → CPU submission bound → merge static meshes or instance repeated geometry.
- **sim high or steps/frame > 1** → CPU catch-up spiral → inspect horde AI or collision cost.
- **ui high** → React HUD re-render overhead.
- **idle high with GPU `n/a` (iPhone)** → likely GPU-bound; drop resolution and re-test to confirm.

## Fixed benchmark (`?perf&bench`)
Open `https://br.wolfies.org/?perf&bench` in landscape (`apps/client/features/dev/benchmark.tsx`, `apps/client/features/dev/benchmark-scenarios.ts`). It runs every Zombies map at Low (`resolution: 0.68`, shadows off, adaptive off), seed `234657`, round 10 with 24 active zombies, invincible non-firing survivor, tick-driven camera walk, 8 s warm-up + 30 s measured, then repeats the first map to detect thermal throttling (> 10% mean frame slowdown). Temporary settings are restored on exit.

### Production phone runs
| Device | Status |
| --- | --- |
| Mid-range Android | Unmeasured (physical device needed) |
| iPhone | Unmeasured (physical device needed) |

### Production desktop reference
Chromium 152 Linux, AMD Radeon RX 9060 XT, 1280×800 viewport (870×544 canvas), build `6c59bc48-5693-4d27-bb1e-65aaf390fb08`:

| Map | FPS | Frame mean / p50 / p95 / p99 / worst (ms) | Sim | Draw | UI | GPU | Calls | Triangles |
| --- | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Coin Rush | 239.38 | 4.18/4.20/4.30/4.40/13.80 | 0.02 | 2.33 | 0.03 | 0.26 | 50.89 | 92,192 |
| Nino Theater | 239.83 | 4.17/4.20/4.30/4.50/7.80 | 0.03 | 2.71 | 0.03 | 0.22 | 96.62 | 83,457 |
| Coin Rush (repeat) | 239.33 | 4.18/4.20/4.30/5.00/21.10 | 0.02 | 2.70 | 0.03 | 0.25 | 50.81 | 91,992 |

## Current draw budget sweep (`node tools/check.mjs --budget`)
Measured at 844×390 DPR 2 × 0.68 scale with doors open, 8 headings per spawn and station:

| Map | Views | Peak calls | Peak triangles | Worst triangle view | Status |
| --- | ---: | ---: | ---: | --- | --- |
| Nino Theater | 528 | 246 | 221,720 | AR (`8.45, -24.35, deck 0, 180°`) | Pass |
| Coin Rush | 1,512 | 53 | 166,447 | Solar Spin (`0, 8.63, deck 0, 0°`) | Pass |
| Reclamation Overpass (1v1 Duel) | 16 | 13 | 109,554 | spawn 1 (`-18.2, 0, deck 0, 45°`) | Pass |

Rapture Survival has its own sweep (`node tools/survival/shots.mjs budget-0 budget-1 budget-2 budget-3`). With a full horde in view at 307 streets of the Ruined Mega-City it peaks at `56` calls and `221,655` triangles ([budget data](maps/mega-city/budget.json)). `createHorde` (`packages/engine/survival/horde.ts`) samples each rapture's clips into a bone texture and draws every rapture of a kind in one instanced call. `createEffects` (`packages/engine/survival/effects.ts`) draws all sprites, shadows, telegraphs and shots in one more. The horde cap in `survivalRules` protects the triangle budget. `?perf&bench` does not cover this mode.

The High 14-view Overpass photo sweep (`npx tsx tools/duel/check.mjs`, recorded in [budget.json](maps/reclamation-overpass/budget.json)) peaks at `16` draw calls and `217,608` triangles with shadows, reflections, sky dome, dust motes and fissure grass enabled (`public/environment/overpass.glb` `1.90 MB`).

Coin Rush uses per-primitive 14 m spatial bucketing (`toolkit` in `packages/arena/coin/kit.ts`), portal-scoped inter-floor culling (`coinScene` in `packages/arena/coin/index.ts`), and reduced curved-primitive segment counts on Low (`quality === 1`), cutting peak Low view triangles by 48.8% (`325,400 → 166,447`) and peak calls (`60 → 53`).

## Nino Theater bake and mobile textures
- `tools/kino/build.sh` exports from `artifacts/kino/Kino.blend`, bakes lighting via `tools/lighting/bake.py`, and packs `public/environment/kino.glb` with `@gltf-transform/cli` meshopt + 16-bit positions/UVs + 8-bit colors (`21.4 MB → 4.4 MB`, `440,552 → 334,184` triangles; peak powered sweep `212,534` triangles). See [matched comparison](maps/nino-theater/profile/comparison.jpg) and [budget data](maps/nino-theater/profile/budget.json).
- First-launch phone defaults (`deviceDefaults` in `packages/progression/index.ts`): touch/coarse-pointer devices default to Low (`quality: 1`, `resolution: 0.68`, `shadows: false`, `adaptive: true`) while preserving saved player preferences once stored.
- Vite emits half-resolution `-m.webp` variants in `dist/environment/` for every image with width or height > 1024 px (`packages/arena/texture-set.ts` `halfTextures`). Touch devices, coarse pointers and Low quality use the half set:
  - Nino Theater: `150.6 MiB` (Full, 46 textures) → `41.9 MiB` (Half, 46 textures).
  - Coin Rush: `47.3 MiB` (Half; 26 textures).
  - Reclamation Overpass: `146.2 MiB` (Full, 28 textures) → `41.4 MiB` (Half, 19 textures).
  - Ruined Mega-City: `52.0 MiB` on every tier (15 textures at 1024 px or below), plus the `survival-vfx.webp` atlas at half size on phones.
