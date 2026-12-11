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
const arena = (mode: Mode = 'cube_chase') => createMatch({ mode, humans: 6 })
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
