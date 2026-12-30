import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { Weapon } from '../simulation/types'
import { artwork, resolveWeaponVariant } from '../viewmodel'
import { bladeGrip } from '../viewmodel/blade'
import { bladePose } from './blade-pose'
import type { Character } from './index'
import { pistolPose } from './pistol-pose'
import { applyWeaponMount, getWeaponMountFrame, hasWeaponPose } from './weapon-pose'

export interface WeaponPlacement {
  /** Character-normalized scale (character height = 2.0 in actor.root space). */
  scale: number
  /** Grip point in normalized viewmodel GLB local space (-Z muzzle, +Y up). */
  grip: readonly [number, number, number]
}

/**
 * Character-normalized scale and grip coordinates for the viewmodel GLBs
 * (each GLB spans Z in [-0.5, +0.5] with muzzle at -Z and top at +Y).
 * Anchoring `grip` directly to Bip001 R Hand guarantees the weapon sits in the
 * character's hand across all 396 humanoid outfits regardless of rig scale or
 * parked/unsuitable Prop1 sockets.
 */
export const WEAPON_PLACEMENTS: Record<Weapon, WeaponPlacement> = {
  HG: { scale: 0.55, grip: [0, -0.12, 0.27] },
  AR: { scale: 0.98, grip: [0, -0.07, 0.22] },
  SG: { scale: 1.08, grip: [0, -0.08, 0.18] },
  RL: { scale: 1.24, grip: [0, -0.09, 0.2] },
  SR: { scale: 1.28, grip: [0, -0.07, 0.22] },
  SMG: { scale: 0.72, grip: [0, -0.07, 0.22] },
  MG: { scale: 1.38, grip: [0, -0.04, 0.18] },
  BLADE: { scale: 1.6, grip: bladeGrip },
}

const NORMAL_TINT = 0xffffff
const UPGRADED_TINT = 0xf698ff

export type WeaponLoader = (weapon: Weapon, variantId?: string) => Promise<T.Group>

function disposeSourceScene(root: T.Object3D) {
  const textures = new Set<T.Texture>()
  root.traverse((node) => {
    if (!(node instanceof T.Mesh)) return
    node.geometry.dispose()
    for (const mat of [node.material].flat()) {
      for (const value of Object.values(mat)) {
        if (value instanceof T.Texture) textures.add(value)
      }
      mat.dispose()
    }
  })
  for (const tex of textures) {
    tex.dispose()
    const img = tex.image as { close?: () => void } | undefined
    img?.close?.()
  }
}

interface CacheEntry {
  data: Promise<T.Group>
  scene?: T.Group
  users: number
  lastUsed: number
  disposed: boolean
}

export interface AcquiredWeapon {
  scene: T.Group
  release: () => void
}

export interface WeaponPropCacheOptions {
  loadFn?: WeaponLoader
  /** Keep up to N recently released weapon templates warm until cache.dispose(). Default 0. */
  maxRetained?: number
}

/** Reference-counted cache of weapon GLB source scenes. Never mutates shared assets. */
export class WeaponPropCache {
  private entries = new Map<string, CacheEntry>()
  private gltf?: GLTFLoader
  private readonly loadFn?: WeaponLoader
  private readonly maxRetained: number
  private clock = 0
  private disposed = false

  constructor(options?: WeaponLoader | WeaponPropCacheOptions) {
    if (typeof options === 'function') {
      this.loadFn = options
      this.maxRetained = 0
    } else {
      this.loadFn = options?.loadFn
      this.maxRetained = Math.max(0, options?.maxRetained ?? 0)
    }
  }

  private cacheKey(weapon: Weapon, variantId?: string) {
    return variantId ?? weapon
  }

  private loadWeapon(weapon: Weapon, variantId?: string): Promise<T.Group> {
    if (this.loadFn) return this.loadFn(weapon, variantId)
    this.gltf ??= new GLTFLoader()
    const url = resolveWeaponVariant(weapon, { [weapon]: variantId }).modelUrl
    return this.gltf.loadAsync(url).then((res) => res.scene)
  }

  /** Synchronously acquire if already loaded, otherwise return null. */
  acquireSync(weapon: Weapon, variantId?: string): AcquiredWeapon | null {
    if (this.disposed) return null
    const key = this.cacheKey(weapon, variantId)
    const entry = this.entries.get(key)
    if (!entry?.scene) return null
    entry.users++
    entry.lastUsed = ++this.clock
    let released = false
    return {
      scene: entry.scene,
      release: () => {
        if (released) return
        released = true
        this.releaseEntry(key, entry)
      },
    }
  }

  async acquire(weapon: Weapon, variantId?: string): Promise<AcquiredWeapon> {
    if (this.disposed) throw Error('WeaponPropCache disposed')
    const sync = this.acquireSync(weapon, variantId)
    if (sync) return sync

    const key = this.cacheKey(weapon, variantId)
    let entry = this.entries.get(key)
    if (!entry) {
      const created: CacheEntry = {
        data: this.loadWeapon(weapon, variantId).then((scene) => {
          if (this.disposed || created.disposed) {
            disposeSourceScene(scene)
            throw Error('WeaponPropCache disposed')
          }
          created.scene = scene
          return scene
        }),
        users: 0,
        lastUsed: ++this.clock,
        disposed: false,
      }
      entry = created
      this.entries.set(key, entry)
    }
    entry.users++
    entry.lastUsed = ++this.clock
    let released = false
    const release = () => {
      if (released) return
      released = true
      this.releaseEntry(key, entry!)
    }
    try {
      const scene = await entry.data
      return { scene, release }
    } catch (err) {
      release()
      throw err
    }
  }

  private evictEntry(key: string, entry: CacheEntry) {
    entry.disposed = true
    if (this.entries.get(key) === entry) this.entries.delete(key)
    if (entry.scene) {
      disposeSourceScene(entry.scene)
      entry.scene = undefined
    }
  }

  private trimRetained() {
    if (this.maxRetained <= 0) return
    const idle: [string, CacheEntry][] = []
    for (const pair of this.entries) {
      if (pair[1].users <= 0 && pair[1].scene) idle.push(pair)
    }
    if (idle.length <= this.maxRetained) return
    idle.sort((a, b) => a[1].lastUsed - b[1].lastUsed)
    const excess = idle.length - this.maxRetained
    for (let i = 0; i < excess; i++) {
      this.evictEntry(idle[i][0], idle[i][1])
    }
  }

  private releaseEntry(key: string, entry: CacheEntry) {
    entry.users--
    if (entry.users <= 0) {
      entry.users = 0
      entry.lastUsed = ++this.clock
      if (this.disposed || this.maxRetained === 0 || !entry.scene) {
        this.evictEntry(key, entry)
      } else {
        this.trimRetained()
      }
    }
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    for (const [key, entry] of [...this.entries]) {
      this.evictEntry(key, entry)
    }
    this.entries.clear()
  }

  size() {
    return this.entries.size
  }

  users(weapon: Weapon, variantId?: string) {
    return this.entries.get(this.cacheKey(weapon, variantId))?.users ?? 0
  }
}

const defaultCache = new WeaponPropCache()

export function getWeaponPropCache() {
  return defaultCache
}

interface MountedProp {
  weapon: Weapon
  variantId?: string
  spineMounted: boolean
  group: T.Group
  kick: T.Group
  /** Barrel mouth in `kick` space. Only set for spine-mounted variants. */
  muzzle: T.Vector3
  materials: T.Material[]
  upgraded: boolean
  setUpgraded(upgraded: boolean): void
  setBodyScale(scale: number): void
  dispose(): void
}

function instantiateWeaponProp(
  weapon: Weapon,
  acquired: AcquiredWeapon,
  upgraded: boolean,
  variantId?: string,
  spineMounted = false,
): MountedProp {
  const wrapper = new T.Group()
  wrapper.name = 'equipped_weapon_' + (variantId ?? weapon)
  const kick = new T.Group()
  const clone = acquired.scene.clone(true)
  const materials: T.Material[] = []

  clone.traverse((node) => {
    if (!(node instanceof T.Mesh)) return
    node.castShadow = true
    node.receiveShadow = false
    const cloned = Array.isArray(node.material)
      ? node.material.map((m) => {
          const c = m.clone()
          materials.push(c)
          return c
        })
      : (() => {
          const c = node.material.clone()
          materials.push(c)
          return c
        })()
    node.material = cloned
  })

  // Position the weapon in mount space (-Z forward, +Y up, +X right).
  // Spine-mounted weapon-owned poses normalize the GLB to length 1.0 centered at origin;
  // hand-anchored fallback seats the pistol grip directly at the mount origin.
  const placement = WEAPON_PLACEMENTS[weapon]
  const muzzle = new T.Vector3()
  let currentBodyScale = 0
  function setBodyScale(bodyScale: number) {
    if (spineMounted) {
      if (currentBodyScale !== 0) return
      currentBodyScale = 1
      const bb = new T.Box3().setFromObject(clone)
      const size = bb.getSize(new T.Vector3())
      const center = bb.getCenter(new T.Vector3())
      const s = size.z > 1e-4 ? 1 / size.z : 1
      clone.scale.setScalar(s)
      clone.position.copy(center).multiplyScalar(-s)
      const bore = variantId && resolveWeaponVariant(weapon, { [weapon]: variantId }).muzzle
      if (bore) muzzle.set((bore[0] - center.x) * s, (bore[1] - center.y) * s, -0.5)
      else muzzle.set(0, 0.03, -0.5)
      return
    }
    if (Math.abs(currentBodyScale - bodyScale) < 1e-4) return
    currentBodyScale = bodyScale
    const s = placement.scale * bodyScale
    clone.scale.setScalar(s)
    clone.position.set(-placement.grip[0] * s, -placement.grip[1] * s, -placement.grip[2] * s)
  }
  setBodyScale(1)

  kick.add(clone)
  wrapper.add(kick)

  let currentUpgraded = !upgraded
  function setUpgraded(next: boolean) {
    if (currentUpgraded === next) return
    currentUpgraded = next
    const hex = next ? UPGRADED_TINT : NORMAL_TINT
    for (const mat of materials) {
      if (mat instanceof T.MeshBasicMaterial || mat instanceof T.MeshStandardMaterial) {
        mat.color.setHex(hex)
      }
    }
  }
  setUpgraded(upgraded)

  let disposed = false
  return {
    weapon,
    variantId,
    spineMounted,
    group: wrapper,
    kick,
    muzzle,
    materials,
    get upgraded() {
      return currentUpgraded
    },
    setUpgraded,
    setBodyScale,
    dispose() {
      if (disposed) return
      disposed = true
      wrapper.removeFromParent()
      for (const mat of materials) mat.dispose()
      materials.length = 0
      acquired.release()
    },
  }
}

function findNode(root: T.Object3D, exact: string): T.Object3D | null {
  let found: T.Object3D | null = null
  root.traverse((node) => {
    if (found) return
    const rawName = typeof node.userData?.name === 'string' ? node.userData.name : node.name
    if (rawName === exact || node.name === exact) found = node
  })
  return found
}

interface Anchor {
  kind: 'hands' | 'forearm' | 'root'
  mount: T.Group
  parent: T.Object3D
  bodyScale: number
  update(oneHanded?: boolean, pitch?: number): void
}

// Reusable scratch objects for zero per-frame allocations during anchor updates.
const _rootInv = new T.Matrix4()
const _nodeMat = new T.Matrix4()
const _basis = new T.Matrix4()
const _rPos = new T.Vector3()
const _lPos = new T.Vector3()
const _headPos = new T.Vector3()
const _pelvisPos = new T.Vector3()
const _pPos = new T.Vector3()
const _pScl = new T.Vector3()
const _pQuat = new T.Quaternion()
const _pFwd = new T.Vector3()
const _pUp = new T.Vector3()
const _span = new T.Vector3()
const _fwd = new T.Vector3()
const _upRef = new T.Vector3()
const _right = new T.Vector3()
const _up = new T.Vector3()
const _back = new T.Vector3()
const _worldUp = new T.Vector3(0, 1, 0)
const _readyFwd = new T.Vector3(0.14, 0.04, 0.99).normalize()

const NOMINAL_TORSO_HEIGHT = 0.62

function finiteVec(v: T.Vector3) {
  return Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z)
}

function clamp(v: number, lo: number, hi: number) {
  return v < lo ? lo : v > hi ? hi : v
}

function setMountBasis(mount: T.Group, fwd: T.Vector3, upRef: T.Vector3) {
  _right.crossVectors(fwd, upRef)
  if (_right.lengthSq() < 1e-5) {
    _right.set(1, 0, 0)
  } else {
    _right.normalize()
  }
  _up.crossVectors(_right, fwd).normalize()
  _back.copy(fwd).negate()
  _basis.makeBasis(_right, _up, _back)
  mount.quaternion.setFromRotationMatrix(_basis)
}

function measureBodyScale(actor: Character, head: T.Object3D | null, pelvis: T.Object3D | null) {
  if (!head || !pelvis) return 1
  actor.root.updateMatrixWorld(true)
  _rootInv.copy(actor.root.matrixWorld).invert()
  head.getWorldPosition(_headPos).applyMatrix4(_rootInv)
  pelvis.getWorldPosition(_pelvisPos).applyMatrix4(_rootInv)
  if (!finiteVec(_headPos) || !finiteVec(_pelvisPos)) return 1
  const torso = _headPos.distanceTo(_pelvisPos)
  if (!(torso > 0.05)) return 1
  return clamp(torso / NOMINAL_TORSO_HEIGHT, 0.35, 1.25)
}

function createAnchor(actor: Character): Anchor {
  const mount = new T.Group()
  mount.name = 'equipped_weapon_mount'

  const rHand = findNode(actor.rig, 'Bip001 R Hand')
  const lHand = findNode(actor.rig, 'Bip001 L Hand')
  const prop1 = findNode(actor.rig, 'Bip001 Prop1')
  const head = findNode(actor.rig, 'Bip001 Head')
  const pelvis = findNode(actor.rig, 'Bip001 Pelvis')
  const spine = findNode(actor.rig, 'Bip001 Spine1') ?? pelvis
  const bodyScale = measureBodyScale(actor, head, pelvis)

  if (rHand) {
    return {
      kind: 'hands',
      mount,
      parent: actor.root,
      bodyScale,
      update(oneHanded, pitch) {
        if (!mount.parent) return
        actor.root.updateMatrixWorld(true)
        _rootInv.copy(actor.root.matrixWorld).invert()

        rHand.getWorldPosition(_rPos).applyMatrix4(_rootInv)
        if (!finiteVec(_rPos)) return
        mount.position.copy(_rPos)
        if (oneHanded || pitch !== undefined) {
          _fwd.set(0, Math.sin(pitch ?? 0), Math.cos(pitch ?? 0))
          if (oneHanded && pitch !== undefined) mount.position.addScaledVector(_fwd, 0.075 * bodyScale)
          setMountBasis(mount, _fwd, _worldUp)
          return
        }

        let hasLHand = false
        let handDist = 0
        if (lHand) {
          lHand.getWorldPosition(_lPos).applyMatrix4(_rootInv)
          if (finiteVec(_lPos)) {
            hasLHand = true
            _span.subVectors(_lPos, _rPos)
            handDist = _span.length()
          }
        }

        let torsoZ = 0
        if (spine) {
          spine.getWorldPosition(_pelvisPos).applyMatrix4(_rootInv)
          if (finiteVec(_pelvisPos)) torsoZ = _pelvisPos.z
        }

        // 1. Prefer Bip001 Prop1 orientation ONLY when Prop1 is physically near the hands
        //    and oriented like a held weapon (not parked 1-20m away, underground, or hanging).
        let oriented = false
        if (prop1) {
          _nodeMat.multiplyMatrices(_rootInv, prop1.matrixWorld)
          _nodeMat.decompose(_pPos, _pQuat, _pScl)
          if (finiteVec(_pPos)) {
            _pFwd.set(0, 1, 0).applyQuaternion(_pQuat).normalize()
            _pUp.set(0, 0, 1).applyQuaternion(_pQuat).normalize()
            const nearR = _pPos.distanceTo(_rPos) < 0.52 * bodyScale
            const nearL = !hasLHand || _pPos.distanceTo(_lPos) < 0.62 * bodyScale
            const upright = _pUp.y > 0.25
            const level = Math.abs(_pFwd.y) < 0.72 && _pFwd.z > -0.22
            let alignsWithHands = true
            if (hasLHand && handDist > 0.14 * bodyScale) {
              alignsWithHands = _pFwd.dot(_span) / handDist > 0.45
            }
            if (nearR && nearL && upright && level && alignsWithHands) {
              _fwd.copy(_pFwd)
              _upRef.copy(_pUp)
              oriented = true
            }
          }
        }

        // 2. Fallback to two-handed (R Hand -> L Hand) vector ONLY when both hands are
        //    actually positioned forward of the torso in a two-handed carry span.
        if (
          !oriented &&
          hasLHand &&
          handDist >= 0.16 * bodyScale &&
          handDist <= 0.78 * bodyScale &&
          (_rPos.z > torsoZ + 0.08 * bodyScale || _lPos.z > torsoZ + 0.1 * bodyScale)
        ) {
          _fwd.copy(_span).divideScalar(handDist)
          if (Math.abs(_fwd.y) < 0.65 && _fwd.z > -0.15) {
            if (_fwd.z < 0.18) {
              _fwd.z = 0.18
              _fwd.normalize()
            }
            _upRef.copy(_worldUp)
            oriented = true
          }
        }

        // 3. Final stable ready-forward fallback (for relaxed arms-at-sides / waving / sword poses).
        if (!oriented) {
          _fwd.copy(_readyFwd)
          _upRef.copy(_worldUp)
        }

        setMountBasis(mount, _fwd, _upRef)
      },
    }
  }

  // Handless rig fallback (e.g. c993_00 mech with Bip001 R Forearm001 / socket_rifle).
  const forearm = findNode(actor.rig, 'Bip001 R Forearm001') ?? findNode(actor.rig, 'Bip001 R Forearm')
  const socket = findNode(actor.rig, 'socket_rifle')
  const refNode = forearm ?? socket?.parent ?? null
  if (refNode) {
    return {
      kind: 'forearm',
      mount,
      parent: actor.root,
      bodyScale,
      update(_oneHanded, pitch) {
        if (!mount.parent) return
        actor.root.updateMatrixWorld(true)
        _rootInv.copy(actor.root.matrixWorld).invert()
        refNode.getWorldPosition(_rPos).applyMatrix4(_rootInv)
        if (!finiteVec(_rPos)) return
        mount.position.copy(_rPos)
        if (pitch !== undefined) {
          setMountBasis(mount, _fwd.set(0, Math.sin(pitch), Math.cos(pitch)), _worldUp)
          return
        }
        let oriented = false
        if (socket && socket !== refNode) {
          socket.getWorldPosition(_lPos).applyMatrix4(_rootInv)
          if (finiteVec(_lPos)) {
            _span.subVectors(_lPos, _rPos)
            const len = _span.length()
            if (len > 0.05 && len < 1.5) {
              _fwd.copy(_span).divideScalar(len)
              if (Math.abs(_fwd.y) < 0.8 && _fwd.z > -0.3) {
                _upRef.copy(_worldUp)
                oriented = true
              }
            }
          }
        }
        if (!oriented) {
          _fwd.set(0, 0, 1)
          _upRef.copy(_worldUp)
        }
        setMountBasis(mount, _fwd, _upRef)
      },
    }
  }

  // Last-resort fallback if a custom rig has neither hands nor forearm/socket.
  return {
    kind: 'root',
    mount,
    parent: actor.root,
    bodyScale: 1,
    update() {
      if (!mount.parent) return
      mount.position.set(-0.22, 0.9, 0.25)
      setMountBasis(mount, _readyFwd, _worldUp)
    },
  }
}

export interface EquippedItemState {
  weapon: Weapon | null
  upgraded?: boolean
  posePistol?: boolean
  /** False hides and detaches the 3P prop (e.g. for local first-person camera / shadowOnly). */
  visible?: boolean
  /** Optional custom weapon variant ID (e.g. 'rl_laplace', 'ar_rapi') for variant mesh & spine mount. */
  variantId?: string
  /**
   * When true, if the character's native model already matches the unupgraded weapon
   * (e.g. Rapi c010_00 holding unupgraded AR), display the native default mesh instead of
   * mounting an extra GLB. When false, the native mesh never shows, including while a GLB
   * loads, after a failed load and while the prop is not visible.
   */
  keepNativeIfMatch?: boolean
}

export interface EquippedItemController {
  sync(state: EquippedItemState): void
  update(shotAge?: number, aimPitch?: number, riflePitch?: number): void
  getMuzzleWorldPosition(out: T.Vector3): boolean
  reset(): void
  dispose(): void
  readonly mountedWeapon: Weapon | null
  readonly desiredWeapon: Weapon | null
  readonly defaultHidden: boolean
}

export function isNativeWeaponMatch(characterId: string, weapon: Weapon, upgraded: boolean) {
  return weapon !== 'HG' && !upgraded && artwork[weapon] === characterId
}

/**
 * Manages the visual equipped game item on a remote chibi avatar.
 * Handles bidirectional switches, same-slot replacement, upgrade tinting,
 * async load races/cancellation, match reset, and full resource cleanup.
 */
export function createEquippedItem(
  actor: Character,
  cache: WeaponPropCache = defaultCache,
): EquippedItemController {
  const anchor = createAnchor(actor)
  const spineNode = actor.sharedSkeleton.spine?.node ?? null
  const spineMount = new T.Group()
  spineMount.name = 'weapon_spine_mount'
  const offhandMount = new T.Group()
  offhandMount.name = 'weapon_offhand_mount'
  let offhand: T.Object3D | null = null
  const arms = pistolPose(actor)
  let sword: ReturnType<typeof bladePose> | null | undefined
  let posePistol = true
  let mounted: MountedProp | null = null
  let desiredWeapon: Weapon | null = null
  let desiredUpgraded = false
  let desiredVisible = true
  let allowNative = true
  let loadingKey: string | null = null
  let failedKey: string | null = null
  let defaultHidden = false
  let requestId = 0
  let disposed = false

  function setDefaultHidden(hidden: boolean) {
    if (defaultHidden === hidden) return
    defaultHidden = hidden
    actor.setDefaultWeaponHidden(hidden)
  }

  function unmountProp() {
    // Clones share the mounted prop's geometry and materials, so detaching is enough.
    offhand = null
    offhandMount.clear()
    offhandMount.removeFromParent()
    if (mounted) {
      mounted.dispose()
      mounted = null
    }
    if (anchor.mount.parent) {
      anchor.mount.removeFromParent()
    }
    if (spineMount.parent) {
      spineMount.removeFromParent()
    }
  }

  function applySpineTransform(variantId: string, shotAge = Infinity) {
    if (!mounted || !applyWeaponMount(variantId, shotAge, spineMount, offhandMount)) return
    const kickDur = mounted.weapon === 'RL' ? 0.18 : 0.09
    mounted.kick.position.z =
      shotAge < kickDur
        ? Math.sin((1 - shotAge / kickDur) * Math.PI * 0.5) * (mounted.weapon === 'RL' ? 0.09 : 0.035)
        : 0
    if (offhand) offhand.position.z = mounted.kick.position.z
  }

  function mountAcquired(weapon: Weapon, acquired: AcquiredWeapon, variantId?: string) {
    unmountProp()
    const useSpine = Boolean(spineNode && variantId && hasWeaponPose(variantId))
    mounted = instantiateWeaponProp(weapon, acquired, desiredUpgraded, variantId, useSpine)
    if (useSpine && spineNode && variantId) {
      if (!spineMount.parent) spineNode.add(spineMount)
      spineMount.add(mounted.group)
      if (getWeaponMountFrame(variantId)?.offhand) {
        offhand = mounted.kick.clone(true)
        offhandMount.add(offhand)
        spineNode.add(offhandMount)
      }
      applySpineTransform(variantId)
    } else {
      if (!anchor.mount.parent) anchor.parent.add(anchor.mount)
      mounted.setBodyScale(anchor.bodyScale)
      anchor.mount.add(mounted.group)
      anchor.update(weapon === 'HG')
    }
    setDefaultHidden(true)
  }

  function sync(state: EquippedItemState) {
    if (disposed) return
    arms?.restore()
    sword?.restore()
    posePistol = state.posePistol ?? true
    const weapon = state.weapon
    const variantId = state.variantId
    const upgraded = Boolean(state.upgraded)
    const visible = state.visible ?? true
    const keepNative = state.keepNativeIfMatch ?? true

    desiredWeapon = weapon
    desiredUpgraded = upgraded
    desiredVisible = visible
    allowNative = keepNative

    if (!visible) {
      requestId++
      loadingKey = null
      failedKey = null
      unmountProp()
      setDefaultHidden(!keepNative)
      return
    }

    if (!weapon || (keepNative && isNativeWeaponMatch(actor.id, weapon, upgraded))) {
      requestId++
      loadingKey = null
      failedKey = null
      unmountProp()
      setDefaultHidden(!keepNative)
      return
    }

    if (!keepNative) setDefaultHidden(true)
    const reqKey = variantId ?? weapon
    if (failedKey !== null && failedKey !== reqKey) {
      failedKey = null
    }

    // Replacement prop is needed.
    if (mounted && mounted.weapon === weapon && mounted.variantId === variantId) {
      // Cancel any superseded pending load if we switched back to the mounted weapon.
      if (loadingKey !== null) {
        requestId++
        loadingKey = null
      }
      mounted.setUpgraded(upgraded)
      setDefaultHidden(true)
      return
    }

    if (loadingKey === reqKey || failedKey === reqKey) {
      // Already loading this exact weapon, or it failed and should not retry every frame.
      return
    }

    // Fast synchronous path if already resident in cache.
    const syncHandle = cache.acquireSync(weapon, variantId)
    if (syncHandle) {
      requestId++
      loadingKey = null
      mountAcquired(weapon, syncHandle, variantId)
      return
    }

    const myRequest = ++requestId
    loadingKey = reqKey
    void cache
      .acquire(weapon, variantId)
      .then((handle) => {
        if (disposed || myRequest !== requestId || !desiredVisible) {
          handle.release()
          return
        }
        loadingKey = null
        failedKey = null
        mountAcquired(weapon, handle, variantId)
      })
      .catch(() => {
        if (disposed || myRequest !== requestId) return
        loadingKey = null
        failedKey = reqKey
        // Avoid leaving a wrong stale prop attached if replacement failed.
        unmountProp()
        setDefaultHidden(!allowNative)
      })
  }

  return {
    sync,
    update(shotAge = Infinity, aimPitch = 0, riflePitch?: number) {
      if (disposed || !mounted || !desiredVisible) return
      if (mounted.spineMounted && mounted.variantId) {
        applySpineTransform(mounted.variantId, shotAge)
        return
      }
      if (mounted.weapon === 'BLADE' && desiredWeapon === 'BLADE' && posePistol) {
        if (sword === undefined) sword = bladePose(actor) ?? null
        if (sword) {
          sword.apply(shotAge, aimPitch)
          anchor.update(true)
          setMountBasis(anchor.mount, sword.tip, sword.edge)
          return
        }
      }
      const pistol = mounted.weapon === 'HG'
      const pitch =
        pistol && posePistol && desiredWeapon === 'HG' ? arms?.apply(shotAge, aimPitch) : undefined
      anchor.update(pistol, mounted.weapon === 'AR' ? riflePitch : pitch)
    },
    getMuzzleWorldPosition(out: T.Vector3) {
      if (disposed || !mounted || !desiredVisible) return false
      if (mounted.spineMounted) {
        if (!spineMount.parent) return false
        mounted.kick.updateWorldMatrix(true, false)
        out.copy(mounted.muzzle).applyMatrix4(mounted.kick.matrixWorld)
        return true
      }
      if (!anchor.mount.parent) return false
      anchor.mount.updateWorldMatrix(true, false)
      if (mounted.weapon === 'HG') {
        // Soline's barrel center in normalized GLB coordinates, relative to the grip.
        const { scale, grip } = WEAPON_PLACEMENTS.HG
        out.set(-0.022, 0.126 - grip[1], -0.5 - grip[2]).multiplyScalar(scale * anchor.bodyScale)
      } else if (mounted.weapon === 'AR') {
        // Rapi's barrel center, in the same normalized viewmodel space.
        const { scale, grip } = WEAPON_PLACEMENTS.AR
        out.set(0, 0.05724 - grip[1], -0.5 - grip[2]).multiplyScalar(scale * anchor.bodyScale)
      } else out.set(0, 0.07, -0.5)
      out.applyMatrix4(anchor.mount.matrixWorld)
      return true
    },
    reset() {
      sync({ weapon: null, upgraded: false, visible: true })
    },
    dispose() {
      if (disposed) return
      disposed = true
      arms?.restore()
      sword?.restore()
      requestId++
      loadingKey = null
      failedKey = null
      unmountProp()
      setDefaultHidden(false)
    },
    get mountedWeapon() {
      return mounted?.weapon ?? null
    },
    get desiredWeapon() {
      return desiredWeapon
    },
    get defaultHidden() {
      return defaultHidden
    },
  }
}
