import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createMatch,
  step,
  spectatorTarget,
  canBuy,
  type Input,
} from '../packages/simulation/index.ts'
import { damage } from '../packages/simulation/combat.ts'

const idle: Input = { x: 0, z: 0, aimX: 1, aimZ: 0 }
function round() {
  const s = createMatch({ mode: 'strike', humans: 6 })
  for (let i = 0; i < 300; i++) step(s)
  return s
}
test('Strike jumps once, lands, and applies grounded walk and crouch acceleration', () => {
  const s = round(),
    p = s.players[0]
  const jump = { ...idle, dash: true }
  for (let i = 0; i < 21; i++) step(s, [jump])
  assert.ok(p.jumpHeight > 1 && p.jumpHeight < 1.05)
  for (let i = 0; i < 60; i++) step(s, [jump])
  assert.equal(p.jumpHeight, 0)
  for (let i = 0; i < 20; i++) step(s, [{ ...idle, x: 1, walk: true }])
  assert.ok(p.walking && p.vx > 3 && p.vx < 4)
  for (let i = 0; i < 20; i++) step(s, [{ ...idle, x: 1, crouch: true }])
  assert.ok(p.crouching && !p.walking && p.vx > 3 && p.vx < 3.5)
})
test('buy zone closes at 20s and permits swap without extra purchases', () => {
  const s = round(),
    p = s.players[0]
  assert.ok(canBuy(s, p))
  p.points = 4000
  p.z = 15
  step(s, [{ ...idle, buy: 'AR' }])
  assert.equal(p.points, 4000)
  p.z = 0
  step(s)
  step(s, [{ ...idle, buy: 'AR' }])
  assert.equal(p.points, 1100)
  assert.equal(p.weapon, 'AR')
  step(s)
  step(s, [{ ...idle, swap: true }])
  assert.equal(String(p.weapon), 'SMG')
  assert.equal(p.points, 1100)
  while (s.tick < 1200) step(s)
  assert.ok(!canBuy(s, p))
})
test('simultaneous wipe goes to defending team, except after core deployment', () => {
  for (const planted of [false, true]) {
    const s = round()
    if (planted) s.phase = 'planted'
    for (const p of s.players) p.hp = 0
    step(s)
    const winner = Number(planted)
    assert.equal(s.scores[winner], 1)
    assert.equal(s.lossStreaks[1 - winner], 1)
    assert.equal(s.players[1 - winner].points, 2700)
    assert.equal(s.roundReason, 'Both squads eliminated')
  }
})
test('spectating cycles only live allies first, automatically recovers after each loss', () => {
  const s = round()
  assert.equal(spectatorTarget(s, 0, 2).id, 0)
  s.players[0].hp = 0
  assert.equal(spectatorTarget(s, 0, 0).id, 2)
  assert.equal(spectatorTarget(s, 0, 2, 1).id, 4)
  assert.equal(spectatorTarget(s, 0, 2, -1).id, 4)
  s.players[4].hp = 0
  assert.equal(spectatorTarget(s, 0, 4).id, 2)
  s.players[2].hp = 0
  assert.equal(spectatorTarget(s, 0, 2).id, 1)
})
test('team assists, damage, streaks and multikill messages have independent lifetimes', () => {
  const s = round(),
    [p, enemy, ally, second] = s.players
  damage(s, enemy, 15, ally)
  damage(s, enemy, 200, p)
  damage(s, second, 100, p)
  assert.equal(ally.assists, 1)
  assert.equal(p.damageDealt, 185)
  assert.equal(p.streak, 2)
  assert.equal(p.multiKill, 2)
  assert.equal(s.events.at(-1)?.message, 'Double KO!')
  for (let i = 0; i < 270; i++) step(s)
  assert.equal(p.multiKill, 0)
  assert.equal(p.streak, 2)
  damage(s, p, 100, s.players[5])
  assert.equal(p.streak, 0)
  assert.equal(p.bestStreak, 2)
})
