import { versionedAsset } from '../assets/version'
import {
  AnimationClip,
  Mesh,
  Object3D,
  QuaternionKeyframeTrack,
  VectorKeyframeTrack,
  SkinnedMesh,
  Texture,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function integer(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}
function strings(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((s) => typeof s === "string");
}

export interface Motion {
  clip: AnimationClip;
  yaw: number;
  hidden: Set<string>;
}

function decode(
  name: string,
  data: DataView,
  raw: unknown,
  nodes: string[],
  defaultYaw: number,
): Motion {
  if (
    !record(raw) ||
    !integer(raw.frames) ||
    raw.frames === 0 ||
    !integer(raw.off) ||
    !integer(raw.len) ||
    raw.off + raw.len > data.byteLength ||
    typeof raw.fps !== "number" ||
    raw.fps <= 0 ||
    !Array.isArray(raw.channels)
  )
    throw Error("Invalid motion: " + name);
  const { frames, fps, off, len } = raw;
  const times = Float32Array.from({ length: frames }, (_, i) => i / fps);
  const tracks = [];
  for (const channel of raw.channels) {
    if (
      !Array.isArray(channel) ||
      channel.length !== 4 ||
      !channel.every(integer)
    )
      throw Error("Invalid track: " + name);
    const [bone, kind, constant, start] = channel;
    const width = kind === 1 ? 4 : 3,
      count = constant ? 1 : frames;
    if (!nodes[bone] || kind > 2 || (start + width * count) * 4 > len)
      throw Error("Invalid track range: " + name);
    const values = new Float32Array(width * count);
    for (let i = 0; i < values.length; i++)
      values[i] = data.getFloat32(off + 4 * (start + i), true);
    // The embedded GLB has already been mirrored along X. Convert only SDP animation data.
    for (let i = 0; i < values.length; i += width) {
      if (kind === 0) values[i] *= -1;
      if (kind === 1) {
        values[i + 1] *= -1;
        values[i + 2] *= -1;
      }
    }
    const Track = kind === 1 ? QuaternionKeyframeTrack : VectorKeyframeTrack;
    tracks.push(
      new Track(
        nodes[bone] + "." + ["position", "quaternion", "scale"][kind],
        constant ? times.subarray(0, 1) : times,
        values,
      ),
    );
  }
  const yaw = typeof raw.frontYaw === "number" ? raw.frontYaw : defaultYaw;
  return {
    clip: new AnimationClip(name, Math.max(1, frames - 1) / fps, tracks),
    yaw: (yaw * Math.PI) / 180,
    hidden: new Set(strings(raw.hide) ? raw.hide : []),
  };
}

export function releaseSkeleton(root: Object3D) {
  root.traverse((node) => {
    if (node instanceof SkinnedMesh) node.skeleton.dispose();
  });
}

function releaseSource(root: Object3D) {
  releaseSkeleton(root);
  const textures = new Set<Texture>();
  root.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    node.geometry.dispose();
    for (const material of [node.material].flat()) {
      for (const value of Object.values(material))
        if (value instanceof Texture) textures.add(value);
      material.dispose();
    }
  });
  for (const texture of textures) {
    texture.dispose();
    if (
      typeof ImageBitmap !== "undefined" &&
      texture.image instanceof ImageBitmap
    )
      texture.image.close();
  }
}

export async function readPack(url: string) {
  const response = await fetch(versionedAsset(url));
  if (!response.ok) throw Error("Character unavailable: " + url);
  const buffer = await response.arrayBuffer();
  const view = new DataView(buffer);
  if (view.byteLength < 8 || view.getUint32(0) !== 0x53445031)
    throw Error("Invalid SDP1 file");
  const size = view.getUint32(4, true),
    base = size + 8;
  const header: unknown = JSON.parse(
    new TextDecoder().decode(new Uint8Array(buffer, 8, size)),
  );
  if (
    !record(header) ||
    !Array.isArray(header.glb) ||
    header.glb.length !== 2 ||
    !header.glb.every(integer) ||
    !strings(header.bones) ||
    !record(header.clips)
  )
    throw Error("Invalid SDP1 header");
  const [offset, length] = header.glb;
  const { clips, bones } = header;
  const start = base + offset;
  if (start + length > buffer.byteLength) throw Error("Truncated GLB");
  const { scene } = await new GLTFLoader().parseAsync(
    buffer.slice(start, start + length),
    "",
  );
  const names = new Map<string, string>();
  function visit(node: Object3D, path: string) {
    const full = path + "/" + (node.userData.name ?? node.name);
    names.set(full, node.name);
    if (node instanceof Mesh) node.castShadow = true;
    for (const child of node.children) visit(child, full);
  }
  visit(scene, "");
  const paths = [...names];
  const nodes = bones.map(
    (path) => paths.find(([key]) => key.endsWith("/" + path))?.[1] ?? "",
  );
  const motions = new Map<string, Motion>();
  const yaw = typeof header.frontYaw === "number" ? header.frontYaw : 0;
  const data = new DataView(buffer, base);
  function motion(name: string) {
    if (!Object.hasOwn(clips, name)) return;
    let result = motions.get(name);
    if (!result) {
      result = decode(name, data, clips[name], nodes, yaw);
      motions.set(name, result);
    }
    return result;
  }
  return {
    scene,
    motion,
    clips: Object.keys(clips),
    dispose: () => releaseSource(scene),
  };
}
