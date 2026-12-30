import { save } from '../../../../../packages/progression/minigames'
import { asset } from './assets'

const ext = () =>
  document.createElement('audio').canPlayType('audio/ogg; codecs="vorbis"') ? 'ogg' : 'mp3'
export type Bgm = 'title' | 'stage1' | 'stage2' | 'stage3' | 'stage4'

/** One per mounted view. dispose() is final. */
export class Sound {
  private readonly ext = ext()
  private readonly gone = new AbortController()
  private ctx: AudioContext | null = null
  private music!: GainNode
  private effects!: GainNode
  private readonly buffers = new Map<string, Promise<AudioBuffer>>()
  private bgm: { name: Bgm; gain: GainNode; nodes: AudioBufferSourceNode[] } | null = null
  private wanted: Bgm | null = null
  private readonly loops = new Map<string, { gain: GainNode; node: AudioBufferSourceNode | null }>()

  constructor(private muted = false) {}

  setMuted(muted: boolean) {
    this.muted = muted
    this.applyVolume()
  }

  /** Browsers only allow sound after a gesture, so this runs on the first press. */
  unlock() {
    if (this.gone.signal.aborted) return
    if (!this.ctx) {
      this.ctx = new AudioContext()
      this.music = this.ctx.createGain()
      this.effects = this.ctx.createGain()
      this.music.connect(this.ctx.destination)
      this.effects.connect(this.ctx.destination)
      this.applyVolume()
      for (const n of [
        'count',
        'count_start',
        'drift_in',
        'drift_out',
        'drift_ice_in',
        'drift_ice_out',
        'item_coin',
        'item_fuel',
        'item_fever',
        'fever',
        'fever_end',
        'warning_5sec',
        'warning_3sec',
        'ui_btn',
        'ui_x_btn',
        'ui_select_btn',
      ])
        this.buffer(n).catch(() => {})
      if (this.wanted) {
        const w = this.wanted
        this.wanted = null
        void this.play(w)
      }
    }
    if (this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume()
  }

  applyVolume() {
    if (!this.ctx) return
    this.music.gain.value = save.music && !this.muted ? 0.55 : 0
    this.effects.gain.value = save.sfx && !this.muted ? 0.8 : 0
  }

  hidden(hidden: boolean) {
    if (this.ctx) void (hidden ? this.ctx.suspend() : this.ctx.resume())
  }

  private buffer(name: string) {
    let b = this.buffers.get(name)
    if (!b) {
      const ctx = this.ctx!
      b = fetch(asset(`audio/${name}.${this.ext}`), { signal: this.gone.signal })
        .then((r) => {
          if (!r.ok) throw new Error(`${name}: ${r.status}`)
          return r.arrayBuffer()
        })
        .then((d) => ctx.decodeAudioData(d))
      this.buffers.set(name, b)
      b.catch(() => this.buffers.delete(name)) // allow a retry after a network failure
    }
    return b
  }

  /** Plays the intro once, then joins the loop on the exact sample. */
  async play(name: Bgm) {
    if (this.wanted === name) return
    this.wanted = name
    if (!this.ctx) return
    const [intro, loop] = await Promise.all([
      this.buffer(`bgm_${name}_intro`),
      this.buffer(`bgm_${name}_loop`),
    ]).catch(() => [null, null])
    if (!intro || !loop || this.wanted !== name || !this.ctx) return
    const ctx = this.ctx,
      at = ctx.currentTime + 0.05
    this.fadeOut(0.6)
    const gain = ctx.createGain()
    gain.connect(this.music)
    const a = ctx.createBufferSource(),
      b = ctx.createBufferSource()
    a.buffer = intro
    b.buffer = loop
    b.loop = true
    a.connect(gain)
    b.connect(gain)
    a.start(at)
    b.start(at + intro.duration)
    this.bgm = { name, gain, nodes: [a, b] }
  }

  private fadeOut(seconds: number) {
    const old = this.bgm
    this.bgm = null
    if (!old || !this.ctx) return
    const t = this.ctx.currentTime
    old.gain.gain.setValueAtTime(1, t)
    old.gain.gain.linearRampToValueAtTime(0, t + seconds)
    for (const n of old.nodes) n.stop(t + seconds)
  }

  sfx(name: string, volume = 1, rate = 1) {
    if (!this.ctx || !save.sfx || this.muted) return
    void this.buffer(name)
      .then((b) => {
        if (!this.ctx) return
        const n = this.ctx.createBufferSource(),
          g = this.ctx.createGain()
        n.buffer = b
        n.playbackRate.value = rate
        g.gain.value = volume
        n.connect(g).connect(this.effects)
        n.start()
      })
      .catch(() => {})
  }

  /** Sets the level of an engine or weather loop. Zero fades it out. */
  loop(name: string, volume: number) {
    if (!this.ctx) return
    let l = this.loops.get(name)
    if (!l) {
      if (volume === 0) return
      l = { gain: this.ctx.createGain(), node: null }
      l.gain.gain.value = 0
      l.gain.connect(this.effects)
      this.loops.set(name, l)
      const entry = l
      void this.buffer(name)
        .then((b) => {
          if (!this.ctx) return
          const n = this.ctx.createBufferSource()
          n.buffer = b
          n.loop = true
          n.connect(entry.gain)
          n.start()
          entry.node = n
        })
        .catch(() => this.loops.delete(name))
    }
    l.gain.gain.setTargetAtTime(volume, this.ctx.currentTime, 0.08)
  }
  silence() {
    for (const name of this.loops.keys()) this.loop(name, 0)
  }

  /** Stops every source, drops the decoded audio and releases the audio device. */
  dispose() {
    this.gone.abort()
    this.wanted = null
    const ctx = this.ctx
    this.ctx = null
    for (const n of this.bgm?.nodes ?? []) n.stop()
    for (const l of this.loops.values()) l.node?.stop()
    this.bgm = null
    this.loops.clear()
    this.buffers.clear()
    void ctx?.close()
  }
}
