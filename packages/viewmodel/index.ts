import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { Player, Weapon } from '../simulation/types'
import { gunBash, weapons } from '../simulation/weapons'

export const artwork: Record<Weapon, string> = {
  HG: 'c071_00',
  AR: 'c010_00',
  SG: 'c011_00',
  RL: 'c012_00',
  SR: 'c020_00',
  SMG: 'c022_00',
  MG: 'c072_00',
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
  private loader = new GLTFLoader()
  private assets = new Map<Weapon, T.Group>()
  private pending = new Map<Weapon, Promise<void>>()
  private current?: Weapon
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
  private turn = 0
  private tinted?: number
  constructor() {
    this.scene.add(this.pivot)
    this.pivot.add(this.flash)
    this.flash.visible = false
  }
  private show(key: Weapon) {
    const cached = this.assets.get(key)
    this.active?.removeFromParent()
    this.active = cached
    this.tinted = undefined
    if (cached) {
      this.pivot.add(cached)
      this.ease = 1
      return
    }
    return this.prepare(key)
  }
  prepare(key: Weapon) {
    if (this.assets.has(key)) return
    const existing = this.pending.get(key)
    if (existing) return existing
    const task = this.loader
      .loadAsync('/viewmodel/' + artwork[key] + '.glb')
      .then(({ scene }) => {
        if (this.disposed) {
          free(scene)
          return
        }

        if (key === 'HG') scene.scale.setScalar(0.64)
        this.assets.set(key, scene)
        if (this.current === key) this.show(key)
      })
      .catch(() => console.warn('Viewmodel artwork unavailable:', key))
      .finally(() => this.pending.delete(key))
    this.pending.set(key, task)
    return task
  }
  triggerShot(weapon: Weapon, _upgraded: number, motion: boolean, reducedFlashes = false) {
    this.impulse = motion ? weapons[weapon].flash.kick : 0
    this.flashAge = 0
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
    if (this.current !== p.weapon) {
      this.current = p.weapon
      this.show(p.weapon)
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
    const f = 1 - this.focus
    const s = motion ? this.sprint * f : 0
    const swing = motion && bob ? move * (0.1 + 0.9 * f) * (1 + 0.45 * s) : 0
    const sway = swing * 0.018 * Math.sin(this.cycle)
    const breathing =
      motion && bob ? 0.005 * Math.sin(this.time * 2.2) + 0.013 * swing * Math.cos(2 * this.cycle) : 0
    this.x = 0.21 * f - 0.065 * s + sway + 0.08 * refresh
    this.turn = 0.045 * f + 0.46 * s + sway * 0.5
    const crop =
      p.weapon === 'SMG'
        ? 0.13
        : p.weapon === 'SR'
          ? 0.045
          : p.weapon === 'RL'
            ? 0.015
            : p.weapon === 'SG'
              ? -0.03
              : 0
    this.pivot.position.y =
      -0.255 -
      crop +
      (p.weapon === 'HG' ? 0.055 : 0) +
      breathing -
      0.075 * s -
      0.26 * this.ease -
      (motion ? 0.15 : 0.045) * refresh +
      0.009 * this.impulse
    this.pivot.position.z = -0.69 + 0.045 * this.impulse - 0.04 * s - 0.1 * this.ease - 0.12 * refresh
    this.pivot.rotation.set(
      0.025 + 0.072 * this.impulse - 0.15 * s - 0.32 * this.ease + (motion ? 0.29 : 0) * refresh,
      0,
      -0.02 * f + 0.18 * s - 0.47 * this.ease - (motion ? 0.89 : 0) * refresh + sway,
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
    this.flash.visible = sparkle > 0
    if (p.weapon === 'HG') this.flash.position.set(0, 0.085, -0.33)
    else this.flash.position.set(0, 0.076, -0.51)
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
    this.pivot.position.x = this.x * factor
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
    this.assets.clear()
    this.pivot.clear()
    this.scene.clear()
  }
}
