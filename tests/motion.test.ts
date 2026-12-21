import assert from 'node:assert/strict'
import test from 'node:test'
import { PerspectiveCamera } from 'three'
import { FirstPersonRig } from '../packages/engine/rigs.ts'
import { defaults } from '../packages/progression/index.ts'
import { createMatch, step } from '../packages/simulation/index.ts'
import { player } from '../packages/simulation/roster.ts'
import { chase } from '../packages/simulation/zombies.ts'

test('enemies telegraph a strike and lose the windup when the survivor escapes', () => {
  const s = createMatch({ mode: 'zombies', map: 1 })
  const p = s.players[0],
    z = player(s, 1)
  p.protection = 0
  Object.assign(z, { x: p.x + 1, z: p.z, team: 1, breach: -1, protection: 0 })
  s.players.push(z)
  chase(s, z)
  assert.equal(p.hp, 100)
  assert.ok(z.interacting > 0)
  z.x += 4
  chase(s, z)
  assert.equal(z.interacting, 0)
  z.x = p.x + 1
  for (let i = 0; i < 13; i++) chase(s, z)
  assert.equal(p.hp, 83)
})
test('sprint acceleration, braking and diagonal speed are bounded', () => {
  const s = createMatch({ mode: 'zombies', map: 1 }),
    p = s.players[0]
  const input = { x: 1, z: -1, aimX: 0, aimZ: -1, dash: true }
  step(s, [input])
  assert.ok(Math.hypot(p.vx, p.vz) < 9)
  for (let i = 0; i < 11; i++) step(s, [input])
  assert.ok(Math.abs(Math.hypot(p.vx, p.vz) - 9.6) < 0.01)
  const x = p.x
  for (let i = 0; i < 10; i++) step(s)
  assert.ok(p.x - x < 0.1 && Math.hypot(p.vx, p.vz) < 0.01)
})
test('crouch eases the eye without changing the aim vector', () => {
  const p = createMatch({ mode: 'zombies' }).players[0],
    c = new PerspectiveCamera(),
    rig = new FirstPersonRig(defaults)
  rig.place(c, p, 1 / 60, 0, false)
  p.crouching = true
  rig.place(c, p, 1 / 60, 0, false)
  assert.ok(c.position.y > 0.95 && c.position.y < 1.42)
  rig.place(c, p, 1, 0, false)
  assert.ok(Math.abs(c.position.y - 0.94) < 0.001)
})
