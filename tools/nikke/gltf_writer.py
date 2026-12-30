"""Minimal, spec-compliant binary glTF 2.0 (.glb) writer with skins & animations."""
import io
import json
import struct
from pathlib import Path
import numpy as np
from PIL import Image


def compute_smooth_normals(positions: np.ndarray, indices: np.ndarray) -> np.ndarray:
    """Compute area-weighted smooth vertex normals for glTF right-handed meshes."""
    normals = np.zeros_like(positions, dtype=np.float32)
    tris = indices.reshape(-1, 3)
    v0 = positions[tris[:, 0]]
    v1 = positions[tris[:, 1]]
    v2 = positions[tris[:, 2]]
    fn = np.cross(v1 - v0, v2 - v0)
    np.add.at(normals, tris[:, 0], fn)
    np.add.at(normals, tris[:, 1], fn)
    np.add.at(normals, tris[:, 2], fn)
    lens = np.linalg.norm(normals, axis=1, keepdims=True)
    bad = lens[:, 0] < 1e-8
    lens[bad] = 1.0
    normals /= lens
    normals[bad] = np.array([0.0, 1.0, 0.0], dtype=np.float32)
    return normals


class GlbBuilder:
    """Build a self-contained binary glTF 2.0 file."""

    def __init__(self, generator: str = "chibi-fest-nikke-extractor"):
        self.buf = bytearray()
        self.buffer_views: list[dict] = []
        self.accessors: list[dict] = []
        self.images: list[dict] = []
        self.samplers: list[dict] = [
            {
                "magFilter": 9729,  # LINEAR
                "minFilter": 9987,  # LINEAR_MIPMAP_LINEAR
                "wrapS": 10497,     # REPEAT
                "wrapT": 10497,     # REPEAT
            }
        ]
        self.textures: list[dict] = []
        self.materials: list[dict] = []
        self.meshes: list[dict] = []
        self.nodes: list[dict] = []
        self.skins: list[dict] = []
        self.animations: list[dict] = []
        self.scene_roots: list[int] = []
        self.generator = generator

    def _pad4(self) -> None:
        rem = len(self.buf) & 3
        if rem:
            self.buf.extend(b"\x00" * (4 - rem))

    def add_buffer_view(self, data: bytes, target: int | None = None) -> int:
        self._pad4()
        offset = len(self.buf)
        self.buf.extend(data)
        bv = {"buffer": 0, "byteOffset": offset, "byteLength": len(data)}
        if target is not None:
            bv["target"] = target
        idx = len(self.buffer_views)
        self.buffer_views.append(bv)
        return idx

    def add_accessor(
        self,
        arr: np.ndarray,
        comp_type: int,
        acc_type: str,
        target: int | None = None,
        with_minmax: bool = False,
    ) -> int:
        raw = np.ascontiguousarray(arr).tobytes()
        bv_idx = self.add_buffer_view(raw, target=target)
        acc: dict = {
            "bufferView": bv_idx,
            "componentType": comp_type,
            "count": int(arr.shape[0]),
            "type": acc_type,
        }
        if with_minmax and arr.shape[0] > 0:
            if arr.ndim == 1:
                acc["min"] = [float(np.min(arr))]
                acc["max"] = [float(np.max(arr))]
            else:
                acc["min"] = [float(x) for x in np.min(arr, axis=0)]
                acc["max"] = [float(x) for x in np.max(arr, axis=0)]
        idx = len(self.accessors)
        self.accessors.append(acc)
        return idx

    def add_image_pil(self, img: Image.Image, name: str = "", max_size: int = 1024) -> int:
        im = img.convert("RGBA")
        if max(im.size) > max_size:
            im.thumbnail((max_size, max_size), Image.Resampling.LANCZOS)
        out = io.BytesIO()
        im.save(out, format="PNG", optimize=True)
        bv = self.add_buffer_view(out.getvalue())
        img_idx = len(self.images)
        entry: dict = {"bufferView": bv, "mimeType": "image/png"}
        if name:
            entry["name"] = name
        self.images.append(entry)
        tex_idx = len(self.textures)
        self.textures.append({"sampler": 0, "source": img_idx})
        return tex_idx

    def add_material(
        self,
        name: str,
        tex_idx: int | None = None,
        base_color: tuple[float, float, float, float] = (1.0, 1.0, 1.0, 1.0),
        metallic: float = 0.25,
        roughness: float = 0.6,
        emissive_tex_idx: int | None = None,
        emissive_factor: tuple[float, float, float] | None = None,
        alpha_mode: str = "OPAQUE",
        alpha_cutoff: float | None = None,
        double_sided: bool = False,
    ) -> int:
        pbr: dict = {
            "baseColorFactor": [float(c) for c in base_color],
            "metallicFactor": float(metallic),
            "roughnessFactor": float(roughness),
        }
        if tex_idx is not None:
            pbr["baseColorTexture"] = {"index": tex_idx}
        mat: dict = {"name": name, "pbrMetallicRoughness": pbr}
        if emissive_tex_idx is not None:
            mat["emissiveTexture"] = {"index": emissive_tex_idx}
            mat["emissiveFactor"] = [float(c) for c in (emissive_factor or (1.0, 1.0, 1.0))]
        elif emissive_factor is not None:
            mat["emissiveFactor"] = [float(c) for c in emissive_factor]
        if alpha_mode != "OPAQUE":
            mat["alphaMode"] = alpha_mode
            if alpha_mode == "MASK" and alpha_cutoff is not None:
                mat["alphaCutoff"] = float(alpha_cutoff)
        if double_sided:
            mat["doubleSided"] = True
        idx = len(self.materials)
        self.materials.append(mat)
        return idx

    def add_mesh(
        self,
        name: str,
        positions: np.ndarray,
        normals: np.ndarray | None,
        uv0: np.ndarray | None,
        submeshes: list[tuple[np.ndarray, int]],
        joints: np.ndarray | None = None,
        weights: np.ndarray | None = None,
    ) -> int:
        pos = np.asarray(positions, dtype=np.float32)
        all_idx = np.concatenate([s[0] for s in submeshes]) if submeshes else np.zeros(0, dtype=np.uint32)
        if normals is None or len(normals) != len(pos):
            nrm = compute_smooth_normals(pos, all_idx) if len(all_idx) >= 3 else np.tile(np.array([[0, 1, 0]], np.float32), (len(pos), 1))
        else:
            nrm = np.asarray(normals, dtype=np.float32)
            lens = np.linalg.norm(nrm, axis=1, keepdims=True)
            bad = lens[:, 0] < 1e-6
            lens[bad] = 1.0
            nrm = nrm / lens
            nrm[bad] = np.array([0.0, 1.0, 0.0], dtype=np.float32)

        attrs: dict[str, int] = {
            "POSITION": self.add_accessor(pos, 5126, "VEC3", target=34962, with_minmax=True),
            "NORMAL": self.add_accessor(nrm, 5126, "VEC3", target=34962),
        }
        if uv0 is not None and len(uv0) == len(pos):
            attrs["TEXCOORD_0"] = self.add_accessor(
                np.asarray(uv0, dtype=np.float32), 5126, "VEC2", target=34962
            )
        if joints is not None and weights is not None and len(joints) == len(pos):
            attrs["JOINTS_0"] = self.add_accessor(
                np.asarray(joints, dtype=np.uint16), 5123, "VEC4", target=34962
            )
            attrs["WEIGHTS_0"] = self.add_accessor(
                np.asarray(weights, dtype=np.float32), 5126, "VEC4", target=34962
            )

        primitives = []
        for idx_arr, mat_idx in submeshes:
            if len(idx_arr) == 0:
                continue
            max_i = int(np.max(idx_arr))
            if max_i < 65536:
                i_acc = self.add_accessor(
                    np.asarray(idx_arr, dtype=np.uint16), 5123, "SCALAR", target=34963
                )
            else:
                i_acc = self.add_accessor(
                    np.asarray(idx_arr, dtype=np.uint32), 5125, "SCALAR", target=34963
                )
            prim: dict = {"attributes": dict(attrs), "indices": i_acc, "mode": 4}
            if mat_idx >= 0:
                prim["material"] = mat_idx
            primitives.append(prim)

        mesh_idx = len(self.meshes)
        self.meshes.append({"name": name, "primitives": primitives})
        return mesh_idx

    def add_node(
        self,
        name: str,
        translation: list[float] | None = None,
        rotation: list[float] | None = None,
        scale: list[float] | None = None,
        mesh: int | None = None,
        skin: int | None = None,
        children: list[int] | None = None,
    ) -> int:
        node: dict = {"name": name}
        if translation is not None:
            node["translation"] = [float(x) for x in translation]
        if rotation is not None:
            node["rotation"] = [float(x) for x in rotation]
        if scale is not None:
            node["scale"] = [float(x) for x in scale]
        if mesh is not None:
            node["mesh"] = mesh
        if skin is not None:
            node["skin"] = skin
        if children:
            node["children"] = list(children)
        idx = len(self.nodes)
        self.nodes.append(node)
        return idx

    def add_skin(
        self, name: str, joints: list[int], inverse_bind_matrices: np.ndarray, skeleton: int | None = None
    ) -> int:
        # inverse_bind_matrices: (N, 16) float32 column-major
        ibm_acc = self.add_accessor(
            np.asarray(inverse_bind_matrices, dtype=np.float32), 5126, "MAT4"
        )
        skin: dict = {
            "name": name,
            "joints": list(joints),
            "inverseBindMatrices": ibm_acc,
        }
        if skeleton is not None:
            skin["skeleton"] = skeleton
        idx = len(self.skins)
        self.skins.append(skin)
        return idx

    def add_animation(self, name: str, tracks: list[tuple[int, str, np.ndarray, np.ndarray]]) -> int:
        """tracks: list of (node_idx, path ['translation'|'rotation'|'scale'], times float32(N,), values float32(N,3|4))."""
        samplers = []
        channels = []
        # Reuse identical time arrays inside one clip to keep file size compact
        time_cache: dict[bytes, int] = {}
        for node_idx, path, times, values in tracks:
            t_arr = np.asarray(times, dtype=np.float32)
            v_arr = np.asarray(values, dtype=np.float32)
            if len(t_arr) == 0 or len(v_arr) != len(t_arr):
                continue
            t_key = t_arr.tobytes()
            if t_key not in time_cache:
                time_cache[t_key] = self.add_accessor(t_arr, 5126, "SCALAR", with_minmax=True)
            in_acc = time_cache[t_key]
            acc_type = "VEC4" if path == "rotation" else "VEC3"
            out_acc = self.add_accessor(v_arr, 5126, acc_type)
            s_idx = len(samplers)
            samplers.append({"input": in_acc, "interpolation": "LINEAR", "output": out_acc})
            channels.append({"sampler": s_idx, "target": {"node": node_idx, "path": path}})
        if not channels:
            return -1
        idx = len(self.animations)
        self.animations.append({"name": name, "channels": channels, "samplers": samplers})
        return idx

    def to_glb_bytes(self) -> bytes:
        self._pad4()
        gltf: dict = {
            "asset": {"version": "2.0", "generator": self.generator},
            "scene": 0,
            "scenes": [{"nodes": self.scene_roots}],
            "nodes": self.nodes,
            "meshes": self.meshes,
            "materials": self.materials,
            "accessors": self.accessors,
            "bufferViews": self.buffer_views,
            "buffers": [{"byteLength": len(self.buf)}],
        }
        if self.images:
            gltf["images"] = self.images
            gltf["textures"] = self.textures
            gltf["samplers"] = self.samplers
        if self.skins:
            gltf["skins"] = self.skins
        if self.animations:
            gltf["animations"] = self.animations

        json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
        json_pad = (4 - (len(json_bytes) & 3)) & 3
        json_bytes += b" " * json_pad

        bin_bytes = bytes(self.buf)
        total_len = 12 + 8 + len(json_bytes) + 8 + len(bin_bytes)
        out = bytearray()
        out.extend(struct.pack("<4sII", b"glTF", 2, total_len))
        out.extend(struct.pack("<I4s", len(json_bytes), b"JSON"))
        out.extend(json_bytes)
        out.extend(struct.pack("<I4s", len(bin_bytes), b"BIN\x00"))
        out.extend(bin_bytes)
        return bytes(out)

    def write(self, path: Path) -> int:
        path.parent.mkdir(parents=True, exist_ok=True)
        data = self.to_glb_bytes()
        path.write_bytes(data)
        return len(data)
