"""Stitch three extracted NIKKE campaign maps into Ruined Mega-City.

blender -b --factory-startup --python-exit-code 1 -P tools/survival/build.py

Reads artifacts/nikke-extract/maps/*.glb and writes, from one set of world-space meshes:
  .cache/survival/megacity.glb            merged spatial chunks (packed by build.sh)
  .cache/survival/textures/*.png          the shared 1024 px source atlases
  packages/simulation/survival-map.json   the walkable mask that owns all collision
Coordinates below are source units in Blender axes (x east, y north). Game x = x*S, z = -y*S.
"""

import base64
import json
import math
import os
from collections import defaultdict

import bpy
import mathutils
import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
SRC = os.path.join(ROOT, "artifacts/nikke-extract/maps")
OUT = os.path.join(ROOT, ".cache/survival")
S = 1.8  # metres per source unit
CELL = 0.5  # collision cell in metres
CHUNK = 27.0  # render chunk in metres
BODY = (0.3, 1.9)  # metres above the deck that stop a body
CLEAR = 1.35  # narrowest passable half width in metres
CENTER = (-34.0, -8.0)  # source-unit point that becomes the game origin

# zone: source bundle, quarter turns counter-clockwise, offset (x, y) after rotation
ZONES = [
    ("crystal", "fcbg_cityforestcrystal_001", 0, (0.0, 0.0)),
    ("ring", "fcbg_cityforest_003", 0, (-103.0, 14.7)),
    ("crash", "fcbg_cityforest_000", 1, (-85.0, -54.0)),
]
SPAWN = (-40.0, 1.5)  # Harbor City boulevard, source units

# Street clutter that has no body: soft plants, thin litter and canopies above head height.
SOFT = ("grass", "leaf", "flower", "_can_", "cactus", "chair", "drain", "sign", "traffic", "roadsign")

# Passes opened by removing wrecks: (x0, y0, x1, y1) in stitched source units.
PASSES = [
    (-98, -34, -86, -24),  # Ring Road to Crash Site, west gate
    (-74, -52, -57, -27),  # Crash Site to Harbor, east gate
    (-50, -52, -28, -34),  # through the container yard
    (-110, -28, -98, -18),  # behind the Ring Road towers
    (-104, -73, -93, -61),  # Crash Site north-west terrace
    (-121, 37, -112, 44),  # meadow overlook
    (-6, -62, 9, -48),  # dock ramp
    (-5, -37, 4, -28),  # dock warehouses
    (60, 36, 71, 48),  # Crystal Heights north lane
    (68, 19, 77, 28),  # Crystal Heights south court
    (31, 21, 52, 38),  # Harbor City to Crystal Heights
]
# One island stays in the Crystal Heights pass so it reads as two lanes: (x, y, radius).
ISLANDS = [(41.5, 27.5, 3.2)]
# Copies of source props: (mesh, x, y, degrees, scale). Barriers close the four pier mouths.
# Rocks and brush break up the straight texture cuts where two zone grounds meet.
CRYSTALS = [(84.5, 20.5, 0.55), (87.5, 21.0, 0.6), (90.5, 21.5, 0.55)]  # close the ledge
PIERS = [(-47.6, -51.2), (-34.2, -51.6), (-21.2, -51.8), (-60.6, -48.6), (-58.5, -65.8)]
SEAMS = [
    ((-95.5, 27.5), (-95.5, 17.5)),
    ((-95, 28), (-84, 31.5)),
    ((-84, 31), (-80, 14)),
    ((-86, -31.5), (-66, -31)),
    ((-86.5, -11), (-86.8, -17.5)),
    ((-86.5, -18), (-82, -20)),
    ((-81, -22), (-75, -30)),
    ((-75, -30), (-70.5, -35.5)),
    ((-70.5, -35.5), (-66.5, -36.5)),
    ((-60.5, -30), (-61.5, -37)),
    ((-92.5, 11), (-90, 5)),
]


def dress(parts):
    """Instance authored barricades and rubble at fixed positions."""
    source = {}
    for p in parts:
        source.setdefault(p["name"].split(".")[0], p)
    placed = []

    def put(name, x, y, degrees, scale):
        p = source[name]
        flat = p["pos"].reshape(-1, 3)
        middle = (flat.min(0) + flat.max(0)) / 2
        middle[2] = flat[:, 2].min()
        a = math.radians(degrees)
        turn = np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]])
        placed.append(
            {
                **p,
                "zone": "dress",
                "pos": (p["pos"] - middle) @ turn.T * scale + np.array([x, y, -0.02]),
                "nor": p["nor"] @ turn.T,
            }
        )

    for i, (x, y) in enumerate(PIERS):
        for side in (-1.1, 1.1):
            put("fcbg_cityforest_003_stone_02", x + side, y, 70 * i + side * 40, 0.8)
    for x, y, scale in CRYSTALS:
        put("fcbg_common_crystal_11", x, y, x * 40, scale * 0.7)
    rng = np.random.default_rng(7)
    brush = ["fcbg_cityforest_003_grass_0%d" % i for i in (1, 2, 3, 4)]
    for a, b in SEAMS:
        n = int(math.dist(a, b) / 0.75)
        for i in range(n):
            t = (i + 0.5) / n
            jitter = rng.uniform(-0.45, 0.45, 2)
            x, y = a[0] + (b[0] - a[0]) * t + jitter[0], a[1] + (b[1] - a[1]) * t + jitter[1]
            put(brush[i % 4], x, y, rng.uniform(0, 360), rng.uniform(0.9, 1.4))
    return placed


def cleared(p):
    if p["ground"]:
        return False
    flat = p["pos"].reshape(-1, 3)
    x, y = (flat.min(0) + flat.max(0))[:2] / 2
    if any(math.hypot(x - a, y - b) < r for a, b, r in ISLANDS):
        return False
    return any(x0 < x < x1 and y0 < y < y1 for x0, y0, x1, y1 in PASSES)


def zone_keep(zone, name, lo, hi):
    """Crop authored areas that are outside the playable island."""
    c = (lo + hi) / 2
    if zone != "crystal":
        return True
    if "bg_01" in name and "bgstone" not in name:
        return True
    if "bg_04" in name or "_ani" in name or "crystal_01_off" in name or "Object001" in name:
        return False
    if c[0] < -76:  # desert annexe
        return False
    if c[1] < 3 and c[0] > 12:  # drained crystal lake
        return "barrier_01" not in name and c[1] > -16 and c[0] < 34
    if "barrier_01" in name or ("dam_" in name and c[1] < -50):
        return False
    return c[0] < 98


def load():
    parts = []
    for zone, bundle, turns, offset in ZONES:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, bundle + ".glb"))
        rot = mathutils.Matrix.Rotation(math.pi / 2 * turns, 4, "Z")
        move = mathutils.Matrix.Translation((offset[0], offset[1], 0))
        for image in bpy.data.images:
            if not image.size[0]:
                continue
            path = os.path.join(OUT, "textures", slug(image.name) + ".png")
            if not os.path.exists(path):
                image.filepath_raw = path
                image.file_format = "PNG"
                image.save()
        objects = [o for o in bpy.context.scene.objects if o.type == "MESH"]
        ground = [o for o in objects if is_ground(o.data.name)]
        for o in objects:
            world = move @ rot @ o.matrix_world
            mesh = o.data
            mesh.calc_loop_triangles()
            n = len(mesh.vertices)
            co = np.empty(n * 3, np.float64)
            mesh.vertices.foreach_get("co", co)
            m = np.array(world)
            co = co.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3]
            lo, hi = co.min(0), co.max(0)
            local = co if turns == 0 else co
            if not zone_keep(zone, mesh.name, lo, hi):
                continue
            tris = np.empty(len(mesh.loop_triangles) * 3, np.int64)
            mesh.loop_triangles.foreach_get("loops", tris)
            verts = np.empty(len(mesh.loops), np.int64)
            mesh.loops.foreach_get("vertex_index", verts)
            mats = np.empty(len(mesh.loop_triangles), np.int64)
            mesh.loop_triangles.foreach_get("material_index", mats)
            uv = np.zeros(len(mesh.loops) * 2, np.float32)
            if mesh.uv_layers:
                mesh.uv_layers[0].data.foreach_get("uv", uv)
            normals = np.empty(len(mesh.loops) * 3, np.float32)
            mesh.corner_normals.foreach_get("vector", normals)
            basis = np.linalg.inv(m[:3, :3]).T
            normals = normals.reshape(-1, 3) @ basis.T
            normals /= np.maximum(np.linalg.norm(normals, axis=1, keepdims=True), 1e-9)
            tris = tris.reshape(-1, 3)
            if np.linalg.det(m[:3, :3]) < 0:
                tris = tris[:, ::-1]
            parts.append(
                {
                    "zone": zone,
                    "name": mesh.name,
                    "ground": o in ground,
                    "pos": local[verts][tris].copy(),
                    "uv": uv.reshape(-1, 2)[tris],
                    "nor": normals[tris],
                    "mat": [texture_of(mesh.materials[i]) for i in range(len(mesh.materials))],
                    "mi": mats,
                }
            )
    return parts


def slug(name):
    return (
        name.lower().replace("fcbg_", "").replace("nk_", "").replace(" ", "").replace(".png", "")
    )


def is_ground(name):
    return name.split(".")[0] in (
        "fcbg_cityforest_000_bg_01",
        "fcbg_cityforest_003_bg_01",
        "fcbg_cityforestcrystal_001_bg_01",
    ) or "bridge_0" in name


def texture_of(material):
    for node in material.node_tree.nodes:
        if node.type == "TEX_IMAGE" and node.image:
            return slug(node.image.name)
    raise ValueError("Untextured material " + material.name)


class Ground:
    """Top height of every authored ground surface on a coarse grid (source units)."""

    def __init__(self, parts):
        self.step = 0.25
        lo = np.min([p["pos"].reshape(-1, 3).min(0) for p in parts if p["ground"]], 0)
        hi = np.max([p["pos"].reshape(-1, 3).max(0) for p in parts if p["ground"]], 0)
        self.lo = lo[:2] - 2
        self.n = np.ceil((hi[:2] + 2 - self.lo) / self.step).astype(int)
        self.z = np.full(self.n[::-1], -99.0)
        for p in parts:
            if p["ground"]:
                for tri in p["pos"]:
                    raster(self.z, self.lo, self.step, tri, None)

    def at(self, xy):
        i = np.clip(((np.asarray(xy) - self.lo) / self.step).astype(int), 0, self.n - 1)
        return self.z[i[..., 1], i[..., 0]]


def raster(grid, lo, step, tri, band):
    """Max-height raster of one triangle. A band restricts it to a height slice."""
    a, b, c = tri
    x0, y0 = np.floor((tri[:, :2].min(0) - lo) / step).astype(int)
    x1, y1 = np.ceil((tri[:, :2].max(0) - lo) / step).astype(int)
    x0, y0 = max(x0, 0), max(y0, 0)
    x1, y1 = min(x1, grid.shape[1] - 1), min(y1, grid.shape[0] - 1)
    if x1 < x0 or y1 < y0:
        return
    den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
    if abs(den) < 1e-9:
        return
    xs = lo[0] + (np.arange(x0, x1 + 1) + 0.5) * step
    ys = (lo[1] + (np.arange(y0, y1 + 1) + 0.5) * step)[:, None]
    u = ((b[1] - c[1]) * (xs - c[0]) + (c[0] - b[0]) * (ys - c[1])) / den
    v = ((c[1] - a[1]) * (xs - c[0]) + (a[0] - c[0]) * (ys - c[1])) / den
    w = 1 - u - v
    inside = (u >= -1e-6) & (v >= -1e-6) & (w >= -1e-6)
    z = u * a[2] + v * b[2] + w * c[2]
    if band:
        inside &= (z > band[0]) & (z < band[1])
    view = grid[y0 : y1 + 1, x0 : x1 + 1]
    np.maximum(view, np.where(inside, z, -99.0), out=view)


def flatten(parts, ground):
    """Level the walkable deck to y=0 and carry every prop down with the soil under it."""
    for p in parts:
        pos = p["pos"]
        if p["ground"]:
            z = pos[..., 2]
            top = z > -0.9
            bridge = "bridge_0" in p["name"]
            pos[..., 2] = np.where(top, np.minimum(z * 0.04, 0.02) - (0.03 if bridge else 0), z)
            # Overlapping zone grounds meet at two millimetre steps, never the same plane.
            pos[..., 2] -= {"crystal": 0.0, "ring": 0.012, "crash": 0.024}[p["zone"]]
        else:
            flat = pos.reshape(-1, 3)
            low = flat[flat[:, 2] < flat[:, 2].min() + 0.6]
            base = ground.at(low[:, :2].mean(0))
            if base > -0.9:
                pos[..., 2] -= base


def disk(radius):
    r = int(math.ceil(radius / CELL))
    y, x = np.mgrid[-r : r + 1, -r : r + 1]
    return (x * x + y * y) * CELL * CELL <= radius * radius


def dilate(mask, radius):
    kernel = disk(radius)
    r = kernel.shape[0] // 2
    out = np.zeros_like(mask)
    h, w = mask.shape
    for dy, dx in zip(*np.nonzero(kernel)):
        dy, dx = dy - r, dx - r
        out[max(dy, 0) : h + min(dy, 0), max(dx, 0) : w + min(dx, 0)] |= mask[
            max(-dy, 0) : h + min(-dy, 0), max(-dx, 0) : w + min(-dx, 0)
        ]
    return out


def flood(free, seed):
    seen = np.zeros_like(free)
    stack = [seed]
    seen[seed] = free[seed]
    assert free[seed], "Seed is blocked"
    while stack:
        y, x = stack.pop()
        for ny, nx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
            if 0 <= ny < free.shape[0] and 0 <= nx < free.shape[1]:
                if free[ny, nx] and not seen[ny, nx]:
                    seen[ny, nx] = True
                    stack.append((ny, nx))
    return seen


def collide(parts):
    """Every solid below comes from the exported triangles, so the picture and mask agree."""
    pts = np.concatenate([p["pos"].reshape(-1, 3) for p in parts if p["ground"]])
    lo, hi = pts[:, :2].min(0) * S - 2, pts[:, :2].max(0) * S + 2
    lo = np.floor(lo)
    w, h = np.ceil((hi - lo) / CELL).astype(int)
    deck = np.full((h, w), -99.0)
    solid = np.zeros((h, w), bool)
    for p in parts:
        world = p["pos"] * S
        if p["ground"]:
            for tri in world:
                raster(deck, lo, CELL, tri, (-0.4, 0.4))
            continue
        size = np.ptp(world.reshape(-1, 3), axis=0)
        if any(word in p["name"] for word in SOFT) or max(size) < 1.0:
            continue
        a, b, c = world[:, 0], world[:, 1], world[:, 2]
        span = np.maximum(np.linalg.norm(b - a, axis=1), np.linalg.norm(c - a, axis=1))
        for i in np.nonzero((world[..., 2].max(1) > BODY[0]) & (world[..., 2].min(1) < BODY[1]))[0]:
            n = int(max(2, math.ceil(span[i] / (CELL * 0.45))))
            u, v = np.mgrid[0 : n + 1, 0 : n + 1] / n
            keep = u + v <= 1.0001
            q = a[i] + u[keep][:, None] * (b[i] - a[i]) + v[keep][:, None] * (c[i] - a[i])
            q = q[(q[:, 2] > BODY[0]) & (q[:, 2] < BODY[1])]
            if len(q):
                cells = ((q[:, :2] - lo) / CELL).astype(int)
                cells = cells[(cells >= 0).all(1) & (cells[:, 0] < w) & (cells[:, 1] < h)]
                solid[cells[:, 1], cells[:, 0]] = True
    land = ~dilate(deck < -50, 0.9)
    return lo, land, solid


def seal(lo, land, solid):
    """Open space must admit a body everywhere: close slots and pockets a horde cannot use."""
    free = land & ~solid
    core = ~dilate(~free, CLEAR)
    seed = ((np.array(SPAWN) * S - lo) / CELL).astype(int)
    core = flood(core, (seed[1], seed[0]))
    return core, dilate(core, CLEAR) & free


def export(parts):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    groups = defaultdict(list)
    for p in parts:
        middle = p["pos"].mean(1)
        for k, texture in enumerate(p["mat"]):
            faces = np.nonzero(p["mi"] == k)[0]
            # Discard undersides and buried rubble that the raised camera never sees.
            faces = faces[(p["pos"][faces][..., 2].max(1) > -4.5)]
            if p["ground"]:
                cells = np.floor(middle[faces][:, :2] * S / CHUNK).astype(int)
            else:
                cells = np.repeat(
                    np.floor(p["pos"].reshape(-1, 3)[:, :2].mean(0) * S / CHUNK).astype(int)[None],
                    len(faces),
                    0,
                )
            for cell in {tuple(c) for c in cells}:
                f = faces[(cells == cell).all(1)]
                kind = "ground" if p["ground"] else "leaf" if "leaf" in texture else "prop"
                groups[(texture, kind, *cell)].append((p["pos"][f], p["uv"][f], p["nor"][f]))
    materials = {}
    total = 0
    for (texture, kind, cx, cy), chunks in sorted(groups.items()):
        pos = np.concatenate([c[0] for c in chunks]).reshape(-1, 3)
        pos = (pos - np.array([*CENTER, 0])) * S
        uv = np.concatenate([c[1] for c in chunks]).reshape(-1, 2)
        nor = np.concatenate([c[2] for c in chunks]).reshape(-1, 3)
        name = f"{kind}__{texture}__{cx}_{cy}"
        mesh = bpy.data.meshes.new(name)
        faces = np.arange(len(pos)).reshape(-1, 3)
        mesh.from_pydata(pos.tolist(), [], faces.tolist())
        layer = mesh.uv_layers.new(name="UV")
        layer.data.foreach_set("uv", uv.astype(np.float32).ravel())
        mesh.normals_split_custom_set(nor.tolist())
        if (texture, kind) not in materials:
            materials[texture, kind] = bpy.data.materials.new(f"{kind}__{texture}")
        mesh.materials.append(materials[texture, kind])
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        total += len(faces)
    bpy.ops.export_scene.gltf(
        filepath=os.path.join(OUT, "megacity.glb"), export_format="GLB", export_yup=True
    )
    print(f"Exported {total} triangles in {len(groups)} chunks, {len(materials)} materials")
    return total, len(groups)


def main():
    os.makedirs(os.path.join(OUT, "textures"), exist_ok=True)
    parts = load()
    ground = Ground(parts)
    flatten(parts, ground)
    parts = [p for p in parts if not cleared(p)]
    parts += dress(parts)
    lo, land, solid = collide(parts)
    core, free = seal(lo, land, solid)
    # Flip rows so row zero is the north edge, matching game -z.
    rows = free[::-1]
    h, w = rows.shape
    origin = lo - np.array(CENTER) * S
    data = {
        "name": "Ruined Mega-City",
        "cell": CELL,
        "width": int(w),
        "height": int(h),
        "x": round(float(origin[0]), 3),
        "z": round(float(-(origin[1] + h * CELL)), 3),
        "spawn": [round((SPAWN[0] - CENTER[0]) * S, 2), round(-(SPAWN[1] - CENTER[1]) * S, 2)],
        "mask": base64.b64encode(np.packbits(rows.ravel()).tobytes()).decode(),
    }
    with open(os.path.join(ROOT, "packages/simulation/survival-map.json"), "w") as f:
        json.dump(data, f, indent=2)
        f.write("\n")
    np.savez_compressed(
        os.path.join(OUT, "masks.npz"), land=land[::-1], solid=solid[::-1], core=core[::-1], free=rows
    )
    total, chunks = export(parts)
    print(f"Mask {w}x{h}, walkable {free.sum() * CELL * CELL:.0f} m2 of {land.sum() * CELL * CELL:.0f} m2 land")


main()
