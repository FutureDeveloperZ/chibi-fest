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
