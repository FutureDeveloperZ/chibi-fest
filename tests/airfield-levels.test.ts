import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createMatch, open, step, type Match, type Bullet } from '../packages/simulation/index.ts'
import { basement, roof, floorView, activeBreach } from '../packages/simulation/airfield.ts'
import { liftPose } from '../packages/simulation/lift.ts'
import { chase, nearStation } from '../packages/simulation/zombies.ts'
import { player } from '../packages/simulation/roster.ts'
import { sceneryContact } from '../packages/simulation/contacts.ts'
import { applyFrame, encoder } from '../packages/networking/protocol.ts'

const use = { x: 0, z: 0, aimX: -1, aimZ: 0, interact: true }
function ticks(s: Match, count: number) {
  for (let i = 0; i < count; i++) step(s)
}

test('West lanes run outside, queue, lose boards, vault and can be repaired', () => {
  const s = createMatch({ mode: 'zombies' })
  ticks(s, 240)
  const enemy = s.players[1],
    w = s.stations[enemy.breach]
  assert.equal(enemy.x, w.x - 7.6)
  ticks(s, 200)
  assert(enemy.x > w.x - 2 && enemy.x < w.x - 0.6)
  assert.equal(w.boards, 4)
  ticks(s, 135)
  assert.equal(w.boards, 3)
  assert(s.players[3].x < enemy.x - 1)
  const p = s.players[0]
  Object.assign(p, { x: w.x + 1.4, z: w.z })
  for (let i = 0; i < 40; i++) step(s, [use])
  assert.equal(w.boards, 4)
  assert.equal(p.points, 510)
  p.x = w.x + 4
  while (w.boards && s.tick < 1100) {
    assert(enemy.x < w.x)
    step(s)
  }
  assert.equal(w.boards, 0)
  ticks(s, 15)
  assert(enemy.jumpHeight > 0.45)
  ticks(s, 20)
  assert.equal(enemy.breach, -1)
  assert.equal(enemy.jumpHeight, 0)
  assert(enemy.x > w.x + 0.9)
})

test('Airfield lift enforces purchase, group travel, synchronized frames and exactly 120s between departures', () => {
  const s = createMatch({ mode: 'zombies', humans: 3 })
  s.time = 200
  const [p, friend, other] = s.players
  Object.assign(p, { x: -16, z: -1.38 })
  Object.assign(friend, { x: -15, z: 1.38 })
  Object.assign(other, { x: -11, z: 1.38 })
  step(s, [use])
  assert(!s.lift?.unlocked)
  step(s)
  p.points = 1250
  step(s, [use])
  assert.equal(p.points, 0)
  assert(s.lift!.unlocked)
  step(s, [use])
  assert.equal(Boolean(s.lift!.trip), false)
  step(s)
  step(s, [use])
  const start = s.tick
  assert.deepEqual(
    s.lift!.trip?.riders.map((r) => r.id),
    [0, 1],
  )
  const send = encoder()
  const client = structuredClone(s)
  send(s, [], true)
  ticks(s, 120)
  assert.equal(liftPose(s.lift!, s.tick).door, 1)
  ticks(s, 128)
  assert(Math.abs(p.deck - roof / 2) < 0.001)
  assert.equal(p.deck, friend.deck)
  assert.equal(other.deck, 0)
  const snapshot = applyFrame(client, JSON.parse(JSON.stringify(send(s, [], false))))
  assert.equal(snapshot.players[0].deck, p.deck)
  assert.deepEqual(snapshot.lift, s.lift)
  ticks(s, 168)
  assert.equal(Boolean(s.lift!.trip), false)
  assert.equal(p.deck, roof)
  assert(open(floorView(s, roof), p.x, p.z))
  assert.equal(s.lift!.readyAt, start + 7200)
  Object.assign(p, { z: 1.38, x: -16 })
  Object.assign(friend, { z: -1.38, x: -16 })
  ticks(s, 7200 - 416 - 2)
  step(s, [use])
  assert.equal(Boolean(s.lift!.trip), false)
  step(s, [{ ...use, interact: false }, use])
  assert.equal(s.tick, start + 7200)
  assert.equal(s.lift!.trip?.to, 0)
  ticks(s, 248)
  assert(Math.abs(p.deck - roof / 2) < 0.001)
  ticks(s, 168)
  assert.equal(p.deck, 0)
  assert.equal(friend.deck, 0)
})

test('A solo ride pauses spawns, moves wave pressure to the basement and leaves a free way home', () => {
  const s = createMatch({ mode: 'zombies' })
  const p = s.players[0]
  Object.assign(p, { x: -16, z: 1.4, points: 1250 })
  step(s, [use])
  step(s)
  step(s, [use])
  ticks(s, 300)
  assert(p.deck < 0)
  assert.equal(s.pending, 6)
  ticks(s, 116)
  assert.equal(p.deck, basement)
  assert.equal(s.players[1].deck, basement)
  assert.equal(s.stations.filter((q) => q.kind === 'window' && activeBreach(s, q)).length, 2)
  Object.assign(p, { x: -21, z: 7 })
  assert.equal(nearStation(s, p)?.kind, 'return')
  step(s, [use])
  assert.equal(p.deck, 0)
  assert.equal(s.players[1].deck, 0)
  assert(open(s, p.x, p.z))
  assert(s.lift!.readyAt > s.tick)
})

test('All four vertical breaches reach the lift pad and emergency exit', () => {
  const s = createMatch({ mode: 'zombies' })
  const bot = player(s, 1)
  s.players.push(bot)
  for (const [i, w] of s.stations.entries()) {
    if (w.kind !== 'window' || !w.deck) continue
    for (const [x, z] of [
      [-15, 0],
      [-21, 7],
      [1, 11],
      [1, -11],
    ]) {
      Object.assign(s.players[0], { x, z, deck: w.deck, protection: 100 })
      Object.assign(bot, {
        deck: w.deck,
        x: w.x,
        z: w.z - w.normal!.z * 7.6,
        breach: i,
        nextThink: 0,
      })
      const close = () => Math.hypot(bot.x - x, bot.z - z) < 1.4
      for (s.tick = 0; s.tick < 3400 && !close(); s.tick++) chase(s, bot)
      assert(close(), w.deck + ' / ' + w.z + ' -> ' + x + ',' + z)
    }
  }
})

test('Perimeter contact follows the opening on every storey, solids still stop movement', () => {
  const s = createMatch({ mode: 'zombies' })
  for (const q of s.stations) {
    if (q.kind !== 'window') continue
    const n = q.normal!
    const b: Bullet = {
      x: q.x + n.x * 0.6,
      z: q.z + n.z * 0.6,
      deck: q.deck,
      y: 1.32,
      vx: -60 * n.x,
      vz: -60 * n.z,
      vy: 0,
      owner: 0,
      id: 0,
      kind: 'AR',
      hits: [],
      life: 1,
      power: 1,
      pierce: 1,
      splash: 0,
    }
    assert(!open(floorView(s, q.deck), q.x, q.z))
    assert.equal(sceneryContact(s, b), Infinity)
    assert(sceneryContact(s, { ...b, y: 0.16 }) < 1)
    assert(sceneryContact(s, { ...b, x: b.x + n.z * 1.5, z: b.z + n.x * 1.5 }) < 1)
  }
})
