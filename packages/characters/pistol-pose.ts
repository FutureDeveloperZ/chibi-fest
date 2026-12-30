import { MathUtils, Matrix4, type Object3D, Quaternion, Vector3 } from 'three'
import type { Character } from './index'

// Bip001's finger axis points down the barrel, with the thumb above the grip.
const grip = new Quaternion().setFromRotationMatrix(
  new Matrix4().makeBasis(new Vector3(0, 0, 1), new Vector3(1, 0, 0), new Vector3(0, 1, 0)),
)
export const freeHand = new Quaternion().setFromRotationMatrix(
  new Matrix4().makeBasis(new Vector3(0, -1, 0), new Vector3(0, 0, 1), new Vector3(-1, 0, 0)),
)
const side = new Vector3(1, 0, 0)

/** Both arms, posed in actor space over the mixer. Restore before it evaluates the next frame. */
export function armRig(actor: Character) {
  const s = actor.sharedSkeleton
  const arm = s.leftUpperArm?.node
  const forearm = s.leftForearm?.node
  const hand = s.leftHand?.node
  const right = s.rightUpperArm?.node
  const elbow = s.rightForearm?.node
  const wrist = s.rightHand?.node
  if (!arm || !forearm || !hand || !right || !elbow || !wrist) return
  const bones = { arm, forearm, hand, right, elbow, wrist }
  const list = Object.values(bones)
  const saved = list.map(() => new Quaternion())
  const current = new Vector3()
  const target = new Vector3()
  const parent = new Quaternion()
  const rotation = new Quaternion()
  let applied = false

  // Accumulate rotations only. Root yaw, outfit scale and crouch squash must
  // not change the local arm targets.
  function toParent(bone: Object3D) {
    parent.identity()
    for (let node = bone.parent; node && node !== actor.root; node = node.parent)
      parent.premultiply(node.quaternion)
    return parent.invert()
  }

  function point(bone: Object3D, child: Object3D, x: number, y: number, z: number) {
    current.copy(child.position).applyQuaternion(bone.quaternion)
    if (current.lengthSq() < 1e-10) return
    target.set(x, y, z).normalize().applyQuaternion(toParent(bone))
    bone.quaternion.premultiply(rotation.setFromUnitVectors(current.normalize(), target))
  }

  function restore() {
    if (!applied) return
    list.forEach((bone, i) => bone.quaternion.copy(saved[i]))
    applied = false
  }

  function save() {
    restore()
    list.forEach((bone, i) => saved[i].copy(bone.quaternion))
    applied = true
  }
  return { bones, toParent, point, save, restore }
}

/** One-handed pistol pose. Returns the barrel pitch. */
export function pistolPose(actor: Character) {
  const rig = armRig(actor)
  if (!rig) return
  const { arm, forearm, hand, right, elbow, wrist } = rig.bones
  const { point, toParent, restore } = rig
  const s = actor.sharedSkeleton
  const current = new Vector3()
  const rotation = new Quaternion()

  const apply = (age: number, aim: number) => {
    rig.save()

    // Opposite foot drives the free elbow. Keep a bend even at the back of the swing.
    const clip = actor.currentClip()
    const pace = clip === 'run' ? 1 : clip === 'walk' ? 0.48 : 0
    let stride = 0
    if (pace && s.leftFoot && s.rightFoot) {
      const left = actor.root.worldToLocal(s.leftFoot.node.getWorldPosition(current)).z
      const right = actor.root.worldToLocal(s.rightFoot.node.getWorldPosition(current)).z
      stride = MathUtils.clamp((right - left) * 1.25, -1, 1) * pace
    }
    const swing = stride * 0.85 - 0.34 * pace
    const bend = swing + 0.46 + 0.83 * pace
    point(arm, forearm, 0.53, -Math.cos(swing), Math.sin(swing))
    point(forearm, hand, 0.19 - stride * 0.16, -Math.cos(bend), Math.sin(bend))
    rotation.setFromAxisAngle(side, -bend + 0.12)
    hand.quaternion.copy(toParent(hand)).multiply(rotation).multiply(freeHand)

    // Keep the gun on the firing side. The elbow absorbs the kick and the
    // wrist and mounted gun share one elevation through recoil and recovery.
    const ready = 1 - MathUtils.smoothstep(age, 0.23, 0.43)
    const kick = age < 0.2 ? (1 - Math.exp(-100 * age)) * Math.exp(-19 * age) : 0
    const elevation = MathUtils.clamp(aim, -0.95, 0.95) * ready
    const pitch = elevation + 0.19 * kick - 0.18 * (1 - ready)
    const shoulder = elevation * 0.65 - 1.25 + ready - 0.34 * kick
    const fore = elevation + 0.14 + 0.44 * kick
    point(right, elbow, -0.24, Math.sin(shoulder), Math.cos(shoulder))
    point(elbow, wrist, 0.12, Math.sin(fore), Math.cos(fore))
    rotation.setFromAxisAngle(side, -pitch)
    wrist.quaternion.copy(toParent(wrist)).multiply(rotation).multiply(grip)
    return pitch
  }
  return { apply, restore }
}
