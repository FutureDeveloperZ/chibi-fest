"""Airfield 01 cargo wreck. Local stations run nose to tail, in metres."""
from math import cos, sin, pi, tau
from random import Random

import bpy


def paint(name, color, metal=.32, rough=.53, glow=0):
    mat = bpy.data.materials.new('Wreck ' + name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    rgba = tuple((c / 255) ** 2.2 for c in bytes.fromhex(color)) + (1,)
    mat.diffuse_color = rgba
    shader.inputs['Base Color'].default_value = rgba
    shader.inputs['Metallic'].default_value = metal
    shader.inputs['Roughness'].default_value = rough
    if glow:
        shader.inputs['Emission Color'].default_value = rgba
        shader.inputs['Emission Strength'].default_value = glow
    return mat


class Part:
    """Accumulate related pieces into a named, independently editable mesh."""

    def __init__(self):
        self.verts = {}
        self.faces = []
        self.refs = []
        self.palette = []

    def face(self, mat, pts, flip=False):
        if mat not in self.palette:
            self.palette.append(mat)
        face = [self.verts.setdefault(tuple(round(c, 5) for c in p), len(self.verts))
                for p in pts]
        self.faces.append(face[::-1] if flip else face)
        self.refs.append(self.palette.index(mat))

    def join(self, mat, ring_a, ring_b, flip=False):
        for j in range(len(ring_a)):
            self.face(mat, [ring_a[j-1], ring_a[j], ring_b[j], ring_b[j-1]], flip)

    def finish(self, label):
        mesh = bpy.data.meshes.new('Wreck ' + label)
        mesh.from_pydata([(8 + (5*s + 12*r)/13, 2 + (-12*s + 5*r)/13, h)
                          for s, r, h in self.verts], [], self.faces)
        for mat in self.palette:
            mesh.materials.append(mat)
        for poly, ref in zip(mesh.polygons, self.refs):
            poly.material_index = ref
        mesh.update()
        obj = bpy.data.objects.new(mesh.name, mesh)
        bpy.context.collection.objects.link(obj)
        return obj


# station, centre height, horizontal and vertical radii. The nose digs into the apron.
HULL = [(0, .7, .13, .14), (.17, .76, .56, .48), (.58, .83, .93, .75),
        (1, .96, 1.14, .91), (1.57, 1.16, 1.32, 1.13),
        (2.2, 1.31, 1.44, 1.41), (2.74, 1.39, 1.52, 1.56),
        (3.4, 1.43, 1.55, 1.61), (4.6, 1.46, 1.59, 1.63),
        (6.3, 1.49, 1.6, 1.66), (8.35, 1.52, 1.54, 1.67),
        (9.15, 1.56, 1.49, 1.58), (10.2, 1.68, 1.32, 1.35),
        (11.3, 2.01, .95, .93), (12.6, 2.39, .52, .47), (13, 2.44, .19, .21)]


def skin(s, a, side, lift=0):
    for p, q in zip(HULL, HULL[1:]):
        if p[0] <= s <= q[0]:
            t = (s - p[0]) / (q[0] - p[0])
            h, w, v = [x + (y-x)*t for x, y in zip(p[1:], q[1:])]
            return s, side * (w+lift)*cos(a), h + (v+lift)*sin(a)
    raise ValueError(s)


def build():
    shell = paint('Airframe', '8493a3')
    belly = paint('Underside', '475369')
    alloy = paint('Bare alloy', 'becbd1', .62, .34)
    dark = paint('Charcoal', '242935')
    glass = paint('Smoked glass', '111d2b', .48, .18)
    stripe = paint('Rescue orange', 'ec6039', .17)
    white = paint('Markings', 'f6ecd4', .06)
    hot = paint('Embers', 'ff4813', glow=3)
    rng = Random(782)
    body = Part()
    seams = Part()
    badges = Part()

    # Loft both sides. A jagged strip of the port shell has been peeled outward.
    stations = [row[0] for row in HULL]
    angles = [-pi/2 + k*pi/20 for k in range(21)]
    for side in (-1, 1):
        def panel(part, mat, offsets, lift=0):
            part.face(mat, [skin(s, a, side, lift) for s, a in offsets], side == 1)

        def band(part, mat, x, y, a, b, lift=0):
            panel(part, mat, [(x,a), (y,a), (y,b), (x,b)], lift)

        for x, y in zip(stations, stations[1:]):
            for a, b in zip(angles, angles[1:]):
                mat = shell if a >= -.33 else belly
                if x < .58:
                    mat = dark
                if x == 6.3 and side == -1 and -.65 < a < .72:
                    # Deep blackened buckled metal, with torn flanges and hot cracks.
                    band(body, dark, x, y, a, b, -.18)
                    for edge, inverse in [(a, True), (b, False)]:
                        if abs(edge) > .74:
                            body.face(belly, [skin(x, edge, side), skin(y, edge, side),
                                             skin(y, edge, side, -.18), skin(x, edge, side, -.18)], inverse)
                    for u, v in ((x, x+.2), (y, y-.2)):
                        lip = [skin(u, a, side), skin(v+rng.uniform(-.18,.18), a, side, .12),
                               skin(v+rng.uniform(-.22,.22), b, side, .24), skin(u, b, side)]
                        body.face(rng.choice([belly, dark, alloy]), lip, u == y)
                        body.face(belly, [skin(u, a, side), skin(u, a, side, -.18),
                                         skin(u, b, side, -.18), skin(u, b, side)], u == y)
                    k = rng.uniform(6.7, 7.8)
                    panel(body, hot, [(k,a), (k+.28,a+.07), (k+.04,a+.05)], -.15)
                    continue
                band(body, mat, x, y, a, b)
                if x > .2:
                    band(seams, dark, x, x+.018, a, b, .008)
            if x > .8 and not (x == 6.3 and side == -1):
                band(badges, stripe, x, y, -.25, -.106, .012)
                band(badges, white, x, y, -.087, -.058, .015)

        # Front windscreen and ribbed side windows
        for x, y, a, b in [(1, 1.57, .34, 1.56), (1.57, 2.2, .29, 1.12),
                           (2.2, 2.74, .26, .85)]:
            for j in range(6):
                lo, hi = a+(b-a)*j/6, a+(b-a)*(j+1)/6
                band(badges, dark, x, y, lo, hi, .019)
                band(badges, glass, x+.035, y-.035, lo, hi, .033)
                if j == 5:
                    band(badges, alloy, x, y, hi-.028, hi, .04)

        # Pressed metal hatch with chamfered corners, recessed handle and oval ports.
        for x in (3.2, 8.97):
            for inset, mat, lift in ((0, dark, .023), (.033, shell, .037)):
                w = .39 - inset
                for i in range(-5, 6):
                    low = w-.073 if i==-5 else w
                    high = w-.073 if i==5 else w
                    a = i*.099+(inset*.65 if i==-5 else 0)
                    b = (i+1)*.099-(inset*.65 if i==5 else 0)
                    panel(badges, mat, [(x-low,a), (x+low,a), (x+high,b), (x-high,b)], lift)
            band(badges, dark, x+.01, x+.28, -.01, .043, .05)
        for x in [3.2, 4.03, 4.86, 5.69, 8.97, 9.87] + ([6.52, 7.35, 8.18] if side==1 else []):
            def port(r, rise):
                return [skin(x+r*cos(k*tau/12), .265+r*.86*sin(k*tau/12), side, rise)
                        for k in range(12)]
            badges.join(alloy, port(.212, .047), port(.18, .076), side == 1)
            badges.face(glass, port(.18, .076), side == 1)

        for x in (2.9, 3.82, 4.52, 5.22, 6.03, 8.52, 9.63):
            for i in range(5):
                band(seams, alloy, x+i*.047, x+i*.047+.022, -.407, -.392, .014)

        # Short flakes and scuffs follow the curved hull instead of floating billboards.
        for i in range(65):
            x = rng.uniform(.93, 11.2)
            if side == -1 and 6.1 < x < 8.4:
                continue
            a = rng.uniform(-.56, .1)
            panel(seams, rng.choice([dark, alloy, belly]),
                  [(x,a), (x+rng.uniform(.04,.21),a+.021), (x+.01,a+.024)], .027)

    # Broken transverse ribs behind the ruptured panels.
    for s in (6.87, 7.36, 7.87):
        for j in range(-5,5):
            lo, hi = j*pi/20, (j+1)*pi/20
            body.face(belly, [skin(s,lo,-1,-.097), skin(s+.073,lo,-1,-.097),
                               skin(s+.073,hi,-1,-.097), skin(s,hi,-1,-.097)])
    for s in [0, 13]:
        body.face(dark, [skin(s, tau*j/40, 1) for j in range(40)], s==0)
    body.finish('Fuselage')
    badges.finish('Cabin')
    seams.finish('Seams')

    # Swept fin with rudder, orange crown and stencilled 01.
    fin = Part()
    outline = [(9.2,2.65), (10.3,3.24), (11.88,5.93), (13.41,5.93), (12.64,2.38)]
    def rudder(side, coords, r=.145):
        return [(s, side*r, h) for s, h in coords]
    fin.join(alloy, rudder(-1, outline), rudder(1, outline))
    for side in [-1,1]:
        def mark(mat, coords, r):
            fin.face(mat, rudder(side, coords, r), side == -1)
        mark(shell, outline, .145)
        mark(belly, [(12.91,5.93), (13.41,5.93), (12.64,2.38), (12.01,2.72)], .149)
        mark(stripe, [(11.51,5.3), (11.75,5.71), (13.35,5.71), (13.26,5.3)], .153)
        mark(dark, [(10.3,3.24), (11.35,5.03), (13.21,5.03), (12.83,3.24)], .153)
        for a,b,c,d in [(0,.12,0,.78), (.42,.54,0,.78), (.12,.42,0,.13),
                        (.12,.42,.65,.78), (.76,.9,0,.78), (.63,.76,.59,.71)]:
            if side == 1:
                a,b = .9-b, .9-a
            mark(white, [(11.31+x+y*.22, 3.93+y) for x,y in [(a,c),(a,d),(b,d),(b,c)]], .158)
    fin.finish('Tail fin')

    for side in [-1, 1]:
        wing = Part()

        def foil(s, span, h, width, thick):
            return [(s+width*a, side*span, h+b*thick) for a,b in
                    [(0,0), (.035,-.28), (.28,-.34), (1,-.04), (1,.04),
                     (.48,.46), (.19,.53), (.035,.34)]]

        def section(stations, paints, damaged=False):
            rings = [foil(*station) for station in stations]
            for i, (a,b) in enumerate(zip(rings, rings[1:])):
                wing.join(paints[i], a, b, side == 1)
            wing.face(dark, rings[-1], side == 1)
            if damaged:
                for j, p in enumerate(rings[-1]):
                    q = rings[-1][j-1]
                    lip = [q, p, ((p[0]+q[0])/2, p[1]+side*rng.uniform(.19,.85),
                                  p[2]+rng.uniform(-.13,.24))]
                    wing.face(alloy, lip)

        section([(11.66,0,5.92,1.94,.36), (12.64,2.68,6,1.22,.21),
                 (12.69,2.87,6.01,1.14,.18)], [shell,stripe])
        if side == -1:
            section([(4.31,0,3.15,3.8,.52), (4.63,1.73,3.25,3.5,.48),
                     (4.95,2.54,3.19,3.2,.39)], [shell,belly], True)
        else:
            section([(4.31,0,3.15,3.8,.52), (4.63,1.73,3.25,3.5,.48),
                     (6.61,6.9,3.52,1.6,.29), (6.78,7.3,3.56,1.5,.25)],
                    [shell,shell,stripe], True)

        # A severed nacelle at the near root, and an intact outer intake.
        span = 2.05 if side == -1 else 4.17
        center = 3.64 if side == -1 else 3.49
        start = 3.41 if side == -1 else 4.02
        def intake(x, radius):
            return [(start+x, side*span+radius*cos(tau*j/20), center+radius*sin(tau*j/20))
                    for j in range(20)]
        sections = [(.36,.44), (.01,.47), (0,.53), (.13,.61), (.34,.64),
                    (.44,.64), (1.5,.58), (1.74,.45)]
        paints = [dark,alloy,alloy,belly,stripe,shell,dark]
        for i, (u,v) in enumerate(zip(sections, sections[1:])):
            wing.join(paints[i], intake(*u), intake(*v))
        wing.face(dark, intake(*sections[0]), True)
        wing.face(glass, intake(*sections[-1]))
        for j in range(14):
            a = tau*j/14
            wing.face(belly, [(start+.31, side*span+r*cos(b), center+r*sin(b))
                               for r,b in [(.08,a), (.44,a+.46), (.44,a+.23)]])
        wing.join(alloy, intake(.14,.035), intake(.31,.13))
        wing.finish('Port wing' if side == -1 else 'Starboard wing')
