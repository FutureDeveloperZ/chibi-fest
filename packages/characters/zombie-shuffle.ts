import * as T from "three";
import { massProduced } from "../simulation/zombies";
import type { Character } from "./index";

const MASS_PRODUCED_SET = new Set<string>(massProduced);

export function isMassProducedVariant(id: string) {
  return MASS_PRODUCED_SET.has(id);
}

interface HumanoidBones {
  pelvis: T.Object3D;
  spine: T.Object3D;
  spine1: T.Object3D;
  neck: T.Object3D;
  head: T.Object3D;
  lClavicle: T.Object3D;
  lUpperArm: T.Object3D;
  lForearm: T.Object3D;
  lHand: T.Object3D;
  rClavicle: T.Object3D;
  rUpperArm: T.Object3D;
  rForearm: T.Object3D;
  rHand: T.Object3D;
  lFoot: T.Object3D;
  rFoot: T.Object3D;
}

function findBone(root: T.Object3D, exact: string): T.Object3D | null {
  let found: T.Object3D | null = null;
  root.traverse((node) => {
    if (found) return;
    const raw =
      typeof node.userData?.name === "string" ? node.userData.name : node.name;
    if (raw === exact || node.name === exact) found = node;
  });
  return found;
}

export function resolveHumanoidShuffleBones(
  rig: T.Object3D,
): HumanoidBones | null {
  const pelvis = findBone(rig, "Bip001 Pelvis");
  const spine = findBone(rig, "Bip001 Spine");
  const spine1 = findBone(rig, "Bip001 Spine1");
  const neck = findBone(rig, "Bip001 Neck");
  const head = findBone(rig, "Bip001 Head");
  const lClavicle = findBone(rig, "Bip001 L Clavicle");
  const lUpperArm = findBone(rig, "Bip001 L UpperArm");
  const lForearm = findBone(rig, "Bip001 L Forearm");
  const lHand = findBone(rig, "Bip001 L Hand");
  const rClavicle = findBone(rig, "Bip001 R Clavicle");
  const rUpperArm = findBone(rig, "Bip001 R UpperArm");
  const rForearm = findBone(rig, "Bip001 R Forearm");
  const rHand = findBone(rig, "Bip001 R Hand");
  const lFoot = findBone(rig, "Bip001 L Foot");
  const rFoot = findBone(rig, "Bip001 R Foot");

  if (
    !pelvis ||
    !spine ||
    !spine1 ||
    !neck ||
    !head ||
    !lClavicle ||
    !lUpperArm ||
    !lForearm ||
    !lHand ||
    !rClavicle ||
    !rUpperArm ||
    !rForearm ||
    !rHand ||
    !lFoot ||
    !rFoot
  ) {
    return null;
  }

  return {
    pelvis,
    spine,
    spine1,
    neck,
    head,
    lClavicle,
    lUpperArm,
    lForearm,
    lHand,
    rClavicle,
    rUpperArm,
    rForearm,
    rHand,
    lFoot,
    rFoot,
  };
}

interface ShuffleProfile {
  /** +1 = left arm reaches farther/higher, -1 = right arm reaches farther/higher */
  dominantSide: 1 | -1;
  /** Direction of resting crooked head tilt */
  headCantSign: 1 | -1;
  hunchScale: number;
  swayScale: number;
  reachAsymmetry: number;
}

function profileFor(id: string, seed = 0): ShuffleProfile {
  let hash = seed * 2654435761;
  for (let i = 0; i < id.length; i++) {
    hash = Math.imul(hash ^ id.charCodeAt(i), 16777619);
  }
  hash >>>= 0;
  const dominantSide: 1 | -1 = (hash & 1) === 0 ? 1 : -1;
  const headCantSign: 1 | -1 = (hash & 2) === 0 ? 1 : -1;
  const u1 = ((hash >>> 4) & 255) / 255;
  const u2 = ((hash >>> 12) & 255) / 255;
  const u3 = ((hash >>> 20) & 255) / 255;
  return {
    dominantSide,
    headCantSign,
    hunchScale: 0.92 + u1 * 0.22,
    swayScale: 0.9 + u2 * 0.24,
    reachAsymmetry: 0.85 + u3 * 0.3,
  };
}

const AXIS_X = new T.Vector3(1, 0, 0);
const AXIS_Y = new T.Vector3(0, 1, 0);
const AXIS_Z = new T.Vector3(0, 0, 1);

// Shared scratch objects to avoid per-frame allocations across 20+ zombies.
const _rootInv = new T.Matrix4();
const _mat = new T.Matrix4();
const _matInv = new T.Matrix4();
const _pos = new T.Vector3();
const _scl = new T.Vector3();
const _qParent = new T.Quaternion();
const _qParentInv = new T.Quaternion();
const _qBoneRoot = new T.Quaternion();
const _qDelta = new T.Quaternion();
const _qTemp = new T.Quaternion();
const _qSwing = new T.Quaternion();
const _qBlend = new T.Quaternion();
const _qLocalDelta = new T.Quaternion();
const _vA = new T.Vector3();
const _vB = new T.Vector3();
const _vOffset = new T.Vector3();
const _lFootPos = new T.Vector3();
const _rFootPos = new T.Vector3();

function clamp(v: number, lo: number, hi: number) {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Apply a root-space delta rotation (pitch around +X, yaw around +Y, roll around +Z)
 * to `bone`, preserving exact parent-to-child hierarchy.
 * In root space: +X = left, +Y = up, +Z = forward.
 * - Positive pitch (+rx) leans forward toward +Z.
 * - Positive roll (+rz) leans right toward -X; negative roll (-rz) leans left toward +X.
 * - Positive yaw (+ry) turns left toward +X.
 */
function rotateBoneInRoot(
  rootInv: T.Matrix4,
  bone: T.Object3D,
  rx: number,
  ry: number,
  rz: number,
) {
  const parent = bone.parent;
  if (!parent) return;
  _mat.multiplyMatrices(rootInv, parent.matrixWorld);
  _mat.decompose(_pos, _qParent, _scl);
  _qParentInv.copy(_qParent).invert();

  _qDelta.identity();
  if (ry !== 0) {
    _qTemp.setFromAxisAngle(AXIS_Y, ry);
    _qDelta.premultiply(_qTemp);
  }
  if (rx !== 0) {
    _qTemp.setFromAxisAngle(AXIS_X, rx);
    _qDelta.premultiply(_qTemp);
  }
  if (rz !== 0) {
    _qTemp.setFromAxisAngle(AXIS_Z, rz);
    _qDelta.premultiply(_qTemp);
  }

  _qLocalDelta
    .copy(_qParentInv)
    .multiply(_qDelta)
    .multiply(_qParent);
  bone.quaternion.premultiply(_qLocalDelta);
  bone.updateMatrixWorld(true);
}

/**
 * Aim a Bip001 limb bone (whose length axis is local +X) toward `targetDir` in root space,
 * using shortest-arc swing blended by `weight` to avoid forearm/wrist candy-wrapper twist.
 */
function aimLimbInRoot(
  rootInv: T.Matrix4,
  bone: T.Object3D,
  tx: number,
  ty: number,
  tz: number,
  weight: number,
) {
  const parent = bone.parent;
  if (!parent) return;

  _mat.multiplyMatrices(rootInv, parent.matrixWorld);
  _mat.decompose(_pos, _qParent, _scl);
  _qParentInv.copy(_qParent).invert();

  _mat.multiplyMatrices(rootInv, bone.matrixWorld);
  _mat.decompose(_pos, _qBoneRoot, _scl);

  _vA.set(1, 0, 0).applyQuaternion(_qBoneRoot).normalize();
  _vB.set(tx, ty, tz).normalize();

  // Guard antiparallel vectors where setFromUnitVectors could pick an arbitrary axis.
  if (_vA.dot(_vB) < -0.999) {
    _qSwing.setFromAxisAngle(AXIS_Y, Math.PI);
  } else {
    _qSwing.setFromUnitVectors(_vA, _vB);
  }

  _qBlend.identity().slerp(_qSwing, weight);
  _qLocalDelta
    .copy(_qParentInv)
    .multiply(_qBlend)
    .multiply(_qParent);
  bone.quaternion.premultiply(_qLocalDelta);
  bone.updateMatrixWorld(true);
}

/** Translate a bone by an offset specified in root space. */
function translateBoneInRoot(
  root: T.Object3D,
  bone: T.Object3D,
  dx: number,
  dy: number,
  dz: number,
) {
  const parent = bone.parent;
  if (!parent) return;
  // Convert root-space displacement into parent's local frame (accounting for rig scale & yaw).
  _matInv.copy(parent.matrixWorld).invert().multiply(root.matrixWorld);
  _vOffset.set(dx, dy, dz).transformDirection(_matInv);
  // Restore exact scale factor (transformDirection normalizes length).
  _mat.copy(parent.matrixWorld).invert().multiply(root.matrixWorld);
  const scaleFactor = _vA.setFromMatrixColumn(_mat, 0).length();
  const len = Math.hypot(dx, dy, dz);
  _vOffset.multiplyScalar(len * scaleFactor);
  bone.position.add(_vOffset);
  bone.updateMatrixWorld(true);
}

export interface ZombieShuffleOptions {
  /** Per-instance variation seed so zombies in a horde do not mirror identically. */
  seed?: number;
  /** Restrict shuffle to mass-produced zombie chibi variants (default true). */
  onlyMassProduced?: boolean;
}

/**
 * Adds a procedural zombie shuffle on top of a mass-produced zombie chibi's walk/run cycle:
 * - both arms reaching out in front with asymmetrical reach & limp drooping hands
 * - hunched shoulders & forward torso stoop
 * - footfall-driven lateral weight shift and lagged head sway
 * - zero held props
 * Safely preserves non-humanoid mobs, normal player poses, and non-walking states
 * (idle, shot/attack, death, stun, talk_*). Never mutates shared assets.
 */
export function withZombieShuffle(
  actor: Character,
  options: ZombieShuffleOptions = {},
): Character {
  const onlyMassProduced = options.onlyMassProduced ?? true;
  if (onlyMassProduced && !isMassProducedVariant(actor.id)) {
    return actor;
  }

  const bones = resolveHumanoidShuffleBones(actor.rig);
  if (!bones) {
    // Non-humanoid rig (e.g. mech / quadruped / custom skeleton): keep untouched.
    return actor;
  }

  const profile = profileFor(actor.id, options.seed ?? 0);
  const controlled: T.Object3D[] = [
    bones.pelvis,
    bones.spine,
    bones.spine1,
    bones.neck,
    bones.head,
    bones.lClavicle,
    bones.lUpperArm,
    bones.lForearm,
    bones.lHand,
    bones.rClavicle,
    bones.rUpperArm,
    bones.rForearm,
    bones.rHand,
  ];
  const savedQuats = controlled.map(() => new T.Quaternion());
  const savedPelvisPos = new T.Vector3();
  let hasSavedPose = false;

  const hasWalkClip = actor.clips.includes("walk");
  let requestedClip = actor.currentClip();
  let shuffling = false;
  let weight = 0;
  let smoothedWeightShift = 0;
  let smoothedHeadSway = 0;
  let smoothedStride = 0;
  let gaitPrimed = false;
  let disposed = false;

  function savePose() {
    savedPelvisPos.copy(bones!.pelvis.position);
    for (let i = 0; i < controlled.length; i++) {
      savedQuats[i].copy(controlled[i].quaternion);
    }
    hasSavedPose = true;
  }

  function restorePose() {
    if (!hasSavedPose) return;
    bones!.pelvis.position.copy(savedPelvisPos);
    for (let i = 0; i < controlled.length; i++) {
      controlled[i].quaternion.copy(savedQuats[i]);
    }
    hasSavedPose = false;
  }

  function play(name: string) {
    if (disposed) return;
    requestedClip = name;
    const isWalking = name === "walk" || name === "run";
    shuffling = isWalking;
    if (isWalking) {
      // Use the grounded walk footwork for both approach ('walk') and chase ('run'),
      // avoiding athletic high-knee sprinting while varying shamble cadence.
      actor.setTimeScale(name === "run" ? 1.18 : 0.94);
      actor.play(hasWalkClip ? "walk" : name);
    } else {
      actor.setTimeScale(1);
      actor.play(name);
    }
  }

  function update(dt: number) {
    if (disposed) return;
    restorePose();
    actor.update(dt);

    const targetWeight = shuffling ? 1 : 0;
    if (dt <= 0) {
      // On the very first unprimed frame allow an instant deterministic pose;
      // once primed, repeated dt=0 (paused) frames preserve the exact paused state.
      if (!gaitPrimed) weight = targetWeight;
    } else {
      const rate = requestedClip === "death" ? 28 : shuffling ? 12 : 16;
      weight += (targetWeight - weight) * (1 - Math.exp(-rate * dt));
      if (Math.abs(targetWeight - weight) < 0.002) weight = targetWeight;
    }

    if (weight <= 0.001) {
      gaitPrimed = false;
      return;
    }

    actor.root.updateMatrixWorld(true);
    _rootInv.copy(actor.root.matrixWorld).invert();

    // Sample actual foot positions in root space so weight shift & head sway stay
    // locked to real footfalls without clock drift.
    bones!.lFoot.getWorldPosition(_lFootPos).applyMatrix4(_rootInv);
    bones!.rFoot.getWorldPosition(_rFootPos).applyMatrix4(_rootInv);

    // +1 when Left Foot is forward, -1 when Right Foot is forward.
    const stride = clamp((_lFootPos.z - _rFootPos.z) / 0.48, -1, 1);
    // +1 when Left Foot is lifted (weight planted on Right Foot -X);
    // -1 when Right Foot is lifted (weight planted on Left Foot +X).
    const lift = clamp((_lFootPos.y - _rFootPos.y) / 0.24, -1, 1);
    // Peaks at double-support / footfall impact.
    const plant = clamp(1 - Math.abs(lift), 0, 1);

    if (!gaitPrimed) {
      smoothedWeightShift = lift;
      smoothedHeadSway = lift * 0.72 - stride * 0.35;
      smoothedStride = stride;
      gaitPrimed = true;
    } else if (dt > 0) {
      const shiftAlpha = 1 - Math.exp(-15 * dt);
      const headAlpha = 1 - Math.exp(-7.5 * dt); // slight inertial lag for heavy undead head sway
      smoothedWeightShift += (lift - smoothedWeightShift) * shiftAlpha;
      smoothedStride += (stride - smoothedStride) * shiftAlpha;
      const headTarget = lift * 0.78 - stride * 0.38;
      smoothedHeadSway += (headTarget - smoothedHeadSway) * headAlpha;
    }

    savePose();

    const w = weight;
    const dom = profile.dominantSide;
    const hunch = profile.hunchScale;
    const sway = profile.swayScale;
    const asym = profile.reachAsymmetry;

    // 1. Pelvis: footfall-driven lateral weight shift over stance foot + gentle planted drop
    //    (keeps boot soles grounded without clipping through the floor).
    // lift > 0 => right foot (-X) is stance => shift pelvis toward -X and roll toward right (+rz).
    const pelvisShiftX = -smoothedWeightShift * 0.06 * sway * w;
    const pelvisDropY = -(0.006 + 0.01 * plant) * w;
    const pelvisFwdZ = 0.032 * w;
    translateBoneInRoot(
      actor.root,
      bones!.pelvis,
      pelvisShiftX,
      pelvisDropY,
      pelvisFwdZ,
    );
    rotateBoneInRoot(
      _rootInv,
      bones!.pelvis,
      0.08 * hunch * w,
      -smoothedStride * 0.12 * w,
      smoothedWeightShift * 0.11 * sway * w,
    );

    // 2. Spine & Spine1: hunched forward stoop + footfall lurch + lateral weight-shift sway.
    const lurchPitch = (0.03 + 0.065 * plant) * w;
    rotateBoneInRoot(
      _rootInv,
      bones!.spine,
      (0.18 * hunch + lurchPitch * 0.5) * w,
      (dom * 0.08 - smoothedStride * 0.09) * w,
      smoothedWeightShift * 0.12 * sway * w,
    );
    rotateBoneInRoot(
      _rootInv,
      bones!.spine1,
      (0.22 * hunch + lurchPitch * 0.5) * w,
      (dom * 0.11 - smoothedStride * 0.07) * w,
      smoothedWeightShift * 0.12 * sway * w,
    );

    // 3. Clavicles: hunched shoulders rolled forward (+Z) and shrugged slightly up (+Y),
    // with asymmetrical height and stance-side dip.
    const lDom = dom > 0 ? 1 : 0;
    const rDom = dom < 0 ? 1 : 0;
    // Left clavicle (+X): -ry pushes forward toward +Z, +rz shrugs up toward +Y.
    rotateBoneInRoot(
      _rootInv,
      bones!.lClavicle,
      0,
      -(0.32 + 0.12 * lDom * asym + smoothedStride * 0.06) * w,
      (0.2 + 0.1 * lDom * asym - smoothedWeightShift * 0.08) * w,
    );
    // Right clavicle (-X): +ry pushes forward toward +Z, -rz shrugs up toward +Y.
    rotateBoneInRoot(
      _rootInv,
      bones!.rClavicle,
      0,
      (0.32 + 0.12 * rDom * asym - smoothedStride * 0.06) * w,
      -(0.2 + 0.1 * rDom * asym + smoothedWeightShift * 0.08) * w,
    );

    // 4. Arms: both arms reaching clearly out in front at shoulder/chest height with
    // pronounced asymmetrical reach (dominant arm reaching high & straight, off-arm
    // slightly lower/crooked) and limp drooping zombie hands.
    const lPump = -smoothedStride * 0.1;
    const rPump = smoothedStride * 0.1;

    const lUpperX = lDom ? 0.12 : 0.24;
    const lUpperY =
      (lDom ? 0.3 : 0.08 - 0.08 * (asym - 0.85)) +
      lPump * 0.5 -
      smoothedWeightShift * 0.06;
    const lUpperZ = lDom ? 0.94 : 0.95;
    aimLimbInRoot(_rootInv, bones!.lUpperArm, lUpperX, lUpperY, lUpperZ, w);

    const lForeX = lDom ? -0.02 : -0.14 * asym;
    const lForeY = (lDom ? 0.2 : -0.06 * asym) + lPump * 0.7;
    const lForeZ = 0.96;
    aimLimbInRoot(_rootInv, bones!.lForearm, lForeX, lForeY, lForeZ, w);

    // Limp, downward-drooping grasping wrist/hand
    aimLimbInRoot(
      _rootInv,
      bones!.lHand,
      0.04,
      -0.55 - 0.12 * plant + lPump * 0.35,
      0.8,
      w,
    );

    const rUpperX = rDom ? -0.12 : -0.24;
    const rUpperY =
      (rDom ? 0.3 : 0.08 - 0.08 * (asym - 0.85)) +
      rPump * 0.5 +
      smoothedWeightShift * 0.06;
    const rUpperZ = rDom ? 0.94 : 0.95;
    aimLimbInRoot(_rootInv, bones!.rUpperArm, rUpperX, rUpperY, rUpperZ, w);

    const rForeX = rDom ? 0.02 : 0.14 * asym;
    const rForeY = (rDom ? 0.2 : -0.06 * asym) + rPump * 0.7;
    const rForeZ = 0.96;
    aimLimbInRoot(_rootInv, bones!.rForearm, rForeX, rForeY, rForeZ, w);

    aimLimbInRoot(
      _rootInv,
      bones!.rHand,
      -0.04,
      -0.55 - 0.12 * plant + rPump * 0.35,
      0.8,
      w,
    );

    // 5. Neck & Head: counter-pitch so the zombie stares forward despite hunched shoulders,
    // plus crooked dead-tilt and footfall-driven lagged head sway.
    rotateBoneInRoot(
      _rootInv,
      bones!.neck,
      (-0.22 * hunch + 0.06 * plant) * w,
      -smoothedHeadSway * 0.08 * sway * w,
      (profile.headCantSign * 0.06 + smoothedHeadSway * 0.09 * sway) * w,
    );
    rotateBoneInRoot(
      _rootInv,
      bones!.head,
      (-0.16 * hunch + 0.09 * plant) * w,
      (-profile.headCantSign * 0.06 - smoothedHeadSway * 0.13 * sway) * w,
      (profile.headCantSign * 0.14 + smoothedHeadSway * 0.22 * sway) * w,
    );
  }

  return {
    ...actor,
    play,
    currentClip() {
      return requestedClip;
    },
    update,
    dispose() {
      if (disposed) return;
      disposed = true;
      restorePose();
      actor.setTimeScale(1);
      actor.dispose();
    },
  };
}
