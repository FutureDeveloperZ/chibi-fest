"""Extract NIKKE 3D field maps (campaign, event, lost sector) directly from local cache to GLB."""
import argparse
import json
import math
from pathlib import Path
import re
import sys
import numpy as np
import UnityPy
from UnityPy.export.MeshExporter import MeshHandler

sys.path.insert(0, str(Path(__file__).resolve().parent))
from cache import DEFAULT_CACHE, NikkeProjectCache
from gltf_writer import GlbBuilder

SKIP_MAP_TOKENS = (
    "shadow",
    "navi",
    "field_navi",
    "light_",
    "fx_",
    "collider",
    "col_",
    "trigger",
    "particle",
    "fog_",
    "aura",
    "smoke",
    "vfx",
    "camera",
    "gizmo",
    "pointlight",
    "spotlight",
    "water_",
    "_water",
)

ALPHA_CUTOUT_TOKENS = ("leaf", "tree", "grass", "flower", "bush", "fence", "wire", "vine", "foliage", "plant", "net")


def unity_pos_to_gltf(p) -> list[float]:
    return [-float(p.x), float(p.y), float(p.z)]


def unity_quat_to_gltf(q) -> list[float]:
    x, y, z, w = float(q.x), -float(q.y), -float(q.z), float(q.w)
    n = math.sqrt(x * x + y * y + z * z + w * w)
    if n < 1e-8:
        return [0.0, 0.0, 0.0, 1.0]
    return [x / n, y / n, z / n, w / n]


def unity_scale_to_gltf(s) -> list[float]:
    return [float(s.x), float(s.y), float(s.z)]


def unity_bindpose_to_gltf_colmajor(bind) -> list[float]:
    m = [[float(getattr(bind, f"e{r}{c}")) for c in range(4)] for r in range(4)]
    for k in (1, 2, 3):
        m[0][k] = -m[0][k]
        m[k][0] = -m[k][0]
    return [m[r][c] for c in range(4) for r in range(4)]


def extract_map_bundle(
    bundle_path: Path,
    output_glb: Path,
    map_id: str,
    max_tex_size: int = 1024,
    include_npcs: bool = False,
    root_name_filter: str | None = None,
) -> dict:
    env = UnityPy.load(str(bundle_path))
    obj_by_pid = {o.path_id: o for o in env.objects}

    transforms = {}
    gameobjects = {}
    for o in env.objects:
        if o.type.name == "Transform":
            transforms[o.path_id] = o.read()
        elif o.type.name == "GameObject":
            gameobjects[o.path_id] = o.read()

    roots = [pid for pid, t in transforms.items() if t.m_Father.path_id == 0]
    if not roots:
        raise ValueError(f"No root Transform in {bundle_path.name}")

    def subtree_size(pid: int) -> int:
        t = transforms[pid]
        return 1 + sum(subtree_size(c.path_id) for c in t.m_Children if c.path_id in transforms)

    if root_name_filter:
        matched_roots = [
            pid
            for pid in roots
            if gameobjects.get(transforms[pid].m_GameObject.path_id)
            and gameobjects[transforms[pid].m_GameObject.path_id].m_Name == root_name_filter
        ]
        if not matched_roots:
            raise ValueError(f"Root '{root_name_filter}' not found in {bundle_path.name}")
        selected_roots = matched_roots
    else:
        # Include the largest root plus any other substantial sibling roots (>=50 nodes, e.g. Arena/Outpost multi-root scenes)
        ranked = sorted(((subtree_size(pid), pid) for pid in roots), reverse=True)
        top_size = ranked[0][0]
        selected_roots = [ranked[0][1]] + [
            pid for sz, pid in ranked[1:] if sz >= max(30, top_size // 20)
        ]

    root_tid = selected_roots[0]

    def is_go_active_chain(tid: int) -> bool:
        cur = tid
        while cur in transforms:
            go = gameobjects.get(transforms[cur].m_GameObject.path_id)
            if go and not getattr(go, "m_IsActive", True):
                return False
            parent = transforms[cur].m_Father.path_id
            if not parent:
                break
            cur = parent
        return True

    def should_skip_name(name: str) -> bool:
        low = name.lower()
        if any(tok in low for tok in SKIP_MAP_TOKENS):
            return True
        if not include_npcs and ("field_npc" in low or re.search(r"(?:^|_)c\d{3,4}_\d{2}", low)):
            return True
        return False

    builder = GlbBuilder()
    tex_cache: dict[int, tuple[int, bool]] = {}
    mat_cache: dict[int, int] = {}
    mesh_cache: dict[tuple[int, tuple[int, ...]], tuple[int, int, np.ndarray]] = {}

    def get_material(mat_pptr) -> int:
        pid = mat_pptr.path_id
        if not pid or mat_pptr.file_id != 0 or pid not in obj_by_pid:
            return -1
        if pid in mat_cache:
            return mat_cache[pid]
        mat = obj_by_pid[pid].read()
        mat_name = mat.m_Name
        low = mat_name.lower()
        if any(tok in low for tok in ("field_navi", "fx_", "_add", "_blen", "shadow", "collider")):
            mat_cache[pid] = -1
            return -1

        tex_idx = None
        has_cutout_alpha = False
        # Priority order: _MainTex, _BaseMap, _Albedo, then first local Texture2D
        tex_envs = list(mat.m_SavedProperties.m_TexEnvs)
        chosen_tpid = None
        for wanted in ("_MainTex", "_BaseMap", "_Albedo", "_Diffuse"):
            for k, v in tex_envs:
                if k == wanted and v.m_Texture.path_id and v.m_Texture.file_id == 0 and v.m_Texture.path_id in obj_by_pid:
                    chosen_tpid = v.m_Texture.path_id
                    break
            if chosen_tpid is not None:
                break
        if chosen_tpid is None:
            for k, v in tex_envs:
                if v.m_Texture.path_id and v.m_Texture.file_id == 0 and v.m_Texture.path_id in obj_by_pid:
                    if not any(x in k.lower() for x in ("normal", "bump", "mask", "noise", "dissolve", "lightmap")):
                        chosen_tpid = v.m_Texture.path_id
                        break

        if chosen_tpid is not None:
            if chosen_tpid not in tex_cache:
                tex = obj_by_pid[chosen_tpid].read()
                img = tex.image.convert("RGBA")
                # Detect true alpha cutout vs opaque atlas
                alpha_extrema = img.getchannel("A").getextrema()
                has_alpha = alpha_extrema[0] < 200
                t_idx = builder.add_image_pil(img, name=tex.m_Name, max_size=max_tex_size)
                tex_cache[chosen_tpid] = (t_idx, has_alpha)
            tex_idx, has_cutout_alpha = tex_cache[chosen_tpid]

        if tex_idx is None:
            mat_cache[pid] = -1
            return -1

        is_cutout = has_cutout_alpha and any(tok in low for tok in ALPHA_CUTOUT_TOKENS)
        # Also check explicit Unity _AlphaClip float
        for fk, fv in mat.m_SavedProperties.m_Floats:
            if fk in ("_AlphaClip", "_ALPHATEST_ON") and fv >= 0.5 and has_cutout_alpha:
                is_cutout = True
                break

        mat_idx = builder.add_material(
            name=mat_name,
            tex_idx=tex_idx,
            base_color=(1.0, 1.0, 1.0, 1.0),
            metallic=0.0,
            roughness=0.88,
            alpha_mode="MASK" if is_cutout else "OPAQUE",
            alpha_cutoff=0.45 if is_cutout else None,
            double_sided=is_cutout,
        )
        mat_cache[pid] = mat_idx
        return mat_idx

    # Build full node hierarchy first
    tid_to_node: dict[int, int] = {}

    def build_nodes(tid: int) -> int:
        t = transforms[tid]
        go = gameobjects.get(t.m_GameObject.path_id)
        name = go.m_Name if go else f"node_{tid}"
        node_idx = builder.add_node(
            name=name,
            translation=unity_pos_to_gltf(t.m_LocalPosition),
            rotation=unity_quat_to_gltf(t.m_LocalRotation),
            scale=unity_scale_to_gltf(t.m_LocalScale),
        )
        tid_to_node[tid] = node_idx
        child_nodes = [build_nodes(c.path_id) for c in t.m_Children if c.path_id in transforms]
        if child_nodes:
            builder.nodes[node_idx]["children"] = child_nodes
        return node_idx

    root_nodes = [build_nodes(rtid) for rtid in selected_roots]
    root_node = root_nodes[0]
    builder.scene_roots.extend(root_nodes)

    # Compute world matrices to track scene bounds & bake static skinned props
    world_mats: dict[int, np.ndarray] = {}

    def trs_mat(node: dict) -> np.ndarray:
        t = node.get("translation", [0.0, 0.0, 0.0])
        q = node.get("rotation", [0.0, 0.0, 0.0, 1.0])
        s = node.get("scale", [1.0, 1.0, 1.0])
        x, y, z, w = q
        return np.array(
            [
                [(1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y - z * w) * s[1], 2 * (x * z + y * w) * s[2], t[0]],
                [2 * (x * y + z * w) * s[0], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z - x * w) * s[2], t[1]],
                [2 * (x * z - y * w) * s[0], 2 * (y * z + x * w) * s[1], (1 - 2 * (x * x + y * y)) * s[2], t[2]],
                [0.0, 0.0, 0.0, 1.0],
            ],
            dtype=np.float64,
        )

    def compute_worlds(node_idx: int, parent_m: np.ndarray):
        cur = parent_m @ trs_mat(builder.nodes[node_idx])
        world_mats[node_idx] = cur
        for ch in builder.nodes[node_idx].get("children", []):
            compute_worlds(ch, cur)

    for rn in root_nodes:
        compute_worlds(rn, np.eye(4, dtype=np.float64))

    def decode_unity_mesh(mesh_pid: int):
        mesh = obj_by_pid[mesh_pid].read()
        mh = MeshHandler(mesh)
        mh.process()
        if not mh.m_Vertices or len(mh.m_Vertices) < 3:
            return None
        verts = np.asarray(mh.m_Vertices, dtype=np.float32)
        if verts.ndim == 1:
            verts = verts.reshape(-1, 3)
        verts = verts[:, :3].copy()
        verts[:, 0] = -verts[:, 0]

        norms = None
        if mh.m_Normals and len(mh.m_Normals) == len(verts):
            n = np.asarray(mh.m_Normals, dtype=np.float32)
            if n.ndim == 1:
                n = n.reshape(-1, 3)
            norms = n[:, :3].copy()
            norms[:, 0] = -norms[:, 0]

        uv0 = None
        if mh.m_UV0 and len(mh.m_UV0) == len(verts):
            u = np.asarray(mh.m_UV0, dtype=np.float32)
            if u.ndim == 1:
                u = u.reshape(-1, 2)
            uv0 = u[:, :2].copy()
            uv0[:, 1] = 1.0 - uv0[:, 1]

        sub_indices = []
        for tris in mh.get_triangles():
            if not tris:
                sub_indices.append(np.zeros(0, dtype=np.uint32))
                continue
            arr = np.asarray(tris, dtype=np.uint32).reshape(-1, 3)
            arr = arr[:, [0, 2, 1]].reshape(-1)
            sub_indices.append(arr)
        return mesh, mh, verts, norms, uv0, sub_indices

    mesh_instances = 0
    tri_count = 0
    bounds_min = np.array([1e9, 1e9, 1e9], dtype=np.float64)
    bounds_max = np.array([-1e9, -1e9, -1e9], dtype=np.float64)

    def update_bounds(pts_world: np.ndarray):
        nonlocal bounds_min, bounds_max
        if len(pts_world) == 0:
            return
        bounds_min = np.minimum(bounds_min, np.min(pts_world, axis=0))
        bounds_max = np.maximum(bounds_max, np.max(pts_world, axis=0))

    for tid, node_idx in list(tid_to_node.items()):
        if not is_go_active_chain(tid):
            continue
        go = gameobjects.get(transforms[tid].m_GameObject.path_id)
        if not go or should_skip_name(go.m_Name):
            continue

        for comp in go.m_Components:
            cname = comp.type.name
            if cname == "MeshRenderer":
                mr = comp.read()
                if not getattr(mr, "m_Enabled", True):
                    continue
                mf_comp = next((c for c in go.m_Components if c.type.name == "MeshFilter"), None)
                if not mf_comp:
                    continue
                mf = mf_comp.read()
                mpid = mf.m_Mesh.path_id
                if not mpid or mf.m_Mesh.file_id != 0 or mpid not in obj_by_pid:
                    continue
                mat_ids = tuple(get_material(mp) for mp in mr.m_Materials)
                if not any(m >= 0 for m in mat_ids):
                    continue

                cache_key = (mpid, mat_ids)
                if cache_key in mesh_cache:
                    m_idx, m_tris, local_bbox = mesh_cache[cache_key]
                else:
                    res = decode_unity_mesh(mpid)
                    if res is None:
                        continue
                    mesh, mh, verts, norms, uv0, sub_indices = res
                    if should_skip_name(mesh.m_Name):
                        continue
                    submeshes = [
                        (idx_arr, mat_ids[si] if si < len(mat_ids) else mat_ids[0])
                        for si, idx_arr in enumerate(sub_indices)
                        if len(idx_arr) > 0 and (mat_ids[si] if si < len(mat_ids) else mat_ids[0]) >= 0
                    ]
                    if not submeshes:
                        continue
                    m_idx = builder.add_mesh(mesh.m_Name, verts, norms, uv0, submeshes)
                    m_tris = sum(len(s[0]) // 3 for s in submeshes)
                    lo = np.min(verts, axis=0)
                    hi = np.max(verts, axis=0)
                    local_bbox = np.array(
                        [[x, y, z, 1.0] for x in (lo[0], hi[0]) for y in (lo[1], hi[1]) for z in (lo[2], hi[2])],
                        dtype=np.float64,
                    )
                    mesh_cache[cache_key] = (m_idx, m_tris, local_bbox)

                builder.nodes[node_idx]["mesh"] = m_idx
                mesh_instances += 1
                tri_count += m_tris
                wm = world_mats.get(node_idx, np.eye(4))
                corners = (local_bbox @ wm.T)[:, :3]
                update_bounds(corners)

            elif cname == "SkinnedMeshRenderer":
                smr = comp.read()
                if not getattr(smr, "m_Enabled", True):
                    continue
                mpid = smr.m_Mesh.path_id
                if not mpid or smr.m_Mesh.file_id != 0 or mpid not in obj_by_pid:
                    continue
                mat_ids = [get_material(mp) for mp in smr.m_Materials]
                if not any(m >= 0 for m in mat_ids):
                    continue
                res = decode_unity_mesh(mpid)
                if res is None:
                    continue
                mesh, mh, verts, norms, uv0, sub_indices = res
                if should_skip_name(mesh.m_Name):
                    continue
                submeshes = [
                    (idx_arr, mat_ids[si] if si < len(mat_ids) else mat_ids[0])
                    for si, idx_arr in enumerate(sub_indices)
                    if len(idx_arr) > 0 and (mat_ids[si] if si < len(mat_ids) else mat_ids[0]) >= 0
                ]
                if not submeshes:
                    continue
                # Bake posed vertices into world space for static map props (cranes, arkbuster, etc.)
                bind_poses = list(mesh.m_BindPose) if mesh.m_BindPose else []
                joint_nodes = [tid_to_node.get(bp.path_id, root_node) for bp in smr.m_Bones]
                if joint_nodes and bind_poses and mh.m_BoneIndices and mh.m_BoneWeights and len(mh.m_BoneIndices) == len(verts):
                    n_bones = len(joint_nodes)
                    skin_mats = []
                    for bi in range(n_bones):
                        ibm = (
                            np.asarray(unity_bindpose_to_gltf_colmajor(bind_poses[bi]), dtype=np.float64)
                            .reshape(4, 4)
                            .T
                            if bi < len(bind_poses)
                            else np.eye(4)
                        )
                        skin_mats.append(world_mats.get(joint_nodes[bi], np.eye(4)) @ ibm)
                    posed = np.zeros_like(verts, dtype=np.float32)
                    for vi in range(len(verts)):
                        p4 = np.array([verts[vi, 0], verts[vi, 1], verts[vi, 2], 1.0], dtype=np.float64)
                        bi_row = mh.m_BoneIndices[vi]
                        bw_row = mh.m_BoneWeights[vi]
                        k_len = min(4, len(bi_row), len(bw_row))
                        acc = np.zeros(3, dtype=np.float64)
                        w_sum = 0.0
                        for k in range(k_len):
                            b_id = int(bi_row[k])
                            w = float(bw_row[k])
                            if 0 <= b_id < n_bones and w > 0.0:
                                acc += w * (skin_mats[b_id] @ p4)[:3]
                                w_sum += w
                        posed[vi] = (acc / w_sum) if w_sum > 1e-6 else (skin_mats[0] @ p4)[:3]
                    m_idx = builder.add_mesh(mesh.m_Name, posed, None, uv0, submeshes)
                    sm_node = builder.add_node(name=f"{go.m_Name}_baked", mesh=m_idx)
                    builder.scene_roots.append(sm_node)
                    update_bounds(posed)
                else:
                    m_idx = builder.add_mesh(mesh.m_Name, verts, norms, uv0, submeshes)
                    builder.nodes[node_idx]["mesh"] = m_idx
                    wm = world_mats.get(node_idx, np.eye(4))
                    lo = np.min(verts, axis=0)
                    hi = np.max(verts, axis=0)
                    local_bbox = np.array(
                        [[x, y, z, 1.0] for x in (lo[0], hi[0]) for y in (lo[1], hi[1]) for z in (lo[2], hi[2])],
                        dtype=np.float64,
                    )
                    update_bounds((local_bbox @ wm.T)[:, :3])
                mesh_instances += 1
                tri_count += sum(len(s[0]) // 3 for s in submeshes)

    glb_bytes = builder.write(output_glb)
    bounds = {"min": [0, 0, 0], "max": [0, 0, 0], "size": [0, 0, 0]}
    if bounds_min[0] < 1e8:
        bounds = {
            "min": [round(float(x), 2) for x in bounds_min],
            "max": [round(float(x), 2) for x in bounds_max],
            "size": [round(float(x), 2) for x in (bounds_max - bounds_min)],
        }

    return {
        "id": map_id,
        "bundle": bundle_path.name,
        "glb": str(output_glb),
        "bytes": glb_bytes,
        "instances": mesh_instances,
        "uniqueMeshes": len(builder.meshes),
        "triangles": tri_count,
        "textures": len(builder.images),
        "materials": len(builder.materials),
        "bounds": bounds,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=DEFAULT_CACHE)
    parser.add_argument("--work", type=Path, default=Path(".cache/nikke-extract"))
    parser.add_argument("--out", type=Path, default=Path("artifacts/nikke-extract/maps"))
    parser.add_argument(
        "--source",
        choices=["fd", "outpost", "arena", "sdlobby", "all"],
        default="fd",
        help="Which NIKKE 3D map source group to read",
    )
    parser.add_argument(
        "--maps",
        nargs="*",
        help="Map tokens to extract (e.g. fcbg_arkcity_001 outpostmap surface_outpost fabg_arenachampion)",
    )
    parser.add_argument("--pattern", default=None, help="Regex filter on bundle keys")
    parser.add_argument("--limit", type=int, default=0)
    parser.add_argument("--max-tex-size", type=int, default=1024)
    args = parser.parse_args()

    # Build candidate list: (project_name, map_id, bundle_key, root_name_filter)
    candidates: list[tuple[str, str, str, str | None]] = []
    caches: dict[str, NikkeProjectCache] = {}

    def get_cache(proj: str) -> NikkeProjectCache:
        if proj not in caches:
            caches[proj] = NikkeProjectCache(args.cache, proj, args.work)
        return caches[proj]

    if args.source in ("fd", "all"):
        fd = get_cache("fd")
        for k in fd.keys("%(hd)%_model_%"):
            if k.startswith(("campaignmapmodelgroup(hd)", "eventfieldmapmodelgroup(hd)", "lostsectormapmodelgroup(hd)")):
                mid = re.sub(r"_model_[0-9a-f]{32}\.bundle$", "", k.split("_assets_")[-1])
                candidates.append(("fd", mid, k, None))

    if args.source in ("outpost", "all"):
        core = get_cache("core")
        for k in core.keys("outpostmapgroup_assets_%"):
            mid = re.sub(r"_[0-9a-f]{32}\.bundle$", "", k.split("_assets_")[-1])
            candidates.append(("core", mid, k, None))

    if args.source in ("arena", "all"):
        core = get_cache("core")
        for k in core.keys("arenalevelmapgroup_assets_%"):
            if "_simulation_" in k:
                continue
            mid = re.sub(r"_[0-9a-f]{32}\.bundle$", "", k.split("_assets_")[-1])
            candidates.append(("core", mid, k, None))

    if args.source in ("sdlobby", "all"):
        fd = get_cache("fd")
        for k in fd.keys("sdlobbygroup_%"):
            for rname in (
                "lobby_febg_domeconcert_001_01",
                "lobby_febg_domeconcert_001_02",
                "lobby_febg_snowvillage_001_01",
                "lobby_febg_aquarium_001_01",
            ):
                candidates.append(("fd", rname, k, rname))

    selected: list[tuple[str, str, str, str | None]] = []
    if args.maps:
        for token in args.maps:
            exact = next((c for c in candidates if c[1].lower() == token.lower()), None)
            loose = exact or next((c for c in candidates if token.lower() in c[1].lower() or token.lower() in c[2].lower()), None)
            if loose:
                selected.append(loose)
            else:
                print(f"WARNING: no map found for {token}", file=sys.stderr)
    else:
        rx = re.compile(args.pattern or ".", re.I)
        selected = [c for c in candidates if rx.search(c[1]) or rx.search(c[2])]

    if args.limit > 0:
        selected = selected[: args.limit]

    args.out.mkdir(parents=True, exist_ok=True)
    bundle_dir = args.work / "bundles/maps"
    manifest = []

    for proj, mid, key, root_filter in selected:
        bpath = get_cache(proj).extract_bundle(key, bundle_dir / Path(key).name)
        out_glb = args.out / f"{mid}.glb"
        try:
            info = extract_map_bundle(
                bpath, out_glb, mid, max_tex_size=args.max_tex_size, root_name_filter=root_filter
            )
            info["sourceGroup"] = proj
            manifest.append(info)
            print(
                f"OK {mid:36s} {info['bytes']/1024/1024:5.2f} MB | {info['triangles']:7d} tris | "
                f"{info['instances']:4d} inst ({info['uniqueMeshes']:3d} unique) | "
                f"{info['textures']:2d} tex | size={info['bounds']['size']}",
                flush=True,
            )
        except Exception as exc:
            print(f"FAIL {mid}: {exc}", file=sys.stderr)

    mpath = args.out / "manifest.json"
    existing = {}
    if mpath.exists():
        for row in json.loads(mpath.read_text()).get("maps", []):
            existing[row["id"]] = row
    for row in manifest:
        existing[row["id"]] = row
    mpath.write_text(json.dumps({"maps": list(existing.values())}, indent=2))
    print(f"\nWrote {len(manifest)} Map GLBs -> {args.out} (manifest total: {len(existing)})")


if __name__ == "__main__":
    main()
