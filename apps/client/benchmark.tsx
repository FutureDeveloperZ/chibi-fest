import { useEffect, useState } from 'react'
import type { Sound } from '../../packages/audio'
import type { Field } from '../../packages/engine/field'
import { summarize, type FrameSample, type Perf } from '../../packages/engine/perf'
import type { Rig } from '../../packages/engine/rigs'
import type { Stage } from '../../packages/engine/stage'
import type { Profile } from '../../packages/progression'
import type { Input, Match } from '../../packages/simulation/types'
import {
  benchmarkProfile,
  benchmarkState,
  scenarios,
  seed,
  zombieWalk,
  type Scenario,
} from './benchmark-scenarios'
import { Battle } from './play'

const warmup = 8000
const duration = 30_000

const fixed = (n?: number) => (n === undefined ? 'n/a' : n.toFixed(2))
const columns = ['sim', 'events', 'net', 'draw', 'ui', 'gpu', 'idle', 'calls', 'triangles'] as const

export class BenchmarkMatch {
  readonly match: Match
  readonly samples: FrameSample[] = []
  private readonly startTick: number
  private readonly walk?: ReturnType<typeof zombieWalk>
  private warmed = 0
  private measured = 0
  private milestone = ''
  skipDelta = true

  constructor(
    readonly scenario: Scenario,
    private perf: Perf,
    private done: () => void,
    readonly fail: (error?: unknown) => void,
  ) {
    this.match = benchmarkState(scenario)
    this.startTick = this.match.tick
    if (this.match.mode === 'zombies') this.walk = zombieWalk(this.match)
    if (this.match.mode === 'cube_chase') this.match.target = Number.MAX_SAFE_INTEGER
  }

  private heading() {
    return ((this.match.tick - this.startTick) * Math.PI) / (60 * 10)
  }

  input(): Input {
    const elapsed = this.match.tick - this.startTick
    const leg = Math.floor(elapsed / 240) % 4
    const yaw = this.heading()
    const match = this.match
    match.players[0].protection = 2
    if (this.walk) Object.assign(match.players[0], this.walk())
    return {
      x: this.walk ? 0 : [0, 1, 0, -1][leg],
      z: this.walk ? 0 : [-1, 0, 1, 0][leg],
      aimX: Math.sin(yaw),
      aimZ: -Math.cos(yaw),
      pitch: 0,
      interact: match.mode === 'royale' && match.players[0].height === 60,
    }
  }

  camera(field: Field, rig: Rig) {
    rig.yaw = this.heading()
    rig.pitch = 0
    field.topDownHeading = rig.yaw
  }

  sample(sample: FrameSample) {
    const warming = this.warmed < warmup
    if (warming) this.warmed += sample.frame
    else {
      this.samples.push(sample)
      this.measured += sample.frame
    }
    const status = warming
      ? `Warm-up ${Math.min(8, Math.ceil(this.warmed / 1000))}/8 s`
      : `Measuring ${Math.min(30, Math.ceil(this.measured / 1000))}/30 s`
    if (status !== this.milestone) {
      this.milestone = status
      this.perf.progress(`${this.scenario.name} · ${status}`)
    }
    if (this.measured < duration) return false
    this.done()
    return true
  }
}

function report(header: string, runs: BenchmarkMatch[]) {
  const slowdown =
    summarize(runs.at(-1)!.samples, 'frame').mean! / summarize(runs[0].samples, 'frame').mean! - 1
  return [
    header,
    `Low · fixed 0.68 resolution × capped DPR · 60 Hz simulation · seed ${seed} · milliseconds`,
    'Map | FPS | frame mean/p50/p95/p99/worst | steps/frame | sim | events | net | draw | UI | GPU | idle | calls | tris',
    ...runs.map(({ scenario, samples }, i) => {
      const f = summarize(samples, 'frame')
      const name = i === runs.length - 1 ? scenario.name + ' (repeat)' : scenario.name
      return [
        name,
        fixed(1000 / f.mean!),
        [f.mean, f.p50, f.p95, f.p99, f.worst].map(fixed).join('/'),
        fixed(summarize(samples, 'steps').mean),
        ...columns.map((k) => fixed(summarize(samples, k).mean)),
      ].join(' | ')
    }),
    `First map repeat: ${(slowdown * 100).toFixed(1)}% change in mean frame time.`,
    ...(slowdown > 0.1
      ? ['Warning: the repeat was over 10% slower. Thermal throttling is likely.']
      : []),
  ].join('\n')
}

export function Benchmark({
  stage,
  sound,
  original,
}: {
  stage: Stage
  sound: Sound
  original: Profile
}) {
  const [index, advance] = useState(0)
  const [active, setRun] = useState<{ index: number; run: BenchmarkMatch }>()
  const [runs] = useState<BenchmarkMatch[]>([])
  const perf = stage.perf!
  useEffect(() => {
    if (index > scenarios.length) {
      const header = perf.deviceHeader()
      stage.set(original, 'Play')
      sound.prefs = original
      // Let outstanding GPU queries retire before serializing the last row.
      const timeout = setTimeout(() => perf.finish(report(header, runs)), 1000)
      return () => clearTimeout(timeout)
    }
    const scenario = scenarios[index % scenarios.length]
    const prefs = benchmarkProfile(scenario)
    stage.set(prefs, 'Play')
    sound.prefs = prefs
    perf.progress(`Loading ${scenario.name}`)
    const fail = (error?: unknown) => {
      stage.set(original, 'Play')
      sound.prefs = original
      setRun(undefined)
      perf.finish(`Benchmark stopped at ${scenario.name}: ${error ?? 'match ended early'}`)
    }
    try {
      const next = new BenchmarkMatch(
        scenario,
        perf,
        () => {
          runs.push(next)
          advance(index + 1)
        },
        fail,
      )
      setRun({ index, run: next })
    } catch (error) {
      fail(error)
    }
  }, [index])
  if (active?.index !== index) return null
  const { run } = active
  return (
    <div inert style={{ display: 'contents' }}>
      <Battle
        key={run.scenario.name + index}
        p={benchmarkProfile(run.scenario)}
        benchmark={run}
        stage={stage}
        sound={sound}
        slot={0}
        leader={false}
        patch={() => {}}
        go={() => {}}
        play={() => {}}
        emote={() => {}}
        complete={() => {}}
        exit={() => {}}
        restart={() => {}}
      />
    </div>
  )
}
