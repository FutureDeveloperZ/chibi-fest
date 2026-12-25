import assert from 'node:assert/strict'
import test from 'node:test'
import { groundLayout, meadowGeometry } from '../packages/arena/duel/ground'
import { duelCover, duelDepth, duelSpawns, duelWidth } from '../packages/simulation/duel'

test('Overpass cracks, roots and wear masks align on every graphics tier', () => {
  const ground = groundLayout()
  assert.deepEqual(groundLayout(), ground)
  assert.ok(ground.fractures.length > 25)
  for (const band of [-1, 0, 1]) {
    const roots = ground.tufts.filter(({ z }) => (Math.abs(z) < 5.5 ? 0 : Math.sign(z)) === band)
    assert.ok(roots.length > 60, 'each lane has patches')
  }
  for (const c of duelCover) {
    assert.ok(
      ground.tufts.some(
        ({ x, z }) => Math.abs(x - c.x) < c.w * 0.5 + 0.25 && Math.abs(z - c.z) < c.d * 0.5 + 0.25,
      ),
      c.id + ' roots absent',
    )
  }
  for (const { x, z } of ground.tufts) {
    assert.ok(Math.abs(x) < duelWidth / 2 && Math.abs(z) < duelDepth / 2)
    for (const s of duelSpawns) assert.ok(Math.hypot(x - s.x, z - s.z) > 2.2)
    for (const c of duelCover) assert.ok(Math.abs(x - c.x) >= c.w / 2 || Math.abs(z - c.z) >= c.d / 2)
  }
  const counts = []
  for (const low of [true, false]) {
    const geometry = meadowGeometry(ground.tufts, low)
    geometry.computeBoundingBox()
    assert.ok(geometry.boundingBox!.min.y >= -0.01)
    assert.ok(geometry.boundingBox!.max.y <= 0.45)
    assert.ok(geometry.boundingBox!.max.y > 0.26)
    counts.push(geometry.index!.count / 3)
    geometry.dispose()
  }
  assert.ok(counts[0] < counts[1] && counts[0] < 20000 && counts[1] < 34000, 'blade triangles ' + counts)
})
