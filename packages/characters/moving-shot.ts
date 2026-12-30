import {
  LinearInterpolant,
  type Mesh,
  type Object3D,
  Quaternion,
  QuaternionLinearInterpolant,
  SkinnedMesh,
  Vector3,
} from 'three'
import type { Motion } from './pack'
import type { SharedSkeleton } from './shared-skeleton'

const up = new Vector3(0, 1, 0)
const parked = 20 ** 2
const weaponRootPattern = /^Bip001_Prop\d+$|(?:^|_)wp(?:$|_|\d)|(?:^|_)wea\d*|weapon/i

// frontYaw frames the model for display. In combat the raw clips travel/fire along
// either Z axis. Check the first head pose because some packs reuse cover_shot as shot.
export function forwardYaw(rig: Object3D, head: Object3D | undefined, motion: Motion) {
  if (!head) return motion.clip.name === 'cover_shot' ? 0 : Math.PI
  const direction = new Vector3(0, 1, 0)
  const rotation = new Quaternion()
  for (let node: Object3D | null = head; node && node !== rig; node = node.parent) {
    const name = node.name + '.quaternion'
    const track = motion.clip.tracks.find((t) => t.name === name)
    direction.applyQuaternion(track ? rotation.fromArray(track.values) : node.quaternion)
  }
  return direction.z < 0 ? Math.PI : 0
}

// The 30 Hz gun clips have different lead-ins. Longer melee clips keep their wind-up.
function shotClock(shot: Motion) {
  const duration = shot.clip.duration
  const frames = Math.round(duration * 30) + 1
  const trigger = frames === 21 ? 3 / 30 : 5 / 30
  const prop = shot.clip.tracks.find((t) => t.name === 'Bip001_Prop1.quaternion')
  // Dual pistols can flip almost vertically after firing. Sample only the initial
  // kick and return to the firing key so a second shot never starts mid-flip.
  const flourish =
    frames === 21 &&
    prop &&
    prop.times.length > 8 &&
    new Quaternion().fromArray(prop.values).angleTo(new Quaternion().fromArray(prop.values, 8 * 4)) >
      Math.PI / 5
  return (age: number, mounted: boolean) => {
    if (mounted || frames > 25) return Math.min(age, duration)
    if (flourish) return trigger + (1 - Math.exp(-85 * age)) * Math.exp(-22 * age) * 0.012
    if (frames === 25) return Math.min(duration, age * 2)
    return Math.min(duration, trigger + age * 2)
  }
}

// Some packs skin a floating weapon to unnamed Dummy roots beside the pelvis.
function skinnedWeaponRoots(rig: Object3D, spine: Object3D, weapons: readonly Mesh[]) {
  const body = new Set<Object3D>()
  for (let node: Object3D | null = spine; node; node = node.parent) body.add(node)
  const roots = new Set<Object3D>()
  for (const mesh of weapons) {
    if (!(mesh instanceof SkinnedMesh)) continue
    const { skinIndex, skinWeight } = mesh.geometry.attributes
    const bones = new Set<number>()
    for (let i = 0; i < skinIndex.count; i++)
      for (let k = 0; k < 4; k++)
        if (skinWeight.getComponent(i, k) > 0.05) bones.add(skinIndex.getComponent(i, k))
    for (const index of bones) {
      let node: Object3D = mesh.skeleton.bones[index]
      while (node.parent && !body.has(node.parent)) node = node.parent
      // Stop at the rig: branches of the pelvis and spine already follow the body.
      if (!body.has(node) && node.parent && !/^Bip001/.test(node.parent.name)) roots.add(node)
    }
  }
  return roots
}

/** Sample the authored shot above the pelvis without restarting the locomotion action. */
export function movingShot(
  rig: Object3D,
  skeleton: SharedSkeleton,
  shot: Motion,
  weapons: readonly Mesh[] = [],
) {
  const spine = skeleton.spine!.node
  const head = skeleton.head?.node
  const sampleTime = shotClock(shot)
  const tracks = new Map(shot.clip.tracks.map((track) => [track.name, track]))
  function rotation(node: Object3D) {
    const track = tracks.get(node.name + '.quaternion')
    return track && new QuaternionLinearInterpolant(track.times, track.values, 4)
  }
  function vector(node: Object3D, property: 'position' | 'scale') {
    const track = tracks.get(node.name + '.' + property)
    return track && new LinearInterpolant(track.times, track.values, 3)
  }
  function parentChain(targetNode: Object3D) {
    const chain: { node: Object3D; sample: QuaternionLinearInterpolant | undefined }[] = []
    for (let node = targetNode.parent; node && node !== rig; node = node.parent) {
      chain.push({ node, sample: rotation(node) })
    }
    return chain
  }

  // Some weapons are siblings of the pelvis or spine. Carry their authored
  // offset from the spine across to the live stride, in the prop parent's space.
  function detachedFrame(root: Object3D) {
    const path = []
    for (
      let node: Object3D | null = spine;
      node && node !== root.parent && node !== rig;
      node = node.parent
    )
      path.push({ node, pos: vector(node, 'position'), rot: rotation(node) })
    return { path, parents: parentChain(root), turn: new Quaternion() }
  }
  type Frame = ReturnType<typeof detachedFrame>
  // Run and shot can have different front yaws and pelvis twists. Resolve the
  // firing spine (and any sibling floating weapon rig such as Cinderella's Glass Slippers)
  // in actor space, then express it under the live running hips.
  const joints: Array<{
    node: Object3D
    saved: Quaternion
    sample: QuaternionLinearInterpolant
    frame?: Frame
  }> = []
  const positions: Array<{
    node: Object3D
    saved: Vector3
    sample: LinearInterpolant
    frame?: Frame
  }> = []
  const scales: Array<{ node: Object3D; saved: Vector3; sample: LinearInterpolant }> = []
  // Kilo's legs branch from the spine itself. Preserve both thigh transforms
  // in pelvis space when turning that spine, including during a partial blend.
  const thighs = [skeleton.leftThigh, skeleton.rightThigh].flatMap((bone) =>
    bone?.node.parent === spine
      ? [{ node: bone.node, rotation: new Quaternion(), position: new Vector3() }]
      : [],
  )
  function collect(node: Object3D, weapon: boolean, frame?: Frame) {
    if (thighs.some((leg) => leg.node === node)) return
    const sample = rotation(node)
    if (sample) joints.push({ node, saved: new Quaternion(), sample, frame })
    const prop = weapon || weaponRootPattern.test(node.name)
    const pos = prop && vector(node, 'position')
    if (pos) positions.push({ node, saved: new Vector3(), sample: pos, frame })
    const size = prop && vector(node, 'scale')
    if (size) scales.push({ node, saved: new Vector3(), sample: size })
    // Let hair, ears and other head accessories follow the stride.
    if (node !== head) for (const child of node.children) collect(child, prop)
  }
  const frames = [detachedFrame(spine)]
  collect(spine, false, frames[0])
  const skinned = skinnedWeaponRoots(rig, spine, weapons)
  function collectDetachedWeapons(node: Object3D) {
    if (node === spine) return
    if (skinned.has(node) || weaponRootPattern.test(node.name)) {
      const frame = detachedFrame(node)
      frames.push(frame)
      collect(node, true, frame)
    } else for (const child of node.children) collectDetachedWeapons(child)
  }
  collectDetachedWeapons(rig)

  const targetPosition = new Vector3()
  const liveOrigin = new Vector3()
  const shotOrigin = new Vector3()
  const offset = new Vector3()
  const target = new Quaternion()
  const parent = new Quaternion()
  const facing = new Quaternion().setFromAxisAngle(up, forwardYaw(rig, head, shot))
  // Mounted weapons have their own grip and aim solver on top of the original torso pose.
  const mountedFacing = new Quaternion().setFromAxisAngle(up, Math.PI + shot.yaw)
  const spineBefore = new Quaternion()
  let applied = false
  let weight = 0
  return {
    restore() {
      if (!applied) return
      for (const joint of joints) joint.node.quaternion.copy(joint.saved)
      for (const item of positions) item.node.position.copy(item.saved)
      for (const item of scales) item.node.scale.copy(item.saved)
      for (const leg of thighs) {
        leg.node.quaternion.copy(leg.rotation)
        leg.node.position.copy(leg.position)
      }
      applied = false
    },
    apply(age: number, dt: number, aimHold = 0.24, fadeEnd = 0.45, mounted = false) {
      if (age >= fadeEnd) {
        weight = 0
        return
      }
      const aiming = age < aimHold
      weight += (Number(aiming) - weight) * (1 - Math.exp(-(aiming ? 36 : 18) * dt))
      const time = sampleTime(age, mounted)
      if (thighs.length) spineBefore.copy(spine.quaternion)
      for (const { parents, turn } of frames) {
        turn.identity()
        for (const { node, sample } of parents)
          turn.premultiply(sample ? parent.fromArray(sample.evaluate(time)) : node.quaternion)
        turn.premultiply(mounted ? mountedFacing : facing)
        parent.copy(rig.quaternion)
        for (let i = parents.length - 1; i >= 0; i--) parent.multiply(parents[i].node.quaternion)
        turn.premultiply(parent.invert())
      }
      for (const joint of joints) {
        const q = joint.node.quaternion
        joint.saved.copy(q)
        target.fromArray(joint.sample.evaluate(time))
        if (joint.frame) target.premultiply(joint.frame.turn)
        q.slerp(target, weight)
      }
      if (thighs.length) {
        const undo = parent.copy(spine.quaternion).invert().multiply(spineBefore)
        for (const leg of thighs) {
          leg.rotation.copy(leg.node.quaternion)
          leg.position.copy(leg.node.position)
          leg.node.quaternion.premultiply(undo)
          leg.node.position.applyQuaternion(undo)
        }
      }
      for (const item of positions) {
        item.saved.copy(item.node.position)
        targetPosition.fromArray(item.sample.evaluate(time))
        if (item.frame) {
          shotOrigin.set(0, 0, 0)
          liveOrigin.set(0, 0, 0)
          for (const { node, pos, rot } of item.frame.path) {
            shotOrigin.applyQuaternion(rot ? parent.fromArray(rot.evaluate(time)) : node.quaternion)
            shotOrigin.add(pos ? offset.fromArray(pos.evaluate(time)) : node.position)
            liveOrigin.applyQuaternion(node.quaternion).add(node.position)
          }
          targetPosition.sub(shotOrigin).applyQuaternion(item.frame.turn).add(liveOrigin)
        }
        // Clips park unused props kilometres away. Swap those instead of flying them in.
        if (item.saved.distanceToSquared(targetPosition) < parked) {
          item.node.position.lerp(targetPosition, weight)
        } else if (weight > 0.5) item.node.position.copy(targetPosition)
      }
      for (const item of scales) {
        item.saved.copy(item.node.scale)
        item.node.scale.lerp(targetPosition.fromArray(item.sample.evaluate(time)), weight)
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
