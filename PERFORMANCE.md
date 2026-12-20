# Measurements
Intel Core i5-12400F, Node 26.14.0. Chromium WebGL2 via ANGLE Vulkan SwiftShader software rasterization, device scale 1. High preset, default shadows. Production preview on loopback, single page. Pass 3 used 2.6-second requestAnimationFrame samples after startup. 1366×768 lobby 13.25 FPS, 1280×720 Cube Chase 6.34 FPS. The preceding match sample was 10.34 FPS. CPU rendering is highly variable. No native GPU, phone, 60 Hz or 120 Hz certification. Portrait captures use browser emulation.
A separate isolated plaza render with Rapi measured 14 calls, 63,196 triangles and eight textures. Initial geometry-only arena checks measured 5–6 calls and 10,572–23,260 triangles before scenery and actors. See [simulation](docs/simulation.md) for CPU tick costs and [multiplayer](MULTIPLAYER.md) for traffic.
Vite lazy-loads field rendering and solo simulation. About 763 MiB on disk is mostly character packs. Character packs and environment files are cached on demand by content revision. Late-bound actors share decoded clips and meshes. Static surfaces use instancing, city LOD and texture atlases. A large main chunk remains. Run dev with ?profile to see current render counters.

## Rewrite checks
The spawn capture at 960 × 540 recorded 134 draw calls and 262,864 triangles
for Nino and 32 calls and 158,342 triangles for Coin, including the harness's
second render. These diagnostics match the initial capture. They are sensitive
to asynchronous artwork loading. Actual device benchmarks remain outstanding.
Decals share one instance buffer per match with 64 or 160 slots and expire
after 45 seconds. Three light slots serve one local and two remote flashes.

The solo development panel samples elapsed frame time and reports geometry,
texture and render counters every 200 ms. The renderer accumulates world and
viewmodel passes for the frame. See [practice controls](CONTRIBUTING.md).

The 43-room diagnostic sweep uses 384 × 216 software WebGL, quality 2 and
shadows off. Across the four eye-level views per room, peak world-pass counts
were 222 calls and 422,595 triangles on Nino Theater, and 51 calls and
279,971 triangles on Coin Rush. Maxima need not occur together. The sweep
excludes the foreground weapon and cannot establish phone frame rates.
The two-channel deck mask costs 512 KiB of texel data per active Zombies
field. No additional shadow pass is required.

## Nino Theater bake and visibility

Compared with cce0700, the uncompressed HTTP payload for `kino.glb` fell
**78.6%**, from **21,365,700 to 4,573,432 bytes**. The model went from
877,114 to 672,792 vertices and 440,552 to 334,184 triangles. The separate
baked light texture went from 847,224 to 824,852 bytes.

The Blender pass targeted repeated seat bevels (39,680 → 17,920 triangles),
the lobby's rails, lamps and mouldings (93,425 → 67,993), backstage wiring
and fittings (Stage 23,992 → 13,176), and distant street detail
(25,308 → 20,500). The teleporter rings on StagePad went from 14,792 to
10,040 triangles for the assembly. Curtain folds and lettering retain their
source resolution. All geometric reductions precede light tracing. The bake
splits static faces into 6–8 m batches, retaining their per-corner UVs and
colors. A batch can be skipped when its entire box projects behind a solid
wall face. Moving assemblies retain their own pivots.

### Matched frame measurements

Chromium SwiftShader, 1366 × 768, High, shadows enabled. The deterministic
`?profile` harness samples the same renderer.info counters as the overlay,
reset once before the world and weapon passes. One infected c011_00 actor
stands 3 m ahead. Poses use floor 0 and angles in radians.

| View (x, z, yaw, pitch) | Triangles before | Triangles after | Draws before → after | Mean absolute RGB difference / 255 |
| --- | ---: | ---: | ---: | ---: |
| Lobby, power off (0, 22.32, 0, 0.155) | 138,579 | 73,957 | 73 → 99 | 1.21 |
| Auditorium, powered (0, 7.5, 0, 0.17) | 344,652 | 124,571 | 76 → 122 | 0.65 |
| Stage, powered (8, −21, −1.98, 0.08) | 355,170 | 184,281 | 125 → 207 | 0.86 |

[Matched lighting captures](docs/maps/nino-theater/profile/comparison.jpg)
show the same pools of light, lit signs and shadows. Small differences are
visible on fine trim. More batches increase draw calls, so the triangle
reduction alone does not establish an FPS improvement.

The [budget sweep](docs/maps/nino-theater/profile/budget.json) covers 824
powered views at eight headings each from 50 room cameras, all four spawn
points and 49 stations. Peak submission was **212,534 triangles** at the
stage power switch (0, −24), yaw π. The sweep uses the same actor and
weapon at 256 × 144 with rasterizer discard for counting. It measures
submitted triangles only. Larger hordes and other aspect ratios can exceed
these samples.

### Reproduction

Run `tools/kino/build.sh` for a full Blender build or add `--export-only`
to bake the checked-in scene. Both paths use glTF Transform 4.5.1 meshopt
with 16-bit positions and UVs and 8-bit colors. The first npx run needs
registry access. Use separate runs for captures and the budget assertion.

```sh
KINO_OUTPUT=.cache/kino-profile node tools/kino/check.mjs profile
KINO_OUTPUT=.cache/kino-profile node tools/kino/check.mjs budget
```

## Mobile environment textures

Vite emits ten half-resolution WebP variants in dist/environment before the
service worker hashes the build. The selection rule is either dimension over
1024 px, rounded to the nearest pixel after halving. This bake's lightmap is
2048 × 4000, reduced to 1024 × 2000. The surface atlas goes from 3072² to
1536² and the industry and wear atlases from 2048² to 1024². The 768² patina
stays at its original size. The development server generates variants on demand.

Nino and Coin Rush select these files for touch, coarse pointers or Low
quality. Coin Rush also uses its existing Low atlas dimensions for bills
and printing on touch devices. Full and mobile files have independent URLs
and stay in the on-demand cache.

| Map and test | Set | Renderer textures | Estimated map MiB |
| --- | --- | ---: | ---: |
| [Nino desktop High](docs/maps/nino-theater/texture-profile/desktop.png) | Full | 44 | 149.9 |
| [Nino touch High](docs/maps/nino-theater/texture-profile/phone.png) | Half | 44 | 41.2 |
| [Nino desktop Low](docs/maps/nino-theater/texture-profile/low.png) | Half | 44 | 41.2 |
| [Coin Rush touch High](docs/maps/coin-rush/texture-profile/coin-phone.png) | Half | 19 | 46.7 |

At spawn, Nino saves an estimated 108.7 MiB (72.5%). The development
`?profile` display reports renderer.info.memory.textures for the renderer
and estimates RGBA8 memory for the map's owned texture set, including
generated atlases and the projector. It sums mip levels only where enabled.
Characters, other renderer resources, driver overhead and decoded CPU images
are outside that estimate. These are Chromium SwiftShader samples at 844 × 390
and 65% render scale with touch emulation. Physical iOS Safari memory and
tab survival remain unverified. See the [raw profile readings](docs/maps/nino-theater/texture-profile/profile.log.txt).

Run `npm run test:textures` to exercise the four configurations, inspect the
requested files and capture the overlay. The production cache test in
`npm run verify` checks variant dimensions against all source images.

## Gameplay profiler

Add `?perf` to the site URL before starting a match. It works in production
and development. The client fetches and initializes the profiler only when
the flag is present. The overlay refreshes twice a second and averages two
seconds of gameplay. **COPY** and `window.perf.report()` return the last
ten seconds of gameplay as plain text, with p50, p95 and worst for each
bucket and device, GPU and build details. Paused, loading, hidden and menu
frames are outside the sample. A frame interval over 500 ms clears the
rolling window.

| Bucket | Measurement |
| --- | --- |
| Frame | Time between consecutive stage animation callbacks |
| Sim | Fixed-step update loop, with event time subtracted |
| Events | Match event effects and audio |
| Net | Online input and snapshot sampling |
| Draw | CPU time for scene updates and both renderer passes |
| UI | Synchronous React render and commit for the scheduled HUD update |
| GPU | Asynchronous WebGL timer spanning shadows, main camera and viewmodel |
| Idle | Time left after subtracting the measured CPU buckets from frame time |

The UI measurement includes a synchronous React commit at the scheduled
65 ms HUD update so render work is counted. GPU time can overlap CPU time.
The GPU query pool has four slots. Missing, disjoint and unavailable GPU
readings are omitted from aggregates. On iOS Safari, expect GPU to read
`n/a`. The draw counters accumulate both render passes, including shadows
when enabled. The DPR shown in the resolution product is capped at two.

### Reading a capture

- **GPU ≈ frame** suggests pixel throughput or expensive shaders. Lower the
  resolution or use lighter materials.
- **Draw high, GPU low** suggests CPU submission overhead. Inspect draw
  calls and consider merging static meshes or instancing repeated parts.
- **Sim high or steps/frame repeatedly above one** means simulation
  catch-up. Inspect horde AI and collision costs alongside FPS.
- **UI high** points to HUD React render or commit work.
- **Idle high with GPU n/a** on iPhone can indicate a GPU bottleneck. Drop
  resolution and repeat the same view. An FPS increase supports that
  diagnosis. A display frame cap, browser scheduling and untimed work can
  also contribute to idle.

### Fixed benchmark

Open `https://br.wolfies.org/?perf&bench` after deploying a build with the
profiler. Use landscape and keep the tab visible throughout. The benchmark
automatically plays every distinct map using seed 234657, Normal difficulty,
one invincible human, and fixed bot rosters. Zombies starts at round 10 with
24 live zombies. The human never fires. Camera movement and look are driven
by simulation ticks. Low uses a fixed resolution preference of 0.68 with
shadows and adaptive scaling disabled. The benchmark uses temporary settings
and restores the previous settings on exit without recording profile changes
or match rewards.

Each map has eight seconds of warm-up and 30 seconds of measured gameplay.
Load stalls and hidden intervals do not contribute to those windows. The
first map repeats at the end, and a rise of more than 10% in its mean frame
time triggers a thermal throttling warning. The full run takes about six
minutes plus loading. **COPY** exports all rows and the device header. FPS
is the reciprocal of mean frame time, and percentiles use nearest rank.

#### Production phone runs

| Required run | Device and build | Results |
| --- | --- | --- |
| Mid-range Android | Physical device unavailable | Unmeasured |
| iPhone | Physical device unavailable | Unmeasured |

#### Production desktop benchmark

Completed on Chromium 152 for Linux with an AMD Radeon RX 9060 XT, a 1280 × 800
viewport, and an 870 × 544 canvas. Production served build
`6c59bc48-5693-4d27-bb1e-65aaf390fb08`. The deployed profiler reported the source
commit as `unknown`.

| Map | FPS | Frame mean / p50 / p95 / p99 / worst (ms) | Steps/frame | Sim | Events | Net | Draw | UI | GPU | Idle | Calls | Triangles |
| --- | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Coin Rush | 239.38 | 4.18/4.20/4.30/4.40/13.80 | 0.25 | 0.02 | 0.00 | 0.00 | 2.33 | 0.03 | 0.26 | 1.79 | 50.89 | 92191.72 |
| Nino Theater | 239.83 | 4.17/4.20/4.30/4.50/7.80 | 0.25 | 0.03 | 0.00 | 0.00 | 2.71 | 0.03 | 0.22 | 1.39 | 96.62 | 83457.43 |
| Relay Yard 07 | 239.60 | 4.17/4.20/4.30/4.30/15.40 | 0.25 | 0.01 | 0.00 | 0.00 | 0.53 | 0.02 | 0.08 | 3.61 | 22.56 | 32994.71 |
| Lost Sector X | 239.68 | 4.17/4.20/4.30/4.30/13.90 | 0.25 | 0.01 | 0.00 | 0.00 | 0.53 | 0.01 | 0.07 | 3.62 | 19.93 | 26272.59 |
| Tetra Dome | 239.59 | 4.17/4.20/4.40/5.30/21.10 | 0.25 | 0.01 | 0.00 | 0.00 | 0.47 | 0.01 | 0.08 | 3.68 | 22.85 | 28415.88 |
| Ark Plaza | 239.86 | 4.17/4.20/4.30/4.30/13.70 | 0.25 | 0.01 | 0.00 | 0.00 | 0.44 | 0.01 | 0.09 | 3.70 | 10.05 | 25664.34 |
| Missilis Lab | 239.48 | 4.18/4.20/4.30/4.90/16.50 | 0.25 | 0.01 | 0.00 | 0.00 | 0.43 | 0.01 | 0.09 | 3.72 | 10.83 | 22993.91 |
| The Surface | 239.96 | 4.17/4.20/4.40/4.60/7.00 | 0.25 | 0.07 | 0.00 | 0.00 | 0.70 | 0.01 | 0.10 | 3.39 | 34.44 | 101614.31 |
| Coin Rush (repeat) | 239.33 | 4.18/4.20/4.30/5.00/21.10 | 0.25 | 0.02 | 0.00 | 0.00 | 2.70 | 0.03 | 0.25 | 1.42 | 50.81 | 91991.62 |

The run stayed near the browser's 240 FPS ceiling. Nino Theater had the
highest mean CPU draw time at 2.71 ms. The Coin Rush repeat showed a 0.0% change
in mean frame time and raised no thermal warning.

### Draw budget

Every sampled Low view must submit **at most 500 calls and 230,000
triangles**, measured at 844 × 390 CSS pixels with device DPR 2 and Low's
0.68 scale. Run `node tools/check.mjs --budget`. The standalone check runs
against a temporary Vite development server and exits with status 1 if a
view exceeds either limit. It renders eight headings at each configured
spawn and station, including alternate station anchors, Strike sites and
seeded Royale landings. Zombies doors are open to expose longer views.
The sweep counts the world and viewmodel submissions with rasterizer discard
enabled. This measures submission counts on the configured views.

| Map | Views | Peak calls | Peak triangles | Peak triangle view (x, z, deck, heading) |
| --- | ---: | ---: | ---: | --- |
| Coin Rush | 1,512 | 60 | **325,400** | Jackpot (0, −31, 6, 180°) |
| Nino Theater | 528 | 246 | 221,837 | AR (8.45, −24.35, 0, 180°) |
| Relay Yard 07 | 48 | 23 | 34,165 | Spawn 2 (27, −7, 0, 90°) |
| Lost Sector X | 48 | 24 | 29,341 | Spawn 2 (27, −7, 0, 90°) |
| Tetra Dome | 48 | 24 | 29,341 | Spawn 2 (27, −7, 0, 90°) |
| Ark Plaza | 64 | 31 | 37,826 | Spawn 1 (−27, −7, 0, 135°) |
| Missilis Lab | 64 | 32 | 36,618 | Spawn 1 (−27, −7, 0, 135°) |
| The Surface | 800 | 96 | 211,553 | Landing 57 (17.25, 4.5, 0, 45°) |

The sweep currently fails on Coin Rush. The CLI reports the worst position
and heading for both calls and triangles independently.
