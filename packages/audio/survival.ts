import { versionedAsset } from '../assets/version'
import type { SurvivalEvent } from '../simulation/survival'
import { type Fire, isBoss } from '../simulation/survival-data'
import type { Point } from '../simulation/types'

// Survivors with their own recorded shot. Everyone else borrows one from their weapon class.
const voices: Record<string, string[]> = {
  c222: ['c222-1', 'c222-2', 'c222-3'],
  c225: ['c225-1', 'c225-2', 'c225-3'],
  c472: ['c225-1', 'c225-2', 'c225-3'],
  c511: ['c511-1', 'c511-2', 'c511-3'],
  c100: ['c100-1', 'c100-2'],
}
for (const code of 'c220 c470 c260 c016 c010 c011 c012 c015 c191 c223 c234'.split(' '))
  voices[code] = [code + '-1']
const classes: Record<Fire, string[]> = {
  AR: ['c010-1'],
  SMG: ['c234-1'],
  MG: ['c016-1'],
  SG: ['c011-1'],
  SR: ['c191-1'],
  RL: ['c012-1'],
  blade: ['c222-1', 'c222-2', 'c222-3'],
}
export function shotClips(character: string, fire: Fire) {
  return voices[character.split('_')[0]] ?? classes[fire]
}

const shared = [
  'slippers',
  'shock',
  'thunder',
  'missile',
  'missile-hit',
  'blade-hit',
  'levelup',
  'pick',
  'rapture-dead-1',
  'rapture-dead-2',
  'rapture-dead-3',
  'rapture-shot-1',
  'rapture-shot-2',
  'rapture-howl-1',
  'rapture-howl-2',
  'elite-howl',
  'elite-dead',
  'horde',
  'boss-appear',
  'boss-howl',
  'boss-dash',
  'boss-land',
  'boss-shot',
  'boss-dead',
]
const reach = 24
const maxVoices = 20

/** Owns one run's decoded clips. Everything stops and frees with the match track. */
export class SurvivalAudio {
  private readonly scope = new AbortController()
  private readonly bus: GainNode
  private readonly clips = new Map<string, AudioBuffer>()
  private readonly live = new Set<AudioBufferSourceNode>()
  private readonly last = new Map<string, number>()
  private readonly shots: string[]
  private readonly blade: boolean
  private turn = 0
  private level = 0
  private paused = false

  constructor(
    private readonly ctx: AudioContext,
    character: string,
    fire: Fire,
  ) {
    this.bus = ctx.createGain()
    // Dense hordes sum many clips. Hold the mix under full scale.
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -14
    limiter.ratio.value = 8
    this.bus.connect(limiter).connect(ctx.destination)
    this.shots = shotClips(character, fire)
    this.blade = fire === 'blade'
    for (const name of new Set([...this.shots, ...shared])) void this.load(name)
  }
  private async load(name: string) {
    const { signal } = this.scope
    try {
      const response = await fetch(versionedAsset('/survival/' + name + '.ogg'), { signal })
      if (!response.ok) throw Error('Sound HTTP ' + response.status)
      const buffer = await this.ctx.decodeAudioData(await response.arrayBuffer())
      if (!signal.aborted) this.clips.set(name, buffer)
    } catch (error) {
      if (!signal.aborted) console.warn('Survival sound unavailable: ' + name, error)
    }
  }
  mix(level: number, paused: boolean) {
    this.level = level
    this.paused = paused
    this.bus.gain.setTargetAtTime(paused ? 0 : level, this.ctx.currentTime, 0.03)
    if (!level) this.stop()
  }
  private stop() {
    for (const source of this.live) source.stop()
  }
  private play(name: string, gain: number, gap: number, at?: { dx: number; dz: number }) {
    const buffer = this.clips.get(name)
    const now = this.ctx.currentTime
    if (!buffer || !this.level || document.hidden) return
    if (now - (this.last.get(name) ?? -9) < gap || this.live.size >= maxVoices) return
    const distance = at ? Math.hypot(at.dx, at.dz) : 0
    if (distance > reach) return
    this.last.set(name, now)
    const source = this.ctx.createBufferSource()
    const volume = this.ctx.createGain()
    const pan = this.ctx.createStereoPanner()
    source.buffer = buffer
    source.playbackRate.value = 0.95 + Math.random() * 0.1
    volume.gain.value = gain * (1 - distance / reach) ** 1.5
    pan.pan.value = at ? Math.max(-0.85, Math.min(0.85, at.dx / 13)) : 0
    source.connect(volume).connect(pan).connect(this.bus)
    source.onended = () => {
      this.live.delete(source)
      source.disconnect()
      volume.disconnect()
      pan.disconnect()
    }
    this.live.add(source)
    source.start()
  }
  event(e: SurvivalEvent, hero: Point) {
    // Level-up and result cues play while the run itself is held.
    if (this.paused) return
    const at = { dx: e.x - hero.x, dz: e.z - hero.z }
    const turn = this.turn++
    switch (e.type) {
      case 'fire':
      case 'slash':
        this.play(this.shots[turn % this.shots.length], this.blade ? 0.5 : 0.34, 0.085)
        break
      case 'hit':
        if (this.blade) this.play('blade-hit', 0.26, 0.12, at)
        break
      case 'burst':
        this.play('missile-hit', 0.4, 0.09, at)
        break
      case 'death':
        if (e.kind && isBoss(e.kind)) this.play('boss-dead', 1, 1)
        else if (e.kind === 'elite') this.play('elite-dead', 0.9, 0.2)
        else this.play('rapture-dead-' + ((turn % 3) + 1), 0.24, 0.1, at)
        break
      case 'shock':
        this.play('shock', 0.5, 0.2)
        break
      case 'thunder':
        this.play('thunder', 0.42, 0.14, at)
        break
      case 'launch':
        this.play('missile', 0.36, 0.2)
        break
      case 'hostile':
        if (e.kind === 'crawler') this.play('rapture-shot-' + ((turn % 2) + 1), 0.4, 0.12, at)
        else this.play('boss-shot', 0.6, 0.4, at)
        break
      case 'levelup':
        this.play('levelup', 0.7, 0.2)
        break
      case 'horde':
        this.play('horde', 0.6, 4)
        this.play('rapture-howl-' + ((turn % 2) + 1), 0.5, 2)
        break
      case 'elite':
        this.play('elite-howl', 0.8, 1)
        break
      case 'boss':
        this.play('boss-appear', 0.9, 1)
        this.play('boss-howl', 0.9, 1)
        break
      case 'dash':
        this.play('boss-dash', 0.8, 0.5, at)
        break
      case 'slam':
        this.play('boss-land', 0.95, 0.4, at)
        break
    }
  }
  pick() {
    this.play('pick', 0.5, 0.1)
  }
  dispose() {
    this.scope.abort()
    this.stop()
    this.bus.disconnect()
    this.clips.clear()
  }
}
