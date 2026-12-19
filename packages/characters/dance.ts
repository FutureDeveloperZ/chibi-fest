import { versionedAsset } from '../assets/version'
import {
  AnimationClip,
  Quaternion,
  QuaternionKeyframeTrack,
  Vector3,
} from "three";
import type { SharedJoint, SharedSkeleton } from "./shared-skeleton";

/**
 * Source-side dance data produced by tools/dance-import.mjs.
 * Local rotations are stored in the source rig's own space; they are never
 * applied directly to a chibi.
 */
export interface DanceJoint {
  readonly parent: SharedJoint | null;
  /** Source local rest rotation as [x, y, z, w]. */
  readonly rest: readonly number[];
  /** Flat local rotations, four numbers per frame. */
  readonly frames: readonly number[];
}

export interface DanceSpec {
  readonly version: 1;
  readonly sourceRig?: "unity-humanoid";
  readonly id: string;
  readonly label: string;
  readonly fps: number;
  readonly duration: number;
  readonly joints: Readonly<Partial<Record<SharedJoint, DanceJoint>>>;
}

function finite(values: readonly unknown[], size: number, label: string) {
  if (values.length === 0 || values.length % size)
    throw Error("Invalid " + label);
  for (const value of values)
    if (typeof value !== "number" || !Number.isFinite(value))
      throw Error("Invalid " + label);
}

/** Narrow unknown JSON into a dance spec, rejecting anything malformed. */
export function parseDance(value: unknown): DanceSpec {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    throw Error("Invalid dance spec");
  const record = value as Record<string, unknown>;
  if (record.version !== 1) throw Error("Unsupported dance version");
  if (typeof record.id !== "string" || !record.id) throw Error("Dance is missing an id");
  if (typeof record.fps !== "number" || !(record.fps > 0)) throw Error("Invalid dance fps");
  if (typeof record.duration !== "number" || !(record.duration > 0))
    throw Error("Invalid dance duration");
  if (typeof record.joints !== "object" || record.joints === null)
    throw Error("Dance has no joints");
  const joints: Partial<Record<SharedJoint, DanceJoint>> = {};
  for (const [joint, raw] of Object.entries(record.joints as Record<string, unknown>)) {
    if (typeof raw !== "object" || raw === null) throw Error("Invalid joint " + joint);
    const entry = raw as Record<string, unknown>;
    const parent = entry.parent;
    if (parent !== null && typeof parent !== "string")
      throw Error("Invalid parent for " + joint);
    if (!Array.isArray(entry.rest) || entry.rest.length !== 4)
      throw Error("Invalid rest rotation for " + joint);
    if (!Array.isArray(entry.frames)) throw Error("Invalid frames for " + joint);
    finite(entry.rest as number[], 4, joint + " rest");
    finite(entry.frames as number[], 4, joint + " frames");
    joints[joint as SharedJoint] = {
      parent: parent as SharedJoint | null,
      rest: entry.rest as number[],
      frames: entry.frames as number[],
    };
  }
  return {
    version: 1,
    sourceRig: record.sourceRig === "unity-humanoid" ? record.sourceRig : undefined,
    id: record.id,
    label: typeof record.label === "string" ? record.label : record.id,
    fps: record.fps,
    duration: record.duration,
    joints,
  };
}

/** Order joints so every parent is visited before its children. */
function sortedJoints(spec: DanceSpec): SharedJoint[] {
  const order: SharedJoint[] = [];
  const state = new Map<string, "open" | "done">();
  const visit = (joint: SharedJoint) => {
    const status = state.get(joint);
    if (status === "done") return;
    if (status === "open") throw Error("Dance joint cycle at " + joint);
    state.set(joint, "open");
    const parent = spec.joints[joint]?.parent;
    if (parent && spec.joints[parent]) visit(parent);
    state.set(joint, "done");
    order.push(joint);
  };
  for (const joint of Object.keys(spec.joints)) visit(joint as SharedJoint);
  return order;
}

/**
 * Retarget a dance onto one character.
 *
 * The source rotation delta is measured in world space, so different rest
 * poses and different bone-axis conventions both survive the transfer. Joints
 * the character lacks, or whose parent chain is missing, are left untouched
 * instead of being forced into a broken pose.
 */
export function retargetDance(spec: DanceSpec, skeleton: SharedSkeleton): AnimationClip {
  const order = sortedJoints(spec).filter((joint) => {
    const entry = spec.joints[joint];
    return entry && skeleton[joint] && entry.frames.length % 4 === 0;
  });
  if (!order.length) throw Error("Dance has no joints this character can play");

  const baked = spec.sourceRig === "unity-humanoid";
  const sourceRest = new Map<SharedJoint, Quaternion>();
  const targetRest = new Map<SharedJoint, Quaternion>();
  const targetCalibration = new Map<SharedJoint, Quaternion>();
  for (const joint of order) {
    const entry = spec.joints[joint]!;
    const source = new Quaternion().fromArray(entry.rest).normalize();
    const sourceParent = entry.parent ? sourceRest.get(entry.parent) : undefined;
    sourceRest.set(joint, sourceParent ? sourceParent.clone().multiply(source) : source);

    const target = skeleton[joint]!.restRotation.clone().normalize();
    const targetParent = entry.parent ? targetRest.get(entry.parent) : undefined;
    const parentRest = targetParent ?? skeleton[joint]!.parentRest;
    targetRest.set(joint, parentRest ? parentRest.clone().multiply(target) : target);
    const segment = skeleton[joint]!.segment;
    if (baked && joint.endsWith("Hand")) {
      const forearm = joint.replace("Hand", "Forearm") as SharedJoint;
      const calibration = targetCalibration.get(forearm);
      if (calibration) targetCalibration.set(joint, calibration);
    } else if (baked && segment && segment.lengthSq() > 1e-8) {
      const direction = new Vector3(joint.startsWith("left") ? -1 : 1, 0, 0);
      targetCalibration.set(joint, new Quaternion().setFromUnitVectors(segment.clone().normalize(), direction));
    }
  }

  const frameCount = spec.joints[order[0]]!.frames.length / 4;
  const values = new Map<SharedJoint, number[]>();
  for (const joint of order) values.set(joint, new Array(frameCount * 4));

  const sourceWorld = new Map<SharedJoint, Quaternion>();
  const targetWorld = new Map<SharedJoint, Quaternion>();
  for (let frame = 0; frame < frameCount; frame++) {
    for (const joint of order) {
      const entry = spec.joints[joint]!;
      const parent = entry.parent && sourceRest.has(entry.parent) ? entry.parent : null;

      const local = new Quaternion().fromArray(entry.frames, frame * 4).normalize();
      const sourceParent = parent ? sourceWorld.get(parent) : undefined;
      const world = sourceParent ? sourceParent.clone().multiply(local) : local;
      sourceWorld.set(joint, world);

      const delta = world.clone().multiply(sourceRest.get(joint)!.clone().invert());
      const targetParent = (parent ? targetWorld.get(parent) : undefined) ?? skeleton[joint]!.parentRest;
      const targetBase = targetRest.get(joint)!;
      const calibration = targetCalibration.get(joint);
      if (calibration) delta.multiply(calibration);
      const targetWorldRotation = delta.multiply(targetBase);
      const targetLocal = targetParent
        ? targetParent.clone().invert().multiply(targetWorldRotation)
        : targetWorldRotation;
      targetWorld.set(joint, targetWorldRotation);
      targetLocal.toArray(values.get(joint)!, frame * 4);
    }
  }

  const tracks = order.map(
    (joint) =>
      new QuaternionKeyframeTrack(
        skeleton[joint]!.node.name + ".quaternion",
        Float32Array.from({ length: frameCount }, (_, frame) => frame * spec.duration / Math.max(1, frameCount - 1)),
        Float32Array.from(values.get(joint)!),
      ),
  );
  return new AnimationClip(spec.id, spec.duration, tracks);
}

const cache = new Map<string, Promise<DanceSpec>>();

/** Fetch and validate a dance spec, sharing one request per URL. */
export function loadDance(url: string): Promise<DanceSpec> {
  let pending = cache.get(url);
  if (!pending) {
    pending = fetch(versionedAsset(url)).then(async (response) => {
      if (!response.ok) throw Error("Dance unavailable: " + url);
      return parseDance(await response.json());
    });
    // A failed load should be retryable rather than cached forever.
    pending.catch(() => cache.delete(url));
    cache.set(url, pending);
  }
  return pending;
}
