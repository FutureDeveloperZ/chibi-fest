import assert from 'node:assert/strict'
import test from 'node:test'
import { createMatch, step } from '../packages/simulation/index.ts'
import { movement } from '../packages/simulation/mobility.ts'
import { equip } from '../packages/simulation/roster.ts'
import type { Input } from '../packages/simulation/types.ts'
import { heavyBrace, weapons } from '../packages/simulation/weapons.ts'

function input(overrides: Partial<Input> = {}): Input {
  return {
    x: 0,
    z: 0,
    aimX: 0,
    aimZ: 1,
    fire: false,
    dash: false,
    ads: false,
    crouch: false,
    walk: false,
    reload: false,
    bash: false,
    grenade: false,
    skill: false,
    interact: false,
    swap: false,
    ...overrides,
  }
}

test('RL has heavy carry speed, reduced sprint, and braces sharply on fire', () => {
  const mAr = createMatch({ mode: 'zombies', map: 1, seed: 7, humans: 1 })
  const mRl = createMatch({ mode: 'zombies', map: 1, seed: 7, humans: 1 })
  equip(mAr.players[0], 'AR')
  equip(mRl.players[0], 'RL')

  const startX = mAr.players[0].x
  const startZ = mAr.players[0].z

  // 1. Base carry speed: RL must be significantly slower than AR
  for (let i = 0; i < 20; i++) {
    step(mAr, [input({ x: 1 })])
    step(mRl, [input({ x: 1 })])
  }
  const arRunSpeed = Math.hypot(mAr.players[0].vx, mAr.players[0].vz)
  const rlRunSpeed = Math.hypot(mRl.players[0].vx, mRl.players[0].vz)
  assert.ok(weapons.RL.move <= 0.8, 'RL carry multiplier should reflect heavy launcher weight')
  assert.ok(
    rlRunSpeed < arRunSpeed * 0.85,
    `Expected RL carry speed (${rlRunSpeed.toFixed(2)}) < 85% of AR (${arRunSpeed.toFixed(2)})`,
  )

  // 2. Sprint speed with RL is capped below AR sprint
  mAr.players[0].x = startX
  mAr.players[0].z = startZ
  mRl.players[0].x = startX
  mRl.players[0].z = startZ
  for (let i = 0; i < 20; i++) {
    step(mAr, [input({ x: 1, dash: true })])
    step(mRl, [input({ x: 1, dash: true })])
  }
  const arSprint = Math.hypot(mAr.players[0].vx, mAr.players[0].vz)
  const rlSprint = Math.hypot(mRl.players[0].vx, mRl.players[0].vz)
  assert.ok(
    rlSprint < arSprint * 0.9,
    `Expected RL sprint (${rlSprint.toFixed(2)}) < 90% of AR sprint (${arSprint.toFixed(2)})`,
  )

  // 3. Firing RL cancels sprint and heavily brakes the player through recoil recovery
  mRl.players[0].x = startX
  mRl.players[0].z = startZ
  step(mRl, [input({ x: 1, dash: true, fire: true })])
  assert.equal(mRl.players[0].sprinting, false, 'Firing RL must cancel sprint')
  for (let i = 0; i < 15; i++) step(mRl, [input({ x: 1, dash: true })])
  const rlBraced = Math.hypot(mRl.players[0].vx, mRl.players[0].vz)
  const expectedBraced = movement.run * weapons.RL.move * heavyBrace.speedScale
  assert.ok(
    rlBraced <= expectedBraced * 1.25,
    `Expected RL braced speed (${rlBraced.toFixed(2)}) near ${expectedBraced.toFixed(2)}`,
  )

  // 4. Once brace recovery expires, normal heavy carry speed returns
  mRl.players[0].x = startX
  mRl.players[0].z = startZ
  for (let i = 0; i < 70; i++) step(mRl, [input({ x: 1 })])
  const rlRecovered = Math.hypot(mRl.players[0].vx, mRl.players[0].vz)
  assert.ok(
    rlRecovered > rlBraced * 2.5,
    `Expected RL carry speed to recover after brace (${rlRecovered.toFixed(2)} vs ${rlBraced.toFixed(2)})`,
  )
})
