import {isCoin} from './coin.ts'
import {coinSlide,coinClear,coinSight} from './coin-path.ts'
import {isKino,kinoFloor,galleryView} from './kino.ts'
import type { Cover, Match, Player, Point } from './types.ts'

/** Mirror hand-authored cover groups to provide equivalent routes for both teams. */
export function buildMap(s: Match) {
  function mirror(x: number, z: number, w: number, d: number) {
    for (const a of x ? [-x, x] : [0])
      for (const b of z ? [-z, z] : [0]) s.cover.push({ x: a, z: b, w, d })
  }
  if (s.mode === 'royale') {
    s.width = s.depth = 720
    for (let i = 0; i < 7; i++)
      for (let j = 0; j < 7; j++) {
        mirror(27 + i * 50, 24 + j * 50, 12 + ((i * 3 + j * 5) % 13), 10 + ((i * 7 + j * 3) % 14))
        mirror(13 + i * 50, 7 + j * 50, 7, 4)
      }
    return
  }
  if (s.mode === 'zombies') return
  if (s.mode === 'strike') {
    mirror(19, 5, 3, 9)
    mirror(24, 14, 4, 3)
    mirror(7, 13, 3, 7)
    if (s.map === 0) {
      mirror(9, 4, 8, 2)
      mirror(0, 14, 5, 2)
    } else {
      mirror(5, 5, 2, 8)
      mirror(13, 8, 6, 2)
    }
    s.sites = [
      { x: -14, z: 14 },
      { x: -14, z: -14 },
    ]
    return
  }
  if (s.map === 0) {
    mirror(16, 6.7, 6, 2.6)
    mirror(9, 0, 2.2, 3.8)
    mirror(3.4, 1.4, 1.2, 1.2)
    mirror(8, 13.1, 4, 2.8)
    mirror(23, 14, 4, 2)
    mirror(0, 19, 6, 2)
    mirror(16.5, 19, 3, 2)
  } else if (s.map === 1) {
    mirror(14.75, 7.5, 4.5, 3)
    mirror(6.8, 3.3, 2.2, 4.2)
    mirror(0, 10.3, 4.4, 2.2)
    mirror(22.5, 13.25, 3, 2.5)
    mirror(10.5, 16, 5, 2)
  } else {
    mirror(13.2, 6.3, 5.4, 2.4)
    mirror(5.3, 5.3, 2.4, 2.4)
    mirror(0, 13.75, 3.6, 2.6)
    mirror(19.8, 12, 4.5, 2.5)
    mirror(9.25, 16.5, 3.5, 2.5)
  }
  if (s.mode === 'instagib') return
  for (const z of [-1, 1]) {
    for (const x of [-14, 14]) s.pickups.push({ kind: 'medkit', x, z: z * 13, cd: 0 })
    s.pickups.push({ kind: 'shield', x: 0, z: z * 16, cd: 0 })
  }
  if (s.mode !== 'cube_chase') s.pickups.push({ kind: 'overclock', x: 0, z: 0, cd: 4 })
}

export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
export const freeForAll = (s: Match) => s.mode === 'ffa' || s.mode === 'gun_game'

export function spawn(s: Match, p: Player) {
  if (freeForAll(s)) {
    const slots = [
      [-27, -12],
      [27, 12],
      [-27, 12],
      [27, -12],
      [-14, -19],
      [14, 19],
    ].map(([x, z]) => ({ x, z }))
    if (!p.deaths) return slots[p.id]
    const nearest = (pt: Point) =>
      Math.min(...s.players.filter((o) => o.id !== p.id && o.hp > 0).map((o) => dist(pt, o)))
    return slots.reduce((best, pt) => (nearest(pt) > nearest(best) ? pt : best))
  }
  return { x: p.team ? 27 : -27, z: ((p.id >> 1) - 1) * 7 }
}

export function open(s: Match, x: number, z: number, r = 0.48) {
  if (Math.abs(x) > s.width / 2 - r || Math.abs(z) > s.depth / 2 - r) return false
  for (const c of s.cover)
    if (Math.abs(x - c.x) < c.w / 2 + r && Math.abs(z - c.z) < c.d / 2 + r) return false
  return true
}
export function slide(s: Match, p: Point, dx: number, dz: number) {
  if(isCoin(s))return coinSlide(s,p,dx,dz)
  const kino=isKino(s)
  s = kino?galleryView(s,p.deck):s
  if (open(s, p.x + dx, p.z)) p.x += dx
  if (open(s, p.x, p.z + dz)) p.z += dz
  if(kino)p.deck=kinoFloor(p.x,p.z,p.deck)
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
  if (s.mode === 'royale') {
    // The surface uses a city grid. Route around the nearest obstruction, staying in the same street.
    let best = Infinity,
      next = goal
    for (const c of s.cover) {
      if (Math.abs(c.x - p.x) > 26 || Math.abs(c.z - p.z) > 26) continue
      for (const a of [-1, 1])
        for (const b of [-1, 1]) {
          const q = { x: c.x + a * (c.w / 2 + 1), z: c.z + b * (c.d / 2 + 1) }
          const from = dist(q, p),
            cost = from + dist(q, goal)
          if (from > 1 && cost < best && clear(s, p, q, 0.48)) {
            best = cost
            next = q
          }
        }
    }
    return next
  }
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
export function coverHeight(s: Pick<Match, 'mode'>, c: Cover) {
  if (c.h !== undefined) return c.h
  if (s.mode === 'zombies' && Math.abs(c.x) === 6) return 4.5
  if (s.mode === 'royale') {
    if (c.w < 8) return 4.2
    return 8 + ((Math.floor(Math.abs(c.x) / 50) * 3 + Math.floor(Math.abs(c.z) / 50) * 5) % 5) * 4.5
  }
  return 1.73
}
