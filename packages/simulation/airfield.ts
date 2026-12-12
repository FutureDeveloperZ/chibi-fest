import layout from './airfield.json' with { type: 'json' }
import decks from './decks.json' with { type: 'json' }
import type { Cover, Match, Station } from './types.ts'

export const isAirfield = (s: Pick<Match, 'mode' | 'map'>) => s.mode === 'zombies' && s.map === 0
export const [roof, basement] = layout.levels
export const floorName = (y: number) =>
  y === roof ? 'Rooftop' : y === basement ? 'Basement' : 'Hangar'
export function airfieldRoof(x: number, z: number, deck = 0) {
  if (deck === roof) return Infinity
  if (deck === basement) return 4.75
  if (x <= -4) return layout.roof
  if (z < -7.5) return layout.bayRoof
  return x <= 6 && z <= 13 ? layout.roof : Infinity
}

/** Measure to the shutter face, including the wide exit straight ahead from spawn. */
export function gateDistance(s: Match, q: Station, p: { x: number; z: number }) {
  const [x, z, w, d] = layout.gates[s.stations.indexOf(q)]
  return Math.hypot(Math.max(0, Math.abs(p.x - x) - w / 2), Math.max(0, Math.abs(p.z - z) - d / 2))
}

function boxes(rows: number[][]): Cover[] {
  return rows.map(([x, z, w, d, h]) => ({ x, z, w, d, h }))
}
// Each navigable storey shares one stable cover array for the visibility graph.
const limits = [
  layout.lift,
  [-26, 0, 8, 44, 15],
  [18, 0, 24, 44, 15],
  [-8, -17.5, 28, 9, 15],
  [-8, 17.5, 28, 9, 15],
]
const upper = boxes([...limits, ...decks.roof])
const lower = boxes([...limits, ...decks.basement])
// Bullets may continue beyond the navigation bounds into the modeled lanes.
const topProps = boxes([layout.lift, ...decks.roof])
const labProps = boxes([layout.lift, ...decks.basement])
export function scenery(s: Match, deck = 0) {
  return !deck ? s.cover : deck === roof ? topProps : labProps
}
export function floorView(s: Match, deck = 0): Match {
  if (!deck || !s.lift) return s
  return { ...s, cover: deck === roof ? upper : lower }
}
export function airfield(s: Match) {
  s.width = layout.width
  s.depth = layout.depth
  s.lift = { unlocked: false, readyAt: 0, parked: 0 }
  s.cover.push(
    ...boxes([
      ...layout.walls,
      ...layout.jambs,
      ...layout.cargo,
      ...layout.barricades,
      ...layout.wreck,
      ...layout.equipment,
      layout.lift,
      [-9.43, 5.65, 1.25, 1.96, 2.45],
      [12, -12, 2.9, 1.5, 2.7],
    ]),
  )
  function place(
    kind: Station['kind'],
    x: number,
    z: number,
    cost = 0,
    extra: Partial<Station> = {},
  ) {
    s.stations.push({ kind, x, z, cost, boards: kind === 'window' ? 4 : 0, open: false, ...extra })
  }
  layout.gates.forEach(([x, z, w, d, cost], i) => {
    place('door', x, z, cost, { name: layout.gateNames[i] })
    s.cover.push({ x, z, w, d, h: i === 2 ? 5.6 : 3.14 })
  })
  for (const [x, z, nx, nz, gate] of layout.windows)
    place('window', x, z, 0, { normal: { x: nx, z: nz }, gate })
  const shops = ['AR', 'SMG', 'SG', 'MG', 'SR', 'bench'] as const
  layout.shops.forEach(([x, z], i) =>
    place(shops[i], x, z, [500, 600, 850, 1400, 1500, 3200][i], {
      normal: { x: 0, z: -Math.sign(z) },
    }),
  )
  for (const deck of [0, roof, basement]) {
    for (const sign of [-1, 1]) {
      const destination = sign < 0 ? (deck === roof ? 0 : roof) : deck === basement ? 0 : basement
      place('lift', -16.92, sign * 1.38, 1250, { deck, destination })
      if (deck) place('window', -8, sign * 13, 0, { deck, normal: { x: 0, z: -sign } })
    }
    if (deck) {
      place('return', -21.65, 7, 0, { deck })
      place('SMG', 1, -12.35, 600, { deck })
      place('MG', 1, 12.35, 1400, { deck })
    }
  }
}

export function activeBreach(s: Match, station: Station) {
  return (
    (!station.gate || s.stations[station.gate - 1].open) &&
    s.players.some(
      (p) =>
        !p.team &&
        p.hp > 0 &&
        p.deck === (station.deck ?? 0) &&
        !s.lift?.trip?.riders.some((r) => r.id === p.id),
    )
  )
}
