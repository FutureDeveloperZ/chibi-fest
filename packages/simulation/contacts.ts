import { airfieldRoof, isAirfield } from './airfield.ts'
import { coverHeight } from './arena.ts'
import { dt, type Bullet, type Match, type Player } from './types.ts'

/** Sweep through the deck and expanded scenery, keeping the earliest contact on this tick. */
export function sceneryContact(s: Match, b: Bullet, duration = dt) {
  const dx = b.vx * duration,
    dy = b.vy * duration,
    dz = b.vz * duration
  let nearest = Infinity
  if (dy < 0) nearest = -b.y / dy
  if (s.mode === 'zombies' && dy > 0) {
    const roof = isAirfield(s) ? airfieldRoof(b.x, b.z) : 4.6
    if (b.y <= roof) nearest = (roof - b.y) / dy
  }
  if (dx) nearest = Math.min(nearest, ((Math.sign(dx) * s.width) / 2 - b.x) / dx)
  if (dz) nearest = Math.min(nearest, ((Math.sign(dz) * s.depth) / 2 - b.z) / dz)
  const l = Math.min(b.x, b.x + dx),
    r = Math.max(b.x, b.x + dx)
  const back = Math.min(b.z, b.z + dz),
    front = Math.max(b.z, b.z + dz)
  for (const c of s.cover) {
    if (l > c.x + c.w / 2 || r < c.x - c.w / 2 || back > c.z + c.d / 2 || front < c.z - c.d / 2)
      continue
    const h = coverHeight(s, c)
    if (Math.min(b.y, b.y + dy) > h) continue
    const x0 = dx ? (c.x - c.w / 2 - b.x) / dx : -Infinity,
      x1 = dx ? (c.x + c.w / 2 - b.x) / dx : Infinity
    const z0 = dz ? (c.z - c.d / 2 - b.z) / dz : -Infinity,
      z1 = dz ? (c.z + c.d / 2 - b.z) / dz : Infinity
    const y0 = dy ? -b.y / dy : -Infinity,
      y1 = dy ? (h - b.y) / dy : Infinity
    const enter = Math.max(0, Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1))
    const exit = Math.min(1, Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1))
    if (enter <= exit && enter < nearest) nearest = enter
  }
  return nearest <= 1 ? nearest : Infinity
}

/** Segment versus finite upright cylinder. Clip horizontal and vertical intervals together. */
export function actorContact(b: Bullet, q: Player, radius: number, duration = dt) {
  const dx = b.vx * duration,
    dy = b.vy * duration,
    dz = b.vz * duration
  const x = b.x - q.x,
    z = b.z - q.z
  if (Math.abs(x) > radius + Math.abs(dx) || Math.abs(z) > radius + Math.abs(dz)) return Infinity
  const base = q.jumpHeight,
    top = base + (q.crouching ? 1.16 : 1.64)
  if (Math.min(b.y, b.y + dy) > top || Math.max(b.y, b.y + dy) < base) return Infinity
  const a = dx * dx + dz * dz,
    c = x * x + z * z - radius * radius
  let enter = 0,
    exit = 1
  if (a < 1e-15) {
    if (c > 0) return Infinity
  } else {
    const along = dx * x + dz * z
    const discriminant = along * along - a * c
    if (discriminant < 0) return Infinity
    const root = Math.sqrt(discriminant)
    enter = Math.max(0, (-along - root) / a)
    exit = Math.min(1, (-along + root) / a)
  }
  if (dy) {
    const bottom = (base - b.y) / dy,
      ceiling = (top - b.y) / dy
    enter = Math.max(enter, Math.min(bottom, ceiling))
    exit = Math.min(exit, Math.max(bottom, ceiling))
  }
  return enter <= exit ? enter : Infinity
}
