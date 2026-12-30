import * as T from 'three'
import { createArena } from '../arena'
import type { Character } from '../characters'
import { loadDance, retargetDance } from '../characters/dance'
import { findEmote } from '../characters/emotes'
import { canEmote } from '../networking/emotes'
import type { MatchEmote } from '../networking/protocol'
import type { Profile } from '../progression'
import { Impacts } from '../rendering/impacts'
import { MuzzleLights } from '../rendering/lighting'
import { WorldPost } from '../rendering/world-post'
import { clear, sight } from '../simulation/arena'
import { isCoin } from '../simulation/coin'
import { theaterLane } from '../simulation/entrance'
import { galleryView, isKino } from '../simulation/kino'
import { spectatorTarget } from '../simulation/spectator'
import type { GameEvent, Match, Point } from '../simulation/types'
import { Viewmodel } from '../viewmodel'
import { paintAmmo } from './chalk'
import { dropDisplay } from './drops'
import { FieldActors } from './field-actors'
import { FieldEffects } from './field-effects'
import { FieldMarkers } from './field-markers'
import type { Controls } from './input'
import { BoxDisplay } from './mystery-box'
import type { Perf } from './perf'
import { cosmetic, disposeTree } from './stage'
import { station } from './stations'
import { Tracers } from './tracers'

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)

export class Field {
  scene = new T.Scene()
  cam = new T.PerspectiveCamera(43, 1, 0.15, 500)
  private mapTextures = ''
  private readonly environment: ReturnType<typeof createArena>
  private readonly post = new WorldPost()
  private readonly view = new Viewmodel()
  private readonly muzzle = new T.Vector3()
  private readonly actors: FieldActors
  private readonly markers: FieldMarkers
  private readonly effects: FieldEffects
  private subject = -1
  private disposed = false
  private t = 0
  private shock = 0
  private boxes: BoxDisplay
  private drops: ReturnType<typeof dropDisplay>
  private stations: { index: number; detail: ReturnType<typeof station> }[] = []
  private shots = new Tracers()
  private lights: MuzzleLights
  private impacts: Impacts
  private fx: T.Group

  constructor(
    s: Match,
    private slot: number,
    private prefs: Profile,
    private controls: Controls,
  ) {
    this.drops = dropDisplay(this.scene)
    paintAmmo(this.scene, s)
    this.boxes = new BoxDisplay(this.scene)
    this.impacts = new Impacts(prefs.quality < 2 ? 64 : 160)
    this.lights = new MuzzleLights(this.scene, slot, this.impacts, s.map)
    this.scene.add(this.impacts.batch)
    this.environment = createArena(this.scene, s, prefs.quality, this.lights, prefs)
    this.actors = new FieldActors(this.scene)
    this.view.setSkins(prefs.weaponSkins)
    this.actors.setWeaponSkins(prefs.weaponSkins)
    this.markers = new FieldMarkers(this.scene)
    this.effects = new FieldEffects(this.scene)
    this.scene.add(this.shots.pool)
    this.fx = cosmetic(prefs)
    this.scene.add(this.fx)
    for (const [index, q] of s.stations.entries()) {
      if (isCoin(s) || q.chalkHeight) continue
      if (isKino(s) && (q.kind === 'kino' || q.kind === 'door' || q.kind === 'bench')) continue
      const detail = station(q, 0.7)
      if (isKino(s) && q.kind === 'window' && q.normal) detail.group.translateZ(-theaterLane.sill)
      this.stations.push({ index, detail })
      this.scene.add(detail.group)
    }
  }

  setGraphics(prefs: Profile) {
    this.prefs = prefs
    this.view.setSkins(prefs.weaponSkins)
    this.actors.setWeaponSkins(prefs.weaponSkins)
    this.environment.setGraphics(prefs)
  }

  actor(id: number, character: string, infected: boolean) {
    return this.actors.load(id, character, infected)
  }

  async prepare(s: Match, preloadViewmodel = false) {
    await Promise.all([
      this.environment.ready,
      preloadViewmodel ? this.view.prepare(s.players[this.slot].weapon) : undefined,
      ...s.players.map((p) => this.actor(p.id, p.character, s.mode === 'zombies' && p.team > 0)),
    ])
    if (!this.disposed) this.impacts.bind(this.scene)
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
      this.lights.fire(
        e,
        view && ((ax, az, bx, bz) => sight(view, { x: ax, z: az, deck }, { x: bx, z: bz, deck }, eye)),
      )
    }
    if (e.cue === 'box' && e.id === this.slot) {
      const roll = s?.stations.find((q) => q.roll?.owner === this.slot)?.roll
      if (roll) void this.view.prepare(roll.weapon)
    }
    const impact = e.type === 'impact' ? this.impacts.add(e, this.t) : undefined
    if (e.type === 'hit' && e.target === this.slot && this.prefs.shake) this.shock = 0.16
    if (e.type === 'blast' && this.prefs.shake) this.shock = Math.max(this.shock, 0.24)
    this.effects.fromEvent(e, this.t, impact?.dust, impact && this.impacts.contact)
    return { occluded, cutoff: impact?.cutoff }
  }

  private emoteToken = 0
  private emote?: { actor: Character; until: number; stopAudio: () => void }
  private sharedEmotes = new Map<
    number,
    {
      event: MatchEmote
      actor: Character
      until: number
      playing: boolean
      audio?: HTMLAudioElement
    }
  >()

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
    return Boolean(emote?.playing && this.t < emote.until && this.actors.get(slot) === emote.actor)
  }

  get emoting() {
    return Boolean(this.emote && this.t < this.emote.until) || this.sharedPlaying(this.slot)
  }

  syncEmotes(s: Match, events: readonly MatchEmote[], musicVolume: number) {
    const listener = s.players[this.subject] ?? s.players[this.slot]
    for (const [slot, current] of this.sharedEmotes) {
      const matching = events.some(
        (event) =>
          event.slot === slot &&
          event.started === current.event.started &&
          event.id === current.event.id &&
          event.until > s.tick,
      )
      if (!matching || this.actors.get(slot) !== current.actor) this.clearSharedEmote(slot)
    }
    for (const event of events) {
      const player = s.players[event.slot]
      const actor = this.actors.get(event.slot)
      if (!player || !actor || !canEmote(player) || event.until <= s.tick) continue
      const gain = () =>
        event.slot === this.slot
          ? musicVolume
          : musicVolume *
            T.MathUtils.clamp(
              1 -
                Math.hypot(
                  player.x - listener.x,
                  player.z - listener.z,
                  (player.deck - listener.deck) * 2,
                ) /
                  18,
              0,
              1,
            )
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
      const record = {
        event,
        actor,
        until,
        playing: false,
        audio: undefined as HTMLAudioElement | undefined,
      }
      this.sharedEmotes.set(event.slot, record)
      const clip = entry.src ? loadDance(entry.src) : Promise.resolve(undefined)
      void clip
        .then((dance) => {
          if (this.sharedEmotes.get(event.slot) !== record || this.t >= until || this.disposed) return
          const elapsed = Math.max(0, (event.until - event.started) / 60 - (until - this.t))
          if (dance) actor.playDance(retargetDance(dance, actor.sharedSkeleton), elapsed)
          else actor.play(entry.clip)
          record.playing = true
          if (!entry.audio) return
          const audio = new Audio(entry.audio)
          record.audio = audio
          audio.volume = gain()
          audio.addEventListener(
            'loadedmetadata',
            () => {
              if (elapsed < audio.duration) audio.currentTime = elapsed
              else audio.pause()
            },
            { once: true },
          )
          void audio.play().catch(() => {})
        })
        .catch(() => {})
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
      this.emote = {
        actor,
        until: this.t + (dance?.duration ?? entry.duration),
        stopAudio: () => startAudio(),
      }
      startAudio(entry.audio)
    } catch {
      if (token === this.emoteToken) this.stopEmote()
    }
  }

  /** Trigger an immediate first-person shot flash/kick (used by online local shot prediction). */
  triggerLocalShot(weapon: Match['players'][number]['weapon'], upgraded: number) {
    this.view.triggerShot(weapon, upgraded, this.prefs.motion, this.prefs.reducedFlashes)
  }

  draw(r: T.WebGLRenderer, s: Match, dt: number, showWeapon = true, perf?: Perf, onlineLocal = false) {
    this.t += dt
    this.actors.warm(s, this.t)
    const t = this.t,
      self = s.players[this.slot]
    if (
      this.emote &&
      (!canEmote(self) || this.t >= this.emote.until || this.actors.get(self.id) !== this.emote.actor)
    )
      this.stopEmote()
    const posing = this.emoting
    const fp = !posing
    const me = fp ? spectatorTarget(s, this.slot, this.subject, this.controls.cycle) : self
    this.controls.cycle = 0
    this.subject = me.id
    const h = me.deck + me.jumpHeight
    const shake = Math.sin(t * 110) * this.shock
    this.shock *= Math.exp(-16 * dt)
    this.cam.aspect = innerWidth / innerHeight
    this.controls.rig.place(this.cam, me, dt, shake, me !== self)
    if (posing) {
      const bounds = isKino(s) ? galleryView(s, me.deck) : s
      let best = 0
      let cameraX = me.aimX,
        cameraZ = me.aimZ
      for (const angle of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) {
        const x = me.aimX * Math.cos(angle) - me.aimZ * Math.sin(angle)
        const z = me.aimX * Math.sin(angle) + me.aimZ * Math.cos(angle)
        for (const d of [2.65, 1.8, 1]) {
          if (d <= best) break
          if (!sight(bounds, me, { x: me.x + x * d, z: me.z + z * d, deck: me.deck }, 1.25)) continue
          best = d
          cameraX = x
          cameraZ = z
          break
        }
        if (best === 2.65) break
      }
      this.cam.position.set(
        me.x + cameraX * Math.max(0.65, best),
        me.deck + 1.25,
        me.z + cameraZ * Math.max(0.65, best),
      )
      this.cam.lookAt(me.x, me.deck + 0.88, me.z)
    }
    this.cam.updateProjectionMatrix()
    this.lights.update(
      dt,
      t,
      this.prefs.reducedFlashes || !this.prefs.motion,
      this.prefs.brightness,
      this.cam,
    )
    this.environment.update(this.prefs.motion ? t : 0, this.cam, s)
    this.actors.syncFirstPersonHidden(me.id, fp, this.cam)
    this.fx.position.set(me.x, h, me.z)
    this.fx.visible = me.hp > 0 && !fp
    for (const p of s.players) {
      const infected = s.mode === 'zombies' && p.team > 0
      const show = p === me || distance(p, me) < 65
      this.markers.updateDowned(p, Boolean(p.downed && p !== me && p.team === self.team))
      const a = this.actors.resolve(p, show, infected)
      if (!a) continue
      this.markers.updateActorMark(s, p, me, this.slot, show, fp, this.prefs.contrast, this.cam)
      a.root.visible = show && p.hp > 0
      const actorEmoting = (p === self && posing) || this.sharedPlaying(p.id)
      this.actors.syncEquipment(p, a, a.root.visible && !actorEmoting && !(fp && p === me), infected)
      if (!a.root.visible) continue
      a.root.position.set(p.x, p.deck + p.jumpHeight, p.z)
      a.root.scale.y = p.downed ? 0.34 : p.crouching ? 0.58 : 0.82
      const facing = Math.atan2(p.aimX, p.aimZ)
      const turn = facing - a.root.rotation.y
      a.root.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-24 * dt))
      const inbound = (s.lift || isKino(s)) && p.breach >= 0
      if (inbound && p.interacting) {
        const lean = (p.interacting / 1.55) ** 3 * 0.28
        a.root.position.x += p.aimX * lean
        a.root.position.z += p.aimZ * lean
      }
      this.actors.animate(p, a, dt, Boolean(inbound), actorEmoting, infected)
    }
    this.actors.updateRemoteFlashes(
      s,
      me.id,
      fp,
      this.cam,
      this.prefs.reducedFlashes || !this.prefs.motion,
    )
    this.stations.forEach(({ index, detail }) =>
      detail.update(s.stations[index], s.tick, this.prefs.motion),
    )
    this.drops(s, me, this.cam, this.prefs.motion ? t : 0)
    this.boxes.update(s, me, this.prefs.weaponSkins, this.prefs.motion ? t : 0)
    this.view.update(
      me,
      dt,
      this.prefs.motion,
      this.prefs.bob,
      this.prefs.reducedFlashes,
      !(onlineLocal && me.id === this.slot),
    )
    this.impacts.update(t)
    this.shots.update(
      s,
      this.cam,
      me.id,
      this.view.muzzleNdc(this.muzzle, this.cam.aspect),
      (owner, out) => this.actors.muzzlePosition(owner, out),
    )
    this.effects.update(s, t, this.prefs)
    const reset = r.info.autoReset
    if (reset) {
      r.info.reset()
      r.info.autoReset = false
    }
    try {
      perf?.beginDraw()
      this.post.render(r, this.scene, this.cam, this.prefs, dt)
      if (showWeapon && !posing) this.view.render(r)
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
    this.post.dispose()
    this.view.dispose()
    this.lights.dispose()
    this.environment.dispose()
    this.actors.dispose()
    this.markers.dispose()
    this.effects.dispose()
    this.boxes.dispose()
    this.scene.traverse((m) => {
      if (m instanceof T.Sprite) {
        m.material.map?.dispose()
        m.material.dispose()
      }
    })
    disposeTree(this.scene)
  }
}
