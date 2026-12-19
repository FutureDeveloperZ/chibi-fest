import assert from "node:assert/strict";
import test from "node:test";
import * as T from "three";
import { convertGlb, sharedJointFor } from "../tools/dance-import.mjs";
import { parseDance, retargetDance } from "../packages/characters/dance";
import { bindSharedSkeleton } from "../packages/characters/shared-skeleton";

function pad(bytes: Uint8Array, fill: number) {
  const extra = (4 - (bytes.length % 4)) % 4;
  const out = new Uint8Array(bytes.length + extra);
  out.set(bytes);
  out.fill(fill, bytes.length);
  return out;
}

function glb(json: object, bin: Uint8Array) {
  const jsonBytes = pad(new TextEncoder().encode(JSON.stringify(json)), 0x20);
  const binBytes = pad(bin, 0);
  const header = new DataView(new ArrayBuffer(12));
  header.setUint32(0, 0x46546c67, true);
  header.setUint32(4, 2, true);
  header.setUint32(8, 12 + 8 + jsonBytes.length + 8 + binBytes.length, true);
  const chunks = new Uint8Array(12 + 8 + jsonBytes.length + 8 + binBytes.length);
  chunks.set(new Uint8Array(header.buffer), 0);
  const dv = new DataView(chunks.buffer);
  let offset = 12;
  dv.setUint32(offset, jsonBytes.length, true);
  dv.setUint32(offset + 4, 0x4e4f534a, true);
  chunks.set(jsonBytes, offset + 8);
  offset += 8 + jsonBytes.length;
  dv.setUint32(offset, binBytes.length, true);
  dv.setUint32(offset + 4, 0x004e4942, true);
  chunks.set(binBytes, offset + 8);
  return chunks;
}

/** Two-bone rig: pelvis with one upper arm doing a 90-degree Z rotation. */
function sampleGlb() {
  const times = [0, 0.5, 1];
  const quats = [
    0, 0, 0, 1,
    0, 0, Math.SQRT1_2, Math.SQRT1_2,
    0, 0, 0, 1,
  ];
  const bin = new Float32Array(times.length + quats.length);
  bin.set(times);
  bin.set(quats, times.length);
  const json = {
    asset: { version: "2.0" },
    nodes: [
      { name: "Pelvis_sanitized", extras: { name: "Bip001 Pelvis" }, children: [1], rotation: [0, 0, 0, 1] },
      { name: "Arm_sanitized", extras: { name: "Bip001 L UpperArm" }, rotation: [0, 0, 0, 1] },
    ],
    buffers: [{ byteLength: bin.byteLength }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: times.length * 4 },
      { buffer: 0, byteOffset: times.length * 4, byteLength: quats.length * 4 },
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: times.length, type: "SCALAR" },
      { bufferView: 1, componentType: 5126, count: times.length, type: "VEC4" },
    ],
    animations: [
      {
        name: "dance",
        samplers: [{ input: 0, output: 1, interpolation: "LINEAR" }],
        channels: [{ sampler: 0, target: { node: 1, path: "rotation" } }],
      },
    ],
  };
  return glb(json, new Uint8Array(bin.buffer));
}

function chibiSkeleton() {
  const rig = new T.Group();
  const hips = new T.Object3D();
  hips.name = "Bip001 Pelvis";
  const arm = new T.Object3D();
  arm.name = "Bip001 L UpperArm";
  rig.add(hips, arm);
  return { rig, skeleton: bindSharedSkeleton(rig) };
}

test("rig node names map to shared chibi joints across naming conventions", () => {
  assert.equal(sharedJointFor("Bip001 L UpperArm"), "leftUpperArm");
  assert.equal(sharedJointFor("Bip001 L UpperArm001"), "leftUpperArm");
  assert.equal(sharedJointFor("B1_L UpperArm"), "leftUpperArm");
  assert.equal(sharedJointFor("mixamorig:LeftArm"), "leftUpperArm");
  assert.equal(sharedJointFor("Bip001 Spine1"), "chest");
  assert.equal(sharedJointFor("Bip001 Spine"), "spine");
  assert.equal(sharedJointFor("Bip001 HeadNub"), undefined);
});

test("GLB conversion keeps parentage, samples at a fixed fps and ignores unknown nodes", () => {
  const spec = convertGlb(sampleGlb(), { id: "sample-dance", label: "Sample", fps: 10 });
  assert.equal(spec.id, "sample-dance");
  assert.equal(spec.fps, 10);
  assert.equal(spec.duration, 1);
  const hips = spec.joints.hips!;
  const arm = spec.joints.leftUpperArm!;
  assert.equal(hips.parent, null);
  assert.equal(arm.parent, "hips");
  assert.equal(arm.frames.length, (10 + 1) * 4);
  // Midpoint of the source curve is a 90-degree Z rotation.
  const mid = 5 * 4;
  assert.ok(arm.frames[mid + 2] > 0.7);
  assert.deepEqual(arm.frames.slice(0, 4), [0, 0, 0, 1]);
});

test("parseDance rejects malformed specs", () => {
  assert.throws(() => parseDance(null), /Invalid dance spec/);
  assert.throws(() => parseDance({ version: 2 }), /Unsupported dance version/);
  assert.throws(
    () =>
      parseDance({
        version: 1,
        id: "x",
        fps: 0,
        duration: 1,
        joints: {},
      }),
    /Invalid dance fps/,
  );
});

test("retargetDance produces local tracks in the chibi rig's own space", () => {
  const spec = parseDance(
    convertGlb(sampleGlb(), { id: "sample-dance", fps: 10 }),
  );
  const { skeleton } = chibiSkeleton();
  const clip = retargetDance(spec, skeleton);
  assert.equal(clip.name, "sample-dance");
  assert.equal(clip.duration, 1);
  assert.equal(clip.tracks.length, 2);
  const arm = clip.tracks.find((track) => track.name === "Bip001 L UpperArm.quaternion")!;
  const hips = clip.tracks.find((track) => track.name === "Bip001 Pelvis.quaternion")!;
  assert.ok(arm);
  assert.ok(hips);
  // Local rotations, not world: the arm's quarter turn stays on the arm bone.
  assert.ok(Math.abs(arm.values[5 * 4 + 2]) > 0.7);
  assert.ok(Math.abs(hips.values[5 * 4 + 3]) > 0.999);
  for (let frame = 0; frame < arm.values.length; frame += 4) {
    const length = Math.hypot(
      arm.values[frame],
      arm.values[frame + 1],
      arm.values[frame + 2],
      arm.values[frame + 3],
    );
    assert.ok(Math.abs(length - 1) < 1e-4);
  }
});

test("retargetDance carries rest poses so differing rest rotations are preserved", () => {
  const spec = parseDance(
    convertGlb(sampleGlb(), { id: "sample-dance", fps: 10 }),
  );
  const rig = new T.Group();
  const hips = new T.Object3D();
  hips.name = "Bip001 Pelvis";
  const rest = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI / 2);
  hips.quaternion.copy(rest);
  const arm = new T.Object3D();
  arm.name = "Bip001 L UpperArm";
  arm.quaternion.setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI / 2);
  rig.add(hips, arm);
  const skeleton = bindSharedSkeleton(rig);
  assert.deepEqual(skeleton.hips?.restRotation.toArray(), rest.toArray());
  const clip = retargetDance(spec, skeleton);
  const armTrack = clip.tracks.find((t) => t.name === "Bip001 L UpperArm.quaternion")!;
  // First frame is the source rest with no delta, so the target rest survives.
  const first = armTrack.values.slice(0, 4);
  const restArray = skeleton.leftUpperArm!.restRotation.toArray();
  for (let i = 0; i < 4; i++) assert.ok(Math.abs(first[i] - restArray[i]) < 1e-3);
});

test("retargetDance skips joints a character does not have", () => {
  const spec = parseDance(
    convertGlb(sampleGlb(), { id: "sample-dance", fps: 10 }),
  );
  const rig = new T.Group();
  const hips = new T.Object3D();
  hips.name = "Bip001 Pelvis";
  rig.add(hips);
  const skeleton = bindSharedSkeleton(rig);
  const clip = retargetDance(spec, skeleton);
  assert.equal(clip.tracks.length, 1);
  assert.equal(clip.tracks[0].name, "Bip001 Pelvis.quaternion");
});

test("retargeting uses a rotating parent's world pose on a three-bone chain", () => {
  const rest = [0, 0, 0, 1];
  const turn = [0, 0, Math.SQRT1_2, Math.SQRT1_2];
  const track = (parent: string | null, rotation: number[]) => ({
    parent, rest, frames: [...rotation, ...rotation],
  });
  const spec = parseDance({
    version: 1, id: "chain", fps: 1, duration: 1,
    joints: { hips: track(null, turn), spine: track("hips", rest), chest: track("spine", rest) },
  });
  const rig = new T.Group();
  for (const name of ["Pelvis", "Spine", "Spine1"]) {
    const node = new T.Object3D();
    node.name = "Bip001 " + name;
    rig.add(node);
  }
  const clip = retargetDance(spec, bindSharedSkeleton(rig));
  assert.ok(Math.abs(clip.tracks[2].values[3]) > 0.999);
});

test("retargeting applies an upright yaw above a rotated Bip001 parent", () => {
  const rig = new T.Group();
  const root = new T.Bone();
  root.rotation.z = Math.PI / 2;
  rig.add(root);
  const hips = new T.Bone();
  hips.name = "Bip001 Pelvis";
  root.add(hips);
  const turn = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI / 2);
  const spec = parseDance({
    version: 1, id: "yaw", fps: 1, duration: 1,
    joints: { hips: { parent: null, rest: [0, 0, 0, 1], frames: [...turn.toArray(), ...turn.toArray()] } },
  });
  const clip = retargetDance(spec, bindSharedSkeleton(rig));
  hips.quaternion.fromArray(clip.tracks[0].values);
  const actual = hips.getWorldQuaternion(new T.Quaternion());
  const expected = turn.multiply(root.quaternion);
  assert.ok(actual.angleTo(expected) < 0.001);
});

test("Unity neutral arm pose opens an A-pose chibi to its T-pose reference", () => {
  const rig = new T.Group();
  const arm = new T.Bone();
  arm.name = "Bip001 L UpperArm";
  const elbow = new T.Bone();
  elbow.name = "Bip001 L Forearm";
  elbow.position.set(-1, -1, 0);
  rig.add(arm);
  arm.add(elbow);
  const rest = [0, 0, 0, 1];
  const spec = parseDance({
    version: 1, id: "neutral", sourceRig: "unity-humanoid", fps: 1, duration: 1,
    joints: { leftUpperArm: { parent: null, rest, frames: [...rest, ...rest] } },
  });
  const clip = retargetDance(spec, bindSharedSkeleton(rig));
  arm.quaternion.fromArray(clip.tracks[0].values);
  const direction = elbow.getWorldPosition(new T.Vector3()).normalize();
  assert.ok(direction.distanceTo(new T.Vector3(-1, 0, 0)) < 0.001);
});
