import type { Profile } from '../progression'
import { ZombieScore } from './zombie-score'

export class Sound {
  private ctx?: AudioContext
  private beat = 0
  private timer?: number
  private current = 'Play'
  private isPaused = false
  private score?: ZombieScore
  constructor(private profile: Profile) {}
  get prefs() {
    return this.profile
  }
  set prefs(profile: Profile) {
    this.profile = profile
    this.mix()
  }
  get track() {
    return this.current
  }
  set track(next: string) {
    if (next === this.current) return
    this.score?.dispose()
    this.score = undefined
    this.current = next
    this.isPaused = false
    this.mix()
  }
  set paused(value: boolean) {
    this.isPaused = value
    this.mix()
  }
  private mix() {
    if (this.current !== 'zombies' || !this.ctx) return
    const { volume, music } = this.profile
    const level = (volume * music) / 10000
    if (level) this.score ??= new ZombieScore(this.ctx)
    this.score?.mix(level, this.isPaused)
  }
  unlock = () => {
    this.ctx ??= new AudioContext()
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
    if (this.track === 'zombies') return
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
