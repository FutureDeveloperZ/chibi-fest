import { approach as street } from './kino.json' with { type: 'json' }
import type { Match, Player, Station } from './types.ts'

// Distances start at the interaction point, which can be set back from the
// actual window. The Blender builders use these same dimensions and handedness.
function side(q: Station) {
  return Math.sign(q.x) * (q.z < 0 ? 1 : -1)
}

function approach({ bend, radius, run, sill }: typeof street, direction = side, startDepth = bend) {
  const corner = bend - radius
  const arc = (Math.PI * radius) / 2
  // The outdoor leg can angle back towards the facade to keep spawns out of view.
  const leg = Math.hypot(run - radius, startDepth - bend)
  const across = (run - radius) / leg
  const outward = (startDepth - bend) / leg
  const length = corner + arc + leg

  /** Arc length to the window, including the return hidden around the corner. */
  function distance(p: Player, q: Station) {
    const n = q.normal!
    const x = p.x - q.x,
      z = p.z - q.z
    const depth = -x * n.x - z * n.z
    const u = direction(q) * (x * n.z - z * n.x)
    // Paired attackers have a lateral offset on the last straight. Select
    // the diagonal only beyond the paired positions, never for the two board attackers.
    if (u >= radius && (depth > corner || (outward !== 0 && u > 1)))
      return corner + arc + (u - radius) / across
    if (depth <= corner) return depth
    return corner + radius * Math.atan2(depth - corner, radius - u)
  }

  /** Face the tangent even when queuing behind the lead attacker. */
  function place(p: Player, q: Station, remaining = length) {
    const n = q.normal!
    const angle = Math.min(Math.PI / 2, Math.max(0, (remaining - corner) / radius))
    const turn = direction(q)
    const along = Math.max(0, remaining - corner - arc)
    const lateral = turn * (radius * (1 - Math.cos(angle)) + along * across)
    const depth = Math.min(remaining, corner) + radius * Math.sin(angle) + along * outward
    p.x = q.x - n.x * depth + n.z * lateral
    p.z = q.z - n.z * depth - n.x * lateral
    const forward = along ? outward : Math.cos(angle)
    const tangent = along ? across : Math.sin(angle)
    p.aimX = n.x * forward - n.z * turn * tangent
    p.aimZ = n.z * forward + n.x * turn * tangent
  }

  // Preserve the established time from spawning to reaching the boards.
  const speedScale = (length - sill - 0.63) / (7.6 - 0.63)
  return { length, sill, speedScale, distance, place }
}

export const theaterLane = approach(street)

// Rear pairs approach from opposite outer edges. The remaining windows
// turn away from nearby rooms and the central lift shaft.
export const coinSide = (q: Station) => Math.sign(q.x) * (q.normal!.z < 0 ? -1 : 1)
export const coinReveal = { offset: 1.37, depth: 0.84, width: 0.24, height: 2.78 }
const hall = { sill: 0, bend: 4.3, radius: 0.6, run: 4.9, halfWidth: 1.25 }
const hallLane = approach(hall, coinSide)
const streetLane = approach({ ...hall, bend: 2.4, radius: 0.4 }, coinSide, 0.8)
export const coinLane = (q: Station) => (q.serviceHall ? hallLane : streetLane)

// Local u points into the blind return. Walk the perimeter in order so
// collision can put its thickness on the outside of each rendered face.
const { halfWidth: w, bend, run } = hall
const near = bend - w,
  far = bend + w,
  end = run + 0.6
export const hallWalls = [
  [-w, 0, -w, far],
  [-w, far, end, far],
  [end, far, end, near],
  [end, near, w, near],
  [w, near, w, 0],
] as const
export const hallSlabs = [
  [-w, 0, w, near],
  [-w, near, end, far],
] as const

// Rotate among the short, reachable routes. Give empty lanes priority over
// a queue, but never send extra attackers across the map to find one.
export function localBreach(
  s: Match,
  choices: { q: Station; d: number }[],
  seed: number,
  maxDistance = Infinity,
) {
  const sorted = choices.filter(({ d }) => d < maxDistance).sort((a, b) => a.d - b.d)
  if (!sorted.length) return
  const limit = Math.max(16, sorted[0].d + 9)
  const near = sorted.filter((row) => row.d <= limit).slice(0, 5)
  const queues = near.map(({ q }) => {
    let count = 0
    for (const p of s.players) if (p.hp > 0 && p.team && s.stations[p.breach] === q) count++
    return count
  })
  const shortest = Math.min(...queues)
  const free = near.filter((_, i) => queues[i] === shortest)
  return free[seed % free.length].q
}
