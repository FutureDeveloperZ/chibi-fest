import { walks } from './walks.ts'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { createMatch } from '../../packages/simulation/index.ts'
import { zombieMaps } from '../../packages/simulation/maps.ts'
import { player } from '../../packages/simulation/roster.ts'
import { chase } from '../../packages/simulation/zombies.ts'
import { poweredBarrier } from '../../packages/simulation/kino.ts'
import { coinBand } from '../../packages/simulation/coin.ts'

const dir = '.cache/rewrite/routes'
mkdirSync(dir, { recursive: true })
const failures: string[] = []
for (const { id, name } of zombieMaps) {
  const s = createMatch({ mode: 'zombies', map: id, humans: 1, seed: 777 })
  const seats = createMatch({ mode: 'zombies', map: id, humans: 4 }).players
  const target = s.players[0]
  for (const q of s.stations)
    if (q.kind === 'door') {
      q.open = true
      if (id === 1) s.cover = s.cover.filter((c) => !poweredBarrier(c) && (c.x !== q.x || c.z !== q.z))
    }
  const travel = seats.map((seat) => walks(s, seat))
  writeFileSync(dir + '/' + id + '-walks.json', JSON.stringify(travel, null, 2))
  console.log(
    name,
    travel.map((t) => t.results.length),
    travel.flatMap((t) => t.missing).slice(0, 12),
  )
  for (const row of travel) assert.deepEqual(row.missing, [], name + ' unreachable stations')
  const counts = new Map<string, number>()
  const rows = []
  for (const seat of seats) {
    Object.assign(target, { x: seat.x, z: seat.z, deck: seat.deck, protection: 1000 })
    for (const [index, q] of s.stations.entries()) {
      if (q.kind !== 'window' || !q.normal) continue
      const actor = player(s, 1)
      Object.assign(actor, {
        x: q.x + q.normal.x,
        z: q.z + q.normal.z,
        deck: q.deck ?? 0,
        team: 1,
        breach: -1,
        nextThink: s.tick,
      })
      s.players[1] = actor
      let ticks = 0
      while (
        Math.hypot(actor.x - target.x, actor.z - target.z, actor.deck - target.deck) > 1.55 &&
        ticks < 6000
      ) {
        s.tick++
        ticks++
        chase(s, actor)
        assert.ok(Number.isFinite(actor.x + actor.z + actor.deck), name)
        if (ticks % 6 === 0) {
          const deck = id === 1 ? (actor.deck > 1.6 ? 3.2 : 0) : coinBand(actor.deck)
          const key = [Math.floor(actor.x), Math.floor(actor.z), deck].join(',')
          counts.set(key, (counts.get(key) ?? 0) + 1)
        }
      }
      rows.push({ window: index, seat: seat.id, seconds: ticks / 60 })
      if (ticks === 6000) failures.push(name + ' window ' + index + ' to seat ' + seat.id)
    }
  }
  writeFileSync(dir + '/' + id + '.json', JSON.stringify(rows, null, 2))
  for (const floor of id === 1 ? [0, 3.2] : [-6, 0, 6]) {
    const cells = []
    for (const [key, count] of counts) {
      const [x, z, y] = key.split(',').map(Number)
      if (y !== floor) continue
      cells.push(
        `<rect x="${x}" y="${z}" width="1" height="1" fill="#ffb454" opacity="${Math.min(1, 0.15 + Math.log1p(count) / 7)}"/>`,
      )
    }
    writeFileSync(
      dir + '/' + id + '-' + floor + '.svg',
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-54 -46 108 92" width="1080" height="920"><rect x="-54" y="-46" width="108" height="92" fill="#101b2e"/><text x="-51" y="-42" fill="white" font-size="2">${name} · ${floor} m · breach routes</text>${cells.join('')}</svg>`,
    )
  }
  console.log(
    name,
    rows.length,
    'breach routes, maximum seconds',
    Math.max(...rows.map((r) => r.seconds)),
  )
}
assert.deepEqual(failures, [])
