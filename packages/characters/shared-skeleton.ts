import type { Object3D, Quaternion, Vector3 } from 'three'

const jointNames = {
  hips: 'Pelvis',
  spine: 'Spine',
  chest: 'Spine1',
  neck: 'Neck',
  head: 'Head',
  leftShoulder: 'L Clavicle',
  leftUpperArm: 'L UpperArm',
  leftForearm: 'L Forearm',
  leftHand: 'L Hand',
  rightShoulder: 'R Clavicle',
  rightUpperArm: 'R UpperArm',
  rightForearm: 'R Forearm',
  rightHand: 'R Hand',
  leftThigh: 'L Thigh',
  leftCalf: 'L Calf',
  leftFoot: 'L Foot',
  leftToes: 'L Toe0',
  rightThigh: 'R Thigh',
  rightCalf: 'R Calf',
  rightFoot: 'R Foot',
  rightToes: 'R Toe0',
} as const

export type SharedJoint = keyof typeof jointNames
type JointBinding = {
  readonly node: Object3D
  readonly restRotation: Readonly<Quaternion>
  readonly parentRest?: Readonly<Quaternion>
  readonly segment?: Readonly<Vector3>
}
export type SharedSkeleton = Readonly<Partial<Record<SharedJoint, JointBinding>>>

export function bindSharedSkeleton(rig: Object3D): SharedSkeleton {
  const nodes = new Map<string, Object3D>()
  rig.traverse((node) => {
    const name = typeof node.userData.name === 'string' ? node.userData.name : node.name
    if (!nodes.has(name)) nodes.set(name, node)
  })

  const joints: Partial<Record<SharedJoint, JointBinding>> = {}
  for (const joint of Object.keys(jointNames) as SharedJoint[]) {
    const name = 'Bip001 ' + jointNames[joint]
    const node =
      nodes.get(name) ??
      nodes.get(name + '001') ??
      (joint === 'head' ? nodes.get('Bone_Head') : undefined)
    if (node) joints[joint] = { node, restRotation: node.quaternion.clone() }
  }
  rig.updateWorldMatrix(true, true)
  for (const joint of Object.keys(joints) as SharedJoint[]) {
    const binding = joints[joint]!
    const parentRest = binding.node.quaternion.clone().identity()
    for (let parent = binding.node.parent; parent && parent !== rig; parent = parent.parent)
      parentRest.premultiply(parent.quaternion)
    const next = joint.endsWith('UpperArm')
      ? joint.replace('UpperArm', 'Forearm')
      : joint.endsWith('Forearm')
        ? joint.replace('Forearm', 'Hand')
        : null
    const child = next === null ? undefined : joints[next as SharedJoint]?.node
    const segment =
      child &&
      rig
        .worldToLocal(child.getWorldPosition(child.position.clone()))
        .sub(rig.worldToLocal(binding.node.getWorldPosition(binding.node.position.clone())))
    joints[joint] = { ...binding, parentRest, segment }
  }
  return joints
}
