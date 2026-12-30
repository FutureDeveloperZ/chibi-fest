import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  benchmarkProfile,
  benchmarkState,
  scenarios,
} from '../apps/client/features/dev/benchmark-scenarios'
import { type FrameSample, summarize } from '../packages/engine/perf'
import { rules } from '../packages/simulation'
import { activeLimit } from '../packages/simulation/zombies'

test('the benchmark covers each distinct map and starts a reproducible full round-ten horde', () => {
  assert.deepEqual(
    new Set(scenarios.map((s) => s.name)),
    new Set(
      Object.values(rules)
        // The solo Survival run has its own simulation and budget sweep.
        .filter((r) => r !== rules.survival)
        .flatMap((r) => r.maps)
        .filter(Boolean),
    ),
  )
  for (const scenario of scenarios) {
    const match = benchmarkState(scenario)
    assert.deepEqual(match, benchmarkState(scenario))
    if (scenario.mode === 'zombies') {
      assert.equal(match.round, 10)
      assert.equal(match.players.filter((p) => p.team && p.hp > 0).length, activeLimit(1))
    }
    assert.equal(benchmarkProfile(scenario).adaptive, false)
    assert.equal(benchmarkProfile(scenario).resolution, 0.68)
  }
})

test('frame percentiles use nearest rank and unavailable GPU samples stay missing', () => {
  const base = {
    at: 0,
    sim: 0,
    events: 0,
    net: 0,
    draw: 0,
    ui: 0,
    idle: 0,
    calls: 0,
    triangles: 0,
    steps: 1,
  }
  const frames: FrameSample[] = [5, 2, 4, 3, 1].map((frame) => ({ ...base, frame }))
  frames[0].gpu = 2.5
  frames[1].gpu = 0
  assert.deepEqual(summarize(frames, 'frame'), { mean: 3, p50: 3, p95: 5, p99: 5, worst: 5 })
  assert.equal(summarize(frames, 'gpu').mean, 1.25)
  assert.deepEqual(summarize([frames[2]], 'gpu'), {})
})
