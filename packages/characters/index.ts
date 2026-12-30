import type { AnimationClip } from 'three'
import { type AnimationAction, AnimationMixer, Box3, Group, LoopOnce, Mesh, Vector3 } from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { aimHead, forwardYaw, movingShot } from './moving-shot'
import { readPack, releaseSkeleton } from './pack'
import { riflePose } from './rifle-pose'
import { bindSharedSkeleton } from './shared-skeleton'
import { hasWeaponPose, weaponPose } from './weapon-pose'

export { default as roster } from './roster.json'

import roster from './roster.json'

const ids = new Set(roster.map((item) => item.id))
export function packUrl(id: string) {
  if (!ids.has(id)) throw Error('Unknown character: ' + id)
  return '/characters/' + id + '/' + id + '.sdp'
}

const weaponMeshPattern =
  /(?:weapon|sword|shield|bullet|(?:^|_)wp(?:$|_|\d)|(?:^|_)wea\d*|(?:^|_)hose(?:$|_|\d)|^cheble$)/i

export function isDefaultWeaponMesh(node: Pick<Mesh, 'name' | 'userData'>) {
  const role = typeof node.userData?.role === 'string' ? node.userData.role : ''
  return weaponMeshPattern.test(role) || weaponMeshPattern.test(node.name)
}

const CHARACTER_SCALE = 0.9
const REI_SCALE = 1.15

type Source = Awaited<ReturnType<typeof readPack>>
const sources = new Map<string, { data: Promise<Source>; users: number }>()

function instantiate(id: string, source: Source, release: () => void) {
  const root = new Group()
  const rig = clone(source.scene)
  root.add(rig)
  const sharedSkeleton = bindSharedSkeleton(rig)
  const ownMeshes: Mesh[] = []
  rig.traverse((node) => {
    if (node instanceof Mesh) ownMeshes.push(node)
  })
  const mixer = new AnimationMixer(rig)
  const idle = source.motion('idle') ?? source.motion('talk_idle') ?? source.motion('cover_idle')
  if (!idle) throw Error('Character has no idle animation')
  const lobbyIdle = source.motion('talk_idle') ?? idle
  const fallback: Record<string, string> = {
    death: 'stun',
    shot: 'cover_shot',
    talk_1: 'talk_2',
    talk_2: 'talk_1',
  }
  let rifle: ReturnType<typeof riflePose> | null
  let customWeapon: ReturnType<typeof weaponPose> | null | undefined
  let gaze: ReturnType<typeof aimHead> | undefined
  let upper: ReturnType<typeof movingShot> | undefined
  let action: AnimationAction | undefined
  let activeMotion = idle
  let activeName = 'idle'
  let defaultWeaponHidden = false
  let target = 0
  let disposed = false
  function restorePose() {
    gaze?.restore()
    customWeapon?.restore()
    rifle?.restore()
    upper?.restore()
  }
  function applyVisibility() {
    const hidePropForClip =
      activeName.startsWith('talk') || activeName === 'portrait' || activeName === 'dance'
    for (const node of ownMeshes) {
      const hiddenByMotion = activeMotion.hidden.has(node.userData.role)
      const hideProp = (defaultWeaponHidden || hidePropForClip) && isDefaultWeaponMesh(node)
      node.visible = !hiddenByMotion && !hideProp
    }
  }
  function nativeShot() {
    const shot = source.motion('shot')
    const spine = sharedSkeleton.spine?.node
    // Some packs include a placeholder shot with no upper-body animation.
    if (shot && (!spine || shot.clip.tracks.some((t) => t.name === spine.name + '.quaternion')))
      return shot
    return source.motion('cover_shot') ?? shot
  }
  function play(name: string, facing: 'clip' | 'forward' = 'clip') {
    if (disposed) return
    const motion =
      (facing === 'forward' && name === 'shot' ? nativeShot() : source.motion(name)) ??
      source.motion(fallback[name]) ??
      idle

    if (!motion) return
    target =
      facing === 'forward' ? forwardYaw(rig, sharedSkeleton.head?.node, motion) : Math.PI + motion.yaw
    if (action?.getClip() === motion.clip) {
      if (activeName !== name) {
        activeName = name
        applyVisibility()
      }
      return
    }
    restorePose()
    const next = mixer.clipAction(motion.clip).reset()
    if (name === 'death' && motion !== idle) {
      next.setLoop(LoopOnce, 1)
      next.clampWhenFinished = true
    }
    if (action)
      next.crossFadeFrom(action, name === 'shot' ? 0.055 : name === 'death' ? 0.09 : 0.16, false)
    else rig.rotation.y = target
    action = next.play()
    activeMotion = motion
    activeName = name
    applyVisibility()
  }
  play('idle')
  mixer.update(0)
  rig.updateMatrixWorld(true)
  const bounds = new Box3()
  const meshBounds = new Box3()
  const meshCenter = new Vector3()
  rig.traverseVisible((node) => {
    if (!(node instanceof Mesh) || isDefaultWeaponMesh(node)) return
    meshBounds.makeEmpty().expandByObject(node, true)
    if (meshBounds.isEmpty()) return
    if (meshBounds.getCenter(meshCenter).length() > 10) return
    bounds.union(meshBounds)
  })
  let minY = bounds.isEmpty() ? 0 : bounds.min.y
  // Some idle clips park a prop far below y=0 inside a merged skin, while
  // hovering or seated idles lift above y=0 even though talk_idle stands on y=0.
  if (sharedSkeleton.leftFoot && sharedSkeleton.rightFoot) {
    const floor = Math.min(
      sharedSkeleton.leftFoot.node.matrixWorld.elements[13],
      sharedSkeleton.rightFoot.node.matrixWorld.elements[13],
    )
    if (minY < -0.25 && Math.abs(floor) < 0.4) minY = 0
    else if (minY > 0.15 && floor > 0.25) minY = 0
  }
  const scale = id === 'c392_00' ? REI_SCALE : CHARACTER_SCALE
  rig.scale.setScalar(scale)
  rig.position.y = -minY * scale
  rig.updateMatrixWorld(true)
  return {
    id,
    root,
    rig,
    sharedSkeleton,
    play,
    clips: source.clips,
    currentClip() {
      return activeName
    },
    setDefaultWeaponHidden(hidden: boolean) {
      if (disposed || defaultWeaponHidden === hidden) return
      defaultWeaponHidden = hidden
      applyVisibility()
    },
    setTimeScale(scale: number) {
      if (disposed) return
      mixer.timeScale = scale
    },
    update(
      dt: number,
      shotAge = Infinity,
      aimPitch?: number,
      riflePitch?: number,
      weaponVariantId?: string,
      shotHold?: number,
      stride?: { yaw: number; rate: number },
    ) {
      if (disposed) return
      restorePose()
      // Reverse only the locomotion action. Mixer time must advance through crossfades.
      if (action && activeName === 'run') action.timeScale = stride?.rate ?? 1
      const delta = target + (stride?.yaw ?? 0) - rig.rotation.y
      rig.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-22 * dt))
      mixer.update(dt)
      let usedWeaponPose = false
      if (weaponVariantId && hasWeaponPose(weaponVariantId)) {
        if (customWeapon === undefined) customWeapon = weaponPose(root, sharedSkeleton)
        if (customWeapon) usedWeaponPose = customWeapon.apply(weaponVariantId, aimPitch ?? 0, shotAge)
      }
      if (!usedWeaponPose) {
        const aimHold = shotHold ?? 0.24
        const fadeEnd = shotHold !== undefined ? shotHold + 0.22 : 0.45
        if (shotAge < fadeEnd && !upper && sharedSkeleton.spine) {
          const shot = nativeShot()
          if (shot) upper = movingShot(rig, sharedSkeleton, shot, ownMeshes.filter(isDefaultWeaponMesh))
        }
        upper?.apply(shotAge, dt, aimHold, fadeEnd, defaultWeaponHidden)
        if (riflePitch !== undefined) {
          if (rifle === undefined) rifle = riflePose(root, sharedSkeleton) ?? null
          rifle?.apply(riflePitch)
        }
      }
      if (aimPitch !== undefined && sharedSkeleton.head) {
        gaze ??= aimHead(root, sharedSkeleton.head.node)
        gaze.apply(aimPitch)
      }
    },
    playDance(clip: AnimationClip, elapsed = 0) {
      if (disposed) return
      restorePose()
      const next = mixer.clipAction(clip).reset()
      next.setLoop(LoopOnce, 1)
      next.time = Math.min(elapsed, clip.duration)
      next.clampWhenFinished = true
      if (action) next.crossFadeFrom(action, 0.16, false)
      action = next.play()
      // Retargeted clips carry no visibility metadata. Use the lobby outfit.
      activeMotion = { clip, yaw: 0, hidden: lobbyIdle.hidden }
      target = Math.PI
      activeName = 'dance'
      applyVisibility()
    },
    dispose() {
      if (disposed) return
      disposed = true
      root.removeFromParent()
      mixer.stopAllAction()
      mixer.uncacheRoot(rig)
      releaseSkeleton(rig)
      root.clear()
      release()
    },
  }
}

/** A grounded actor looking down +Z. Dispose when removed, including stale loads. */
export async function loadCharacter(id: string) {
  const entry = sources.get(id) ?? { data: readPack(packUrl(id)), users: 0 }
  sources.set(id, entry)
  entry.users++
  let source: Source | undefined
  function release() {
    if (--entry.users === 0) {
      sources.delete(id)
      source?.dispose()
    }
  }
  try {
    source = await entry.data
    return instantiate(id, source, release)
  } catch (error) {
    release()
    throw error
  }
}
export type Character = Awaited<ReturnType<typeof loadCharacter>>
