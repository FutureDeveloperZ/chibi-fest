import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three'
import { bladeCut } from '../viewmodel/blade'
import type { Character } from './index'
import { armRig, freeHand } from './pistol-pose'

const readyTip = new Vector3(-0.3, 0.5, 0.82).normalize()
const readyEdge = new Vector3(0, 0.82, -0.5)
const tip = new Vector3()
const edge = new Vector3()
const flat = new Vector3()
const basis = new Matrix4()
const turn = new Quaternion()

/** One-handed guard and alternating cuts, with the sword mounted along `tip` and led by `edge`. */
export function bladePose(actor: Character) {
  const rig = armRig(actor)
  if (!rig) return
  let last = Infinity
  let side = 1

  function apply(age: number, aim: number) {
    if (age < last) side = -side
    last = age
    rig!.save()
    const { sweep, weight } = bladeCut(age)
    const yaw = sweep * side * 1.35
    const pitch = MathUtils.clamp(aim, -0.6, 0.6) + 0.22 - sweep * 0.34
    // Actor space faces +Z with the right hand on -X.
    flat.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
    tip.copy(readyTip).lerp(flat, weight).normalize()
    flat.set(Math.cos(yaw) * side, -0.3, -Math.sin(yaw) * side)
    edge.copy(readyEdge).lerp(flat, weight).normalize()

    // The arm follows the blade across the chest, then returns to a low guard.
    const w = weight
    const { point, bones } = rig!
    point(bones.right, bones.elbow, -0.42 + w * (0.24 + 0.5 * tip.x), -0.86 + w * 0.5, 0.18 + w * 0.7)
    point(bones.elbow, bones.wrist, -0.12 + w * 0.75 * tip.x, 0.12 + w * tip.y * 0.6, 0.95)
    // A fist holds the grip across the palm: thumb toward the tip, knuckles behind the edge.
    flat.crossVectors(tip, edge).normalize()
    edge.crossVectors(flat, tip).normalize()
    turn.setFromRotationMatrix(basis.makeBasis(edge, flat, tip))
    bones.wrist.quaternion.copy(rig!.toParent(bones.wrist)).multiply(turn)

    // The free arm counterbalances the cut.
    point(bones.arm, bones.forearm, 0.55, -0.8, -0.1 - w * 0.4)
    point(bones.forearm, bones.hand, 0.25, -0.62 + w * 0.3, 0.6)
    bones.hand.quaternion
      .copy(rig!.toParent(bones.hand))
      .multiply(turn.setFromAxisAngle(flat.set(1, 0, 0), -0.7))
      .multiply(freeHand)
  }
  return { apply, restore: rig.restore, tip, edge }
}
