import {
  LinearInterpolant,
  type Object3D,
  Quaternion,
  QuaternionLinearInterpolant,
  Vector3,
} from 'three'
import type { Motion } from './pack'

const up = new Vector3(0, 1, 0)
const weaponRootPattern = /(?:^|_)wp(?:$|_|\d)|(?:^|_)wea\d*|weapon/i

/** Sample the authored shot above the pelvis without restarting the locomotion action. */
export function movingShot(rig: Object3D, spine: Object3D, shot: Motion) {
  const tracks = new Map(shot.clip.tracks.map((track) => [track.name, track]))
  function rotation(node: Object3D) {
    const track = tracks.get(node.name + '.quaternion')
    return track && new QuaternionLinearInterpolant(track.times, track.values, 4)
  }
  function position(node: Object3D) {
    const track = tracks.get(node.name + '.position')
    return track && new LinearInterpolant(track.times, track.values, 3)
  }
  function parentChain(targetNode: Object3D) {
    const chain: { node: Object3D; sample: QuaternionLinearInterpolant | undefined }[] = []
    for (let node = targetNode.parent; node && node !== rig; node = node.parent) {
      chain.push({ node, sample: rotation(node) })
    }
    return chain
  }

  // Run and shot can have different front yaws and pelvis twists. Resolve the
  // firing spine (and any sibling floating weapon rig such as Cinderella's Glass Slippers)
  // in actor space, then express it under the live running hips.
  const parents = parentChain(spine)
  const joints: Array<{
    node: Object3D
    saved: Quaternion
    sample: QuaternionLinearInterpolant
    alignParents?: { node: Object3D; sample: QuaternionLinearInterpolant | undefined }[]
  }> = []
  const positions: Array<{
    node: Object3D
    saved: Vector3
    sample: LinearInterpolant
  }> = []
  const seen = new Set<Object3D>()
  spine.traverse((node) => {
    seen.add(node)
    const sample = rotation(node)
    if (sample)
      joints.push({
        node,
        saved: new Quaternion(),
        sample,
        alignParents: node === spine ? parents : undefined,
      })
  })
  const prop = spine.getObjectByName('Bip001_Prop1')
  const propPosition = prop && position(prop)
  if (prop && propPosition) positions.push({ node: prop, saved: new Vector3(), sample: propPosition })

  // Also animate floating/detached weapon bone roots outside Bip001 Spine (e.g. Dummy_Wp_root_Main).
  const spineAncestors = new Set<Object3D>()
  for (let node: Object3D | null = spine; node; node = node.parent) spineAncestors.add(node)
  function collectDetachedWeapons(node: Object3D) {
    if (seen.has(node)) return
    if (!spineAncestors.has(node) && weaponRootPattern.test(node.name)) {
      const rootParents = parentChain(node)
      let hasTrack = false
      node.traverse((sub) => {
        if (rotation(sub) || position(sub)) hasTrack = true
      })
      if (hasTrack) {
        const rootRot = rotation(node)
        const rootEntry = {
          node,
          saved: new Quaternion(),
          sample: rootRot,
          alignParents: rootParents,
        }
        node.traverse((sub) => {
          seen.add(sub)
          if (sub === node) {
            if (rootRot) joints.push({ ...rootEntry, sample: rootRot })
          } else {
            const r = rotation(sub)
            if (r) joints.push({ node: sub, saved: new Quaternion(), sample: r })
          }
          const pos = position(sub)
          if (pos) positions.push({ node: sub, saved: new Vector3(), sample: pos })
        })
        return
      }
    }
    for (const child of node.children) collectDetachedWeapons(child)
  }
  collectDetachedWeapons(rig)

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
      for (const item of positions) item.node.position.copy(item.saved)
      applied = false
    },
    apply(age: number, dt: number, aimHold = 0.24, fadeEnd = 0.45) {
      if (age >= fadeEnd) {
        weight = 0
        return
      }
      const aiming = age < aimHold
      weight += (Number(aiming) - weight) * (1 - Math.exp(-(aiming ? 36 : 18) * dt))
      const time = Math.min(age, shot.clip.duration)
      for (const joint of joints) {
        const q = joint.node.quaternion
        joint.saved.copy(q)
        target.fromArray(joint.sample.evaluate(time))
        if (joint.alignParents) {
          for (const { node, sample } of joint.alignParents)
            target.premultiply(sample ? parent.fromArray(sample.evaluate(time)) : node.quaternion)
          target.premultiply(facing)
          parent.copy(rig.quaternion)
          for (let i = joint.alignParents.length - 1; i >= 0; i--)
            parent.multiply(joint.alignParents[i].node.quaternion)
          target.premultiply(parent.invert())
        }
        q.slerp(target, weight)
      }
      for (const item of positions) {
        item.saved.copy(item.node.position)
        item.node.position.lerp(targetPosition.fromArray(item.sample.evaluate(time)), weight)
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
