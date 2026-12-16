import { approach as street } from './kino.json' with { type: 'json' }
import { approach as cargo } from './airfield.json' with { type: 'json' }
import type { Match, Player, Station } from './types.ts'

// Distances start at the interaction point, which can be set back from the
// actual window. The Blender builders use these same dimensions and handedness.
function side(q: Station) {
  return Math.sign(q.x) * (q.z < 0 ? 1 : -1)
}

function approach({ bend, radius, run, sill }: typeof street) {
  const corner = bend - radius
  const arc = (Math.PI * radius) / 2
  const length = corner + arc + run - radius

  /** Arc length to the window, including the return hidden around the corner. */
  function distance(p: Player, q: Station) {
    const n = q.normal!
    const x = p.x - q.x,
      z = p.z - q.z
    const depth = -x * n.x - z * n.z
    if (depth <= corner) return depth
    const u = side(q) * (x * n.z - z * n.x)
    if (u >= radius) return corner + arc + u - radius
    return corner + radius * Math.atan2(depth - corner, radius - u)
  }

  /** Face the tangent even when queuing behind the lead attacker. */
  function place(p: Player, q: Station, remaining = length) {
    const n = q.normal!
    const angle = Math.min(Math.PI / 2, Math.max(0, (remaining - corner) / radius))
    const turn = side(q)
    const lateral = turn * (radius * (1 - Math.cos(angle)) + Math.max(0, remaining - corner - arc))
    const depth = Math.min(remaining, corner) + radius * Math.sin(angle)
    p.x = q.x - n.x * depth + n.z * lateral
    p.z = q.z - n.z * depth - n.x * lateral
    p.aimX = n.x * Math.cos(angle) - n.z * turn * Math.sin(angle)
    p.aimZ = n.z * Math.cos(angle) + n.x * turn * Math.sin(angle)
  }

  // Preserve the established time from spawning to reaching the boards.
  const speedScale = (length - sill - 0.63) / (7.6 - 0.63)
  return { length, sill, speedScale, distance, place }
}

export const theaterLane = approach(street)
export const airfieldLane = approach(cargo)

// Short, straight service recesses fit between the casino's neighbouring rooms.
export const coinLane = approach({ sill: 0, bend: 5.6, radius: 0.25, run: 0.25, halfWidth: 1.46 })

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
