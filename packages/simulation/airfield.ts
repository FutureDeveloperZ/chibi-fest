import layout from './airfield.json' with { type: 'json' }
import decks from './decks.json' with { type: 'json' }
import type { Cover, Match, Player, Station } from './types.ts'

export const isAirfield = (s: Pick<Match, 'mode' | 'map'>) => s.mode === 'zombies' && s.map === 0
export const [roof, basement] = layout.levels
export const floorBand = (y: number) => (y > 3.7 ? roof : y < -2.5 ? basement : 0)
export const floorName = (y: number) =>
  y > 3.7 ? 'Rooftop' : y < -2.5 ? 'Basement' : 'Hangar'

export function airfieldRoof(x: number, z: number, deck = 0) {
  if (deck > 3.7) return Infinity
  if (deck < -2.5) return 4.75
  if (x <= -4) return layout.roof
  if (z < -7.5) return layout.bayRoof
  return x <= 6 && z <= 13 ? layout.roof : Infinity
}

/** Measure to the shutter face, including the wide exit straight ahead from spawn. */
export function gateDistance(s: Match, q: Station, p: { x: number; z: number }) {
  const row = layout.gates[s.stations.indexOf(q)]
  if (!row) return Math.hypot(p.x - q.x, p.z - q.z)
  const [x, z, w, d] = row
  return Math.hypot(Math.max(0, Math.abs(p.x - x) - w / 2), Math.max(0, Math.abs(p.z - z) - d / 2))
}

export function floorUnlocked(s: Match, destination: number) {
  if (!destination) return true
  if (destination === basement) return Boolean(s.stations[5]?.open)
  if (destination === roof) return Boolean(s.stations[6]?.open)
  return false
}

export function liftAvailable(s: Match) {
  return Boolean(s.stations[5]?.open || s.stations[6]?.open)
}

function boxes(rows: number[][]): Cover[] {
  return rows.map(([x, z, w, d, h]) => ({ x, z, w, d, h }))
}

// Each navigable storey shares one stable cover array for the visibility graph.
// Rooftop opens North at x=-4.4..-1.8 onto the enclosed Radar staircase (x=-14.8..-1.8, z=-15.75..-13.0).
const roofLimits = [
  layout.lift,
  [-26, 0, 8, 44, 15],
  [18, 0, 24, 44, 15],
  [-8, 17.5, 28, 9, 15],
  [-8, -19.0, 28, 6.2, 15],
  [-18.4, -14.4, 7.2, 2.8, 15],
  [-9.6, -13.0, 10.4, 0.36, 15],
  [-8.3, -15.75, 13.4, 0.36, 15],
  [2.1, -14.4, 7.8, 2.8, 15],
]
// Basement opens through the West stairwell doorway (x=-22, z=5.4..8.6) up to Hangar (z=-4.6).
const basementLimits = [
  layout.lift,
  [-27.8, 0, 4.4, 44, 15],
  [-23.8, -13.3, 3.6, 17.4, 15],
  [-23.8, 15.3, 3.6, 13.4, 15],
  [-22.2, -3.8, 0.36, 18.4, 15],
  [-22.2, 10.8, 0.36, 4.4, 15],
  [18, 0, 24, 44, 15],
  [-8, -17.5, 28, 9, 15],
  [-8, 17.5, 28, 9, 15],
]
const upper = boxes([...roofLimits, ...decks.roof])
const lower = boxes([...basementLimits, ...decks.basement])
// Bullets may continue beyond the navigation bounds into the modeled lanes.
const topProps = boxes([layout.lift, ...decks.roof])
const labProps = boxes([layout.lift, ...decks.basement])

export function scenery(s: Match, deck = 0) {
  const band = floorBand(deck)
  return !band ? s.cover : band === roof ? topProps : labProps
}

export function floorView(s: Match, deck = 0): Match {
  if (!s.lift) return s
  const band = floorBand(deck)
  if (!band) return s
  return { ...s, cover: band === roof ? upper : lower }
}

/** Smoothly update elevation as a player walks along the Basement or Rooftop stairwells.
 *  Vertical proximity guard (<= 1.25m) guarantees players can never snap/clip onto stairs from below or above. */
export function stepStairs(s: Match, p: Player) {
  if (!s.lift) return
  // Basement stairwell corridor: z=-4.6 (y=0) down to z=+5.4 (y=-5.0), landing z=+5.4..+8.6
  if (p.x >= -25.4 && p.x <= -22.0 && p.z >= -4.6 && p.z <= 8.7 && p.deck <= 0.25) {
    if (s.stations[5]?.open || p.deck < -0.1) {
      const target = -5 * Math.max(0, Math.min(1, (p.z + 4.6) / 10))
      if (Math.abs(p.deck - target) <= 1.25) {
        p.deck = target
        return
      }
    }
  }
  // Rooftop stairwell corridor deep inside Radar: x=-14.8 (y=0) up to x=-4.4 (y=+7.4), landing x=-4.4..-1.8, z=-15.75..-13.0
  if (p.x >= -14.8 && p.x <= -1.7 && p.z >= -15.75 && p.z <= -13.0 && p.deck >= -0.25) {
    if (s.stations[6]?.open || p.deck > 0.1) {
      const target = roof * Math.max(0, Math.min(1, (p.x + 14.8) / 10.4))
      if (Math.abs(p.deck - target) <= 1.25) {
        p.deck = target
        return
      }
    }
  }
  p.deck = floorBand(p.deck)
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
      ...layout.fixtures,
      layout.lift,
      // Basement stairwell shaft parapet walls on Ground level
      [-25.4, 2.0, 0.36, 13.4, 2.2],
      [-22.2, 2.0, 0.36, 13.4, 2.2],
      [-23.8, 8.6, 3.56, 0.36, 2.2],
      // Enclosed Rooftop stairwell bulkhead north wall inside Radar (flush into East wall x=-4.0)
      [-9.5, -15.75, 11.0, 0.3, 7.4],
      // Dispatch (North Hangar wall) & Overclock (North Forge wall)
      [-23, -12.15, 1.96, 1.25, 2.45],
      [12, -21.15, 2.9, 1.5, 2.7],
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
      place('lift', -16.92, sign * 1.38, 0, { deck, destination })
      if (deck) place('window', deck === roof && sign < 0 ? layout.northRoofWindow : -8, sign * 13, 0, { deck, normal: { x: 0, z: -sign } })
    }
    if (deck) {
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
        floorBand(p.deck) === (station.deck ?? 0) &&
        !s.lift?.trip?.riders.some((r) => r.id === p.id),
    )
  )
}
