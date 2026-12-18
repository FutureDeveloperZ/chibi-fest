import type { Match } from './types.ts'

// Wall centreline, inward normal. Interaction points sit just clear of the wall.
// These are flat markings, so the host walls supply all movement and shot collision.
type Mark = [deck: number, x: number, z: number, nx: number, nz: number, height?: number, width?: number]
export const casino: Mark[] = [
  [-6, -10.12, -13.64, 0.6, 0.8], // Counting Ring
  [-6, -3.9675, -16.494, 0.2275, 0.9738], // Counting Ring
  [0, -15, 32, 0, -1], // Marquee
  [0, 15, 32, 0, -1], // Marquee
  [6, 15.5, -23, -0.7071, -0.7071], // Moon Stage
  [6, -15.5, -23, 0.7071, -0.7071], // Moon Stage
  [-6, -15, -16.625, -1, 0], // Sorting
  [-6, 15.3495, 7.26, -0.904, -0.4274], // Counting Ring
  [-6, -4.75, -21, 0, -1], // Lift Pit
  [6, -28.5915, 8.7733, -0.8945, -0.4471], // Mirror Maze
  [6, 28.5915, 8.7733, 0.8945, -0.4471], // Dressing Room
  [-6, -13.5, -21.5, 0, -1], // Sorting
  [-6, -8.25, 20.25, 0.7071, 0.7071], // Counting Ring
  [0, -5.225, -27, 0, -1], // Tetra Hall
  [0, -37.75, -9, 0, -1], // Jazz Club
  [0, 46.5, -11, -0.7071, -0.7071], // High Roller
  [0, -21, 24, -0.7071, 0.7071], // Valet Garage
  [0, 21, 24, 0.7071, 0.7071], // Night Market
  [-6, -17.625, 30, 0, -1], // Loading Bay
  [-6, 17.625, 30, 0, -1], // Armored Dock
  [-6, 22.3033, -21.5, 0, -1], // Bullion Hall
  [-6, -7.26, 15.3495, 0.4274, -0.904], // Counting Ring
  [6, -22.25, -30, 0, 1], // Crystal Bar
  [6, 22.25, -30, 0, 1], // Suite
  [0, -11, -33, -1, 0], // Cashier
  [0, -47, 14, 0.7071, -0.7071], // Aquarium
  [0, 47, 14, -0.7071, -0.7071], // Sports Book
  [0, 11, -33, 1, 0], // Pit Office
  [0, -4.15, 19, 0, -1], // Red Carpet
  [0, -3.2, -21.91, 1, 0, 1.92, 1.22], // Tetra Hall
  [-6, 7, -30.5833, -1, 0], // Lift Pit
  [-6, 25.366, -17.366, 0.7071, 0.7071], // Bullion Hall
  [-6, 10.75, 22.75, -0.7071, 0.7071], // Substation
  [-6, -32, 16.5, -1, 0], // Loading Bay
  [-6, 32, 16.5, 1, 0], // Armored Dock
  [6, -34.2185, 5.2185, -0.7071, -0.7071], // Mirror Maze
  [6, -17.125, 35, 0, -1], // Prize Pavilion
  [6, -10.5, 36.5, 0.7071, -0.7071], // Prize Pavilion
  [6, 10.5, 36.5, -0.7071, -0.7071], // Prize Pavilion
  [6, 17.125, 35, 0, -1], // Prize Pavilion
  [6, 34.2185, 5.2185, 0.7071, -0.7071], // Dressing Room
  [6, 37, -16, 0, -1], // Suite
  [6, 37, -14, 0, 1], // Dressing Room
  [6, -37, -14, 0, 1], // Mirror Maze
  [6, -37, -16, 0, -1], // Crystal Bar
  [0, -25, -33.6, 1, 0], // Cashier
  [0, -44.925, 23.606, 0.9701, -0.2425], // Valet Garage
  [0, -9, 36, 0.7071, -0.7071], // Marquee
  [0, 44.925, 23.606, -0.9701, -0.2425], // Night Market
  [0, 25, -33.6, -1, 0], // Pit Office
  [0, -13, -3.7, 0.7498, 0.6616], // Grand Stair
  [0, 13, -3.7, -0.7498, 0.6616], // Grand Stair
  [-6, -16.959, -0.833, 0.9988, 0.0492], // Counting Ring
  [-6, -22.25, 0, 0, 1], // Coolant Tanks
  [-6, 12.5, -23, 0.7071, -0.7071], // Bullion Hall
  [-6, 22.25, 0, 0, 1], // Token Mill
  [0, -45.875, -7.125, 0.7071, 0.7071], // Aquarium
  [0, 47.625, -5.375, -0.7071, 0.7071], // Sports Book
  [0, 9.125, -34, 0, 1], // Tetra Hall
  [0, -20.875, 3, 0, -1], // Aquarium
  [0, -31.564, -27.5, 0, -1], // Jazz Club
  [0, 31.564, -27.5, 0, -1], // High Roller
  [0, 20.875, 3, 0, -1], // Sports Book
  [-6, 15.7795, 15.96, 0.6, -0.8], // Counting Ring
  [6, 29.9325, 15, 0, 1], // Pool Terrace
  [6, -35.9355, 12.941, 0.9469, 0.3217], // Roof Garden
  [-6, 7.714, -5.648, -0.807, 0.591], // Black Vault
  [-6, -31.75, 8, 0, -1], // Coolant Tanks
  [-6, 31.75, 8, 0, -1], // Token Mill
  [6, -10, -18.27, -1, 0],
  [6, 10, -18.27, 1, 0],
]
const theater: Mark[] = [
  [0, -11.15, 11, 0, 1],
  [0, -19.45, 21, 0, -1],
  [0, -17, 1.1, -1, 0, 1.34],
  [0, -18, -11, 0, -1],
  [0, -13, -15, -1, 0],
  [3.2, 13.6, 11.115, 0, 1, 0.63, 1.48],
  [3.2, 21.8, 21, 0, -1],
  [3.2, 25, 5.8, -1, 0],
  [0, 17, -7, 1, 0],
  [0, 13, -15, 1, 0],
  [0, 8.45, -25, 0, 1],
]
export function placeAmmo(s: Match, map: 'casino' | 'theater') {
  for (const [deck, x, z, nx, nz, height = 1.78, width] of map === 'casino' ? casino : theater) {
    const d = map === 'casino' ? 0.33 : 0.65
    const rifle = deck === 0
    s.stations.push({
      deck,
      x: x + nx * d,
      z: z + nz * d,
      kind: rifle ? 'AR' : 'SMG',
      normal: { x: nx, z: nz },
      cost: rifle ? 500 : 600,
      boards: 0,
      open: false,
      chalkHeight: height,
      chalkWidth: width,
    })
  }
}
