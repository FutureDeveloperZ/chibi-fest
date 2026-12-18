import { coinContact } from './coin-path.ts'
import { isCoin } from './coin.ts'
import { approach as theater } from './kino.json' with { type: 'json' }
import { isKino, kinoFloor, beneathGallery } from './kino.ts'
import { coverHeight } from './arena.ts'
import { dt, type Bullet, type Match, type Player } from './types.ts'

/** The navigation boundary stops survivors. Only the apertures open onto inbound lanes. */
function perimeter(s: Match, b: Bullet, dx: number, dy: number, dz: number) {
  const left = -s.width / 2,
    right = s.width / 2
  const kino = isKino(s)
  const side = kino && dz > 0 ? 25 : s.depth / 2
  const tx = dx ? ((dx < 0 ? left : right) - b.x) / dx : Infinity
  const tz = dz ? ((dz < 0 ? -side : side) - b.z) / dz : Infinity
  const hit = Math.min(tx, tz)
  if (!kino || hit > 1) return hit
  const x = b.x + hit * dx,
    z = b.z + hit * dz,
    y = b.y + hit * dy
  for (const q of s.stations) {
    if (q.kind !== 'window' || !q.normal) continue
    const height = y - (q.deck ?? 0)
    if (height < 0.41 || height > 2.52) continue
    const n = q.normal
    const speed = -(dx * n.x + dz * n.z)
    if (speed <= 0 || Math.abs((x - q.x) * n.x + (z - q.z) * n.z + 1) > 0.001) continue
    const u = (x - q.x) * n.z - (z - q.z) * n.x
    if (Math.abs(u) > 1.21) continue
    const drift = dx * n.z - dz * n.x
    const approach = theater
    const indoor = q.z !== 24
    const width = indoor ? approach.halfWidth : 2
    const length = indoor ? approach.bend + approach.halfWidth - 1 : 8.7
    const edge = drift ? (Math.sign(drift) * width - u) / drift : Infinity
    return hit + Math.min(length / speed, edge)
  }
  return hit
}

/** Sweep through the deck and expanded scenery, keeping the earliest contact on this tick. */
export function sceneryContact(s: Match, b: Bullet, duration = dt): number {
  if (isCoin(s)) return coinContact(s, b, duration)
  // Keep the old short sweep resolution on steps, overhangs and gallery edges.
  if (isKino(s) && Math.hypot(b.vx, b.vy, b.vz) * duration > 0.7) {
    const steps = Math.ceil((Math.hypot(b.vx, b.vy, b.vz) * duration) / 0.5)
    const part = duration / steps,
      probe = { ...b }
    for (let i = 0; i < steps; i++) {
      const hit = sceneryContact(s, probe, part)
      if (Number.isFinite(hit)) return (i + hit) / steps
      probe.x += b.vx * part
      probe.y += b.vy * part
      probe.z += b.vz * part
    }
    return Infinity
  }
  const dx = b.vx * duration,
    dy = b.vy * duration,
    dz = b.vz * duration
  let nearest = Infinity
  if (dy < 0) nearest = -b.y / dy
  if (s.mode === 'zombies' && dy > 0) {
    const roof = isKino(s) ? 12 : 4.6
    if (b.y <= roof) nearest = (roof - b.y) / dy
  }
  if (isKino(s)) {
    // Bullets in the theater travel in world coordinates across sloped stairs.
    const floor = kinoFloor(b.x + dx, b.z + dz)
    if (b.y + dy < floor) nearest = Math.min(nearest, dy < 0 ? Math.max(0, (floor - b.y) / dy) : 0)
    if (beneathGallery(b.x, b.z)) {
      if (dy > 0 && b.y <= 2.92) nearest = Math.min(nearest, (2.92 - b.y) / dy)
      if (dy < 0 && b.y >= 3.2) nearest = Math.min(nearest, (3.2 - b.y) / dy)
    }
  }
  nearest = Math.min(nearest, perimeter(s, b, dx, dy, dz))
  const l = Math.min(b.x, b.x + dx),
    r = Math.max(b.x, b.x + dx)
  const back = Math.min(b.z, b.z + dz),
    front = Math.max(b.z, b.z + dz)
  for (const c of s.cover) {
    // Navigation stops at the lobby wall. The perimeter handles its two openings.
    if (isKino(s) && c.z === 29.5 && c.x === 0) continue
    if (l > c.x + c.w / 2 || r < c.x - c.w / 2 || back > c.z + c.d / 2 || front < c.z - c.d / 2) continue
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
export function actorContact(b: Bullet, q: Player, radius: number, duration = dt, elevation = 0) {
  const dx = b.vx * duration,
    dy = b.vy * duration,
    dz = b.vz * duration
  const x = b.x - q.x,
    z = b.z - q.z
  if (Math.abs(x) > radius + Math.abs(dx) || Math.abs(z) > radius + Math.abs(dz)) return Infinity
  const base = q.jumpHeight + elevation,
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
