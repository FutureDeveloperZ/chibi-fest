import { type Weapon, weapons } from '../simulation/weapons'

export const gunfireClips = ['AR', 'SG', 'RL', 'MG', 'SR', 'SMG', 'blast'] as const
type Clip = (typeof gunfireClips)[number] | `${Weapon}-${number}`

export function nextTake(previous?: number, random = Math.random()) {
  if (!previous) return 1
  return 1 + ((previous + Math.floor(random * 2)) % 3)
}

type Shot = { source: AudioBufferSourceNode; amp: GainNode }
type Action = 'fire' | 'impact' | 'blast'

/** Decode once on audio unlock. Keep the procedural voice for surface hits and failed loads. */
export class Gunfire {
  private noise: AudioBuffer
  private clips = new Map<Clip, AudioBuffer>()
  private active = new Set<AudioBufferSourceNode>()
  private previous = new Map<Weapon, number>()
  private shots = new Map<number, Shot>()
  private output: AudioNode
  readonly ready: Promise<void>
  constructor(private ctx: AudioContext) {
    // Bound simultaneous close-range fire without lookahead latency.
    const limiter = ctx.createWaveShaper()
    limiter.curve = Float32Array.from({ length: 4097 }, (_, i) => {
      const x = i / 2048 - 1
      return Math.abs(x) < 0.5 ? x : Math.sign(x) * (0.5 + 0.24 * Math.tanh((Math.abs(x) - 0.5) / 0.24))
    })
    limiter.connect(ctx.destination)
    this.output = limiter
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const data = this.noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    this.ready = this.loadBank()
  }

  private async load(name: Clip) {
    try {
      const url = name.includes('-')
        ? new URL(`./clips/${name}.ogg`, import.meta.url)
        : new URL(`./clips/${name}.wav`, import.meta.url)
      const response = await fetch(url)
      if (!response.ok) throw Error(String(response.status))
      this.clips.set(name, await this.ctx.decodeAudioData(await response.arrayBuffer()))
    } catch (error) {
      console.warn('Gunfire sample unavailable', name, error)
    }
  }

  private async loadBank() {
    const keys = Object.keys(weapons) as Weapon[]
    await Promise.all([
      this.load('blast'),
      ...keys.map(async (weapon) => {
        await Promise.all([1, 2, 3].map((i) => this.load(`${weapon}-${i}`)))
        if (![1, 2, 3].some((i) => this.clips.has(`${weapon}-${i}`))) {
          await this.load(weapon === 'HG' ? 'SMG' : weapon)
        }
      }),
    ])
  }
  stop() {
    for (const voice of this.active) voice.stop()
    this.active.clear()
    this.shots.clear()
  }
  play(
    weapon: Weapon,
    action: Action,
    pan: number,
    gain: number,
    theater: boolean,
    impactHz = 2600,
    muffled = false,
    distance = 0,
    shooter = -1,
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
    let sample = impact ? undefined : this.clips.get(clip)
    if (action === 'fire') {
      const previous = this.previous.get(weapon)
      const first = nextTake(previous)
      // While decoding, prefer any other available take before repeating.
      const choices = this.clips.has(`${weapon}-${first}`)
        ? [first]
        : [1, 2, 3].filter((i) => i !== previous).concat(previous ?? [])
      for (const take of choices) {
        const recording = this.clips.get(`${weapon}-${take}`)
        if (!recording) continue
        sample = recording
        this.previous.set(weapon, take)
        break
      }
      const last = this.shots.get(shooter)
      if (last) {
        last.amp.gain.setValueAtTime(last.amp.gain.value, t)
        last.amp.gain.linearRampToValueAtTime(0, t + 0.03)
        last.source.stop(t + 0.03)
      }
      this.shots.set(shooter, { source, amp })
    }
    source.buffer = sample ?? this.noise
    stereo.pan.value = Math.max(-1, Math.min(1, pan))
    const duration = impact ? 0.09 : tail * (theater ? 1.45 : 1)
    if (sample) {
      source.playbackRate.value = 0.97 + Math.random() * 0.06
      filter.type = 'lowpass'
      filter.frequency.value = muffled
        ? 950
        : Math.min(c.sampleRate * 0.45, (cutoff * 3 + 4000) / (1 + (distance / 12) ** 2))
      filter.Q.value = 0.35
      amp.gain.value = gain * level * (action === 'blast' ? 0.53 : 0.43)
    } else {
      filter.type = impact ? 'bandpass' : 'lowpass'
      filter.frequency.setValueAtTime(impact ? impactHz : cutoff * 2, t)
      filter.frequency.exponentialRampToValueAtTime(impact ? impactHz * 0.33 : 170, t + duration * 0.65)
      amp.gain.setValueAtTime(gain * level * (impact ? 0.14 : 0.55), t)
      amp.gain.exponentialRampToValueAtTime(0.00001, t + duration)
    }
    // Keep the close shot's full bandwidth. Only filter positional sounds and impacts.
    if (sample && action === 'fire' && !muffled && distance < 1) source.connect(amp)
    else source.connect(filter).connect(amp)
    amp.connect(stereo).connect(this.output)
    this.active.add(source)
    source.onended = () => {
      this.active.delete(source)
      if (this.shots.get(shooter)?.source === source) this.shots.delete(shooter)
      source.disconnect()
      filter.disconnect()
      amp.disconnect()
      stereo.disconnect()
    }
    if (sample) source.start(t)
    else source.start(t, Math.random() * 0.38, duration)
  }
}
