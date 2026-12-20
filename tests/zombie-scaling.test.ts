import { applyFrame, encoder } from '../packages/networking/protocol'
import test from 'node:test'
import assert from 'node:assert/strict'
import { createMatch } from '../packages/simulation'
import { waves, zombieHealth, zombieSpeed } from '../packages/simulation/zombies'
import { attack, projectiles } from '../packages/simulation/combat'
import { player } from '../packages/simulation/roster'

test('Classic HP scales per round and stays independent of squad size', () => {
  assert.deepEqual(
    [1, 2, 9, 10, 11, 50, 100].map(zombieHealth),
    [150, 250, 950, 1045, 1150, 47296, 5552109],
  )
  for (const humans of [1, 4]) {
    const s = createMatch({ mode: 'zombies', map: 2, humans })
    Object.assign(s, { round: 10, phase: 'live', pending: 2, nextSpawn: 0 })
    waves(s)
    assert.equal(s.players[humans].hp, 1045)
  }
})

test('Classic rolls use inclusive thresholds and cap at sprint', () => {
  assert.equal(zombieSpeed(1, 35), 1.4)
  assert.equal(zombieSpeed(4, 3), 1.4)
  assert.equal(zombieSpeed(4, 4), 3)
  assert.equal(zombieSpeed(5, 30), 3)
  assert.equal(zombieSpeed(5, 31), 4.6)
  assert.equal(zombieSpeed(9, 0), 4.6)
  assert.equal(zombieSpeed(100, 35), 4.6)
  assert.equal(zombieSpeed(4, 4, 0), 1.4)
  assert.equal(zombieSpeed(4, 4, 4), 3)
})

test('Spawned zombies keep a seeded pace across ticks in solo and co-op', () => {
  function sample(humans: number) {
    const s = createMatch({ mode: 'zombies', map: 2, humans, seed: 123 })
    Object.assign(s, { round: 5, phase: 'live', pending: 2, nextSpawn: 0 })
    waves(s)
    const enemy = s.players[humans]
    const speed = enemy.zombiePace
    assert.ok(speed === 3 || speed === 4.6)
    s.tick++
    waves(s)
    assert.equal(enemy.zombiePace, speed)
    return speed
  }
  for (const humans of [1, 4]) assert.equal(sample(humans), sample(humans))
})

test('Purge rounds remain lethal after pickup expiry even at round 100', () => {
  const s = createMatch({ mode: 'zombies', map: 2 })
  const p = s.players[0],
    enemy = player(s, 1, 'c301_00')
  Object.assign(p, { x: 0, z: 34, aimX: 0, aimZ: -1, pitch: 0, weapon: 'AR', ammo: 10 })
  Object.assign(enemy, { x: 0, z: 31, team: 1, protection: 0, hp: 5552109 })
  s.players.push(enemy)
  s.purge = 1
  attack(s, p, { x: 0, z: 0, aimX: 0, aimZ: -1, fire: true })
  s.purge = 0
  projectiles(s)
  assert.equal(enemy.hp, 0)
})

const gunDamage = { AR: 100, SG: 90, RL: 1100, MG: 85, SR: 550, SMG: 65 }
function shot(
  weapon: keyof typeof gunDamage,
  tier = 0,
  pitch = 0,
  mode: 'zombies' | 'strike' = 'zombies',
) {
  const s = createMatch({ mode, map: 2 })
  const p = s.players[0]
  Object.assign(p, { x: 0, z: 34, aimX: 0, aimZ: -1, pitch, weapon, ammo: 10, upgraded: tier, burst: 0 })
  attack(s, p, { x: 0, z: 0, aimX: 0, aimZ: -1, fire: true })
  return s
}

test('Zombies weapons scale per pellet through all Pack-a-Punch tiers without buffing Strike', () => {
  for (const weapon of Object.keys(gunDamage) as (keyof typeof gunDamage)[]) {
    for (const [tier, scale] of [1, 2.2, 3.6, 5.5].entries()) {
      const s = shot(weapon, tier)
      assert.equal(s.bullets.length, weapon === 'SG' ? 6 : 1)
      for (const b of s.bullets) assert.equal(b.power, gunDamage[weapon] * scale)
    }
  }
  assert.equal(shot('AR', 0, 0, 'strike').bullets[0].power, 12)
})

test('Rifle hits reward head placement without multiplying burst charge', () => {
  for (const [pitch, expected] of [
    [-0.16, 100],
    [0, 300],
  ]) {
    const s = shot('AR', 0, pitch)
    const enemy = player(s, 1, 'c301_00')
    Object.assign(enemy, { x: 0, z: 31, team: 1, protection: 0, hp: zombieHealth(10) })
    s.players.push(enemy)
    projectiles(s)
    assert.equal(enemy.hp, 1045 - expected)
    assert.ok(Math.abs(s.players[0].burst - 5.43) < 0.001)
  }
})

import { waveSize, activeLimit, spawnTicks } from '../packages/simulation/zombies'
test('Wave pools use team size and cadence reaches a six-tick floor', () => {
  assert.deepEqual([1, 2, 3, 4].map(activeLimit), [24, 30, 36, 42])
  assert.deepEqual(
    [1, 2, 3, 4, 5, 9, 10, 20].map((round) => waveSize({ round, humans: 1 })),
    [4, 9, 14, 19, 24, 24, 36, 72],
  )
  assert.equal(waveSize({ round: 16, humans: 2 }), 72)
  assert.deepEqual([1, 2, 100].map(spawnTicks), [90, 81, 6])
})

test('Gun bash hits only the closest forward zombie, costs no ammo and respects recovery', () => {
  const s = createMatch({ mode: 'zombies', map: 2 })
  const p = s.players[0]
  Object.assign(p, { x: 0, z: 34, aimX: 0, aimZ: -1, ammo: 0, reserve: 0 })
  for (const z of [35, 31, 32.4, 32.9]) {
    const enemy = player(s, s.players.length, 'c301_00')
    Object.assign(enemy, { x: 0, z, team: 1, protection: 0, hp: 150 })
    s.players.push(enemy)
  }
  const input = { x: 0, z: 0, aimX: 0, aimZ: -1, bash: true, fire: true }
  attack(s, p, input)
  attack(s, p, input)
  assert.deepEqual(
    s.players.slice(1).map((q) => q.hp),
    [150, 150, 150, 0],
  )
  assert.equal(p.ammo, 0)
  assert.equal(s.bullets.length, 0)
  const encode = encoder()
  const remote = applyFrame(s, encode(s, s.events, true))
  assert.equal(remote.players[0].bash, 0.65)
  p.bash = 0
  assert.equal(applyFrame(remote, encode(s, [], false)).players[0].bash, 0)
})

test('A full squad holds extra zombies in reserve and refills a freed slot', () => {
  for (const map of [1, 2]) {
    const s = createMatch({ mode: 'zombies', map, humans: 4 })
    Object.assign(s, { phase: 'live', round: 40, nextSpawn: 0, pending: 50 })
    for (s.tick = 0; s.tick < 360; s.tick++) waves(s)
    assert.equal(s.players.length, 46)
    assert.equal(s.pending, 8)
    s.players[5].hp = 0
    waves(s)
    assert.equal(s.players.length, 46)
    assert.equal(s.pending, 7)
    assert.ok(s.players[5].hp > 0)
  }
})

test('Every Zombies survivor starts with a loaded Soline pistol', () => {
  for (const map of [1, 2]) {
    const match = createMatch({ mode: 'zombies', map, humans: 4 })
    for (const survivor of match.players) {
      assert.equal(survivor.weapon, 'HG')
      assert.equal(survivor.ammo, 12)
      assert.equal(survivor.reserve, 36)
    }
  }
  const match = createMatch({ mode: 'zombies', map: 1 })
  const survivor = match.players[0]
  const before = structuredClone(match)
  attack(match, survivor, { x: 0, z: 0, aimX: 0, aimZ: -1, fire: true })
  const remote = applyFrame(before, encoder()(match, match.events, true))
  assert.equal(remote.players[0].ammo, 11)
  assert.ok(remote.events.some((event) => event.type === 'fire' && event.weapon === 'HG'))
  assert.equal(createMatch({ mode: 'strike' }).players[0].weapon, 'SMG')
})
