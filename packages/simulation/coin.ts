import { placeAmmo } from './ammo.ts'
import contours from './coin-plan.json' with { type: 'json' }
import type { Cover, Match, Point, Station } from './types.ts'

export const isCoin = (s: Pick<Match, 'mode' | 'map'>) => s.mode === 'zombies' && s.map === 2
export const B = -6,
  U = 6
export const coinBand = (h = 0) => (h > 3 ? U : h < -3 ? B : 0)
export const coinFloor = (h: number) =>
  h === U ? '02 Sky Club' : h === B ? 'B1 Vault Works' : '01 Grand Casino'
export const coinDecks = [0, B, U]
export const outline = (deck: number) => contours[coinDecks.indexOf(deck)]
export const rooms: [string, number, number, number][] = [
  ['Marquee', 0, 0, 31],
  ['Valet Garage', 0, -30, 30],
  ['Night Market', 0, 30, 30],
  ['Red Carpet', 0, 0, 15],
  ['Golden Sun', 0, 0, 3],
  ['Grand Stair', 0, 0, -6.5],
  ['Bunny Bar', U, -18, -6],
  ['Arcade', U, 20, -7],
  ['Aquarium', 0, -40, 4],
  ['Sports Book', 0, 40, 4],
  ['Jazz Club', 0, -40, -18],
  ['High Roller', 0, 40, -18],
  ['Cashier', 0, -18, -31],
  ['Tetra Hall', 0, 0, -30],
  ['Pit Office', 0, 18, -31],
  ['Loading Bay', B, -33, 27],
  ['Armored Dock', B, 33, 27],
  ['Substation', B, 0, 29],
  ['Coolant Tanks', B, -35, -6],
  ['Token Mill', B, 35, -6],
  ['Sorting', B, -18, -29],
  ['Bullion Hall', B, 21, -30],
  ['Lift Pit', B, 0, -28],
  ['Counting Ring', B, 0, 13],
  ['Black Vault', B, 0, 0],
  ['Crystal Bar', U, -37, -26],
  ['Suite 777', U, 37, -26],
  ['Moon Stage', U, 0, -26],
  ['Mirror Maze', U, -39, -5],
  ['Dressing Room', U, 39, -5],
  ['Roof Garden', U, -35, 26],
  ['Pool Terrace', U, 35, 26],
  ['Prize Pavilion', U, 0, 30],
]
export function coinLocation(p: Point) {
  const floor = coinBand(p.deck)
  if (floor === B && Math.hypot(p.x, p.z) < 16.9)
    return Math.hypot(p.x, p.z) < 10 ? 'Black Vault' : 'Counting Ring'
  if (floor === U && Math.abs(p.x) < 28 && p.z >= -17.5 && p.z < 12)
    return p.x < 0 ? 'Bunny Bar' : 'Arcade'
  if (floor === 0 && Math.abs(p.x) < 9 && p.z >= -18 && p.z <= -6.5) return 'Grand Stair'
  let nearest = Infinity,
    name = ''
  for (const [room, y, x, z] of rooms) {
    const d = Math.hypot(x - p.x, z - p.z)
    if (y === floor && d < nearest) {
      nearest = d
      name = room
    }
  }
  return name
}
export type Wall = { deck: number; x: number; z: number; X: number; Z: number; rail?: boolean }
export const walls: Wall[] = []
export const gates: Station[] = []
export const windows: Station[] = []
const wall = (deck: number, x: number, z: number, X: number, Z: number, rail = false) =>
  walls.push({ deck, x, z, X, Z, rail })
function windowAt(deck: number, x: number, z: number, nx: number, nz: number, serviceHall = false) {
  windows.push({
    serviceHall,
    kind: 'window',
    x,
    z,
    deck,
    normal: { x: nx, z: nz },
    cost: 0,
    boards: 4,
    open: false,
  })
}
// Recessed service corridors face out of the plan. Two flank lanes and two rear
// lanes keep the entire arrival court under pressure even before the first buy.
for (const a of [-1, 1]) {
  windowAt(0, a * 4, 39, 0, -1)
  windowAt(0, a * 10, 33.6, -a, 0, true)
  windowAt(0, a * 30, 37, 0, -1)
  windowAt(0, a * 48.5, 5, -a, 0, true)
  windowAt(0, a * 48, -18, -a, 0, true)
  windowAt(0, a * 18, -37.5, 0, 1, true)
  windowAt(U, a * 17.4, -17.5, 0, 1, true)
  windowAt(B, a * 35, 39, 0, -1)
  windowAt(B, a * 46, -7, -a, 0, a > 0)
  windowAt(B, a * 4.9, 39, 0, -1)
  windowAt(U, a * 32.6, -36, 0, 1, a < 0)
  windowAt(U, a * 47, -6, -a, 0, true)
  windowAt(U, a * 23.5, 27, a, 0, true)
  windowAt(U, a * 7, -39, 0, 1, true)
}
windowAt(B, -18, -36.5, 0, 1)
windowAt(B, 21, -38.5, 0, 1)
windowAt(B, -5, -39, 0, 1)
windowAt(0, -3.2, -25.36, 1, 0, true)
windowAt(0, 3.2, -25.36, -1, 0, true)
windowAt(U, 4, 39.5, 0, -1)
function edge(deck: number, x: number, z: number, X: number, Z: number) {
  const dx = X - x,
    dz = Z - z,
    len = Math.hypot(dx, dz),
    u = dx / len,
    v = dz / len
  if (len < 0.01) return
  if (deck === 0 && Math.abs(x) === 14.5 && x === X) {
    wall(0, x, 3, x, 8)
    return
  }
  // The landing spans the north notch. The stair stringers enclose it below
  // the galleries and the openings at ±8.5 lead directly onto the two wings.
  if (deck === 0 && Math.abs(x) === 3.5 && x === X && Math.min(z, Z) === -17.5) return
  if (deck === U && Math.abs(x) === 8.5 && x === X && Math.max(z, Z) === -11.5) return
  if (
    (deck === 0 && Math.abs(x) === 24 && Math.abs(X) === 36 && z === 21 && Z === 21) ||
    (deck === 0 && Math.abs(X) === 24 && Math.abs(x) === 36 && z === 21 && Z === 21)
  ) {
    wall(0, Math.sign(x) * 24, 21, Math.sign(x) * 28, 21)
    wall(0, Math.sign(x) * 32, 21, Math.sign(x) * 36, 21)
    return
  }
  if (deck === B && z === 12 && Z === 12 && Math.abs(x - X) === 4) return
  if (deck === U && z === 3 && Z === 3) {
    wall(U, Math.sign(x) * 14.5, 3, Math.sign(x) * 19.5, 3, true)
    // A full-height return meets the outermost window mullion, not an open balcony.
    wall(U, Math.sign(x) * 23.3, 3, Math.sign(x) * 24.246, 3)
    return
  }
  const rail =
    deck === U &&
    ((Math.max(Math.abs(x), Math.abs(X)) <= 14.5 && Math.min(z, Z) >= -11.5 && Math.max(z, Z) <= 3) ||
      (Math.min(z, Z) >= 15 && Math.min(Math.abs(x), Math.abs(X)) >= 41.5) ||
      (z === 37 && Z === 37))
  const cuts = windows
    .filter((q) => q.deck === deck && Math.abs((q.x - x) * v - (q.z - z) * u) < 0.001)
    .map((q) => (q.x - x) * u + (q.z - z) * v)
    .filter((t) => t > 0 && t < len)
    .sort((a, b) => a - b)
  let start = 0
  for (const t of cuts) {
    wall(deck, x + start * u, z + start * v, x + (t - 1.29) * u, z + (t - 1.29) * v, rail)
    start = t + 1.29
  }
  wall(deck, x + start * u, z + start * v, X, Z, rail)
}
for (const deck of coinDecks)
  for (const ring of outline(deck))
    ring.forEach(([x, z], i) => {
      const [X, Z] = ring[(i + 1) % ring.length]
      edge(deck, x, z, X, Z)
    })
// A gate spans a passage. Wider passages get permanent matching jamb walls.
// labels = [faceA (seen from +normal heading to -normal), faceB (seen from -normal heading to +normal)].
function gate(
  deck: number,
  name: string,
  cost: number | 'PWR' | 'WIN',
  x: number,
  z: number,
  X: number,
  Z: number,
  labels?: [string, string],
  opening = 3.8,
) {
  const len = Math.hypot(X - x, Z - z),
    span = Math.min(opening, len)
  const u = (X - x) / len,
    v = (Z - z) / len,
    k = (len - span) / 2
  if (k > 0.01) {
    wall(deck, x, z, x + k * u, z + k * v)
    wall(deck, X - k * u, Z - k * v, X, Z)
  }
  gates.push({
    deck,
    name,
    labels,
    x: (x + X) / 2,
    z: (z + Z) / 2,
    span,
    kind: 'door',
    normal: { x: -v, z: u },
    boards: 0,
    open: false,
    cost: typeof cost === 'number' ? cost : 0,
    lock: typeof cost === 'number' ? undefined : cost,
  })
}
export function gateLabel(q: Station, p?: Point) {
  if (!q.labels || !p || !q.normal) return q.name!
  return (p.x - q.x) * q.normal.x + (p.z - q.z) * q.normal.z >= 0 ? q.labels[0] : q.labels[1]
}
gate(0, 'Red Carpet', 750, -2.3, 20.4, 2.3, 20.4, ['Red Carpet', 'Marquee'])
gate(0, 'Tetra Hall', 1250, -3.2, -23.05, 3.2, -23.05, ['Tetra Hall', 'Grand Stair'])
gate(B, 'Counting Ring', 750, -6, 18, -1, 18, ['Counting Ring', 'Substation'])
gate(B, 'Lift Pit', 'PWR', -3, -18.5, 3, -18.5, ['Lift Pit', 'Counting Ring'])
gate(B, 'Sorting', 750, -8, -29, -8, -23, ['Lift Pit', 'Sorting'])
gate(B, 'Bullion Hall', 1000, 8, -29, 8, -23, ['Bullion Hall', 'Lift Pit'])
gate(B, 'Sorting', 750, -21, -21, -15, -21, ['Sorting', 'Counting Ring'])
gate(B, 'Counting Ring', 1000, -16, -9.499, -13, -13.5, ['Sorting', 'Counting Ring'])
gate(B, 'Token Mill', 750, 25.348, -20.116, 29.518, -23.018, ['Bullion Hall', 'Token Mill'])
gate(B, 'Counting Ring', 1000, 16, 9.876, 12.9, 13.8, ['Armored Dock', 'Counting Ring'])
for (const a of [-1, 1]) {
  const west = a < 0
  gate(
    0,
    west ? 'C • Valet Garage' : 'D • Night Market',
    750,
    a * 10,
    27,
    a * 10,
    32,
    west ? ['Marquee', 'C • Valet Garage'] : ['D • Night Market', 'Marquee'],
  )
  gate(
    0,
    west ? 'Valet Garage' : 'Night Market',
    750,
    a * 20,
    27,
    a * 20,
    32,
    west ? ['Marquee', 'Valet Garage'] : ['Night Market', 'Marquee'],
  )
  gate(
    0,
    west ? 'Aquarium' : 'Sports Book',
    'PWR',
    a * 40.5,
    17,
    a * 45.5,
    17,
    west ? ['Valet Garage', 'Aquarium'] : ['Sports Book', 'Night Market'],
  )
  gate(
    0,
    west ? 'Jazz Club' : 'High Roller',
    750,
    a * 40,
    -8.5,
    a * 45,
    -8.5,
    west ? ['Aquarium', 'Jazz Club'] : ['High Roller', 'Sports Book'],
  )
  gate(
    0,
    west ? 'Cashier' : 'Pit Office',
    1000,
    a * 25,
    -32.5,
    a * 25,
    -27.5,
    west ? ['Cashier', 'Jazz Club'] : ['High Roller', 'Pit Office'],
  )
  gate(
    0,
    west ? 'Cashier' : 'Pit Office',
    750,
    a * 11,
    -34,
    a * 11,
    -27,
    west ? ['Tetra Hall', 'Cashier'] : ['Pit Office', 'Tetra Hall'],
  )
  gate(
    0,
    west ? 'Aquarium' : 'Sports Book',
    1250,
    a * 14.5,
    -2,
    a * 14.5,
    3,
    west ? ['Golden Sun', 'Aquarium'] : ['Sports Book', 'Golden Sun'],
  )
  gate(
    U,
    'Moon Stage',
    'PWR',
    a * 10,
    -19.25,
    a * 15,
    -19.25,
    west ? ['Bunny Bar', 'Moon Stage'] : ['Moon Stage', 'Arcade'],
  )
  gate(
    B,
    'Substation',
    1000,
    a * 13,
    24,
    a * 13,
    30,
    west ? ['Substation', 'Loading Bay'] : ['Armored Dock', 'Substation'],
  )
  gate(
    B,
    west ? 'Coolant Tanks' : 'Token Mill',
    750,
    a * 33,
    12,
    a * 38,
    12,
    west ? ['Loading Bay', 'Coolant Tanks'] : ['Token Mill', 'Armored Dock'],
  )
  gate(
    B,
    'Counting Ring',
    1250,
    a * 19,
    0,
    a * 19,
    6,
    west ? ['Counting Ring', 'Coolant Tanks'] : ['Token Mill', 'Counting Ring'],
  )
  gate(
    U,
    west ? 'Crystal Bar' : 'Suite 777',
    1000,
    a * 18,
    -30,
    a * 18,
    -24,
    west ? ['Moon Stage', 'Crystal Bar'] : ['Suite 777', 'Moon Stage'],
  )
  gate(
    U,
    west ? 'Crystal Bar' : 'Suite 777',
    750,
    a * 39,
    -15,
    a * 44,
    -15,
    west ? ['Mirror Maze', 'Crystal Bar'] : ['Suite 777', 'Dressing Room'],
  )
  gate(
    U,
    west ? 'Mirror Maze' : 'Dressing Room',
    1250,
    a * 31,
    -1.15,
    a * 31.655,
    4.08,
    west ? ['Bunny Bar', 'Mirror Maze'] : ['Dressing Room', 'Arcade'],
  )
  gate(
    U,
    west ? 'Roof Garden' : 'Pool Terrace',
    1000,
    a * 29.705,
    11,
    a * 35.276,
    11,
    west ? ['Roof Garden', 'Mirror Maze'] : ['Dressing Room', 'Pool Terrace'],
  )
  gate(
    U,
    'Prize Pavilion',
    'WIN',
    a * 12,
    29,
    a * 12,
    35,
    west ? ['Prize Pavilion', 'Roof Garden'] : ['Pool Terrace', 'Prize Pavilion'],
  )
}
// North opening in the circular vault wall.
const start = Math.asin(0.22)
for (let i = 0; i < 40; i++) {
  const pos = (j: number) => start + (j * (Math.PI * 2 - 2 * start)) / 40
  wall(
    B,
    10 * Math.sin(pos(i)),
    -10 * Math.cos(pos(i)),
    10 * Math.sin(pos(i + 1)),
    -10 * Math.cos(pos(i + 1)),
  )
}
gate(B, 'Black Vault', 'PWR', -2.2, -Math.sqrt(100 - 2.2 ** 2), 2.2, -Math.sqrt(100 - 2.2 ** 2), [
  'Counting Ring',
  'Black Vault',
])

export type Fixture = Cover & { style: string; deck: number; angle?: number }
export const fittings: Fixture[] = []
function fit(deck: number, style: string, x: number, z: number, w = 2, d = w, h = 1.1) {
  fittings.push({ style, x, z, w, d, h, deck })
}
fit(0, 'sun', 0, 3, 4.7, 4.7, 7.6)
for (const x of [-7.24, -2.68, 2.68, 7.24]) fit(0, 'pillar', x, 22.4, 0.84, 0.84, 5.8)
// The Sun is ringed by a sunken cafe. All three public stairs reach
// the lounges above, without going through a service door.
fit(0, 'piano', -44.8, -13.6, 2.5, 2.1, 1.45)
fit(0, 'piano', 6.72, -5.1, 2.45, 2.6, 1.52)
fit(U, 'backbar', -21.7, -16.76, 5.65, 1.4, 3.42)
fit(U, 'counter', -21.85, -13.66, 7.38, 1.33, 1.16)
fit(U, 'return', -24.93, -11.57, 1.2, 3.1, 1.16)
fit(U, 'island', -13.02, -7.73, 4.16, 4.16, 1.16)
for (const [x, z] of [
  [-20, -7],
  [-24, -3.6],
  [-16.9, -1.39],
  [-10.32, -9.51],
])
  fit(U, 'cocktail', x, z, 2.56, 1.78)
for (const [x, z] of [
  [16.6, -7.21],
  [11.04, -9.27],
  [17.27, -1.47],
  [24.22, -2.9],
])
  fit(U, 'table', x, z, 2.28)
fit(U, 'blackjack', 20.38, -5.45, 3.6, 2.8)
for (const [x, z, count] of [
  [21.57, -16.48, 4],
  [22.26, -11, 5],
  [24.47, -7.92, 3],
])
  fit(U, 'arcade', x, z, count * 1.31, 1.72, 2.32)
for (const a of [-1, 1]) {
  fit(0, 'bench', a * 13.95, 5.5, 0.84, 3.75, 0.96)
  // Locate the two booths from the tangent and inward normal of the
  // diagonal wall. Includes clearance for the pilasters and table edges.
  const angle = Math.atan2(7.2, 8.5),
    u = Math.cos(angle),
    v = Math.sin(angle)
  for (const t of [2.7, 7.12]) {
    const x = a * (14.5 - t * u - 1.55 * v),
      z = 11.8 + t * v - 1.55 * u
    fittings.push({
      style: 'booth',
      x,
      z,
      w: 4.03,
      d: 2.13,
      h: 1.92,
      deck: 0,
      angle: -a * (Math.PI - angle),
    })
  }
  fit(0, 'lockers', a * 23, -1.4, 5.38, 0.99, 2.47)
}
fit(0, 'tank', -37.4, -7.15, 4.6, 1.4, 3.5)
fit(0, 'tank', -37.75, 15.15, 5.2, 1.4, 3.5)
fit(0, 'book', 37.75, 15.15, 5.2, 1, 2.8)
fit(0, 'betDesk', 37.4, -7.15, 4.6, 1.35, 3.2)
fit(0, 'bar', -41, -23, 8, 1.3)
fit(0, 'desk', -18, -32, 6, 1.2)
fit(0, 'desk', 18, -32, 6, 1.2)
// Cashier & Pit Office floor accents (clear of doors, Mystery Box & breach lanes).
fit(0, 'champagneCart', -13.6, -26.0, 1.3, 0.85, 1.15)
fit(0, 'pottedPalm', -23.0, -26.0, 0.95, 0.95, 2.1)
fit(0, 'champagneCart', 13.6, -26.2, 1.3, 0.85, 1.15)
fit(0, 'officeSafe', 23.2, -26.2, 1.1, 0.95, 1.55)
// Valet Garage: detailed luxury cars angled with clear drive lanes & valet key podium.
fittings.push({ style: 'car', x: -35.2, z: 30.6, w: 2.45, d: 4.65, h: 1.65, deck: 0, angle: -0.2 })
fittings.push({ style: 'car', x: -24.5, z: 30.8, w: 2.45, d: 4.65, h: 1.65, deck: 0, angle: 0.18 })
fit(0, 'valetDesk', -25.0, 22.0, 2.2, 1.1, 1.3)
// High Roller: centerpiece VIP roulette pit, plush velvet lounge booths & high-stakes table.
fit(0, 'roulette', 39.8, -19.6, 4.4, 2.3, 1.15)
fit(0, 'vipBooth', 33.55, -22.0, 1.8, 4.0, 1.25)
fit(0, 'vipBooth', 33.55, -15.2, 1.8, 4.0, 1.25)
fit(0, 'table', 43.8, -23.8, 2.35)
// Sports Book: betting lounge booths & high-top viewing table off all doorways.
fit(0, 'sportsBooth', 36.8, 9.2, 3.4, 1.65, 1.15)
fit(0, 'sportsBooth', 37.2, -1.6, 3.2, 1.65, 1.15)
fit(0, 'sportsTable', 43.2, 8.6, 2.5, 2.1, 1.1)
// Loading Bay (west B1): forklift, pallet racking, pallet jack staging & weigh-scale freight.
fittings.push({
  style: 'forklift',
  x: -40.2,
  z: 23.4,
  w: 2.3,
  d: 3.8,
  h: 2.35,
  deck: B,
  angle: Math.PI / 2 + 0.14,
})
fit(B, 'rack', -40.2, 32.2, 3.2, 3.4, 3.2)
fit(B, 'palletjack', -26.0, 32.0, 3.0, 3.2, 1.9)
fit(B, 'cargo', -26.0, 22.8, 3.0, 3.0, 2.0)
// Armored Dock (east B1): armored bullion transport truck, lockboxes, roll-cages & security desk.
fittings.push({
  style: 'armoredVan',
  x: 40.2,
  z: 28.2,
  w: 2.85,
  d: 5.9,
  h: 2.45,
  deck: B,
  angle: Math.PI / 2,
})
fit(B, 'bullionPallet', 39.8, 21.4, 3.0, 2.5, 1.8)
fit(B, 'bullionCart', 26.0, 32.0, 3.2, 3.0, 1.9)
fit(B, 'securityCage', 26.0, 22.8, 3.2, 2.8, 2.2)
// Substation (center B1): twin HV transformer banks & central switchgear monitoring island.
fit(B, 'switchgear', 0, 31.6, 3.6, 2.2, 2.3)
// Coolant Tanks, Token Mill, Bullion Hall & Sorting workbenches, shelving, conveyors & carts.
fit(B, 'cryoShelf', -44.6, -13.4, 1.3, 3.6, 2.5)
fit(B, 'cryoLocker', -25.1, -13.5, 1.3, 3.6, 2.45)
fit(B, 'cryoCrate', -42.6, 5.4, 2.6, 1.8, 1.45)
fit(B, 'coinConveyor', 35.8, -6.0, 1.5, 5.2, 1.18)
fit(B, 'millShelf', 44.6, -13.6, 1.3, 3.6, 2.55)
fit(B, 'sackCart', 42.6, 5.4, 2.6, 1.8, 1.45)
fit(B, 'bullionScale', 18.2, -22.5, 3.6, 1.5, 1.45)
fit(B, 'ingotCart', 27.2, -33.2, 2.2, 1.5, 1.45)
fit(B, 'vaultLocker', 25.8, -37.6, 3.4, 1.1, 2.45)
fit(B, 'sortingBench', -22.5, -24.2, 3.4, 1.5, 1.35)
fit(B, 'sackCart', -12.6, -24.0, 2.2, 1.5, 1.45)
for (const a of [-1, 1]) {
  for (const [x, z] of [
    [9.3, 8.3],
    [10.37, 3.85],
    [9.6, -0.88],
    [6.1, -1.1],
    [-6.5, -5.1],
  ].filter(([x]) => x > 0 || a === 1))
    fit(0, 'cafe', a * x, z, 2.34)
  for (const [x, z] of [
    [6.6, 33],
    ...(a < 0
      ? [
          [37, 0],
          [43, 8],
          [37, 9],
          [37, -17],
          [43, -21],
        ]
      : []),
  ])
    fit(0, 'table', x * a, z, 2.35)
  if (a > 0) for (const x of [24, 35]) fit(0, 'stall', a * x, 31, 3, 4.7, 1.75)
  for (const x of [30, 40])
    for (const z of [-13, 1]) fit(B, a < 0 ? 'coolant' : 'press', x * a, z, 4, 4, 3.6)
  for (const x of [13, 17, 21]) fit(B, a < 0 ? 'sort' : 'gold', x * a, -32, 2, 3, 1.5)
  fit(B, 'generator', a * 7, 29, 3, 6, 3.3)
  for (const x of [32, 41]) for (const z of [-30, -21]) fit(U, 'table', a * x, z, 2.6)
  fit(U, 'bar', a * 39, -33.8, 7.5, 1.4)
  fit(U, 'terrace', a * 30, 31.2, 2.4, 2.4, 1)
  fit(U, 'terrace', a * 40, 31.2, 2.4, 2.4, 1)
  fit(U, 'terraceBench', a * 35, 35.8, 3.6, 1.1, 0.95)
  fit(U, 'hedge', a * 27.9, 21.2, 3.2, 2.5, 1.1)
  fit(U, a < 0 ? 'hedge' : 'pool', a * 39, 20.75, 11.04, 3.3, 1.1)
  for (let i = 0; i < 3; i++)
    fit(U, a < 0 ? 'mirror' : 'vanity', a * (35 + i * 4), i % 2 ? -8 : -2, 1.1, 5, 3)
}
export const traps: [string, number, number, number, number, number?][] = [
  ['Solar Spin', 0, 0, 8.63, 12],
  ['Last Call', U, -17.25, -12.917, 8],
  ['Wild Reels', U, 17.65, -11.36, 9],
  ['All In', 0, 40, -14, 10],
  ['Coin Stamp', B, 0, 11, 12],
  ['Cold Snap', B, -31, -6, 10],
  ['Cash Back', B, 32, -6, 10],
  ['Gold Rush', B, 25, -26, 9],
  ['Curtain Call', U, 0, -22.13, 12, Math.PI],
  ['Glass Encore', U, -37, -27, 10],
  ['Double Bluff', U, -39, 4.9, 10, Math.PI],
  ['Tidal Wave', U, 36, 24, 10],
]
export const devices: Station[] = []
function add(
  deck: number,
  x: number,
  z: number,
  name: string,
  device: Station['device'],
  cost = 0,
  kind: Station['kind'] = 'kino',
  destination?: number,
  angle = 0,
) {
  const normal = { x: Math.sin(angle), z: Math.cos(angle) }
  const chalkHeight = kind === 'AR' || kind === 'SMG' ? 1.78 : undefined
  devices.push({
    deck,
    x,
    z,
    name,
    kind,
    device,
    cost,
    destination,
    open: false,
    boards: 0,
    normal,
    chalkHeight,
  })
}
for (const [name, y, x, z, , angle] of traps)
  add(y, x, z, name, 'trap', 1000, 'kino', undefined, angle ?? 0)
for (const y of coinDecks) {
  coinDecks
    .filter((t) => t !== y)
    .forEach((t, i) => add(y, i ? 2.35 : -2.35, -35.7, coinFloor(t), undefined, 0, 'lift', t))
}
add(0, -8.3, 25.18, 'Quick Revive', 'perk', 500, 'kino', undefined, Math.PI / 4)
add(0, -32.12, 2.9, 'Juggernog', 'perk', 2500, 'kino', undefined, -Math.PI / 2)
add(0, -32.62, -14.5, 'Speed Cola', 'perk', 3000, 'kino', undefined, -Math.PI / 2)
add(0, 34, 21.62, 'Stamin-Up', 'perk', 2000)
add(B, 39.75, 15.62, 'Double Tap', 'perk', 2000)
add(U, -24.12, 21.5, 'Mule Kick', 'perk', 4000, 'kino', undefined, -Math.PI / 2)
add(0, 8.767, 25.233, 'Assault Rifle', undefined, 500, 'AR', undefined, -Math.PI / 4)
add(0, -34, 21.34, 'Submachine Gun', undefined, 600, 'SMG')
add(B, -15.5325, -36.16, 'Submachine Gun', undefined, 600, 'SMG')
add(U, 0, 21.3, 'Pack-a-Punch', undefined, 5000, 'bench')
add(0, -18, -25.67, 'Mystery Box', 'box', 950, 'kino', undefined, Math.PI)
add(0, 47.9, -1.5, 'Mystery Box', 'box', 950, 'kino', undefined, -Math.PI / 2)
add(B, -39.8, 15.58, 'Mystery Box', 'box', 950)
add(U, 39, 5.42, 'Mystery Box', 'box', 950, 'kino', undefined, Math.PI)
add(B, 0, 19.55, 'Substation power', 'power')
add(3, 0, -15.84, 'Silver chip', 'chip')
add(B, 0, 0, 'Black chip', 'chip', 0, 'kino', undefined, Math.PI)
add(U, 37, -28, 'Red chip', 'chip')
add(U, 0, -31, 'Jackpot', 'encore')
// Footprints are shared by the renderer, player movement and the horde.
export function footprint(q: Station) {
  if (q.kind === 'lift' || q.chalkHeight) return
  if (q.device === 'perk') return [1.25, 0.88, 2.25]
  if (q.device === 'trap') return [0.59, 0.46, 1.26]
  if (q.device === 'chip') return [0.78, 0.78, 0.93]
  if (q.device === 'box') return [2.15, 0.82, 1]
  if (q.device === 'power') return [1.55, 0.76, 2.1]
  if (q.device === 'encore' || q.kind === 'bench') return [2.6, 1.24, 2.42]
  return [1.8, 0.36, 1.93]
}
export function coinRush(s: Match) {
  s.width = 100
  s.depth = 82
  s.lift = { unlocked: false, readyAt: 0, parked: 0 }
  s.stations.push(...[...gates, ...windows, ...devices].map((q) => ({ ...q })))
  s.cover = fittings.map(({ x, z, w, d, h, deck }) => ({ x, z, w, d, h, deck }))
  placeAmmo(s, 'casino')
}
