# Ruined Mega-City · Rapture Survival

Three NIKKE campaign maps joined into one walkable city for the solo Survival mode.

![Built plan](built-plan.webp)

Green is walkable, red is solid and amber is too tight for the largest rapture. The cyan ring is the start. The grid is 20 m in game coordinates.

## Decisions
- The delegated brief ordered this build and left the choice of zones open. **The layout has not had the separate plan approval that the map guide asks for.** Review the built plan before treating it as final.
- Chatterbox and Black Smith need wide turns, so walkable ground keeps 1.35 m of clearance (`CLEAR`) and passages narrower than that are closed.
- Buildings stay full height for the skyline. The camera view cuts them open instead (see Rendering).

## Zones
| Zone | Source | Placement in source units | What it adds |
| --- | --- | --- | --- |
| Crystal District and Harbor | `fcbg_cityforestcrystal_001` | (0, 0) | Main loop road, crystal blocks, plaza, docks and ships |
| Ring Road | `fcbg_cityforest_003` | (-103, 14.7) | Western roundabout and park |
| Crash Site | `fcbg_cityforest_000` | (-85, -54), turned 90° | Wrecks and the south-west link back to the Harbor |

One source unit is 1.8 m. Game x is `(sx + 34) * 1.8` and game z is `-(sy + 8) * 1.8`. The start is (-10.8, -17.1).

## Build
`bash tools/survival/build.sh` rebuilds everything from `artifacts/nikke-extract` in about 14 seconds:
1. `tools/survival/build.py` stitches, flattens, crops and dresses the zones, then groups them into 27 m chunks per texture.
2. The same mesh is rasterised to a 0.5 m mask. Anything solid between 0.3 m and 1.9 m blocks. Grass, leaves, signs, cans and props under 1 m do not (`SOFT`).
3. `tools/survival/audit.py` fails the build if the walkable area splits or keeps a dead end more than 14 m deep.
4. `@gltf-transform/cli` packs the mesh. The mask becomes `packages/simulation/survival-map.json`.

`PASSES` clears wrecks from link roads, `PIERS` and `CRYSTALS` close edges, and `SEAMS` plants brush over texture cuts where grounds meet. Some straight cuts still show between brush clumps. `python3 tools/survival/overlay.py` redraws the plan above.

## Collision
`packages/simulation/survival-map.ts` turns the mask into an exact distance field. `clearance`, `slide`, `clearLine` and the horde travel field all read it, so movement, shots and pathing agree with the rendered mesh.

## Rendering
`survivalScene` (`packages/arena/survival/index.ts`) loads the city, shares one texture between ground, prop and leaf materials, and adds street grain. For each pixel of a structure above 2.4 m, the shader finds the street behind it and dissolves the pixel if that street is near the survivor.

## Measured
| Check | Result | Budget |
| --- | ---: | ---: |
| `public/environment/megacity.glb` | 3.72 MB | 8 MB |
| City triangles, chunks | 129,215 in 542 | – |
| Map textures, phone | 52.0 MiB | 64 MiB |
| Walkable area | 46,742 m², one component, no dead ends | – |
| Worst draws, Low 844×390 | 56 | 500 |
| Worst triangles, Low 844×390 | 221,655 | 230,000 |

The sweep visits 307 streets with 140 striders, two elites and Chatterbox all in view ([budget data](budget.json)). Run `node tools/survival/shots.mjs` to repeat it and the captures below. Physical phones are not measured.

[City](tour/city.webp) · [skyline](tour/skyline.webp) · [blade and aura](tour/swarm.webp) · [missiles and thunder](tour/storm.webp) · [Chatterbox](tour/boss.webp) · [level-up](tour/levelup.webp) · [phone](tour/phone.webp) · [phone level-up](tour/phone-levelup.webp) · [phone pause](tour/phone-pause.webp) · [phone result](tour/phone-over.webp)
