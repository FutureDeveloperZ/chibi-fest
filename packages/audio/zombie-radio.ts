import type { DropKind } from '../simulation/drops'
import type { GameEvent, Match } from '../simulation/types'
import cues from './clips/cues.json' with { type: 'json' }

type Bank = keyof typeof cues
type Effect = keyof typeof cues.effects
type Line = keyof typeof cues.announcer
const variants = {
  ammo: ['ammo', 'ammo2'],
  double: ['double', 'double2'],
  purge: ['purge', 'purge2'],
  repair: ['repair', 'repair2'],
  first: ['first'],
  wave: ['wave', 'wave2', 'wave3'],
  alert: ['alert'],
  clear: ['clear', 'clear2', 'clear3'],
} as const satisfies Record<DropKind | 'first' | 'wave' | 'alert' | 'clear', readonly Line[]>

interface Call {
  effect: Effect
  voice?: 'announcer'
  line?: keyof typeof variants
}

/** Team rewards travel over the radio. Station sounds stay with the user of the station. */
export function announcement(s: Match, e: GameEvent, slot: number): Call | undefined {
  if (s.mode !== 'zombies') return
  const voice = 'announcer'
  if (e.type === 'round') {
    const effect = s.round % 5 === 0 ? 'alert' : 'wave'
    return { effect, voice, line: s.round === 1 ? 'first' : effect }
  }
  if (e.type === 'score') return { effect: 'clear', voice, line: 'clear' }
  if (!e.cue) return
  if (
    e.type === 'pickup' &&
    (e.cue === 'ammo' || e.cue === 'double' || e.cue === 'purge' || e.cue === 'repair')
  )
    return { effect: e.cue, voice, line: e.cue }
  if (
    e.type === 'interact' &&
    (e.id === slot || e.cue === 'power' || (e.cue === 'teleport' && s.players[slot]?.boothUntil))
  )
    return { effect: e.cue }
}

/** A match owns one stereo effects bank and one shared announcer bank.
 * Use the Web Audio clock to space calls and discard stale loads on pause or exit. */
export class ZombieRadio {
  private readonly scope = new AbortController()
  private readonly banks = new Map<Bank, Promise<AudioBuffer | undefined>>()
  private readonly playing = new Set<AudioBufferSourceNode>()
  private readonly takes = new Map<string, number>()
  private readonly effects: GainNode
  private readonly speech: GainNode
  private readonly limiter: DynamicsCompressorNode
  private paused = false
  private generation = 0
  private voiceUntil = 0
  private fxUntil = 0

  constructor(
    private ctx: AudioContext,
    private duck: (until: number) => void,
  ) {
    this.effects = ctx.createGain()
    this.speech = ctx.createGain()
    this.limiter = ctx.createDynamicsCompressor()
    this.limiter.threshold.value = -7
    this.limiter.ratio.value = 6
    this.limiter.knee.value = 5
    this.limiter.attack.value = 0.004
    this.limiter.release.value = 0.14
    this.limiter.connect(ctx.destination)
    this.effects.connect(this.limiter)
    this.speech.connect(this.limiter)
    document.addEventListener('visibilitychange', this.stop, { signal: this.scope.signal })
  }

  private load(bank: Bank) {
    const cached = this.banks.get(bank)
    if (cached) return cached
    const request = fetch(new URL(`./clips/${bank}.mp3`, import.meta.url), { signal: this.scope.signal })
      .then(async (r) => {
        if (!r.ok) throw Error('Audio HTTP ' + r.status)
        return this.ctx.decodeAudioData(await r.arrayBuffer())
      })
      .catch((error) => {
        if (!this.scope.signal.aborted) console.warn('Zombies audio unavailable', bank, error)
        return undefined
      })
    this.banks.set(bank, request)
    return request
  }

  mix(effects: number, speech: number, paused: boolean) {
    this.effects.gain.value = effects
    this.speech.gain.value = speech
    this.paused = paused
    if (paused || !(speech || effects)) this.stop()
    if (effects) void this.load('effects')
    if (speech) void this.load('announcer')
  }

  private async play(bank: Bank, clip: number[], channel: GainNode, when: number) {
    const token = this.generation
    const buffer = await this.load(bank)
    if (
      !buffer ||
      token !== this.generation ||
      this.ctx.currentTime > when + 0.65 ||
      !channel.gain.value
    )
      return
    const node = this.ctx.createBufferSource()
    node.buffer = buffer
    node.connect(channel)
    this.playing.add(node)
    node.onended = () => {
      this.playing.delete(node)
      node.disconnect()
    }
    node.start(when, clip[0], clip[1])
    if (channel === this.speech) this.duck(when + clip[1])
  }

  call({ effect, voice, line }: Call) {
    if (this.paused || document.hidden || this.scope.signal.aborted) return
    const now = this.ctx.currentTime
    // Give simultaneous rewards distinct transients, but don't build an audio backlog.
    if (this.effects.gain.value) {
      const when = Math.min(now + 0.36, Math.max(now, this.fxUntil))
      this.fxUntil = when + 0.115
      void this.play('effects', cues.effects[effect], this.effects, when)
    }
    if (!voice || !line || !this.speech.gain.value) return
    const lead = effect === 'alert' ? 0.99 : effect === 'wave' ? 0.48 : effect === 'clear' ? 0.38 : 0.26
    const when = Math.max(now + lead, this.voiceUntil)
    if (when > now + 1.9) return
    const key = voice + ':' + line
    const options = variants[line]
    const index = this.takes.get(key) ?? 0
    this.takes.set(key, (index + 1) % options.length)
    const clip = cues[voice][options[index]]
    this.voiceUntil = when + clip[1] + 0.095
    void this.play(voice, clip, this.speech, when)
  }

  private stop = () => {
    this.generation++
    for (const source of this.playing) source.stop()
    this.playing.clear()
    this.voiceUntil = this.fxUntil = 0
  }

  dispose() {
    this.scope.abort()
    this.stop()
    this.effects.disconnect()
    this.speech.disconnect()
    this.limiter.disconnect()
    this.banks.clear()
  }
}
