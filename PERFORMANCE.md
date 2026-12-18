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
