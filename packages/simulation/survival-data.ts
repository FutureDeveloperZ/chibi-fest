/** Every Rapture Survival tuning number. Seconds are converted to ticks where they are used. */
export const survivalRules = {
  seconds: 600,
  /** Mid-run Black Smith boss arrives here (seconds). */
  midBossAt: 300,
  /** The final Chatterbox boss arrives here. A run is won once time is up and no boss stands. */
  bossAt: 480,
  elitesAt: [120, 210, 390, 450, 540],
  /** Recurring cadence after 10:00 in Endless mode (seconds). */
  endlessEliteEvery: 75,
  endlessBossEvery: 240,
  hordeEvery: 45,
  /** Holds the heaviest possible horde under the Low triangle budget. */
  maxEnemies: 140,
  maxGems: 160,
  /** Beyond every supported camera frustum, inside the travel field. */
  spawnNear: 25,
  spawnFar: 31,
  recycleAt: 42,
  weaponSlots: 4,
  passiveSlots: 4,
}

export type Fire = 'AR' | 'SMG' | 'MG' | 'SG' | 'SR' | 'RL' | 'blade'
export interface FireStyle {
  interval: number
  damage: number
  range: number
  speed: number
  pellets: number
  spread: number
  pierce: number
  splash: number
}
export const fireStyles: Record<Fire, FireStyle> = {
  AR: {
    interval: 0.24,
    damage: 10,
    range: 15,
    speed: 27,
    pellets: 1,
    spread: 0.05,
    pierce: 0,
    splash: 0,
  },
  SMG: {
    interval: 0.13,
    damage: 5.4,
    range: 12,
    speed: 25,
    pellets: 1,
    spread: 0.13,
    pierce: 0,
    splash: 0,
  },
  MG: {
    interval: 0.1,
    damage: 4.4,
    range: 15,
    speed: 28,
    pellets: 1,
    spread: 0.1,
    pierce: 0,
    splash: 0,
  },
  SG: {
    interval: 0.85,
    damage: 7,
    range: 9.5,
    speed: 23,
    pellets: 7,
    spread: 0.62,
    pierce: 1,
    splash: 0,
  },
  SR: {
    interval: 0.95,
    damage: 38,
    range: 21,
    speed: 44,
    pellets: 1,
    spread: 0,
    pierce: 4,
    splash: 0,
  },
  RL: {
    interval: 1.25,
    damage: 34,
    range: 17,
    speed: 17,
    pellets: 1,
    spread: 0,
    pierce: 0,
    splash: 2.7,
  },
  /** Range is the sword arc radius and spread its full width in radians. */
  blade: {
    interval: 0.62,
    damage: 26,
    range: 3.9,
    speed: 19,
    pellets: 1,
    spread: 2.6,
    pierce: 99,
    splash: 0,
  },
}
// Character family codes by weapon class. Anyone missing carries an assault rifle.
const classes: Record<Exclude<Fire, 'AR'>, string> = {
  blade: 'c222 c225 c472',
  SMG: 'c022 c032 c034 c040 c061 c062 c071 c074 c082 c160 c241 c282 c402 c403 c404 c860',
  MG: 'c014 c016 c072 c075 c090 c093 c180 c182 c190 c194 c260 c280 c330 c500 c502 c472',
  SG: 'c011 c015 c101 c104 c112 c140 c192 c231 c271 c321 c382 c400 c450',
  SR: 'c020 c023 c092 c095 c102 c172 c191 c195 c202 c210 c230 c352 c353 c470',
  RL: 'c012 c060 c063 c080 c091 c094 c100 c103 c120 c221 c226 c232 c283 c511 c515 c811',
}
const fireByCode = new Map<string, Fire>()
for (const [fire, codes] of Object.entries(classes))
  for (const code of codes.split(' ')) if (!fireByCode.has(code)) fireByCode.set(code, fire as Fire)
export function fireOf(character: string): Fire {
  return fireByCode.get(character.split('_')[0]) ?? 'AR'
}

export const enemyKinds = [
  'strider',
  'crawler',
  'biter',
  'flyer',
  'elite',
  'boss',
  'blacksmith',
] as const
export type EnemyKind = (typeof enemyKinds)[number]
export function isBoss(kind: EnemyKind): boolean {
  return kind === 'boss' || kind === 'blacksmith'
}
export function bossName(kind: EnemyKind): string {
  return kind === 'blacksmith' ? 'Black Smith' : 'Chatterbox'
}
export const enemies: Record<
  EnemyKind,
  { hp: number; speed: number; damage: number; radius: number; xp: number; flies?: boolean }
> = {
  strider: { hp: 16, speed: 2.7, damage: 8, radius: 0.5, xp: 1 },
  crawler: { hp: 34, speed: 2.1, damage: 11, radius: 0.6, xp: 2 },
  biter: { hp: 10, speed: 3.9, damage: 6, radius: 0.48, xp: 1 },
  flyer: { hp: 22, speed: 3.3, damage: 8, radius: 0.5, xp: 2, flies: true },
  elite: { hp: 460, speed: 2.1, damage: 20, radius: 1.15, xp: 30 },
  boss: { hp: 7000, speed: 2.5, damage: 30, radius: 1.3, xp: 120 },
  blacksmith: { hp: 4800, speed: 2.35, damage: 26, radius: 1.3, xp: 90 },
}
/** Spawn weights fade in by minute: [first minute, weight]. */
export const mix: Record<'strider' | 'crawler' | 'biter' | 'flyer', [number, number]> = {
  strider: [0, 10],
  biter: [0.75, 7],
  crawler: [1.75, 5],
  flyer: [3, 5],
}

export const weaponIds = ['primary', 'slippers', 'shock', 'thunder', 'missile', 'aura'] as const
export type WeaponId = (typeof weaponIds)[number]
export const passiveIds = ['power', 'haste', 'vital', 'speed', 'magnet', 'repair'] as const
export type PassiveId = (typeof passiveIds)[number]
export type UpgradeId = WeaponId | PassiveId | 'heal'
export const maxLevel: Record<UpgradeId, number> = {
  primary: 8,
  slippers: 6,
  shock: 6,
  thunder: 6,
  missile: 6,
  aura: 6,
  power: 5,
  haste: 5,
  vital: 5,
  speed: 5,
  magnet: 5,
  repair: 5,
  heal: Infinity,
}
export function isWeapon(id: UpgradeId): id is WeaponId {
  return (weaponIds as readonly string[]).includes(id)
}

/** Stats for a secondary weapon at a level starting from one. */
export const secondary = {
  slippers: (n: number) => ({
    count: 1 + Math.ceil(n / 1.5),
    radius: 2.5 + n * 0.12,
    damage: 11 + n * 4,
    turn: 2.7 + n * 0.12,
  }),
  shock: (n: number) => ({ interval: 4.4 - n * 0.3, radius: 4 + n * 0.45, damage: 20 + n * 9 }),
  thunder: (n: number) => ({
    interval: 2.2 - n * 0.13,
    count: 1 + Math.floor(n / 1.5),
    splash: 1.7,
    damage: 30 + n * 9,
  }),
  missile: (n: number) => ({
    interval: 2.9 - n * 0.16,
    count: 1 + Math.floor(n / 2),
    splash: 1.9 + n * 0.08,
    damage: 24 + n * 8,
  }),
  aura: (n: number) => ({ interval: 0.45, radius: 2 + n * 0.28, damage: 3.5 + n * 2.2, slow: 0.7 }),
}
export const difficultyScale = [0.7, 0.85, 1, 1.25, 1.6]
export function xpFor(level: number) {
  return Math.round(3 + level * 3 + level ** 1.6)
}
