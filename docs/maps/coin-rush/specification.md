# Coin Rush · measured baseline

The standing actor has radius 0.48 m, contact height 1.64 m, and eye height
1.42 m. Zombies uses sprint instead of free jumping. Floor transitions reject
a single movement step over 0.48 m. The basement stairs span |x| 28–32,
from z 21 at 0 m to z 12 at −6 m. The side stair centres are (±14.5, 3),
with inner and outer radii 5 and 8.8 m and a quarter turn from 0 to 6 m.
The central stair runs from z −6.5 to −11.5 at x 0, rising 3 m before splitting.

See [Vault Works](floor--6.svg), [Grand Casino](floor-0.svg),
[Sky Club](floor-6.svg) and [locations](locations.json). The location rows
record name, deck, x and z for each zone, plus four spawns and 114 stations
including 34 windows. Teal indicates survivors, red indicates windows and
amber indicates other stations. The contour source remains coin-plan.json.

Keep the red carpet and gold fixtures readable with deeper cool shadows.
[Original](before.png) and [revised](spawn.png) show the Marquee.
At x 0, z 22 facing −Z, compare the [gate](wall.png), [flash](flash.png)
and [settled mark](settled.png).

These are measured snapshots of unchanged geometry. A full route review,
device budgets, human playtesting and layout approval remain open.

## Automated route review

All four spawns reached 37 non-door, non-window stations each. The longest
sampled reversible grid route was 152.5 m, about 27.2 seconds at base run
speed. These walking routes use stairs and exclude lift shortcuts. All 136
window-to-spawn chases completed within 71.44 seconds with doors open.
See [test assumptions](../../../TESTING.md).

## Rendering review

The [33-room tour](tour.md) covers 132 eye-level views, 33 downward views
and 33 muzzle flashes. Counting Ring has the darkest sampled eye-level view
at 27.3 mean luma. Golden Sun is brightest at 90.5. In the sampled shots,
blue service lighting distinguishes the basement from the gold casino.
The vault approach and the open pool terrace still warrant human playtesting.

At (34, 1.42, −2) looking towards (40, 1.42, 4), a floor vertex exactly
on the eye plane caused large polygons to cover the carpet and ceiling in
software WebGL. Compare the [original diagonal](sports-book-before.png)
and [corrected diagonal](sports-book-after.png). The shader keeps the
projection divisor away from zero inside the near clip. The plan, collision
and floor elevations are unchanged. The muzzle light mask uses deck contours
at 0 and 6 m and leaves the lift opening clear.

## Previous approach

The [old turn plan](return.svg) and [indoor view](hidden.jpg) document
the retired walled recess. The outdoor side entry below supersedes both.

## Marquee entrance doors

The user limited this visual change to the sealed double doors between the
rear windows. Use the supplied Marquee screenshot and Nino lobby as finish
references. Retain the solid wall at z 39, x −2.71 to 2.71, deck 0. Replace
its central diamond panels with dark timber doors, brass pulls, inset glazing
and a lit transom. No new passage, collision, props or lobby layout changes.

Compare the [supplied Marquee view](doors-before.png) with the
[closed entrance](doors.jpg) at (0, 33.8), yaw π and pitch −0.025.
The door view measured 11 calls and 43,482 triangles in desktop Chromium.
Reproduce with `COIN_OUTPUT=docs/maps/coin-rush node tools/coin/check.mjs doors`.
The full room tour and measured floor plan checks passed.

## Zombie approaches

All 34 windows use the [side entry plan](exterior/plan.svg), mirrored by
window to avoid nearby rooms. The [Nino alley](../nino-theater/tour/nino-alley.webp)
informs the cool night palette and warm window lights. The 28 outdoor approaches have an
open centre with no brick wall, door or corridor ceiling. Perspective-projected
scenery beyond the walkable zombie route shows the wet street, upper skyline
or sunken service yard according to deck. Players stay inside the existing
contour. The sealed Marquee doors, boards and breach timing are unchanged.

Zombies start 4.9 m to one side and 0.8 m outside the sill. They cross
diagonally to 0.4 m off centre at 2.4 m depth, turn through a 0.4 m radius
and travel the last 2 m straight. Two short window sides at ±1.37 m extend
0.84 m outside, each 0.24 m wide and 2.78 m high. These hide the spawn
while keeping the view across the street clear.

Inspect [all open windows](exterior/all.jpg) and the Marquee sequence at
[spawn](exterior/street.jpg), [first appearance](exterior/turn.jpg),
[approach](exterior/approach.jpg) and [breach](exterior/breach.jpg).
The Marquee spawn sample used 11 calls and 44,836 triangles. Tests cover
918 spawn sightlines, open centre views, the rendered geometry and the
route from each spawn to the boards.

```sh
COIN_OUTPUT=docs/maps/coin-rush/exterior node tools/coin/check.mjs street streetLeft streetRight streetEast streetSide streetUpper streetLower turn approach breach
COIN_OUTPUT=.cache/coin/streets node tools/coin/check.mjs streets
```

### Indoor Marquee sides

The [Night Market reference](exterior/side-before.png) shows the misplaced
street beside gate D. Finish the existing approach shells beside gates C and D
as enclosed service hallways, with worn plaster, burgundy trim and warm light
matching the Marquee. Keep the [same plan](exterior/plan.svg), including
the hidden side turn. At (±10, 33.6), the hall extends from |x| 10 to 13.1,
z 32.23 to 39.1, floor 0 and ceiling 2.78 m. Spawn at (±10.8, 38.5).
The back and side faces, ceiling and floor stop shots. No new playable
space or door. Front windows at (±4, 39) keep their street views.

The [Valet Garage side](exterior/hallWest.jpg) and [Night Market side](exterior/hallEast.jpg)
show the hidden spawns with boards removed. Compare the [turn](exterior/hallTurn.jpg)
with the [angled gate view](exterior/hallGate.jpg) and the unchanged
[front west](exterior/street.jpg) and [front east](exterior/streetEast.jpg)
views. The side views at spawn measured 14 calls each and 55,302 / 59,282
triangles respectively. No additional meshes, textures or materials are
allocated for the hall finish. The ceiling strip and wall markings are painted
onto their surfaces and share their collision.

```sh
COIN_OUTPUT=docs/maps/coin-rush/exterior node tools/coin/check.mjs hallWest hallEast hallGate hallTurn street streetEast
```

### Approved Tetra Hall, Bunny Bar and Arcade service halls

Apply the [window review](exterior/review.md) to the four indoor approaches
in the [previous sweep](exterior/pre-conversion.jpg). Reuse the Marquee
[local plan](exterior/plan.svg), finish and collision. Keep the same 0.4 m
bend, timing, boards and door clearances. No playable changes.

- Tetra Hall, floor 0, ceiling 2.78 m. Sills (±3.2, −25.36), footprint
  |x| 3.2–6.3, z −26.73 to −19.86. Spawn at (±4, −20.46).
- Bunny Bar and Arcade, floor 6, ceiling 8.78 m. Sills (±17.4, −17.5),
  footprint |x| 16.03–22.9, z −20.6 to −17.5. Spawn at (±22.3, −18.3).

The [current sweep](exterior/all.jpg) shows six indoor approaches and 28
outside views. Each pair below shows the zombie at spawn and then 3.5 m
from the sill. The camera is 1.6 m inside at eye height with boards removed.

| Hall | Spawn | Turn | Draw calls at spawn |
| --- | --- | --- | --- |
| Tetra west | [Hidden](exterior/tetraWestSpawn.jpg) | [Left](exterior/tetraWestTurn.jpg) | 44 |
| Tetra east | [Hidden](exterior/tetraEastSpawn.jpg) | [Right](exterior/tetraEastTurn.jpg) | 47 |
| Bunny Bar | [Hidden](exterior/bunnyBarSpawn.jpg) | [Left](exterior/bunnyBarTurn.jpg) | 40 |
| Arcade | [Hidden](exterior/arcadeSpawn.jpg) | [Right](exterior/arcadeTurn.jpg) | 40 |

The shared finish uses the turn direction and deck elevation stored on
the existing shell. No new meshes or materials. The collision test probes
five faces per hall, and the sightline test covers all 34 approaches.

```sh
COIN_OUTPUT=docs/maps/coin-rush/exterior node tools/coin/check.mjs {tetraWest,tetraEast,bunnyBar,arcade}{Spawn,Turn}
```

## Mobile texture evidence

The [touch High capture](texture-profile/coin-phone.png) shows Marquee with
the half-size shared surfaces and smaller bills and printing atlases. The
PNG marks and patina retain their original sizes. No geometry changes.
