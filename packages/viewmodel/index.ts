import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { Player, Weapon } from '../simulation/types'
import { gunBash, weapons } from '../simulation/weapons'
import { BladeView } from './blade'
import { resolveWeaponVariant, viewScale, type WeaponSkins, type WeaponVariant } from './catalog'

export * from './catalog'

/** Characters whose own rig already carries the class weapon. */
export const artwork: Record<Weapon, string> = {
  HG: 'c071_00',
  AR: 'c010_00',
  SG: 'c011_00',
  RL: 'c012_00',
  SR: 'c020_00',
  SMG: 'c022_00',
  MG: 'c072_00',
  BLADE: 'c472_00',
}

function free(model: T.Object3D) {
  model.traverse((node) => {
    if (!(node instanceof T.Mesh)) return
    node.geometry.dispose()
    for (const material of [node.material].flat()) {
      material.map?.image?.close?.()
      material.map?.dispose()
      material.dispose()
    }
  })
}

const flashScale: Record<Weapon, number> = {
  HG: 0.72,
  SMG: 0.78,
  AR: 1,
  SG: 1.38,
  MG: 1.32,
  SR: 1.35,
  RL: 1.25,
  BLADE: 0,
}

/** Reload motion per class: how far the gun sinks and tips, and how many hand beats it takes. */
const reloads: Record<Weapon, { drop: number; pitch: number; roll: number; beats: number }> = {
  HG: { drop: 0.11, pitch: 0.38, roll: 0.5, beats: 1 },
  SMG: { drop: 0.1, pitch: 0.26, roll: 0.72, beats: 2 },
  AR: { drop: 0.15, pitch: 0.29, roll: 0.89, beats: 2 },
  SG: { drop: 0.1, pitch: 0.18, roll: 1.05, beats: 4 },
  MG: { drop: 0.17, pitch: 0.14, roll: 0.45, beats: 3 },
  SR: { drop: 0.13, pitch: 0.2, roll: 0.62, beats: 2 },
  RL: { drop: 0.14, pitch: 0.36, roll: 0.3, beats: 1 },
  BLADE: { drop: 0.06, pitch: 0.12, roll: 0.35, beats: 2 },
}

function glint() {
  const shape = new T.Shape()
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8
    const r = i % 2 ? 0.022 : i % 4 ? 0.082 : 0.165
    if (!i) shape.moveTo(r, 0)
    else shape.lineTo(r * Math.cos(a), r * Math.sin(a))
  }
  shape.closePath()
  const mat = new T.MeshBasicMaterial({
    color: 0xffec74,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  })
  const mesh = new T.Mesh(new T.ShapeGeometry(shape), mat)
  const center = new T.Mesh(
    new T.OctahedronGeometry(0.044),
    new T.MeshBasicMaterial({
      color: 0xfffafa,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }),
  )
  // Forward gas plume stretched along -Z (barrel direction).
  const gasGeo = new T.PlaneGeometry(0.11, 0.34)
  gasGeo.rotateX(Math.PI / 2)
  gasGeo.translate(0, 0, -0.17)
  const gasA = new T.Mesh(gasGeo, mat)
  const gasB = new T.Mesh(gasGeo.clone(), mat)
  gasB.rotation.z = Math.PI / 2
  mesh.add(center, gasA, gasB)
  return mesh
}

/** Cosmetic overlay. Receives game state only, with no input or simulation ownership. */
export class Viewmodel {
  private scene = new T.Scene()
  private camera = new T.PerspectiveCamera(51, 16 / 9, 0.02, 4)
  private pivot = new T.Group()
  private flash = glint()
  private blade = new BladeView()
  private loader = new GLTFLoader()
  private assets = new Map<string, T.Group>()
  private pending = new Map<string, Promise<void>>()
  private skins?: Partial<WeaponSkins>
  private current?: string
  private activeVariant?: WeaponVariant
  private active?: T.Group
  private live = true
  private disposed = false
  private time = 0
  private cycle = 0
  private focus = 0
  private sprint = 0
  private ease = 1
  private impulse = 0
  private flashAge = 1
  private flashHold = 0.03
  private flashFade = 0.05
  private flashPeak = 1
  private flashRoll = 0
  private flashJitter = 1
  private lastCooldown = 0
  private lastAmmo = 0
  private duration = 0
  private size = new T.Vector2()
  private x = 0
  private adsX = 0
  private turn = 0
  private tinted?: number
  constructor() {
    this.scene.add(this.pivot)
    this.pivot.add(this.flash, this.blade.group)
    this.flash.visible = false
  }
  setSkins(skins?: Partial<WeaponSkins>) {
    this.skins = skins
  }
  private show(variant: WeaponVariant) {
    const cached = this.assets.get(variant.id)
    this.active?.removeFromParent()
    this.active = cached
    this.activeVariant = variant
    this.tinted = undefined
    if (cached) {
      if (variant.weapon === 'BLADE') this.blade.hold(cached, viewScale(variant))
      else this.pivot.add(cached)
      this.ease = 1
      return
    }
    return this.prepare(variant.weapon)
  }
  prepare(key: Weapon) {
    const variant = resolveWeaponVariant(key, this.skins)
    if (this.assets.has(variant.id)) return
    const existing = this.pending.get(variant.id)
    if (existing) return existing
    const task = this.loader
      .loadAsync(variant.modelUrl)
      .then(({ scene }) => {
        if (this.disposed) {
          free(scene)
          return
        }

        scene.scale.setScalar(viewScale(variant))
        this.assets.set(variant.id, scene)
        if (this.current === variant.id) this.show(variant)
      })
      .catch(() => console.warn('Viewmodel artwork unavailable:', variant.id))
      .finally(() => this.pending.delete(variant.id))
    this.pending.set(variant.id, task)
    return task
  }
  triggerShot(weapon: Weapon, _upgraded: number, motion: boolean, reducedFlashes = false) {
    this.impulse = motion ? weapons[weapon].flash.kick : 0
    this.flashAge = 0
    if (weapon === 'BLADE') this.blade.swing()
    this.flashHold = weapon === 'SR' ? 0.025 : 0.03
    this.flashFade = weapon === 'SR' ? 0.04 : 0.05
    this.flashPeak = reducedFlashes ? 0.12 : motion ? 1 : 0.32
    this.flashRoll = Math.random() * Math.PI * 2
    this.flashJitter = 0.85 + Math.random() * 0.3
  }
  update(p: Player, dt: number, motion: boolean, bob = true, reducedFlashes = false, autoFlash = true) {
    if (this.disposed) return
    this.live = p.hp > 0 && p.maxAmmo > 0 && p.height <= 0
    if (!this.live) {
      this.lastCooldown = p.cooldown
      this.lastAmmo = p.ammo
      return
    }
    const variant = resolveWeaponVariant(p.weapon, this.skins)
    if (this.current !== variant.id) {
      this.current = variant.id
      this.show(variant)
      this.lastCooldown = p.cooldown
      this.lastAmmo = p.ammo
      this.impulse = this.duration = 0
      this.flashAge = 1
    }
    const t = Math.max(0, Math.min(dt, 0.1))
    this.time += t
    const move = Math.min(1, Math.hypot(p.vx, p.vz) / 5.6)
    this.cycle += t * (7 + move * (p.sprinting ? 8 : 4))
    this.focus += ((p.ads && !p.reload ? 1 : 0) - this.focus) * (1 - Math.exp(-20 * t))
    this.sprint += ((p.sprinting && !p.ads && !p.reload ? 1 : 0) - this.sprint) * (1 - Math.exp(-14 * t))
    this.ease = motion ? this.ease * Math.exp(-12 * t) : 0
    this.impulse = motion ? this.impulse * Math.exp(-23 * t) : 0
    this.flashAge += t
    if (autoFlash && (p.cooldown > this.lastCooldown + 0.001 || p.ammo < this.lastAmmo)) {
      this.triggerShot(p.weapon, p.upgraded, motion, reducedFlashes)
    }
    this.blade.update(t, p.weapon === 'BLADE', motion, reducedFlashes)
    const sparkle =
      this.flashAge < this.flashHold
        ? this.flashPeak
        : this.flashAge < this.flashHold + this.flashFade
          ? this.flashPeak * (1 - (this.flashAge - this.flashHold) / this.flashFade)
          : 0
    this.lastCooldown = p.cooldown
    this.lastAmmo = p.ammo
    this.duration = p.reload ? Math.max(this.duration, p.reload) : 0
    const refresh = this.duration ? Math.sin((Math.PI * p.reload) / this.duration) : 0
    const style = reloads[p.weapon]
    // Magazine, shell or bolt beats inside the raised middle of the reload.
    const insert = this.duration ? T.MathUtils.clamp((0.8 - p.reload / this.duration) / 0.6, 0, 1) : 0
    const beat = motion ? Math.sin(Math.PI * style.beats * insert) ** 2 : 0
    const f = 1 - this.focus
    const brace = variant.adsMode === 'brace'
    const s = motion ? this.sprint * f : 0
    const swing = motion && bob ? move * (0.1 + 0.9 * f) * (1 + 0.45 * s) : 0
    const sway = swing * 0.018 * Math.sin(this.cycle)
    const breathing =
      motion && bob ? 0.005 * Math.sin(this.time * 2.2) + 0.013 * swing * Math.cos(2 * this.cycle) : 0
    const scale = viewScale(variant)
    if (brace) {
      // Sightless heavy weapons pull into a tight side-brace instead of blocking center screen.
      this.x = 0.21 - 0.065 * this.focus - 0.065 * s + sway * (1 - 0.7 * this.focus) + 0.08 * refresh
      this.adsX = 0
      this.turn = 0.045 * (1 - 0.55 * this.focus) + 0.46 * s + sway * 0.35
    } else {
      this.x = 0.21 * f - 0.065 * s + sway + 0.08 * refresh
      this.adsX = -(variant.sightX ?? 0) * scale * this.focus
      this.turn = 0.045 * f + 0.46 * s + sway * 0.5
    }
    const crop =
      p.weapon === 'SMG'
        ? 0.03
        : p.weapon === 'SR'
          ? 0.045
          : p.weapon === 'RL'
            ? 0.015
            : p.weapon === 'SG'
              ? -0.03
              : 0
    const hipY =
      -0.255 -
      crop +
      (p.weapon === 'HG' ? 0.055 : 0) +
      breathing -
      0.075 * s -
      0.26 * this.ease -
      (motion ? style.drop : 0.045) * refresh +
      0.022 * beat +
      0.009 * this.impulse
    const hipZ = -0.69 + 0.045 * this.impulse - 0.04 * s - 0.1 * this.ease - 0.12 * refresh
    // Scaling the sight distance with the model keeps each tuned sight picture unchanged.
    const adsDistance = (variant.adsZ * scale) / (p.weapon === 'HG' ? 0.64 : 1)
    const adsY = brace
      ? hipY + 0.032 + 0.006 * this.impulse
      : -variant.sightY * scale + 0.006 * this.impulse
    const adsZ = brace ? hipZ + 0.055 + 0.032 * this.impulse : adsDistance + 0.032 * this.impulse
    this.pivot.position.y = hipY + (adsY - hipY) * this.focus
    this.pivot.position.z = hipZ + (adsZ - hipZ) * this.focus
    const rotBlend = brace ? 1 - 0.65 * this.focus : f
    this.pivot.rotation.set(
      (0.025 +
        0.072 * this.impulse -
        0.15 * s -
        0.32 * this.ease +
        (motion ? style.pitch : 0) * refresh) *
        rotBlend +
        0.042 * this.impulse * this.focus,
      0,
      (-0.02 * rotBlend +
        0.18 * s -
        0.47 * this.ease -
        (motion ? style.roll : 0) * refresh -
        0.06 * beat +
        sway) *
        rotBlend,
    )
    if (p.bash > 0) {
      const progress = 1 - p.bash / gunBash.recovery
      const strike = Math.sin(Math.PI * Math.sqrt(progress)) ** 2 * (motion ? 1 : 0.22)
      this.x -= 0.22 * strike
      this.turn += 0.82 * strike
      this.pivot.position.z -= 0.19 * strike
      this.pivot.position.y += 0.085 * strike
      this.pivot.rotation.z -= 0.54 * strike
    }
    this.flash.visible = sparkle > 0 && p.weapon !== 'BLADE'
    this.flash.position.set(variant.muzzle[0] * scale, variant.muzzle[1] * scale, -0.51 * scale)
    this.flash.rotation.z = this.flashRoll
    this.flash.scale.setScalar((0.55 + 0.65 * sparkle) * flashScale[p.weapon] * this.flashJitter)
    this.flash.material.opacity = sparkle
    const tier = Math.max(0, Math.min(3, Math.floor(p.upgraded || 0)))
    this.flash.material.color.setHex([0xffb13d, 0xff78ed, 0x4de0ff, 0xffb833][tier])
    if (this.active && this.tinted !== tier) {
      this.tinted = tier
      this.active.traverse((node) => {
        if (node instanceof T.Mesh && node.material instanceof T.MeshBasicMaterial)
          node.material.color.setHex([0xffffff, 0xf698ff, 0x7ae8ff, 0xffd966][tier])
      })
    }
  }
  private layout(aspect: number) {
    if (this.camera.aspect !== aspect) {
      this.camera.aspect = aspect
      this.camera.updateProjectionMatrix()
    }
    const factor = Math.min(1, aspect * 0.75)
    this.pivot.position.x = this.x * factor + this.adsX
    this.pivot.rotation.y = this.turn * factor
  }
  /** Project the cosmetic glint using the same overlay transform as the draw pass. */
  muzzleNdc(out: T.Vector3, aspect: number): T.Vector3 {
    this.layout(aspect)
    this.camera.updateMatrixWorld()
    return this.flash.getWorldPosition(out).project(this.camera)
  }
  render(renderer: T.WebGLRenderer) {
    if (!this.active || !this.live || this.disposed) return
    // Hide the 3D gun once fully scoped into a CS:GO-style full-screen sniper/ACOG lens.
    const scoped =
      (this.activeVariant?.adsMode === 'scope_sniper' || this.activeVariant?.adsMode === 'scope_acog') &&
      this.focus > 0.72
    if (scoped) return
    renderer.getSize(this.size)
    this.layout(this.size.x / Math.max(1, this.size.y))
    const previous = renderer.autoClear
    renderer.autoClear = false
    try {
      renderer.clearDepth()
      renderer.render(this.scene, this.camera)
    } finally {
      renderer.autoClear = previous
    }
  }
  dispose() {
    if (this.disposed) return
    this.disposed = true
    for (const model of this.assets.values()) free(model)
    free(this.flash)
    this.blade.dispose()
    this.assets.clear()
    this.pivot.clear()
    this.scene.clear()
  }
}
