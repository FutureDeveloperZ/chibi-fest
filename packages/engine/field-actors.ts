import * as T from 'three'
import { type Character, loadCharacter } from '../characters'
import {
  createEquippedItem,
  type EquippedItemController,
  WeaponPropCache,
} from '../characters/equipment'
import { rifleElevation } from '../characters/rifle-pose'
import type { Match, Player, Weapon } from '../simulation/types'
import { massProduced } from '../simulation/zombies'
import { resolveWeaponVariant, type WeaponSkins } from '../viewmodel/catalog'
import { corrupted } from './corruption'
import { shadowOnly } from './lighting'

const tierColors = [0xffb13d, 0xff78ed, 0x4de0ff, 0xffb833]
const remoteFlashScale: Record<Weapon, number> = {
  HG: 0.48,
  SMG: 0.54,
  AR: 0.68,
  SG: 0.9,
  MG: 0.86,
  SR: 0.88,
  RL: 0.82,
}

function createStarGeometry() {
  const shape = new T.Shape()
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8
    const r = i % 2 ? 0.14 : i % 4 ? 0.52 : 1
    if (!i) shape.moveTo(r, 0)
    else shape.lineTo(r * Math.cos(a), r * Math.sin(a))
  }
  shape.closePath()
  return new T.ShapeGeometry(shape)
}

interface RemoteFlashState {
  lastCooldown: number
  lastAmmo: number
  age: number
  roll: number
  jitter: number
  tier: number
  weapon: Weapon
}

/** Owns character actor loading, wave-1 standby pre-warming, outfit swaps, held props and 3P gun flashes. */
export class FieldActors {
  private actors = new Map<number, Character>()
  private equipment = new Map<number, EquippedItemController>()
  private weaponCache = new WeaponPropCache({ maxRetained: 4 })
  private weaponSkins?: Partial<WeaponSkins>

  setWeaponSkins(skins?: Partial<WeaponSkins>) {
    this.weaponSkins = skins
  }
  private pending = new Set<number>()
  private outfits = new Map<number, string>()
  private standby = new Map<string, Promise<Character>>()
  private nextWarm = 0
  private restore?: () => void
  private hidden = -1
  private disposed = false

  // Shared 1-draw-call instanced muzzle flash pool for remote survivors (F1).
  private readonly flashPool = new T.InstancedMesh(
    createStarGeometry(),
    new T.MeshBasicMaterial({
      color: 0xffffff,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }),
    32,
  )
  private readonly flashStates = new Map<number, RemoteFlashState>()
  private readonly flashStamp = new T.Object3D()
  private readonly flashPos = new T.Vector3()
  private readonly flashColor = new T.Color()
  private readonly rollQuat = new T.Quaternion()
  private readonly zAxis = new T.Vector3(0, 0, 1)

  constructor(private scene: T.Scene) {
    this.flashPool.frustumCulled = false
    this.flashPool.count = 0
    this.scene.add(this.flashPool)
  }

  get(id: number) {
    return this.actors.get(id)
  }

  getEquipment(id: number) {
    return this.equipment.get(id)
  }

  muzzlePosition(id: number, out: T.Vector3): boolean {
    return this.equipment.get(id)?.getMuzzleWorldPosition(out) ?? false
  }

  /** Decode the next wave's actors during the approach, one at a time. */
  warm(s: Match, t: number) {
    if (s.mode !== 'zombies' || s.round !== 1 || t < this.nextWarm || this.standby.size >= 2) return
    const first = s.players.length
    const count = s.phase === 'break' ? 6 : s.pending
    for (let i = 0; i < Math.min(count, 2); i++) {
      const name = massProduced[(first + i + s.round) % massProduced.length]
      if (this.standby.has(name)) continue
      this.nextWarm = t + 0.7
      const task = loadCharacter(name)
      this.standby.set(name, task)
      task.catch(() => this.standby.delete(name))
      return
    }
  }

  async load(id: number, character: string, infected: boolean) {
    if (this.actors.has(id) || this.pending.has(id)) return
    this.pending.add(id)
    try {
      const ready = infected ? this.standby.get(character) : undefined
      if (ready) this.standby.delete(character)
      const actor = await (ready ?? loadCharacter(character))
      this.outfits.set(id, character)
      if (this.disposed) {
        actor.dispose()
        return
      }
      actor.root.scale.setScalar(0.82)
      this.actors.set(id, infected ? corrupted(actor, id) : actor)
      this.scene.add(actor.root)
    } finally {
      this.pending.delete(id)
    }
  }

  syncFirstPersonHidden(meId: number, fp: boolean, cam: T.Camera) {
    if ((!fp && this.hidden !== -1) || (fp && this.hidden !== meId)) {
      this.restore?.()
      this.restore = undefined
      this.hidden = -1
      const actor = this.actors.get(meId)
      if (fp && actor) {
        this.equipment.get(meId)?.sync({ weapon: null, visible: false })
        this.restore = shadowOnly(actor.root, cam)
        this.hidden = meId
      }
    }
  }

  resolve(p: Player, show: boolean, infected = p.team > 0): Character | undefined {
    let a = this.actors.get(p.id)
    if (a && this.outfits.get(p.id) !== p.character) {
      if (this.hidden === p.id) {
        this.restore?.()
        this.restore = undefined
        this.hidden = -1
      }
      this.equipment.get(p.id)?.dispose()
      this.equipment.delete(p.id)
      this.flashStates.delete(p.id)
      a.dispose()
      this.actors.delete(p.id)
      a = undefined
    }
    if (!a && show && p.hp > 0) void this.load(p.id, p.character, infected).catch(() => {})
    return a
  }

  syncEquipment(p: Player, actor: Character, visible: boolean, infected = p.team > 0) {
    if (infected) return
    let eq = this.equipment.get(p.id)
    if (!eq) {
      eq = createEquippedItem(actor, this.weaponCache)
      this.equipment.set(p.id, eq)
    }
    const variant =
      this.weaponSkins && p.maxAmmo > 0 ? resolveWeaponVariant(p.weapon, this.weaponSkins) : null
    eq.sync({
      weapon: p.maxAmmo > 0 ? p.weapon : null,
      variantId: variant && !variant.classic ? variant.id : undefined,
      upgraded: Boolean(p.upgraded),
      keepNativeIfMatch: (!variant || Boolean(variant.classic)) && p.weapon !== 'AR',
      posePistol: p.hp > 0 && !p.downed,
      visible,
    })
  }

  /** Recoil and muzzle flashes share one shot clock, including on remote snapshots. */
  private shotAge(p: Player, dt: number) {
    let state = this.flashStates.get(p.id)
    if (!state || state.weapon !== p.weapon) {
      state = {
        lastCooldown: p.cooldown,
        lastAmmo: p.ammo,
        age: 1,
        roll: 0,
        jitter: 1,
        tier: 0,
        weapon: p.weapon,
      }
      this.flashStates.set(p.id, state)
    }
    state.age += dt
    if (p.hp > 0 && (p.cooldown > state.lastCooldown + 0.001 || p.ammo < state.lastAmmo)) {
      state.age = 0
      state.roll = Math.random() * Math.PI * 2
      state.jitter = 0.85 + Math.random() * 0.3
      state.tier = Math.max(0, Math.min(3, Math.floor(p.upgraded || 0)))
    }
    state.lastCooldown = p.cooldown
    state.lastAmmo = p.ammo
    return state.age
  }

  animate(
    p: Player,
    actor: Character,
    dt: number,
    inbound: boolean,
    emoting: boolean,
    infected = p.team > 0,
  ) {
    const age = infected ? Infinity : this.shotAge(p, dt)
    const pace = Math.hypot(p.vx, p.vz)
    const walking = inbound || p.crouching || p.walking || pace < 2.6
    const moving = pace > 0.15 && p.hp > 0
    const aiming = !infected && !p.downed && !emoting && p.hp > 0 && p.maxAmmo > 0
    const equipment = this.equipment.get(p.id)
    const variant = this.weaponSkins && aiming ? resolveWeaponVariant(p.weapon, this.weaponSkins) : null
    const weaponVariantId =
      aiming && variant && !variant.classic && equipment?.mountedWeapon === p.weapon
        ? variant.id
        : undefined
    const riflePitch =
      aiming && !weaponVariantId && p.weapon === 'AR' && equipment?.mountedWeapon === 'AR'
        ? rifleElevation(age, p.pitch, p.ads, actor.root.scale)
        : undefined
    const movingSurvivor = moving && aiming
    const attacking = infected
      ? p.interacting > 0 || p.cooldown > 0.82
      : !movingSurvivor && !weaponVariantId && riflePitch === undefined && p.cooldown > 0.04
    if (!emoting)
      actor.play(p.hp <= 0 ? 'death' : attacking ? 'shot' : moving ? (walking ? 'walk' : 'run') : 'idle')
    if (!infected)
      actor.setTimeScale(
        moving && !attacking ? T.MathUtils.clamp(pace / (walking ? 2.4 : 5.6), 0.78, 1.4) : 1,
      )
    actor.update(
      dt,
      weaponVariantId ? age : movingSurvivor && riflePitch === undefined ? age : Infinity,
      aiming ? p.pitch : undefined,
      riflePitch,
      weaponVariantId,
    )
    equipment?.update(age, p.pitch, riflePitch)
  }

  /** Track third-person muzzle flashes for all visible armed actors other than the first-person eye. */
  updateRemoteFlashes(s: Match, localId: number, fp: boolean, cam: T.Camera, reduced: boolean) {
    let count = 0
    for (const p of s.players) {
      const infected = s.mode === 'zombies' && p.team > 0
      if (infected || (fp && p.id === localId)) continue
      const state = this.flashStates.get(p.id)
      if (!state) continue
      if (state.age >= 0.075 || p.hp <= 0 || count >= 32) continue
      if (!this.muzzlePosition(p.id, this.flashPos)) continue
      const strength = state.age < 0.025 ? 1 : 1 - (state.age - 0.025) / 0.05
      const size =
        remoteFlashScale[state.weapon] * state.jitter * (0.55 + 0.45 * strength) * (reduced ? 0.35 : 1)
      this.flashStamp.position.copy(this.flashPos)
      this.flashStamp.quaternion.copy(cam.quaternion)
      this.rollQuat.setFromAxisAngle(this.zAxis, state.roll)
      this.flashStamp.quaternion.multiply(this.rollQuat)
      this.flashStamp.scale.setScalar(size)
      this.flashStamp.updateMatrix()
      this.flashPool.setMatrixAt(count, this.flashStamp.matrix)
      this.flashPool.setColorAt(count, this.flashColor.setHex(tierColors[state.tier]))
      count++
    }
    this.flashPool.count = count
    this.flashPool.instanceMatrix.needsUpdate = true
    if (this.flashPool.instanceColor) this.flashPool.instanceColor.needsUpdate = true
  }

  dispose() {
    this.disposed = true
    this.standby.forEach(
      (task) =>
        void task.then(
          (actor) => actor.dispose(),
          () => {},
        ),
    )
    this.standby.clear()
    this.restore?.()
    this.equipment.forEach((e) => e.dispose())
    this.equipment.clear()
    this.weaponCache.dispose()
    this.actors.forEach((a) => a.dispose())
    this.actors.clear()
    this.flashStates.clear()
  }
}
