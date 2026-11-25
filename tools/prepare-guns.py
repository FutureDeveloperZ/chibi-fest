"""Export standalone, unit-length loot props from rigid, textured NKAS weapon parts.

Run from any directory with Python, NumPy and SciPy. Source GLBs contain bind-space
geometry; the first firing pose in the SDP gives each gun's forward and up axes.
"""
from hashlib import sha256
import json
from pathlib import Path
import struct

import numpy as np
from scipy.spatial.transform import Rotation

ROOT = Path(__file__).resolve().parents[1]
MODELS = ROOT.parent / "assets/nkas-chibi"
OUT = ROOT / "public/guns"
TYPES = {5126: "<f4", 5123: "<u2", 5125: "<u4"}
DIMS = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "MAT4": 16}


def json_chunk(obj):
    data = json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode()
    return data + b" " * (-len(data) % 4)


def view(doc, binary, index):
    v = doc["bufferViews"][index]
    start = v.get("byteOffset", 0)
    return binary[start:start + v["byteLength"]]


def array(doc, binary, index):
    a = doc["accessors"][index]
    return np.frombuffer(view(doc, binary, a["bufferView"]), dtype=TYPES[a["componentType"]],
                         count=a["count"] * DIMS[a["type"]], offset=a.get("byteOffset", 0)).reshape(a["count"], -1)


def posed_basis(model_id, doc, binary, skin, header, positions):
    """Use the held prop transform and forearm in the original firing animation."""
    pack = (MODELS / model_id / (model_id + ".sdp")).read_bytes()
    base = 8 + struct.unpack_from("<I", pack, 4)[0]
    clip = next((header["clips"][k] for k in ("shot", "aim_idle", "cover_shot", "idle")
                 if k in header["clips"]), None)
    if not clip:
        return None
    frame = np.frombuffer(pack, "<f4", clip["len"] // 4, base + clip["off"])
    overrides = {}
    for bone, prop, _constant, offset in clip["channels"]:
        values = frame[offset:offset + (4 if prop == 1 else 3)].copy()
        if prop == 0:
            values[0] *= -1
        elif prop == 1:
            values[1:3] *= -1
        overrides[header["bones"][bone], prop] = values
    globals_ = {}
    by_name = {}

    def visit(idx, parent, path):
        node = doc["nodes"][idx]
        name = node.get("name", "")
        path = path + "/" + name
        rel = path[path.find("/Bip001") + 1:] if "/Bip001" in path else path
        t = overrides.get((rel, 0), node.get("translation", [0, 0, 0]))
        q = overrides.get((rel, 1), node.get("rotation", [0, 0, 0, 1]))
        s = overrides.get((rel, 2), node.get("scale", [1, 1, 1]))
        local = np.eye(4)
        local[:3, :3] = Rotation.from_quat(q).as_matrix() @ np.diag(s)
        local[:3, 3] = t
        globals_[idx] = parent @ local
        by_name[name] = globals_[idx][:3, 3]
        for child in node.get("children", []):
            visit(child, globals_[idx], path)

    for root in doc["scenes"][doc.get("scene", 0)]["nodes"]:
        visit(root, np.eye(4), "")
    inv_bind = array(doc, binary, skin["inverseBindMatrices"])[0].reshape(4, 4).T
    orient = (globals_[skin["joints"][0]] @ inv_bind)[:3, :3]
    # Choose the model's authored long axis. Use the arm in the firing pose to
    # distinguish muzzle from stock; align the top of the gun with world up.
    axis = np.argmax(np.ptp(positions, axis=0))
    direction = np.eye(3)[axis]
    side = "L" if "Prop2" in doc["nodes"][skin["joints"][0]]["name"] else "R"
    hand, elbow = [by_name.get("Bip001 " + side + suffix) for suffix in (" Hand", " Forearm")]
    if hand is None or elbow is None:
        return None
    if np.dot(orient @ direction, hand - elbow) < 0:
        direction = -direction
    up = orient.T @ np.array([0., 1., 0.])
    up -= direction * np.dot(up, direction)
    if np.linalg.norm(up) < 1e-6:
        return None
    up /= np.linalg.norm(up)
    # Common catalog weapons are authored in this exact frame (verified by profile).
    if model_id in ("c010_00", "c011_00", "c012_00"):
        direction, up = np.array([0, 1., 0]), np.array([0, 0, 1.])
    return np.array([np.cross(direction, up), up, -direction])


def export(row):
    k = row["id"]
    d = MODELS / k
    header = json.loads((d / "pack-header.json").read_text())
    pieces = [p for p in header["parts"] if "weapon" in (p["role"] + " " + p["material"]).lower()]
    if not pieces:
        return None
    part = max(pieces, key=lambda p: p["tris"])
    if part["bones"] != 1:
        return None
    raw = (d / (k + ".glb")).read_bytes()
    n = struct.unpack_from("<I", raw, 12)[0]
    doc = json.loads(raw[20:20 + n])
    binary = raw[28 + n:]
    node = next(n for n in doc["nodes"] if n["name"] == part["node"] and "mesh" in n)
    skin = doc["skins"][node["skin"]]
    mesh = doc["meshes"][node["mesh"]]
    if len(skin["joints"]) != 1 or len(mesh["primitives"]) != 1:
        return None
    p = mesh["primitives"][0]
    material = doc["materials"][p["material"]].copy()
    tex = material["pbrMetallicRoughness"].get("baseColorTexture")
    if not tex or "TEXCOORD_0" not in p["attributes"]:
        return None
    texture = doc["textures"][tex["index"]]
    image = doc["images"][texture["source"]]
    png = view(doc, binary, image["bufferView"])
    pos, norm, uv = [array(doc, binary, p["attributes"][a]) for a in ("POSITION", "NORMAL", "TEXCOORD_0")]
    indices = array(doc, binary, p["indices"])
    signature = sha256(pos.tobytes() + norm.tobytes() + uv.tobytes() + indices.tobytes() + png).digest()
    if signature in seen:
        return None
    basis = posed_basis(k, doc, binary, skin, header, pos)
    if basis is None:
        return None
    pos = pos @ basis.T
    span = np.ptp(pos, axis=0)
    if not np.isfinite(span).all() or span[2] < 0.001:
        return None
    pos = (pos - (pos.max(axis=0) + pos.min(axis=0)) / 2) / span[2]
    norm = norm @ basis.T
    blob = bytearray()
    views = []

    def add(data):
        blob.extend(b"\0" * (-len(blob) % 4))
        views.append({"buffer": 0, "byteOffset": len(blob), "byteLength": len(data)})
        blob.extend(data)
        return len(views) - 1

    arrays = []
    for data, name, component in ((pos, "VEC3", 5126), (norm, "VEC3", 5126), (uv, "VEC2", 5126),
                                  (indices, "SCALAR", doc["accessors"][p["indices"]]["componentType"])):
        acc = {"bufferView": add(data.astype(TYPES[component]).tobytes()),
               "count": len(data), "componentType": component, "type": name}
        if data is pos:
            acc.update(min=data.astype("<f4").min(axis=0).tolist(), max=data.astype("<f4").max(axis=0).tolist())
        arrays.append(acc)
    image_view = add(png)
    material["pbrMetallicRoughness"] = {**material["pbrMetallicRoughness"], "baseColorTexture": {"index": 0}}
    gltf = {"asset": {"version": "2.0"}, "scene": 0, "scenes": [{"nodes": [0]}],
            "nodes": [{"name": k + "_gun", "mesh": 0}],
            "meshes": [{"primitives": [{"attributes": {"POSITION": 0, "NORMAL": 1, "TEXCOORD_0": 2},
                                         "indices": 3, "material": 0}]}],
            "buffers": [{"byteLength": len(blob)}], "bufferViews": views, "accessors": arrays,
            "materials": [material], "textures": [{"source": 0, "sampler": 0}],
            "samplers": [doc["samplers"][texture.get("sampler", 0)]],
            "images": [{"mimeType": image["mimeType"], "bufferView": image_view}],
            "extensionsUsed": list(material.get("extensions", {}))}
    metadata = json_chunk(gltf)
    blob.extend(b"\0" * (-len(blob) % 4))
    encoded = struct.pack("<4sIII4s", b"glTF", 2, 28 + len(metadata) + len(blob), len(metadata), b"JSON") + metadata
    (OUT / (k + ".glb")).write_bytes(encoded + struct.pack("<I4s", len(blob), b"BIN\0") + blob)
    seen.add(signature)
    return {"sourceId": k, "name": row["name"], "weaponClass": row["weapon"]}


OUT.mkdir(parents=True, exist_ok=True)
seen = set()
catalog = json.loads((ROOT / "data/catalog.json").read_text())
guns = [gun for row in catalog if row["weapon"] and (gun := export(row))]
entries = ",\n".join("  " + json.dumps(gun, ensure_ascii=False) for gun in guns)
(ROOT / "shared/gun-models.js").write_text("// Generated by tools/prepare-guns.py from the installed NKAS models.\n"
                                           "export const GUN_MODELS = [\n" + entries + "\n];\n")
print(f"Exported {len(guns)} unique textured weapons.")
