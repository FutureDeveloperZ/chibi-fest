import { approach as street } from './kino.json' with { type: 'json' }
import { approach as cargo } from './airfield.json' with { type: 'json' }
import type { Player, Station } from './types.ts'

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
    const x = p.x - q.x, z = p.z - q.z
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
