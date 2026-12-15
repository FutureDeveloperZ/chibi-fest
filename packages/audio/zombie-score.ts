/** Last Flight. One 24-bar period at 75 BPM, with matching audio on each side of the loop. */
const start = 0.4
const duration = (24 * 4 * 60) / 75
const trackURL = new URL('./last-flight.mp3', import.meta.url).href
const fade = 0.09

/** Own just the active match's decoded audio. All scheduling uses the audio clock. */
export class ZombieScore {
  private readonly scope = new AbortController()
  private buffer?: AudioBuffer
  private playing?: { source: AudioBufferSourceNode; gain: GainNode; origin: number }
  private cursor = 0
  private volume = 0
  private paused = false

  constructor(private readonly ctx: AudioContext) {
    const { signal } = this.scope
    document.addEventListener('visibilitychange', this.sync, { signal })
    void this.load(signal).catch((error: unknown) => {
      if (!signal.aborted) console.warn('Zombies music unavailable', error)
    })
  }

  private async load(signal: AbortSignal) {
    const response = await fetch(trackURL, { signal })
    if (!response.ok) throw Error('Music HTTP ' + response.status)
    const buffer = await this.ctx.decodeAudioData(await response.arrayBuffer())
    if (signal.aborted) return
    this.buffer = buffer
    this.sync()
  }

  mix(volume: number, paused: boolean) {
    if (this.volume === volume && this.paused === paused) return
    this.volume = volume
    this.paused = paused
    this.sync()
  }

  /** Lower the score under the squad channel without restarting the loop. */
  duck(until: number) {
    if (!this.playing) return
    const now = this.ctx.currentTime
    const level = this.playing.gain.gain
    level.cancelScheduledValues(now)
    level.setTargetAtTime(this.volume * 0.16, now, 0.055)
    level.setTargetAtTime(this.volume * 0.36, until, 0.19)
  }

  private sync = () => {
    if (!this.buffer) return
    if (this.paused || document.hidden || !this.volume) return this.stop()
    const now = this.ctx.currentTime
    if (!this.playing) {
      const source = this.ctx.createBufferSource()
      const gain = this.ctx.createGain()
      gain.gain.value = 0
      source.buffer = this.buffer
      source.loop = true
      source.loopStart = start
      source.loopEnd = start + duration
      source.connect(gain).connect(this.ctx.destination)
      source.onended = () => {
        source.disconnect()
        gain.disconnect()
      }
      source.start(now, start + this.cursor)
      this.playing = { source, gain, origin: now - this.cursor }
    }
    const level = this.playing.gain.gain
    level.cancelScheduledValues(now)
    level.setTargetAtTime(this.volume * 0.36, now, 0.08)
  }

  private stop() {
    if (!this.playing) return
    const { source, gain, origin } = this.playing
    const now = this.ctx.currentTime
    this.cursor = (now - origin) % duration
    gain.gain.cancelScheduledValues(now)
    gain.gain.setValueAtTime(gain.gain.value, now)
    gain.gain.linearRampToValueAtTime(0, now + fade)
    source.stop(now + fade)
    this.playing = undefined
  }

  dispose() {
    this.scope.abort()
    this.stop()
    this.buffer = undefined
  }
}
