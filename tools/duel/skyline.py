"""Sunken city around Reclamation Overpass. Dimensions in metres, up axis Y."""

from math import copysign, hypot, pi
from random import Random

from mathutils import Vector

import kit as k
from kit import TILE

# Tile 18 receives the window shader in packages/arena/duel/skyline.ts.
FACADE = 18
CONCRETE = (0x948F8B, 0xB2A18C, 0x847D79, 0x93888A, 0x9D9990, 0x827E83)
IVY = (0x5B6A39, 0x414D2E, 0x737F42, 0x435634, 0x556342)

# Lower x, lower z, span x, span z, highest occupied slab. 2 m by 3 m module.
BLOCKS = (
    # North. A low broken row frames the descent to the elevator and leaves the sunset open.
    (-48, -30, 10, 12, 6), (-32, -28, 8, 8, 6), (-20, -36, 8, 10, 3),
    (-6, -38, 12, 10, 3), (12, -36, 8, 10, 3), (26, -38, 12, 10, 18),
    (42, -40, 10, 8, 9),
    (-62, -58, 10, 10, 15), (-42, -56, 8, 10, 9), (-24, -68, 8, 10, 15),
    (18, -68, 12, 10, 27), (36, -68, 10, 10, 9), (50, -66, 10, 8, 24),
    # West. Tall buildings stand to either side of the ruined highway.
    (-52, -16, 10, 6, 12), (-52, 0, 10, 10, 6), (-40, 10, 8, 8, 9),
    (-70, -34, 10, 12, 27), (-74, -14, 10, 12, 33), (-68, 0, 10, 8, 12),
    (-62, 26, 14, 12, 21), (-74, 36, 10, 10, 27),
    # East. Leave a low ridge behind the salvage crane.
    (34, -22, 8, 10, 9), (46, -28, 8, 10, 15), (40, 0, 10, 8, 6),
    (36, 12, 8, 12, 12), (50, 12, 12, 8, 9),
    (56, -40, 10, 14, 21), (60, -22, 14, 14, 30), (64, -4, 10, 10, 18),
    (64, 10, 10, 8, 30), (60, 32, 8, 12, 18),
    # South. The central towers bracket the existing transit sign.
    (-40, 34, 10, 10, 9), (-24, 38, 10, 8, 6), (0, 28, 8, 8, 3),
    (22, 18, 10, 10, 9), (40, 40, 10, 12, 15),
    (-58, 44, 12, 10, 12), (-36, 52, 10, 12, 27), (-20, 48, 10, 10, 12),
    (-8, 64, 12, 10, 21), (14, 48, 14, 10, 18), (32, 58, 10, 10, 30),
    (52, 52, 10, 10, 9),
    # Distant blocks.
    (-108, -52, 14, 12, 39), (-92, -74, 14, 10, 21), (-76, -88, 10, 12, 21),
    (-54, -98, 10, 14, 24), (-42, -104, 8, 12, 18), (-30, -90, 10, 10, 30),
    (20, -98, 10, 16, 30), (34, -90, 10, 12, 36), (54, -86, 14, 12, 18),
    (68, -72, 12, 10, 33), (76, -54, 12, 10, 18), (98, -60, 10, 14, 39),
    (86, -38, 10, 10, 33), (96, -22, 18, 10, 15), (108, -8, 10, 10, 30),
    (86, 4, 12, 14, 36), (86, 24, 10, 12, 18), (88, 50, 12, 12, 33),
    (72, 44, 10, 12, 36), (64, 68, 14, 12, 21), (48, 86, 10, 12, 45),
    (24, 74, 12, 10, 18), (10, 96, 10, 12, 30), (-10, 102, 10, 10, 27),
    (-26, 82, 14, 10, 42), (-48, 90, 12, 10, 15), (-62, 74, 16, 12, 24),
    (-86, 66, 10, 12, 33), (-98, 40, 10, 14, 18), (-92, 24, 10, 10, 36),
    (-120, 14, 16, 12, 30), (-94, 0, 10, 12, 21), (-110, -22, 12, 10, 42),
    (-90, -40, 10, 12, 27),
)


def ivy(rng, x, y, z, width):
    """Ragged clumps rooted on a ledge, tapering down at different lengths."""
    k.leaf_mound(x, y, z - 0.18, width * 0.55, 0.58, 0.82, IVY[1], TILE['mottled'], x)
    for i in range(7):
        px = x + width * (i - 3) * 0.14
        pz = z + rng.uniform(0.04, 0.23)
        length = rng.uniform(1.5, 5.5) * (1 - abs(i - 3) * 0.14)
        points = []
        for t, radius in ((0, 0.51), (0.46, 0.39), (0.85, 0.14)):
            cx = px + rng.uniform(-0.23, 0.23)
            cy = y + 0.25 - length * t
            points.extend([
                Vector((cx - radius, cy, pz - 0.29)),
                Vector((cx + radius, cy + 0.16, pz - 0.34)),
                Vector((cx - 0.1, cy - 0.18, pz + radius)),
            ])
        points.append(Vector((px, y - length, pz)))
        faces = [(0, 1, 2)]
        for j in range(3):
            n = (j + 1) % 3
            faces.extend([(j, n, n + 3, j + 3), (j + 3, n + 3, n + 6, j + 6), (j + 6, n + 6, 9)])
        k.add_mesh(rng.choice(IVY), TILE['mottled'], points, faces)


def broken_story(rng, w, d, top, side, tint):
    """Open corner showing the old floor plate, structural frame and bent rebar."""
    floor = top - 3
    front = d / 2
    k.box(0, floor, 0, w + 0.44, 0.36, d + 0.44, tint, TILE['crackedStone'])
    k.box(0, floor + 1.5, -d / 4 - 0.01, w - 0.16, 2.60, d / 2 - 0.06, 0x575154, TILE['rustConcrete'])
    # The intact bay, stepped half way along the exposed side.
    k.box(-side * (w / 2 - 2.04), floor + 1.5, d / 4 + 0.04, 3.92, 2.62, d / 2 - 0.04, tint, FACADE)
    for offset in (0, 2):
        k.box(side * (w / 2 - 0.25 - offset), floor + 1.5, front - 0.22,
              0.37, 2.64, 0.37, tint, TILE['crackedStone'])
    # A slab with one missing corner. The torn edge cuts back to the service core.
    hw = w / 2 + 0.06
    hf = front + 0.06
    edge = [
        (-hw, -hf), (hw, -hf), (hw, front * 0.45),
        (w / 2 - 1.1, front * 0.52), (w / 2 - 1.5, front * 0.79),
        (w / 2 - 2.6, front * 0.73), (w / 2 - 2.9, hf), (-hw, hf),
    ]
    n = len(edge)
    verts = [Vector((x * side, y, z)) for y in (top - 0.18, top + 0.24) for x, z in edge]
    faces = [tuple(range(n)), tuple(range(n, n * 2))]
    for j in range(n):
        k1 = (j + 1) % n
        faces.append((j, k1, n + k1, n + j))
    k.add_mesh(tint, TILE['crackedStone'], verts, faces)
    for px, pz in edge[2:6]:
        k.rod((side * px, top, pz), (side * (px + 0.48), top + rng.uniform(0.46, 1.9), pz + 0.63),
              0.07, 0.04, 0x544133, segs=4)


def rooftop(rng, w, d, y, side, tint, distant):
    """Staggered setback core and smaller roof silhouettes facing the arena."""
    sx = side * (w / 2 - 2.4)
    h = rng.choice((1.6, 2.4, 3.2))
    base = y + 0.12
    k.box(sx, base + (h - 0.12) / 2, -0.5, 4.2, h - 0.12, d * 0.59, tint, TILE['rustConcrete'])
    if distant:
        return
    k.box(sx, y + h, -0.5, 4.44, 0.28, d * 0.61, 0x625A56, TILE['steel'])
    if rng.random() < 0.58:
        k.rod((sx, y + h, -0.5), (sx, y + h + rng.uniform(1.6, 4.2), -0.5),
              0.12, 0.06, 0x4A4341, segs=5)
    if rng.random() < 0.4:
        k.cylinder(-side * w * 0.26, y + 1.15, -d * 0.27, 0.94, 0.94, 2.4,
                   0x654C43, TILE['rustSteel'], segs=8)
    else:
        for i in range(rng.randint(1, 3)):
            k.box(-side * w * 0.24, y + 0.6, i * 1.7 - 1.7, 1.9, 1.36, 1.42,
                  0x77726A, TILE['grate'])


def tower(x, z, w, d, top):
    # Orient the damaged side toward the arena. Axis alignment keeps window bays whole.
    cx, cz = x + w / 2, z + d / 2
    if abs(cx) > abs(cz):
        w, d = d, w
        yaw = copysign(pi / 2, -cx)
    else:
        yaw = 0 if cz < 0 else pi
    k.frame(cx, 0, cz, yaw)
    # An individual lot's appearance stays stable when its neighbours change.
    rng = Random((x + 130) * 261 + z)
    tint = rng.choice(CONCRETE)
    trim = rng.choice(CONCRETE)
    side = rng.choice((-1, 1))
    distance = hypot(cx, cz)
    distant = distance >= 80
    damaged = not distant and top >= 9 and rng.random() < 0.68
    end = top - 3 if damaged else top
    k.box(0, (end - 13) / 2, 0, w, end + 13, d, tint, FACADE)
    if damaged:
        broken_story(rng, w, d, top, side, tint)
    else:
        k.box(0, top, 0, w + 0.46, 0.38, d + 0.46, trim, TILE['crackedStone'])
    if rng.random() < 0.75:
        rooftop(rng, w, d, top, -side, trim, distant)
    if distant:
        return

    # Alternate projecting spandrels, ribbons of fins, and short runs of balcony slabs.
    style = rng.randrange(3)
    for px in (-w / 2, w / 2):
        for pz in (-d / 2, d / 2):
            k.box(px, (end - 13) / 2, pz, 0.34, end + 13 - 0.04, 0.34, trim, TILE['concrete'])
    if style == 0:
        for px in range(2, w, 2):
            k.box(px - w / 2, (end - 13) / 2, d / 2, 0.24, end + 13 - 0.04, 0.52, trim, TILE['concrete'])
    for y in range(0, end, 3 if style == 1 else 6):
        k.box(0, y, 0, w + 0.47, 0.27, d + 0.47, trim, TILE['stained'])
        if style == 2:
            k.box(side * (w / 2 - 2), y - 0.06, d / 2 + 0.35, 4.24, 0.26, 1.27,
                  tint, TILE['concrete'])
            k.box(side * (w / 2 - 2), y + 0.40, d / 2 + 0.87, 4.20, 0.66, 0.16,
                  0x6D635D, TILE['rustSteel'])

    if distance < 55 or rng.random() < 0.46:
        ivy(rng, -side * (w / 2 - 1.55), top, d / 2 + 0.18, rng.uniform(2.4, 4.3))
        if end >= 9:
            ivy(rng, side * (w / 2 - 1.7), end - 3 if style == 1 else end - 6,
                d / 2 + (0.94 if style == 2 else 0.2), 2.9)


def build_districts():
    for lot in BLOCKS:
        tower(*lot)
    k.frame(0, 0, 0)
