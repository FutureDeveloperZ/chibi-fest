"""Extract NIKKE 3D Rapture models + full skeletal animations directly from local cache to GLB."""
import argparse
from collections import defaultdict
import json
import math
from pathlib import Path
import re
import struct
import sys
import zlib
import numpy as np
import UnityPy
from UnityPy.export.MeshExporter import MeshHandler

sys.path.insert(0, str(Path(__file__).resolve().parent))
from cache import DEFAULT_CACHE, NikkeProjectCache
from gltf_writer import GlbBuilder

SKIP_MESH_TOKENS = (
    "shadow",
    "parts_col",
    "core_col",
    "collider",
    "fx_",
    "fbx_stone",
    "particle",
    "vfx",
    "hit_box",
    "hitbox",
)

# Canonical readable names for NIKKE's mBase_* animation override keys
BASE_STATE_ALIASES = {
    "mBase_idle_01": "idle",
    "mBase_move_front_01": "move_front",
    "mBase_move_back_01": "move_back",
    "mBase_move_left_01": "move_left",
    "mBase_move_right_01": "move_right",
    "mBase_move_front_left_01": "move_front_left",
    "mBase_move_front_right_01": "move_front_right",
    "mBase_move_back_left_01": "move_back_left",
    "mBase_move_back_right_01": "move_back_right",
    "mBase_jump_start_01": "jump_start",
    "mBase_jump_loop_01": "jump_loop",
    "mBase_jump_end_01": "jump_end",
    "mBase_shot_01": "shot_01",
    "mBase_shot_02": "shot_02",
    "mBase_shot_casting_01": "shot_cast_01",
    "mBase_shot_casting_02": "shot_cast_02",
    "mBase_shot_end_01": "shot_end_01",
    "mBase_shot_end_02": "shot_end_02",
    "mBase_appearance_01": "appearance",
    "mBase_destroy_motion_01": "destroy",
    "mBase_damage_arm_left_01": "hit_left",
    "mBase_damage_arm_right_01": "hit_right",
}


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
    """Conjugate Unity 4x4 row-major bindpose by S=diag(-1,1,1) and emit glTF column-major."""
    m = [[float(getattr(bind, f"e{r}{c}")) for c in range(4)] for r in range(4)]
    # S * M * S negates row 0 (cols 1,2,3) and col 0 (rows 1,2,3)
    for k in (1, 2, 3):
        m[0][k] = -m[0][k]
        m[k][0] = -m[k][0]
    # Transpose to column-major
    return [m[r][c] for c in range(4) for r in range(4)]


def clean_clip_name(name: str, monster_id: str) -> str:
    if name in BASE_STATE_ALIASES:
        return BASE_STATE_ALIASES[name]
    s = name.strip()
    if s.lower().startswith("mbase_"):
        s = s[6:]
    if s.lower().startswith(monster_id.lower() + "_"):
        s = s[len(monster_id) + 1 :]
    s = re.sub(r"-raw$", "", s, flags=re.I)
    s = re.sub(r"[^A-Za-z0-9_]+", "_", s).strip("_").lower()
    return s or name


def decode_streamed_clip(sc: dict) -> dict[int, list[tuple[float, tuple[float, float, float, float]]]]:
    """Decode Unity StreamedClip uint32 data -> per-curve list of (time, (c0,c1,c2,c3))."""
    data = sc.get("data", [])
    per_curve: dict[int, list[tuple[float, tuple[float, float, float, float]]]] = defaultdict(list)
    pos = 0
    n = len(data)
    while pos + 2 <= n:
        t = struct.unpack("<f", struct.pack("<I", data[pos] & 0xFFFFFFFF))[0]
        count = data[pos + 1]
        pos += 2
        if pos + count * 5 > n:
            break
        for _ in range(count):
            c_idx = data[pos]
            c0, c1, c2, c3 = struct.unpack(
                "<4f", struct.pack("<4I", *[x & 0xFFFFFFFF for x in data[pos + 1 : pos + 5]])
            )
            pos += 5
            if not math.isnan(t) and abs(t) < 1e30:
                per_curve[c_idx].append((t, (c0, c1, c2, c3)))
    return per_curve


def eval_streamed_curve(
    keys: list[tuple[float, tuple[float, float, float, float]]], times: np.ndarray
) -> np.ndarray:
    if not keys:
        return np.zeros(len(times), dtype=np.float32)
    out = np.empty(len(times), dtype=np.float32)
    ki = 0
    nk = len(keys)
    for i, t in enumerate(times):
        tf = float(t)
        while ki + 1 < nk and keys[ki + 1][0] <= tf + 1e-6:
            ki += 1
        kt, (c0, c1, c2, c3) = keys[ki]
        dt = max(0.0, tf - kt)
        out[i] = ((c0 * dt + c1) * dt + c2) * dt + c3
    return out


def decode_animation_clip(clip_tt: dict) -> tuple[float, dict[tuple[int, int], tuple[np.ndarray, np.ndarray]]]:
    """Decode a Unity AnimationClip typetree into {(path_hash, attr): (times, values)} in Unity space.

    attr: 1=translation(3), 2=rotation(4), 3=scale(3)
    """
    mc_wrap = clip_tt.get("m_MuscleClip", {})
    stop_time = float(mc_wrap.get("m_StopTime", 0.0))
    start_time = float(mc_wrap.get("m_StartTime", 0.0))
    duration = max(0.0, stop_time - start_time)
    mc = mc_wrap.get("m_Clip", {}).get("data", {})
    sc = mc.get("m_StreamedClip", {})
    dc = mc.get("m_DenseClip", {})
    cc = mc.get("m_ConstantClip", {})

    s_count = int(sc.get("curveCount", 0))
    d_count = int(dc.get("m_CurveCount", 0))
    d_frames = int(dc.get("m_FrameCount", 0))
    d_rate = float(dc.get("m_SampleRate", 30.0)) or 30.0
    d_begin = float(dc.get("m_BeginTime", 0.0))
    d_samples = dc.get("m_SampleArray", [])
    c_data = cc.get("data", [])

    # Determine sampling grid
    if d_frames >= 2:
        times = np.arange(d_frames, dtype=np.float32) / np.float32(d_rate) + np.float32(d_begin)
        if duration > 0:
            times = np.clip(times, 0.0, duration)
            if times[-1] < duration - 1e-4:
                times[-1] = duration
    elif duration > 1e-4:
        sample_rate = float(clip_tt.get("m_SampleRate", 30.0)) or 30.0
        n_frames = max(2, int(round(duration * sample_rate)) + 1)
        times = np.linspace(0.0, duration, n_frames, dtype=np.float32)
    else:
        times = np.array([0.0], dtype=np.float32)

    streamed = decode_streamed_clip(sc) if s_count > 0 else {}
    dense_arr = (
        np.asarray(d_samples, dtype=np.float32).reshape(d_frames, d_count)
        if (d_frames > 0 and d_count > 0 and len(d_samples) >= d_frames * d_count)
        else None
    )

    def get_curve(idx: int) -> np.ndarray:
        if idx < s_count:
            return eval_streamed_curve(streamed.get(idx, []), times)
        d_idx = idx - s_count
        if d_idx < d_count:
            if dense_arr is not None:
                if len(times) == d_frames:
                    return dense_arr[:, d_idx].copy()
                # Resample linearly onto times
                d_times = np.arange(d_frames, dtype=np.float32) / np.float32(d_rate) + np.float32(d_begin)
                return np.interp(times, d_times, dense_arr[:, d_idx]).astype(np.float32)
            return np.zeros(len(times), dtype=np.float32)
        c_idx = d_idx - d_count
        val = float(c_data[c_idx]) if 0 <= c_idx < len(c_data) else 0.0
        return np.full(len(times), val, dtype=np.float32)

    dim_for_attr = {1: 3, 2: 4, 3: 3, 4: 3}
    curves: dict[tuple[int, int], tuple[np.ndarray, np.ndarray]] = {}
    cursor = 0
    for gb in clip_tt.get("m_ClipBindingConstant", {}).get("genericBindings", []):
        attr = int(gb.get("attribute", 0))
        type_id = int(gb.get("typeID", 0))
        path_hash = int(gb.get("path", 0)) & 0xFFFFFFFF
        dim = dim_for_attr.get(attr, 1) if type_id == 4 else 1
        if type_id == 4 and attr in (1, 2, 3):
            cols = [get_curve(cursor + k) for k in range(dim)]
            vals = np.stack(cols, axis=1)
            # Compress constant curves down to 2 keyframes [0, duration] to save space
            if len(times) > 2 and np.max(np.abs(vals - vals[0:1])) < 1e-5:
                t_out = np.array([times[0], times[-1]], dtype=np.float32)
                v_out = np.stack([vals[0], vals[0]], axis=0)
                curves[(path_hash, attr)] = (t_out, v_out)
            else:
                curves[(path_hash, attr)] = (times, vals)
        cursor += dim
    return duration, curves


def convert_unity_curves_to_gltf(
    attr: int, values: np.ndarray
) -> tuple[str, np.ndarray]:
    v = values.astype(np.float32).copy()
    if attr == 1:
        v[:, 0] = -v[:, 0]
        return "translation", v
    if attr == 2:
        v[:, 1] = -v[:, 1]
        v[:, 2] = -v[:, 2]
        norms = np.linalg.norm(v, axis=1, keepdims=True)
        bad = norms[:, 0] < 1e-8
        norms[bad] = 1.0
        v /= norms
        v[bad] = np.array([0.0, 0.0, 0.0, 1.0], dtype=np.float32)
        # Ensure quaternion hemisphere continuity across consecutive keyframes
        for i in range(1, len(v)):
            if float(np.dot(v[i - 1], v[i])) < 0.0:
                v[i] = -v[i]
        return "rotation", v
    return "scale", v


def extract_rapture_bundle(
    bundle_path: Path,
    output_glb: Path,
    monster_id: str,
    extra_anim_bundles: list[Path] | None = None,
    max_tex_size: int = 1024,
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

    # Pick the main prefab root (usually the one with the largest subtree)
    def subtree_size(pid: int) -> int:
        t = transforms[pid]
        return 1 + sum(subtree_size(c.path_id) for c in t.m_Children if c.path_id in transforms)

    root_tid = max(roots, key=subtree_size)

    # Walk Transform tree and allocate glTF nodes
    builder = GlbBuilder()
    tid_to_node: dict[int, int] = {}
    node_to_tid: dict[int, int] = {}
    go_to_tid: dict[int, int] = {}
    children_map: dict[int, list[int]] = {}

    def build_nodes(tid: int) -> int:
        t = transforms[tid]
        go = gameobjects.get(t.m_GameObject.path_id)
        name = go.m_Name if go else f"node_{tid}"
        if go:
            go_to_tid[t.m_GameObject.path_id] = tid
        child_tids = [c.path_id for c in t.m_Children if c.path_id in transforms]
        children_map[tid] = child_tids
        node_idx = builder.add_node(
            name=name,
            translation=unity_pos_to_gltf(t.m_LocalPosition),
            rotation=unity_quat_to_gltf(t.m_LocalRotation),
            scale=unity_scale_to_gltf(t.m_LocalScale),
        )
        tid_to_node[tid] = node_idx
        node_to_tid[node_idx] = tid
        child_nodes = [build_nodes(c) for c in child_tids]
        if child_nodes:
            builder.nodes[node_idx]["children"] = child_nodes
        return node_idx

    root_node = build_nodes(root_tid)
    builder.scene_roots.append(root_node)

    # Cache textures & materials
    tex_cache: dict[int, int] = {}
    mat_cache: dict[int, int] = {}

    def get_material(mat_pptr) -> int:
        pid = mat_pptr.path_id
        if not pid or mat_pptr.file_id != 0 or pid not in obj_by_pid:
            return -1
        if pid in mat_cache:
            return mat_cache[pid]
        mat_obj = obj_by_pid[pid]
        mat = mat_obj.read()
        mat_name = mat.m_Name
        tex_idx = None
        for k, v in mat.m_SavedProperties.m_TexEnvs:
            if k in ("_MainTex", "_BaseMap") and v.m_Texture.path_id and v.m_Texture.file_id == 0:
                tpid = v.m_Texture.path_id
                if tpid in obj_by_pid:
                    if tpid not in tex_cache:
                        tex = obj_by_pid[tpid].read()
                        tex_cache[tpid] = builder.add_image_pil(
                            tex.image, name=tex.m_Name, max_size=max_tex_size
                        )
                    tex_idx = tex_cache[tpid]
                    break
        is_core = "core" in mat_name.lower()
        mat_idx = builder.add_material(
            name=mat_name,
            tex_idx=tex_idx,
            base_color=(1.0, 1.0, 1.0, 1.0),
            metallic=0.08 if is_core else 0.12,
            roughness=0.35 if is_core else 0.58,
            emissive_tex_idx=tex_idx if is_core else None,
            emissive_factor=(0.9, 0.25, 0.25) if is_core else None,
            double_sided=True,
        )
        mat_cache[pid] = mat_idx
        return mat_idx

    # Collect SkinnedMeshRenderers and static MeshRenderers under root_tid
    mesh_count = 0
    tri_count = 0
    skin_count = 0
    all_positions_for_bounds = []

    # Compute world rest matrices for bounds estimate
    world_mats: dict[int, np.ndarray] = {}

    def trs_mat(node: dict) -> np.ndarray:
        t = node.get("translation", [0.0, 0.0, 0.0])
        q = node.get("rotation", [0.0, 0.0, 0.0, 1.0])
        s = node.get("scale", [1.0, 1.0, 1.0])
        x, y, z, w = q
        m = np.array(
            [
                [(1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y - z * w) * s[1], 2 * (x * z + y * w) * s[2], t[0]],
                [2 * (x * y + z * w) * s[0], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z - x * w) * s[2], t[1]],
                [2 * (x * z - y * w) * s[0], 2 * (y * z + x * w) * s[1], (1 - 2 * (x * x + y * y)) * s[2], t[2]],
                [0.0, 0.0, 0.0, 1.0],
            ],
            dtype=np.float64,
        )
        return m

    def compute_worlds(node_idx: int, parent_m: np.ndarray):
        cur = parent_m @ trs_mat(builder.nodes[node_idx])
        world_mats[node_idx] = cur
        for ch in builder.nodes[node_idx].get("children", []):
            compute_worlds(ch, cur)

    compute_worlds(root_node, np.eye(4, dtype=np.float64))

    def should_skip_mesh(go_name: str, mesh_name: str, mat_ids: list[int]) -> bool:
        low = (go_name + " " + mesh_name).lower()
        if any(tok in low for tok in SKIP_MESH_TOKENS):
            return True
        if not any(m >= 0 for m in mat_ids):
            return True
        return False

    def extract_mesh_arrays(mesh_obj):
        mesh = mesh_obj.read()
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

        sub_tris = mh.get_triangles()
        sub_indices = []
        for tris in sub_tris:
            if not tris:
                sub_indices.append(np.zeros(0, dtype=np.uint32))
                continue
            arr = np.asarray(tris, dtype=np.uint32).reshape(-1, 3)
            # Reverse winding because of X reflection
            arr = arr[:, [0, 2, 1]].reshape(-1)
            sub_indices.append(arr)
        return mesh, mh, verts, norms, uv0, sub_indices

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

    # Attach skinned meshes directly to root scene (glTF spec ignores skinned mesh node transform)
    for tid, node_idx in list(tid_to_node.items()):
        t = transforms[tid]
        go = gameobjects.get(t.m_GameObject.path_id)
        if not go or not is_go_active_chain(tid):
            continue
        for comp in go.m_Components:
            cname = comp.type.name
            if cname == "SkinnedMeshRenderer":
                smr = comp.read()
                if not getattr(smr, "m_Enabled", True):
                    continue
                if not smr.m_Mesh.path_id or smr.m_Mesh.file_id != 0 or smr.m_Mesh.path_id not in obj_by_pid:
                    continue
                mat_ids = [get_material(mp) for mp in smr.m_Materials]
                res = extract_mesh_arrays(obj_by_pid[smr.m_Mesh.path_id])
                if res is None:
                    continue
                mesh, mh, verts, norms, uv0, sub_indices = res
                if should_skip_mesh(go.m_Name, mesh.m_Name, mat_ids):
                    continue
                if len(verts) <= 3 and len(smr.m_Bones) <= 1:
                    continue

                # Resolve bones & inverse bind matrices
                joint_nodes: list[int] = []
                ibms: list[list[float]] = []
                bind_poses = list(mesh.m_BindPose) if mesh.m_BindPose else []
                for bi, b_pptr in enumerate(smr.m_Bones):
                    b_node = tid_to_node.get(b_pptr.path_id, root_node)
                    joint_nodes.append(b_node)
                    if bi < len(bind_poses):
                        ibms.append(unity_bindpose_to_gltf_colmajor(bind_poses[bi]))
                    else:
                        ibms.append([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])

                if not joint_nodes:
                    # Fallback static attachment
                    submeshes = [
                        (idx_arr, mat_ids[si] if si < len(mat_ids) else mat_ids[0])
                        for si, idx_arr in enumerate(sub_indices)
                        if len(idx_arr) > 0
                    ]
                    if not submeshes:
                        continue
                    m_idx = builder.add_mesh(mesh.m_Name, verts, norms, uv0, submeshes)
                    builder.nodes[node_idx]["mesh"] = m_idx
                    mesh_count += 1
                    tri_count += sum(len(s[0]) // 3 for s in submeshes)
                    continue

                n_bones = len(joint_nodes)
                n_verts = len(verts)
                joints_arr = np.zeros((n_verts, 4), dtype=np.uint16)
                weights_arr = np.zeros((n_verts, 4), dtype=np.float32)
                if mh.m_BoneIndices and mh.m_BoneWeights and len(mh.m_BoneIndices) == n_verts:
                    for vi in range(n_verts):
                        bi_row = mh.m_BoneIndices[vi]
                        bw_row = mh.m_BoneWeights[vi]
                        k_len = min(4, len(bi_row), len(bw_row))
                        w_sum = 0.0
                        for k in range(k_len):
                            b_id = int(bi_row[k])
                            w = float(bw_row[k])
                            if 0 <= b_id < n_bones and w > 0.0:
                                joints_arr[vi, k] = b_id
                                weights_arr[vi, k] = w
                                w_sum += w
                        if w_sum > 1e-6:
                            weights_arr[vi] /= w_sum
                        else:
                            joints_arr[vi, 0] = 0
                            weights_arr[vi, 0] = 1.0
                else:
                    weights_arr[:, 0] = 1.0

                submeshes = [
                    (idx_arr, mat_ids[si] if si < len(mat_ids) else mat_ids[0])
                    for si, idx_arr in enumerate(sub_indices)
                    if len(idx_arr) > 0
                ]
                if not submeshes:
                    continue

                m_idx = builder.add_mesh(
                    mesh.m_Name, verts, norms, uv0, submeshes, joints=joints_arr, weights=weights_arr
                )
                skel_node = tid_to_node.get(smr.m_RootBone.path_id, root_node) if smr.m_RootBone.path_id else root_node
                s_idx = builder.add_skin(
                    f"{go.m_Name}_skin",
                    joint_nodes,
                    np.asarray(ibms, dtype=np.float32),
                    skeleton=skel_node,
                )
                sm_node = builder.add_node(name=f"{go.m_Name}_mesh", mesh=m_idx, skin=s_idx)
                builder.scene_roots.append(sm_node)
                mesh_count += 1
                skin_count += 1
                tri_count += sum(len(s[0]) // 3 for s in submeshes)

                # Estimate skinned world bounds in rest pose
                ibm_mats = [np.asarray(ib, dtype=np.float64).reshape(4, 4).T for ib in ibms]
                skin_mats = [world_mats.get(jn, np.eye(4)) @ im for jn, im in zip(joint_nodes, ibm_mats)]
                # Sample up to 200 vertices for fast accurate rest bounds
                step = max(1, n_verts // 200)
                for vi in range(0, n_verts, step):
                    p4 = np.array([verts[vi, 0], verts[vi, 1], verts[vi, 2], 1.0])
                    wp = np.zeros(3)
                    for k in range(4):
                        w = float(weights_arr[vi, k])
                        if w > 0:
                            wp += w * (skin_mats[int(joints_arr[vi, k])] @ p4)[:3]
                    all_positions_for_bounds.append(wp)

            elif cname == "MeshRenderer":
                mr = comp.read()
                if not getattr(mr, "m_Enabled", True):
                    continue
                mf_comp = next((c for c in go.m_Components if c.type.name == "MeshFilter"), None)
                if not mf_comp:
                    continue
                mf = mf_comp.read()
                if not mf.m_Mesh.path_id or mf.m_Mesh.file_id != 0 or mf.m_Mesh.path_id not in obj_by_pid:
                    continue
                mat_ids = [get_material(mp) for mp in mr.m_Materials]
                res = extract_mesh_arrays(obj_by_pid[mf.m_Mesh.path_id])
                if res is None:
                    continue
                mesh, mh, verts, norms, uv0, sub_indices = res
                if should_skip_mesh(go.m_Name, mesh.m_Name, mat_ids):
                    continue
                submeshes = [
                    (idx_arr, mat_ids[si] if si < len(mat_ids) else mat_ids[0])
                    for si, idx_arr in enumerate(sub_indices)
                    if len(idx_arr) > 0
                ]
                if not submeshes:
                    continue
                m_idx = builder.add_mesh(mesh.m_Name, verts, norms, uv0, submeshes)
                builder.nodes[node_idx]["mesh"] = m_idx
                mesh_count += 1
                tri_count += sum(len(s[0]) // 3 for s in submeshes)
                wm = world_mats.get(node_idx, np.eye(4))
                step = max(1, len(verts) // 200)
                for vi in range(0, len(verts), step):
                    p4 = np.array([verts[vi, 0], verts[vi, 1], verts[vi, 2], 1.0])
                    all_positions_for_bounds.append((wm @ p4)[:3])

    # Build relative-path CRC32 lookup for each Animator
    def build_rel_hash_map(anim_tid: int) -> dict[int, int]:
        mapping: dict[int, int] = {0: tid_to_node[anim_tid]}

        def walk(cur_tid: int, prefix: str):
            for ch_tid in children_map.get(cur_tid, []):
                ch_go = gameobjects.get(transforms[ch_tid].m_GameObject.path_id)
                ch_name = ch_go.m_Name if ch_go else ""
                rel = f"{prefix}/{ch_name}" if prefix else ch_name
                h = zlib.crc32(rel.encode("utf-8")) & 0xFFFFFFFF
                # Keep first/shallowest match if duplicate names exist
                if h not in mapping:
                    mapping[h] = tid_to_node[ch_tid]
                walk(ch_tid, rel)

        walk(anim_tid, "")
        return mapping

    # Gather all active Animators and their clips
    # Group modular AOC overrides by canonical state name, and RAC clips by clip name
    merged_clips: dict[str, dict[tuple[int, str], tuple[np.ndarray, np.ndarray]]] = defaultdict(dict)
    clip_durations: dict[str, float] = {}

    def add_clip_to_state(state_name: str, clip_tt: dict, hash_to_node: dict[int, int]) -> int:
        dur, curves = decode_animation_clip(clip_tt)
        matched = 0
        for (phash, attr), (t_arr, v_arr) in curves.items():
            node_idx = hash_to_node.get(phash)
            if node_idx is None:
                continue
            path_str, gltf_vals = convert_unity_curves_to_gltf(attr, v_arr)
            merged_clips[state_name][(node_idx, path_str)] = (t_arr, gltf_vals)
            matched += 1
        if matched > 0:
            clip_durations[state_name] = max(clip_durations.get(state_name, 0.0), dur)
        return matched

    animators_with_rac: list[tuple[int, dict[int, int]]] = []

    for tid in tid_to_node:
        if not is_go_active_chain(tid):
            continue
        go = gameobjects.get(transforms[tid].m_GameObject.path_id)
        if not go:
            continue
        for comp in go.m_Components:
            if comp.type.name != "Animator":
                continue
            anim = comp.read()
            ctrl_pptr = anim.m_Controller
            if not ctrl_pptr.path_id or ctrl_pptr.file_id != 0 or ctrl_pptr.path_id not in obj_by_pid:
                continue
            ctrl_obj = obj_by_pid[ctrl_pptr.path_id]
            hash_map = build_rel_hash_map(tid)

            if ctrl_obj.type.name == "AnimatorOverrideController":
                ctrl_tt = ctrl_obj.read_typetree()
                for pair in ctrl_tt.get("m_Clips", []):
                    orig = pair["m_OriginalClip"]
                    over = pair["m_OverrideClip"]
                    if over["m_FileID"] != 0 or over["m_PathID"] not in obj_by_pid:
                        continue
                    orig_name = (
                        obj_by_pid[orig["m_PathID"]].read().m_Name
                        if (orig["m_FileID"] == 0 and orig["m_PathID"] in obj_by_pid)
                        else obj_by_pid[over["m_PathID"]].read().m_Name
                    )
                    state_name = clean_clip_name(orig_name, monster_id)
                    over_tt = obj_by_pid[over["m_PathID"]].read_typetree()
                    add_clip_to_state(state_name, over_tt, hash_map)

            elif ctrl_obj.type.name == "AnimatorController":
                animators_with_rac.append((tid, hash_map))
                ctrl_tt = ctrl_obj.read_typetree()
                for cp in ctrl_tt.get("m_AnimationClips", []):
                    if cp["m_FileID"] != 0 or cp["m_PathID"] not in obj_by_pid:
                        continue
                    c_obj = obj_by_pid[cp["m_PathID"]]
                    c_tt = c_obj.read_typetree()
                    cname = c_tt.get("m_Name", "")
                    if cname.lower().startswith("mbase_") or cname.lower().startswith("recorded") or cname.lower().startswith("fx_"):
                        continue
                    state_name = clean_clip_name(cname, monster_id)
                    add_clip_to_state(state_name, c_tt, hash_map)

    # Load any extra spotmonsteranimation bundles (used by bosses)
    if extra_anim_bundles and animators_with_rac:
        # Use the animator with the largest bone hash map (usually the main boss rig)
        _, main_hash_map = max(animators_with_rac, key=lambda pair: len(pair[1]))
        for ab_path in extra_anim_bundles:
            a_env = UnityPy.load(str(ab_path))
            for ao in a_env.objects:
                if ao.type.name == "AnimationClip":
                    c_tt = ao.read_typetree()
                    cname = c_tt.get("m_Name", "")
                    if cname.lower().startswith("mbase_") or cname.lower().startswith("fx_"):
                        continue
                    state_name = clean_clip_name(cname, monster_id)
                    if state_name not in merged_clips:
                        add_clip_to_state(state_name, c_tt, main_hash_map)

    # Emit animations sorted nicely (idle & move_* first!)
    def anim_sort_key(name: str):
        if name == "idle":
            return (0, name)
        if name.startswith("move_front"):
            return (1, name)
        if name.startswith("move_"):
            return (2, name)
        if name.startswith("jump"):
            return (3, name)
        if name.startswith("shot") or name.startswith("skill"):
            return (4, name)
        return (5, name)

    exported_clips = []
    for state_name in sorted(merged_clips.keys(), key=anim_sort_key):
        ch_map = merged_clips[state_name]
        tracks = [(n_idx, p_str, t_arr, v_arr) for (n_idx, p_str), (t_arr, v_arr) in ch_map.items()]
        anim_idx = builder.add_animation(state_name, tracks)
        if anim_idx >= 0:
            exported_clips.append(
                {
                    "name": state_name,
                    "duration": round(clip_durations.get(state_name, 0.0), 3),
                    "channels": len(tracks),
                }
            )

    glb_bytes = builder.write(output_glb)

    bounds = {"min": [0, 0, 0], "max": [0, 0, 0], "size": [0, 0, 0]}
    if all_positions_for_bounds:
        pts = np.asarray(all_positions_for_bounds, dtype=np.float64)
        lo = np.min(pts, axis=0)
        hi = np.max(pts, axis=0)
        bounds = {
            "min": [round(float(x), 3) for x in lo],
            "max": [round(float(x), 3) for x in hi],
            "size": [round(float(x), 3) for x in (hi - lo)],
        }

    return {
        "id": monster_id,
        "bundle": bundle_path.name,
        "glb": str(output_glb),
        "bytes": glb_bytes,
        "meshes": mesh_count,
        "skins": skin_count,
        "triangles": tri_count,
        "nodes": len(builder.nodes),
        "textures": len(builder.images),
        "bounds": bounds,
        "animations": exported_clips,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=DEFAULT_CACHE)
    parser.add_argument("--work", type=Path, default=Path(".cache/nikke-extract"))
    parser.add_argument("--out", type=Path, default=Path("artifacts/nikke-extract/raptures"))
    parser.add_argument(
        "--ids",
        nargs="*",
        help="Specific Rapture base IDs (e.g. mmg001 mcg001 bmg001 mma001 bbg001)",
    )
    parser.add_argument("--pattern", default=None, help="Regex filter on spotmonster(hd) bundle keys")
    parser.add_argument("--limit", type=int, default=0)
    parser.add_argument("--include-extra-anims", action="store_true", help="Also load spotmonsteranimation bundles for bosses")
    args = parser.parse_args()

    core = NikkeProjectCache(args.cache, "core", args.work)
    all_monster_keys = core.keys("spotmonster(hd)_assets_spotmonster/%")
    all_anim_keys = core.keys("spotmonsteranimation_assets_spotmonsteranimation/%") if args.include_extra_anims else []

    selected: list[tuple[str, str]] = []
    if args.ids:
        for mid in args.ids:
            # Prefer exact base bundle (e.g. mmg001_<hash>.bundle) over variants unless variant explicitly given
            exact_pat = re.compile(rf"/{re.escape(mid)}_[0-9a-f]{{32}}\.bundle$", re.I)
            prefix_pat = re.compile(rf"/{re.escape(mid)}_", re.I)
            match = next((k for k in all_monster_keys if exact_pat.search(k)), None) or next(
                (k for k in all_monster_keys if prefix_pat.search(k)), None
            )
            if match:
                selected.append((mid, match))
            else:
                print(f"WARNING: no bundle found for {mid}", file=sys.stderr)
    else:
        rx = re.compile(args.pattern or ".", re.I)
        seen_ids = set()
        for k in all_monster_keys:
            if not rx.search(k):
                continue
            fname = Path(k).name
            mid = re.sub(r"_[0-9a-f]{32}\.bundle$", "", fname)
            if mid in seen_ids:
                continue
            seen_ids.add(mid)
            selected.append((mid, k))

    if args.limit > 0:
        selected = selected[: args.limit]

    args.out.mkdir(parents=True, exist_ok=True)
    bundle_dir = args.work / "bundles/raptures"
    anim_bundle_dir = args.work / "bundles/rapture-anims"

    manifest = []
    for mid, key in selected:
        bpath = core.extract_bundle(key, bundle_dir / Path(key).name)
        extra_paths = []
        if args.include_extra_anims:
            base_id = mid.split("_")[0]
            for ak in all_anim_keys:
                if Path(ak).name.startswith(base_id + "_"):
                    extra_paths.append(core.extract_bundle(ak, anim_bundle_dir / Path(ak).name))
        out_glb = args.out / f"{mid}.glb"
        try:
            info = extract_rapture_bundle(bpath, out_glb, mid, extra_anim_bundles=extra_paths)
            manifest.append(info)
            clip_names = [a["name"] for a in info["animations"][:6]]
            print(
                f"OK {mid:24s} {info['bytes']/1024:6.0f} KB | {info['triangles']:5d} tris | "
                f"{info['meshes']:2d} meshes | {len(info['animations']):2d} clips {clip_names} | "
                f"size={info['bounds']['size']}",
                flush=True,
            )
        except Exception as exc:
            print(f"FAIL {mid}: {exc}", file=sys.stderr)

    mpath = args.out / "manifest.json"
    existing = {}
    if mpath.exists():
        for row in json.loads(mpath.read_text()).get("raptures", []):
            existing[row["id"]] = row
    for row in manifest:
        existing[row["id"]] = row
    mpath.write_text(json.dumps({"raptures": list(existing.values())}, indent=2))
    print(f"\nWrote {len(manifest)} Rapture GLBs -> {args.out} (manifest total: {len(existing)})")


if __name__ == "__main__":
    main()
