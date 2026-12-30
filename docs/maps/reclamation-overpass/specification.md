# Reclamation Overpass (Surface Sector 01) · 1v1 Duel Specification

> Inspired by *Goddess of Victory: NIKKE* Chapter 1 (*Corruption*) & Reclamation Site 01: an elevated ruined surface highway plaza framed by shattered concrete overpass arches, a fallen Goddess monument at center, Elysion's cyan Forward Post on the west end, and Missilis's amber/violet Salvage Rig on the east end beneath a golden-hour sunset skyline and distant orbital spire.

---

## 1. Engine Facts (Measured from `packages/simulation/`)

| Fact | Value | Source |
| --- | --- | --- |
| Actor collision radius | `0.48 m` | `open` in `packages/simulation/arena.ts` |
| Standing contact height | `1.64 m` | `actorContact` in `packages/simulation/contacts.ts` |
| Standing eye / muzzle height | `1.42 m` | `sight` in `packages/simulation/arena.ts`, `launch` in `packages/simulation/combat.ts` |
| Crouching eye / muzzle height | `0.94 m` (`1.42 - 0.48`) | `launch` in `packages/simulation/combat.ts` |
| Free jump / multi-floor | None (single flat deck `y = 0.0 m`; sprint + crouch cover play) | `move` in `packages/simulation/mobility.ts` |
| Base run speed (AR `move: 1.0`) | `5.6 m/s` | `movement.run` in `packages/simulation/mobility.ts` |
| Sprint speed | `9.6 m/s` (stamina drain `22/s`, `~4.5 s` burst) | `movement.sprint` in `packages/simulation/mobility.ts` |
| Chest-high cover (blocks crouch `0.94 m`, clear over standing eye `1.42 m`) | `1.15 m – 1.30 m` | `sight` compares `coverHeight(s, c) < 1.42` |
| Head-glitch / full standing cover (blocks standing eye `1.42 m`) | `≥ 1.55 m` (`1.55 m – 3.80 m`) | `sight` in `packages/simulation/arena.ts` |
| Target mobile draw budget (Low, 844×390 DPR 2 × 0.68) | `≤ 500` calls, `≤ 230,000` tris (aim: `< 40` calls, `< 45,000` tris) | `docs/STANDARDS_performance.md` |

---

## 2. Layout Source & Plan

- **To-scale top-down plan:** [plan.svg](plan.svg) (Floor `y = 0.0 m`, playable bounds `44 m × 30 m`: `x ∈ [-22, +22]`, `z ∈ [-15, +15]`).
- **Symmetry:** Gameplay cover and spawn distances are mirrored across `x = 0` so neither 1v1 player has a structural advantage (allowed for symmetric competitive duels under Guide Fun Rule #9), while architecture, lighting temperature, signage, and dressing make the **West Half (Elysion Forward Post — cyan/steel)** and **East Half (Missilis Salvage Rig — amber/violet)** and the **North Lane (Collapsed Overpass)** vs **South Lane (Service Plaza)** immediately recognizable at a glance (Guide Fun Rule #4).

---

## 3. Zones & Perimeter (All Numbers in Metres, Floor `y = 0.0`)

| Zone | Extents (`x`, `z`) | Floor | Overhead / Framing | Role |
| --- | --- | --- | --- | --- |
| **Playable Bounds** | `x: -22.0 .. +22.0`, `z: -15.0 .. +15.0` (`44 × 30 m`) | `0.0` | Open dusk sky + broken overpass arches at `y = 5.4..6.8` | Full playable court |
| **West Spawn — Elysion Forward Post** | `x: -22.0 .. -14.0`, `z: -15.0 .. +15.0` | `0.0` | Floodlight towers (`y = 6.2`), steel blast wall (`h = 3.6`), Elysion banner | Team 0 spawn & defensive staging |
| **East Spawn — Missilis Salvage Rig** | `x: +14.0 .. +22.0`, `z: -15.0 .. +15.0` | `0.0` | Salvage gantry frame (`y = 6.4`), armored bulkhead (`h = 3.6`), Missilis banner | Team 1 spawn & salvage staging |
| **Center — Fallen Goddess Plinth (Mid)** | `x: -6.0 .. +6.0`, `z: -5.5 .. +5.5` | `0.0` | Shattered concrete overpass arch overhead (`y = 5.6`, span `z: -7.5..+7.5`, decorative only) | Central landmark & fast peek duels |
| **North Lane — Collapsed Highway Deck** | `x: -14.0 .. +14.0`, `z: -15.0 .. -5.5` | `0.0` | Broken concrete overpass deck edge & rusted streetlamps along `z = -15.0` | Tight CQC lane (SMG / Shotgun favored) |
| **South Lane — Overgrown Service Plaza** | `x: -14.0 .. +14.0`, `z: +5.5 .. +15.0` | `0.0` | Abandoned transit canopy (`y = 3.8`, decorative roof), Ark Reclamation billboard gantry | Long sightline lane (AR / Sniper favored) |

### Perimeter Walls (Non-Playable Boundary, Visual + Hard Bounds `|x| = 22`, `|z| = 15`)
- **West Wall (`x = -22.0`):** Elysion concrete-and-steel blast barricade (`h = 3.4 m`), center recessed armored gate (`z: -4.2..+4.2`, closed, illuminated cyan blast seal), flanking light pylons (`z = ±9.5`).
- **East Wall (`x = +22.0`):** Missilis reinforced salvage bulkhead (`h = 3.4 m`), center recessed cargo shutter (`z: -4.2..+4.2`, closed, amber hazard stripes), flanking Missilis banners (`z = ±9.5`).
- **North Wall (`z = -15.0`):** Broken concrete highway parapet (`h = 1.8 m` low jersey rim + `3.6 m` broken bridge piers every `11 m` so the ruined dusk city skyline & distant orbital spire stay dramatically visible above the parapet!).
- **South Wall (`z = +15.0`):** Weathered plaza retaining wall (`h = 2.4 m`) with central Ark Reclamation billboard frame (`x: -5.5..+5.5`, `y = 2.4..5.4`) and overgrown ivy planters.

---

## 4. Solid Cover List (Single Source of Truth for Both Collision & 3D Geometry)

Every piece below is defined in `packages/simulation/duel.ts`, authored 1:1 in Blender via `tools/duel/build.py` (`tools/duel/build.sh` -> `public/environment/overpass.glb`), and loaded in `packages/arena/duel/index.ts` (`duelScene`). Minimum lane clearance everywhere is `≥ 2.8 m` (`> 2.9×` player diameter `0.96 m`) so players and AI bots never snag.

| ID | Prop Theme | Center `(x, z)` | Size `(w × d)` | Top `h` | Sightline Role |
| --- | --- | --- | --- | --- | --- |
| `C0` | **Fallen Goddess Plinth** (tiered stone pedestal + fractured gold wing relief) | `(0.0, 0.0)` | `3.6 × 2.8` | `1.85 m` | Blocks direct spawn-to-spawn snipe; central landmark |
| `W1` / `E1` | **Inner Spawn Barricades** (Elysion tactical shield wall / Missilis salvage barrier) | `(±14.2, 0.0)` | `1.5 × 4.4` | `1.70 m` | Protects spawn exit; forces left/right exit choice |
| `NW1` / `NE1` | **Overpass Bridge Piers** (massive cracked concrete viaduct columns) | `(±8.6, -6.2)` | `2.4 × 2.4` | `5.60 m` | Full-height vertical pillars supporting broken overpass arch; splits Mid & North Highway |
| `SW1` / `SE1` | **Plaza Gate Columns** (weathered steel & concrete transit columns) | `(±8.6, +6.2)` | `2.4 × 2.4` | `3.80 m` | Full-height pillars splitting Mid & South Service Plaza |
| `NW2` / `NE2` | **Highway Concrete Jersey Barriers** (angled look via stepped concrete + rebar caps) | `(±6.2, -10.4)` | `3.2 × 1.3` | `1.22 m` | Chest-high CQC cover in North Highway (standing peeks over, crouch hides; `2.5 m` gap to `N0`) |
| `N0` | **Wrecked Highway Sedan Hull** (rusted civilian car chassis in North mid) | `(0.0, -11.8)` | `4.2 × 1.8` | `1.55 m` | Mid-lane North CQC break; creates dual `2.2 m` / `3.2 m` passing splits |
| `SW2` / `SE2` | **Supply Crate & Sandbag Stacks** (Elysion ammo crates / Missilis cable drums) | `(±12.6, +9.6)` | `2.6 × 1.8` | `1.24 m` | Chest-high head-peek cover guarding South flank approach |
| `S0` | **Abandoned Transit Shelter Kiosk** (weathered glass-frame booth + bench base) | `(0.0, +10.6)` | `4.8 × 1.8` | `1.65 m` | Central South Plaza break; stepped cover for long-range AR/SR duels |
| `W2` / `E2` | **North Flank APC / Cargo Block** (tactical field box near outer spawn corner) | `(±15.4, -8.8)` | `2.8 × 1.8` | `1.60 m` | Safe flank-check cover protecting North spawn rush |

### Deliberately Non-Colliding Visual Details (Documented per Guide Section 4)
- Overhead broken concrete overpass arch & suspended girders (`y ≥ 5.2 m` — well above `1.64 m` player height).
- Transit shelter overhead canopy (`y = 3.6 m`, supported by the solid `S0` kiosk base).
- Cracked asphalt markings, road lane dashes, team spawn decal rings, moss/weed patches, small rubble clusters (`< 0.14 m` high), overhead cables, perimeter floodlight poles outside `|x| > 22` / `|z| > 15`, and distant skyline buildings + Space Elevator spire (building centers 32–125 m from mid).

---

## 5. Curve List

| Element | Center `(x, z)` | Inner / Outer Radius | Angle Range | Height | Notes |
| --- | --- | --- | --- | --- | --- |
| Central Plaza Medal Ring (floor inlay) | `(0.0, 0.0)` | `3.6 / 4.2 m` and `2.85 / 3.55 m` | `0° .. 360°` | centers `y = 0.022 / 0.016 m` | Existing weathered brass and stone rings around `C0` (36 and 32 segments) |
| Spawn Beacon Pads (floor inlay) | `(±18.2, 0.0)` | `1.8 m / 2.2 m` | `0° .. 360°` | center `y = 0.026 m` | Existing cyan and coral rings (28 segments) |
| Distant Orbital Spire Halo | `(2.0, -96.0)` | `10.6 / 11.9 m` and `12.6 / 13.1 m` | `0° .. 360°` | center `y = 21.5 m` | Existing double halo, tilt 0.28 rad about X (non-colliding backdrop) |

---

## 6. Spawns, Sightlines & Run Times

| Spot | Coordinates | Facing | Distance to Mid `(0,0)` | Sprint Time (`9.6 m/s`) | Run Time (`5.6 m/s`) |
| --- | --- | --- | --- | --- | --- |
| **Team 0 Spawn (West / Elysion)** | `(-18.2, 0.0)` | `+X` (`aimX: 1, aimZ: 0`) | `18.2 m` | `~1.9 s` | `~3.25 s` |
| **Team 1 Spawn (East / Missilis)** | `(+18.2, 0.0)` | `-X` (`aimX: -1, aimZ: 0`) | `18.2 m` | `~1.9 s` | `~3.25 s` |
| **Spawn to Spawn (via Mid flank)** | `(-18.2, 0)` → `(+18.2, 0)` | — | `~39.5 m` | `~4.1 s` | `~7.05 s` |
| **Spawn to North/South Mid** | `(-18.2, 0)` → `(0, ±10.5)` | — | `~21.5 m` | `~2.2 s` | `~3.85 s` |

- **Spawn safety:** `W1` (`x = -14.2, h = 1.70 m`), `C0` (`x = 0, h = 1.85 m`), and `E1` (`x = +14.2, h = 1.70 m`) triple-block spawn-to-spawn sightlines (`sight(s, spawn0, spawn1) === false`). Neither player can be shot at spawn.
- **No items / pickups:** 1v1 Duel uses symmetrical rotating weapons (`AR`, `SMG`, `SG`, `SR`, `HG`) each round with full HP and generous reserve ammo, so no map pickups are placed.
- **Damage:** Duel guns use each weapon's base `damage`, not its Zombies damage, with the headshot, bash and ability values in `duelDamage` (`packages/simulation/weapons.ts`). No single trigger pull, bash or ability kills from 100 HP. Body shots to kill: `AR` 9, `HG` 9, `SMG` 12, `SG` 3 full blasts, `SR` 3 (2 headshots). These hold at close range; guns lose damage with distance through `damageAt`.

---

## 7. Look References & Surface Mapping

The supplied sunset reference matches [the original concept](refs/overpass-concept.png) pixel for pixel.
The [approved plan](plan.png) and [measured plan](built-plan.png) set all playable dimensions. No open layout questions.

- Keep the 44 × 30 m deck at y = 0, all 15 colliders and both spawns. Replace the central checkerboard with worn, jointed concrete. Carry the decay through the highway (z = −15 .. −5.5), south promenade (z = 5.5 .. 15) and armored pads. Use broken road paint, rough aggregate, hairline fractures, chipped edges and darkened contact seams.
- Cluster grass along the fractures, cover feet and curbs at z = −5.45 and +5.55 m. Keep the non-blocking growth below 0.45 m on the playable floor, below crouching eye height. Keep the center of the spawn rings clear.
- Preserve the memorial and its two courses of sacks inside C0. Show the sacks above the step at y = 0.64 m. Turn only the ornamental wings, drapery and halo above y = 1.85 m by 0.98 radians about Y to read from the south and sides. Keep the road sign, viaduct and sedan at their approved anchors.
- Layer weathered façades around all four sides outside the court. Centers lie 32–55, 55–80 and 80–125 m from mid. Use 2 × 3 m window bays and stagger roofs to retain the double halo and a low northwest opening. Fade distant layers into the sky.
- From the south looking north, place the warm key to the left along the normalized vector (−0.62, 0.32, −0.78). Align the sky disc and shadows. Keep cool shade, readable bronze, cyan west and amber east even at phone resolution. Share graphics controls with the moonlit maps, preserving their local lighting and power cues.

All reference images live in this map folder or existing repo texture directories:

| Reference | Path | What It Shows & Where It Maps |
| --- | --- | --- |
| **Overpass Concept** | [refs/overpass-concept.png](refs/overpass-concept.png) | Overall golden-hour dusk mood, shattered overpass arch, ruined city skyline with distant orbital spire, Fallen Goddess plinth centerpiece, warm dusk vs cool shadow lighting |
| **Factions & Props Lookboard** | [refs/factions-props-ref.png](refs/factions-props-ref.png) | West Elysion cyan/steel blast barricade & crates, center Jersey barriers / wrecked sedan / transit shelter, East Missilis amber/violet salvage rig & hazard stripes |
| **NIKKE Operations Skyline** | `public/plaza/operations.webp` | Sunset purple-gold clouds, distant Ark skyline & glowing orbital ring palette |
| **Missilis Banner** | `public/environment/missilis.webp` | Official Missilis Industry purple/gold vertical banner mounted on East Spawn bulkhead |
| **Shared Surface Atlas** | `public/environment/kino-surfaces.webp` | 4×4 architectural atlas reused via custom `ShaderMaterial` + `MuzzleLights`: weathered concrete (`tile 0,2`), brushed steel (`tile 1`), rust stains (`tile 3,11`), stone plaza tile (`tile 4`), cracked stone (`tile 9,10`), industrial grid (`tile 15`) — **0 extra map texture MB!** |
| **Procedural Signage Sheet** | Generated `CanvasTexture` (`1024×512` / `512×256` Low) | Elysion logo banner, `"ARK RECLAMATION · SECTOR 01"` highway sign, `"OVERPASS 01"`, `"ELYSION FWD"`, `"MISSILIS RIG"`, golden Goddess wing crest, hazard chevrons |

---

## 8. Fun Score (Against Guide Section 2 Rules)

| # | Fun Rule | Status | Notes |
| --- | --- | --- | --- |
| 1 | **Loops (2–3 exits, no dead ends)** | **Met** | Every zone (West Spawn, East Spawn, Mid, North Highway, South Plaza) connects through 2–3 wide exits (`≥ 2.8 m`); zero dead ends. |
| 2 | **Strong items in risky places** | **N/A (1v1 Gunfight)** | Symmetrical rotating round weapons replace map weapon pickups. |
| 3 | **Height / high ground** | **Deferred (single deck)** | Engine duel movement has no free jump (`y = 0` deck); vertical variety comes from stepped cover heights (`1.22 m` chest-high crouch cover vs `1.70–5.60 m` full-height cover) and soaring overhead overpass architecture. |
| 4 | **Every area recognizable at a glance** | **Met** | West = Cyan/Steel Elysion Post; East = Amber/Violet Missilis Rig; Center = Golden Fallen Goddess Plinth under broken overpass arch; North = Highway asphalt + wrecked car + Jersey barriers; South = Transit shelter + Reclamation billboard + overgrown plaza. |
| 5 | **Mixed ranges** | **Met** | North Highway (`6–14 m` CQC for SG/SMG), Center Overpass (`12–22 m` mid-range for AR/HG), South Service Plaza (`20–36 m` long lane for SR/AR), plus stepped chest-high cover. |
| 6 | **Size fits player count (1v1)** | **Met** | `44 × 30 m` → `~1.9 s` sprint to mid, `~4.1 s` end-to-end; fast, tense 60-second rounds without spawn-camping. |
| 7 | **Safe spawns** | **Met** | Direct spawn sightline blocked by `W1`, `C0`, `E1`; 0.75 s round-start protection; 3 clean exit vectors from each spawn. |
| 8 | **Skill routes / crouch peeks** | **Met** | Chest-high `1.22–1.24 m` barriers (`NW2/NE2`, `SW2/SE2`) reward standing peek vs crouch cover timing and fast sprint flank rotations. |
| 9 | **Symmetry (team / 1v1 competitive)** | **Met** | Collision layout is mirrored across `x = 0` for 1v1 fairness while visual themes differ strongly on every quadrant. |
| 10 | **Played before judged** | **Met** | Verified with bot heat map ([built-plan.png](built-plan.png)), automated clash/reachability/sightline tests (`tests/duel.test.ts`), draw budget sweep (`budget.json`), 6-angle photo sweep, and live 1v1 match render. |

---

## 9. Approved Decisions

1. **Theme & setting:** **Reclamation Overpass (Surface Sector 01)** — Chapter 1 ruined highway overpass with Elysion (West) vs Missilis (East) and the Fallen Goddess monument at center. *(Approved)*
2. **Map size & pace:** `44 × 30 m` 3-lane layout (`~1.9 s` sprint to mid, symmetrical cover, chest-high `1.22–1.24 m` crouch barriers + full-height `1.55–5.60 m` cover & overpass piers). *(Approved)*
3. **Map slot:** Replaces the placeholder Duel Court directly as the dedicated 1v1 Duel map (`rules.duel.maps = ['Reclamation Overpass']`). *(Approved)*
4. **Deliberately non-colliding details:** Overhead broken overpass arch (`y ≥ 5.2 m`), transit canopy (`y ≥ 3.3 m`), floor decals/rings/rubble `< 0.14 m`, vines/weed tufts, and exterior perimeter skyline/crane/spire (`|x| > 22` or `|z| > 15`). *(Kept on purpose)*

---

## 10. Verified Build & Photo Sweep Results

Rebuild the Blender GLB with `bash tools/duel/build.sh` (sources in `tools/duel/kit.py`, `tools/duel/build.py`, `tools/duel/skyline.py`, and `tools/duel/occlusion.py`, editable `.blend` saved to `artifacts/overpass/Overpass.blend`, reflection atlas packed via `tools/lighting/materials.mjs`). Reproduce all geometry probes, route walks, built plan, and the 14-view High photo sweep with `npx tsx tools/duel/check.mjs`.

- **Built plan vs spec:** [built-plan.svg](built-plan.svg) / [built-plan.png](built-plan.png) matches [plan.svg](plan.svg) (`44 × 30 m`, 15 solid cover pieces, `duelCover` in `packages/simulation/duel.ts`).
- **Automated geometry, sun, sightline & navigation checks (`tools/duel/probes.mjs`, `tools/duel/routes.mjs`, `tests/duel.test.ts`):** `15` collider heights match `duelCover`, `51` floor probes sit at `y = 0`, `54/54` key-sun rays and `65/65` orbital halo rays clear `Skyline`, `357/360` horizon degrees are occupied by `77` layered ruined buildings, exposed monument sandbags pass, and `coincidentFaces` (`tools/duel/geometry.mjs`) reports **`0` overlapping faces**. Four full bot matches resolve (`firstExit` 28–31 ticks, `longest` 0 stuck ticks) and a 32-checkpoint walk covers `209.7 m` across all 5 zones.
- **Blender asset & draw budgets (`budget.json`):** `public/environment/overpass.glb` (`1.90 MB` / `1,899,040 bytes` meshopt-packed across `Solid` `14,932`, `Decor` `50,602`, and `Skyline` `18,504` triangles — `84,038` total GLB triangles) plus `public/environment/overpass-stone.webp`, `public/environment/overpass-relief.webp`, `public/environment/overpass-probes.webp`, and `public/environment/dusk-radiance.webp`.
  - **High 14-view photo sweep (`npx tsx tools/duel/check.mjs`):** Peak **`16` draw calls** (budget `≤ 500`) and **`217,608` triangles** (budget `≤ 230,000`) shaded with `buildOverpassFinish` / `buildOverpassSky` (`packages/arena/duel/finish.ts`), `groundGrowth` (`packages/arena/duel/ground.ts`), `skylineGLSL` (`packages/arena/duel/skyline.ts`), dusk-lit signage (`buildSignSheet` / `buildSignMaterial` in `packages/arena/duel/kit.ts`), wind-swaying `missilis.webp` banners, dust motes, and `MuzzleLights`.
  - **Live Low phone sweep (`node tools/check.mjs --budget`, 844×390 DPR 2 × 0.68):** `16` views, peak **`13` draw calls** and **`109,554` triangles** at `spawn 1 (-18.2, 0, deck 0, 45°)`.
  - **Texture profile (`npm run test:textures`):** `146.2 MiB` (Full, 28 textures) → **`41.4 MiB`** (Half, 19 textures; budget `≤ 64 MiB`).
- **Visual tour:** [Sunset Vista](tour/0-sunset.png), [West Elysion Spawn](tour/1-west-elysion-spawn.png), [East Missilis Spawn](tour/2-east-missilis-spawn.png), [Fallen Goddess Mid](tour/3-mid-goddess-monument.png), [North Highway CQC](tour/4-north-highway-cqc.png), [South Transit Plaza](tour/5-south-transit-plaza.png), [Aerial Overview](tour/6-aerial-overview.png), [Live 1v1 Match](tour/7-live-duel-match.png), [Highway Sun](tour/8-highway-sun.png), [Pavement Detail](tour/9-pavement.png), [South Lane](tour/10-south-lane.png), [Northwest](tour/11-northwest.png), [Northeast](tour/12-northeast.png), [Southwest](tour/13-southwest.png), [Southeast](tour/14-southeast.png).
