"""Author the ultra-detailed Blender Reclamation Overpass scene and export overpass.glb.

Every solid cover box matches `duelCover` in `packages/simulation/duel.ts` 1:1.
Run via: bash tools/duel/build.sh
"""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy
from mathutils import Euler, Vector
import kit as k
from kit import TILE, pi, tau

ROOT = Path(__file__).resolve().parents[2]

DUEL_W = 44.0
DUEL_D = 30.0

PAL = {
    'asphalt': 0x3b404c,
    'concrete': 0x9aa0a8,
    'concreteDark': 0x5c636e,
    'concreteWarm': 0xb5a694,
    'plazaStone': 0x8e9198,
    'plazaAccent': 0x767b84,
    'elysionBlue': 0x2c5c88,
    'elysionDark': 0x19314a,
    'elysionTrim': 0x73f2ff,
    'missilisViolet': 0x4e2e66,
    'missilisDark': 0x281a36,
    'missilisSteel': 0x454754,
    'missilisAmber': 0xffb347,
    'hazardYellow': 0xe8b02e,
    'goldBronze': 0xcfa044,
    'goldBright': 0xffd770,
    'rustRed': 0x8c4932,
    'rustDark': 0x523127,
    'carTeal': 0x5d7a79,
    'rubber': 0x202329,
    'sandbag': 0xa4906e,
    'oliveCrate': 0x485c50,
    'vineGreen': 0x2f5434,
    'vineBright': 0x456e3f,
    'vineDark': 0x223c27,
    'mossOlive': 0x557342,
    'woodBench': 0x7a563b,
    'glassCyan': 0x72bfd0,
    'cyanGlow': 0x71f5ff,
    'amberGlow': 0xffb84d,
    'coralGlow': 0xff6b8b,
    'whiteGlow': 0xeef9ff,
    'skylineTower': 0x2a263b,
    'skylineLit': 0x423854,
    'skylineDark': 0x191627,
}

# Exact 1:1 cover coordinates from packages/simulation/duel.ts
COVER = [
    ('C0', 'monument', 0.0, 0.0, 3.6, 2.8, 1.85),
    ('W1', 'elysionWall', -14.2, 0.0, 1.5, 4.4, 1.70),
    ('E1', 'missilisWall', 14.2, 0.0, 1.5, 4.4, 1.70),
    ('NW1', 'overpassPier', -8.6, -6.2, 2.4, 2.4, 5.60),
    ('NE1', 'overpassPier', 8.6, -6.2, 2.4, 2.4, 5.60),
    ('SW1', 'plazaColumn', -8.6, 6.2, 2.4, 2.4, 3.80),
    ('SE1', 'plazaColumn', 8.6, 6.2, 2.4, 2.4, 3.80),
    ('NW2', 'jersey', -6.2, -10.4, 3.2, 1.3, 1.22),
    ('NE2', 'jersey', 6.2, -10.4, 3.2, 1.3, 1.22),
    ('N0', 'wreck', 0.0, -11.8, 4.2, 1.8, 1.55),
    ('SW2', 'crates', -12.6, 9.6, 2.6, 1.8, 1.24),
    ('SE2', 'drums', 12.6, 9.6, 2.6, 1.8, 1.24),
    ('S0', 'shelter', 0.0, 10.6, 4.8, 1.8, 1.65),
    ('W2', 'elysionBlock', -15.4, -8.8, 2.8, 1.8, 1.60),
    ('E2', 'missilisBlock', 15.4, -8.8, 2.8, 1.8, 1.60),
]


def foliage_tuft(x: float, y: float, z: float, scale: float = 1.0):
    """Natural overgrown moss & shrub cluster (layered organic lobes instead of pointy triangles)."""
    k.section('Decor')
    seed = x * 1.37 + z * 2.13
    lobes = [
        (0.0, 0.0, 0.34, 0.22, 0.30, PAL['vineGreen']),
        (0.18, -0.10, 0.25, 0.17, 0.23, PAL['vineBright']),
        (-0.19, 0.09, 0.27, 0.19, 0.24, PAL['vineDark']),
        (0.06, 0.17, 0.22, 0.15, 0.21, PAL['mossOlive']),
        (-0.10, -0.15, 0.21, 0.14, 0.20, PAL['vineGreen']),
    ]
    for i, (ox, oz, rx, ry_h, rz, col) in enumerate(lobes):
        k.leaf_mound(
            x + ox * scale,
            y,
            z + oz * scale,
            rx * scale,
            ry_h * scale * .42,
            rz * scale,
            col,
            TILE['mottled'],
            seed=seed + i * 1.7,
        )

    # A low moss cushion supports loose, cupped leaves. Offset every whorl.
    for i in range(23):
        a = seed + i * 2.4
        t = (i + .5) / 23
        f = Vector((math.cos(a), 0, math.sin(a)))
        rise = Vector((0, 1, 0))
        span = Vector((-f.z, 0, f.x)) * scale * (.058 + .024*math.sin(i))
        axis = (.17 + .28 * t) * scale
        height = (.279 - .147*t + .035*math.cos(i)) * scale
        c = Vector((x, y+.018, z))
        root = c + f * (.31*axis)
        ridge = c + f * (.70*axis) + rise * (.89*height)
        tip = c + f * axis + rise * (.96-.56*t)*height
        k.add_mesh((0x778538,0x486431,0x727c37,0x3f572b,0x586e34)[i%5], TILE['mottled'],
                   [root, ridge+span, tip, ridge-span, ridge+rise*.03],
                   [(0,1,4), (1,2,4), (2,3,4), (3,0,4), (0,3,2,1)])


def hanging_vine(x: float, top_y: float, z: float, length: float):
    """Lush cascading ivy garland draping naturally off concrete ledges & viaduct piers."""
    k.section('Decor')
    segs = max(6, int(length * 6.0))
    prev = (x, top_y, z)
    for i in range(1, segs + 1):
        t = i / segs
        nx = x + math.sin(i * 1.05 + x) * 0.07
        ny = top_y - t * length
        nz = z + math.cos(i * 0.85 + z) * 0.04
        k.rod(prev, (nx, ny, nz), 0.024, 0.018, PAL['vineDark'], TILE['mottled'], segs=4)
        # Organic clustered ivy leaf puffs hugging the stem
        sz = (0.145 - t * 0.076)
        k.leaf_mound(
            nx + math.sin(i * 2.1) * 0.08,
            ny,
            nz + math.cos(i * 1.7) * 0.05,
            sz * 1.25,
            sz * 0.95,
            sz * 0.85,
            PAL['vineBright'] if i % 3 == 0 else PAL['vineGreen'] if i % 2 else PAL['mossOlive'],
            TILE['mottled'],
            seed=x + i * 2.3,
        )
        # Facing clusters and their folded leaves cast a broken shadow along the ledge.
        for j in range(4):
            a = i*1.618 + j*1.57 + x
            tip = Vector((math.sin(a), -.68, math.cos(a))) * sz
            base = Vector((nx, ny, nz))
            side = Vector((math.cos(a), .12, -math.sin(a))) * sz * .51
            mid = base + tip * .73 + Vector((0, sz * .28, 0))
            k.add_mesh((0x68863d, 0x7a903f, 0x39532d, 0x526d31)[(i+j)%4], TILE['mottled'],
                       [base, mid+side, base+tip*1.76, mid-side, mid+Vector((0,.028,0))],
                       [(0,1,4), (1,2,4), (2,3,4), (3,0,4), (0,3,2,1)])
        prev = (nx, ny, nz)


def rubble_cluster(x: float, z: float, seed: int = 1):
    k.section('Decor')
    chunks = [
        (0.0, 0.0, 0.34, 0.12, 0.26),
        (0.28, 0.16, 0.22, 0.09, 0.18),
        (-0.24, 0.18, 0.20, 0.08, 0.22),
        (0.12, -0.22, 0.16, 0.06, 0.14),
    ]
    for i, (ox, oz, w, h, d) in enumerate(chunks):
        k.box(
            x + ox,
            h * 0.45,
            z + oz,
            w,
            h,
            d,
            PAL['concreteDark'] if i % 2 == 0 else PAL['concreteWarm'],
            TILE['crackedStone'],
            bevel=0.02,
            ry=seed * 1.3 + i * 0.9,
            rx=(i - 1.5) * 0.08,
        )


def build_floor():
    k.frame(0, 0, 0)
    k.section('Solid')
    # Structural plaza deck tightly bounded to outer walls
    k.box(0, -0.35, 0, DUEL_W + 2.2, 0.70, DUEL_D + 2.2, PAL['plazaStone'], TILE['plaza'])

    k.section('Decor')
    # Elevated viaduct heavy concrete deck cornice & massive bridge piers descending into sunken city
    k.box(0, -1.35, 0, DUEL_W + 3.6, 1.5, DUEL_D + 3.6, PAL['concreteDark'], TILE['concrete'], bevel=0.14)
    for px in (-19.0, -6.5, 6.5, 19.0):
        for pz in (-12.5, 12.5):
            k.box(px, -7.4, pz, 3.2, 11.4, 3.2, PAL['concreteDark'], TILE['concrete'], bevel=0.18)

    # North Lane: Collapsed Highway Cracked Asphalt Strip
    k.box(0, 0.007, -10.25, DUEL_W + 1.2, 0.018, 9.5, PAL['asphalt'], TILE['asphalt'])
    # Road expansion seams, recessed storm-drain grates & curb blocks
    for x in range(-18, 19, 6):
        k.box(x, 0.019, -10.25, 0.10, 0.008, 9.2, PAL['rubber'], TILE['asphalt'])
    for gx in (-13.0, -3.5, 3.5, 13.0):
        k.box(gx, 0.014, -5.85, 0.84, 0.014, 0.42, PAL['missilisDark'], TILE['grate'], bevel=0.006)
    k.box(0, 0.051, -5.45, DUEL_W - 4.0, 0.118, 0.34, PAL['concreteWarm'], TILE['smooth'], bevel=0.025)
    for x in (-18.0, -13.5, -9.0, -4.5, 0.0, 4.5, 9.0, 13.5, 18.0):
        k.box(x, 0.022, -10.25, 2.2, 0.012, 0.20, PAL['hazardYellow'], TILE['smooth'])

    # South Lane: Overgrown Service Plaza Stone Promenade
    k.box(0, 0.006, 10.25, 28.0, 0.020, 9.5, PAL['concreteWarm'], TILE['crackedStone'])
    k.box(0, 0.051, 5.55, 28.0, 0.118, 0.34, PAL['concreteWarm'], TILE['smooth'], bevel=0.025)

    # Elysion West & Missilis East armored staging pads
    k.box(-18.2, 0.009, 0, 7.6, 0.030, 12.4, PAL['elysionDark'], TILE['gridDeck'])
    k.box(-14.4, 0.020, 0, 0.18, 0.016, 12.36, PAL['cyanGlow'], TILE['lamp'])
    k.box(18.2, 0.009, 0, 7.6, 0.030, 12.4, PAL['missilisDark'], TILE['gridDeck'])
    k.box(14.4, 0.020, 0, 0.18, 0.016, 12.36, PAL['amberGlow'], TILE['lamp'])

    # Central Goddess Plaza Medallion Ring & Team Spawn Rings (curved geometry)
    k.ring(0, 0.022, 0, 3.60, 4.20, 0.026, PAL['goldBronze'], TILE['steel'], segs=36)
    k.ring(0, 0.016, 0, 2.85, 3.55, 0.020, PAL['concreteDark'], TILE['crackedStone'], segs=32)
    k.ring(-18.2, 0.026, 0, 1.80, 2.20, 0.022, PAL['cyanGlow'], TILE['lamp'], segs=28)
    k.ring(18.2, 0.026, 0, 1.80, 2.20, 0.022, PAL['coralGlow'], TILE['lamp'], segs=28)

    # Organic foliage & rubble storytelling along curbs and corners
    for tx, tz, sc in [
        (-11.5, -5.2, 1.15), (-3.6, -5.2, 1.25), (4.4, -5.2, 1.05), (12.0, -5.2, 1.15),
        (-10.8, 5.8, 1.25), (-4.1, 5.8, 1.05), (5.2, 5.8, 1.35), (11.6, 5.8, 1.05),
        (-2.15, 1.65, 1.0), (2.15, -1.65, 1.0), (-2.05, -1.65, 0.95), (2.05, 1.65, 0.95),
        (-7.8, -14.1, 1.35), (7.4, -14.1, 1.25), (-9.5, 14.0, 1.45), (9.2, 14.0, 1.35),
        (-3.5, 14.1, 1.25), (3.8, 14.1, 1.25), (-16.2, 13.8, 1.3), (16.2, 13.8, 1.3),
    ]:
        foliage_tuft(tx, 0.0, tz, sc)

    for i, (rx, rz) in enumerate([
        (-9.8, -7.8), (9.6, -7.8), (-4.8, -11.4), (4.8, -11.4),
        (-2.4, -2.0), (2.4, 2.0), (-13.5, 8.2), (13.5, 8.2),
        (-6.2, -13.6), (6.4, -13.6),
    ]):
        rubble_cluster(rx, rz, i + 1)


def feather(side, root, tip, width, depth, col, layer):
    """Closed, ridged feather with curved rachis, fine tip and cast undercut."""
    verts = []
    faces = []
    y0, z0 = root
    dy, dz = tip[0] - y0, tip[1] - z0
    for t, size in [(0.,.62), (.33,.99), (.69,.82), (.92,.33), (1.,.028)]:
        bend = math.sin(t*pi)
        p = Vector((layer + .17*t*t - .085*bend, y0+t*dy-.12*bend, side*(z0+t*dz+.066*bend)))
        across = Vector((0, dz, -side*dy)).normalized() * width * size
        bevel = Vector((depth*size,0,0))
        verts.extend([p+across, p-bevel, p-across, p+bevel])
    for i in range(0,16,4):
        for j in range(4):
            a, b = i+j, i+(j+1)%4
            faces.append((a,b,b+4,a+4))
    faces.extend([(0,3,2,1),(16,17,18,19)])
    k.add_mesh(col, TILE['steel'], verts, faces)


def goddess_monument(x: float, z: float, w: float, d: float, h: float):
    """C0: Beveled carved stone plinth, plump sandbags, and sculpted draped golden Winged Goddess."""
    k.frame(x, 0, z)
    k.section('Solid')
    # 3-tier beveled carved marble/concrete podium matching 3.6 x 2.8 x 1.85m
    k.box(0, 0.16, 0, w, 0.32, d, PAL['concreteDark'], TILE['crackedStone'], bevel=0.04)
    k.box(0, 0.48, 0, w - 0.38, 0.32, d - 0.34, PAL['concreteWarm'], TILE['concrete'], bevel=0.035)
    k.box(0, 1.18, 0, 2.16, 1.10, 1.68, PAL['concreteWarm'], TILE['concrete'], bevel=0.03)
    # Fluted corner stone pilasters + gold frieze collar + beveled cornice crown
    for sx in (-1, 1):
        for sz in (-1, 1):
            k.box(sx * 1.02, 1.18, sz * 0.78, 0.24, 1.12, 0.24, PAL['concrete'], TILE['smooth'], bevel=0.025)
    k.box(0, 1.66, 0, 2.38, 0.10, 1.88, PAL['goldBronze'], TILE['steel'], bevel=0.015)
    k.box(0, 1.78, 0, 2.58, 0.14, 2.04, PAL['concrete'], TILE['smooth'], bevel=0.025)

    # Two staggered, pinched courses sit on top of the second step (y=.64).
    for side in (-1, 1):
        for level in (0, 1):
            y = .735 + .193*level
            tint = 0xb89e71 if level == 0 else 0xc6aa79
            for i in range(4-level):
                t = i - (3-level)*.5
                k.pillow(.69*t, y, side*(1.122-.034*level), .696, .25, .422, tint,
                         TILE['mottled'], ry=side*.07*math.sin(i+level*2))
            for i in range(3-level):
                t = i - (2-level)*.5
                k.pillow(side*(1.425-.038*level), y, t*.694, .531, .252, .71, tint,
                         TILE['mottled'], ry=side*.084*math.cos(i+level))
        # Carved bronze inset with clipped upper corners on the plaza-facing sides.
        for dx in (-.72,.72):
            k.box(dx,1.32,side*.847,.032,.37,.036,PAL['goldBronze'], TILE['steel'])
        k.box(0,1.529,side*.847,1.44,.036,.036,PAL['goldBronze'], TILE['steel'])
        k.box(0,1.117,side*.847,1.44,.036,.036,PAL['goldBronze'], TILE['steel'])
        for dx in (-.34,-.20,.20,.34):
            sig=1 if dx>0 else -1
            k.box(dx,1.32,side*.846,.194,.101,.044 if abs(dx)>.25 else .048,PAL['goldBronze'], TILE['steel'],rz=sig*.51)
        k.box(0,1.30,side*.845,.18,.18,.058,PAL['goldBright'], TILE['steel'],rz=pi/4)
    k.box(0, 1.577, 0, 2.314, .053, 1.834, 0x69573a, TILE['steel'])

    # Sculpted Golden Winged Goddess Monument (decorative above y=1.85m, inside footprint)
    k.section('Decor')
    k.box(0, 1.98, 0, 1.24, 0.26, 0.98, PAL['goldBronze'], TILE['steel'], bevel=0.03)

    for ux in (-0.82, 0.82):
        for uz in (-0.64, 0.64):
            k.box(ux, 1.87, uz, 0.20, 0.06, 0.20, PAL['missilisDark'], TILE['steel'], bevel=0.01)
            k.box(ux, 1.91, uz, 0.12, 0.03, 0.12, PAL['amberGlow'], TILE['lamp'])

    k.frame(x,0,z,.98)
    # Wind-swept drapery and a raised collar.
    rings = [
        (2.10, 0.46, 0.38, 0.25),
        (2.38, 0.40, 0.34, 0.21),
        (2.68, 0.25, 0.21, 0.154),
        (2.96, 0.28, 0.31, 0.087),
        (3.16, 0.19, 0.24, 0.04),
        (3.28, 0.13, 0.13, 0.0),
    ]
    segs = 20
    verts = []
    faces = []
    for y_r, rx_r, rz_r, pleat in rings:
        for i in range(segs):
            a = tau * i / segs
            fold = 1.0 + pleat * math.sin(a * 7.0 + y_r * 2.0)
            verts.append(Vector((rx_r * fold * math.cos(a)-.10*(y_r-2.6), y_r, rz_r * fold * math.sin(a) + .115*math.sin(y_r*6.))))
    for r_idx in range(len(rings) - 1):
        for i in range(segs):
            j = (i + 1) % segs
            a0 = r_idx * segs + i
            a1 = r_idx * segs + j
            b0 = (r_idx + 1) * segs + i
            b1 = (r_idx + 1) * segs + j
            faces.append((a0, a1, b1, b0))
    faces.append(tuple(reversed(range(segs))))
    # Cap top
    top_start = (len(rings) - 1) * segs
    faces.append(tuple(range(top_start, top_start + segs)))
    k.add_mesh(PAL['goldBright'], TILE['steel'], verts, faces, bevel=0.0)

    k.cylinder(.0,2.70,-.045,.278,.26,.110,0x9d642a,TILE['steel'],segs=16,rz=.2)
    k.cylinder(-.05,3.13,.03,.29,.22,.137,PAL['goldBronze'], TILE['steel'],segs=16,rz=.18)
    # Bowed, crowned bronze head and mantle in front of the halo.
    k.cylinder(-.121,3.297,.047,.113,.178,.213,0xb5803f, TILE['steel'],segs=12,rz=.28)
    k.cylinder(-.109,3.443,.047,.186,.108,.128,PAL['goldBright'], TILE['steel'],segs=12,rz=.25)
    k.cylinder(-.107,3.391,.047,.202,.205,.036,0xeeb751, TILE['steel'],segs=12,rz=.24)
    k.ring(.226,3.36,0,.68,.765,.057,0xcfa045,TILE['steel'],segs=36,rz=pi/2)
    for side in (-1,1):
        k.rod((-.045,3.118,side*.236),(-.23,2.80,side*.218),.107,.072,0xffcd61,TILE['steel'],8)
        k.rod((-.23,2.80,side*.218),(-.335,2.996,side*.045),.07,.059,0xc98d39,TILE['steel'],7)
        k.rod((0.,2.95,side*.13),(.03,3.73,side*1.09),.188,.109,PAL['goldBright'], TILE['steel'],8)
        # Overlapping primary feathers. Keep the shorter chipped tip on the damaged wing.
        for i,(ty,tz) in enumerate([(4.55,1.83),(4.13,1.79),(3.80,1.65),(3.48,1.49),(3.20,1.29),(2.96,1.01)]):
            if side>0 and i==0:
                ty-=.15
                tz-=.065
            feather(side,(3.33-.109*i,.56-.059*i),(ty,tz),.227-i*.012,.119,
                    [0xfbd079,0xd69a45,0xeaae56,0xc88c40,0xdca24b,0xb57a38][i],.028*i)
        for face in (-1,1):
            for i,(ty,tz) in enumerate([(3.95,1.27),(3.54,1.172),(3.22,.998),(2.985,.753)]):
                feather(side,(3.11-.08*i,.18),(ty,tz),.186,.089,
                        (0xffda75,0xeabb59,0xdd9e42,0xf6c560)[i],face*.136+.031*i)

    k.frame(x,0,z)
    foliage_tuft(-1.12, .94, .96, .78)
    foliage_tuft(1.08, .94, -.94, .72)


def elysion_barricade(x: float, z: float, w: float, d: float, h: float):
    """W1 & W2: Beveled modular Elysion blue-steel ballistic shield wall + rivets + sandbags."""
    k.frame(x, 0, z)
    k.section('Solid')
    long_z = d > w
    # Relieve the lower rear skin below the two bays to seat the sandbags on the foot.
    if long_z:
        k.box(.108, .38, 0, w-.386, .57, d-.17, PAL['elysionBlue'], TILE['steel'], bevel=.026)
        k.box(0, (h-.04+.645)*.5, 0, w-.16,h-.685,d-.16,PAL['elysionBlue'],TILE['steel'],bevel=.033)
    else:
        k.box(0, (0.24 + h - 0.14) * 0.5, 0, w - 0.16, h - 0.38, d - 0.16, PAL['elysionBlue'], TILE['steel'], bevel=0.03)
    k.box(0, 0.15, 0, w, 0.30, d, PAL['elysionDark'], TILE['steel'], bevel=0.03)
    k.box(0, h - 0.09, 0, w, 0.18, d, PAL['elysionDark'], TILE['steel'], bevel=0.035)

    for i in range(3):
        t = (i / 2 - 0.5) * 0.72
        if long_z:
            k.box(0, h * 0.5, t * d, w + 0.04, h - 0.10, 0.24, PAL['elysionDark'], TILE['steel'], bevel=0.025)
            # Angled rear stabilizing gussets
            k.tapered_box(-w * 0.42, 0.45, t * d, 0.34, 0.18, 0.08, 0.16, 0.82, PAL['elysionBlue'], TILE['steel'], bevel=0.015)
        else:
            k.box(t * w, h * 0.5, 0, 0.24, h - 0.10, d + 0.04, PAL['elysionDark'], TILE['steel'], bevel=0.025)

    if long_z:
        k.box(w / 2 - 0.03, h - 0.28, 0, 0.08, 0.10, d - 0.55, PAL['cyanGlow'], TILE['lamp'])
        k.box(-w / 2 + 0.03, h - 0.28, 0, 0.08, 0.10, d - 0.55, PAL['cyanGlow'], TILE['lamp'])
        # Tactile sculpted sandbags stacked cleanly INSIDE the two open bays between the 3 ribs (zero gusset clipping!)
        for bay_z in (-0.82, 0.82):
            for oz in (-0.28, 0.28):
                k.pillow(-.606, .374, bay_z + oz, .28, .20, .563, PAL['sandbag'], TILE['mottled'], ry=oz * 0.12)
            k.pillow(-.593, .544, bay_z, .28, .19, .62, PAL['sandbag'], TILE['mottled'], ry=0.05)
    else:
        k.box(0, h - 0.28, d / 2 - 0.03, w - 0.48, 0.10, 0.08, PAL['cyanGlow'], TILE['lamp'])
        k.box(0, h - 0.28, -d / 2 + 0.03, w - 0.48, 0.10, 0.08, PAL['cyanGlow'], TILE['lamp'])
        # Molded tactical ammo crate resting on W2 corner
        k.box(-0.62, h - 0.16, 0, 0.88, 0.34, 0.66, PAL['oliveCrate'], TILE['steel'], bevel=0.025)
        k.box(-0.62, h + 0.02, 0, 0.92, 0.06, 0.70, PAL['elysionDark'], TILE['steel'], bevel=0.012)


def missilis_barricade(x: float, z: float, w: float, d: float, h: float):
    """E1 & E2: Beveled Missilis violet-steel salvage wall + X-braces + field terminal workstation + amber beacons."""
    k.frame(x, 0, z)
    k.section('Solid')
    long_z = d > w
    k.box(0, (0.24 + h - 0.14) * 0.5, 0, w - 0.16, h - 0.38, d - 0.16, PAL['missilisViolet'], TILE['rustSteel'], bevel=0.03)
    k.box(0, 0.15, 0, w, 0.30, d, PAL['missilisDark'], TILE['steel'], bevel=0.03)
    k.box(0, h - 0.09, 0, w, 0.18, d, PAL['missilisSteel'], TILE['steel'], bevel=0.035)

    if long_z:
        for bz in (-d * 0.40, 0.0, d * 0.40):
            k.box(0, h / 2, bz, w + 0.04, h - 0.08, 0.24, PAL['missilisDark'], TILE['steel'], bevel=0.025)
        # Diagonal X-brace industrial steel stiffeners on both bays
        for bay_z in (-d * 0.20, d * 0.20):
            k.rod((-w / 2 + 0.02, 0.35, bay_z - 0.65), (-w / 2 + 0.02, h - 0.28, bay_z + 0.65), 0.04, 0.04, PAL['missilisSteel'], TILE['rustSteel'], 4)
            k.rod((-w / 2 + 0.02, h - 0.28, bay_z - 0.65), (-w / 2 + 0.02, 0.35, bay_z + 0.65), 0.04, 0.04, PAL['missilisSteel'], TILE['rustSteel'], 4)
        # Molded Missilis field computer console housing on spawn side
        k.box(w / 2 + 0.02, h * 0.72, 0.92, 0.16, 0.72, 1.06, PAL['missilisDark'], TILE['steel'], bevel=0.025)
        k.box(w / 2 + 0.14, h * 0.50, 0.92, 0.28, 0.07, 0.92, PAL['missilisSteel'], TILE['steel'], bevel=0.015, rz=-0.18)
        # Caged amber warning beacons
        k.section('Decor')
        for sz in (-1, 1):
            bz = sz * (d / 2 - 0.26)
            k.cylinder(0, h + 0.05, bz, 0.14, 0.14, 0.08, PAL['missilisDark'], TILE['steel'], 10)
            k.cylinder(0, h + 0.14, bz, 0.10, 0.08, 0.16, PAL['amberGlow'], TILE['lamp'], 10)
            k.ring(0, h + 0.14, bz, 0.11, 0.13, 0.02, PAL['rubber'], TILE['steel'], 10)
    else:
        for bx in (-w * 0.38, 0.0, w * 0.38):
            k.box(bx, h / 2, 0, 0.24, h - 0.08, d + 0.04, PAL['missilisDark'], TILE['steel'], bevel=0.025)
        k.section('Decor')
        k.cylinder(w / 2 - 0.24, h + 0.12, 0, 0.10, 0.08, 0.18, PAL['amberGlow'], TILE['lamp'], 10)


def overpass_piers_and_arch(piers):
    """NW1 & NE1 beveled concrete viaduct piers + fractured concrete box-girder overpass + cables + rebar."""
    for _, _, x, z, w, d, h in piers:
        k.frame(x, 0, z)
        k.section('Solid')
        # Beveled concrete base pedestal + main octagonal-beveled concrete viaduct shaft
        k.box(0, 0.36, 0, w, 0.72, d, PAL['concreteDark'], TILE['crackedStone'], bevel=0.06)
        k.box(0, (h + 0.30) * 0.5, 0, w - 0.22, h - 0.30, d - 0.22, PAL['concrete'], TILE['concrete'], bevel=0.14)
        # Riveted steel seismic reinforcement band at mid-height
        k.box(0, 2.55, 0, w - 0.02, 0.32, d - 0.02, PAL['missilisSteel'], TILE['rustSteel'], bevel=0.03)
        for rx in (-0.85, 0.0, 0.85):
            k.cylinder(rx, 2.55, d / 2, 0.04, 0.04, 0.06, PAL['rustDark'], TILE['steel'], 6, rx=pi / 2)
        k.section('Decor')
        # Flared beveled hammerhead bridge pier capital + steel bridge bearing pads
        k.tapered_box(0, h - 0.58, 0, w - 0.12, d - 0.12, w + 0.68, d + 0.82, 0.78, PAL['concreteWarm'], TILE['concrete'], bevel=0.06)
        k.box(0, h - 0.14, 0, w + 0.76, 0.24, d + 0.88, PAL['concrete'], TILE['smooth'], bevel=0.04)
        for bz in (-0.95, 0.95):
            k.box(0, h + 0.05, bz, 1.35, 0.14, 0.52, PAL['rubber'], TILE['rustSteel'], bevel=0.015)
        hanging_vine(w * 0.48, 4.6, -d * 0.46, 3.5)
        hanging_vine(-w * 0.48, 3.9, d * 0.46, 2.4)

    # Overhead shattered concrete box-girder overpass span (y >= 5.5m, non-colliding)
    k.frame(0, 0, -6.2)
    k.section('Decor')
    # Trapezoidal sloped concrete box-girder deck sections (authentic highway bridge cross-section!)
    for side in (-1, 1):
        # Outer cantilevered deck slab
        k.box(side * 11.2, 6.12, 0, 11.4, 0.56, 4.0, PAL['concrete'], TILE['concrete'], bevel=0.05, rz=side * 0.032)
        # Under-deck tapered box girder belly
        k.tapered_box(side * 11.2, 5.66, 0, 11.0, 2.2, 11.2, 3.5, 0.52, PAL['concreteDark'], TILE['concrete'], bevel=0.04)
        # Concrete Jersey-style bridge parapet walls on both overpass edges
        for bz in (-1.82, 1.82):
            k.tapered_box(side * 10.6, 6.72, bz, 9.8, 0.34, 9.8, 0.18, 0.72, PAL['concreteWarm'], TILE['concrete'], bevel=0.025)
        # Jagged broken fracture chunks protruding toward the center break
        for j, (fz, fw, fh) in enumerate([(-1.2, 1.3, 0.52), (-0.1, 1.8, 0.44), (1.1, 1.2, 0.50)]):
            k.box(side * 5.2, 5.95 - j * 0.04, fz, fw, fh, 0.95, PAL['concreteDark'], TILE['crackedStone'], bevel=0.03, rz=side * (0.14 + j * 0.05))
        # Curved bent rusted rebar rods bursting out of the shattered concrete fracture!
        for i in range(6):
            rz_pos = -1.45 + i * 0.58
            p0 = (side * 5.4, 5.98 + (i % 2) * 0.14, rz_pos)
            p1 = (side * 4.2, 5.75 - (i % 3) * 0.18, rz_pos + (i - 2.5) * 0.08)
            p2 = (side * 3.4, 5.47 - (i % 2) * 0.22, rz_pos + (i - 2.5) * 0.12)
            k.rod(p0, p1, 0.028, 0.026, PAL['rustRed'], TILE['rustSteel'], 5)
            k.rod(p1, p2, 0.026, 0.022, PAL['rustDark'], TILE['rustSteel'], 5)

    # Central cracked sagging bridge spine, transverse underside cross-ribs & steel H-beam longitudinal girders
    # The torn centre retains a narrow spine over the steel. Stagger exposed aggregate
    # and broken courses along the two edges, rather than fracturing the playable deck.
    vertices = []
    faces = []
    for i in range(29):
        pos = i*.4 - 5.6
        side = abs(pos)/5.6
        top = 5.72 + .52*side**3 + .09*math.sin(i*4.6) + .098*math.cos(i*2.5)
        edge = .89 + .51*side**2 + .19*math.sin(i*2.)
        vertices.extend([Vector((pos, 5.43, -.97)), Vector((pos, top+.067, -edge)),
                         Vector((pos, top, edge)), Vector((pos, 5.412+.064*math.cos(i), 1.14+.25*side))])
        if i:
            for j in range(4):
                a, b = i*4+j, i*4+(j+1)%4
                faces.append((a-4,b-4,b,a))
    faces.extend([(0,1,2,3),(115,114,113,112)])
    k.add_mesh(PAL['concrete'],TILE['crackedStone'],vertices,faces)
    for side in (-1,1):
        for i in range(4):
            px=side*(5.49+.21*i)
            edge=1.26+.16*i
            k.rod((px,6.13,edge),(px-side*.84,6.11+.11*i,edge+.16),.033,.032,PAL['rustRed'],TILE['rustSteel'],5)
            k.rod((px-side*.84,6.11+.11*i,edge+.16),(px-side*1.53,5.78+.12*i,edge+.28),.032,.024,PAL['rustDark'],TILE['rustSteel'],5)
        for py in (6.33,6.51):
            k.cable((side*5.73,py,1.71),(side*3.02,5.59,1.24),.54 if py<6.4 else .36,.026,PAL['rubber'],TILE['steel'],8)
        for pz in (-1.82,1.82):
            # Reveal joints and the thin weathered metal along the parapet.
            k.box(side*10.56,7.087,pz,9.70,.067,.235,PAL['rustDark'],TILE['rustSteel'])
            for dx in (7.54,9.5,11.46,13.42):
                k.tapered_box(side*dx,6.72,pz,.038,.36,.038,.20,.73,PAL['concreteDark'],TILE['rustConcrete'])
    for bz in (-1.08, 1.08):
        k.box(0, 5.34, bz, 32.0, 0.28, 0.24, PAL['rustDark'], TILE['rustSteel'], bevel=0.02)
        k.box(0, 5.20, bz, 31.96, 0.06, 0.34, PAL['rustRed'], TILE['rustSteel'])
    for rx in (-14.0, -11.4, -5.8, -2.6, 0.0, 2.6, 5.8, 11.4, 14.0):
        k.box(rx, 5.38, 0, 0.22, 0.24, 2.5, PAL['missilisSteel'], TILE['rustSteel'], bevel=0.015)

    # Hanging lush vines, tilted overhead highway sign gantry & tilted overpass light poles
    for vx, vlen in [(-14.1,1.7), (-7.6, 2.3), (-4.2, 1.9), (4.0, 2.1), (7.8, 2.5), (13.4,1.45)]:
        outer = abs(vx) > 5.6
        height, edge = (6.57, 2.04) if outer else (5.94, 1.44)
        for offset, factor in [(-.33,.36),(-.16,.61),(0.,1.),(.19,.54),(.37,.22)]:
            hanging_vine(vx+offset, height, edge, vlen * factor)
        foliage_tuft(vx, height-.04, edge-.12, 1.21)
        if outer:
            hanging_vine(vx, height, -edge, .86*vlen)
    # Tilted rusted highway overhead gantry sign frame hanging off the East broken deck
    k.rod((6.8, 6.9, 1.80), (6.8, 9.2, 1.80), 0.08, 0.07, PAL['rustDark'], TILE['rustSteel'], 6)
    k.rod((10.4, 6.9, 1.80), (10.4, 9.0, 1.80), 0.08, 0.07, PAL['rustDark'], TILE['rustSteel'], 6)
    k.box(8.6, 8.2, 1.82, 4.0, 1.18, 0.16, PAL['elysionDark'], TILE['rustSteel'], bevel=0.025, rz=-0.09)
    k.box(8.6, 8.2, 1.92, 3.6, 0.86, 0.04, PAL['elysionBlue'], TILE['steel'], rz=-0.09)
    for lx in (-12.5, 12.5):
        k.rod((lx, 6.8, -1.65), (lx + (0.4 if lx < 0 else -0.4), 9.6, -1.65), 0.09, 0.06, PAL['rustDark'], TILE['rustSteel'], 6)
        k.rod((lx + (0.4 if lx < 0 else -0.4), 9.6, -1.65), (lx + (0.4 if lx < 0 else -0.4), 9.5, -0.4), 0.05, 0.04, PAL['rustDark'], TILE['rustSteel'], 5)

    # Sagging catenary power cables connecting the broken overpass to the West floodlights & East salvage gantry!
    k.frame(0, 0, 0)
    k.cable((-22.4, 6.8, -9.8), (-12.5, 9.4, -7.8), 1.15, 0.028, PAL['rubber'], TILE['steel'])
    k.cable((-22.4, 6.6, -9.8), (-8.6, 5.9, -6.2), 0.85, 0.024, PAL['rubber'], TILE['steel'])
    k.cable((23.2, 8.2, -4.8), (12.5, 9.4, -7.8), 1.05, 0.028, PAL['rubber'], TILE['steel'])
    k.cable((23.2, 7.8, 4.8), (8.6, 5.9, -6.2), 1.35, 0.024, PAL['rubber'], TILE['steel'])


def plaza_column(x: float, z: float, w: float, d: float, h: float):
    """SW1 & SE1: Beveled architectural concrete & steel Plaza Gate Columns with recessed light sconces."""
    k.frame(x, 0, z)
    west = x < 0
    k.section('Solid')
    k.box(0, 0.24, 0, w, 0.48, d, PAL['concreteDark'], TILE['crackedStone'], bevel=0.04)
    k.box(0, (h + 0.20) * 0.5, 0, w - 0.24, h - 0.20, d - 0.24, PAL['concreteWarm'], TILE['concrete'], bevel=0.05)
    # Recessed decorative horizontal reveals & steel trim collar
    k.box(0, 2.86, 0, w - 0.08, 0.16, d - 0.08, PAL['elysionBlue'] if west else PAL['missilisViolet'], TILE['steel'], bevel=0.02)
    # Sconce housing & glowing tube
    k.box(0, 2.55, -d / 2 + 0.04, 1.05, 0.24, 0.18, PAL['missilisDark'], TILE['steel'], bevel=0.02)
    k.box(0, 2.55, -d / 2 - 0.03, 0.88, 0.12, 0.08, PAL['cyanGlow'] if west else PAL['amberGlow'], TILE['lamp'])
    k.section('Decor')
    k.tapered_box(0, h - 0.24, 0, w - 0.16, d - 0.16, w + 0.24, d + 0.24, 0.20, PAL['concrete'], TILE['smooth'], bevel=0.025)
    k.box(0, h - 0.055, 0, w + 0.28, 0.15, d + 0.28, PAL['concreteDark'], TILE['smooth'], bevel=0.025)


def jersey_barrier(x: float, z: float, w: float, d: float, h: float):
    """NW2 & NE2: Authentic 3-stage sloped New Jersey concrete highway barrier (chest-high 1.22m)."""
    k.frame(x, 0, z)
    k.section('Solid')
    # Wide flared vertical curb toe
    k.box(0, 0.12, 0, w, 0.24, d, PAL['concreteDark'], TILE['rustConcrete'], bevel=0.025)
    # Sloped Jersey lower taper (d -> 0.58*d)
    k.tapered_box(0, 0.44, 0, w - 0.02, d - 0.04, w - 0.08, d * 0.54, 0.42, PAL['concrete'], TILE['concrete'], bevel=0.025)
    # Tapered upper Jersey wall (0.54*d -> 0.34*d, top = 1.22m)
    k.tapered_box(0, 0.93, 0, w - 0.08, d * 0.54, w - 0.14, d * 0.34, 0.56, PAL['concreteWarm'], TILE['smooth'], bevel=0.025)
    # Drainage weep slots sculpted at base center
    k.box(0, 0.08, 0, 0.46, 0.14, d + 0.02, PAL['rubber'], TILE['asphalt'])
    k.section('Decor')
    end = 1 if x < 0 else -1
    k.rod((end * w * 0.42, h - 0.06, 0), (end * (w * 0.52 + 0.22), h + 0.06, 0.05), 0.022, 0.018, PAL['rustRed'], TILE['rustSteel'], 5)
    k.rod((end * w * 0.40, h - 0.14, -0.06), (end * (w * 0.50 + 0.16), h - 0.08, -0.10), 0.020, 0.016, PAL['rustDark'], TILE['rustSteel'], 5)
    hanging_vine(-end * w * 0.30, 1.05, d * 0.34, 0.88)
    foliage_tuft(-end * w * 0.36, 0.0, d * 0.56, 0.92)


def wrecked_sedan(x: float, z: float, w: float, d: float, h: float):
    """N0: Detailed Blender abandoned hatchback car wreck (matching refs/factions-props-ref.png center!)."""
    k.frame(x, 0, z)
    k.section('Solid')
    # Lower beveled body tub & side skirts (leaving wheel-arch clearance)
    k.box(0, 0.54, 0, 3.96, 0.48, 1.66, PAL['carTeal'], TILE['rustSteel'], bevel=0.05)
    # Wheel arch flares over all 4 tires
    for wx in (-1.24, 1.24):
        k.box(wx, 0.64, 0, 0.86, 0.30, 1.72, PAL['carTeal'], TILE['rustSteel'], bevel=0.04)
    # Sloped rusted front hood + radiator intake + dual recessed headlights
    k.tapered_box(-1.34, 0.82, 0, 1.26, 1.60, 1.12, 1.48, 0.18, PAL['rustRed'], TILE['rustConcrete'], bevel=0.03)
    k.box(-1.98, 0.56, 0, 0.10, 0.24, 0.94, PAL['rubber'], TILE['grate'], bevel=0.015)
    for hz in (-0.60, 0.60):
        k.cylinder(-1.996, 0.60, hz, 0.11, 0.11, 0.08, PAL['whiteGlow'], TILE['glass'], 10, rz=pi / 2)
        k.box(1.98, 0.64, hz, 0.08, 0.16, 0.32, PAL['rustRed'], TILE['glass'], bevel=0.01)
    # Front & rear heavy black bumpers + exhaust pipe
    k.box(-2.04, 0.32, 0, 0.16, 0.22, 1.74, PAL['rubber'], TILE['steel'], bevel=0.03)
    k.box(2.04, 0.32, 0, 0.16, 0.22, 1.74, PAL['rubber'], TILE['steel'], bevel=0.03)
    k.cylinder(2.02, 0.20, 0.52, 0.045, 0.045, 0.28, PAL['rustDark'], TILE['rustSteel'], 8, rz=pi / 2)

    # Sculpted greenhouse cabin (beveled roof, roof rack bars, angled A/C pillars, thin B-pillars, shattered cyan glass, interior seats!)
    k.tapered_box(0.42, 1.44, 0, 1.92, 1.48, 1.66, 1.32, 0.14, PAL['carTeal'], TILE['rustSteel'], bevel=0.035)
    k.box(0.42, 1.52, 0, 1.46, 0.05, 1.18, PAL['rustRed'], TILE['rustConcrete'], bevel=0.015)
    # Roof utility crossbars & stubby rear radio antenna
    for rbx in (0.04, 0.88):
        k.box(rbx, 1.56, 0, 0.07, 0.05, 1.24, PAL['rubber'], TILE['steel'])
    k.rod((1.15, 1.52, 0.0), (1.35, 1.96, -0.05), 0.014, 0.008, PAL['rubber'], TILE['steel'], 4)
    # Windshield wiper arms & rear hatch lip spoiler
    k.rod((-0.82, 0.88, -0.35), (-0.64, 1.14, -0.05), 0.016, 0.014, PAL['rubber'], TILE['steel'], 4)
    k.rod((-0.82, 0.88, 0.15), (-0.64, 1.14, 0.45), 0.016, 0.014, PAL['rubber'], TILE['steel'], 4)
    k.box(1.36, 1.48, 0, 0.24, 0.07, 1.32, PAL['elysionDark'], TILE['steel'], bevel=0.015, rz=-0.16)
    # Angled A-pillar struts & windshield
    for sz in (-0.66, 0.66):
        k.rod((-0.82, 0.84, sz), (-0.42, 1.42, sz * 0.94), 0.045, 0.04, PAL['carTeal'], TILE['rustSteel'], 6)
        k.rod((1.72, 0.84, sz), (1.32, 1.42, sz * 0.94), 0.055, 0.045, PAL['carTeal'], TILE['rustSteel'], 6)
        k.rod((0.46, 0.82, sz), (0.46, 1.42, sz * 0.94), 0.045, 0.042, PAL['carTeal'], TILE['rustSteel'], 6)
        # Side mirrors
        k.box(-0.62, 0.96, sz * 1.34, 0.12, 0.10, 0.16, PAL['rubber'], TILE['steel'], bevel=0.02)
    # Recessed windshield, rear glass, and side cabin core
    k.box(-0.60, 1.14, 0, 0.08, 0.68, 1.24, PAL['glassCyan'], TILE['glass'], rz=-0.52)
    k.box(1.52, 1.14, 0, 0.08, 0.68, 1.24, PAL['glassCyan'], TILE['glass'], rz=0.46)
    # Tilt the side panes inwards to meet both sloping screens and the steel roof.
    k.tapered_box(.445,1.105,0,2.49,1.33,1.769,1.23,.566,PAL['glassCyan'], TILE['glass'])
    for face in (-1,1):
        k.box(.43,.82,face*.736,2.69,.102,.217,PAL['carTeal'],TILE['rustSteel'],bevel=.018)
        k.box(.43,.87,face*.705,2.46,.036,.084,0x797465,TILE['steel'])
        k.box(.45,1.39,face*.675,1.89,.038,.067,PAL['rubber'],TILE['steel'])
        k.box(.00,.444,face*.846,1.65,.061,.051,0x25212a,TILE['steel'])
        k.box(.433,.602,face*.865,.027,.472,.025,0x272531,TILE['steel'])
        k.box(.24,.748,face*.885,.197,.044,.045,0xaba692,TILE['steel'],bevel=.009)
        k.box(.96,.748,face*.87,.161,.038,.044,0xaba692,TILE['steel'],bevel=.009)
        k.rod((1.06,.886,face*.676),(.994,1.39,face*.628),.024,.025,0x373439,TILE['steel'],5)
    # Interior bucket seats & steering wheel silhouettes visible through windows
    k.box(0.08, 1.02, -0.34, 0.42, 0.48, 0.44, PAL['rustDark'], TILE['mottled'], bevel=0.04)
    k.box(0.08, 1.02, 0.34, 0.42, 0.48, 0.44, PAL['rustDark'], TILE['mottled'], bevel=0.04)
    # Slightly ajar driver-side door detail (stays cleanly inside 1.8m collision box!)
    k.box(-.105, .59, .839, 1.01, .485, .061, PAL['carTeal'], TILE['rustSteel'], bevel=.02, ry=-.044)

    # 4 Detailed tires + alloy rims + 5 wheel spokes
    for wx in (-1.24, 1.24):
        for wz in (-0.76, 0.76):
            k.cylinder(wx, 0.33, wz, 0.33, 0.33, 0.24, PAL['rubber'], TILE['asphalt'], 16, rx=pi / 2, bevel=0.03)
            side = math.copysign(1.,wz)
            k.cylinder(wx,.33,side*.875,.205,.205,.021,0x504947,TILE['rustSteel'],16,rx=pi/2)
            k.ring(wx,.33,side*.888,.168,.202,.012,0x918674,TILE['steel'],16,rx=pi/2)
            k.cylinder(wx,.33,side*.89,.066,.066,.015,0x7c6754,TILE['rustSteel'],8,rx=pi/2)
            for i in range(5):
                a=i*tau/5
                k.box(wx+.116*math.sin(a),.33+.116*math.cos(a),side*.89,.042,.088,.009,0x958e87,TILE['steel'],rz=-a)

    foliage_tuft(-1.82, 0.0, 0.96, 0.92)
    foliage_tuft(1.68, 0.0, -0.96, 0.96)


def transit_shelter(x: float, z: float, w: float, d: float, h: float):
    """S0: Detailed abandoned transit shelter with 5-segment curved arched canopy, shattered glass & slatted bench."""
    k.frame(x, 0, z)
    k.section('Solid')
    k.box(0, 0.14, 0, w, 0.28, d, PAL['concreteDark'], TILE['crackedStone'], bevel=0.03)
    # Beveled steel rear frame + vertical mullions + lower kickplate
    k.box(0, 0.96, 0.56, w - 0.18, 1.38, 0.28, PAL['missilisSteel'], TILE['steel'], bevel=0.02)
    k.box(0, 0.42, 0.56, w - 0.22, 0.32, 0.32, PAL['elysionDark'], TILE['steel'], bevel=0.02)
    k.box(0, 1.04, 0.56, w - 0.46, 0.92, 0.34, PAL['glassCyan'], TILE['glass'])
    for mx in (-1.45, 0.0, 1.45):
        k.box(mx, 0.98, 0.56, 0.10, 1.40, 0.38, PAL['elysionDark'], TILE['steel'], bevel=0.015)
    for sx in (-1, 1):
        k.box(sx * (w / 2 - 0.16), 0.95, 0, 0.22, 1.34, d - 0.14, PAL['missilisSteel'], TILE['steel'], bevel=0.02)
        k.box(sx * (w / 2 - 0.16), 1.00, 0, 0.26, 0.92, d - 0.58, PAL['glassCyan'], TILE['glass'])

    # Slatted wooden waiting bench + curved steel armrests
    for bz in (-0.50, -0.34, -0.18):
        k.box(0, 0.56, bz, w - 0.92, 0.055, 0.12, PAL['woodBench'], TILE['wood'], bevel=0.01)
    for bx in (-1.55, 0.0, 1.55):
        k.box(bx, 0.36, -0.34, 0.10, 0.38, 0.48, PAL['rubber'], TILE['steel'], bevel=0.015)
        k.box(bx, 0.72, -0.34, 0.07, 0.06, 0.46, PAL['missilisSteel'], TILE['steel'], bevel=0.01)

    # Decorative overhead curved 5-segment arched canopy & tubular steel ribs (y >= 3.2m)
    k.section('Decor')
    for px in (-w / 2 + 0.16, -0.8, 0.8, w / 2 - 0.16):
        k.cylinder(px, 2.48, 0.58, 0.065, 0.065, 1.92, PAL['missilisSteel'], TILE['rustSteel'], 8)
    # 5-segment arched glass-and-steel shelter roof
    arch_segs = [
        (-1.05, 3.22, -0.44),
        (-0.54, 3.44, -0.22),
        (0.0, 3.52, 0.0),
        (0.54, 3.44, 0.22),
        (1.05, 3.22, 0.44),
    ]
    for idx, (az, ay, arx) in enumerate(arch_segs):
        k.box(0, ay, az, w + (0.52 if idx % 2 == 0 else 0.51), 0.08, 0.58, PAL['concreteDark'], TILE['rustSteel'], bevel=0.012, rx=arx)
    # Curved structural steel arch ribs under canopy
    for rx_pos in (-w / 2 + 0.16, 0.0, w / 2 - 0.16):
        for idx, (az, ay, arx) in enumerate(arch_segs):
            k.box(rx_pos, ay - 0.06, az, 0.10 if idx % 2 == 0 else 0.092, 0.10, 0.54, PAL['elysionDark'], TILE['steel'], rx=arx)
    # Header lightbox frame atop canopy
    k.box(0, 3.88, -0.82, 3.68, 0.74, 0.20, PAL['elysionDark'], TILE['steel'], bevel=0.025)
    k.box(0, 3.36, 0.0, 2.8, 0.07, 0.12, PAL['cyanGlow'], TILE['lamp'])


def supply_crates(x: float, z: float, w: float, d: float, h: float):
    """SW2: Molded Pelican-style Elysion military supply cases + corner bumpers + sandbags (1.24m)."""
    k.frame(x, 0, z)
    k.section('Solid')
    # Case 1 (olive military chest with raised reinforcement ribs & latches)
    k.box(-0.56, 0.34, 0, 1.32, 0.66, 1.48, PAL['oliveCrate'], TILE['steel'], bevel=0.04)
    k.box(-0.56, 0.66, 0, 1.38, 0.08, 1.54, PAL['elysionDark'], TILE['steel'], bevel=0.02)
    for rz in (-0.42, 0.42):
        k.box(-0.56, 0.34, rz, 1.36, 0.52, 0.10, PAL['elysionDark'], TILE['steel'])
    # Case 2 (dark tactical case)
    k.box(0.68, 0.34, 0.12, 1.12, 0.66, 1.32, PAL['elysionDark'], TILE['steel'], bevel=0.04)
    # Upper angled Elysion blue case (top = 1.24m)
    k.box(-0.22, 0.96, -0.08, 1.42, 0.54, 1.12, PAL['elysionBlue'], TILE['steel'], bevel=0.04)
    k.box(-0.22, 1.21, -0.08, 1.48, 0.07, 1.18, PAL['elysionDark'], TILE['steel'], bevel=0.018)
    k.box(-0.22, 0.96, 0.49, 1.08, 0.09, 0.05, PAL['cyanGlow'], TILE['lamp'])
    # Plump sandbags resting beside upper crate
    k.pillow(0.76, 0.80, -0.22, 0.72, 0.24, 0.42, PAL['sandbag'], TILE['mottled'], ry=0.12)
    k.pillow(0.74, 1.00, -0.18, 0.64, 0.22, 0.38, PAL['sandbag'], TILE['mottled'], ry=-0.08)


def salvage_drums(x: float, z: float, w: float, d: float, h: float):
    """SE2: Detailed Missilis spoked cable reel drum on A-frame cradle + diagnostic power unit (1.24m)."""
    k.frame(x, 0, z)
    k.section('Solid')
    # Cable reel dual circular flanges + spokes + ribbed wound cable core + steel cradle
    for fx in (-0.54, 0.16):
        k.cylinder(fx, 0.62, 0, 0.62, 0.62, 0.10, PAL['missilisSteel'], TILE['rustSteel'], 20, rz=pi / 2, bevel=0.02)
        k.cylinder(fx, 0.62, 0, 0.16, 0.16, 0.14, PAL['hazardYellow'], TILE['steel'], 12, rz=pi / 2)
        for s in range(4):
            a = s * pi / 4
            k.box(fx, 0.62, 0, 0.112 + s * 0.003, 1.12, 0.07, PAL['missilisDark'], TILE['steel'], rx=a)
    k.cylinder(-.19, .62, 0, .437, .437, .688, PAL['rubber'], TILE['grate'],18,rz=pi/2)
    # Individually ribbed cable wraps on drum axle
    for cx in (-0.42, -0.30, -0.18, -0.06, 0.06):
        k.cylinder(cx, 0.62, 0, 0.49, 0.49, 0.10, PAL['rubber'], TILE['grate'], 18, rz=pi / 2, bevel=0.025)
    # Steel A-frame drum cradle base
    k.box(-0.19, 0.08, 0, 0.92, 0.16, 1.24, PAL['missilisDark'], TILE['steel'], bevel=0.02)
    # Missilis diagnostic power generator crate
    k.box(0.78, 0.54, 0.08, 0.96, 1.06, 1.28, PAL['missilisViolet'], TILE['steel'], bevel=0.04)
    k.box(0.78, 1.12, 0.08, 1.02, 0.14, 1.34, PAL['hazardYellow'], TILE['steel'], bevel=0.025)
    # Side cooling louvres on generator crate
    for gy in (0.36, 0.56, 0.76):
        k.box(1.27, gy, 0.08, 0.05, 0.08, 0.86, PAL['rubber'], TILE['grate'])


def build_perimeter():
    """Four iconic NIKKE perimeter facades: Elysion Blast Gate, Missilis Tower Crane Rig, Broken Highway Parapet, Reclamation Billboard."""
    hw = DUEL_W / 2
    hd = DUEL_D / 2

    # 1. WEST WALL (x = -22): Elysion Forward Post armored military blast wall + watchtower + razor wire
    k.frame(-hw, 0, 0)
    k.section('Solid')
    k.box(-0.6, 1.75, 0, 1.2, 3.5, DUEL_D + 2.0, PAL['elysionDark'], TILE['steel'], bevel=0.05)
    for bz in (-12.5, -5.2, 5.2, 12.5):
        k.box(-0.06, 1.79, bz, 0.46, 3.62, 0.58, PAL['elysionBlue'], TILE['steel'], bevel=0.035)
    # Recessed armored blast gate with hydraulic lock bars & armored blast hinges
    k.box(-0.15, 1.70, 0, 0.50, 3.10, 8.20, PAL['elysionBlue'], TILE['gridDeck'], bevel=0.03)
    k.box(0.08, 1.70, 0, 0.26, 3.06, 0.24, PAL['elysionDark'], TILE['steel'])
    for hy in (0.95, 2.35):
        k.cylinder(0.12, hy, -2.2, 0.07, 0.07, 3.2, PAL['concrete'], TILE['steel'], 8, rx=pi / 2)
        k.cylinder(0.12, hy, 2.2, 0.07, 0.07, 3.2, PAL['concrete'], TILE['steel'], 8, rx=pi / 2)
    k.box(0.08, 3.26, 0, 0.24, 0.22, 8.60, PAL['cyanGlow'], TILE['lamp'])
    k.box(0.05, 1.75, -4.3, 0.58, 3.66, 0.72, PAL['elysionBlue'], TILE['steel'], bevel=0.04)
    k.box(0.05, 1.75, 4.3, 0.58, 3.66, 0.72, PAL['elysionBlue'], TILE['steel'], bevel=0.04)

    k.section('Decor')
    # Angled barbed-wire security fence posts along West blast wall crest
    for bz in range(-14, 15, 4):
        k.rod((-0.3, 3.5, bz), (0.2, 4.25, bz), 0.035, 0.03, PAL['missilisSteel'], TILE['steel'], 5)
    for wy in (3.85, 4.15):
        k.rod((0.1, wy, -14.5), (0.1, wy, 14.5), 0.022, 0.022, PAL['concrete'], TILE['steel'], 4)
    # Quad-head articulated cyan floodlight towers (z = ±9.8)
    for lz in (-9.8, 9.8):
        k.cylinder(-0.8, 3.49, lz, 0.22, 0.14, 7.02, PAL['missilisSteel'], TILE['steel'], 10)
        k.box(-0.8, 1.4, lz, 0.48, 0.62, 0.48, PAL['elysionDark'], TILE['steel'], bevel=0.03)
        k.box(-0.32, 6.9, lz, 0.48, 0.92, 1.56, PAL['elysionDark'], TILE['steel'], bevel=0.03)
        # 4 distinct floodlight lamp housings
        for fy in (-0.22, 0.22):
            for fz in (-0.38, 0.38):
                k.box(-0.04, 6.9 + fy, lz + fz, 0.14, 0.30, 0.58, PAL['cyanGlow'], TILE['lamp'])
    # Security watchtower grounded on heavy cantilevered steel I-beam support brackets (never floating!)
    k.box(-2.9, 4.3, -3.2, 3.4, 2.3, 4.0, PAL['elysionDark'], TILE['steel'], bevel=0.06)
    for sz in (-4.8, -1.6):
        k.box(-2.4, 1.6, sz, 0.36, 3.4, 0.36, PAL['missilisSteel'], TILE['steel'], bevel=0.02)
        k.rod((-0.8, 0.6, sz), (-4.2, 3.15, sz), 0.14, 0.14, PAL['missilisSteel'], TILE['rustSteel'], 6)
    k.box(-2.5, 0.0, -3.2, 3.8, 0.55, 5.2, PAL['concreteDark'], TILE['concrete'], bevel=0.05)
    k.box(-1.18, 4.45, -3.2, 0.16, 0.76, 2.5, PAL['glassCyan'], TILE['glass'])
    k.box(-2.9, 5.55, -3.2, 3.7, 0.22, 4.3, PAL['elysionBlue'], TILE['steel'], bevel=0.04)
    k.cylinder(-2.8, 7.0, -4.2, 0.08, 0.05, 3.0, PAL['concrete'], TILE['steel'], 8)
    k.cylinder(-2.3, 6.6, -2.0, 0.55, 0.12, 0.26, PAL['concrete'], TILE['steel'], 14, rz=-0.95)

    # 2. EAST WALL (x = +22): Missilis Industry Salvage Bulkhead + Grounded Apron + X-Truss Gantry + Full Lattice Tower Crane!
    k.frame(hw, 0, 0)
    k.section('Solid')
    k.box(0.6, 1.75, 0, 1.2, 3.5, DUEL_D + 2.0, PAL['missilisDark'], TILE['rustSteel'], bevel=0.05)
    k.box(0.15, 1.70, 0, 0.50, 3.10, 8.20, PAL['missilisViolet'], TILE['grate'], bevel=0.03)
    k.box(-0.08, 3.28, 0, 0.24, 0.20, 8.60, PAL['amberGlow'], TILE['lamp'])

    k.section('Decor')
    # Grounded concrete salvage loading deck apron supporting exterior containers & yellow tower crane!
    k.box(4.2, -0.55, 0, 7.6, 1.1, DUEL_D + 2.4, PAL['concreteDark'], TILE['concrete'], bevel=0.08)
    for pz in (-11.5, 0.0, 11.5):
        k.box(6.2, -6.8, pz, 2.2, 11.8, 2.2, PAL['concreteDark'], TILE['concrete'], bevel=0.14)
    # Corrugated ribbed shipping containers behind East wall
    for cx, cy, cz, cw, ch, cd, col in [
        (3.5, 1.59, -8.5, 3.4, 3.22, 7.4, PAL['missilisViolet']),
        (3.5, 1.59, 8.5, 3.4, 3.22, 7.4, PAL['rustRed']),
        (3.5, 4.6, 8.0, 3.2, 2.8, 6.8, PAL['hazardYellow']),
    ]:
        k.box(cx, cy, cz, cw, ch, cd, col, TILE['rustSteel'], bevel=0.05)
        for rz in range(-3, 4):
            k.box(cx - cw / 2 - 0.04, cy, cz + rz * 0.95, 0.08, ch - 0.35, 0.24, col, TILE['steel'])

    # Full 3D Steel X-Truss Salvage Gantry with catwalk & work lamps
    for gz in (-4.8, 4.8):
        for gx in (1.1, 2.3):
            k.box(gx, 4.18, gz, 0.26, 8.44, 0.26, PAL['rustDark'], TILE['rustSteel'], bevel=0.02)
        for gy in (1.8, 3.8, 5.8, 7.4):
            k.rod((1.1, gy - 0.9, gz), (2.3, gy + 0.9, gz), 0.05, 0.05, PAL['rustRed'], TILE['rustSteel'], 4)
            k.rod((2.3, gy - 0.9, gz), (1.1, gy + 0.9, gz), 0.05, 0.05, PAL['rustRed'], TILE['rustSteel'], 4)
        k.cylinder(1.1, 8.55, gz, 0.16, 0.12, 0.32, PAL['amberGlow'], TILE['lamp'], 10)
    # Overhead truss beam + catwalk + handrail
    for gy in (7.4, 8.2):
        k.box(1.1, gy, 0, 0.22, 0.22, 10.6, PAL['rustDark'], TILE['rustSteel'])
        k.box(2.3, gy, 0, 0.22, 0.22, 10.6, PAL['rustDark'], TILE['rustSteel'])
    for bz in (-3.6, -1.2, 1.2, 3.6):
        k.rod((1.1, 7.4, bz - 1.0), (1.1, 8.2, bz + 1.0), 0.045, 0.045, PAL['rustRed'], TILE['rustSteel'], 4)
        k.rod((1.1, 8.2, bz - 1.0), (1.1, 7.4, bz + 1.0), 0.045, 0.045, PAL['rustRed'], TILE['rustSteel'], 4)
    k.box(1.7, 7.42, 0, 1.3, 0.10, 10.2, PAL['missilisSteel'], TILE['gridDeck'])
    k.box(1.0, 7.26, 0, 0.22, 0.14, 4.2, PAL['amberGlow'], TILE['lamp'])

    # Detailed Open-Lattice Yellow Tower Crane (4 vertical corner chords + X-truss + glass cab + counterweight + jib!)
    cx, cz = 5.2, -3.5
    for dx in (-0.52, 0.52):
        for dz in (-0.52, 0.52):
            k.box(cx + dx, 7.6, cz + dz, 0.14, 10.6, 0.14, PAL['hazardYellow'], TILE['rustSteel'])
    for cy in range(3, 13, 2):
        k.rod((cx - 0.52, cy, cz - 0.52), (cx + 0.52, cy + 1.8, cz - 0.52), 0.04, 0.04, PAL['hazardYellow'], TILE['rustSteel'], 4)
        k.rod((cx + 0.52, cy, cz - 0.52), (cx - 0.52, cy + 1.8, cz - 0.52), 0.04, 0.04, PAL['hazardYellow'], TILE['rustSteel'], 4)
        k.rod((cx - 0.52, cy, cz + 0.52), (cx - 0.52, cy + 1.8, cz - 0.52), 0.04, 0.04, PAL['hazardYellow'], TILE['rustSteel'], 4)
    # Crane glass operator cab + concrete counterweight block + cat-head apex
    k.box(cx - 0.4, 11.4, cz + 0.8, 1.3, 1.5, 1.2, PAL['missilisDark'], TILE['steel'], bevel=0.04)
    k.box(cx - 1.02, 11.5, cz + 0.8, 0.10, 0.9, 0.9, PAL['glassCyan'], TILE['glass'])
    k.box(cx + 2.6, 12.2, cz, 2.2, 1.2, 1.4, PAL['concreteDark'], TILE['concrete'], bevel=0.05)
    k.tapered_box(cx, 14.0, cz, 1.1, 1.1, 0.25, 0.25, 2.4, PAL['hazardYellow'], TILE['rustSteel'])
    # Angled lattice jib boom reaching over the East wall + guy wires + hanging hook!
    k.rod((cx + 3.2, 12.6, cz), (cx - 8.6, 14.4, cz + 1.2), 0.16, 0.12, PAL['hazardYellow'], TILE['rustSteel'], 6)
    k.rod((cx + 3.2, 11.9, cz - 0.38), (cx - 8.6, 13.7, cz + 0.82), 0.10, 0.08, PAL['hazardYellow'], TILE['rustSteel'], 5)
    k.rod((cx + 3.2, 11.9, cz + 0.38), (cx - 8.6, 13.7, cz + 1.58), 0.10, 0.08, PAL['hazardYellow'], TILE['rustSteel'], 5)
    k.rod((cx, 15.1, cz), (cx - 7.8, 14.3, cz + 1.1), 0.04, 0.04, PAL['rubber'], TILE['steel'], 4)
    k.rod((cx, 15.1, cz), (cx + 3.2, 12.8, cz), 0.04, 0.04, PAL['rubber'], TILE['steel'], 4)
    k.rod((cx - 6.8, 13.8, cz + 1.0), (cx - 6.8, 9.6, cz + 1.0), 0.035, 0.035, PAL['rubber'], TILE['steel'], 4)
    k.box(cx - 6.8, 9.4, cz + 1.0, 0.44, 0.56, 0.34, PAL['hazardYellow'], TILE['rustSteel'], bevel=0.04)
    # Suspended Missilis armored salvage crate hanging from crane sling cables!
    for sx in (-0.95, 0.95):
        for sz in (-0.58, 0.58):
            k.rod((cx - 6.8, 9.2, cz + 1.0), (cx - 6.8 + sx, 7.65, cz + 1.0 + sz), 0.022, 0.022, PAL['rubber'], TILE['steel'], 4)
    k.box(cx - 6.8, 7.15, cz + 1.0, 2.1, 1.15, 1.35, PAL['missilisViolet'], TILE['rustSteel'], bevel=0.04)
    k.box(cx - 6.8, 7.15, cz + 1.0, 2.18, 0.20, 1.42, PAL['hazardYellow'], TILE['steel'])
    # Cylindrical industrial pressure tanks mounted along East salvage bulkhead exterior
    for tz in (-12.2, -10.8):
        k.cylinder(1.5, 2.1, tz, 0.55, 0.55, 3.6, PAL['missilisSteel'], TILE['rustSteel'], 14, bevel=0.04)
        k.ring(1.5, 3.3, tz, 0.54, 0.62, 0.12, PAL['hazardYellow'], TILE['steel'], 14)

    # 3. NORTH WALL (z = -15): Broken Concrete Highway Parapet + Tubular Guardrail + Reflector Bollards + Cobra Streetlamps
    k.frame(0, 0, -hd)
    k.section('Solid')
    k.tapered_box(0, 0.87, -0.45, DUEL_W + 0.02, 1.0, DUEL_W + 0.02, 0.78, 1.78, PAL['concrete'], TILE['concrete'], bevel=0.05)
    k.box(0, 1.82, -0.45, DUEL_W + 0.06, 0.16, 0.96, PAL['concreteWarm'], TILE['smooth'], bevel=0.03)
    for px in (-22.0, -11.0, 0.0, 11.0, 22.0):
        k.box(px, 1.50, -0.50, 1.18, 3.08, 1.18, PAL['concreteDark'], TILE['crackedStone'], bevel=0.05)
    k.section('Decor')
    k.rod((-21.5, 2.28, -0.45), (21.5, 2.28, -0.45), 0.055, 0.055, PAL['rustDark'], TILE['rustSteel'], 6)
    for rx in range(-18, 19, 4):
        if rx in (-11, 0, 11):
            continue
        k.rod((rx, 1.86, -0.45), (rx, 2.28, -0.45), 0.04, 0.04, PAL['rustDark'], TILE['rustSteel'], 5)
    # Rusted highway reflector posts & tilted safety drum tucked flush against parapet
    for bx in (-16.5, -5.5, 5.5, 16.5):
        k.cylinder(bx, 0.42, 0.24, 0.07, 0.06, 0.84, PAL['rustDark'], TILE['rustSteel'], 8)
        k.cylinder(bx, 0.70, 0.24, 0.075, 0.075, 0.14, PAL['hazardYellow'], TILE['smooth'], 8)
    # Overturned rusted oil drum tucked harmlessly in North-West parapet corner
    k.cylinder(-19.8, 0.30, 0.45, 0.28, 0.28, 0.84, PAL['rustRed'], TILE['rustSteel'], 14, rz=pi / 2, ry=0.45, bevel=0.02)
    for lx in (-11.0, 11.0):
        k.cylinder(lx, 4.4, -0.75, 0.14, 0.09, 5.4, PAL['rustDark'], TILE['rustSteel'], 8)
        k.rod((lx, 7.0, -0.75), (lx, 7.15, 0.95), 0.07, 0.05, PAL['rustDark'], TILE['rustSteel'], 6)
        k.box(lx, 7.08, 1.05, 0.42, 0.16, 0.68, PAL['missilisDark'], TILE['steel'], bevel=0.03)
        k.box(lx, 6.98, 1.05, 0.34, 0.08, 0.54, PAL['amberGlow'], TILE['lamp'])

    # 4. SOUTH WALL (z = +15): Weathered Brick Retaining Wall + Planters + Ticket Kiosk + Raised Truss Billboard Gantry
    k.frame(0, 0, hd)
    k.section('Solid')
    k.box(0, 1.19, 0.50, DUEL_W + 0.02, 2.42, 1.0, PAL['concreteWarm'], TILE['brick'], bevel=0.04)
    k.box(0, 2.48, 0.50, DUEL_W + 0.06, 0.22, 1.16, PAL['concreteDark'], TILE['smooth'], bevel=0.04)
    k.section('Decor')
    # Concrete rooftop planter troughs overflowing with lush organic greenery & ivy drapes
    for ix in (-15.0, -8.8, 8.8, 15.0):
        k.box(ix, 2.74, 0.48, 3.2, 0.34, 0.86, PAL['concreteDark'], TILE['crackedStone'], bevel=0.03)
        foliage_tuft(ix - 0.85, 2.86, 0.32, 1.45)
        foliage_tuft(ix + 0.05, 2.88, 0.38, 1.55)
        foliage_tuft(ix + 0.90, 2.86, 0.32, 1.35)
        hanging_vine(ix - 0.3, 2.55, -0.05, 1.55)
        hanging_vine(ix + 0.4, 2.55, -0.05, 1.15)
    # Battered NIKKE Surface Transit Vending / Ticket Kiosk flush against the South brick wall
    k.box(-5.4, 1.04, -0.26, 1.24, 2.08, 0.52, PAL['elysionBlue'], TILE['steel'], bevel=0.03)
    k.box(-5.4, 1.38, -0.53, 0.96, 0.86, 0.06, PAL['glassCyan'], TILE['glass'])
    k.box(-5.4, 0.56, -0.53, 0.86, 0.34, 0.06, PAL['elysionDark'], TILE['grate'])
    k.box(-5.4, 1.94, -0.53, 0.98, 0.14, 0.05, PAL['cyanGlow'], TILE['lamp'])
    # Full Steel-Truss Billboard Gantry raised to y=4.95 so catwalk handrail NEVER obscures billboard text!
    for gx in (-5.2, 0.0, 5.2):
        k.box(gx, 4.55, 0.68, 0.36, 4.3, 0.36, PAL['missilisSteel'], TILE['rustSteel'], bevel=0.025)
    # Diagonal steel rear bracing behind the Reclamation billboard
    for bx in (-5.0, 0.0):
        k.rod((bx, 2.7, 0.72), (bx + 5.0, 6.2, 0.72), 0.05, 0.05, PAL['rustDark'], TILE['rustSteel'], 4)
        k.rod((bx + 5.0, 2.7, 0.72), (bx, 6.2, 0.72), 0.05, 0.05, PAL['rustDark'], TILE['rustSteel'], 4)
    k.box(0, 4.95, 0.55, 11.4, 3.12, 0.34, PAL['elysionDark'], TILE['steel'], bevel=0.04)
    # Maintenance catwalk deck & low guardrail cleanly BELOW the billboard bottom edge (y <= 3.36 < 3.52)
    k.box(0, 2.76, -0.18, 11.2, 0.10, 0.88, PAL['missilisSteel'], TILE['gridDeck'])
    k.rod((-5.4, 3.32, -0.58), (5.4, 3.32, -0.58), 0.028, 0.028, PAL['rustDark'], TILE['steel'], 5)
    for rx in (-5.4, -1.8, 1.8, 5.4):
        k.rod((rx, 2.76, -0.58), (rx, 3.32, -0.58), 0.028, 0.028, PAL['rustDark'], TILE['steel'], 5)
    for sx in (-3.4, 0.0, 3.4):
        k.rod((sx, 6.52, 0.52), (sx, 6.70, -0.24), 0.04, 0.035, PAL['rustDark'], TILE['steel'], 5)
        k.box(sx, 6.64, -0.26, 0.44, 0.16, 0.36, PAL['amberGlow'], TILE['lamp'], bevel=0.02)


def build_skyline():
    """Sunken ruined city + dense multi-tier NIKKE skyscrapers + collapsed highway ramps + Orbital Space Elevator Spire."""
    k.frame(0, 0, 0)
    k.section('Skyline')
    # Expansive sunken ruined urban basin floor & street grid lines
    k.box(0, -13.2, 0, 260, 1.0, 260, PAL['skylineDark'], TILE['asphalt'])
    # Collapsed elevated highway approaches extending beyond the West/East viaduct into the ruins!
    for hx, hz, hl, hy, hry in [
        (-42.0, -6.2, 28.0, 4.2, 0.0),
        (44.0, -6.2, 24.0, 3.6, 0.0),
        (0.0, -44.0, 116.0, -6.5, 0.14),
        (-38.0, 24.0, 68.0, -7.2, -0.32),
        (42.0, 30.0, 64.0, -7.4, 0.28),
    ]:
        k.box(hx, hy, hz, hl, 1.0, 4.6, PAL['skylineTower'], TILE['concrete'], ry=hry)
        # Support columns under ruined highway spans
        for off in (-hl * 0.32, hl * 0.32):
            px = hx + off * math.cos(hry)
            pz = hz - off * math.sin(hry)
            k.box(px, (hy - 13.0) * 0.5, pz, 2.2, hy + 13.2, 2.2, PAL['skylineDark'], TILE['concrete'])

    # Monumental NIKKE Orbital Space Elevator Spire at (2, 0, -96) with 4 swept architectural stabilizing fins + double halo!
    k.frame(2.0, 0, -96.0)
    k.cylinder(0, 2.0, 0, 11.0, 4.4, 32.0, PAL['skylineTower'], TILE['steel'], segs=12)
    k.cylinder(0, 35.0, 0, 4.0, 1.8, 46.0, PAL['skylineLit'], TILE['steel'], segs=12)
    for i in range(4):
        a = i * pi / 2 + pi / 4
        k.tapered_box(
            math.cos(a) * 6.5,
            3.5,
            math.sin(a) * 6.5,
            6.5,
            1.6,
            1.4,
            0.8,
            26.0,
            PAL['skylineLit'],
            TILE['steel'],
            ry=-a,
        )
    # Keep ribs and their inset glow against the taper instead of floating in front of it.
    for i in range(12):
        angle = i * tau / 12
        dx, dz = math.cos(angle), math.sin(angle)
        k.rod((4.05*dx, 12, 4.05*dz), (1.84*dx, 58, 1.84*dz), .39, .17,
              PAL['skylineLit'] if i % 2 == 0 else PAL['skylineDark'], TILE['steel'], 5)
        if i % 3 == 0:
            for bottom, top in [(15, 20), (22, 32), (33, 47), (48, 56)]:
                def rail(y):
                    radius = 4.40 - .052 * (y - 12)
                    return (dx * radius, y, dz * radius)
                k.rod(rail(bottom), rail(top), .132, .096, PAL['cyanGlow'], TILE['lamp'], 5)
    for y in (16., 22., 32.5, 47.5, 56.):
        rad = 4.0 - 2.2 * (y-12.) / 46
        k.cylinder(0, y, 0, rad+.56, rad+.37, .7, PAL['skylineTower'], TILE['steel'], 12)
    k.ring(0, 21.5, 0, 10.6, 11.9, 0.36, PAL['cyanGlow'], TILE['lamp'], segs=40, rx=0.28)
    k.ring(0, 21.5, 0, 12.6, 13.1, 0.22, PAL['elysionTrim'], TILE['lamp'], segs=36, rx=0.28)

    from skyline import build_districts

    build_districts()


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    k.reset()

    build_floor()
    build_perimeter()
    build_skyline()

    piers = [c for c in COVER if c[1] == 'overpassPier']
    overpass_piers_and_arch(piers)

    for _, kind, x, z, w, d, h in COVER:
        if kind == 'monument':
            goddess_monument(x, z, w, d, h)
        elif kind in ('elysionWall', 'elysionBlock'):
            elysion_barricade(x, z, w, d, h)
        elif kind in ('missilisWall', 'missilisBlock'):
            missilis_barricade(x, z, w, d, h)
        elif kind == 'plazaColumn':
            plaza_column(x, z, w, d, h)
        elif kind == 'jersey':
            jersey_barrier(x, z, w, d, h)
        elif kind == 'wreck':
            wrecked_sedan(x, z, w, d, h)
        elif kind == 'crates':
            supply_crates(x, z, w, d, h)
        elif kind == 'drums':
            salvage_drums(x, z, w, d, h)
        elif kind == 'shelter':
            transit_shelter(x, z, w, d, h)

    objs = k.flush_to_scene()
    from occlusion import bake, reflections
    tree = bake(objs)
    reflections(tree, objs, ROOT / '.cache/overpass-src/court.rgba')
    total_tris = sum(len(o.data.polygons) for o in objs)
    print(f'Reclamation Overpass built in Blender: {len(objs)} meshes, {total_tris} triangles')

    # Save editable .blend outside public/
    blend_dir = ROOT / 'artifacts/overpass'
    blend_dir.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(blend_dir / 'Overpass.blend'), compress=True)

    # Export clean Y-up GLB with vertex colors + normals
    out_glb = ROOT / 'public/environment/overpass.glb'
    bpy.ops.export_scene.gltf(
        filepath=str(out_glb),
        export_format='GLB',
        export_yup=True,
        export_apply=True,
        export_normals=True,
        export_vertex_color='ACTIVE',
        export_materials='NONE',
    )
    print(f'Exported GLB -> {out_glb}')


if __name__ == '__main__':
    main()
