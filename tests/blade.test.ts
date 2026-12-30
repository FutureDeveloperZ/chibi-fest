import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three'
import { FieldEffects } from '../packages/engine/field-effects.ts'
import { Tracers } from '../packages/engine/tracers.ts'
import { LocalShotClock } from '../packages/networking/shot-clock.ts'
import { duelWeapons } from '../packages/simulation/duel.ts'
import { createMatch, step } from '../packages/simulation/index.ts'
import { equip, ladder, player } from '../packages/simulation/roster.ts'
import type { Input, Match } from '../packages/simulation/types.ts'
import { bladeSwing, weapons } from '../packages/simulation/weapons.ts'
import { bladeCut, bladeSwingTime } from '../packages/viewmodel/blade.ts'

/** Open floor in the theater's main hall, with zombies placed relative to the swordsman. */
function duelist(offsets: [number, number][], hp = 5000) {
  const s = createMatch({ mode: 'zombies', map: 1, seed: 3 })
  s.phase = 'live'
  s.nextSpawn = 1e9
  s.pending = 0
  const p = s.players[0]
  Object.assign(p, { x: 0, z: 9, deck: 0, protection: 0 })
  equip(p, 'BLADE')
  const enemies = offsets.map(([x, z], i) => {
    const enemy = player(s, i + 1, 'c010_00')
    Object.assign(enemy, { team: 1, x, z: 9 - z, deck: 0, hp, shield: 0, protection: 0, breach: -1 })
    s.players[i + 1] = enemy
    return enemy
  })
  return { s, p, enemies }
}
const aim: Input = { x: 0, z: 0, aimX: 0, aimZ: -1 }
const run = (s: Match, ticks: number, input: Input = aim) => {
  const events = []
  for (let i = 0; i < ticks; i++) {
    step(s, [input])
    events.push(...s.events)
  }
  return events
}

test('one swing cuts everyone in front and nobody behind', () => {
  const { s, p, enemies } = duelist([
    [0, 1.6],
    [-1.5, 1.4],
    [1.5, 1.4],
    [0, -1.6],
  ])
  p.ammo = 0
  p.reserve = 0
  run(s, 1, { ...aim, fire: true })
  const lost = enemies.map((e) => 5000 - e.hp)
  assert.deepEqual(lost, [1200, 1200, 1200, 0])
  assert.equal(s.bullets.length, 0, 'An empty sword throws no wave')
  assert.equal(p.ammo, 0)
  assert.ok(p.cooldown > 0)
})

test('the wave passes through three zombies and bursts on the third', () => {
  const { s, p, enemies } = duelist([
    [0, 5],
    [0.6, 7.5],
    [-0.6, 10],
    [1.6, 10.6],
    [0, 14.5],
  ])
  for (const e of enemies) e.reload = 0
  const shot = run(s, 1, { ...aim, fire: true })
  assert.equal(shot.find((e) => e.type === 'fire')?.weapon, 'BLADE')
  assert.equal(p.ammo, weapons.BLADE.ammo - 1)
  assert.equal(s.bullets[0].kind, 'BLADE')
  const events = run(s, 60)
  const blast = events.filter((e) => e.type === 'blast')
  assert.equal(blast.length, 1)
  assert.equal(blast[0].weapon, 'BLADE')
  assert.equal(s.bullets.length, 0)
  for (const e of enemies.slice(0, 3)) assert.ok(e.hp <= 4000, String(e.hp))
  assert.ok(enemies[3].hp < 5000, 'The burst reaches a neighbour')
  assert.equal(enemies[4].hp, 5000)
  assert.ok(events.filter((e) => e.type === 'hit').every((e) => !e.head))
})

test('a wave that meets nobody still bursts at a wall or at its full range', () => {
  const { s } = duelist([])
  run(s, 1, { ...aim, fire: true })
  const blast = run(s, 100).filter((e) => e.type === 'blast')
  assert.equal(blast.length, 1)
  assert.ok(9 - blast[0].z <= weapons.BLADE.range + 1)
})

test('someone cut by the swing is not hit again by the same wave', () => {
  const { s, enemies } = duelist([[0, 2]])
  run(s, 20, { ...aim, fire: true })
  assert.equal(enemies[0].hp, 5000 - bladeSwing.damage)
})

test('the sword is its own class: not a launcher, a bot gun or a Duel round', () => {
  assert.ok(!(duelWeapons as readonly string[]).includes('BLADE'))
  assert.ok(!(ladder as readonly string[]).includes('BLADE'))
  assert.notDeepEqual(weapons.BLADE, weapons.RL)
})

test('online prediction keeps swinging with no charge left', () => {
  const { p } = duelist([])
  p.ammo = 0
  const clock = new LocalShotClock()
  clock.sync(p)
  assert.equal(clock.step(1 / 60, { ...aim, fire: true }, p)?.weapon, 'BLADE')
  equip(p, 'RL')
  p.ammo = 0
  clock.sync(p)
  assert.equal(clock.step(1 / 60, { ...aim, fire: true }, p), undefined)
})

test('a cut crosses once, then settles before the weapon can swing again', () => {
  let last = -Infinity
  for (let age = 0; age <= 0.2; age += 0.01) {
    const { sweep } = bladeCut(age)
    assert.ok(sweep >= last && sweep >= -1 && sweep <= 1)
    last = sweep
  }
  assert.equal(last, 1)
  assert.equal(bladeCut(bladeSwingTime).weight, 0)
  assert.equal(bladeCut(Infinity).weight, 0)
  assert.ok(bladeSwingTime < weapons.BLADE.delay)
})

test('waves draw as one pooled batch and their burst differs from a rocket', () => {
  const { s } = duelist([])
  run(s, 1, { ...aim, fire: true })
  run(s, 8)
  const tracers = new Tracers()
  const waves = tracers.pool.children.find((c) => c instanceof T.InstancedMesh) as T.InstancedMesh
  tracers.update(s, new T.PerspectiveCamera(), 0)
  assert.equal(waves.count, 1)
  assert.equal(tracers.pool.count, 0)
  s.bullets.length = 0
  tracers.update(s, new T.PerspectiveCamera(), 0)
  assert.equal(waves.count, 0)

  const drawn = (weapon: 'BLADE' | 'RL') => {
    const effects = new FieldEffects(new T.Scene())
    effects.fromEvent({ type: 'blast', x: 0, z: 0, y: 1, id: 0, target: -1, weapon }, 0)
    effects.update(s, 0.1)
    const data = effects.mesh.geometry.getAttribute('look') as T.InterleavedBufferAttribute
    const cells = Array.from({ length: effects.mesh.geometry.instanceCount }, (_, i) => data.getX(i))
    effects.dispose()
    return cells
  }
  assert.ok(drawn('BLADE').includes(3), 'The burst has a shock ring')
  assert.ok(!drawn('RL').includes(3))
})
