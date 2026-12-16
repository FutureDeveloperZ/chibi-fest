import { activeBreach, floorBand, isAirfield } from './airfield.ts'
import { isCoin } from './coin.ts'
import { coinEntrance, pathDistance } from './coin-path.ts'
import { trapTarget } from './coin-actions.ts'
import { localBreach } from './entrance.ts'
import { riding } from './lift.ts'
import type { Match, Player, Point, Station } from './types.ts'

export type Assignment = { q: Station; target: Player }

export function available(s: Match, p: Player) {
  return !p.team && p.hp > 0 && !p.boothUntil && !riding(s, p.id)
}

function distance(s: Match, from: Point, target: Player) {
  if (isCoin(s)) return pathDistance(s, from, target)
  if (isAirfield(s) && floorBand(target.deck) !== (from.deck ?? 0)) return Infinity
  return Math.hypot(from.x - target.x, from.z - target.z, (from.deck ?? 0) - target.deck)
}

function entrance(s: Match, target: Player, seed: number, maxDistance: number) {
  if (isCoin(s)) return coinEntrance(s, seed, target, maxDistance)
  const choices = s.stations.filter(
    (q) =>
      q.kind === 'window' &&
      (isAirfield(s) ? activeBreach(s, q) : q.gate === undefined || s.stations[q.gate].open),
  )
  return localBreach(
    s,
    choices.map((q) => ({ q, d: distance(s, q, target) })),
    seed,
    maxDistance,
  )
}

// The attacker can be several metres outside the map while in a queue.
// Always measure that lane from the first walkable point inside the sill.
function anchor(s: Match, enemy: Player): Point {
  const q = s.stations[enemy.breach]
  if (!q?.normal) return enemy
  return { x: q.x + q.normal.x, z: q.z + q.normal.z, deck: q.deck }
}

const outside = 32,
  graceTicks = 48
export function horde(s: Match, checkRange = false) {
  const targets = s.players.slice(0, s.humans).filter((p) => available(s, p))
  const pressure = new Array<number>(s.humans).fill(0)
  const distant: { enemy: Player; range: number }[] = []
  for (const enemy of s.players) {
    if (!enemy.team || !enemy.hp) continue
    const at = anchor(s, enemy)
    let nearest: Player | undefined,
      best = Infinity
    for (const target of targets) {
      const range = distance(s, at, target)
      if (range < best) {
        nearest = target
        best = range
      }
    }
    // Allow for the casino's grid distance on diagonal routes. Retain the
    // horde near ANY survivor, including the one a teammate has left behind.
    const away = targets.length > 0 && best > (isCoin(s) ? outside * 1.3 : outside)
    if (checkRange) {
      if (!away || (isCoin(s) && trapTarget(s, enemy))) enemy.distantSince = undefined
      else {
        enemy.distantSince ??= s.tick
        if (s.tick - enemy.distantSince >= graceTicks) distant.push({ enemy, range: best })
      }
    }
    if (away || !nearest) continue
    // Keep commitments through the entrance queue. Once nearby, let a
    // group of survivors share the same horde and draw aggro naturally.
    const assigned = enemy.pursuit === undefined ? undefined : s.players[enemy.pursuit]
    if (
      assigned &&
      assigned !== nearest &&
      available(s, assigned) &&
      best > 8 &&
      distance(s, at, assigned) <= best + 5
    )
      nearest = assigned
    pressure[nearest.id]++
    if (checkRange) enemy.pursuit = nearest.id
  }
  function assign(seed: number, maxDistance = Infinity): Assignment | undefined {
    if (!targets.length) return
    const start = seed % targets.length
    const order = targets
      .slice(start)
      .concat(targets.slice(0, start))
      .sort((a, b) => pressure[a.id] - pressure[b.id])
    for (const target of order) {
      const q = entrance(s, target, seed, maxDistance)
      if (q) {
        pressure[target.id]++
        return { q, target }
      }
    }
  }
  return { assign, distant }
}
