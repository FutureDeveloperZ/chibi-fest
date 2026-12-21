import assert from 'node:assert/strict'
import { slide } from '../../packages/simulation/arena.ts'
import { powerName } from '../../packages/simulation/kino.ts'
import { useDevice } from '../../packages/simulation/kino-actions.ts'
import { movement } from '../../packages/simulation/mobility.ts'
import { stats } from '../../packages/simulation/roster.ts'
import type { Match, Player } from '../../packages/simulation/types.ts'
import { nearStation } from '../../packages/simulation/zombies.ts'

type Cell = { x: number; z: number; deck: number; steps: number }
const key = (p: Cell) => [Math.round(p.x * 1000), Math.round(p.z * 1000), p.deck.toFixed(3)].join(',')
const stride = 0.5
// Every edge must support the reverse movement, including its original floor.
export function walk(s: Match, from: Cell, x: number, z: number) {
  const to = { ...from, steps: from.steps + 1 }
  for (let i = 0; i < 6; i++) slide(s, to, x / 6, z / 6)
  if (Math.hypot(to.x - from.x - x, to.z - from.z - z) > 1e-6) return
  const back = { ...to }
  for (let i = 0; i < 6; i++) slide(s, back, -x / 6, -z / 6)
  if (Math.hypot(back.x - from.x, back.z - from.z, back.deck - from.deck) < 1e-6) return to
}
export function walks(s: Match, seat: Player) {
  const queue: Cell[] = []
  const visited = new Set<string>()
  const pending = new Set(s.stations.filter((q) => !q.open && q.kind !== 'window' && q.kind !== 'door'))
  const probe = { ...seat }
  const results: {
    station: number
    kind: string
    seat: number
    metres: number
    seconds: number
    origin: string
  }[] = []
  const access = new Map<string, Cell>()
  function explore(start: Cell, origin: string) {
    queue.length = 0
    queue.push(start)
    visited.clear()
    visited.add(key(start))
    for (let i = 0; i < queue.length && pending.size; i++) {
      const p = queue[i]
      Object.assign(probe, p)
      for (const q of pending) {
        if (Math.abs((q.deck ?? 0) - p.deck) > 1 || Math.hypot(q.x - p.x, q.z - p.z) > 2.65) continue
        probe.aimX = q.x - p.x
        probe.aimZ = q.z - p.z
        if (nearStation(s, probe) !== q) continue
        pending.delete(q)
        if (q.device) access.set(q.device, p)
        results.push({
          origin,
          station: s.stations.indexOf(q),
          kind: q.kind,
          seat: seat.id,
          metres: p.steps * stride,
          seconds: (p.steps * stride) / (movement.run * stats[seat.weapon].move),
        })
      }
      for (const [x, z] of [
        [stride, 0],
        [-stride, 0],
        [0, stride],
        [0, -stride],
      ]) {
        const next = walk(s, p, x, z)
        if (!next || visited.has(key(next))) continue
        visited.add(key(next))
        queue.push(next)
      }
    }
  }
  explore({ x: seat.x, z: seat.z, deck: seat.deck, steps: 0 }, 'spawn')
  const stage = s.stations.find((q) => q.device === 'pad')
  if (stage) {
    const power = s.stations.find((q) => q.name === powerName || q.device === 'power')!
    const link = s.stations.find((q) => q.device === 'link')!
    const exit = s.stations.find((q) => q.device === 'exit')!
    const match = {
      ...s,
      events: [],
      players: [probe],
      stations: s.stations.map((q) => ({ ...q, open: q === power || q.open })),
    }
    const use = (q: typeof stage) => {
      const cell = access.get(q.device!)
      assert.ok(cell, q.name)
      Object.assign(probe, cell)
      useDevice(match, probe, match.stations[s.stations.indexOf(q)])
    }
    use(stage)
    use(link)
    use(stage)
    assert.ok(probe.boothUntil)
    explore({ x: probe.x, z: probe.z, deck: probe.deck, steps: 0 }, 'teleporter arrival')
    use(exit)
    assert.equal(probe.boothUntil, 0)
    assert.ok(Math.hypot(probe.x - link.x, probe.z - link.z) < 0.1)
  }
  return {
    results,
    missing: Array.from(pending, (q) => [seat.id, s.stations.indexOf(q), q.kind, q.x, q.z, q.deck]),
  }
}
