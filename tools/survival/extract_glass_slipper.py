#!/usr/bin/env python3
"""Bake Cinderella's floating Glass Slipper pod into one small static GLB for Rapture Survival.

Usage: python3 tools/survival/extract_glass_slipper.py [--clip shot] [--frame 8] [--pod wea001] [--report]

Reads the character pack, poses one weapon pod with a real clip, applies its skin, then
centres it and scales it to a height of 1. In the output +Y runs along the pod's long axis
and +Z points out of its front, so packages/engine/survival/slippers.ts sets the orbit and size.
All four pods in the pack are the same mesh. Cinderella folds them shut in idle, walk and run;
`shot` frame 8 is the wings at their widest with the blue mirror core showing.
"""
import argparse
import io
import json
import struct
from pathlib import Path

import numpy as np
from PIL import Image

root = Path(__file__).resolve().parents[2]
types = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}
widths = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


class Pack:
    def __init__(self, path):
        self.data = path.read_bytes()
        magic, size = struct.unpack_from('<4sI', self.data)
        assert magic == b'SDP1', 'Not an SDP1 pack'
        self.base = size + 8
        self.header = json.loads(self.data[8:self.base])
        offset, length = self.header['glb']
        glb = self.data[self.base + offset:self.base + offset + length]
        count = struct.unpack_from('<I', glb, 12)[0]
        self.gltf = json.loads(glb[20:20 + count])
        self.bin = glb[28 + count:]
        self.nodes = self.gltf['nodes']
        self.parent = {c: i for i, n in enumerate(self.nodes) for c in n.get('children', [])}

    def view(self, index):
        view = self.gltf['bufferViews'][index]
        start = view.get('byteOffset', 0)
        return self.bin[start:start + view['byteLength']]

    def accessor(self, index):
        item = self.gltf['accessors'][index]
        width = widths[item['type']]
        return np.frombuffer(self.view(item['bufferView']), types[item['componentType']],
                             item['count'] * width, item.get('byteOffset', 0)).reshape(-1, width)

    def path(self, index):
        name = self.nodes[index]['name']
        return self.path(self.parent[index]) + '/' + name if index in self.parent else '/' + name

    def pose(self, clip, frame):
        """World matrix of every node at one clip frame, or in the rest pose without a clip."""
        local = [[np.array(n.get('translation', [0, 0, 0]), float),
                  np.array(n.get('rotation', [0, 0, 0, 1]), float),
                  np.array(n.get('scale', [1, 1, 1]), float)] for n in self.nodes]
        if clip:
            motion = self.header['clips'][clip]
            assert 0 <= frame < motion['frames'], f"{clip} has {motion['frames']} frames"
            paths = [self.path(i) for i in range(len(self.nodes))]
            for bone, kind, constant, start in motion['channels']:
                target = next(i for i, p in enumerate(paths) if p.endswith('/' + self.header['bones'][bone]))
                width = 4 if kind == 1 else 3
                at = self.base + motion['off'] + 4 * (start + (0 if constant else frame * width))
                value = np.frombuffer(self.data, '<f4', width, at).astype(float)
                # The embedded GLB is already mirrored along X; clip data is not (see pack.ts).
                if kind == 0:
                    value[0] *= -1
                elif kind == 1:
                    value[1:3] *= -1
                local[target][kind] = value
        world = {}

        def solve(i):
            if i not in world:
                t, q, s = local[i]
                x, y, z, w = q / np.linalg.norm(q)
                m = np.eye(4)
                m[:3, :3] = np.array([
                    [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                    [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                    [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) * s
                m[:3, 3] = t
                world[i] = solve(self.parent[i]) @ m if i in self.parent else m
            return world[i]

        return [solve(i) for i in range(len(self.nodes))]

    def pod(self, role, clip, frame):
        """Skinned pod in the frame of its own root bone: position, normal, uv, index, material."""
        node = next(n for n in self.nodes if n.get('extras', {}).get('role') == role)
        part = self.gltf['meshes'][node['mesh']]['primitives'][0]
        read = {k: self.accessor(v) for k, v in part['attributes'].items()}
        skin = self.gltf['skins'][node['skin']]
        world = self.pose(clip, frame)
        inverse = self.accessor(skin['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)
        anchor = skin['joints'][0]
        while not self.nodes[anchor]['name'].startswith('Dummy_wp_root'):
            anchor = self.parent[anchor]
        home = np.linalg.inv(world[anchor])
        bones = np.stack([home @ world[j] @ inverse[i] for i, j in enumerate(skin['joints'])])
        weights = read['WEIGHTS_0'].astype(float)
        weights /= weights.sum(1, keepdims=True)
        blend = np.einsum('vj,vjab->vab', weights, bones[read['JOINTS_0']])
        position = np.einsum('vab,vb->va', blend[:, :3, :3], read['POSITION']) + blend[:, :3, 3]
        normal = np.einsum('vab,vb->va', np.linalg.inv(blend[:, :3, :3]).transpose(0, 2, 1), read['NORMAL'])
        normal /= np.linalg.norm(normal, axis=1, keepdims=True)
        return position, normal, read['TEXCOORD_0'], self.accessor(part['indices']).ravel(), part['material']


def report(pack):
    roles = [n['extras']['role'] for n in pack.nodes if 'wea' in n.get('extras', {}).get('role', '')]
    rest = {role: pack.pod(role, None, 0) for role in roles}
    for role, mesh in rest.items():
        gap = np.abs(mesh[0] - rest[roles[0]][0]).max()
        print(f'{role}: {len(mesh[3]) // 3} triangles, {gap:.5f} from {roles[0]} at rest,',
              'same UVs' if np.array_equal(mesh[2], rest[roles[0]][2]) else 'different UVs')
    for clip, motion in pack.header['clips'].items():
        for role in roles:
            shift, size = [], []
            for frame in range(0, motion['frames'], 2):
                p = pack.pod(role, clip, frame)[0]
                shift.append(np.abs(p - rest[role][0]).max())
                size.append(np.ptp(p, axis=0))
            print(f'{clip:13}{role:15} moves {max(shift):.3f} at frame {2 * int(np.argmax(shift)):3}',
                  'size', np.min(size, 0).round(2), 'to', np.max(size, 0).round(2))


def write(path, position, normal, uv, index, image):
    chunks, views = [], []

    def add(data, target=None):
        start = sum(map(len, chunks))
        chunks.append(data + b'\0' * (-len(data) % 4))
        views.append({'buffer': 0, 'byteOffset': start, 'byteLength': len(data),
                      **({'target': target} if target else {})})
        return len(views) - 1

    count = len(position)
    accessors = [
        dict(bufferView=add(position.astype('<f4').tobytes(), 34962), componentType=5126, count=count,
             type='VEC3', min=position.astype('<f4').min(0).tolist(), max=position.astype('<f4').max(0).tolist()),
        dict(bufferView=add(normal.astype('<f4').tobytes(), 34962), componentType=5126, count=count, type='VEC3'),
        dict(bufferView=add(uv.astype('<f4').tobytes(), 34962), componentType=5126, count=count, type='VEC2'),
        dict(bufferView=add(index.astype('<u2').tobytes(), 34963), componentType=5123, count=len(index), type='SCALAR'),
    ]
    texture = {'source': 0}
    gltf = {
        'asset': {'version': '2.0', 'generator': 'tools/survival/extract_glass_slipper.py'},
        'extensionsUsed': ['EXT_texture_webp'], 'extensionsRequired': ['EXT_texture_webp'],
        'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'name': 'glass-slipper', 'mesh': 0}],
        'meshes': [{'name': 'glass-slipper', 'primitives': [
            {'attributes': {'POSITION': 0, 'NORMAL': 1, 'TEXCOORD_0': 2}, 'indices': 3, 'material': 0}]}],
        'materials': [{'name': 'c511_00_weapon', 'pbrMetallicRoughness': {
            'metallicFactor': 0, 'roughnessFactor': 1, 'baseColorTexture': {'index': 0}}}],
        'textures': [{'extensions': {'EXT_texture_webp': texture}}],
        'images': [{'bufferView': add(image), 'mimeType': 'image/webp'}],
        'accessors': accessors, 'bufferViews': views,
        'buffers': [{'byteLength': sum(map(len, chunks))}],
    }
    text = json.dumps(gltf, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    body = b''.join(chunks)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(struct.pack('<4sII', b'glTF', 2, 28 + len(text) + len(body))
                     + struct.pack('<I4s', len(text), b'JSON') + text
                     + struct.pack('<I4s', len(body), b'BIN\0') + body)


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('--source', type=Path, default=root / 'public/characters/c511_00/c511_00.sdp')
    parser.add_argument('--output', type=Path, default=root / 'public/survival/glass-slipper.glb')
    parser.add_argument('--pod', default='wea001')
    parser.add_argument('--clip', default='shot', help="clip to pose with, or 'rest' for the bind pose")
    parser.add_argument('--frame', type=int, default=8)
    parser.add_argument('--texture', type=int, default=256)
    parser.add_argument('--report', action='store_true', help='compare pods and clips without writing')
    args = parser.parse_args()
    pack = Pack(args.source)
    if args.report:
        return report(pack)
    clip = None if args.clip == 'rest' else args.clip
    position, normal, uv, index, material = pack.pod(args.pod, clip, args.frame)
    # The root bone's long axis is Z and its front is -Y; stand the pod up facing +Z.
    basis = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], float)
    position, normal = position @ basis.T, normal @ basis.T
    low, high = position.min(0), position.max(0)
    position = (position - (low + high) / 2) / (high - low)[1]
    source = pack.gltf['materials'][material]['pbrMetallicRoughness']['baseColorTexture']['index']
    picture = pack.gltf['images'][pack.gltf['textures'][source]['source']]
    image = Image.open(io.BytesIO(pack.view(picture['bufferView']))).convert('RGB')
    if args.texture < image.width:
        image = image.resize((args.texture, args.texture), Image.LANCZOS)
    encoded = io.BytesIO()
    image.save(encoded, 'WEBP', quality=90, method=6)
    write(args.output, position, normal, uv, index, encoded.getvalue())
    print(f'{args.output}: {args.output.stat().st_size} bytes, {len(index) // 3} triangles,',
          f'{len(position)} vertices, {image.width}x{image.height} texture ({len(encoded.getvalue())} bytes),',
          'size', np.ptp(position, axis=0).round(3))


if __name__ == '__main__':
    main()
