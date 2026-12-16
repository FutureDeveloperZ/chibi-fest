import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createMatch,
  step,
  open,
  clear,
  rules,
  type Mode,
  type Match,
  type Input,
} from '../packages/simulation/index.ts'

const neutral: Input = { x: 0, z: 0, aimX: 1, aimZ: 0 }
const arena = (mode: Mode = 'cube_chase') =>
  createMatch({ mode, humans: mode === 'zombies' ? 1 : 6 })
function run(s: Match, ticks: number, input: Input = neutral) {
  for (let t = 0; t < ticks; t++) step(s, [input])
}
test('cube scores only complete seconds of uninterrupted possession and heals', () => {
  const s = arena(),
    p = s.players[0]
  Object.assign(p, { x: 0, z: 0, hp: 60 })
  step(s)
  assert.equal(s.cube.owner, p.id)
  run(s, 59)
  assert.equal(s.scores[0], 0)
  step(s)
  assert.equal(s.scores[0], 1)
  assert.ok(Math.abs(p.hp - 64.5) < 0.001)
  s.scores[0] = 99
  run(s, 60)
  assert.equal(s.winner, 0)
  assert.ok(s.over)
  const snapshot = JSON.stringify(s)
  step(s)
  assert.equal(JSON.stringify(s), snapshot)
})
test('knockout drops cube, grants no team score and respawns in 4 seconds', () => {
  const s = arena(),
    [a, b] = s.players
  Object.assign(a, { x: 0, z: 0, hp: 1, protection: 0 })
  Object.assign(b, { x: 2, z: 0 })
  for (let i = 0; i < 12 && a.hp; i++) step(s, [neutral, { ...neutral, aimX: -1, fire: true }])
  assert.equal(a.hp, 0)
  assert.equal(s.cube.owner, -1)
  assert.equal(b.kills, 1)
  assert.deepEqual(s.scores, [0, 0])
  run(s, 240)
  assert.equal(a.hp, 100)
  assert.equal(a.protection, 1.5)
})
test('malformed directions, diagonal acceleration, and dash stay bounded', () => {
  const s = arena(),
    p = s.players[0]
  const { x, z } = p
  run(s, 1, { ...neutral, x: Infinity, z: NaN, aimX: NaN })
  assert.equal(p.x, x)
  assert.equal(p.z, z)
  run(s, 1, { ...neutral, x: 100, z: -1 })
  assert.ok(Math.hypot(p.x - x, p.z - z) <= 5.601 / 60)
  p.x = -12
  p.z = 0
  run(s, 80, { ...neutral, x: 1, dash: true })
  assert.ok(p.x < -10.5 && open(s, p.x, p.z))
  assert.ok(!clear(s, p, s.cube))
})
test('different stages chain and lead to Full Burst', () => {
  const s = arena()
  for (const p of s.players) p.burst = 100
  const ability = { ...neutral, skill: true }
  step(s, [ability, neutral, ability])
  assert.equal(s.chains[0].active, 8)
  assert.equal(s.chains[1].active, 0)
  assert.equal(s.players[0].burst, 0)
  assert.ok(s.events.some((e) => e.type === 'burst'))
})
test('all original arena rules terminate, award correct scores and keep actors on map', () => {
  for (const mode of ['cube_chase', 'skirmish', 'ffa', 'instagib', 'gun_game'] as const) {
    for (let map = 0; map < 3; map++) {
      const s = createMatch({ mode, map, humans: 0, seed: 23 })
      for (const p of s.players) assert.ok(open(s, p.x, p.z))
      for (const i of s.pickups) assert.ok(open(s, i.x, i.z))
      while (!s.over && s.tick < rules[mode].seconds * 60) step(s)
      assert.ok(s.over, mode)
      assert.ok(Math.max(...s.scores) > 0, mode)
      for (const p of s.players) {
        assert.ok(open(s, p.x, p.z))
        assert.equal(
          s.scores[p.team],
          s.players.filter((q) => q.team === p.team).reduce((sum, q) => sum + q.score, 0),
        )
        if (mode === 'instagib') assert.equal(p.ammo, p.maxAmmo)
      }
    }
  }
})
test('serialized resume and seeded bot match give identical outcomes', () => {
  const a = createMatch({ mode: 'gun_game', seed: 44, humans: 0 }),
    b = createMatch({ mode: 'gun_game', seed: 44, humans: 0 })
  run(a, 1403)
  run(b, 1403)
  const c: Match = JSON.parse(JSON.stringify(a))
  run(a, 725)
  run(b, 725)
  run(c, 725)
  assert.deepEqual(a, b)
  assert.deepEqual(a, c)
})
test('timeout tied match draws', () => {
  const s = arena('skirmish')
  s.time = 1 / 60
  step(s)
  assert.ok(s.over)
  assert.equal(s.winner, -1)
})

test('Strike supplies, objective channel, interruption, recovery and round reset', () => {
  const s = arena('strike'),
    [a, b] = s.players
  step(s, [
    { ...neutral, buy: 'kit' },
    { ...neutral, interact: true },
  ])
  assert.equal(a.points, 400)
  assert.equal(b.shield, 100)
  run(s, 299)
  assert.equal(s.phase, 'live')
  Object.assign(b, s.sites[0])
  const held = { ...neutral, interact: true }
  for (let i = 0; i < 191; i++) step(s, [neutral, held])
  assert.equal(s.phase, 'live')
  step(s)
  assert.equal(b.interacting, 0)
  for (let i = 0; i < 192; i++) step(s, [neutral, held])
  assert.equal(String(s.phase), 'planted')
  assert.equal(s.time, 40)
  Object.assign(a, { x: b.x + 1.25, z: b.z })
  run(s, 150, held)
  assert.equal(s.scores[0], 1)
  assert.equal(String(s.phase), 'break')
  run(s, 252)
  assert.equal(s.round, 2)
  assert.equal(String(s.phase), 'supply')
  assert.equal(a.hp, 100)
})

test('Strike bots settle best of thirteen, no actors in solids', () => {
  for (const map of [0, 1]) {
    const s = createMatch({ mode: 'strike', map, humans: 0 })
    while (!s.over && s.tick < 130000) step(s)
    assert.equal(s.scores[s.winner], 7)
    assert.ok(s.round <= 13)
    assert.ok(s.players.every((p) => open(s, p.x, p.z)))
  }
})
test('Zombies wave approaches and idle loss on all maps', () => {
  for (let map = 0; map < rules.zombies.maps.length; map++) {
    const match = createMatch({ mode: 'zombies', map })
    run(match, 239)
    assert.equal(match.players.length, 1)
    step(match)
    assert.equal(match.players.length, 2)
    assert.equal(match.pending, map === 2 ? 8 : 5)
    run(match, 3600)
    assert.ok(match.over)
    assert.equal(match.winner, 1)
    assert.ok(match.stations.some((q) => q.kind === 'window' && q.boards < 4))
  }
})
test('Zombies purchases unlock navigation, support two slots and persist upgrades', () => {
  const s = arena('zombies'),
    p = s.players[0]
  p.points = 11250
  const held = { ...neutral, interact: true }
  for (const q of s.stations.filter((q) => q.kind === 'door')) {
    const north = Math.abs(q.z) === 13 || q.z === -4.6
    Object.assign(p, { x: q.x - (north ? 0 : 1.15), z: q.z - (north ? (q.z < 0 ? 1.15 : -1.15) : 0) })
    assert.equal(open(s, q.x, q.z), false)
    step(s, [held])
    assert.ok(open(s, q.x, q.z))
    assert.ok(q.open)
    step(s)
  }
  assert.equal(p.points, 5000)
  Object.assign(p, { x: -10.9, z: -11.3 })
  run(s, 20, held)
  assert.equal(p.points, 4400)
  assert.equal(p.weapon, 'SMG')
  assert.equal(p.holster?.weapon, 'AR')
  step(s)
  Object.assign(p, { x: 12, z: -19.8 })
  step(s, [held])
  assert.ok(p.upgraded)
  assert.equal(p.points, 1200)
  step(s)
  step(s, [{ ...neutral, swap: true }])
  assert.equal(String(p.weapon), 'AR')
  assert.ok(!p.upgraded)
  assert.ok(p.holster?.upgraded)
})
test('survival wave clear recycles bounded enemy slots and grants a break', () => {
  const s = arena('zombies')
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
test('Battle Royale starts unarmed and requires landing, pickup and survival', () => {
  const s = createMatch({ mode: 'royale', humans: 1 }),
    p = s.players[0]
  assert.equal(s.players.length, 100)
  assert.equal(s.pickups.length, 525)
  assert.equal(p.maxAmmo, 0)
  assert.ok(p.height > 0)
  step(s, [{ ...neutral, interact: true }])
  run(s, 360)
  assert.equal(p.height, 0)
  assert.ok(open(s, p.x, p.z))
  const item = s.pickups[0]
  Object.assign(p, { x: item.x, z: item.z })
  step(s, [{ ...neutral, interact: true }])
  assert.equal(p.weapon, item.kind)
  assert.ok(p.ammo > 0)
  for (const q of s.players) if (q.team !== 0) q.hp = 0
  step(s)
  assert.equal(s.winner, 0)
  assert.equal(s.scores[0], 5)
})
test('Battle Royale bots complete a full match inside the time limit', () => {
  const s = createMatch({ mode: 'royale', humans: 0 })
  while (!s.over && s.tick < 18000) step(s)
  assert.ok(s.over)
  assert.ok(s.players.some((p) => p.kills > 0))
  assert.ok(s.radius < 360)
  assert.ok(s.scores.filter((n) => n > 0).length <= 1)
  assert.ok(s.players.every((p) => open(s, p.x, p.z)))
})

test('sprint stamina drains and locks until the recovery threshold', () => {
  const s = arena('zombies'),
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
