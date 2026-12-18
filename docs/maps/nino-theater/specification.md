# Nino Theater · measured baseline

The standing actor has radius 0.48 m, contact height 1.64 m, and eye height
1.42 m. Zombies uses sprint instead of free jumping. Stairs follow the floor
function in kino.ts. Front stairs span |x| 4.15–8.15 and rise from z 20.2
at 0 m to z 13.8 at 3.2 m. The foyer rises from z 0.4 to 6.8 at x 21–25.
Both rises are 3.2 m over 6.4 m. Overlapping paths preserve the incoming floor.

See [ground](floor-0.svg), [gallery](floor-3.2.svg) and [locations](locations.json)
for the measured rooms, four spawns and 49 stations including eight windows.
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

All four spawns reached 24 non-door, non-window stations each. The longest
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
