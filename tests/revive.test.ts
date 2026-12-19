import assert from 'node:assert/strict'
import { test } from 'node:test'
import { damage } from '../packages/simulation/combat'
import { available } from '../packages/simulation/horde'
import { createMatch, step } from '../packages/simulation'
import { applyFrame, encoder } from '../packages/networking/protocol'
import type { Input } from '../packages/simulation/types'

const idle: Input = { x: 0, z: 0, aimX: 0, aimZ: -1 }
const hold: Input = { ...idle, interact: true, fire: true }
const coOp = () => {
  const s = createMatch({ mode: 'zombies', map: 1, humans: 2, seed: 1 })
  s.time = 120
  const [casualty, helper] = s.players
  casualty.protection = 0
  helper.x = casualty.x + 1.2
  return { s, casualty, helper }
}

test('a teammate can finish a four-second revive after interrupted attempts', () => {
  const { s, casualty, helper } = coOp()
  casualty.perks = ['Quick Revive', 'Juggernog']
  damage(s, casualty, 300)
  assert.equal(casualty.hp, 1)
  assert.equal(casualty.downed, 30)
  assert.equal(casualty.deaths, 0)
  assert.deepEqual(casualty.perks, [])
  assert.equal(available(s, casualty), false)
  assert.equal(available(s, helper), true)
  const downedAmmo = casualty.ammo
  const helperAmmo = helper.ammo
  step(s, [{ ...hold, swap: true, bash: true, dash: true }, hold])
  assert.equal(casualty.ammo, downedAmmo - 1)
  assert.equal(casualty.sprinting, false)
  assert.equal(helper.ammo, helperAmmo)
  for (let i = 0; i < 100; i++) step(s, [idle, hold])
  step(s, [idle, idle])
  assert.equal(helper.reviveTicks, 0)
  step(s, [idle, hold])
  helper.x += 3
  step(s, [idle, hold])
  assert.equal(helper.reviveTicks, 0)
  helper.x = casualty.x + 1.2
  for (let i = 0; i < 239; i++) step(s, [idle, hold])
  assert.ok(casualty.downed > 0)
  step(s, [idle, hold])
  assert.equal(casualty.downed, 0)
  assert.equal(casualty.hp, 100)
  assert.ok(casualty.protection > 0)
  assert.equal(casualty.deaths, 0)
})

test('Quick Revive on the helper halves the hold and keeps the perk', () => {
  const { s, casualty, helper } = coOp()
  helper.perks = ['Quick Revive']
  damage(s, casualty, 100)
  for (let i = 0; i < 119; i++) step(s, [idle, hold])
  assert.ok(casualty.downed > 0)
  step(s, [idle, hold])
  assert.equal(casualty.downed, 0)
  assert.deepEqual(helper.perks, ['Quick Revive'])
})

test('bleed-out is a death and the next round break respawns the casualty', () => {
  const { s, casualty } = coOp()
  damage(s, casualty, 100)
  for (let i = 0; i < 1799; i++) step(s)
  assert.ok(casualty.downed > 0)
  step(s)
  assert.equal(casualty.downed, 0)
  assert.equal(casualty.hp, 0)
  assert.equal(casualty.deaths, 1)
  assert.equal(s.over, false)
  s.phase = 'live'
  step(s)
  assert.equal(s.phase, 'break')
  assert.equal(s.round, 2)
  assert.equal(casualty.hp, 100)
  assert.ok(s.events.some((e) => e.type === 'spawn' && e.id === casualty.id))
})

test('all humans downed or dead ends the match even while casualties have HP', () => {
  const { s, casualty, helper } = coOp()
  helper.protection = 0
  damage(s, casualty, 100)
  damage(s, helper, 100)
  assert.equal(helper.hp, 1)
  step(s)
  assert.equal(s.over, true)
  assert.equal(s.winner, 1)
})

test('solo Quick Revive still consumes the perk and the next lethal hit ends the match', () => {
  const s = createMatch({ mode: 'zombies', map: 1 })
  const survivor = s.players[0]
  survivor.perks = ['Quick Revive', 'Juggernog']
  survivor.protection = 0
  damage(s, survivor, 300)
  assert.equal(survivor.hp, 250)
  assert.equal(survivor.downed, 0)
  assert.equal(survivor.protection, 4)
  assert.deepEqual(survivor.perks, ['Juggernog'])
  survivor.protection = 0
  damage(s, survivor, 300)
  step(s)
  assert.equal(survivor.hp, 0)
  assert.equal(s.over, true)
})

test('keyframes and deltas carry bleed-out and the active helper hold', () => {
  const { s, casualty, helper } = coOp()
  const encode = encoder()
  let received = applyFrame(structuredClone(s), encode(s, [], true))
  damage(s, casualty, 100)
  step(s, [idle, hold])
  received = applyFrame(received, encode(s, [], false))
  assert.ok(received.players[0].downed > 29)
  assert.equal(received.players[1].reviveTicks, 1)
  assert.equal(received.players[1].reviveTarget, casualty.id)
  assert.equal(helper.reviveTicks, 1)
})

test('a downed survivor crawls at 20 percent speed and a round break does not heal them', () => {
  const { s, casualty, helper } = coOp()
  helper.x = 6
  const walking = structuredClone(s)
  const start = casualty.z
  const forward = { ...idle, z: -1 }
  damage(s, casualty, 100)
  for (let i = 0; i < 30; i++) {
    step(s, [{ ...forward, dash: true }])
    step(walking, [forward])
  }
  assert.ok(Math.abs((start - casualty.z) / (start - walking.players[0].z) - 0.2) < 0.01)
  s.phase = 'live'
  step(s)
  assert.equal(s.phase, 'break')
  assert.equal(casualty.hp, 1)
  assert.ok(casualty.downed > 0)
})
