import * as T from 'three'
import { type Character, loadCharacter } from '../characters'
import { loadDance, retargetDance } from '../characters/dance'
import { findEmote } from '../characters/emotes'
import { createPlaza } from '../plaza'
import { lineup } from '../plaza/layout'
import type { Profile } from '../progression'
import type { Perf } from './perf'

export function light(scene: T.Scene) {
  const sun = new T.DirectionalLight(0xffede2, 1.95)
  sun.position.set(3, 7, 5)
  sun.castShadow = true
  sun.shadow.mapSize.setScalar(1024)
  sun.shadow.normalBias = 0.012
  const rim = new T.DirectionalLight(0xff95cf, 2.6)
  rim.position.set(-3, 2, -4)
  scene.add(sun, rim, new T.HemisphereLight(0xfff7ff, 0xb4a8db, 1.7))
  return sun
}
export function disposeTree(root: T.Object3D) {
  root.traverse((o) => {
    if (o instanceof T.Mesh || o instanceof T.Points || o instanceof T.Line) {
      o.geometry.dispose()
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        for (const t of Object.values(m)) if (t instanceof T.Texture) t.dispose()
        m.dispose()
      }
      if (o instanceof T.InstancedMesh) o.dispose()
    } else if (o instanceof T.Light) o.dispose()
  })
  root.clear()
}
export function cosmetic(p: Pick<Profile, 'effect' | 'pet'>) {
  const group = new T.Group()
  if (p.effect !== 'None') {
    const ring = new T.Mesh(
      new T.TorusGeometry(0.6, 0.014, 6, 48),
      new T.MeshBasicMaterial({ color: p.effect === 'Starlight' ? 0xffed72 : 0xff579f }),
    )
    ring.rotation.x = Math.PI / 2
    ring.position.y = 0.04
    group.add(ring)
    for (let i = 0; i < 7; i++) {
      const star = new T.Mesh(new T.OctahedronGeometry(0.046), ring.material)
      star.position.set(0.69 * Math.sin(i * 2), 0.12 + i * 0.055, 0.69 * Math.cos(i * 2))
      group.add(star)
    }
  }
  if (p.pet) {
    const bunny = new T.Group()
    group.add(bunny)
    bunny.position.set(0.88, 0.37, 0)
    function ball(x: number, y: number, z: number, r: number, color: number, sy = 1) {
      const part = new T.Mesh(new T.SphereGeometry(r, 16, 12), new T.MeshStandardMaterial({ color }))
      part.scale.y = sy
      part.position.set(x, y, z)
      bunny.add(part)
    }
    ball(0, 0, 0, 0.19, 0xfff1e9)
    for (const side of [-1, 1]) {
      ball(side * 0.078, 0.16, 0, 0.054, 0xffc0d9, 2.6)
      ball(side * 0.074, 0.01, 0.17, 0.021, 0x221444, 1.45)
      ball(side * 0.115, -0.033, 0.147, 0.024, 0xff659f, 0.62)
    }
  }
  return group
}

import { ResolutionBudget } from './quality'
export class Stage {
  private budget = new ResolutionBudget()
  private members: string[] = []
  private seats = lineup(innerWidth, innerHeight, false, 0)
  private companions = new Map<number, { id: string; actor?: Character }>()
  party(ids: string[]) {
    this.members = ids
    this.arrange()
  }
  private arrange() {
    const seats = (this.seats = lineup(
      innerWidth,
      innerHeight,
      this.page === 'Social',
      this.members.length,
    ))
    const command = this.prefs.backdrop !== 'Lantern Pier'
    this.plaza.configure(seats, command, this.page === 'Play' || this.page === 'Social')
    this.lights.color.setHex(command ? 0xfff1ee : 0xffede2)
    for (const slot of [0, 1, 2]) {
      const seat = seats.positions[slot]
      const id = seat && this.members[slot]
      const old = this.companions.get(slot)
      if (old?.id === id) {
        if (old?.actor && seat) {
          old.actor.root.position.set(seat.x, 0, seat.z)
          old.actor.root.scale.setScalar(seat.scale)
        }
        continue
      }
      old?.actor?.dispose()
      this.companions.delete(slot)
      if (!id) continue
      const entry: { id: string; actor?: Character } = { id }
      this.companions.set(slot, entry)
      loadCharacter(id)
        .then((actor) => {
          if (this.companions.get(slot) !== entry) {
            actor.dispose()
            return
          }
          entry.actor = actor
          actor.play('talk_idle')
          const position = this.seats.positions[slot]
          actor.root.position.set(position.x, 0, position.z)
          actor.root.scale.setScalar(position.scale)
          this.scene.add(actor.root)
        })
        .catch(() => {
          if (this.companions.get(slot) === entry) this.companions.delete(slot)
        })
    }
  }

  scene = new T.Scene()
  camera = new T.PerspectiveCamera(33, 1, 0.05, 200)
  hero?: Character
  plaza = createPlaza(this.scene)
  lights = light(this.scene)
  private decor = new T.Group()
  private desired = ''
  private yaw = 0
  private zoom = 1
  private last = 0
  private until = 0
  private emoteToken = 0
  private page = ''
  private elapsed = 0
  private dragging = false
  private prefs: Profile
  private samples = 0
  private start = 0
  perf?: Perf
  match?: (dt: number, seconds: number) => void
  constructor(
    p: Profile,
    readonly renderer: T.WebGLRenderer,
    private report: (s: string) => void,
    private danceAudio: (src?: string) => void = () => {},
  ) {
    this.prefs = p
    this.renderer.shadowMap.type = T.PCFShadowMap
    const canvas = this.renderer.domElement
    canvas.onpointerdown = (e) => {
      if (this.match) return
      this.dragging = true
      canvas.setPointerCapture(e.pointerId)
    }
    canvas.onlostpointercapture = () => (this.dragging = false)
    canvas.onpointermove = (e) => {
      if (this.dragging) this.yaw += e.movementX * 0.012 * this.prefs.sensitivity
    }
    canvas.onwheel = (e) => {
      if (this.page === 'Locker') this.zoom = T.MathUtils.clamp(this.zoom + e.deltaY * 0.001, 0.57, 1.2)
    }
    window.addEventListener('resize', this.resize)
    this.resize()
    this.renderer.setAnimationLoop(this.frame)
  }
  resize = () => {
    this.camera.aspect = innerWidth / innerHeight
    this.camera.updateProjectionMatrix()
    this.renderer.setPixelRatio(
      Math.min(devicePixelRatio, 2) * this.prefs.resolution * this.budget.scale,
    )
    this.renderer.setSize(innerWidth, innerHeight, false)
    this.arrange()
  }
  set(p: Profile, page: string) {
    const prev = this.prefs
    this.prefs = p
    if (page !== this.page || prev.backdrop !== p.backdrop) {
      this.zoom = 1
      this.yaw = 0
      this.page = page
      this.stopEmote()
      this.arrange()
    }
    if (prev.resolution !== p.resolution || prev.adaptive !== p.adaptive) {
      this.budget.reset()
      this.resize()
    }
    this.renderer.shadowMap.enabled = p.shadows
    if (prev.effect !== p.effect || prev.pet !== p.pet || !this.decor.parent) {
      this.decor.removeFromParent()
      disposeTree(this.decor)
      this.decor = cosmetic(p)
      this.scene.add(this.decor)
    }
    if (p.character !== this.desired) {
      this.desired = p.character
      loadCharacter(p.character)
        .then((c) => {
          if (this.desired !== p.character) {
            c.dispose()
            return
          }
          this.danceAudio()
          this.hero?.dispose()
          this.until = 0
          this.hero = c
          c.play('talk_idle')
          this.scene.add(c.root)
          this.report('')
        })
        .catch(() => {
          if (this.desired === p.character) {
            this.desired = ''
            this.report('Character unavailable. Connect to download this outfit.')
          }
        })
    }
  }
  stopEmote() {
    this.until = 0
    this.emoteToken++
    this.danceAudio()
    this.hero?.play('talk_idle')
  }
  emote = (name = 'talk_1') => {
    const entry = findEmote(name)
    if (!entry) return
    this.danceAudio()
    const token = ++this.emoteToken
    const hero = this.hero
    if (!hero) return
    if (entry.src) {
      loadDance(entry.src)
        .then((spec) => {
          if (token !== this.emoteToken || this.hero !== hero) return
          hero.playDance(retargetDance(spec, hero.sharedSkeleton))
          this.danceAudio(entry.audio)
          this.until = this.elapsed + spec.duration
        })
        .catch(() => {
          if (token === this.emoteToken && this.hero === hero) hero.play('talk_idle')
        })
      return
    }
    hero.play(entry.clip)
    this.until = this.elapsed + (entry.duration ?? 3)
  }
  private frame = (ms: number) => {
    const seconds = (ms - this.last) / 1000,
      dt = Math.min(0.2, seconds)
    this.last = ms
    if (document.hidden) return
    this.perf?.beginFrame()
    if (this.prefs.adaptive && (this.match || this.page !== 'Discover') && this.budget.sample(seconds))
      this.resize()
    if (this.match) this.match(dt, seconds)
    else if (this.page !== 'Discover') {
      this.elapsed += dt
      const t = this.prefs.motion ? this.elapsed : 0,
        home = this.page === 'Play' || this.page === 'Social'
      this.plaza.update(t)
      for (const { actor } of this.companions.values())
        if (actor) {
          actor.root.visible = home
          if (home) actor.update(dt)
        }
      const portrait = innerHeight >= innerWidth
      const side = !home && !portrait
      const distance = home ? this.seats.distance : portrait ? 10.2 : 5.02 * this.zoom
      const height = home ? this.seats.center : portrait ? -0.18 : 1.09 + (1 - this.zoom) * 0.76
      const x = home ? this.seats.x : side ? -distance * this.camera.aspect * 0.146 : 0
      const ease = 1 - Math.exp(-dt * 10)
      this.camera.position.lerp(
        new T.Vector3(x + Math.sin(t * 0.4) * 0.033, Math.max(1.22, height + 0.36), distance),
        this.prefs.motion && this.camera.position.z ? ease : 1,
      )
      this.camera.lookAt(this.camera.position.x, height, 0)
      if (this.hero) {
        if (this.until && this.elapsed >= this.until) {
          this.until = 0
          this.danceAudio()
          this.hero.play('talk_idle')
        }
        this.hero.root.rotation.y = this.yaw + Math.sin(t * 0.6) * 0.035
        this.hero.update(dt)
      }
      this.decor.position.y = 0.015 * Math.sin(t * 3)
      this.renderer.render(this.scene, this.camera)
    }
    this.perf?.render(this.prefs.resolution, this.budget.scale)
    if (import.meta.env.DEV && location.search.includes('profile')) {
      this.samples++
      if (ms - this.start >= 1000) {
        const info = this.renderer.info
        document.querySelector('output')!.textContent =
          Math.round((this.samples * 1000) / (ms - this.start)) +
          ' FPS • ' +
          info.render.calls +
          ' draws • ' +
          info.render.triangles +
          ' tris • ' +
          info.memory.textures +
          ' textures • ' +
          (this.match && this.renderer.domElement.dataset.mapTextures
            ? this.renderer.domElement.dataset.mapTextures + ' • '
            : '') +
          Math.round(this.renderer.getPixelRatio() * 100) +
          '% DPR'
        this.start = ms
        this.samples = 0
      }
    }
  }
}
