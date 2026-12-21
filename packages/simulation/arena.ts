import { isCoin } from './coin.ts'
import { coinClear, coinSight, coinSlide } from './coin-path.ts'
import { galleryView, isKino, kinoFloor } from './kino.ts'
import type { Cover, Match, Point } from './types.ts'

export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

export function open(s: Match, x: number, z: number, r = 0.48) {
  if (Math.abs(x) > s.width / 2 - r || Math.abs(z) > s.depth / 2 - r) return false
  for (const c of s.cover)
    if (Math.abs(x - c.x) < c.w / 2 + r && Math.abs(z - c.z) < c.d / 2 + r) return false
  return true
}

export function slide(s: Match, p: Point, dx: number, dz: number) {
  if (isCoin(s)) return coinSlide(s, p, dx, dz)
  const kino = isKino(s)
  s = kino ? galleryView(s, p.deck) : s
  if (open(s, p.x + dx, p.z)) p.x += dx
  if (open(s, p.x, p.z + dz)) p.z += dz
  if (kino) p.deck = kinoFloor(p.x, p.z, p.deck)
}

/** Segment vs expanded box using separating axes, including axis-parallel segments. */
export function clear(s: Match, a: Point, b: Point, r = 0) {
  if (isCoin(s)) return coinClear(s, a, b, r)
  return clearCover(s, a, b, r)
}

function clearCover(s: Match, a: Point, b: Point, r: number, height?: number) {
  const dx = (b.x - a.x) / 2,
    dz = (b.z - a.z) / 2,
    x = a.x + dx,
    z = a.z + dz
  const u = Math.abs(dx),
    v = Math.abs(dz)
  for (const c of s.cover) {
    const w = c.w / 2 + r,
      d = c.d / 2 + r,
      px = c.x - x,
      pz = c.z - z
    if (Math.abs(px) > w + u || Math.abs(pz) > d + v) continue
    if (height !== undefined && coverHeight(s, c) < height) continue
    if (Math.abs(px * dz - pz * dx) <= w * v + d * u) return false
  }
  return true
}

// Coin obstacles store local heights, theater obstacles store world-space tops.
export function sight(s: Match, a: Point, b: Point, eye = 1.42) {
  if (isCoin(s)) return coinSight(s, a, b, eye)
  return clearCover(s, a, b, 0, (a.deck ?? 0) + eye)
}

interface Waypoint extends Point {
  neighbors: { id: number; cost: number }[]
}
const routes = new WeakMap<Cover[], Waypoint[]>()
function graph(s: Match) {
  const cached = routes.get(s.cover)
  if (cached) return cached
  const points: Waypoint[] = []
  for (const c of s.cover)
    for (const side of [-1, 1])
      for (const end of [-1, 1]) {
        const x = c.x + side * (c.w / 2 + 0.68),
          z = c.z + end * (c.d / 2 + 0.68)
        if (!open(s, x, z, 0.55)) continue
        const next: Waypoint = { x, z, neighbors: [] }
        for (let i = 0; i < points.length; i++)
          if (clear(s, next, points[i], 0.51)) {
            const cost = dist(next, points[i])
            next.neighbors.push({ id: i, cost })
            points[i].neighbors.push({ id: points.length, cost })
          }
        points.push(next)
      }
  routes.set(s.cover, points)
  return points
}

/** Return the first visible leg of a shortest path. Graph lives only as long as the map. */
export function waypoint(s: Match, p: Point, goal: Point): Point {
  if (clear(s, p, goal, 0.48)) return goal
  const points = graph(s)
  const costs = points.map((q) => (clear(s, p, q, 0.48) ? dist(p, q) : Infinity))
  const first = points.slice(),
    done = new Uint8Array(points.length)
  let min = Infinity,
    next = goal
  for (;;) {
    let idx = -1,
      score = min
    for (let i = 0; i < points.length; i++) {
      if (done[i] || costs[i] >= score) continue
      const f = costs[i] + dist(points[i], goal)
      if (f < score) {
        idx = i
        score = f
      }
    }
    if (idx < 0) return next
    done[idx] = 1
    const q = points[idx]
    if (clear(s, q, goal, 0.48)) {
      min = score
      next = first[idx]
    }
    for (const { id, cost } of q.neighbors)
      if (costs[idx] + cost < costs[id]) {
        costs[id] = costs[idx] + cost
        first[id] = first[idx]
      }
  }
}

/** Shared collision and art dimensions, in world metres above a level deck. */
export function coverHeight(_s: Pick<Match, 'mode'>, c: Cover) {
  if (c.h !== undefined) return c.h
  if (Math.abs(c.x) === 6) return 4.5
  return 1.73
}
