import { placeAmmo } from './ammo.ts'
import plan from './kino.json' with { type: 'json' }
import type { Cover, Match, Point, Station } from './types.ts'

export const isKino = (s: Pick<Match, 'mode' | 'map'>) => s.mode === 'zombies' && s.map === 1

import { random } from './types.ts'
export const rooms = [
  { name: 'Projector Booth', x: 0, z: -30, w: 12, d: 8, color: 0x263e49 },
  { name: 'Lobby', x: 0, z: 18, w: 34, d: 14, color: 0x36505b },
  { name: 'Auditorium', x: 0, z: -1, w: 26, d: 24, color: 0x49333e },
  { name: 'Stage', x: 0, z: -19, w: 26, d: 12, color: 0x603441 },
  ...[-1, 1].flatMap((side) => [
    {
      name: side < 0 ? 'Lower Hall' : 'Upper Hall',
      x: 23 * side,
      z: 14,
      w: 12,
      d: 14,
      color: 0x294453,
    },
    {
      name: side < 0 ? 'Alley' : 'Foyer',
      x: 23 * side,
      z: -2,
      w: 12,
      d: 18,
      color: side < 0 ? 0x304b42 : 0x294453,
    },
    {
      name: side < 0 ? 'Back Room' : 'Dressing Room',
      x: 21 * side,
      z: -18,
      w: 16,
      d: 14,
      color: 0x294453,
    },
  ]),
]
export const powerGates = [-13, 11]
export const powerName = 'Stage power'
export const gallery = plan.gallery
const { inner, outer, landing, foot, foyerTop, foyerFoot, balconyEdge, overlookLeft, overlookFront } =
  plan

/** Two parts of the gallery have a walkable route underneath. */
export function beneathGallery(x: number, z: number) {
  return (
    z >= 11 &&
    ((z <= landing && Math.abs(x) <= outer) || (x >= overlookLeft && x < -outer && z <= overlookFront))
  )
}

/** Preserve the incoming elevation where the upper and lower routes overlap. */
export function kinoFloor(x: number, z: number, prior = 0) {
  if (z > landing && z <= foot && Math.abs(x) >= inner && Math.abs(x) <= outer)
    return gallery * Math.min(1, (foot - z) / (foot - landing))
  if (beneathGallery(x, z)) return prior > gallery * 0.5 ? gallery : 0
  if (x > outer && x < 17 && z >= 11 && z <= balconyEdge) return gallery
  if (x >= 17 && z >= foyerTop && z <= 21) return gallery
  if (x >= 21 && x <= 25 && z > foyerFoot && z < foyerTop)
    return (gallery * (z - foyerFoot)) / (foyerTop - foyerFoot)
  return 0
}

const bridges = new WeakMap<Cover[], Cover[]>()
export function galleryView(s: Match, deck = 0): Match {
  if (deck < gallery - 0.52) return s
  let cover = bridges.get(s.cover)
  if (!cover) {
    // Remove the lower passage columns, rear stair walls and reception wall.
    cover = s.cover.filter((c) => !(c.h === gallery && c.z < 14) && !(c.z === 11 && c.x === 0))
    cover.push(
      { x: 0, z: landing, w: inner * 2, d: 0.16, h: gallery + 1 },
      { x: 0, z: 11, w: inner * 2, d: 0.6, h: 9.4 },
    )
    cover.push(
      { x: overlookLeft, z: (11 + overlookFront) / 2, w: 0.18, d: overlookFront - 11, h: gallery + 1 },
      {
        x: (overlookLeft - outer) / 2,
        z: overlookFront,
        w: -outer - overlookLeft,
        d: 0.18,
        h: gallery + 1,
      },
    )
    bridges.set(s.cover, cover)
  }
  return { ...s, cover }
}

export function onGallery(p: Point) {
  return (p.deck ?? 0) >= gallery - 0.52 && p.z > foyerFoot
}

export function inPassage(p: Point) {
  if ((p.deck ?? 0) > 0 || p.z < 10.2) return false
  // Include approaches within one actor radius of the upper railings.
  return (
    (p.z < landing + 0.65 && p.x > overlookLeft - 0.65 && p.x < outer) ||
    (p.x < -outer && p.x > overlookLeft - 0.65 && p.z < overlookFront + 0.65)
  )
}

export function kino(s: Match) {
  s.width = 58
  s.depth = 68
  function wall(x: number, z: number, w: number, d: number, h = 12) {
    s.cover.push({ x, z, w, d, h })
  }
  function place(kind: Station['kind'], x: number, z: number, cost = 0, extra: Partial<Station> = {}) {
    const q: Station = {
      kind,
      x,
      z,
      cost,
      deck: kinoFloor(x, z),
      boards: kind === 'window' ? 4 : 0,
      open: false,
      ...extra,
    }
    if (kind === 'AR' || kind === 'SG' || kind === 'SMG') {
      q.chalkHeight = 1.72
      q.chalkBack = 0.665
    }
    s.stations.push(q)
    return q
  }
  wall(0, 29.5, 58, 9)
  wall(0, -25.5, 58, 1)
  for (const row of plan.gates) {
    const [x, z, nx, nz, cost, name] = row as [number, number, number, number, number, string]
    place('door', x, z, cost, { name, normal: { x: nx, z: nz } })
    wall(x, z, nx ? 0.86 : 4, nx ? 4 : 0.86, kinoFloor(x, z) + 3)
  }
  for (const [x, z, nx, nz, index] of plan.windows) {
    // The sill stops the camera in front of the boards, even at point-blank range.
    wall(x - 0.824 * nx, z - 0.824 * nz, nx ? 0.595 : 3.02, nx ? 3.02 : 0.595, kinoFloor(x, z) + 0.47)
    place('window', x, z, 0, { normal: { x: nx, z: nz }, gate: index < 0 ? undefined : index })
  }
  for (const side of [-1, 1]) {
    wall(17.5 * side, -30, 23, 8)
    wall(17 * side, 1, 0.6, 24)
    wall(17 * side, 19, 0.6, 4)
    wall(13 * side, -23, 0.6, 4)
    wall(13 * side, -3, 0.6, 28)
    wall(15 * side, 0, 4, 22)
    wall(23 * side, 23, 12, 4)
    for (const z of [7, -11]) {
      wall(27 * side, z, 4, 0.6)
      wall((z === 7 ? 19 : 17) * side, z, z === 7 ? 4 : 8, 0.6)
    }
    wall(8 * side, 11, 10, 0.6)
    wall(10.15 * side, -13, 5.7, 0.6)
    for (let row = 0; row < 6; row++) wall(5.25 * side, -7 + row * 1.65, 7.5, 0.85, 1.08)
    wall((side * (inner + outer)) / 2, landing + 0.04, outer - inner, 0.2, gallery)
    wall(side * 3.53, 13.64, 0.68, 0.68, gallery)
    wall(side * 3.53, 11.55, 0.6, 0.6, gallery)
    wall(side * inner, (foot + landing) / 2, 0.22, foot - landing, gallery + 1)
    if (side > 0) wall(outer, (landing + 11) / 2, 0.21, landing - 11, gallery)
    wall(side * outer, (foot + landing) / 2, 0.22, foot - landing, gallery + 1)
    wall(23 + 2 * side, (7 + foyerFoot) / 2, 0.22, 7 - foyerFoot, gallery + 1)
    place(side < 0 ? 'SG' : 'AR', 12 * side, 24, 500, { normal: { x: 0, z: -1 } })
    place('SMG', 28 * side, 11, 600, { normal: { x: -side, z: 0 } })
    place(side < 0 ? 'AR' : 'SMG', side < 0 ? -18 : 28, side < 0 ? -3.8 : 3, side < 0 ? 500 : 1000, {
      normal: { x: -1, z: 0 },
    })
  }
  wall((17 + outer) / 2, balconyEdge, 17 - outer, 0.26, gallery + 1)
  // The stationary furniture has simple, independent navigation proxies.
  for (const [x, z, w, d, h] of [
    ...plan.fittings,
    [-23, 20.5, 4.6, 0.93, 2.26],
    [18.46, -24.28, 9, 1.36, 1.18],
    [16.9, -11.95, 5.41, 0.73, 2.28],
    [-26.5, -23.18, 2, 2, 1.96],
    [-22.7, -24, 3.83, 1.24, 3.08],
    [-15, -23.6, 1, 1, 2],
    [-19, -23.6, 1, 1, 1],
    [-14.45, -12.43, 1, 1, 1],
    [-26.74, -12.39, 1, 1, 2],
    [-3.4, -27.85, 1.06, 1.68, 2.5],
    [3.4, -27.85, 1.06, 1.68, 2.5],
    [-15.9, 18.27, 0.77, 0.77, 9],
    [15.9, 18.27, 0.77, 0.77, 9],
  ])
    wall(x, z, w, d, h)
  for (const row of plan.perks) {
    const [x, z, nx, nz, name, cost] = row as [number, number, number, number, string, number]
    place('kino', x, z, name === 'Quick Revive' && s.humans > 1 ? 1500 : cost, {
      name,
      device: 'perk',
      normal: { x: nx, z: nz },
    })
  }
  place('kino', 0, -17, 0, { name: 'Stage teleporter', device: 'pad' })
  place('kino', 0, 15, 0, { name: 'Lobby link pad', device: 'link' })
  place('kino', 0, -27, 0, { name: 'Return to lobby', device: 'exit' })
  place('bench', 0, -33, 5000, { normal: { x: 0, z: 1 } })
  for (const row of plan.traps) {
    const [dx, dz, nx, nz, span, offset, twoSided, gate, name] = row as [
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      string,
    ]
    const sx = dx + offset * nz,
      sz = dz - offset * nx
    const x = sx + 0.95 * nx,
      z = sz + 0.95 * nz
    const alt = twoSided ? { x: sx - 0.95 * nx, z: sz - 0.95 * nz } : undefined
    const zone = { x: dx, z: dz, w: nx ? 2.2 : span + 0.2, d: nx ? span + 0.2 : 2.2 }
    place('kino', x, z, 1000, {
      device: 'trap',
      name,
      span,
      normal: { x: nx, z: nz },
      alt,
      zone,
      gate: gate < 0 ? undefined : gate,
    })
  }
  for (const [x, z] of plan.turrets)
    place('kino', x, z, 1500, { device: 'turret', name: z === -17 ? 'Stage turret' : 'Foyer turret' })
  const first = Math.floor(random(s) * (plan.boxes.length - 1))
  plan.boxes.forEach(([x, z, nx, nz], i) =>
    place('kino', x, z, 950, {
      device: 'box',
      name: 'Mystery Box',
      normal: { x: nx, z: nz },
      open: i !== first,
    }),
  )
  place('AR', -7, -24, 500, { normal: { x: 0, z: 1 } })
  place('door', 0, -24, 0, { name: powerName, normal: { x: 0, z: 1 } })
  wall(0, 11, 6, 0.6, 3)
  wall(0, -13, 14.6, 0.6, 8.7)
  placeAmmo(s, 'theater')
}
export function poweredBarrier(c: Cover) {
  return c.x === 0 && powerGates.includes(c.z)
}
