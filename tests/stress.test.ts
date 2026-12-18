import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { Impacts } from '../packages/rendering/impacts.ts'
import { createMatch, step } from '../packages/simulation/index.ts'
import { zombieMaps } from '../packages/simulation/maps.ts'

test('5,000 surface contacts retain a fixed instance buffer and expire', () => {
  const marks = new Impacts(128)
  const wall = new T.Mesh(
    new T.PlaneGeometry(),
    new T.ShaderMaterial({ uniforms: { muzzle: { value: 0 } } }),
  )
  marks.bind(wall)
  const buffer = marks.batch.instanceMatrix
  for (let i = 0; i < 5000; i++)
    marks.add({ type: 'impact', id: 0, target: -1, x: 0, y: 0, z: 0, direction: [0, 0, -1] }, i / 200)
  marks.update(25)
  assert.equal(marks.batch.count, 128)
  assert.equal(marks.batch.instanceMatrix, buffer)
  marks.update(71)
  assert.equal(marks.batch.count, 0)
})
for (const { id, name } of zombieMaps)
  test(name + ' four-player sustained fire is reproducible', () => {
    function simulate() {
      const s = createMatch({ mode: 'zombies', map: id, humans: 4, seed: 777 })
      const commands = s.players.map(() => ({ x: 0, z: 0, aimX: 0, aimZ: -1, fire: true }))
      let shots = 0
      for (let i = 0; i < 900 && !s.over; i++) {
        step(s, commands)
        shots += s.events.filter((e) => e.type === 'fire').length
        assert.ok(s.players.every((p) => Number.isFinite(p.x + p.z + p.deck + p.hp)))
        assert.equal(s.bullets.length, 0)
      }
      assert.ok(shots > 100)
      return s
    }
    const start = performance.now()
    const a = simulate()
    const duration = performance.now() - start
    assert.deepEqual(a, simulate())
    assert.ok(
      duration < Number(process.env.SIM_BUDGET_MS ?? 10000),
      name + ' seed 777 took ' + duration + 'ms',
    )
  })
