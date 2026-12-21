import assert from 'node:assert/strict'
import test from 'node:test'
import { createMatch, type Input, type Match, open, rules, step } from '../packages/simulation/index.ts'

const neutral: Input = { x: 0, z: 0, aimX: 1, aimZ: 0 }
const match = () => createMatch({ mode: 'zombies', humans: 1 })
function run(s: Match, ticks: number, input: Input = neutral) {
  for (let t = 0; t < ticks; t++) step(s, [input])
}

test('malformed directions and diagonal sprint stay bounded', () => {
  const s = match(),
    p = s.players[0]
  const { x, z } = p
  run(s, 1, { ...neutral, x: Infinity, z: NaN, aimX: NaN })
  assert.equal(p.x, x)
  assert.equal(p.z, z)
  run(s, 1, { ...neutral, x: 100, z: -1 })
  assert.ok(Math.hypot(p.x - x, p.z - z) <= 5.601 / 60)
  assert.ok(open(s, p.x, p.z))
})

test('different stages chain and lead to Full Burst', () => {
  const s = createMatch({ mode: 'zombies', humans: 3, characters: ['c010_00', 'c011_00', 'c012_00'] })
  for (const p of s.players) p.burst = 100
  const ability = { ...neutral, skill: true }
  step(s, [ability, ability, neutral])
  assert.equal(s.chains[0].active, 8)
  assert.equal(s.chains[1].active, 0)
  assert.equal(s.players[0].burst, 0)
  assert.ok(s.events.some((e) => e.type === 'burst'))
})

test('serialized resume and seeded match give identical outcomes', () => {
  const a = createMatch({ mode: 'zombies', map: 1, seed: 44, humans: 1 }),
    b = createMatch({ mode: 'zombies', map: 1, seed: 44, humans: 1 })
  run(a, 420)
  run(b, 420)
  const c: Match = JSON.parse(JSON.stringify(a))
  run(a, 300)
  run(b, 300)
  run(c, 300)
  assert.deepEqual(a, b)
  assert.deepEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(c)))
})

test('Zombies wave approaches and idle loss on all maps', () => {
  for (const map of rules.zombies.maps.flatMap((_, i) => [i])) {
    const s = createMatch({ mode: 'zombies', map })
    run(s, 239)
    assert.equal(s.players.length, 1)
    step(s)
    assert.equal(s.players.length, 2)
    assert.equal(s.pending, 3)
    run(s, 3600)
    assert.ok(s.over)
    assert.equal(s.winner, 1)
    assert.ok(s.stations.some((q) => q.kind === 'window' && q.boards < 4))
  }
})

test('Zombies purchases unlock navigation, support two slots and persist upgrades', () => {
  const s = match(),
    p = s.players[0]
  const held = { ...neutral, interact: true }
  const door = s.stations[0]
  p.points = door.cost + 7200
  Object.assign(p, { x: door.x - 1.1, z: door.z })
  assert.equal(open(s, door.x, door.z), false)
  step(s, [held])
  assert.ok(door.open && open(s, door.x, door.z))
  assert.equal(p.points, 7200)
  step(s)
  Object.assign(p, { x: 27, z: 3 })
  run(s, 20, held)
  assert.equal(p.points, 6200)
  assert.equal(p.weapon, 'SMG')
  assert.equal(p.holster?.weapon, 'HG')
  step(s)
  Object.assign(p, { x: 0, z: -32 })
  step(s, [held])
  assert.ok(p.upgraded)
  assert.equal(p.points, 1200)
  step(s)
  step(s, [{ ...neutral, swap: true }])
  assert.equal(String(p.weapon), 'HG')
  assert.ok(!p.upgraded)
  assert.ok(p.holster?.upgraded)
})

test('survival wave clear recycles bounded enemy slots and grants a break', () => {
  const s = match()
  run(s, 240)
  for (let i = 0; i < 1000 && s.round === 1; i++) {
    for (const p of s.players) if (p.team) p.hp = 0
    step(s)
  }
  assert.equal(s.phase, 'break')
  assert.equal(s.round, 2)
  assert.equal(s.players.length, 2)
  assert.equal(s.time, 8)
  run(s, 480)
  assert.equal(s.pending, 8)
})

test('sprint stamina drains and locks until the recovery threshold', () => {
  const s = match(),
    p = s.players[0]
  const sprint = { ...neutral, x: 1, dash: true }
  run(s, 60, sprint)
  assert.ok(p.sprinting)
  assert.ok(Math.abs(p.stamina - 78) < 0.001)
  run(s, 214, sprint)
  assert.equal(p.stamina, 0)
  assert.ok(p.exhausted)
  assert.ok(!p.sprinting)
  run(s, 75)
  assert.ok(p.stamina < 1)
  run(s, 96)
  assert.ok(!p.exhausted)
  step(s, [sprint])
  assert.ok(p.sprinting)
  step(s, [{ ...sprint, fire: true }])
  assert.ok(!p.sprinting)
})
