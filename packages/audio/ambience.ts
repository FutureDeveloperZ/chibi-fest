import type { Match } from '../simulation/types'

/** Two low, detuned harmonics follow existing powered machines in the room. */
export class Ambience {
  private gain: GainNode
  private pan: StereoPannerNode
  private tones: OscillatorNode[]
  private volume = 0
  private range = 0
  private scope = new AbortController()
  constructor(
    private ctx: AudioContext,
    theater: boolean,
  ) {
    this.gain = ctx.createGain()
    this.gain.gain.value = 0
    this.pan = ctx.createStereoPanner()
    this.gain.connect(this.pan).connect(ctx.destination)
    this.tones = (theater ? [59.8, 120.3] : [60.2, 119.6]).map((hz) => {
      const voice = ctx.createOscillator()
      voice.frequency.value = hz
      voice.connect(this.gain)
      voice.start()
      return voice
    })
    document.addEventListener('visibilitychange', this.sync, { signal: this.scope.signal })
  }
  private sync = () => {
    this.gain.gain.setTargetAtTime(
      document.hidden ? 0 : this.volume * this.range * 0.014,
      this.ctx.currentTime,
      0.08,
    )
  }
  mix(level: number) {
    this.volume = level
    this.sync()
  }
  update(s: Match, slot: number) {
    const p = s.players[slot]
    let nearest = 10,
      pan = 0
    for (const q of s.stations) {
      if (q.device !== 'power' && q.device !== 'perk' && q.kind !== 'bench') continue
      const x = q.x - p.x,
        z = q.z - p.z
      const d = Math.hypot(x, z, (q.deck ?? 0) - p.deck)
      if (d >= nearest) continue
      nearest = d
      pan = (-p.aimZ * x + p.aimX * z) / Math.max(1, d)
    }
    this.range = (1 - nearest / 10) ** 2
    this.pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), this.ctx.currentTime, 0.08)
    this.sync()
  }
  dispose() {
    this.scope.abort()
    for (const voice of this.tones) {
      voice.stop()
      voice.disconnect()
    }
    this.gain.disconnect()
    this.pan.disconnect()
  }
}
