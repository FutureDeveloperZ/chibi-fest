import { versionedAsset } from '../assets/version'
import type { Profile } from '../progression'
import { boxFaces, boxStep } from '../simulation/mystery-box'
import { reloadTime } from '../simulation/roster'
import type { Survivor } from '../simulation/survival'
import type { GameEvent, Match, Weapon } from '../simulation/types'
import { weapons } from '../simulation/weapons'
import { resolveWeaponVariant, weaponClasses } from '../viewmodel/catalog'
import { gunRoom } from './acoustics'
import { Ambience } from './ambience'
import { Gunfire } from './gunfire'
import { SurvivalAudio } from './survival'
import { announcement, ZombieRadio } from './zombie-radio'
import { ZombieScore } from './zombie-score'

export class Sound {
  private gunfire?: Gunfire
  private ambience?: Ambience
  private ctx?: AudioContext
  private beat = 0
  private timer?: number
  private current = 'Play'
  private isPaused = false
  private boxSteps = new Map<number, number>()
  private score?: ZombieScore
  private radio?: ZombieRadio
  private hunt?: SurvivalAudio
  private danceAudio?: HTMLAudioElement

  dance = (src?: string) => {
    if (this.danceAudio) {
      this.danceAudio.pause()
      this.danceAudio.removeAttribute('src')
      this.danceAudio.load()
      this.danceAudio = undefined
    }
    if (!src) return
    const audio = new Audio(versionedAsset(src))
    this.danceAudio = audio
    audio.volume = Math.min(1, (this.profile.volume * this.profile.music) / 10000)
    audio.onended = () => {
      if (this.danceAudio === audio) this.dance()
    }
    void audio.play().catch(() => {
      if (this.danceAudio === audio) this.dance()
    })
  }
  constructor(private profile: Profile) {}
  get prefs() {
    return this.profile
  }
  set prefs(profile: Profile) {
    this.profile = profile
    this.preloadEquipped()
    this.mix()
  }
  private variantFor(weapon: Weapon) {
    return resolveWeaponVariant(weapon, this.profile.weaponSkins).id
  }
  private preloadEquipped() {
    if (!this.gunfire) return
    this.gunfire.preloadVariants(weaponClasses.map((w) => this.variantFor(w)))
  }
  get track() {
    return this.current
  }
  set track(next: string) {
    if (next === this.current) return
    this.gunfire?.stop()
    this.ambience?.dispose()
    this.ambience = undefined
    this.score?.dispose()
    this.score = undefined
    this.radio?.dispose()
    this.radio = undefined
    this.hunt?.dispose()
    this.hunt = undefined
    this.current = next
    this.isPaused = false
    this.mix()
  }
  set paused(value: boolean) {
    if (value) this.gunfire?.stop()
    this.isPaused = value
    this.mix()
  }
  private mix() {
    if (this.danceAudio)
      this.danceAudio.volume = Math.min(1, (this.profile.volume * this.profile.music) / 10000)
    if (!this.profile.volume || !this.profile.sfx) this.gunfire?.stop()
    if (!this.ctx) return
    const { volume, music, voice, sfx } = this.profile
    if (this.current === 'survival') {
      const level = (volume * music) / 10000
      if (level) this.score ??= new ZombieScore(this.ctx)
      this.score?.mix(level, this.isPaused)
      this.hunt?.mix((volume * sfx) / 10000, this.isPaused)
      return
    }
    if (this.current !== 'zombies') return
    this.ambience?.mix(this.isPaused ? 0 : (volume * sfx) / 10000)
    const level = (volume * music) / 10000
    if (level) this.score ??= new ZombieScore(this.ctx)
    this.score?.mix(level, this.isPaused)
    if (!this.radio && volume && (voice || sfx)) {
      this.radio = new ZombieRadio(this.ctx, (until) => this.score?.duck(until))
    }
    this.radio?.mix((volume * sfx) / 10000, (volume * voice) / 10000, this.isPaused)
  }
  /** Load one Survival run's clips. The next track change disposes them. */
  survival({ character, fire }: Survivor) {
    if (!this.ctx || this.current !== 'survival') return
    this.hunt?.dispose()
    this.hunt = new SurvivalAudio(this.ctx, character, fire)
    this.mix()
    return this.hunt
  }
  environment(s: Match, slot: number) {
    if (!this.ctx || s.mode !== 'zombies' || this.isPaused || !this.profile.sfx || !this.profile.volume)
      return
    if (!this.ambience) {
      this.ambience = new Ambience(this.ctx, s.map === 1)
      this.mix()
    }
    this.ambience.update(s, slot)
    this.rollTicks(s, slot)
  }
  /** One click per gun the box passes, falling in pitch as it slows, then a chord for the result. */
  private rollTicks(s: Match, slot: number) {
    const me = s.players[slot]
    for (const [i, q] of s.stations.entries()) {
      if (!q.roll) {
        this.boxSteps.delete(i)
        continue
      }
      const now = boxStep(s.tick - (q.openedAt ?? 0))
      const last = this.boxSteps.get(i)
      this.boxSteps.set(i, now)
      const distance = Math.hypot(q.x - me.x, q.z - me.z)
      if (last === undefined || last === now || distance > 14) continue
      const pan = (-me.aimZ * (q.x - me.x) + me.aimX * (q.z - me.z)) / Math.max(3, distance)
      const near = (1 - distance / 14) ** 1.5
      if (now < boxFaces) this.note(1240 - 18 * now, 0.045, 0.13 * near, 'sfx', 820 - 12 * now, pan)
      else
        for (const tone of q.roll.weapon === 'BLADE' ? [440, 554, 659, 880] : [523, 659, 784])
          this.note(tone, 0.8, 0.09 * near, 'sfx', tone, pan)
    }
  }
  localShot(weapon: Weapon, s: Match, slot: number) {
    if (this.isPaused || document.hidden || !this.ctx || !this.profile.volume || !this.profile.sfx)
      return
    if (!this.gunfire) {
      this.gunfire = new Gunfire(this.ctx)
      this.preloadEquipped()
    }
    const gain = (this.prefs.volume * this.prefs.sfx) / 10000
    this.gunfire.play(
      weapon,
      'fire',
      0,
      gain,
      s.map === 1,
      undefined,
      false,
      0,
      -1,
      gunRoom(s.map, s.players[slot]),
      this.variantFor(weapon),
    )
  }
  event(
    s: Match,
    e: GameEvent,
    slot: number,
    feedback?: { cutoff?: number; occluded: boolean },
    skipLocalFire = false,
  ) {
    if (this.isPaused || document.hidden) return
    if (skipLocalFire && e.type === 'fire' && e.id === slot && e.weapon) return
    const call = announcement(s, e, slot)
    if (call) {
      this.radio?.call(call)
      return
    }
    if (e.cue) return
    const me = s.players[slot]
    const dx = e.x - me.x,
      dz = e.z - me.z,
      distance = Math.hypot(dx, dz)
    const pan = (-me.aimZ * dx + me.aimX * dz) / Math.max(3, distance)
    if (e.weapon && (e.type === 'fire' || e.type === 'impact' || e.type === 'blast') && this.ctx) {
      if (distance >= 32) return
      if (!this.gunfire) {
        this.gunfire = new Gunfire(this.ctx)
        this.preloadEquipped()
      }
      const gain =
        ((feedback?.occluded ? 0.22 : 1) *
          (1 - distance / 32) ** 2 *
          this.prefs.volume *
          this.prefs.sfx) /
        10000
      this.gunfire.play(
        e.weapon,
        e.type,
        pan,
        gain,
        s.mode === 'zombies' && s.map === 1,
        feedback?.cutoff,
        feedback?.occluded,
        distance,
        e.id === slot ? -1 : e.id,
        e.type === 'fire'
          ? gunRoom(s.map, { x: e.x, z: e.z, deck: s.players[e.id]?.deck ?? e.deck })
          : undefined,
        e.type === 'fire' ? this.variantFor(e.weapon) : undefined,
      )
      return
    }
    if (e.type === 'reload' && this.ctx && distance < 22) {
      const actor = s.players[e.id]
      const weapon = e.weapon ?? actor?.weapon
      if (weapon) {
        if (!this.gunfire) {
          this.gunfire = new Gunfire(this.ctx)
          this.preloadEquipped()
        }
        const gain =
          ((feedback?.occluded ? 0.3 : 1) *
            (1 - distance / 22) ** 2 *
            this.prefs.volume *
            this.prefs.sfx) /
          10000
        const rate = actor ? weapons[weapon].reload / Math.max(0.25, reloadTime(actor)) : 1
        if (
          this.gunfire.playReload(this.variantFor(weapon), pan, gain, distance, feedback?.occluded, rate)
        )
          return
      }
    }
    if (e.type === 'hit' && e.id === slot) {
      if (e.head) {
        this.note(1380, 0.085, 0.24, 'sfx', 1840, pan)
        this.note(920, 0.055, 0.16, 'sfx', 1240, pan)
      } else {
        this.note(1040, 0.042, 0.16, 'sfx', 720, 0)
      }
      return
    }
    if (distance < 18) this.cue(e.type, pan)
  }
  unlock = () => {
    this.ctx ??= new AudioContext()
    if (!this.gunfire) {
      this.gunfire = new Gunfire(this.ctx)
      this.preloadEquipped()
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume()
    this.mix()
    if (!this.timer) this.timer = window.setInterval(() => this.music(), 190)
  }
  private note(
    freq: number,
    duration: number,
    level: number,
    bus: 'music' | 'ui' | 'sfx',
    end = freq,
    pan = 0,
  ) {
    const c = this.ctx
    if (!c || document.hidden || !this.prefs[bus] || !this.prefs.volume) return
    const t = c.currentTime,
      g = c.createGain(),
      o = c.createOscillator(),
      s = c.createStereoPanner()
    s.pan.value = Math.min(1, Math.max(-1, pan))
    o.type = bus === 'sfx' ? 'triangle' : 'sine'
    o.frequency.setValueAtTime(freq, t)
    o.frequency.exponentialRampToValueAtTime(end, t + duration)
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime((level * this.prefs.volume * this.prefs[bus]) / 10000, t + 0.008)
    g.gain.exponentialRampToValueAtTime(0.00001, t + duration)
    o.connect(g).connect(s).connect(c.destination)
    o.start()
    o.stop(t + duration + 0.01)
  }
  private music() {
    if (this.track === 'zombies' || this.track === 'survival' || this.danceAudio) return
    const n = this.beat++,
      base = this.track === 'Play' ? 220 : 146.83 + this.track.length * 4
    const root = base * [1, 0.75, 0.84, 0.667][(n >> 4) % 4]
    if (n % 4 === 0) this.note(root / 2, 0.9, 0.26, 'music')
    if (n % 8 !== 5) this.note(root * [2, 3, 4, 3, 2.52, 2, 1.5, 3][n % 8], 0.55, 0.095, 'music')
    if (this.track !== 'Play' && n % 2 === 0) this.note(120, 0.12, 0.19, 'music', 38)
  }
  click = () => {
    this.unlock()
    this.note(660, 0.12, 0.11, 'ui', 990)
  }
  cue(type: string, pan = 0) {
    if (type === 'splinter') {
      this.note(163, 0.33, 0.4, 'sfx', 39, pan)
      this.note(976, 0.13, 0.08, 'sfx', 174, pan)
    } else if (type === 'liftMove') {
      this.note(46, 2.6, 0.28, 'sfx', 96, pan)
      this.note(127, 0.45, 0.16, 'sfx', 38, pan)
    } else if (type === 'liftArrive') {
      this.note(698, 1, 0.16, 'sfx', 698, pan)
      this.note(1046, 0.8, 0.09, 'sfx', 1046, pan)
    } else if (type === 'fire') this.note(320, 0.1, 0.12, 'sfx', 52, pan)
    else if (['hit', 'death', 'blast'].includes(type)) this.note(150, 0.24, 0.25, 'sfx', 32, pan)
    else if (type === 'dash') this.note(200, 0.17, 0.11, 'sfx', 880, pan)
    else if (type !== 'spawn') this.note(660, 0.22, 0.12, 'sfx', 1320, pan)
  }
  finish(win: boolean) {
    ;[1, 1.25, 1.5, 2].forEach((r, i) =>
      setTimeout(() => this.note(win ? 440 * r : 440 / r, 0.68, 0.18, 'music'), i * 125),
    )
  }
}
