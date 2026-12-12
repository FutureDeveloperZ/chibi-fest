import layout from './airfield.json' with { type: 'json' }
import type { Match, Station } from './types.ts'

export const isAirfield = (s: Pick<Match, 'mode' | 'map'>) => s.mode === 'zombies' && s.map === 0
export const airfieldRoof = (x: number, z: number) =>
  x <= layout.gates[0][0] ? layout.roof : z < layout.walls[3][1] ? layout.bayRoof : Infinity

/** Authored in metres. Blender reads the same footprints for walls, gates and cargo. */
export function airfield(s: Match) {
  s.width = layout.width
  s.depth = layout.depth
  for (const [x, z, w, d, h] of [
    ...layout.walls,
    ...layout.jambs,
    ...layout.cargo,
    ...layout.barricades,
    ...layout.wreck,
  ])
    s.cover.push({ x, z, w, d, h })
  function place(kind: Station['kind'], x: number, z: number, cost = 0) {
    s.stations.push({ kind, x, z, cost, boards: kind === 'window' ? 4 : 0, open: false })
  }
  for (const [x, z] of layout.gates) {
    place('door', x, z, 1000)
    s.cover.push({ x, z, w: 0.7, d: 4, h: 3.14 })
  }
  for (const [x, z] of layout.windows) place('window', x, z)
  const shops = ['AR', 'SMG', 'SG', 'MG', 'SR', 'bench'] as const
  layout.shops.forEach(([x, z], i) => {
    place(shops[i], x, z, [500, 600, 850, 1400, 1500, 3200][i])
    if (i === 0 || i === 5) {
      const end = i === 0
      s.cover.push({ x, z, w: end ? 0.85 : 1.6, d: end ? 1.6 : 0.85, h: end ? 2.14 : 1.76 })
    }
  })
}

/** The apron is always accessible. Each service bay adds its own breach. */
export function activeBreach(s: Match, station: Station) {
  const [first, second] = layout.gates
  if (station.z > layout.walls[3][1] || station.x < first[0]) return true
  return s.stations[station.x < second[0] ? 0 : 1].open
}
