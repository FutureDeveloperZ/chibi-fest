import assert from 'node:assert/strict'
import test from 'node:test'
import {
  bank,
  buy,
  claim,
  claimable,
  getMpdSummary,
  nextCost,
  resetUpgrades,
  save,
  spentTotal,
} from '../packages/progression/minigames.ts'
import { getOfficialMinigame, officialMinigames } from '../packages/simulation/minigames/catalog.ts'
import {
  autopilot,
  FEVER,
  GIFTS_PER_FEVER,
  gearsFor,
  LAUNCH,
  type Levels,
  noUpgrades,
  rankFor,
  Sim,
  SLEIGHS,
  STEP,
  type Surface,
  Track,
  tierFor,
} from '../packages/simulation/minigames/mecha-patrol-drift/index.ts'

const run = (sim: Sim, seconds: number, input = autopilot) => {
  const events = []
  sim.start()
  for (let i = 0; i < seconds / STEP && sim.phase !== 'over'; i++) {
    sim.step(input(sim))
    events.push(...sim.drain())
    if (sim.phase === 'ready') sim.start()
  }
  return events
}

test('holding steers up-right, releasing steers back up-left', () => {
  const sim = new Sim({ sleigh: 'patrol', seed: 1 })
  sim.start()
  sim.step(false) // a press from before the start would wait for a safe corner
  for (let i = 0; i < 25; i++) sim.step(true)
  assert.ok(Math.abs(sim.heading - Math.PI / 2) < 1e-6)
  for (let i = 0; i < 25; i++) sim.step(false)
  assert.ok(Math.abs(sim.heading) < 1e-6)
})

test('the same seed and inputs give the same run', () => {
  const a = new Sim({ sleigh: 'drift', seed: 9 }),
    b = new Sim({ sleigh: 'drift', seed: 9 })
  run(a, 40)
  run(b, 40)
  assert.deepEqual([a.x, a.z, a.score, a.fuel], [b.x, b.z, b.score, b.fuel])
})

test('no input drives off the first corner', () => {
  const sim = new Sim({ sleigh: 'patrol', seed: 2 })
  const events = run(sim, 20, () => false)
  assert.equal(sim.endReason, 'fall')
  assert.ok(events.some((e) => e.type === 'fall'))
  assert.equal(sim.phase, 'over')
})

for (const { id } of SLEIGHS)
  test(`road is driveable with the ${id} sleigh`, () => {
    for (let seed = 1; seed <= 5; seed++) {
      const sim = new Sim({ sleigh: id, seed })
      run(sim, 100)
      assert.notEqual(sim.endReason, 'fall', 'seed ' + seed)
      assert.ok(sim.distance > 500 || sim.endReason === 'fuel')
    }
  })

/** Drives with a full tank until the next fever starts. */
const toFever = (sim: Sim) => {
  sim.start()
  while (sim.phase !== 'fever') {
    sim.fuel = 100
    sim.step(autopilot(sim))
    assert.notEqual(sim.phase, 'falling')
  }
}

test('the fifth gift starts fever on the same step', () => {
  for (let seed = 1; seed <= 10; seed++) {
    const sim = new Sim({ sleigh: 'patrol', seed })
    sim.start()
    while (sim.gifts < GIFTS_PER_FEVER) {
      assert.equal(sim.phase, 'drive')
      sim.fuel = 100
      sim.drain()
      sim.step(autopilot(sim))
    }
    assert.equal(sim.phase, 'fever', 'no wait after the fifth gift')
    const start = sim.drain().find((e) => e.type === 'feverStart')
    assert.ok(start?.type === 'feverStart')
    assert.ok(start.leg.z0 - sim.z < 6, 'the rainbow road starts right ahead')
    assert.ok(sim.track.solid(sim.x, sim.z), 'the sleigh keeps road under it')
  }
})

test('fever lasts about 4.4 s, drains smoothly and leads straight onto normal road', () => {
  for (const distance of [0, 900, 4000]) {
    const sim = new Sim({ sleigh: 'patrol', seed: 5 })
    toFever(sim)
    // Restart fever at another cruising speed to check the duration does not depend on it.
    const at = new Sim({ sleigh: 'patrol', seed: 6 })
    at.distance = distance
    at.gauge = GIFTS_PER_FEVER
    at.start()
    at.step(false)
    for (const s of [sim, at]) {
      assert.equal(s.phase, 'fever')
      const fuel = s.fuel,
        coins = s.coins,
        fever = s.track.legs.find((l) => l.fever)!,
        exit = s.track.legs[s.track.legs.indexOf(fever) + 1]
      assert.equal(fever.dir, 'left')
      assert.equal(fever.x1 - fever.x0, 5)
      assert.deepEqual([exit.dir, exit.x0, exit.x1, exit.z0], ['left', fever.x0, fever.x1, fever.z1])
      const lanes = new Set(s.track.items.filter((i) => i.z < fever.z1).map((i) => i.x))
      assert.equal(lanes.size, 3)
      let steps = 0,
        gauge = s.gauge
      while (s.phase === 'fever') {
        s.step(true)
        steps++
        assert.ok(s.gauge <= gauge && gauge - s.gauge < 0.05, 'the bar drains without jumps')
        gauge = s.gauge
        if (steps === 60) assert.ok(Math.abs(s.x - (fever.x0 + 2.5)) < 0.1 && s.heading < 0.01)
      }
      assert.ok(Math.abs(steps * STEP - FEVER.seconds) < 0.05, `fever took ${steps * STEP} s`)
      assert.equal(s.gauge, 0)
      assert.ok(fuel - s.fuel < 0.1, 'fever does not burn fuel')
      assert.ok(s.coins - coins >= (fever.length - 8) * 3, 'every coin is pulled in')
      assert.ok(s.driftReady)
      // A finger held through fever is ignored, and the runway leaves time to react.
      for (let i = 0; i < 1.5 / STEP; i++) s.step(true)
      assert.equal(s.phase, 'drive')
      assert.ok(s.heading < 0.01)
      let held = 0
      while (s.phase === 'drive' && held++ < 600) s.step(autopilot(s))
      assert.notEqual(s.endReason, 'fall')
    }
  }
})

test('fever roads cycle through the four tile sets', () => {
  const sim = new Sim({ sleigh: 'patrol', seed: 3 })
  const types = []
  for (let i = 0; i < 5; i++) {
    toFever(sim)
    types.push(sim.track.legs.find((l) => l.fever && l.z1 > sim.z)!.feverType)
    while (sim.phase === 'fever') sim.step(false)
  }
  assert.deepEqual(types, [0, 1, 2, 3, 0])
})

test('the sleigh pulls away gently after a countdown', () => {
  const sim = new Sim({ sleigh: 'patrol', seed: 4 })
  sim.start()
  const speeds: number[] = []
  for (let i = 0; i < 2 / STEP; i++) {
    sim.step(false)
    speeds.push(sim.speed / sim.baseSpeed)
  }
  const after = (seconds: number) => speeds[Math.round(seconds / STEP) - 1]
  assert.ok(after(STEP) > 0.25 && after(STEP) < 0.3)
  assert.ok(after(0.2) < 0.36, `${after(0.2)} after 0.2 s`)
  assert.ok(after(0.75) > 0.55 && after(0.75) < 0.75)
  assert.ok(after(1.3) < 0.99 && after(LAUNCH.seconds) > 0.99)
  for (let i = 1; i < 90; i++) assert.ok(speeds[i] >= speeds[i - 1] - 1e-9)
})

/** Drives for a while, leaves the road from a leg of the given direction and waits for the revive. */
const crash = (seed: number, dir: 'left' | 'right', seconds: number) => {
  const sim = new Sim({ sleigh: 'patrol', seed, upgrades: { ...noUpgrades(), extra_life: 1 } })
  sim.start()
  for (let t = 0; t < seconds || sim.phase !== 'drive' || sim.leg()?.dir !== dir; t += STEP) {
    sim.fuel = 100
    sim.step(autopilot(sim))
  }
  const phase = () => sim.phase
  for (let i = 0; i < 3000 && phase() !== 'ready'; i++) sim.step(dir === 'right')
  assert.equal(phase(), 'ready')
  assert.equal(sim.lives, 0)
  return sim
}

test('a revived sleigh faces along safe road whatever the player holds', () => {
  for (const dir of ['left', 'right'] as const)
    for (let seed = 1; seed <= 60; seed++) {
      const seconds = 3 + (seed % 20) * 2
      for (const input of ['release', 'hold', 'let go'] as const) {
        const sim = crash(seed, dir, seconds)
        const at = `${dir} seed ${seed} ${input}`
        assert.deepEqual([sim.heading, sim.course, sim.y], [0, 0, 0])
        assert.equal(sim.leg()?.dir, 'left', at)
        for (const side of [-1, 1]) assert.ok(sim.track.solid(sim.x + side * 0.9, sim.z), at)
        for (let ahead = 0; ahead < 6; ahead++) assert.ok(sim.track.solid(sim.x, sim.z + ahead), at)
        sim.start()
        for (let i = 0; i < 1 / STEP; i++) {
          sim.step(input === 'hold' || (input === 'let go' && i < 6))
          assert.equal(sim.phase, 'drive', at)
          if (i < 12) assert.ok(sim.speed < sim.baseSpeed * 0.4, at)
        }
      }
      const sim = crash(seed, dir, seconds)
      sim.start()
      for (let i = 0; i < 10 / STEP; i++) sim.step(autopilot(sim))
      assert.notEqual(sim.endReason, 'fall', `${dir} seed ${seed} can drive on`)
    }
})

test('forks split into two solid arms around a hollow centre and rejoin', () => {
  let forks = 0
  for (let seed = 1; seed <= 40; seed++) {
    const track = new Track(seed)
    track.generateTo(1500)
    for (const item of track.items)
      assert.ok(track.solid(item.x, item.z), `seed ${seed}: item ${item.id} is on the road`)
    for (const fork of new Set(track.legs.map((l) => l.fork).filter(Boolean))) {
      forks++
      const arms = track.legs.filter((l) => l.fork === fork)
      assert.deepEqual(
        arms.map((l) => [l.branch, l.dir]),
        [
          [1, 'left'],
          [2, 'right'],
          [1, 'right'],
          [2, 'left'],
        ],
      )
      const [a1, b1, a2, b2] = arms
      const w = a1.x1 - a1.x0,
        size = b1.x1 - b1.x0,
        gap = size - 2 * w
      assert.ok(w >= 3 && gap >= 3 && gap <= 4)
      assert.equal(a1.z1 - a1.z0, size)
      for (const l of arms)
        for (let x = l.x0; x < l.x1; x++) for (let z = l.z0; z < l.z1; z++) assert.ok(track.tileAt(x, z))
      for (let x = a1.x1; x < b2.x0; x++)
        for (let z = b1.z1; z < a2.z0; z++) assert.ok(!track.solid(x, z), 'the centre is a hole')
      const exit = track.legs[track.legs.indexOf(b2) + 1]
      assert.equal(track.after(a2, 1), exit)
      assert.equal(track.after(b2, 2), exit)
      assert.deepEqual([exit.x0, exit.z0], [b2.x0, a2.z0], 'both arms meet where the road goes on')
      const prizes = [a1, b1].map((l) =>
        track.items
          .filter((i) => i.x > l.x0 && i.x < l.x1 && i.z > l.z0 && i.z < l.z1)
          .filter((i) => i.dist >= l.dist + w)
          .map((i) => i.kind),
      )
      for (const row of prizes) assert.equal(row.filter((k) => k === 'coin').length, 3)
      assert.deepEqual(prizes.map((row) => row.at(-1)).sort(), ['fuel', 'gift'])
      assert.notEqual(a1.surface, b1.surface)
    }
  }
  assert.ok(forks > 100)
})

test('both arms of every fork can be driven', () => {
  for (const arm of [1, 2] as const) {
    let taken = 0
    for (const sleigh of SLEIGHS)
      for (let seed = 1; seed <= 40; seed++) {
        const sim = new Sim({ sleigh: sleigh.id, seed })
        const seen = new Set<number>()
        sim.start()
        for (let i = 0; i < 70 / STEP && sim.phase !== 'over'; i++) {
          sim.step(autopilot(sim, arm))
          const l = sim.leg()
          if (l && l.branch === arm) seen.add(l.fork)
        }
        taken += seen.size
        assert.notEqual(sim.endReason, 'fall', `${sleigh.id} arm ${arm} seed ${seed}`)
      }
    assert.ok(taken > 100, `${taken} forks taken`)
  }
})

test('ordinary turns place L-shaped coin arcs wrapping around corners', () => {
  const track = new Track(12)
  track.generateTo(160)
  // Find ordinary 90-degree turns (prev and next with opposite directions, non-fork, non-fever)
  let wrappedCorners = 0
  for (let i = 1; i < track.legs.length; i++) {
    const prev = track.legs[i - 1],
      next = track.legs[i]
    if (prev.dir === next.dir || prev.branch || next.branch || prev.fever || next.fever) continue
    const cx = prev.dir === 'left' ? (prev.x0 + prev.x1) / 2 : (next.x0 + next.x1) / 2
    const cz = prev.dir === 'left' ? (next.z0 + next.z1) / 2 : (prev.z0 + prev.z1) / 2
    const leadIn = track.items.filter((it) =>
      prev.dir === 'left'
        ? Math.abs(it.x - cx) < 0.1 && it.z < cz && it.z >= cz - 3.5
        : Math.abs(it.z - cz) < 0.1 && it.x < cx && it.x >= cx - 3.5,
    )
    const leadOut = track.items.filter((it) =>
      next.dir === 'left'
        ? Math.abs(it.x - cx) < 0.1 && it.z > cz && it.z <= cz + 4.5
        : Math.abs(it.z - cz) < 0.1 && it.x > cx && it.x <= cx + 4.5,
    )
    if (leadIn.length >= 2 && leadOut.length >= 2) wrappedCorners++
  }
  assert.ok(wrappedCorners >= 4, `expected L-shaped corner coin arcs, got ${wrappedCorners}`)
  for (const it of track.items) assert.ok(track.solid(it.x, it.z))
})

test('set pieces: coin staircases and narrow bridges onto ice', () => {
  const track = new Track(7)
  track.addZigzag()
  const coins = track.items.filter((i) => i.dist > 15)
  assert.equal(new Set(coins.map((i) => i.x - i.z)).size, 4, 'four straight-up columns')
  assert.ok(coins.length >= 28, `expected dense staircase coins, got ${coins.length}`)
  track.addBridge()
  const bridge = track.legs.at(-2)!,
    pad = track.legs.at(-1)!
  const width = bridge.dir === 'left' ? bridge.x1 - bridge.x0 : bridge.z1 - bridge.z0
  assert.equal(width, 2)
  assert.deepEqual([pad.surface, pad.dir], ['ice', bridge.dir])
  assert.ok(track.items.some((i) => i.kind === 'fuel' && i.dist >= bridge.dist))
  for (const i of track.items) assert.ok(track.solid(i.x, i.z))
})

test('an extra life puts the sleigh back once', () => {
  const sim = new Sim({ sleigh: 'patrol', seed: 2, upgrades: { ...noUpgrades(), extra_life: 1 } })
  const events = run(sim, 40, () => false)
  assert.equal(events.filter((e) => e.type === 'revive').length, 1)
  assert.equal(events.filter((e) => e.type === 'fall').length, 2)
})

test('snow upgrade raises speed and ice upgrade reduces slip', () => {
  const far = (up: Partial<Levels>) => {
    const s = new Sim({ sleigh: 'patrol', seed: 3, upgrades: { ...noUpgrades(), ...up } })
    return s
  }
  const speedOn = (surface: Surface, up: Partial<Levels>) => {
    const s = far(up)
    for (const t of s.track.tiles.values()) t.surface = surface
    s.start()
    for (let i = 0; i < 60; i++) s.step(false)
    return s.speed
  }
  assert.ok(speedOn('snow', {}) < speedOn('snow', { snow_speed: 5 }))
  assert.ok(speedOn('snow', { snow_speed: 5 }) < speedOn('normal', {}))
  const slip = (up: Partial<Levels>) => {
    const s = far(up)
    for (const t of s.track.tiles.values()) t.surface = 'ice'
    s.start()
    s.step(false) // a press from before the start would wait for a safe corner
    for (let i = 0; i < 30; i++) s.step(true)
    return s.heading - s.course
  }
  assert.ok(slip({ ice_turn: 5 }) < slip({}))
})

test('ranks, art tiers and currency', () => {
  assert.deepEqual([0, 15000, 40000, 100000].map(rankFor), ['C', 'B', 'A', 'S'])
  assert.deepEqual([0, 15000, 100000].map(tierFor), [0, 1, 2])
  assert.ok(gearsFor(20000, 5) > gearsFor(20000, 0))
})

test('catalog identifies a solo game with local artwork', () => {
  const game = getOfficialMinigame('mecha-patrol-drift')
  assert.equal(officialMinigames.filter((g) => g.id === game.id).length, 1)
  assert.equal(game.name, 'Mecha Patrol Drift')
  assert.equal(game.players, 1)
  for (const path of [game.logo, game.artwork]) assert.ok(path.startsWith('/minigames/' + game.id + '/'))
})
test('seeded track generation is repeatable across batches', () => {
  const a = new Track(42),
    b = new Track(42),
    c = new Track(43)
  a.generateTo(300)
  for (const track of [a, b, c]) track.generateTo(1000)
  assert.deepEqual(a.legs, b.legs)
  assert.deepEqual(a.items, b.items)
  assert.deepEqual(a.tiles, b.tiles)
  assert.notDeepEqual(a.legs, c.legs)
})
test('storm detection and vision upgrade, fuel exhaustion', () => {
  const sim = new Sim({ sleigh: 'patrol', seed: 1, upgrades: { ...noUpgrades(), snow_storm: 5 } })
  for (const tile of sim.track.tiles.values()) tile.surface = 'storm'
  sim.fuel = sim.fuelRate * STEP * 1.5
  sim.start()
  sim.step(false)
  assert.equal(sim.surface, 'storm')
  assert.equal(sim.stormVision, 1.25)
  assert.ok(sim.fuel > 0 && sim.fuel < sim.fuelRate * STEP)
  sim.step(false)
  assert.equal(sim.endReason, 'fuel')
  assert.ok(sim.drain().some((e) => e.type === 'fuelOut'))
})
test('banking unlocks lower tiers, missions pay once and upgrades refund exactly', () => {
  const initial = structuredClone(save)
  try {
    assert.equal(claim('run1'), false)
    const sim = new Sim({ sleigh: 'patrol', seed: 1 })
    run(sim, 20, () => false)
    sim.score = 100000
    const result = bank(sim)
    assert.equal(result.best, true)
    assert.deepEqual(getMpdSummary(), { bestScore: 100000, runs: 1, unlockedAlbum: 3, totalAlbum: 9 })
    assert.ok(claimable().some((m) => m.id === 'run1'))
    assert.equal(claim('run1'), true)
    assert.equal(claim('run1'), false)
    const gears = save.gears
    const cost = nextCost('snow_speed')
    assert.equal(buy('snow_speed'), true)
    assert.equal(spentTotal(), cost)
    resetUpgrades()
    assert.equal(save.gears, gears)
    assert.equal(spentTotal(), 0)
  } finally {
    Object.assign(save, initial)
  }
})
