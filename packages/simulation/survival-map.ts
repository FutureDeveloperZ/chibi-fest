import data from './survival-map.json' with { type: 'json' }
import type { Point } from './types.ts'

/** The mask is rasterised from the exported map meshes by tools/survival/build.py. */
const { cell, width, height, x: left, z: top } = data
export const survivalMap = {
  name: data.name,
  cell,
  left,
  top,
  right: left + width * cell,
  bottom: top + height * cell,
  width,
  height,
  spawn: { x: data.spawn[0], z: data.spawn[1] },
}

function decode() {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
  const code = new Uint8Array(128)
  for (let i = 0; i < 64; i++) code[alphabet.charCodeAt(i)] = i
  const open = new Uint8Array(width * height)
  // Each base64 character carries the next six cells, most significant bit first.
  for (let n = 0; n < open.length; n++)
    open[n] = (code[data.mask.charCodeAt(Math.floor(n / 6))] >> (5 - (n % 6))) & 1
  return open
}

/** Exact squared distance to the nearest marked cell (Felzenszwalb and Huttenlocher). */
function squaredDistance(marked: Uint8Array, value: number) {
  const far = 1e9
  const field = new Float64Array(width * height)
  for (let i = 0; i < field.length; i++) field[i] = marked[i] === value ? 0 : far
  const size = Math.max(width, height)
  const line = new Float64Array(size),
    hull = new Int32Array(size),
    edge = new Float64Array(size + 1)
  function pass(start: number, stride: number, n: number) {
    for (let i = 0; i < n; i++) line[i] = field[start + i * stride]
    let k = 0
    hull[0] = 0
    edge[0] = -far
    edge[1] = far
    for (let q = 1; q < n; q++) {
      let s = 0
      for (;;) {
        const p = hull[k]
        s = (line[q] + q * q - line[p] - p * p) / (2 * q - 2 * p)
        if (s > edge[k] || k === 0) break
        k--
      }
      if (s <= edge[k]) k = 0
      else k++
      hull[k] = q
      edge[k] = k ? s : -far
      edge[k + 1] = far
    }
    k = 0
    for (let q = 0; q < n; q++) {
      while (edge[k + 1] < q) k++
      const p = hull[k]
      field[start + q * stride] = (q - p) * (q - p) + line[p]
    }
  }
  for (let x = 0; x < width; x++) pass(x, width, height)
  for (let z = 0; z < height; z++) pass(z * width, 1, width)
  return field
}

let cached: Float32Array | undefined
/** Signed distance in metres: positive on walkable deck, negative inside solids. */
function clearanceField() {
  if (cached) return cached
  const open = decode()
  const outside = squaredDistance(open, 0),
    inside = squaredDistance(open, 1)
  cached = new Float32Array(open.length)
  for (let i = 0; i < open.length; i++)
    cached[i] = open[i]
      ? Math.sqrt(outside[i]) * cell - cell / 2
      : cell / 2 - Math.sqrt(inside[i]) * cell
  return cached
}

/** Bilinear clearance. Outside the map everything is solid. */
export function clearance(x: number, z: number) {
  const field = clearanceField()
  const u = (x - left) / cell - 0.5,
    v = (z - top) / cell - 0.5
  if (!(u >= 0 && v >= 0 && u < width - 1 && v < height - 1)) return -5
  const i = Math.floor(u),
    j = Math.floor(v),
    a = u - i,
    b = v - j,
    k = j * width + i
  return (
    (field[k] * (1 - a) + field[k + 1] * a) * (1 - b) +
    (field[k + width] * (1 - a) + field[k + width + 1] * a) * b
  )
}

/** Move a round body and slide it along whatever it touches. */
export function slide(p: Point, dx: number, dz: number, radius: number) {
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (cell * 0.8)))
  for (let i = 0; i < steps; i++) {
    const x = p.x,
      z = p.z
    p.x += dx / steps
    p.z += dz / steps
    for (let n = 0; n < 4; n++) {
      const gap = radius - clearance(p.x, p.z)
      if (gap <= 0) break
      const e = cell / 2
      let nx = clearance(p.x + e, p.z) - clearance(p.x - e, p.z),
        nz = clearance(p.x, p.z + e) - clearance(p.x, p.z - e)
      const length = Math.hypot(nx, nz)
      if (length < 1e-6) break
      nx /= length
      nz /= length
      p.x += nx * Math.min(gap + 0.0001, cell)
      p.z += nz * Math.min(gap + 0.0001, cell)
    }
    if (clearance(p.x, p.z) < radius) {
      p.x = x
      p.z = z
      break
    }
  }
}

/** Sphere trace the clearance field. Bodies and bullets share the same solids. */
export function clearLine(a: Point, b: Point, radius = 0.1) {
  const dx = b.x - a.x,
    dz = b.z - a.z,
    length = Math.hypot(dx, dz)
  for (let t = 0; t < length; ) {
    const gap = clearance(a.x + (dx * t) / length, a.z + (dz * t) / length)
    if (gap < radius) return false
    t += Math.max(0.08, (gap - radius) * 0.7)
  }
  return clearance(b.x, b.z) >= radius
}

const step = 1
const reach = 44
const side = reach * 2 + 1
const unreachable = 65535
export const flowReach = reach * step
/** Travel cost toward the survivor in a square window, so hordes flow around city blocks. */
export interface Flow {
  x: number
  z: number
  targets: Point[]
  layers: Map<number, Flow>
  cost: Uint16Array
}
export function createFlow(): Flow {
  return {
    x: 0,
    z: 0,
    targets: [],
    layers: new Map(),
    cost: new Uint16Array(side * side).fill(unreachable),
  }
}
const around = [
  [1, 0, 5],
  [-1, 0, 5],
  [0, 1, 5],
  [0, -1, 5],
  [1, 1, 7],
  [1, -1, 7],
  [-1, 1, 7],
  [-1, -1, 7],
] as const
export function updateFlow(flow: Flow, target: Point | readonly Point[]) {
  const targets: readonly Point[] = Array.isArray(target) ? target : [target]
  buildLayer(flow, targets, 0.5)
}
function layer(flow: Flow, radius: number) {
  if (radius === 0.5) return flow
  let field = flow.layers.get(radius)
  if (!field) {
    field = createFlow()
    flow.layers.set(radius, field)
  }
  buildLayer(field, flow.targets, radius)
  return field
}
function buildLayer(flow: Flow, targets: readonly Point[], radius: number) {
  if (
    flow.targets.length === targets.length &&
    targets.every(
      (p, i) => Math.round(p.x) === flow.targets[i].x && Math.round(p.z) === flow.targets[i].z,
    )
  )
    return
  flow.targets = targets.map((p) => ({ x: Math.round(p.x), z: Math.round(p.z) }))
  targets = flow.targets
  if (!targets.length) return
  let cx = 0,
    cz = 0
  for (const p of targets) {
    cx += p.x
    cz += p.z
  }
  cx /= targets.length
  cz /= targets.length
  const { cost } = flow
  flow.x = Math.round(cx) - reach
  flow.z = Math.round(cz) - reach
  cost.fill(unreachable)
  // Edge costs are 5 and 7, so eight ring buckets are a complete Dijkstra queue.
  const buckets: number[][] = Array.from({ length: 8 }, () => [])
  let pending = 0
  for (const p of targets) {
    const sx = Math.max(0, Math.min(side - 1, Math.round(p.x) - flow.x))
    const sz = Math.max(0, Math.min(side - 1, Math.round(p.z) - flow.z))
    let start = -1,
      best = Infinity
    for (let j = Math.max(0, sz - 2); j <= Math.min(side - 1, sz + 2); j++)
      for (let i = Math.max(0, sx - 2); i <= Math.min(side - 1, sx + 2); i++) {
        const distance = (i - sx) ** 2 + (j - sz) ** 2
        if (distance < best && clearance(flow.x + i, flow.z + j) >= radius) {
          start = j * side + i
          best = distance
        }
      }
    if (start < 0) continue
    if (cost[start] !== 0) {
      cost[start] = 0
      buckets[0].push(start)
      pending++
    }
  }
  for (let d = 0; pending; d++) {
    const bucket = buckets[d % 8]
    for (const k of bucket) {
      pending--
      if (cost[k] !== d) continue
      const i = k % side,
        j = (k - i) / side
      for (const [a, b, w] of around) {
        const x = i + a,
          z = j + b
        if (x < 0 || z < 0 || x >= side || z >= side) continue
        const n = z * side + x
        if (cost[n] <= d + w || clearance(flow.x + x, flow.z + z) < radius) continue
        const mx = flow.x + i + a / 2,
          mz = flow.z + j + b / 2
        if (
          clearance(mx, mz) < radius + 1 &&
          !clearLine({ x: flow.x + i, z: flow.z + j }, { x: flow.x + x, z: flow.z + z }, radius)
        )
          continue
        cost[n] = d + w
        buckets[(d + w) % 8].push(n)
        pending++
      }
    }
    bucket.length = 0
  }
}
export function reachable(root: Flow, p: Point, radius = 0.5) {
  const flow = layer(root, radius)
  const i = Math.round(p.x) - flow.x,
    j = Math.round(p.z) - flow.z
  return (
    i >= 0 &&
    j >= 0 &&
    i < side &&
    j < side &&
    cost(flow, i, j) < unreachable &&
    clearLine(p, { x: flow.x + i, z: flow.z + j }, radius)
  )
}
function cost(flow: Flow, i: number, j: number) {
  return i < 0 || j < 0 || i >= side || j >= side ? unreachable : flow.cost[j * side + i]
}
/** Unit heading down the travel field, or undefined when the window has no route. */
export function flowHeading(root: Flow, p: Point, radius = 0.5): Point | undefined {
  const flow = layer(root, radius)
  const i = Math.round(p.x) - flow.x,
    j = Math.round(p.z) - flow.z
  let best = cost(flow, i, j),
    x = flow.x + i - p.x,
    z = flow.z + j - p.z
  for (const [a, b] of around) {
    const value = cost(flow, i + a, j + b)
    if (value >= best || !clearLine(p, { x: flow.x + i + a, z: flow.z + j + b }, radius)) continue
    best = value
    x = flow.x + i + a - p.x
    z = flow.z + j + b - p.z
  }
  const length = Math.hypot(x, z)
  return length > 1e-6 && best < unreachable && clearLine(p, { x: p.x + x, z: p.z + z }, radius)
    ? { x: x / length, z: z / length }
    : undefined
}
