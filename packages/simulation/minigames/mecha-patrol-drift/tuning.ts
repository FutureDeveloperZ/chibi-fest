// Values marked [bundle] come from serialized components in the original bundles.
// Everything else is inferred, because the live game keeps it in an encrypted table. See MECHANICS.md.

export type Surface = 'normal' | 'ice' | 'snow' | 'storm'
export type SleighId = 'drift' | 'magnet' | 'patrol'
export type UpgradeId =
  'ice_turn' | 'snow_speed' | 'snow_storm' | 'bonus_point' | 'fuel_upgrade' | 'currency' | 'extra_life'
export type Levels = Record<UpgradeId, number>

export interface Sleigh {
  id: SleighId
  model: string
  spine: string
  moveSound: string
  name: string
  rider: string
  ability: string
  turn: number
  fuelUse: number
  itemScore: number
  magnet: number
  bonus: number
}

export const SLEIGHS: Sleigh[] = [
  {
    id: 'drift',
    model: 'mpd_cart_drift',
    spine: 'mpd_c280_02',
    moveSound: 'mdr_move_loop',
    name: 'Mecha Drift Rudolph',
    rider: 'Rosanna',
    ability:
      'Uses more fuel, but has a smaller turning radius when drifting, so it corners more easily.',
    turn: 1.3,
    fuelUse: 1.2,
    itemScore: 1,
    magnet: 0.9,
    bonus: 0,
  },
  {
    id: 'magnet',
    model: 'mpd_cart_magnet',
    spine: 'mpd_c522_00',
    moveSound: 'mmr_move_loop',
    name: 'Mecha Magnet Rudolph',
    rider: 'Bready',
    ability: 'Earns fewer points per item, but pulls in more items from further away.',
    turn: 1,
    fuelUse: 1,
    itemScore: 0.7,
    magnet: 2.5,
    bonus: 0,
  },
  {
    id: 'patrol',
    model: 'mpd_cart_patrol',
    spine: 'mpd_c034_00',
    moveSound: 'mpr_move_loop',
    name: 'Mecha Patrol Rudolph',
    rider: 'Quiry',
    ability: 'Uses less fuel and earns extra points while driving.',
    turn: 1,
    fuelUse: 0.8,
    itemScore: 1,
    magnet: 0.9,
    bonus: 0.2,
  },
]

export const CAMERA = {
  fov: 40,
  yaw: 45,
  pitch: 40,
  distance: 20, // [bundle]
  playY: 0.3,
  titleY: 0.45, // [bundle] screen height of the sleigh, from the bottom
  feverScale: 2,
  fuelOutScale: 2, // [bundle]
  dimIn: 0.4,
  dimHold: 0.2,
  dimOut: 0.4, // [bundle]
}

export const ROAD = {
  top: -0.5, // [bundle] MapGenerator at y -1 plus a 0.5 high tile
  stampChance: 0.1, // [bundle]
  feverWidth: 5,
  feverLength: 32, // [bundle]
}

export const ITEM_SPIN = 90 // [bundle] degrees per second
export const SKID = { spacing: 0.3, life: 0.3, fade: 0.5 } // [bundle]
export const STORM = { ahead: 1.5, diameter: 500, border: 100 } // [bundle] diameter is the resurrection vision size

export const DRIVE = {
  startSpeed: 6,
  topSpeed: 12.5,
  speedRamp: 1500,
  turnRate: 5,
  grip: 16,
  iceGrip: 3.6,
  iceTurn: 0.72,
  snowSpeed: 0.62,
  footprint: 0.32,
  feverMagnet: 2.6,
}

/** After a countdown the sleigh pulls away gently instead of snapping to full speed. */
export const LAUNCH = { seconds: 1.5, from: 0.28 }

/**
 * Fever always lasts `seconds`, whatever the driving speed: the road is 2 or 3 bundle sections long and
 * the speed is solved from its length. The sleigh crawls through the white flash first, as in the original.
 */
export const FEVER = {
  seconds: 4.4,
  ease: 0.9,
  easeFrom: 0.15,
  pace: 2, // about how many times faster than normal driving
  minRoads: 2,
  maxRoads: 3,
  lanes: [1.3, 2.5, 3.7],
  runway: 1.75, // seconds of straight normal road before the next corner
  coinBonus: 1.25,
}

/** Set pieces measured from the reference run. Chances are per ordinary corner once the distance is reached. */
export const PATTERN = {
  fork: { from: 60, chance: 0.34, lane: 3, iceLane: 4, gap: [3, 4], chain: 0.48 },
  zigzag: { from: 90, chance: 0.25, lane: 3, step: 5, pairs: [2, 3], columns: 4 },
  bridge: { from: 150, chance: 0.16, lane: 2, approach: 4, length: [8, 10], pad: 5 },
}

export const FUEL = { max: 100, use: 3, usePerStage: 0.45, can: 45, low: 5 }
export const SCORE = { perUnit: 16, coin: 100, fuel: 200, gift: 300 }
export const GIFTS_PER_FEVER = 5
export const STAGES = [0, 350, 900, 1700] // distance at which each stage and its BGM starts

export type Rank = 'S' | 'A' | 'B' | 'C'
export const RANKS: [Rank, number][] = [
  ['S', 100_000],
  ['A', 40_000],
  ['B', 15_000],
  ['C', 0],
]
export const rankFor = (score: number): Rank => RANKS.find(([, min]) => score >= min)![0]
/** Result art tier: 0 rough run, 1 good run, 2 great run. */
export const tierFor = (score: number) => (score >= 100_000 ? 2 : score >= 15_000 ? 1 : 0)

export interface Upgrade {
  id: UpgradeId
  name: string
  max: number
  cost: number[]
  now: (lv: number) => string
  next: string
}
export const UPGRADES: Upgrade[] = [
  {
    id: 'ice_turn',
    name: 'Ice Turn Slip Control',
    max: 5,
    cost: [1, 2, 3, 4, 5],
    now: (l) => `Adapts to glacier areas, reducing slipping by ${l * 10}% when changing direction.`,
    next: 'When enhanced, reduces slipping by 10%.',
  },
  {
    id: 'snow_speed',
    name: 'Snowfield Adaptation',
    max: 5,
    cost: [1, 2, 3, 4, 5],
    now: (l) => `Adapts to snowfield areas, reducing the movement speed penalty by ${l * 10}%.`,
    next: 'When enhanced, reduces the movement speed penalty by 10%.',
  },
  {
    id: 'snow_storm',
    name: 'Snowstorm Adaptation',
    max: 5,
    cost: [1, 2, 3, 4, 5],
    now: (l) => `Adapts to snowstorm areas, increasing visibility by ${l * 5}%.`,
    next: 'When enhanced, increases visibility by 5%.',
  },
  {
    id: 'bonus_point',
    name: 'Bonus Points',
    max: 5,
    cost: [1, 2, 3, 4, 5],
    now: (l) => `Earns ${l * 10} extra points per coin or fuel can.`,
    next: 'When enhanced, earns 10 more points.',
  },
  {
    id: 'fuel_upgrade',
    name: 'Fuel Efficiency',
    max: 5,
    cost: [1, 2, 3, 4, 5],
    now: (l) => `Fuel cans restore ${l * 6}% more fuel.`,
    next: 'When enhanced, restores 6% more fuel.',
  },
  {
    id: 'currency',
    name: 'Star Gear Bonus',
    max: 5,
    cost: [2, 3, 4, 5, 6],
    now: (l) => `Earns ${l * 10}% more Star Gears from each run.`,
    next: 'When enhanced, earns 10% more Star Gears.',
  },
  {
    id: 'extra_life',
    name: 'Extra Chance',
    max: 1,
    cost: [10],
    now: (l) => `Gets back on the road ${l} time${l === 1 ? '' : 's'} per run.`,
    next: 'When enhanced, avoids one game over per run.',
  },
]
export const noUpgrades = (): Levels => ({
  ice_turn: 0,
  snow_speed: 0,
  snow_storm: 0,
  bonus_point: 0,
  fuel_upgrade: 0,
  currency: 0,
  extra_life: 0,
})
export const spentOn = (u: Upgrade, level: number) => u.cost.slice(0, level).reduce((a, b) => a + b, 0)
export const gearsFor = (score: number, currency: number) =>
  Math.floor((1 + Math.sqrt(score / 1500)) * (1 + currency * 0.1))
