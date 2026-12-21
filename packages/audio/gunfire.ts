import { type Weapon, weapons } from '../simulation/weapons'

export const gunfireClips = ['AR', 'SG', 'RL', 'MG', 'SR', 'SMG', 'blast'] as const
type Clip = (typeof gunfireClips)[number]
type Action = 'fire' | 'impact' | 'blast'

/** Decode once on audio unlock. Keep the procedural voice for surface hits and failed loads. */
export class Gunfire {
  private noise: AudioBuffer
  private clips = new Map<Clip, AudioBuffer>()
  private active = new Set<AudioBufferSourceNode>()
  readonly ready: Promise<void>
  constructor(private ctx: AudioContext) {
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const data = this.noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    this.ready = Promise.all(
      gunfireClips.map(async (name) => {
        try {
          const response = await fetch(new URL(`./clips/${name}.wav`, import.meta.url))
          if (!response.ok) throw Error(String(response.status))
          this.clips.set(name, await ctx.decodeAudioData(await response.arrayBuffer()))
        } catch (error) {
          console.warn('Gunfire sample unavailable', name, error)
        }
      }),
    ).then(() => {})
  }
  stop() {
    for (const voice of this.active) voice.stop()
    this.active.clear()
  }
  play(
    weapon: Weapon,
    action: Action,
    pan: number,
    gain: number,
    theater: boolean,
    impactHz = 2600,
    muffled = false,
  ) {
    const impact = action === 'impact'
    if (gain <= 0 || this.active.size >= (impact ? 18 : 28)) return
    const [cutoff, tail, level] = weapons[weapon].sound
    const c = this.ctx,
      t = c.currentTime
    const source = c.createBufferSource(),
      filter = c.createBiquadFilter(),
      amp = c.createGain(),
      stereo = c.createStereoPanner()
    const clip = action === 'blast' ? 'blast' : weapon === 'HG' ? 'SMG' : weapon
    const sample = impact ? undefined : this.clips.get(clip)
    source.buffer = sample ?? this.noise
    stereo.pan.value = Math.max(-1, Math.min(1, pan))
    const duration = impact ? 0.09 : tail * (theater ? 1.45 : 1)
    if (sample) {
      source.playbackRate.value = (0.97 + Math.random() * 0.06) * (theater ? 0.98 : 1)
      filter.type = 'lowpass'
      filter.frequency.value = muffled ? 950 : Math.min(c.sampleRate * 0.45, cutoff * 3 + 4000)
      filter.Q.value = 0.35
      amp.gain.value = gain * level * (action === 'blast' ? 0.53 : 0.43)
    } else {
      filter.type = impact ? 'bandpass' : 'lowpass'
      filter.frequency.setValueAtTime(impact ? impactHz : cutoff * 2, t)
      filter.frequency.exponentialRampToValueAtTime(impact ? impactHz * 0.33 : 170, t + duration * 0.65)
      amp.gain.setValueAtTime(gain * level * (impact ? 0.14 : 0.55), t)
      amp.gain.exponentialRampToValueAtTime(0.00001, t + duration)
    }
    source.connect(filter).connect(amp).connect(stereo).connect(c.destination)
    this.active.add(source)
    source.onended = () => {
      this.active.delete(source)
      source.disconnect()
      filter.disconnect()
      amp.disconnect()
      stereo.disconnect()
    }
    if (sample) source.start(t)
    else source.start(t, Math.random() * 0.38, duration)
  }
}
