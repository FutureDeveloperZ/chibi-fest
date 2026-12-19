import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createMatch,
  step,
  coverHeight,
  type Input,
  type GameEvent,
} from '../packages/simulation/index.ts'
import { equip, player } from '../packages/simulation/roster.ts'
import { damage } from '../packages/simulation/combat.ts'
import { encoder, applyFrame } from '../packages/networking/protocol.ts'
const aim: Input = { x: 0, z: 0, aimX: 1, aimZ: 0, ads: true }

function encounter(mode: 'zombies' | 'royale', pitch: number, wall = false) {
  const s = createMatch({ mode, humans: mode === 'zombies' ? 1 : 100 })
  const shooter = s.players[0]
  if (mode === 'zombies') s.players.push(player(s, 1))
  const target = s.players[mode === 'zombies' ? 1 : 5]
  equip(shooter, 'AR')
  Object.assign(shooter, { x: -4, z: 0, height: 0 })
  Object.assign(target, { x: 2, z: 0, height: 0, protection: 0, team: 1, nextThink: 1000 })
  s.cover = wall ? [{ x: -1, z: 0, w: 1, d: 3 }] : []
  const events: GameEvent[] = []
  for (let i = 0; i < 23; i++) {
    step(s, [{ ...aim, pitch, fire: i === 0 }])
    events.push(...s.events)
  }
  return { s, shooter, target, events }
}
for (const mode of ['zombies', 'royale'] as const) {
  test(mode + ' aligns the camera center with finite-height contacts and cover', () => {
    const level = encounter(mode, 0)
    assert.equal(level.shooter.ads, true)
    assert.equal(level.events.find((e) => e.type === 'hit')?.y, 1.42)
    assert.ok(level.target.hp < 100)
    const high = encounter(mode, 0.45)
    assert.equal(high.target.hp, 100)
    const low = encounter(mode, -0.7)
    assert.equal(low.target.hp, 100)
    const ground = low.events.find((e) => e.type === 'impact')
    assert.ok(ground && Math.abs(ground.y ?? 1) < 0.0001)
    assert.ok(Math.abs(ground.x - (-4 + 1.42 / Math.tan(0.7))) < 0.0001)
    const blocked = encounter(mode, 0, true)
    assert.equal(blocked.target.hp, 100)
    const contact = blocked.events.find((e) => e.type === 'impact')
    assert.ok(contact && Math.abs(contact.x + 1.5) < 0.0001)
    assert.equal(contact.y, 1.42)
  })
}
test('Zombies rounds pass over low blocks and stop at taller partitions', () => {
  const high = encounter('zombies', 0.25, true)
  const impact = high.events.find((e) => e.type === 'impact')
  assert.ok(!impact || impact.x > 0)
  assert.equal(coverHeight(high.s, { x: 6, z: 0, w: 1, d: 5 }), 4.5)
  assert.equal(coverHeight(high.s, { x: 5, z: 0, w: 1, d: 5 }), 1.73)
})
test('Zombies four-player squad shares gates, timed boosts and station state across snapshots', () => {
  const s = createMatch({ mode: 'zombies', humans: 4 })
  const send = encoder()
  let remote = structuredClone(s)
  const publish = (full = false) => {
    remote = applyFrame(remote, JSON.parse(JSON.stringify(send(s, s.events, full))))
  }
  publish(true)
  assert.equal(s.players.length, 4)
  const door = s.stations[0],
    p = s.players[2]
  Object.assign(p, { x: door.x - 1.1, z: door.z, points: 1200 })
  step(s, [aim, aim, { ...aim, interact: true }, aim])
  publish()
  assert.equal(remote.players[2].points, 1200 - door.cost)
  assert.equal(remote.stations[0].open, true)
  assert.equal(remote.cover.length, s.cover.length)
  assert.equal(remote.players[0].points, 500)
  for (const q of s.players) q.reserve = 0
  s.pickups.push({ kind: 'ammo', x: p.x, z: p.z, cd: 0 })
  step(s)
  assert.ok(s.players.every((q) => q.reserve > 0))
  while (s.tick < 240) step(s)
  publish()
  assert.equal(remote.players.length, 5)
  assert.equal(remote.players[4].team, 1)
  assert.equal(s.pending, 7)
})
test('Zombies continues after a teammate falls, restores them after bleed-out and ends on a wipe', () => {
  const s = createMatch({ mode: 'zombies', humans: 2 })
  for (let i = 0; i < 240; i++) step(s)
  const [a, b, enemy] = s.players
  damage(s, a, 100, enemy)
  step(s)
  assert.equal(a.hp, 1)
  assert.ok(a.downed > 0)
  assert.ok(!s.over)
  a.downed = 1 / 60
  s.pending = 0
  damage(s, enemy, 200, b)
  step(s)
  assert.equal(a.hp, 100)
  assert.equal(a.deaths, 1)
  assert.equal(s.phase, 'break')
  assert.ok(s.events.some((e) => e.type === 'spawn' && e.id === a.id))
  a.protection = 0
  damage(s, a, 100)
  b.protection = 0
  damage(s, b, 100)
  step(s)
  assert.ok(s.over)
  assert.equal(s.winner, 1)
})
test('Royale drops begin unarmed and reach a cache at 6.017 seconds', () => {
  const s = createMatch({ mode: 'royale', humans: 2 })
  assert.equal(s.pickups.length, 525)
  assert.equal(s.pickups.filter((q) => q.kind === 'ammo').length, 105)
  for (let x = -310; x <= 310; x += 0.5)
    assert.ok(s.pickups.some((q) => q.kind !== 'ammo' && Math.hypot(q.x - x, q.z) <= 2.5))
  const cmd = { ...aim, interact: true }
  for (let i = 0; i < 360; i++) step(s, [cmd])
  assert.equal(s.players[0].height, 0)
  assert.equal(s.players[0].maxAmmo, 0)
  step(s, [cmd])
  assert.ok(s.players[0].ammo > 0)
  assert.equal(s.players[1].height, 60)
})
