#!/usr/bin/env node
/**
 * Convert a rigged GLB animation into a Chibi Fest dance spec.
 *
 *   node tools/dance-import.mjs dance.glb --id my-dance --label "My Dance"
 *
 * The output only stores source-side data: per-joint local rest rotations and
 * per-frame local rotations. Retargeting onto a chibi skeleton happens at load
 * time in packages/characters/dance.ts, so one spec works for every character.
 *
 * Only `rotation` channels are imported. Root translation is ignored because
 * lobby emotes play in place.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { Quaternion } from "three";

const JOINT_ALIASES = {
  hips: ["pelvis", "hips", "hip"],
  spine: ["spine", "spine0", "spine01"],
  chest: ["spine1", "spine001", "spine2", "chest", "upperchest"],
  neck: ["neck"],
  head: ["head"],
  leftShoulder: ["lclavicle", "leftclavicle", "lshoulder", "leftshoulder"],
  leftUpperArm: ["lupperarm", "leftupperarm", "leftarm", "upperarml"],
  leftForearm: ["lforearm", "leftforearm", "leftlowerarm", "forearml", "lowerarml"],
  leftHand: ["lhand", "lefthand", "handl"],
  rightShoulder: ["rclavicle", "rightclavicle", "rshoulder", "rightshoulder"],
  rightUpperArm: ["rupperarm", "rightupperarm", "rightarm", "upperarmr"],
  rightForearm: ["rforearm", "rightforearm", "rightlowerarm", "forearmr", "lowerarmr"],
  rightHand: ["rhand", "righthand", "handr"],
  leftThigh: ["lthigh", "leftthigh", "leftupleg", "thighl", "uplegl", "leftupperleg"],
  leftCalf: ["lcalf", "leftcalf", "leftleg", "calfl", "legl", "leftlowerleg"],
  leftFoot: ["lfoot", "leftfoot", "footl"],
  leftToes: ["ltoe0", "lefttoe0", "lefttoe", "lefttoes", "lefttoebase", "toel", "toebasel"],
  rightThigh: ["rthigh", "rightthigh", "rightupleg", "thighr", "uplegr", "rightupperleg"],
  rightCalf: ["rcalf", "rightcalf", "rightleg", "calfr", "legr", "rightlowerleg"],
  rightFoot: ["rfoot", "rightfoot", "footr"],
  rightToes: ["rtoe0", "righttoe0", "righttoe", "righttoes", "righttoebase", "toer", "toebaser"],
};

/** Lowercase, drop the Mixamo prefix and bind-pose digits, keep the joint part. */
export function jointSlug(name) {
  return String(name)
    .toLowerCase()
    .replace(/mixamorig[:_]?/g, "")
    .replace(/[^a-z0-9]/g, "")
    .replace(/^(bip\d+|b\d+)/, "");
}

const LOOKUP = new Map();
for (const [joint, aliases] of Object.entries(JOINT_ALIASES))
  for (const alias of aliases) LOOKUP.set(alias, joint);

/** Map a rig node name to a shared chibi joint, or undefined. */
export function sharedJointFor(name) {
  if (typeof name !== "string" || !name) return undefined;
  const slug = jointSlug(name);
  if (LOOKUP.has(slug)) return LOOKUP.get(slug);
  const trimmed = slug.replace(/(00\d|0\d|\d)$/, "");
  return LOOKUP.get(trimmed);
}

const COMPONENTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const COMPONENT_SIZE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };

function dataView(bin) {
  return new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
}

function readAccessor(gltf, bin, index) {
  const accessor = gltf.accessors?.[index];
  if (!accessor || !Number.isInteger(accessor.bufferView))
    throw Error("Unsupported accessor " + index);
  if (accessor.sparse) throw Error("Sparse accessors are not supported");
  const view = gltf.bufferViews[accessor.bufferView];
  const components = COMPONENTS[accessor.type];
  const size = COMPONENT_SIZE[accessor.componentType];
  if (!components || !size) throw Error("Unsupported accessor type " + index);
  const stride = view.byteStride || components * size;
  const base = (view.byteOffset || 0) + (accessor.byteOffset || 0);
  const dv = dataView(bin);
  const values = new Array(accessor.count * components);
  const signed = accessor.componentType === 5120 || accessor.componentType === 5122;
  const max = accessor.componentType === 5120 ? 127 : accessor.componentType === 5122 ? 32767 : 65535;
  for (let i = 0; i < accessor.count; i++) {
    for (let c = 0; c < components; c++) {
      const offset = base + i * stride + c * size;
      let value;
      switch (accessor.componentType) {
        case 5126: value = dv.getFloat32(offset, true); break;
        case 5125: value = dv.getUint32(offset, true); break;
        case 5123: value = dv.getUint16(offset, true); break;
        case 5122: value = dv.getInt16(offset, true); break;
        case 5121: value = dv.getUint8(offset); break;
        case 5120: value = dv.getInt8(offset); break;
        default: throw Error("Unsupported component type " + accessor.componentType);
      }
      // Integer animation data is normalized instead of scaled by the accessor max.
      if (accessor.normalized && size < 4) value /= signed ? 127 : max;
      values[i * components + c] = value;
    }
  }
  return { components, count: accessor.count, values };
}

/** Split a .glb buffer into its JSON and BIN chunks. */
export function readGlb(buffer) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.byteLength < 12 || dv.getUint32(0, true) !== 0x46546c67)
    throw Error("Not a GLB file");
  if (dv.getUint32(4, true) !== 2) throw Error("Only glTF 2.0 GLB is supported");
  let offset = 12, gltf, bin;
  while (offset + 8 <= bytes.byteLength) {
    const length = dv.getUint32(offset, true);
    const type = dv.getUint32(offset + 4, true);
    const body = bytes.subarray(offset + 8, offset + 8 + length);
    if (type === 0x4e4f534a) gltf = JSON.parse(new TextDecoder().decode(body));
    else if (type === 0x004e4942) bin = body;
    offset += 8 + length;
  }
  if (!gltf) throw Error("GLB is missing its JSON chunk");
  return { gltf, bin: bin ?? new Uint8Array() };
}

function nodeName(node) {
  return (node && (node.extras?.name ?? node.name)) || "";
}

function quaternion(array) {
  const q = new Quaternion();
  if (Array.isArray(array) && array.length === 4) q.fromArray(array);
  return q;
}

/** Slerp a sorted key list at an arbitrary time. */
function sample(times, quats, time) {
  if (!times.length) return new Quaternion();
  if (time <= times[0]) return quats[0].clone();
  if (time >= times[times.length - 1]) return quats[quats.length - 1].clone();
  let lo = 0, hi = times.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (times[mid] <= time) lo = mid; else hi = mid;
  }
  const span = times[hi] - times[lo];
  const t = span > 0 ? (time - times[lo]) / span : 0;
  return quats[lo].clone().slerp(quats[hi], t);
}

const round = (value) => Math.round(value * 1e5) / 1e5;

/**
 * Convert a GLB buffer into a dance spec.
 * @param {ArrayBuffer|Uint8Array} buffer
 * @param {{id:string,label?:string,fps?:number,animation?:string}} options
 */
export function convertGlb(buffer, options) {
  const { id, label = id, fps = 30, animation } = options ?? {};
  if (!id || !/^[a-z0-9][a-z0-9-]*$/i.test(id))
    throw Error("Dance id must be alphanumeric with dashes: " + id);
  const { gltf, bin } = readGlb(buffer);
  const animations = gltf.animations ?? [];
  if (!animations.length) throw Error("GLB has no animations");
  const clip = animation
    ? animations.find((a) => (a.name ?? "").toLowerCase() === animation.toLowerCase())
    : animations[0];
  if (!clip) throw Error("Animation not found: " + animation);

  const nodes = gltf.nodes ?? [];
  const parent = new Array(nodes.length).fill(null);
  nodes.forEach((node, index) => {
    for (const child of node.children ?? []) parent[child] = index;
  });

  // Collect rotation channels per shared joint.
  const channels = new Map();
  const unmapped = new Set();
  for (const channel of clip.channels ?? []) {
    if (channel.target?.path !== "rotation") continue;
    const node = channel.target.node;
    const name = nodeName(nodes[node]);
    const joint = sharedJointFor(name);
    if (!joint) {
      if (name) unmapped.add(name);
      continue;
    }
    if (channels.has(joint)) continue; // first match wins
    const sampler = clip.samplers?.[channel.sampler];
    if (!sampler) continue;
    const input = readAccessor(gltf, bin, sampler.input);
    const output = readAccessor(gltf, bin, sampler.output);
    if (output.components < 4) continue;
    const times = [];
    const quats = [];
    for (let i = 0; i < input.count; i++) {
      times.push(input.values[i]);
      quats.push(
        new Quaternion(
          output.values[i * 4],
          output.values[i * 4 + 1],
          output.values[i * 4 + 2],
          output.values[i * 4 + 3],
        ).normalize(),
      );
    }
    channels.set(joint, { node, times, quats });
  }
  if (!channels.size) throw Error("No humanoid rotation channels found in " + clip.name);

  const duration = Math.max(
    ...clip.channels.map((channel) => {
      const sampler = clip.samplers?.[channel.sampler];
      const input = sampler ? readAccessor(gltf, bin, sampler.input) : null;
      return input ? input.values[input.count - 1] : 0;
    }),
    0,
  );
  if (!(duration > 0)) throw Error("Animation has no duration");
  const frameCount = Math.max(2, Math.round(duration * fps) + 1);

  // Keep animated ancestors as constant rest joints so the parent chain and
  // world-space retarget stay intact even when only leaf bones were keyed.
  for (const channel of [...channels.values()]) {
    for (let index = parent[channel.node]; index != null; index = parent[index]) {
      const joint = sharedJointFor(nodeName(nodes[index]));
      if (!joint || channels.has(joint)) continue;
      const rest = quaternion(nodes[index]?.rotation);
      channels.set(joint, { node: index, times: [0], quats: [rest] });
    }
  }

  const joints = {};
  for (const [joint, channel] of channels) {
    const rest = quaternion(nodes[channel.node]?.rotation);
    const frames = [];
    for (let frame = 0; frame < frameCount; frame++) {
      const q = sample(channel.times, channel.quats, (frame * duration) / (frameCount - 1));
      frames.push(round(q.x), round(q.y), round(q.z), round(q.w));
    }
    let parentJoint = null;
    for (let index = parent[channel.node]; index != null; index = parent[index]) {
      const candidate = sharedJointFor(nodeName(nodes[index]));
      if (candidate && candidate !== joint) {
        parentJoint = candidate;
        break;
      }
    }
    joints[joint] = {
      parent: parentJoint,
      rest: [round(rest.x), round(rest.y), round(rest.z), round(rest.w)],
      frames,
    };
  }

  return {
    version: 1,
    id,
    label,
    fps,
    duration: round(duration),
    joints,
    // Diagnostics only; the loader ignores these.
    source: { animation: clip.name ?? "", unmapped: [...unmapped].sort() },
  };
}

function usage() {
  console.log(`Usage: node tools/dance-import.mjs <file.glb> --id <dance-id> [options]

  --label <text>       Display name (defaults to the id)
  --fps <number>       Resample rate (default 30)
  --animation <name>   Clip to import (defaults to the first one)
  --out <dir>          Output directory (default public/dances)`);
}

function main(argv) {
  const args = argv.slice(2);
  if (!args.length || args.includes("--help") || args.includes("-h")) return usage();
  const file = args.find((arg) => !arg.startsWith("--"));
  const flag = (name) => {
    const index = args.indexOf("--" + name);
    return index >= 0 ? args[index + 1] : undefined;
  };
  const id = flag("id");
  if (!file || !id) {
    usage();
    process.exitCode = 1;
    return;
  }
  const spec = convertGlb(readFileSync(file), {
    id,
    label: flag("label"),
    fps: flag("fps") ? Number(flag("fps")) : undefined,
    animation: flag("animation"),
  });
  const out = join(flag("out") ?? "public/dances", id + ".json");
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(spec) + "\n");
  const mapped = Object.keys(spec.joints).length;
  console.log(`Wrote ${out}`);
  console.log(`  ${mapped} joints, ${spec.duration}s at ${spec.fps}fps`);
  if (spec.source.unmapped.length)
    console.log(`  Unmapped nodes: ${spec.source.unmapped.join(", ")}`);
}

if (import.meta.url === "file://" + process.argv[1]) main(process.argv);
