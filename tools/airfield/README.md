# Airfield Gate 01

Select **Zombies → Airfield Gate 01**. The starting camera faces across the damaged shutter onto a moonlit apron. The 44 × 26 m play area fits an 18 × 26 m hangar, the larger outdoor apron and two linked utility rooms. The central route is open from wave one. Each 1,000-point shutter adds a room, supplies and another breach. The five entrances are placed to pressure both the indoor starting position and the routes around the wreck. The original enclosed Airfield layout is available as Nacht der Untoten.

## Work on the source

Open [Airfield-Gate-01.blend](../../artifacts/airfield/Airfield-Gate-01.blend) in Blender 5.3. Use F12 for the Cycles camera view. Lettering, editable assemblies, bevels, lighting and the aircraft parts are in the source. The font is packed. The Studio collection contains only presentation elements. Runtime Three.js supplies its own sky, lights, contact shading, weathering, reflection, smoke and embers. Movable window boards and the other interactive stations come from the game.

To export manual edits, save the Blender file and run the following from the repository root. This replaces only the runtime GLB.

```sh
blender -b artifacts/airfield/Airfield-Gate-01.blend --python-exit-code 1 -P tools/airfield/build.py -- --export-only
```

Keep Gate1, Gate2, Roof and Studio as separate collections. Keep the Survivor camera and assign a Principled material to each new mesh. The exporter bakes evaluated geometry into world space and merges it by material and collection role. Objects use Blender +X toward the runway, −Y to the right and +Z up. The simulation uses x and z for the horizontal coordinates. Update [airfield.json](../../packages/simulation/airfield.json) when moving solid props or stations. Its rows use x, z, width, depth, height for boxes. The aircraft has eight overlapping or adjacent collision boxes. The catwalk, engines and cable runs are overhead scenery. All walkable routes stay at ground level.

## Regenerate from Python

The following command **replaces both the editable source and the runtime GLB**. Save any manual edits separately first. Blender uses the installed DejaVu Sans Condensed Bold font when available.

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/airfield/build.py
```

## Verify

Run `npm test` for navigation, gate synchronization, cover, co-op and asset checks. Run `npm run build` to refresh the precache after exporting. The game loads the mesh only when this map is created. The offline installer caches the GLB with the other environment assets.

Run `node tools/airfield/check.mjs` with Chromium at /usr/bin/chromium to capture seven deterministic Field views in [artifacts/airfield](../../artifacts/airfield). These include both sides of the breach, the wreck, the closed and opened first gate, high quality spawn, and low quality at a narrow landscape viewport. The clean views redraw the scene without the local viewmodel. The separate game.jpg and outside.jpg are production screenshots taken after reloading offline. The Cycles render is blender.png.
