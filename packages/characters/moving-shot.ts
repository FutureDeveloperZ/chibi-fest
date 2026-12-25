import {
  LinearInterpolant,
  type Object3D,
  Quaternion,
  QuaternionLinearInterpolant,
  Vector3,
} from 'three'
import type { Motion } from './pack'

const up = new Vector3(0, 1, 0)

/** Sample the authored shot above the pelvis without restarting the locomotion action. */
export function movingShot(rig: Object3D, spine: Object3D, shot: Motion) {
  const tracks = new Map(shot.clip.tracks.map((track) => [track.name, track]))
  function rotation(node: Object3D) {
    const track = tracks.get(node.name + '.quaternion')
    return track && new QuaternionLinearInterpolant(track.times, track.values, 4)
  }

  // Run and shot can have different front yaws and pelvis twists. Resolve the
  // firing spine in actor space, then express it under the live running hips.
  const parents: { node: Object3D; sample: QuaternionLinearInterpolant | undefined }[] = []
  for (let node = spine.parent; node && node !== rig; node = node.parent) {
    parents.push({ node, sample: rotation(node) })
  }
  const joints: Array<{
    node: Object3D
    saved: Quaternion
    sample: QuaternionLinearInterpolant
  }> = []
  spine.traverse((node) => {
    const sample = rotation(node)
    if (sample) joints.push({ node, saved: new Quaternion(), sample })
  })
  const prop = spine.getObjectByName('Bip001_Prop1')
  const position = prop && tracks.get(prop.name + '.position')
  const socket = position && new LinearInterpolant(position.times, position.values, 3)
  const savedPosition = new Vector3()
  const targetPosition = new Vector3()
  const target = new Quaternion()
  const parent = new Quaternion()
  const facing = new Quaternion().setFromAxisAngle(up, Math.PI + shot.yaw)
  let applied = false
  let weight = 0
  return {
    restore() {
      if (!applied) return
      for (const joint of joints) joint.node.quaternion.copy(joint.saved)
      if (prop && socket) prop.position.copy(savedPosition)
      applied = false
    },
    apply(age: number, dt: number) {
      if (age >= 0.45) {
        weight = 0
        return
      }
      const aiming = age < 0.24
      weight += (Number(aiming) - weight) * (1 - Math.exp(-(aiming ? 36 : 18) * dt))
      const time = Math.min(age, shot.clip.duration)
      for (const joint of joints) {
        const q = joint.node.quaternion
        joint.saved.copy(q)
        target.fromArray(joint.sample.evaluate(time))
        if (joint.node === spine) {
          for (const { node, sample } of parents)
            target.premultiply(sample ? parent.fromArray(sample.evaluate(time)) : node.quaternion)
          target.premultiply(facing)
          parent.copy(rig.quaternion)
          for (let i = parents.length - 1; i >= 0; i--) parent.multiply(parents[i].node.quaternion)
          target.premultiply(parent.invert())
        }
        q.slerp(target, weight)
      }
      if (prop && socket) {
        savedPosition.copy(prop.position)
        prop.position.lerp(targetPosition.fromArray(socket.evaluate(time)), weight)
      }
      applied = true
    },
  }
}

// Bip001 head axes are +X up, +Y forward and +Z across the eyes.
const forwardHead = new Quaternion(0.5, 0.5, 0.5, 0.5)
const side = new Vector3(1, 0, 0)

/** Keep the face aligned with actor aim even when the source clip turns the torso. */
export function aimHead(root: Object3D, head: Object3D) {
  const saved = new Quaternion()
  const parent = new Quaternion()
  const tilt = new Quaternion()
  let applied = false
  return {
    restore() {
      if (applied) head.quaternion.copy(saved)
      applied = false
    },
    apply(pitch: number) {
      saved.copy(head.quaternion)
      parent.identity()
      for (let node = head.parent; node && node !== root; node = node.parent)
        parent.premultiply(node.quaternion)
      // Neutral head pitch follows the upright lobby pose. Limit neck travel on steep shots.
      tilt.setFromAxisAngle(side, 0.18 - Math.max(-0.45, Math.min(0.45, pitch)))
      head.quaternion.copy(parent.invert()).multiply(tilt).multiply(forwardHead)
      applied = true
    },
  }
}
