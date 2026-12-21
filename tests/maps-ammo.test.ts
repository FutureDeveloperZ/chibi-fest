import assert from 'node:assert/strict'
import test from 'node:test'
import { createMatch, type Match, type Station } from '../packages/simulation'
import { footprint } from '../packages/simulation/coin'
import { isKino, poweredBarrier, powerName } from '../packages/simulation/kino'
import { zombieMaps } from '../packages/simulation/maps'
import { interact, nearStation, stationCost } from '../packages/simulation/zombies'
import { walk } from '../tools/testing/walks'

const limit = 10
// Use the route audit's reversible half-metre movement edges. Start at the
// threshold and stay on the destination side, without buying a second door.
function nearestBuy(s: Match, door: Station, side: number) {
  const n = door.normal!
  const deck = door.deck ?? 0
  const queue = [{ x: door.x, z: door.z, deck, steps: 0 }]
  const visited = new Set<string>()
  const p = { ...s.players[0] }
  const beyond = (x: number, z: number) => side * ((x - door.x) * n.x + (z - door.z) * n.z)
  for (const cell of queue) {
    Object.assign(p, cell)
    const q = nearStation(s, p)
    if (
      beyond(p.x, p.z) >= 0.45 &&
      q &&
      (q.kind === 'AR' || q.kind === 'SMG') &&
      (q.deck ?? 0) === deck
    ) {
      const inZone = [q, q.alt].some(
        (a) => a && beyond(a.x, a.z) >= 0 && Math.hypot(a.x - p.x, a.z - p.z) <= 2.65,
      )
      if (inZone) return { q, cell, metres: cell.steps / 2 }
    }
    if (cell.steps >= limit * 2) continue
    for (const [dx, dz] of [
      [0.5, 0],
      [-0.5, 0],
      [0, 0.5],
      [0, -0.5],
    ]) {
      const x = cell.x + dx,
        z = cell.z + dz,
        key = x.toFixed(3) + ',' + z.toFixed(3)
      if (visited.has(key) || beyond(x, z) < -1e-6) continue
      const next = walk(s, cell, dx, dz)
      if (!next || Math.abs(next.deck - deck) > 1) continue
      visited.add(key)
      queue.push(next)
    }
  }
}

for (const { id, name } of zombieMaps)
  test(name + ' has affordable wall-buys at required gate approaches', () => {
    const fresh = () => createMatch({ mode: 'zombies', map: id, humans: 1, seed: 777 })
    const failures: string[] = []
    for (const [i, door] of fresh().stations.entries()) {
      if (door.kind !== 'door') continue
      const s = fresh()
      const q = s.stations[i]
      q.open = true
      const power = isKino(s) && q.name === powerName
      if (isKino(s))
        s.cover = s.cover.filter((c) => (power ? !poweredBarrier(c) : c.x !== q.x || c.z !== q.z))
      // The stage power switch faces the room and has no walkable reverse.
      for (const side of power ? [1] : [-1, 1]) {
        // The foyer descends immediately. Keep the Upper Hall side covered.
        if (isKino(s) && q.name === 'Foyer' && q.x === 23 && q.z === 7 && side === -1) continue
        const buy = nearestBuy(s, q, side)
        if (!buy || buy.q.cost > 600 || buy.metres > limit) {
          failures.push([i, q.name, side, buy?.q.cost ?? 'unreachable'].join(' '))
          continue
        }
        const p = s.players[0]
        const refill = Math.floor(buy.q.cost / 2)
        Object.assign(p, buy.cell, {
          weapon: buy.q.kind,
          upgraded: 0,
          reserve: 0,
          points: refill,
          swapLock: false,
        })
        assert.equal(stationCost(p, buy.q), refill)
        interact(s, p, { x: 0, z: 0, aimX: 0, aimZ: -1, interact: true })
        assert.equal(p.points, 0)
        assert.equal(p.reserve, p.maxAmmo * 5)
      }
    }
    assert.deepEqual(failures, [])
  })

test('All Zombies wall weapons use chalk and leave the floor clear', () => {
  for (const { id } of zombieMaps) {
    const s = createMatch({ mode: 'zombies', map: id })
    for (const q of s.stations) {
      if (!['AR', 'SMG', 'SG'].includes(q.kind)) continue
      assert.ok(q.chalkHeight && q.normal, [id, q.kind, q.x, q.z].join(' '))
      if (id === 2) assert.equal(footprint(q), undefined)
    }
  }
})

test('Nino foyer stairs have no floating buy and retain the downstairs SMG', () => {
  const { stations } = createMatch({ mode: 'zombies', map: 1 })
  assert.ok(!stations.some((q) => q.x === 24.35 && q.z === 5.8))
  assert.ok(stations.some((q) => q.kind === 'SMG' && q.x === 28 && q.z === 3 && q.deck === 0))
})
