import { MathUtils, type Object3D, Quaternion, Vector3 } from 'three'
import type { SharedJoint, SharedSkeleton } from './shared-skeleton'
import rawPoses from './weapon-poses.json'

interface PoseFrame {
  readonly spineRootQuat: readonly [number, number, number, number]
  readonly joints: Partial<Record<SharedJoint, readonly [number, number, number, number]>>
  readonly gunPos: readonly [number, number, number]
  readonly gunQuat: readonly [number, number, number, number]
  readonly gunScale: number
}

interface WeaponPoseEntry {
  readonly owner: string
  readonly hold: PoseFrame
  readonly shot: PoseFrame
}

const poses = rawPoses as unknown as Record<string, WeaponPoseEntry>

const UPPER_JOINTS: readonly SharedJoint[] = [
  'spine',
  'chest',
  'neck',
  'leftShoulder',
  'leftUpperArm',
  'leftForearm',
  'leftHand',
  'rightShoulder',
  'rightUpperArm',
  'rightForearm',
  'rightHand',
]

const side = new Vector3(1, 0, 0)

export function hasWeaponPose(variantId?: string): variantId is string {
  return Boolean(variantId && Object.hasOwn(poses, variantId))
}

export function getWeaponMountFrame(variantId: string, shotAge = Infinity): PoseFrame | null {
  const entry = poses[variantId]
  if (!entry) return null
  return shotAge < 0.28 ? entry.shot : entry.hold
}

/**
 * Applies a weapon's own signature upper-body pose (extracted from the weapon owner's `.sdp`
 * and pre-aligned so the barrel points straight forward along actor +Z) onto any humanoid
 * character's SharedSkeleton, preserving continuous running legs below the pelvis.
 */
export function weaponPose(root: Object3D, skeleton: SharedSkeleton) {
  const spineNode = skeleton.spine?.node
  if (!spineNode || !skeleton.rightHand?.node || !skeleton.leftHand?.node) return null

  const bindings: { joint: SharedJoint; node: Object3D; saved: Quaternion }[] = []
  for (const joint of UPPER_JOINTS) {
    const node = skeleton[joint]?.node
    if (node) bindings.push({ joint, node, saved: new Quaternion() })
  }

  const parentQ = new Quaternion()
  const targetQ = new Quaternion()
  const tiltQ = new Quaternion()
  let applied = false

  return {
    restore() {
      if (!applied) return
      for (const b of bindings) b.node.quaternion.copy(b.saved)
      applied = false
    },
    apply(variantId: string, pitch = 0, shotAge = Infinity) {
      const frame = getWeaponMountFrame(variantId, shotAge)
      if (!frame) return false

      for (const b of bindings) b.saved.copy(b.node.quaternion)

      // Resolve spine parent world orientation in actor.root space so the upper body
      // stays aimed straight forward (+Z) regardless of live running hip twist.
      parentQ.identity()
      for (let node = spineNode.parent; node && node !== root; node = node.parent) {
        parentQ.premultiply(node.quaternion)
      }

      const recoil = shotAge < 0.22 ? (1 - Math.exp(-64 * shotAge)) * Math.exp(-15 * shotAge) * 0.11 : 0
      const clampedPitch = MathUtils.clamp(pitch, -0.55, 0.55) + recoil
      tiltQ.setFromAxisAngle(side, -clampedPitch)

      targetQ.fromArray(frame.spineRootQuat).normalize()
      targetQ.premultiply(tiltQ)
      spineNode.quaternion.copy(parentQ).invert().multiply(targetQ)

      for (const b of bindings) {
        if (b.joint === 'spine') continue
        const q = frame.joints[b.joint]
        if (q) b.node.quaternion.fromArray(q).normalize()
      }

      applied = true
      return true
    },
  }
}
