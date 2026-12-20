import type { Perf } from './perf'
import {paintAmmo} from './chalk'
import { clear, sight } from '../simulation/arena'
import { MuzzleLights } from '../rendering/lighting'
import { Impacts } from '../rendering/impacts'
import { isCoin } from '../simulation/coin'
import { massProduced } from '../simulation/zombies'
import { dropDisplay } from './drops'
import { galleryView, isKino } from '../simulation/kino'
import { theaterLane } from '../simulation/entrance'
import { corrupted } from './corruption'
import * as T from 'three'
import { createArena } from '../arena'
import { loadCharacter, type Character } from '../characters'
import type { MatchEmote } from '../networking/protocol'
import { canEmote } from '../networking/emotes'
import { findEmote } from '../characters/emotes'
import { loadDance, retargetDance } from '../characters/dance'
import {
  createEquippedItem,
  WeaponPropCache,
  type EquippedItemController,
} from '../characters/equipment'
import type { Match, GameEvent, Point } from '../simulation/types'
import type { Profile } from '../progression'
import { Viewmodel } from '../viewmodel'
import { spectatorTarget } from '../simulation/spectator'
import { fieldLight, shadowOnly } from './lighting'
import { Tracers } from './tracers'
import type { Controls } from './input'
import { cosmetic, disposeTree } from './stage'

import { station } from './stations'
function marker(name: string, color: string) {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 64
  const g = c.getContext('2d')!
  g.fillStyle = '#0b1638ee'
  g.beginPath()
  g.roundRect(1, 1, 254, 62, 16)
  g.fill()
  g.font = 'bold 37px sans-serif'
  g.textAlign = 'center'
  g.fillStyle = color
  g.fillText(name, 128, 45, 238)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  const m = new T.Sprite(new T.SpriteMaterial({ map, depthWrite: false }))
  m.scale.set(2.15, 0.54, 1)
  return m
}
function ring(size: number, color: number) {
  const m = new T.Mesh(
    new T.RingGeometry(size - 0.06, size, 48),
    new T.MeshBasicMaterial({ color, side: T.DoubleSide }),
  )
  m.rotation.x = -Math.PI / 2
  return m
}
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
import { transit } from './boulevard'
import { caches } from './supplies'
export class Field {
  private railway?: ReturnType<typeof transit>
  private supplies?: ReturnType<typeof caches>
  scene = new T.Scene()
  cam = new T.PerspectiveCamera(43, 1, 0.15, 500)
  private sun: T.DirectionalLight
  private mapTextures = ''
  private readonly environment: ReturnType<typeof createArena>
  private readonly view?: Viewmodel
  private readonly muzzle = new T.Vector3()
  private restore?: () => void
  private hidden = -1
  private subject = -1
  private actors = new Map<number, Character>()
  private equipment = new Map<number, EquippedItemController>()
  private weaponCache = new WeaponPropCache({ maxRetained: 4 })
  private pending = new Set<number>()
  private outfits = new Map<number, string>()
  private standby = new Map<string, Promise<Character>>()
  private nextWarm = 0
  private marks = new Map<number, T.Group>()
  private downedMarks = new Map<number, T.Sprite>()
  private disposed = false
  private t = 0
  private shock = 0
  private cube = new T.Mesh(
    new T.BoxGeometry(0.65, 0.65, 0.65),
    new T.MeshStandardMaterial({
      color: 0xffed45,
      emissive: 0xffa000,
      emissiveIntensity: 0.65,
    }),
  )
  private drops?: ReturnType<typeof dropDisplay>
  private loot = new Map<string, T.Sprite>()
  private stations: { index: number; detail: ReturnType<typeof station> }[] = []
  private zone = ring(1, 0x72edff)
  private shots = new Tracers()
  private lights?: MuzzleLights
  private impacts?: Impacts
  private burst = new T.InstancedMesh(new T.OctahedronGeometry(0.09), new T.MeshBasicMaterial(), 320)
  private particles: {
    x: number
    y: number
    z: number
    born: number
    color: number
  }[] = []
  private particleColor = new T.Color()
  private matrix = new T.Matrix4()
  private fx: T.Group
  constructor(
    s: Match,
    private slot: number,
    private prefs: Profile,
    private controls: Controls,
  ) {
    this.sun = fieldLight(this.scene, s.mode, prefs)
    if (s.mode === 'zombies') this.drops = dropDisplay(this.scene)
    if (s.mode === 'zombies') {
      paintAmmo(this.scene,s)
      this.impacts = new Impacts(prefs.quality < 2 ? 64 : 160)
      this.lights = new MuzzleLights(this.scene, slot, this.impacts, s.map)
      this.scene.add(this.impacts.batch)
    }
    this.environment = createArena(this.scene, s, prefs.quality, this.lights)
    if (controls.rig.fp) this.view = new Viewmodel()
    if (s.mode === 'royale') {
      this.railway = transit(this.scene)
      this.supplies = caches(this.scene)
    }
    this.scene.add(this.sun.target, this.shots.pool, this.cube, this.burst, this.zone)
    this.burst.frustumCulled = false
    this.fx = cosmetic(prefs)
    this.scene.add(this.fx)
    const a = this.sun.shadow.camera
    a.left = a.bottom = -16
    a.right = a.top = 16
    a.far = 60
    a.updateProjectionMatrix()
    this.cube.add(
      new T.LineSegments(
        new T.EdgesGeometry(this.cube.geometry),
        new T.LineBasicMaterial({ color: 0xffffdd }),
      ),
    )
    this.cube.visible = s.mode === 'cube_chase' || s.mode === 'strike'
    this.zone.visible = s.mode === 'royale'
    for (const pt of s.sites) {
      const m = ring(3.2, 0xff8f76)
      m.position.set(pt.x, 0.06, pt.z)
      this.scene.add(m)
    }
    for (const [index, q] of s.stations.entries()) {
      if (isCoin(s) || q.chalkHeight) continue
      if (isKino(s) && (q.kind === 'kino' || q.kind === 'door' || q.kind === 'bench')) continue
      const detail = station(q, 0.7)
      if (isKino(s) && q.kind === 'window' && q.normal) detail.group.translateZ(-theaterLane.sill)
      this.stations.push({ index, detail })
      this.scene.add(detail.group)
    }
  }
  // Decode the next wave's actors during the approach, one at a time.
  // The network has several seconds to fetch the first outfit before a breach.
  private warm(s: Match) {
    if (s.mode !== 'zombies' || s.round !== 1 || this.t < this.nextWarm || this.standby.size >= 2) return
    const first = s.players.length
    const count = s.phase === 'break' ? 6 : s.pending
    for (let i = 0; i < Math.min(count, 2); i++) {
      const name = massProduced[(first + i + s.round) % massProduced.length]
      if (this.standby.has(name)) continue
      this.nextWarm = this.t + 0.7
      const task = loadCharacter(name)
      this.standby.set(name, task)
      task.catch(() => this.standby.delete(name))
      return
    }
  }
  async actor(id: number, character: string, infected: boolean) {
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
  async prepare(s: Match, preloadViewmodel = false) {
    await Promise.all([
      this.environment.ready,
      preloadViewmodel ? this.view?.prepare(s.players[this.slot].weapon) : undefined,
      ...s.players
        .filter((p) => p.id === this.slot || s.mode !== 'royale')
        .map((p) => this.actor(p.id, p.character, s.mode === 'zombies' && p.team > 0)),
    ])
    if (!this.disposed) this.impacts?.bind(this.scene)
    if (import.meta.env?.DEV && !this.disposed && 'textureProfile' in this.environment)
      this.mapTextures = this.environment.textureProfile()
  }
  event(e: GameEvent, s?: Match) {
    const listener = s?.players[this.slot]
    const occluded = !!(
      s &&
      listener &&
      e.type === 'fire' &&
      e.id !== this.slot &&
      (!clear(isKino(s) ? galleryView(s, listener.deck) : s, listener, {
        ...e,
        deck: s.players[e.id]?.deck,
      }) ||
        Math.abs(listener.deck - (s.players[e.id]?.deck ?? 0)) > 3.5)
    )
    if (e.type === 'fire' && !occluded) {
      const deck = s?.players[e.id]?.deck ?? 0
      const eye = e.y === undefined ? 1.42 : e.y - deck
      const view = s && isKino(s) ? galleryView(s, deck) : s
      this.lights?.fire(
        e,
        view && ((ax, az, bx, bz) => sight(view, { x: ax, z: az, deck }, { x: bx, z: bz, deck }, eye)),
      )
    }
    const impact = e.type === 'impact' ? this.impacts?.add(e, this.t) : undefined
    if (e.type === 'hit' && e.target === this.slot && this.prefs.shake) this.shock = 0.16
    if (e.type === 'blast' && this.prefs.shake) this.shock = Math.max(this.shock, 0.24)
    if (['impact', 'hit', 'death', 'dash', 'blast', 'pickup', 'skill'].includes(e.type)) {
      this.particles.push({
        x: e.x,
        y: e.y ?? 0.7,
        z: e.z,
        born: this.t,
        color: e.type === 'dash' ? 0x44ffff : e.type === 'blast' ? 0xff5a1f : (impact?.dust ?? 0xffbe47),
      })
      if (e.type === 'blast')
        this.particles.push({
          x: e.x,
          y: (e.y ?? 0.7) + 0.35,
          z: e.z,
          born: this.t - 0.04,
          color: 0xffd466,
        })
      while (this.particles.length > 32) this.particles.shift()
    }
    return { occluded, cutoff: impact?.cutoff }
  }
  private emoteToken = 0
  private emote?: { actor: Character; until: number; stopAudio: () => void }

  private sharedEmotes = new Map<number, {
    event: MatchEmote
    actor: Character
    until: number
    playing: boolean
    audio?: HTMLAudioElement
  }>()

  private clearSharedEmote(slot: number) {
    const audio = this.sharedEmotes.get(slot)?.audio
    if (audio) {
      audio.pause()
      audio.removeAttribute('src')
      audio.load()
    }
    this.sharedEmotes.delete(slot)
  }

  private sharedPlaying(slot: number) {
    const emote = this.sharedEmotes.get(slot)
    return Boolean(emote?.playing && emote.until > this.t && emote.actor === this.actors.get(slot))
  }

  get emoting() { return Boolean(this.emote) || this.sharedPlaying(this.slot) }

  syncEmotes(s: Match, events: readonly MatchEmote[], musicVolume: number) {
    const listener = s.players[this.subject] ?? s.players[this.slot]
    for (const [slot, current] of this.sharedEmotes) {
      const matching = events.some(event => event.slot === slot && event.started === current.event.started &&
        event.id === current.event.id && event.until > s.tick)
      if (!matching || this.actors.get(slot) !== current.actor) this.clearSharedEmote(slot)
    }
    for (const event of events) {
      const player = s.players[event.slot]
      const actor = this.actors.get(event.slot)
      if (!player || !actor || !canEmote(player) || event.until <= s.tick) continue
      const gain = () => event.slot === this.slot ? musicVolume :
        musicVolume * T.MathUtils.clamp(1 - Math.hypot(player.x - listener.x, player.z - listener.z,
          (player.deck - listener.deck) * 2) / 18, 0, 1)
      const existing = this.sharedEmotes.get(event.slot)
      if (existing) {
        if (existing.audio) {
          existing.audio.volume = existing.until > this.t ? gain() : 0
          if (existing.until <= this.t) existing.audio.pause()
        }
        continue
      }
      const entry = findEmote(event.id)
      if (!entry) continue
      const until = this.t + (event.until - s.tick) / 60
      const record = { event, actor, until, playing: false, audio: undefined as HTMLAudioElement | undefined }
      this.sharedEmotes.set(event.slot, record)
      const clip = entry.src ? loadDance(entry.src) : Promise.resolve(undefined)
      void clip.then(dance => {
        if (this.sharedEmotes.get(event.slot) !== record || this.t >= until || this.disposed) return
        const elapsed = Math.max(0, (event.until - event.started) / 60 - (until - this.t))
        if (dance) actor.playDance(retargetDance(dance, actor.sharedSkeleton), elapsed)
        else actor.play(entry.clip)
        record.playing = true
        if (!entry.audio) return
        const audio = new Audio(entry.audio)
        record.audio = audio
        audio.volume = gain()
        audio.addEventListener('loadedmetadata', () => {
          if (elapsed < audio.duration) audio.currentTime = elapsed
          else audio.pause()
        }, { once: true })
        void audio.play().catch(() => {})
      }).catch(() => {})
    }
  }

  stopEmote() {
    this.emoteToken++
    this.emote?.stopAudio()
    this.emote = undefined
  }

  async playEmote(id: string, startAudio: (src?: string) => void) {
    this.stopEmote()
    const token = this.emoteToken
    const entry = findEmote(id)
    const actor = this.actors.get(this.slot)
    if (!entry || !actor || this.disposed) return
    try {
      const dance = entry.src ? await loadDance(entry.src) : undefined
      if (this.disposed || token !== this.emoteToken || actor !== this.actors.get(this.slot)) return
      if (dance) actor.playDance(retargetDance(dance, actor.sharedSkeleton))
      else actor.play(entry.clip)
      this.emote = { actor, until: this.t + (dance?.duration ?? entry.duration), stopAudio: () => startAudio() }
      startAudio(entry.audio)
    } catch {
      if (token === this.emoteToken) this.stopEmote()
    }
  }

  topDownHeading?: number

  draw(r: T.WebGLRenderer, s: Match, dt: number, showWeapon = true, perf?: Perf) {
    this.t += dt
    this.warm(s)
    const t = this.t,
      self = s.players[this.slot],
      firstPerson = this.controls.rig.fp
    if (this.emote && (!canEmote(self) || this.t >= this.emote.until || this.actors.get(self.id) !== this.emote.actor))
      this.stopEmote()
    const posing = this.emoting
    const fp = firstPerson && !posing
    const me = fp ? spectatorTarget(s, this.slot, this.subject, this.controls.cycle) : self
    this.controls.cycle = 0
    this.subject = me.id
    const h = me.deck + me.height + me.jumpHeight
    const shake = Math.sin(t * 110) * this.shock
    this.shock *= Math.exp(-16 * dt)
    this.cam.aspect = innerWidth / innerHeight
    this.controls.rig.place(this.cam, me, dt, shake, me !== self)
    if (!firstPerson && this.topDownHeading !== undefined) {
      const distance = this.cam.position.z - me.z
      this.cam.position.x = me.x + Math.sin(this.topDownHeading) * distance
      this.cam.position.z = me.z + Math.cos(this.topDownHeading) * distance
      this.cam.lookAt(me.x, 0, me.z)
    }
    if (posing && firstPerson) {
      const bounds = isKino(s) ? galleryView(s, me.deck) : s
      // Pick an open direction at eye height to avoid putting the camera through cover.
      let best = 0
      let cameraX = me.aimX, cameraZ = me.aimZ
      for (const angle of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) {
        const x = me.aimX * Math.cos(angle) - me.aimZ * Math.sin(angle)
        const z = me.aimX * Math.sin(angle) + me.aimZ * Math.cos(angle)
        for (const distance of [2.65, 1.8, 1]) {
          if (distance <= best) break
          if (!sight(bounds, me, { x: me.x + x * distance, z: me.z + z * distance, deck: me.deck }, 1.25)) continue
          best = distance
          cameraX = x
          cameraZ = z
          break
        }
        if (best === 2.65) break
      }
      this.cam.position.set(me.x + cameraX * Math.max(0.65, best), me.deck + 1.25, me.z + cameraZ * Math.max(0.65, best))
      this.cam.lookAt(me.x, me.deck + 0.88, me.z)
    }
    this.cam.updateProjectionMatrix()
    this.lights?.update(
      dt,
      t,
      this.prefs.reducedFlashes || !this.prefs.motion,
      this.prefs.brightness,
      this.cam,
    )
    this.environment.update(this.prefs.motion ? t : 0, this.cam, s)
    this.railway?.(this.prefs.motion ? t : 0, this.cam)
    this.supplies?.(s, me)
    if ((!fp && this.hidden !== -1) || (fp && this.hidden !== me.id)) {
      this.restore?.()
      this.restore = undefined
      this.hidden = -1
      const actor = this.actors.get(me.id)
      if (fp && actor) {
        this.equipment.get(me.id)?.sync({ weapon: null, visible: false })
        this.restore = shadowOnly(actor.root, this.cam)
        this.hidden = me.id
      }
    }
    this.sun.position.set(me.x + 8, 16 + me.deck, me.z + 9)
    this.sun.target.position.set(me.x, me.deck, me.z)
    this.fx.position.set(me.x, h, me.z)
    this.fx.visible = me.hp > 0 && !fp
    for (const p of s.players) {
      const show = p === me || (distance(p, me) < (fp ? 65 : 26) && p.height !== 60)
      let downed = this.downedMarks.get(p.id)
      const showDowned = Boolean(p.downed && p !== me && p.team === self.team)
      if (showDowned && !downed) {
        downed = marker('DOWNED', '#ff9a88')
        downed.material.sizeAttenuation = false
        downed.scale.set(0.19, 0.0475, 1)
        this.downedMarks.set(p.id, downed)
        this.scene.add(downed)
      }
      if (downed) {
        downed.visible = showDowned
        if (showDowned) downed.position.set(p.x, p.deck + p.height + 0.98, p.z)
      }
      let a = this.actors.get(p.id)
      if (a && this.outfits.get(p.id) !== p.character) {
        if (this.hidden === p.id) {
          this.restore?.()
          this.restore = undefined
          this.hidden = -1
        }
        this.equipment.get(p.id)?.dispose()
        this.equipment.delete(p.id)
        a.dispose()
        this.actors.delete(p.id)
        a = undefined
      }
      if (!a) {
        if (show && p.hp > 0)
          void this.actor(p.id, p.character, s.mode === 'zombies' && p.team > 0).catch(() => {})
        continue
      }
      const ally = p.team === me.team
      const color =
        p.id === this.slot ? 0xffff7a : ally ? 0x52f6ff : this.prefs.contrast ? 0xff922b : 0xff4078
      let g = this.marks.get(p.id)
      if (!g) {
        g = new T.Group()
        const tag = ring(0.67, color)
        const bar = new T.Mesh(new T.PlaneGeometry(1.34, 0.094), new T.MeshBasicMaterial({ color }))
        bar.position.y = 1.84
        bar.rotation.x = -0.94
        g.add(tag, bar)
        this.marks.set(p.id, g)
        this.scene.add(g)
      }
      g.visible =
        show && p.hp > 0 && !p.downed && (!fp || p !== me) && (s.mode !== 'zombies' || ally || this.prefs.contrast)
      g.children[0].visible = p.breach < 0
      g.children[1].visible = (!s.lift && !isKino(s)) || p.breach < 0
      a.root.visible = show && (p.hp > 0 || p.respawn > 3)
      const actorEmoting = (p === self && posing) || this.sharedPlaying(p.id)
      if (s.mode === 'zombies' && !p.team) {
        let eq = this.equipment.get(p.id)
        if (!eq) {
          eq = createEquippedItem(a, this.weaponCache)
          this.equipment.set(p.id, eq)
        }
        eq.sync({
          weapon: p.maxAmmo > 0 ? p.weapon : null,
          upgraded: Boolean(p.upgraded),
          posePistol: p.hp > 0 && !p.downed,
          visible: a.root.visible && !actorEmoting && !(fp && p === me),
        })
      }
      if (!a.root.visible) continue
      g.position.set(p.x, p.deck + p.height + p.jumpHeight + 0.05, p.z)
      if (fp) g.children[1].quaternion.copy(this.cam.quaternion)
      g.children[1].scale.x = Math.min(1, p.hp / 100)
      a.root.position.set(p.x, p.deck + p.height + p.jumpHeight, p.z)
      a.root.scale.y = p.downed ? 0.34 : p.crouching ? 0.58 : 0.82
      const facing = Math.atan2(p.aimX, p.aimZ)
      const turn = facing - a.root.rotation.y
      a.root.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-24 * dt))
      const inbound = (s.lift || isKino(s)) && p.breach >= 0
      if (inbound && p.interacting) {
        const lean = Math.pow(p.interacting / 1.55, 3) * 0.28
        a.root.position.x += p.aimX * lean
        a.root.position.z += p.aimZ * lean
      }
      const infected = s.mode === 'zombies' && p.team > 0
      const attacking = infected ? p.interacting > 0 || p.cooldown > 0.82 : p.cooldown > 0.04
      const pace = Math.hypot(p.vx, p.vz)
      const walking = inbound || p.crouching || p.walking || pace < 2.6
      if (!actorEmoting) a.play(
        p.hp <= 0 ? 'death' : attacking ? 'shot' : pace > 0.15 ? (walking ? 'walk' : 'run') : 'idle',
      )
      if (!infected)
        a.setTimeScale(
          attacking || p.hp <= 0 || pace <= 0.15
            ? 1
            : T.MathUtils.clamp(pace / (walking ? 2.4 : 5.6), 0.78, 1.4),
        )
      a.update(dt)
      this.equipment.get(p.id)?.update()
    }
    this.cube.position.set(s.cube.x, (s.cube.owner === -1 ? 1 : 2.48) + Math.sin(t * 3) * 0.12, s.cube.z)
    this.cube.rotation.set(t, t * 1.3, 0.7)
    this.zone.scale.setScalar(s.radius)
    this.zone.position.y = 0.035
    this.stations.forEach(({ index, detail }) =>
      detail.update(s.stations[index], s.tick, this.prefs.motion),
    )
    this.drops?.(s, me, this.cam, this.prefs.motion ? t : 0)
    this.loot.forEach((m) => (m.visible = false))
    for (const q of s.pickups) {
      if (
        this.drops ||
        this.supplies ||
        Math.abs(me.deck - (q.deck ?? 0)) > (isKino(s) ? 0.6 : 0) ||
        q.cd > 0 ||
        distance(q, me) > 30
      )
        continue
      const key = q.x + ':' + q.z + q.kind
      let m = this.loot.get(key)
      if (!m) {
        m = marker(q.kind.toUpperCase(), q.kind === 'medkit' ? '#6dff96' : '#ffe977')
        this.loot.set(key, m)
        this.scene.add(m)
      }
      m.position.set(q.x, (q.deck ?? 0) + 0.52 + Math.sin(t * 3) * 0.09, q.z)
      m.visible = true
    }
    this.view?.update(me, dt, this.prefs.motion, this.prefs.bob, this.prefs.reducedFlashes)
    this.impacts?.update(t)
    this.shots.update(s, this.cam, me.id, this.view?.muzzleNdc(this.muzzle, this.cam.aspect))
    if (s.tick % 2 === 0) {
      for (const b of s.bullets) {
        if (b.kind === 'RL') {
          this.particles.push({
            x: b.x,
            y: b.y + (b.deck ?? 0),
            z: b.z,
            born: this.t - 0.14,
            color: 0xd8cfc4,
          })
          while (this.particles.length > 32) this.particles.shift()
        }
      }
    }
    this.particles = this.particles.filter((v) => t - v.born < 0.38)
    let n = 0
    for (const v of this.particles) {
      const age = t - v.born
      for (let i = 0; i < 10; i++) {
        this.matrix
          .makeScale(1 - age * 2, 1.5 - age * 3, 1 - age * 2)
          .setPosition(
            v.x + Math.sin(i * 2.4) * age * 4,
            v.y + age * 4 - age * 12 * age,
            v.z + Math.cos(i * 2.4) * age * 4,
          )
        this.burst.setMatrixAt(n, this.matrix)
        this.burst.setColorAt(n++, this.particleColor.setHex(v.color))
      }
    }
    this.burst.count = n
    this.burst.instanceMatrix.needsUpdate = true
    if (this.burst.instanceColor) this.burst.instanceColor.needsUpdate = true
    const reset = r.info.autoReset
    if (reset) {
      r.info.reset()
      r.info.autoReset = false
    }
    try {
      perf?.beginDraw()
      r.render(this.scene, this.cam)
      if (showWeapon && !posing) this.view?.render(r)
      if (import.meta.env?.DEV && r.domElement.dataset.mapTextures !== this.mapTextures)
        r.domElement.dataset.mapTextures = this.mapTextures
    } finally {
      perf?.endGpu()
      r.info.autoReset = reset
    }
  }
  dispose() {
    this.stopEmote()
    for (const slot of this.sharedEmotes.keys()) this.clearSharedEmote(slot)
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
    this.view?.dispose()
    this.lights?.dispose()
    this.environment.dispose()
    this.equipment.forEach((e) => e.dispose())
    this.equipment.clear()
    this.weaponCache.dispose()
    this.actors.forEach((a) => a.dispose())
    this.scene.traverse((m) => {
      if (m instanceof T.Sprite) {
        m.material.map?.dispose()
        m.material.dispose()
      }
    })
    this.downedMarks.clear()
    disposeTree(this.scene)
  }
}
