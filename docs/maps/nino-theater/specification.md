# Nino Theater · measured baseline

The standing actor has radius 0.48 m, contact height 1.64 m, and eye height
1.42 m. Zombies uses sprint instead of free jumping. Stairs follow the floor
function in kino.ts. Front stairs span |x| 4.15–8.15 and rise from z 20.2
at 0 m to z 13.8 at 3.2 m. The foyer rises from z 0.4 to 6.8 at x 21–25.
Both rises are 3.2 m over 6.4 m. Overlapping paths preserve the incoming floor.

See [ground](floor-0.svg), [gallery](floor-3.2.svg) and [locations](locations.json)
for the measured rooms, four spawns and 60 stations including eight windows.
Coordinates are in metres. Plans show room footprints, cover and stations.
Stair footprints appear on both floors. Teal indicates survivors, red indicates
windows and amber indicates other stations. No geometry changes requested.

Keep the chandelier readable and dim the surrounding stone and fabric. Power
raises the lighting grade. The original baked fixtures and layout stay in place.
[Original](before.png) and [revised](spawn.png) show the lobby at spawn.
At x 0, z 13 facing −Z, compare the [power door](wall.png), [flash](flash.png)
and [settled mark](settled.png).

These snapshots record existing implementation details. Layout approval,
a full sight-line and clearance review, and human route testing remain open.

## Automated route review

All four spawns reached 35 non-door, non-window stations each. The longest
sampled reversible grid route was 69 m, about 12.3 seconds at base run speed.
The projection booth bench and exit are measured from teleporter arrival.
The test links the lobby pad and verifies travel in both directions. All 32
window-to-spawn chases completed within 35.44 seconds with doors open.
See [test assumptions](../../../TESTING.md).

## Rendering review

The [10-room tour](tour.md) covers 40 eye-level views, 10 downward views
and 10 muzzle flashes. The darkest eye-level view is beside the Foyer stairs
at 24.2 mean luma. The stair underside accounts for a large dark region.
The Lobby windows, checkerboard floors and purple aisle remain visible in
the sampled views. The Dressing Room produced the highest world-pass counts
in the tour. Check the Foyer on a phone before changing exposure globally.

The gallery mask uses the existing 3.2 m floor footprint. A flash below
the gallery is blocked across the slab while the open Lobby remains clear.
The camera list is a set of inspection points. No layout changes were made.

## Geometry budget pass

Keep the floor plans, silhouettes, gate pivots, curtain folds, text and light
chart resolution. Reduce small rolled edges on repeated seating and trim,
cable cross sections and lamp tessellation before tracing. Compare the locked
lobby (0,22.32), powered auditorium (0,7.5) and powered stage (8,-21)
on deck zero, including one actor and the first-person weapon. The target is
230,000 submitted triangles per view. The original views are in profile/before.

The [side-by-side comparison](profile/comparison.jpg) pairs the original
and optimized lobby, auditorium and stage frames. Full-resolution captures
are in profile/before and profile/after. The [824-view sweep](profile/budget.json)
records heading index i in eighth-turns, starting toward −Z. The largest
sample was 212,534 triangles at the stage switch. See the
[performance report](../../../PERFORMANCE.md#nino-theater-bake-and-visibility)
for draw calls, bake settings and reproduction commands. No movement, item,
collision or spawn positions changed.

## Mobile texture evidence

The [High desktop](texture-profile/desktop.png), [High touch](texture-profile/phone.png)
and [Low desktop](texture-profile/low.png) captures show the same lobby spawn.
The half set preserves normalized lightmap coordinates and mipmaps remain
disabled on the baked lightmap. See the [memory measurements](../../../PERFORMANCE.md#mobile-environment-textures).

## Doorway ammunition

Use fixed wall surfaces clear of swinging doors. The [wall sweep](ammo.jpg)
shows the original 18 chalk markings in station order. Their coordinates, normals,
heights and optional widths are in [the placement list](../../../packages/simulation/ammo.ts).
The host wall supplies collision. An ordinary refill costs 250 points for
the 500-point AR or 300 for the 600-point SMG. Upgrade pricing is unchanged.

The [door test](../../../tests/maps-ammo.test.ts) starts at each open
threshold with all other gates closed. Each column follows the half-metre
movement graph into the named side until the actual purchase prompt is
available. Distances are to the interaction point. Both directions are
checked even when the same gate can open from either room.

| Gate | Connected zones | Cost or unlock | First zone | Second zone |
| --- | --- | --- | --- | --- |
| 0 | Lobby ↔ Lower Hall | 750 | AR 500 (6 m) | AR 500 (5 m) |
| 1 | Lower Hall ↔ Alley | 1000 | SMG 600 (6 m) | AR 500 (8 m) |
| 2 | Alley ↔ Back Room | 1250 | AR 500 (8.5 m) | AR 500 (5 m) |
| 3 | Back Room ↔ Stage | 1250 | AR 500 (2 m) | AR 500 (7.5 m) |
| 4 | Lobby gallery ↔ Upper Hall | 750 | SMG 600 (3 m) | SMG 600 (6.5 m) |
| 5 | Upper Hall ↔ Foyer | 1000 | SMG 600 (5.5 m) | Stair-side exception |
| 6 | Foyer ↔ Dressing Room | 1250 | AR 500 (6 m) | AR 500 (10 m) |
| 7 | Dressing Room ↔ Stage | 1250 | AR 500 (2 m) | AR 500 (6.5 m) |

The stage power switch is a one-sided interaction. Its nearest stage AR is 8 m away.

The former mounted guns use the same wall chalk, including the starting shotgun. The original foyer SMG still costs 1,000. The ground-floor AR covers the lower entry. Remove wall-056 at x 24.35, z 5.8, deck 3.2 because it floats above the stairs. Keep the Upper Hall refill and exempt only the descending side of gate 5 from same-floor coverage. This leaves 17 markings.

## Gunshot acoustics

The Alley uses outdoor acoustics. The Lobby, Balcony, Auditorium and Stage use wide acoustics. The lower passage under the gallery uses tunnel acoustics at ground level, including (0, 12) below the balcony at 3.2 m. The booth, Back Room and Dressing Room use short reflections. The halls and Foyer use ordinary room reflections. See `packages/audio/acoustics.ts` (`gunRoom`, `roomTypes`) for the audio-only classification.
