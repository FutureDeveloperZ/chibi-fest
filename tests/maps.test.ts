import { slide } from '../packages/simulation/arena.ts'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { createMatch, rules } from '../packages/simulation/index.ts'
import { sanitizeProfile } from '../packages/progression/index.ts'
import { zombieMaps } from '../packages/simulation/maps.ts'

test('retired Zombies references migrate in profiles and fail at match creation', () => {
  assert.equal(rules.zombies.maps[0], undefined)
  for (const map of [0, -1, 3, 1.2, NaN]) {
    assert.throws(() => createMatch({ mode: 'zombies', map }), RangeError)
    assert.equal(sanitizeProfile({ map, xp: 999 }).map, 1)
    assert.equal(sanitizeProfile({ map, xp: 999 }).xp, 999)
  }
  assert.equal(createMatch({ mode: 'strike', map: 0 }).map, 0)
  assert.equal(sanitizeProfile({ map: 5 }).map, 1)
})
for (const { id, name } of zombieMaps)
  test(name + ' keeps its original ID and four spawn positions', () => {
    assert.equal(rules.zombies.maps[id], name)
    assert.equal(sanitizeProfile({ map: id }).map, id)
    const s = createMatch({ mode: 'zombies', map: id, humans: 4 })
    assert.equal(new Set(s.players.map((p) => [p.x, p.z].join())).size, 4)
    assert.ok(s.stations.some((q) => q.kind === 'window'))
  })

for (const { id, name } of zombieMaps)
  test(name + ' has five distinct walkable tour positions per room', () => {
    const folder = 'docs/maps/' + name.toLowerCase().replaceAll(' ', '-')
    const rooms = JSON.parse(readFileSync(folder + '/locations.json', 'utf8')).rooms
    const cameras: { name: string; views: [number, number, number][] }[] = JSON.parse(
      readFileSync(folder + '/cameras.json', 'utf8'),
    )
    assert.deepEqual(
      cameras.map((c) => c.name),
      rooms.map((r: { name: string } | string[]) => (Array.isArray(r) ? r[0] : r.name)),
    )
    const s = createMatch({ mode: 'zombies', map: id })
    for (const room of cameras) {
      assert.equal(room.views.length, 5)
      assert.equal(new Set(room.views.map((v) => v.join())).size, 5)
      for (const [x, z, deck] of room.views) {
        const point = { x, z, deck }
        slide(s, point, 0.01, 0)
        assert.ok(
          Math.abs(point.x - x - 0.01) < 0.0001 && Math.abs(point.deck - deck) < 0.02,
          room.name + ' ' + [x, z, deck],
        )
      }
    }
  })
