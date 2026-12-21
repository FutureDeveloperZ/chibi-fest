import {
  B,
  coinBand,
  coinDecks,
  devices,
  fittings,
  footprint,
  gates,
  outline,
  U,
  walls,
  windows,
} from './coin.ts'
import { coinReveal, coinSide, hallSlabs, hallWalls, localBreach } from './entrance.ts'
import type { Bullet, Match, Player, Point, Station } from './types.ts'

// Collision is derived from the same oriented wall segments as the renderer.
// Bins keep the cost of testing a move independent of the size of the casino.
type Solid = {
  x: number
  z: number
  ux: number
  uz: number
  w: number
  d: number
  y: number
  h: number
  gate?: number
  round?: boolean
  device?: boolean
}
const bins = new Map<number, Solid[]>()
const key = (x: number, z: number) => Math.floor(x / 4) + 64 * Math.floor(z / 4)
function solid(
  x: number,
  z: number,
  ux: number,
  uz: number,
  w: number,
  d: number,
  y: number,
  h: number,
  gate?: number,
  round?: boolean,
  device?: boolean,
) {
  const c = { x, z, ux, uz, w: w / 2, d: d / 2, y, h, gate, round, device }
  const a = (Math.abs(ux) * w + Math.abs(uz) * d) / 2 + 1,
    b = (Math.abs(uz) * w + Math.abs(ux) * d) / 2 + 1
  for (let i = Math.floor((x - a) / 4); i <= Math.floor((x + a) / 4); i++)
    for (let j = Math.floor((z - b) / 4); j <= Math.floor((z + b) / 4); j++) {
      const k = i + 64 * j
      if (!bins.has(k)) bins.set(k, [])
      bins.get(k)!.push(c)
    }
}
for (const { x, z, X, Z, deck, rail } of walls) {
  const len = Math.hypot(X - x, Z - z)
  if (len > 0.001)
    solid((x + X) / 2, (z + Z) / 2, (X - x) / len, (Z - z) / len, len + 0.04, 0.28, deck, rail ? 1 : 6)
}
// Solid cheeks below the gallery railings at the split stair.
for (const a of [-1, 1]) {
  solid(3.5 * a, -9, 0, 1, 5, 0.28, 0, 6)
  solid(6 * a, -11.5, 1, 0, 5, 0.28, 0, 6)
  solid(6 * a, -17.5, 1, 0, 5.62, 0.28, 0, 12)
}
for (const q of windows) solid(q.x, q.z, q.normal!.z, -q.normal!.x, 2.6, 0.29, q.deck!, 0.44)
for (const q of windows) {
  const n = q.normal!,
    r = coinReveal
  if (!q.serviceHall) {
    for (const side of [-r.offset, r.offset]) {
      solid(
        q.x - (n.x * r.depth) / 2 + n.z * side,
        q.z - (n.z * r.depth) / 2 - n.x * side,
        n.z,
        -n.x,
        r.width,
        r.depth,
        q.deck!,
        r.height,
      )
    }
    continue
  }
  const side = coinSide(q)
  const panel = (u: number, d: number, w: number, l: number, y: number, h: number) =>
    solid(
      q.x + n.z * u * side - n.x * d,
      q.z - n.x * u * side - n.z * d,
      n.z,
      -n.x,
      w,
      l,
      q.deck! + y,
      h,
    )
  for (const [u, d, v, e] of hallWalls) {
    const half = r.width / 2
    panel(
      (u + v) / 2 - Math.sign(e - d) * half,
      (d + e) / 2 + Math.sign(v - u) * half,
      Math.abs(v - u) || r.width,
      Math.abs(e - d) || r.width,
      0,
      r.height,
    )
  }
  for (const [u, d, v, e] of hallSlabs)
    for (const y of [-0.2, r.height]) panel((u + v) / 2, (d + e) / 2, v - u, e - d, y, 0.2)
}
gates.forEach((q, i) => solid(q.x, q.z, q.normal!.z, -q.normal!.x, q.span!, 0.39, q.deck!, 6, i))
for (const f of fittings)
  solid(
    f.x,
    f.z,
    Math.cos(f.angle ?? 0),
    -Math.sin(f.angle ?? 0),
    f.w,
    f.d,
    f.deck,
    f.h!,
    undefined,
    ['table', 'cafe', 'sun', 'pillar', 'coolant', 'island', 'terrace'].includes(f.style),
  )
for (const q of devices) {
  const size = footprint(q)
  if (size)
    solid(
      q.x,
      q.z,
      q.normal!.z,
      -q.normal!.x,
      size[0],
      size[1],
      q.deck!,
      size[2],
      undefined,
      q.device === 'chip',
      true,
    )
}
for (const y of coinDecks) solid(0, -37.75, 1, 0, 6.9, 2.5, y, 4)

// Index only edges crossing the current metre of floor. The same even-odd
// test works for the inner courtyards, stair voids and outside the building.
type Edge = { low: number; high: number; x: number; z: number; slope: number }
const edges = new Map<number, Edge[]>()
for (const deck of coinDecks)
  for (const ring of outline(deck)) {
    let [x, z] = ring.at(-1)!
    for (const [X, Z] of ring) {
      const e = { x, z, low: Math.min(z, Z), high: Math.max(z, Z), slope: (X - x) / (Z - z) }
      if (z !== Z)
        for (let k = Math.floor(e.low); k < e.high; k++) {
          const key = k + deck * 100
          if (!edges.has(key)) edges.set(key, [])
          edges.get(key)!.push(e)
        }
      x = X
      z = Z
    }
  }
export function inside(x: number, z: number, deck: number) {
  let ok = false
  for (const e of edges.get(Math.floor(z) + deck * 100) ?? []) {
    if (z >= e.low && z < e.high && x < e.x + e.slope * (z - e.z)) ok = !ok
  }
  return ok
}
// Stairs are continuous surfaces. The upper and lower flights have no floor
// directly beneath them, so a landing cannot capture a player on another deck.
function grandStair(a: number, z: number) {
  if (z > -6.5 || z < -22.5 || a > 8.5) return
  if (z < -17.5) return a <= 3.2 ? (z + 22.5) * 0.6 : undefined
  if (z <= -11.5) return 3 + Math.max(0, a - 3.5) * 0.6
  if (a <= 3.5) return (-6.5 - z) * 0.6
}
// The low stone lip is walkable across its whole perimeter. Its four sets
// of treads are smoothed over the same distance as one character stride.
function dais(x: number, z: number) {
  if (Math.abs(x) > 5.54 || Math.abs(z - 3) > 5.54) return
  const r = Math.hypot(x, z - 3)
  if (r < 5.54) return Math.min(0.45, (5.54 - r) * 0.65)
}
function stairs(x: number, z: number) {
  const a = Math.abs(x),
    grand = grandStair(a, z)
  if (grand !== undefined) return grand
  const stage = dais(x, z)
  if (stage !== undefined) return stage
  if (a >= 28 && a <= 32 && z >= 12 && z <= 21) return (B * (21 - z)) / 9
  if (a >= 14.5 && z >= 3) {
    const r = Math.hypot(a - 14.5, z - 3)
    if (r >= 5 && r <= 8.8) return (U * Math.atan2(a - 14.5, z - 3) * 2) / Math.PI
  }
}
function flight(x: number, z: number, h: number) {
  const a = Math.abs(x),
    r = Math.hypot(a - 14.5, z - 3)
  if (h >= 0 && h < 1) {
    const stage = dais(x, z)
    if (stage !== undefined) return stage
  }
  // The central half-landing doubles as a passage down to Tetra Hall.
  // Keep this surface distinct from the Moon Stage directly above its exit.
  if (h >= 0 && (z >= -17.5 || h <= 3)) {
    const grand = grandStair(a, z)
    if (grand !== undefined) {
      if (z < -16.94 && a > 2.64) return NaN
      if (z > -12.06 && a > 2.94 && z <= -11.5) return NaN
      if (z > -11.5 && a > 2.94) return NaN
      return grand
    }
  }
  if (a >= 14.5 && z >= 3 && r > 4.4 && r < 9.4 && h >= 0)
    return r > 5.54 && r < 8.26 ? stairs(x, z) : NaN
  if (a >= 28 && a <= 32 && z >= 12 && z <= 21 && h <= 0 && (h > B || z <= 12.5))
    return a > 28.54 && a < 31.46 ? stairs(x, z) : NaN
}
function obstructed(
  x: number,
  z: number,
  y: number,
  s?: Match,
  r = 0.48,
  bullet = false,
  target?: Point,
) {
  for (const c of bins.get(key(x, z)) ?? []) {
    if (c.gate !== undefined && (!s || s.stations[c.gate].open)) continue
    if (bullet ? y < c.y || y > c.y + c.h : Math.abs(y - c.y) > 0.72) continue
    const dx = x - c.x,
      dz = z - c.z
    if (c.device && target?.x === c.x && target.z === c.z) continue
    if (c.round) {
      if (dx * dx + dz * dz < (c.w + r) ** 2) return true
      continue
    }
    // Sweep a circle against the nearest point, including the rounded ends
    // of slanted segments. Square expansion leaves spikes in angled doorways.
    const u = Math.abs(dx * c.ux + dz * c.uz) - c.w,
      v = Math.abs(dz * c.ux - dx * c.uz) - c.d
    if (u < r && v < r && (u <= 0 || v <= 0 || u * u + v * v < r * r)) return true
  }
  return false
}
export function gateDistance(q: Station, p: Point) {
  const x = p.x - q.x,
    z = p.z - q.z,
    n = q.normal!
  return Math.hypot(x * n.x + z * n.z, Math.max(0, Math.abs(x * n.z - z * n.x) - q.span! / 2))
}
function canMove(s: Match, p: Point, x: number, z: number) {
  const h = p.deck ?? 0,
    ramp = flight(x, z, h),
    y = ramp ?? coinBand(h)
  if (ramp === undefined && !inside(x, z, y)) return false
  if (!Number.isFinite(y) || Math.abs(h - y) > 0.48 || obstructed(x, z, y, s)) return false
  p.x = x
  p.z = z
  p.deck = y
  return true
}
export function coinSlide(s: Match, p: Point, dx: number, dz: number) {
  if (canMove(s, p, p.x + dx, p.z + dz)) return
  if (dx) canMove(s, p, p.x + dx, p.z)
  if (dz) canMove(s, p, p.x, p.z + dz)
}
export function coinClear(s: Match, a: Point, b: Point, r = 0) {
  const n = Math.ceil(Math.hypot(a.x - b.x, a.z - b.z) / (r ? 0.105 : 0.22))
  for (let i = 1; i < n; i++) {
    const t = i / n,
      x = a.x + (b.x - a.x) * t,
      z = a.z + (b.z - a.z) * t,
      y = (a.deck ?? 0) * (1 - t) + (b.deck ?? 0) * t
    if (obstructed(x, z, y, s, r, false, b)) return false
  }
  return true
}
/** Straight sight line at eye height above the deck. Low furniture does not block it. */
export function coinSight(s: Match, a: Point, b: Point, eye: number) {
  const n = Math.ceil(Math.hypot(a.x - b.x, a.z - b.z) / 0.22)
  for (let i = 1; i < n; i++) {
    const t = i / n,
      x = a.x + (b.x - a.x) * t,
      z = a.z + (b.z - a.z) * t,
      y = (a.deck ?? 0) * (1 - t) + (b.deck ?? 0) * t + eye
    if (obstructed(x, z, y, s, 0, true)) return false
  }
  return true
}
export function coinContact(s: Match, b: Bullet, dt: number) {
  const count = Math.max(1, Math.ceil((Math.hypot(b.vx, b.vy, b.vz) * dt) / 0.1))
  for (let i = 0; i <= count; i++) {
    const t = i / count,
      x = b.x + b.vx * dt * t,
      z = b.z + b.vz * dt * t,
      y = b.y + b.vy * dt * t
    if (obstructed(x, z, y, s, 0, true)) return t
    const ramp = stairs(x, z)
    if (ramp !== undefined && Math.abs(ramp - y) < 0.18) return t
    for (const deck of coinDecks) if (y <= deck && y >= deck - 0.25 && inside(x, z, deck)) return t
    if (y > 12 || y < B - 0.25) return t
  }
  return Infinity
}

// Half-metre flow fields share a single static navigation grid across rooms.
// Only the cells touched by closed gates change between purchases.
const W = 205,
  H = 169,
  N = W * H,
  total = N * 3
const id = (x: number, z: number, layer: number) =>
  layer * N + Math.round(z * 2 + 84) * W + Math.round(x * 2 + 102)
const px = (i: number) => ((i % W) - 102) / 2,
  pz = (i: number) => (Math.floor((i % N) / W) - 84) / 2
const heights = new Float32Array(total).fill(NaN)
const door = new Int16Array(total).fill(-1)
const links = new Map<number, number[]>()
let built = false
const dirs = [1, -1, W, -W]
export function prepareCoinPaths() {
  if (built) return
  built = true
  for (let i = 0; i < total; i++) {
    const x = px(i),
      z = pz(i),
      layer = Math.floor(i / N),
      deck = coinDecks[layer]
    const ramp = layer === 0 ? flight(x, z, 0) : undefined
    if (ramp === undefined && !inside(x, z, deck)) continue
    const y = ramp ?? deck
    if (!Number.isFinite(y) || obstructed(x, z, y, undefined, 0.56)) continue
    heights[i] = y
    for (const c of bins.get(key(x, z)) ?? []) {
      if (c.gate === undefined || Math.abs(c.y - y) > 0.8) continue
      const dx = x - c.x,
        dz = z - c.z
      if (Math.abs(dx * c.ux + dz * c.uz) < c.w + 0.56 && Math.abs(dz * c.ux - dx * c.uz) < c.d + 0.56)
        door[i] = c.gate
    }
  }
  for (let i = 0; i < N; i++) {
    if (!Number.isFinite(heights[i]) || Math.abs(heights[i]) < 5.35) continue
    for (const d of dirs) {
      const j = i + d + (heights[i] > 0 ? 2 * N : N)
      if (Math.abs(heights[i] - heights[j]) < 0.66) {
        links.set(i, [...(links.get(i) ?? []), j])
        links.set(j, [...(links.get(j) ?? []), i])
      }
    }
  }
}
function free(s: Match, i: number) {
  return Number.isFinite(heights[i]) && (door[i] < 0 || s.stations[door[i]].open)
}
function nearest(s: Match, p: Point) {
  let best = -1,
    min = Infinity
  for (let l = 0; l < 3; l++) {
    if (l && Math.abs(coinDecks[l] - (p.deck ?? 0)) > 2) continue
    const start = id(p.x, p.z, l)
    if (free(s, start) && Math.abs(heights[start] - (p.deck ?? 0)) < 0.35) return start
    for (let a = -3; a <= 3; a++)
      for (let b = -3; b <= 3; b++) {
        const i = start + a + b * W
        if (!free(s, i)) continue
        const d = (px(i) - p.x) ** 2 + (pz(i) - p.z) ** 2 + (heights[i] - (p.deck ?? 0)) ** 2
        if (d < min) {
          min = d
          best = i
        }
      }
  }
  return min < 3 ? best : -1
}
type Field = { tick: number; goal: number; cover: Match['cover']; cost: Int32Array }
const fields = new WeakMap<Point, Field>()
const queue = new Int32Array(total)
function route(s: Match, goal: Point) {
  prepareCoinPaths()
  const old = fields.get(goal)
  if (old && old.cover === s.cover && s.tick - old.tick < 12) return old.cost
  const start = nearest(s, goal),
    cost = old?.cost ?? new Int32Array(total)
  fields.set(goal, { tick: s.tick, goal: start, cover: s.cover, cost })
  if (old && old.goal === start && old.cover === s.cover) return cost
  cost.fill(-1)
  if (start < 0) return cost
  let head = 0,
    end = 1
  queue[0] = start
  cost[start] = 0
  while (head < end) {
    const i = queue[head++]
    for (const d of dirs) {
      const j = i + d
      if (cost[j] < 0 && free(s, j) && Math.abs(heights[j] - heights[i]) < 0.65) {
        cost[j] = cost[i] + 1
        queue[end++] = j
      }
    }
    const cross = links.get(i)
    if (cross)
      for (const j of cross)
        if (cost[j] < 0 && free(s, j)) {
          cost[j] = cost[i] + 1
          queue[end++] = j
        }
  }
  return cost
}
export function pathDistance(s: Match, p: Point, goal: Point) {
  const d = route(s, goal)[nearest(s, p)]
  return d >= 0 ? d / 2 : Infinity
}
export function coinGoal(s: Match, p: Player, goal: Point) {
  const cost = route(s, goal)
  let i = nearest(s, p)
  if (i < 0 || cost[i] < 0) return p
  let next: Point = goal
  for (let k = 0; k < 6 && cost[i] > 0; k++) {
    const j = dirs
      .map((d) => i + d)
      .concat(links.get(i) ?? [])
      .find((j) => cost[j] === cost[i] - 1 && Math.abs(heights[j] - heights[i]) < 0.66)
    if (j === undefined) break
    const q = { x: px(j), z: pz(j), deck: heights[j] }
    if (k && (!coinClear(s, p, q, 0.49) || Math.abs(q.deck - p.deck) > 0.45)) break
    next = q
    i = j
  }
  return next
}
export function coinEntrance(s: Match, seed: number, assigned?: Player, maxDistance = Infinity) {
  const players = s.players
    .slice(0, s.humans)
    .filter((p) => p.hp > 0 && !p.boothUntil && !s.lift?.trip?.riders.some((r) => r.id === p.id))
  if (!players.length) return
  const goal = assigned ?? players[seed % players.length]
  // Sample the playable side of each sill. A wall or an entire floor can
  // separate a nearby window from a survivor at the same coordinates.
  const choices = s.stations
    .filter((q) => q.kind === 'window')
    .map((q) => ({
      q,
      d: pathDistance(s, { x: q.x + q.normal!.x, z: q.z + q.normal!.z, deck: q.deck }, goal),
    }))
  const pick = (seed % players.length) + Math.floor(seed / players.length)
  return localBreach(s, choices, pick, maxDistance)
}
