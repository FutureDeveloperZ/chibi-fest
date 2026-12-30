"""Extract NIKKE Unity VFX bundles (ParticleSystem flipbooks, 3D slash meshes, textures, colors, blend modes)."""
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


def extract_vfx_bundle(bundle_path: Path, out_dir: Path, vfx_id: str) -> dict:
    env = UnityPy.load(str(bundle_path))
    objs = {o.path_id: o for o in env.objects}
    out_dir.mkdir(parents=True, exist_ok=True)
    tex_dir = out_dir / "textures"
    mesh_dir = out_dir / "meshes"
    tex_dir.mkdir(exist_ok=True)
    mesh_dir.mkdir(exist_ok=True)

    saved_texs: dict[int, str] = {}
    saved_meshes: dict[int, str] = {}

    def ensure_tex(tpid: int) -> str | None:
        if not tpid or tpid not in objs:
            return None
        if tpid in saved_texs:
            return saved_texs[tpid]
        tex = objs[tpid].read()
        clean = re.sub(r"[^A-Za-z0-9_.-]+", "_", tex.m_Name) + ".png"
        dest = tex_dir / clean
        if not dest.exists():
            tex.image.convert("RGBA").save(dest, format="PNG", optimize=True)
        rel = f"textures/{clean}"
        saved_texs[tpid] = rel
        return rel

    def ensure_mesh(mpid: int) -> str | None:
        if not mpid or mpid not in objs:
            return None
        if mpid in saved_meshes:
            return saved_meshes[mpid]
        mesh = objs[mpid].read()
        mh = MeshHandler(mesh)
        mh.process()
        if not mh.m_Vertices or len(mh.m_Vertices) < 3:
            return None
        verts = np.asarray(mh.m_Vertices, dtype=np.float32).reshape(-1, 3)[:, :3].copy()
        verts[:, 0] = -verts[:, 0]
        uv0 = None
        if mh.m_UV0 and len(mh.m_UV0) == len(verts):
            uv0 = np.asarray(mh.m_UV0, dtype=np.float32).reshape(-1, 2)[:, :2].copy()
            uv0[:, 1] = 1.0 - uv0[:, 1]
        sub_indices = []
        for tris in mh.get_triangles():
            if tris:
                arr = np.asarray(tris, dtype=np.uint32).reshape(-1, 3)[:, [0, 2, 1]].reshape(-1)
                sub_indices.append((arr, -1))
        if not sub_indices:
            return None
        clean = re.sub(r"[^A-Za-z0-9_.-]+", "_", mesh.m_Name) + ".glb"
        dest = mesh_dir / clean
        if not dest.exists():
            b = GlbBuilder()
            m_idx = b.add_mesh(mesh.m_Name, verts, None, uv0, sub_indices)
            n_idx = b.add_node(mesh.m_Name, mesh=m_idx)
            b.scene_roots.append(n_idx)
            b.write(dest)
        rel = f"meshes/{clean}"
        saved_meshes[mpid] = rel
        return rel

    layers = []
    for o in env.objects:
        if o.type.name != "ParticleSystem":
            continue
        tt = o.read_typetree()
        go_pid = tt["m_GameObject"]["m_PathID"]
        if go_pid not in objs:
            continue
        go = objs[go_pid].read()
        if not getattr(go, "m_IsActive", True):
            continue

        psr_tt = None
        tr_tt = None
        for c in go.m_Components:
            if c.type.name == "ParticleSystemRenderer" and c.path_id in objs:
                psr_tt = objs[c.path_id].read_typetree()
            elif c.type.name == "Transform" and c.path_id in objs:
                tr_tt = objs[c.path_id].read_typetree()
        if not psr_tt or not psr_tt.get("m_Enabled", True):
            continue

        # Material + primary texture + additive vs alpha blend detection
        tex_rel = None
        mat_name = ""
        blend = "additive"
        tint_from_mat = [1.0, 1.0, 1.0, 1.0]
        for mp in psr_tt.get("m_Materials", []):
            pid = mp.get("m_PathID", 0)
            if mp.get("m_FileID", 0) != 0 or pid not in objs:
                continue
            mat = objs[pid].read()
            mat_tt = objs[pid].read_typetree()
            mat_name = mat.m_Name
            low = mat_name.lower()
            if "_blen" in low or "_blend" in low or "_alpha" in low:
                blend = "normal"
            elif "_add" in low:
                blend = "additive"
            else:
                # Inspect SrcBlend / DstBlend floats if present
                flts = dict(mat_tt.get("m_SavedProperties", {}).get("m_Floats", []))
                dst = flts.get("_DstBlend", 1.0)
                blend = "normal" if abs(dst - 10.0) < 0.5 else "additive"
            for k, v in mat.m_SavedProperties.m_TexEnvs:
                if k in ("_MainTex", "_BaseMap", "_Texture") and v.m_Texture.path_id and v.m_Texture.file_id == 0:
                    tex_rel = ensure_tex(v.m_Texture.path_id)
                    if tex_rel:
                        break
            if not tex_rel:
                for k, v in mat.m_SavedProperties.m_TexEnvs:
                    if v.m_Texture.path_id and v.m_Texture.file_id == 0 and not any(
                        bad in k.lower() for bad in ("mask", "noise", "dissolve", "flow", "ramp")
                    ):
                        tex_rel = ensure_tex(v.m_Texture.path_id)
                        if tex_rel:
                            break
            for ck, cv in mat_tt.get("m_SavedProperties", {}).get("m_Colors", []):
                if ck in ("_TintColor", "_Color", "_BaseColor"):
                    tint_from_mat = [float(cv.get(ch, 1.0)) for ch in ("r", "g", "b", "a")]
                    break
            break

        if not tex_rel:
            continue

        init = tt.get("InitialModule", {})
        cmax = init.get("startColor", {}).get("maxColor", {})
        color = [
            round(float(cmax.get(ch, 1.0)) * tint_from_mat[i], 3)
            for i, ch in enumerate(("r", "g", "b", "a"))
        ]
        life = max(0.08, float(init.get("startLifetime", {}).get("scalar", 0.35)))
        length = max(0.08, float(tt.get("lengthInSec", life)))
        delay = float(tt.get("startDelay", {}).get("scalar", 0.0))
        size = float(init.get("startSize", {}).get("scalar", 1.0))
        rot_z = float(init.get("startRotation", {}).get("scalar", 0.0))

        uv = tt.get("UVModule", {})
        tiles_x = max(1, int(uv.get("tilesX", 1))) if uv.get("enabled") else 1
        tiles_y = max(1, int(uv.get("tilesY", 1))) if uv.get("enabled") else 1
        total_tiles = tiles_x * tiles_y
        start_f = 0.0
        span_f = float(total_tiles)
        if uv.get("enabled") and total_tiles > 1:
            sf_mod = uv.get("startFrame", {})
            fot_mod = uv.get("frameOverTime", {})
            start_f = float(sf_mod.get("scalar", 0.0)) * total_tiles
            if fot_mod.get("minMaxState", 0) == 1:
                # Curve from 0..1 scaled by scalar
                span_f = max(1.0, float(fot_mod.get("scalar", 1.0)) * total_tiles)
            else:
                # Constant frame
                span_f = 1.0
        end_f = min(float(total_tiles), start_f + span_f)

        rmode = int(psr_tt.get("m_RenderMode", 0))
        mesh_rel = None
        if rmode == 4:
            mpid = psr_tt.get("m_Mesh", {}).get("m_PathID", 0)
            if psr_tt.get("m_Mesh", {}).get("m_FileID", 0) == 0:
                mesh_rel = ensure_mesh(mpid)

        # Size over lifetime curve end scale if present
        sz_mod = tt.get("SizeModule", {})
        end_scale = 1.0
        if sz_mod.get("enabled"):
            curve = sz_mod.get("curve", {}).get("maxCurve", {}).get("m_Curve", [])
            if curve:
                end_scale = float(curve[-1].get("value", 1.0))

        pos = [0.0, 0.0, 0.0]
        if tr_tt:
            lp = tr_tt.get("m_LocalPosition", {})
            pos = [-float(lp.get("x", 0.0)), float(lp.get("y", 0.0)), float(lp.get("z", 0.0))]

        layers.append(
            {
                "name": go.m_Name,
                "material": mat_name,
                "texture": tex_rel,
                "blend": blend,
                "color": color,
                "life": round(min(life, 1.2), 3),
                "length": round(min(length, 1.2), 3),
                "delay": round(min(delay, 0.5), 3),
                "size": round(size, 3),
                "endScale": round(end_scale, 3),
                "rotZ": round(rot_z, 3),
                "tilesX": tiles_x,
                "tilesY": tiles_y,
                "startFrame": round(start_f, 2),
                "endFrame": round(end_f, 2),
                "renderMode": rmode,
                "mesh": mesh_rel,
                "localPos": [round(x, 3) for x in pos],
            }
        )

    info = {"id": vfx_id, "bundle": bundle_path.name, "layers": layers}
    (out_dir / f"{vfx_id}.json").write_text(json.dumps(info, indent=2))
    return info


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=DEFAULT_CACHE)
    parser.add_argument("--work", type=Path, default=Path(".cache/nikke-extract"))
    parser.add_argument("--out", type=Path, default=Path("artifacts/nikke-extract/vfx"))
    parser.add_argument(
        "--effects",
        nargs="*",
        default=[
            "fx_c222_normal_muz",
            "fx_c222_normal_hit",
            "fx_c225_normal_muz",
            "fx_c225_normal_sword_proj",
            "fx_c225_normal_hit",
            "fx_c511_muz",
            "fx_c511_hit",
            "fx_c220_ult_muz",
            "fx_c100_proj_muz",
            "fx_c100_proj_hit",
            "fx_c470_ult_step03_muz",
            "fx_c470_ult_step03_hit",
            "fx_c260_ult_muzzle",
            "fx_c260_ult_hitshot",
            "fx_c016_sk2_muz",
            "fx_c016_sk2_hit",
        ],
    )
    args = parser.parse_args()

    core = NikkeProjectCache(args.cache, "core", args.work)
    all_keys = [k for k in core.keys("effect-spot-player%") if "arena" not in k]
    bundle_dir = args.work / "bundles/vfx"
    manifest = {}

    for fx in args.effects:
        rx = re.compile(rf"_{re.escape(fx)}_[0-9a-f]{{32}}\.bundle$", re.I)
        match = next((k for k in all_keys if rx.search(k)), None) or next(
            (k for k in all_keys if fx.lower() in k.lower()), None
        )
        if not match:
            print(f"WARN no VFX bundle for {fx}", file=sys.stderr)
            continue
        bp = core.extract_bundle(match, bundle_dir / Path(match).name)
        info = extract_vfx_bundle(bp, args.out, fx)
        manifest[fx] = info
        print(
            f"OK {fx:28s}: {len(info['layers']):2d} layers | "
            f"texs={len({l['texture'] for l in info['layers']})} | "
            f"meshes={[l['mesh'] for l in info['layers'] if l['mesh']]}",
            flush=True,
        )

    mpath = args.out / "manifest.json"
    mpath.write_text(json.dumps({"effects": manifest}, indent=2))
    print(f"\nWrote {len(manifest)} VFX descriptors -> {mpath}")


if __name__ == "__main__":
    main()
