import { MathUtils, type Object3D, Quaternion, Vector3 } from 'three'
import type { SharedJoint, SharedSkeleton } from './shared-skeleton'

const side = new Vector3(1, 0, 0)

// Rapi White Promise's shot at 0.20s, with Prop1 aligned to actor +Z and
// the firing elbow brought in to seat the handguard against the other palm.
// Only the spine is in actor space. All other rotations are parent-relative.
const ready = {
  spine: [-0.0483, 0.12, 0.6117, 0.7804],
  chest: [-0.0911, -0.1644, 0.0911, 0.9779],
  neck: [0.4052, 0.0536, 0.2415, 0.8801],
  leftShoulder: [0.5409, -0.0862, 0.8262, -0.1317],
  leftUpperArm: [-0.0997, -0.0606, -0.1145, 0.9866],
  leftForearm: [-0.859, 0.4798, -0.0871, 0.156],
  leftHand: [0.699, 0.2268, 0.107, -0.6697],
  rightShoulder: [0.5985, 0.1745, -0.7506, -0.2189],
  rightUpperArm: [-0.2239, -0.0065, -0.581, 0.7825],
  rightForearm: [-0.3868, 0.4546, 0.5798, -0.5546],
  rightHand: [0.7047, -0.0683, 0.0577, 0.7038],
} satisfies Partial<Record<SharedJoint, number[]>>

export function rifleElevation(age: number, pitch: number, ads: boolean, scale: Vector3) {
  const raised = ads ? 1 : 1 - MathUtils.smoothstep(age, 0.22, 0.45)
  const recoil = age < 0.19 ? (1 - Math.exp(-78 * age)) * Math.exp(-17.4 * age) : 0
  const angle = pitch * raised - 0.38 * (1 - raised) + 0.105 * recoil
  // Compensate for the field's crouching scale before posing both arms and gun.
  return Math.atan2(Math.sin(angle) * scale.z, Math.cos(angle) * scale.y)
}

export function riflePose(root: Object3D, skeleton: SharedSkeleton) {
  const joints: { node: Object3D; saved: Quaternion; target: Quaternion }[] = []
  for (const key of Object.keys(ready) as (keyof typeof ready)[]) {
    const node = skeleton[key]?.node
    if (!node) return // Handless machines keep their authored locomotion.
    joints.push({
      node,
      saved: new Quaternion(),
      target: new Quaternion().fromArray(ready[key]).normalize(),
    })
  }
  const parent = new Quaternion()
  const tilt = new Quaternion()
  let applied = false
  return {
    restore() {
      if (!applied) return
      for (const joint of joints) joint.node.quaternion.copy(joint.saved)
      applied = false
    },
    apply(pitch: number) {
      for (const joint of joints) {
        joint.saved.copy(joint.node.quaternion)
        joint.node.quaternion.copy(joint.target)
      }
      const spine = joints[0].node
      parent.identity()
      for (let node = spine.parent; node && node !== root; node = node.parent)
        parent.premultiply(node.quaternion)
      spine.quaternion.premultiply(tilt.setFromAxisAngle(side, -pitch)).premultiply(parent.invert())
      applied = true
    },
  }
}
