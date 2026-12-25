"""Blender 5.3 bmesh toolkit for Reclamation Overpass (Y-up Three.js <-> Z-up Blender).

Author coordinates directly in Three.js world metres (x, y, z) where:
  x = East (+X) / West (-X)
  y = Up (+Y)
  z = South (+Z) / North (-Z)
Conversion to Blender (X, Y, Z) is (x, -z, y) so glTF export with export_yup=True
reconstructs exact Three.js (x, y, z) coordinates 1:1 with `packages/simulation/duel.ts`.
"""
from collections import defaultdict
import math
import bpy
import bmesh
from mathutils import Euler, Matrix, Vector

pi = math.pi
tau = math.tau

# Tile IDs matching public/environment/kino-surfaces.webp (top-to-bottom row order)
TILE = {
    'concrete': 0,
    'steel': 1,
    'smooth': 2,
    'rustConcrete': 3,
    'plaza': 4,
    'brick': 5,
    'wood': 6,
    'diamond': 7,
    'mottled': 9,
    'crackedStone': 10,
    'rustSteel': 11,
    'grate': 12,
    'asphalt': 13,
    'stained': 14,
    'gridDeck': 15,
    'lamp': 16,
    'glass': 17,
}

# Batched geometry keyed by (section, hex_color, tile_id, bevel_width)
_batches = defaultdict(lambda: ([], []))
_section = 'Solid'
_frame = Matrix.Identity(4)


def reset():
    global _section, _frame
    _batches.clear()
    _section = 'Solid'
    _frame = Matrix.Identity(4)


def section(name: str):
    global _section
    _section = name


def frame(x: float, y: float, z: float, rot_y: float = 0.0):
    global _frame
    _frame = Matrix.Translation((x, y, z)) @ Matrix.Rotation(rot_y, 4, 'Y')


def _to_bl(p: Vector) -> tuple[float, float, float]:
    w = _frame @ p
    return (w.x, -w.z, w.y)


def add_mesh(color: int, tile: int, verts: list[Vector], faces: list[tuple[int, ...]], bevel: float = 0.0):
    vs, fs = _batches[(_section, color, tile, round(bevel, 4))]
    base = len(vs)
    vs.extend(_to_bl(v) for v in verts)
    fs.extend(tuple(base + i for i in f) for f in faces)


def box(
    x: float,
    y: float,
    z: float,
    w: float,
    h: float,
    d: float,
    color: int,
    tile: int = TILE['concrete'],
    bevel: float = 0.0,
    rx: float = 0.0,
    ry: float = 0.0,
    rz: float = 0.0,
):
    rot = Euler((rx, ry, rz), 'XYZ').to_matrix()
    center = Vector((x, y, z))
    pts = [
        center + rot @ Vector((sx * w / 2, sy * h / 2, sz * d / 2))
        for sy in (-1, 1)
        for sx, sz in [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    ]
    faces = [
        (0, 3, 2, 1),
        (4, 5, 6, 7),
        (0, 1, 5, 4),
        (1, 2, 6, 5),
        (2, 3, 7, 6),
        (3, 0, 4, 7),
    ]
    add_mesh(color, tile, pts, faces, bevel)


def tapered_box(
    x: float,
    y: float,
    z: float,
    w0: float,
    d0: float,
    w1: float,
    d1: float,
    h: float,
    color: int,
    tile: int = TILE['concrete'],
    bevel: float = 0.0,
    rx: float = 0.0,
    ry: float = 0.0,
    rz: float = 0.0,
):
    """Frustum / beveled tapered prism (base w0 x d0 at y-h/2, top w1 x d1 at y+h/2)."""
    rot = Euler((rx, ry, rz), 'XYZ').to_matrix()
    c = Vector((x, y, z))
    pts = [
        c + rot @ Vector((sx * w0 / 2, -h / 2, sz * d0 / 2))
        for sx, sz in [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    ] + [
        c + rot @ Vector((sx * w1 / 2, h / 2, sz * d1 / 2))
        for sx, sz in [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    ]
    faces = [
        (0, 3, 2, 1),
        (4, 5, 6, 7),
        (0, 1, 5, 4),
        (1, 2, 6, 5),
        (2, 3, 7, 6),
        (3, 0, 4, 7),
    ]
    add_mesh(color, tile, pts, faces, bevel)


def cylinder(
    x: float,
    y: float,
    z: float,
    r_bot: float,
    r_top: float,
    h: float,
    color: int,
    tile: int = TILE['steel'],
    segs: int = 12,
    rx: float = 0.0,
    ry: float = 0.0,
    rz: float = 0.0,
    bevel: float = 0.0,
):
    rot = Euler((rx, ry, rz), 'XYZ').to_matrix()
    c = Vector((x, y, z))
    bot = [
        c + rot @ Vector((r_bot * math.cos(tau * i / segs), -h / 2, r_bot * math.sin(tau * i / segs)))
        for i in range(segs)
    ]
    top = [
        c + rot @ Vector((r_top * math.cos(tau * i / segs), h / 2, r_top * math.sin(tau * i / segs)))
        for i in range(segs)
    ]
    faces = [tuple(range(segs - 1, -1, -1)), tuple(range(segs, 2 * segs))]
    for i in range(segs):
        j = (i + 1) % segs
        faces.append((i, j, j + segs, i + segs))
    add_mesh(color, tile, bot + top, faces, bevel)


def ring(
    x: float,
    y: float,
    z: float,
    r_in: float,
    r_out: float,
    thickness: float,
    color: int,
    tile: int = TILE['steel'],
    segs: int = 28,
    rx: float = 0.0,
    rz: float = 0.0,
):
    rot = Euler((rx, 0.0, rz), 'XYZ').to_matrix()
    c = Vector((x, y, z))
    verts = []
    for sy in (-0.5, 0.5):
        for r in (r_in, r_out):
            for i in range(segs):
                a = tau * i / segs
                verts.append(c + rot @ Vector((r * math.cos(a), sy * thickness, r * math.sin(a))))
    # Rings: 0=bot_in, 1=bot_out, 2=top_in, 3=top_out
    faces = []
    for i in range(segs):
        j = (i + 1) % segs
        bi0, bi1 = i, j
        bo0, bo1 = segs + i, segs + j
        ti0, ti1 = 2 * segs + i, 2 * segs + j
        to0, to1 = 3 * segs + i, 3 * segs + j
        faces.append((ti0, to0, to1, ti1))  # top
        faces.append((bi0, bi1, bo1, bo0))  # bottom
        faces.append((bo0, bo1, to1, to0))  # outer
        faces.append((bi0, ti0, ti1, bi1))  # inner
    add_mesh(color, tile, verts, faces, 0.0)


def rod(a: tuple[float, float, float], b: tuple[float, float, float], r0: float, r1: float | None, color: int, tile: int = TILE['rustSteel'], segs: int = 6):
    va, vb = Vector(a), Vector(b)
    axis = vb - va
    if axis.length < 1e-5:
        return
    w = axis.normalized()
    up = Vector((0, 1, 0)) if abs(w.y) < 0.92 else Vector((1, 0, 0))
    u = w.cross(up).normalized()
    v = w.cross(u).normalized()
    rb = r0 if r1 is None else r1
    ring_a = [va + r0 * (u * math.cos(tau * i / segs) + v * math.sin(tau * i / segs)) for i in range(segs)]
    ring_b = [vb + rb * (u * math.cos(tau * i / segs) + v * math.sin(tau * i / segs)) for i in range(segs)]
    faces = [tuple(range(segs - 1, -1, -1)), tuple(range(segs, 2 * segs))]
    for i in range(segs):
        j = (i + 1) % segs
        faces.append((i, j, j + segs, i + segs))
    add_mesh(color, tile, ring_a + ring_b, faces, 0.0)


def cable(a: tuple[float, float, float], b: tuple[float, float, float], sag: float, r: float, color: int, tile: int = TILE['steel'], steps: int = 10):
    """Smooth hanging catenary wire/cable."""
    va, vb = Vector(a), Vector(b)
    side = (vb - va).cross(Vector((0, 1, 0)))
    if side.length < 1e-5:
        side = Vector((1, 0, 0))
    side.normalize()
    verts = []
    faces = []
    for i in range(steps + 1):
        t = i / steps
        p = va.lerp(vb, t)
        p.y -= 4.0 * t * (1.0 - t) * sag
        tang = vb - va
        tang.y -= 4.0 * (1.0 - 2.0 * t) * sag
        up = side.cross(tang.normalized()).normalized()
        for d in (side, up, -side, -up):
            verts.append(p + d * r)
        if i > 0:
            for j in range(4):
                k0 = (i - 1) * 4 + j
                k1 = (i - 1) * 4 + (j + 1) % 4
                k2 = i * 4 + (j + 1) % 4
                k3 = i * 4 + j
                faces.append((k0, k1, k2, k3))
    add_mesh(color, tile, verts, faces, 0.0)


def pillow(x: float, y: float, z: float, w: float, h: float, d: float, color: int, tile: int = TILE['mottled'], ry: float = 0.0):
    """Plump organic burlap sandbag sculpted as a pinched super-ellipsoid (zero boxy corners)."""
    rot = Matrix.Rotation(ry, 3, 'Y')
    c = Vector((x, y, z))
    rings_u = 8  # cross-section around circumference
    rings_v = 5  # lengthwise slices from end to end (along longer horizontal axis)
    along_z = d >= w
    length = d if along_z else w
    width = w if along_z else d
    verts: list[Vector] = []
    faces: list[tuple[int, ...]] = []
    # Build smooth lengthwise cross-sections pinched slightly at ends like tied burlap sacks
    for iv in range(rings_v):
        t = (iv / (rings_v - 1)) * 2.0 - 1.0  # -1..+1
        # Bulge smoothly in middle, pinch flatter at tied ends
        profile_w = math.sqrt(max(0.08, 1.0 - 0.72 * t * t))
        profile_h = math.sqrt(max(0.05, 1.0 - 0.85 * t * t))
        pos_l = t * length * 0.5
        for iu in range(rings_u):
            a = tau * iu / rings_u
            # Slightly flattened bottom so bag rests naturally on ground/lower bag
            ca = math.cos(a)
            sa = math.sin(a)
            vy = sa * (h * 0.5) * profile_h
            if vy < 0:
                vy *= 0.78
            vx = ca * (width * 0.5) * profile_w
            local = Vector((vx, vy, pos_l)) if along_z else Vector((pos_l, vy, vx))
            verts.append(c + rot @ local)
    for iv in range(rings_v - 1):
        for iu in range(rings_u):
            ju = (iu + 1) % rings_u
            a0 = iv * rings_u + iu
            a1 = iv * rings_u + ju
            b0 = (iv + 1) * rings_u + iu
            b1 = (iv + 1) * rings_u + ju
            faces.append((a0, a1, b1, b0))
    # Cap both pinched ends
    faces.append(tuple(range(rings_u - 1, -1, -1)))
    last = (rings_v - 1) * rings_u
    faces.append(tuple(range(last, last + rings_u)))
    add_mesh(color, tile, verts, faces, bevel=0.0)


def leaf_mound(x: float, y: float, z: float, rx: float, ry_h: float, rz: float, color: int, tile: int = TILE['mottled'], seed: float = 0.0):
    """Organic faceted foliage/shrub cluster lobe (replaces sharp pyramids with natural overgrown greenery)."""
    c = Vector((x, y, z))
    segs = 5 if rx < .19 else 7
    rings = [
        (0.0, 0.72),
        (0.38, 1.0),
        (0.76, 0.72),
    ]
    if rx < .19:
        rings = [(0., .86), (.55, 1.)]
    verts: list[Vector] = []
    faces: list[tuple[int, ...]] = []
    for r_i, (h_frac, rad_frac) in enumerate(rings):
        for i in range(segs):
            a = tau * i / segs + seed * 1.1 + r_i * 0.42
            wobble = 0.84 + 0.28 * math.sin(a * 3.0 + seed * 2.7 + r_i * 1.9)
            vx = rx * rad_frac * wobble * math.cos(a)
            vz = rz * rad_frac * wobble * math.sin(a)
            vy = ry_h * (h_frac + 0.08 * math.cos(a * 2.0 + seed))
            verts.append(c + Vector((vx, vy, vz)))
    apex_idx = len(verts)
    verts.append(c + Vector((0.04 * math.sin(seed), ry_h * 1.04, 0.04 * math.cos(seed))))
    for r_i in range(len(rings) - 1):
        for i in range(segs):
            j = (i + 1) % segs
            a0 = r_i * segs + i
            a1 = r_i * segs + j
            b0 = (r_i + 1) * segs + i
            b1 = (r_i + 1) * segs + j
            faces.append((a0, a1, b1, b0))
    top_start = (len(rings) - 1) * segs
    for i in range(segs):
        j = (i + 1) % segs
        faces.append((top_start + i, top_start + j, apex_idx))
    add_mesh(color, tile, verts, faces, bevel=0.0)


def flush_to_scene():
    """Compile batches into Solid, Decor and Skyline meshes with per-vertex RGBA COLOR_0.

    COLOR_0 stores (r, g, b, tile_id / 255.0) in linear-safe byte values so Three.js loads
    the entire ultra-detailed Blender map in three draw calls.
    """
    by_section = defaultdict(list)

    for (sec, color_hex, tile_id, bevel_w), (verts, faces) in _batches.items():
        if not faces:
            continue
        mesh = bpy.data.meshes.new(f'{sec}_{color_hex:06x}_{tile_id}')
        mesh.from_pydata(verts, [], faces)
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        if bevel_w > 0.001:
            bmesh.ops.bevel(
                bm,
                geom=list(bm.edges),
                offset=bevel_w,
                segments=2 if bevel_w >= 0.03 else 1,
                affect='EDGES',
                clamp_overlap=True,
            )
        bmesh.ops.triangulate(bm, faces=list(bm.faces))
        bm.to_mesh(mesh)
        bm.free()

        # Assign per-loop vertex color (r, g, b, tile / 255.0)
        # Note: glTF exporter converts sRGB byte colors automatically; use linear-ready values in FLOAT_COLOR
        r = ((color_hex >> 16) & 255) / 255.0
        g = ((color_hex >> 8) & 255) / 255.0
        b = (color_hex & 255) / 255.0
        a = tile_id / 255.0
        ca = mesh.color_attributes.new(name='Color', type='FLOAT_COLOR', domain='CORNER')
        n = len(ca.data)
        ca.data.foreach_set('color', [r, g, b, a] * n)

        obj = bpy.data.objects.new(mesh.name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        by_section[sec].append(obj)

    _batches.clear()

    # Join all objects within each section ('Solid' and 'Decor') into 1 clean mesh each!
    mat = bpy.data.materials.new('OverpassVertexMat')
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    vc_node = mat.node_tree.nodes.new('ShaderNodeVertexColor')
    vc_node.layer_name = 'Color'
    mat.node_tree.links.new(vc_node.outputs['Color'], bsdf.inputs['Base Color'])

    final_objs = []
    for sec, objs in by_section.items():
        bpy.ops.object.select_all(action='DESELECT')
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        if len(objs) > 1:
            bpy.ops.object.join()
        merged = bpy.context.view_layer.objects.active
        merged.name = sec
        merged.data.name = sec
        merged.data.materials.clear()
        merged.data.materials.append(mat)
        # Smooth normals for curved/beveled surfaces via auto-smooth angle logic (Blender 5 uses sharp edges)
        bm = bmesh.new()
        bm.from_mesh(merged.data)
        for f in bm.faces:
            f.smooth = True
        for e in bm.edges:
            if len(e.link_faces) == 2:
                ang = e.calc_face_angle(0.0)
                e.smooth = ang < math.radians(42.0)
        bm.to_mesh(merged.data)
        bm.free()
        final_objs.append(merged)

    return final_objs
