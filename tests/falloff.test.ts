import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createMatch, step } from '../packages/simulation/index.ts'
import { equip, player } from '../packages/simulation/roster.ts'
import { damageAt, type Weapon, type WeaponDefinition, weapons } from '../packages/simulation/weapons.ts'

const guns = (Object.keys(weapons) as Weapon[]).filter((w) => weapons[w].flight === 'instant')
const falloffOf = (w: Weapon) => (weapons[w] as WeaponDefinition).falloff!

test('guns keep full damage up close, fall evenly and never reach zero', () => {
  for (const w of guns) {
    const { start, end, floor } = falloffOf(w)
    assert.equal(damageAt(weapons[w], 0), 1)
    assert.equal(damageAt(weapons[w], start), 1)
    assert.ok(Math.abs(damageAt(weapons[w], (start + end) / 2) - (1 + floor) / 2) < 1e-9)
    assert.ok(Math.abs(damageAt(weapons[w], end) - floor) < 1e-9)
    assert.ok(Math.abs(damageAt(weapons[w], 500) - floor) < 1e-9)
  }
  const lowest = [...guns].sort((a, b) => falloffOf(a).floor - falloffOf(b).floor)
  assert.equal(lowest[0], 'SG')
  assert.equal(lowest[lowest.length - 1], 'SR')
  for (const w of ['RL', 'BLADE'] as const) assert.equal(damageAt(weapons[w], 40), 1)
})

/** Damage of one body shot at `gap` metres on an emptied floor. */
function shoot(mode: 'zombies' | 'duel', w: Weapon, gap: number, purge = 0) {
  const s = createMatch({ mode, map: 1, seed: 7, humans: mode === 'duel' ? 2 : 1 })
  s.cover = []
  s.nextSpawn = 1e9
  s.purge = purge
  const p = s.players[0]
  equip(p, w)
  const z = mode === 'duel' ? 0 : -1
  const from = mode === 'duel' ? -20 : 0
  // The theater hall runs along Z, the Duel court along X.
  const aim = mode === 'duel' ? { aimX: 1, aimZ: 0 } : { aimX: 0, aimZ: -1 }
  Object.assign(p, { x: from, z: mode === 'duel' ? z : 20, deck: 0, protection: 0, ...aim })
  const foe = mode === 'duel' ? s.players[1] : player(s, 1, 'c010_00')
  s.players[1] = foe
  Object.assign(foe, { team: 1, deck: 0, breach: -1, protection: 0, shield: 0, hp: 1e5 })
  Object.assign(foe, mode === 'duel' ? { x: from + gap, z } : { x: 0, z: 20 - gap })
  step(s, [{ x: 0, z: 0, ...aim, pitch: -Math.atan(0.5 / gap), fire: true }])
  return 1e5 - foe.hp
}

test('a rifle hit past the old cut-off lands with reduced damage in both modes', () => {
  for (const [mode, base] of [
    ['duel', weapons.AR.damage],
    ['zombies', weapons.AR.zombies.damage],
  ] as const) {
    const near = shoot(mode, 'AR', 4)
    const far = shoot(mode, 'AR', 30)
    assert.ok(Math.abs(near - base) < 0.01, `${mode} near ${near}`)
    assert.ok(Math.abs(far - base * damageAt(weapons.AR, 30)) < base * 0.02, `${mode} far ${far}`)
    assert.ok(shoot(mode, 'SR', 38) > shoot(mode, 'SR', 4) * 0.9, mode + ' sniper')
  }
})

test('Purge stays lethal at long range', () => {
  assert.equal(shoot('zombies', 'HG', 30, 10), 1e5)
})
