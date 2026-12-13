# Airfield Gate 01

Select **Zombies → Airfield Gate 01**. Turn around at spawn to find the lift and both inbound loading bays. Watch the lanes through the chain-link fence. Once the infected tear down the planks, hold Interact to rebuild them. The first six planks per wave earn points.

| Ground route | Access | Inside |
| --- | --- | --- |
| Radar | 500 PT | Operations console and server racks |
| Flight Line | 750 PT | Outdoor crash site, containers and two apron breaches |
| Motor Pool | 750 PT | Two baggage tractors and a rear breach |
| Research | 1,000 PT | First north bay and access to Forge |
| Forge | 1,000 PT after Research | Induction chamber and the 3,200 PT Overclock bench |

The freight lift unlock costs **1,250 PT** once per team. Walk up to the panel marked ROOF or B1 and press Interact again to depart. Choose the panel by standing beside it. Living teammates inside the yellow lines travel together. Each call starts one shared 120-second cooldown, measured in simulation time. Solo pause freezes that clock. The two extra floors each have a free, immediate return door marked RETURN / HANGAR. Using it leaves the lift where it parked.

The 60 × 44 m ground footprint includes a 26 × 26 m starting hangar. Two 28 × 26 m decks add the rooftop helipad at +7.4 m and the containment lab at −5 m. Dimensions include obstacles. Ground breaches activate with their corresponding gates. Each upper or lower floor has two approach lanes. Only occupied floors receive new enemies. When everyone leaves a floor, remaining enemies re-enter via occupied lanes with their remaining health.

## Work on the source

Open [Airfield-Gate-01.blend](../../artifacts/airfield/Airfield-Gate-01.blend) in Blender 5.3. Use F12 for the Cycles camera view. Lettering, editable assemblies, bevels, lighting and the aircraft parts are in the source. The font is packed. The Studio collection contains only presentation elements. Runtime Three.js supplies its own sky, lights, contact shading, weathering, reflection, smoke and embers. Supply, Overclock, the cabin, six landing doors and five gates are modeled in Blender. Three.js animates the lift using the shared simulation clock in [lift.ts](../../packages/simulation/lift.ts). The game draws the breakable planks and wall displays.

To export manual edits, save the Blender file and run the following from the repository root. This replaces only the runtime GLB.

```sh
blender -b artifacts/airfield/Airfield-Gate-01.blend --python-exit-code 1 -P tools/airfield/build.py -- --export-only
```

Keep Gate1 through Gate5, Door0L through Door2R, Cabin, Roof, Helideck, Sublevel and Studio as distinct collection prefixes. Author the cabin parked at ground level with all doors closed. Keep the Survivor camera and assign a Principled material to each new mesh. The exporter bakes evaluated geometry into world space and merges it by material and collection role. Objects use Blender +X toward the runway, −Y to the right and +Z up. The simulation uses x and z for the horizontal coordinates. Update [airfield.json](../../packages/simulation/airfield.json) when moving solid props or stations. Its rows use x, z, width, depth, height for boxes. The aircraft has eight overlapping or adjacent collision boxes. The catwalk, engines and cable runs are overhead scenery. Update [decks.json](../../packages/simulation/decks.json) for the helipad and basement. Window rows store x, z, the inward unit vector and a one-based gate number. Zero means available on spawn.

## Regenerate from Python

The following command **replaces both the editable source and the runtime GLB**. Save any manual edits separately first. Blender uses the installed DejaVu Sans Condensed Bold font when available.

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/airfield/build.py
```

## Verify

Run `npm test` for navigation, gate synchronization, cover, co-op and asset checks. Run `npm run build` to refresh the precache after exporting. The game loads the mesh only when this map is created. The offline installer caches the GLB with the other environment assets.

The following checks use Chromium at /usr/bin/chromium. Run them individually from the repository root.

- `node tools/airfield/check.mjs` captures [game views](../../artifacts/airfield) and checks the gate, boarding, cabin and breach states. Pass optional capture names such as `approach boards entry inside`. The clean views redraw the scene without the local viewmodel. The Cycles render is blender.png.
- `node tools/airfield/offline.mjs` tests the production build after disabling the network, including score playback, pause, resume and returning to the lobby.
- `node --import tsx tools/airfield/party.ts` starts a temporary two-client room on port 8787. The fixture seeds points and player positions and drives actual browser inputs for the outdoor unlock, group ride and emergency return.
