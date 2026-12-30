# Coin Rush · measured baseline

The standing actor has radius 0.48 m, contact height 1.64 m, and eye height
1.42 m. Zombies uses sprint instead of free jumping. Floor transitions reject
a single movement step over 0.48 m. The basement stairs span |x| 28–32,
from z 21 at 0 m to z 12 at −6 m. The side stair centres are (±14.5, 3),
with inner and outer radii 5 and 8.8 m and a quarter turn from 0 to 6 m.
The central stair runs from z −6.5 to −11.5 at x 0, rising 3 m before splitting.

See [Vault Works](floor--6.svg), [Grand Casino](floor-0.svg),
[Sky Club](floor-6.svg) and [locations](locations.json). The location rows
record name, deck, x and z for each zone, plus four spawns and 185 stations
including 34 windows. Teal indicates survivors, red indicates windows and
amber indicates other stations. The contour source remains coin-plan.json.

Keep the red carpet and gold fixtures readable with deeper cool shadows.
[Original](before.png) and [revised](spawn.png) show the Marquee.
At x 0, z 22 facing −Z, compare the [gate](wall.png), [flash](flash.png)
and [settled mark](settled.png).

These are measured snapshots of unchanged geometry. A full route review,
device budgets, human playtesting and layout approval remain open.

## Automated route review

All four spawns reached 108 non-door, non-window stations each. The longest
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

The 14 outdoor windows use the [side entry plan](exterior/plan.svg), mirrored by
window to avoid nearby rooms. The [Nino alley](../nino-theater/tour/nino-alley.webp)
informs the cool night palette and warm window lights. These approaches have an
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

## Mobile texture evidence

The [touch High capture](texture-profile/coin-phone.png) shows Marquee with
the half-size shared surfaces and smaller bills and printing atlases. The
PNG marks and patina retain their original sizes. No geometry changes.

## Deep service approaches

Keep every sill, playable boundary, gate and deck. Enclose Aquarium, Sports
Book, Jazz Club, High Roller, Cashier, Pit Office, Mirror Maze, Roof Garden,
Pool Terrace, Token Mill, Crystal Bar, Dressing Room and both Moon Stage windows. Deepen both Marquee sides, both Tetra Hall
windows, Bunny Bar and Arcade too. Keep the other 14 views outside.

On the [hall plan](exterior/hall.svg), in local metres from each sill, d points outward and u toward the hidden
turn. Floor is the window deck, ceiling 2.78 above it. The entry spans
u −1.25 to 1.25 at d 0–3.05. The cross hall spans u −1.25 to 5.5 at
d 3.05–5.55. Spawn at (4.9, 4.3), walk to (0.6, 4.3), round a 0.6 m
radius to (0, 3.7) and follow the centre to the boards. The inside corner
blocks the spawn from both jambs. The back wall ends before the next
playable floor at 6 m behind Bunny Bar and Arcade.

The [34-window sweep](exterior/all.jpg) follows window order from zero,
left to right, with the zombie at its actual spawn. The following cameras
are 1.6 m inside the sill at eye height with no boards. The turn frames
show 5.1 m of travel remaining. See also the [angled view](exterior/hallGate.jpg).

| Hall | Spawn | Turn | Draw calls at spawn |
| --- | --- | --- | --- |
| Marquee west | [Hidden](exterior/hallWest.jpg) | | 15 |
| Marquee east | [Hidden](exterior/hallEast.jpg) | [Right](exterior/hallTurn.jpg) | 15 |
| Tetra west | [Hidden](exterior/tetraWestSpawn.jpg) | [Left](exterior/tetraWestTurn.jpg) | 43 |
| Tetra east | [Hidden](exterior/tetraEastSpawn.jpg) | [Right](exterior/tetraEastTurn.jpg) | 46 |
| Bunny Bar | [Hidden](exterior/bunnyBarSpawn.jpg) | [Left](exterior/bunnyBarTurn.jpg) | 38 |
| Arcade | [Hidden](exterior/arcadeSpawn.jpg) | [Right](exterior/arcadeTurn.jpg) | 38 |

The renderer and collision share the same five wall segments and two
floor and ceiling rectangles. The lamp, wear and trim use the existing
shader. Tests probe seven shot directions in every hall and follow
each route in 2.5 cm steps.

```sh
COIN_OUTPUT=.cache/coin/deep node tools/coin/check.mjs streets hallWest hallEast hallTurn hallGate {tetraWest,tetraEast,bunnyBar,arcade}{Spawn,Turn}
```

## Doorway ammunition

Use fixed wall surfaces clear of swinging doors. The [wall sweep](ammo.jpg)
shows the 74 chalk markings in station order. Their coordinates, normals,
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
| 0 | Marquee ↔ Red Carpet | 750 | AR 500 (10 m) | AR 500 (4 m) |
| 1 | Grand Stair ↔ Tetra Hall | 1250 | AR 500 (1 m) | AR 500 (8 m) |
| 2 | Substation ↔ Counting Ring | 750 | SMG 600 (4 m) | SMG 600 (3.5 m) |
| 3 | Counting Ring ↔ Lift Pit | PWR | SMG 600 (3 m) | SMG 600 (5.5 m) |
| 4 | Sorting ↔ Lift Pit | 750 | SMG 600 (8.5 m) | SMG 600 (4.5 m) |
| 5 | Lift Pit ↔ Bullion Hall | 1000 | SMG 600 (3.5 m) | SMG 600 (4 m) |
| 6 | Counting Ring ↔ Sorting | 750 | SMG 600 (3.5 m) | SMG 600 (3 m) |
| 7 | Counting Ring ↔ Sorting | 1000 | SMG 600 (3 m) | SMG 600 (3.5 m) |
| 8 | Token Mill ↔ Bullion Hall | 750 | SMG 600 (3 m) | SMG 600 (2.5 m) |
| 9 | Counting Ring ↔ Armored Dock | 1000 | SMG 600 (3 m) | SMG 600 (2 m) |
| 10 | C • Valet Garage ↔ Marquee | 750 | AR 500 (3.5 m) | AR 500 (5 m) |
| 11 | Valet Garage ↔ Marquee | 750 | AR 500 (4 m) | AR 500 (3.5 m) |
| 12 | Aquarium ↔ Valet Garage | PWR | AR 500 (3.5 m) | AR 500 (4.5 m) |
| 13 | Jazz Club ↔ Aquarium | 750 | AR 500 (4 m) | AR 500 (1.5 m) |
| 14 | Jazz Club ↔ Cashier | 1000 | AR 500 (5.5 m) | AR 500 (1.5 m) |
| 15 | Cashier ↔ Tetra Hall | 750 | AR 500 (0.5 m) | AR 500 (5.5 m) |
| 16 | Aquarium ↔ Golden Sun | 1250 | AR 500 (5 m) | AR 500 (2.5 m) |
| 17 | Moon Stage ↔ Bunny Bar | PWR | SMG 600 (3.5 m) | SMG 600 (0.5 m) |
| 18 | Loading Bay ↔ Substation | 1000 | SMG 600 (4 m) | SMG 600 (8 m) |
| 19 | Coolant Tanks ↔ Loading Bay | 750 | SMG 600 (5.5 m) | SMG 600 (4 m) |
| 20 | Coolant Tanks ↔ Counting Ring | 1250 | SMG 600 (2.5 m) | SMG 600 (3.5 m) |
| 21 | Crystal Bar ↔ Moon Stage | 1000 | SMG 600 (3.5 m) | SMG 600 (3 m) |
| 22 | Crystal Bar ↔ Mirror Maze | 750 | SMG 600 (3.5 m) | SMG 600 (3.5 m) |
| 23 | Mirror Maze ↔ Bunny Bar | 1250 | SMG 600 (3 m) | SMG 600 (6 m) |
| 24 | Mirror Maze ↔ Roof Garden | 1000 | SMG 600 (2.5 m) | SMG 600 (1.5 m) |
| 25 | Roof Garden ↔ Prize Pavilion | WIN | SMG 600 (4.5 m) | SMG 600 (3 m) |
| 26 | Marquee ↔ D • Night Market | 750 | AR 500 (3 m) | AR 500 (3.5 m) |
| 27 | Marquee ↔ Night Market | 750 | AR 500 (3.5 m) | AR 500 (4 m) |
| 28 | Night Market ↔ Sports Book | PWR | AR 500 (4.5 m) | AR 500 (3.5 m) |
| 29 | Sports Book ↔ High Roller | 750 | AR 500 (5 m) | AR 500 (3 m) |
| 30 | Pit Office ↔ High Roller | 1000 | AR 500 (1.5 m) | AR 500 (5.5 m) |
| 31 | Tetra Hall ↔ Pit Office | 750 | AR 500 (1.5 m) | AR 500 (0.5 m) |
| 32 | Golden Sun ↔ Sports Book | 1250 | AR 500 (2.5 m) | AR 500 (5 m) |
| 33 | Arcade ↔ Moon Stage | PWR | SMG 600 (0.5 m) | SMG 600 (3.5 m) |
| 34 | Substation ↔ Armored Dock | 1000 | SMG 600 (3 m) | SMG 600 (4 m) |
| 35 | Armored Dock ↔ Token Mill | 750 | SMG 600 (4 m) | SMG 600 (5.5 m) |
| 36 | Counting Ring ↔ Token Mill | 1250 | SMG 600 (5 m) | SMG 600 (2.5 m) |
| 37 | Moon Stage ↔ Suite 777 | 1000 | SMG 600 (3 m) | SMG 600 (3.5 m) |
| 38 | Dressing Room ↔ Suite 777 | 750 | SMG 600 (3.5 m) | SMG 600 (3.5 m) |
| 39 | Arcade ↔ Dressing Room | 1250 | SMG 600 (6 m) | SMG 600 (3 m) |
| 40 | Pool Terrace ↔ Dressing Room | 1000 | SMG 600 (4 m) | SMG 600 (2.5 m) |
| 41 | Prize Pavilion ↔ Pool Terrace | WIN | SMG 600 (3 m) | SMG 600 (4.5 m) |
| 42 | Black Vault ↔ Counting Ring | PWR | SMG 600 (8.5 m) | SMG 600 (7 m) |

PWR requires Substation power. WIN requires the encore. The first Marquee side gates enter the C and D passages. The next gates enter Valet Garage and Night Market.

The Assault Rifle and both Submachine Guns use wall chalk. The freestanding blue kiosks and their collision boxes were removed. The Assault Rifle and the lower-deck Submachine Gun sit between pilasters.

## Gunshot acoustics

The Roof Garden and Pool Terrace on deck 6 use outdoor acoustics. The roofed Prize Pavilion uses ordinary room reflections. Counting Ring and Lift Pit on deck −6 and the enclosed service stairs (|x| 28–32, z 12–21, rising from −6 to 0 m) use tunnel acoustics. The main atrium, Grand Stair and larger service bays use wide acoustics. See `packages/audio/acoustics.ts` (`gunRoom`, `roomTypes`) for the audio-only classification.
