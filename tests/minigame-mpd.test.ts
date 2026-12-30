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
  gearsFor,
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

test('fever locks steering, saves fuel and hands back control safely', () => {
  const sim = new Sim({ sleigh: 'patrol', seed: 5 })
  sim.start()
  while (sim.phase !== 'fever') {
    sim.step(autopilot(sim))
    assert.notEqual(sim.phase, 'over')
  }
  const fuel = sim.fuel,
    coins = sim.coins
  while (sim.phase === 'fever') sim.step(true)
  assert.ok(fuel - sim.fuel < 0.1, 'fever does not burn fuel')
  assert.ok(sim.coins - coins > 250)
  assert.ok(sim.driftReady)
  for (let i = 0; i < 30; i++) sim.step(true)
  assert.equal(sim.phase, 'drive')
  assert.ok(sim.heading < 0.01, 'a button held through fever is ignored until released')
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
