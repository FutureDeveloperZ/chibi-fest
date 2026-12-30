export const gunBash = { recovery: 0.65, reach: 1.8, minDot: 0.8, damage: 150 }
/**
 * 1v1 Duel tuning against 100 HP. Guns deal their base `damage`, not their Zombies damage, and no
 * single shot, bash or ability may take a full health bar.
 */
export const duelDamage = { headMultiplier: 1.5, empowered: 1.25, bash: 45, ability: 0.75 }
export const heavyBrace = {
  weapon: 'RL' as const,
  minCooldown: 0.35,
  speedScale: 0.25,
  sprintScale: 0.82,
}
/**
 * Scarlet: Goddeath's sword, the Mystery Box wonder weapon. A swing cuts everyone in front, and each
 * charge also throws a crescent wave that passes through `pierce` enemies and bursts like a grenade.
 */
export const bladeSwing = {
  weapon: 'BLADE' as const,
  reach: 2.9,
  minDot: 0.35,
  damage: 1200,
  waveRadius: 1.05,
}

export interface WeaponDefinition {
  ammo: number
  reload: number
  delay: number
  speed: number
  /** Where a shot ends if it meets nothing. */
  range: number
  /** Full damage to `start` metres, then an even drop to the `floor` share at `end` and beyond. */
  falloff?: { start: number; end: number; floor: number }
  damage: number
  zombies: { damage: number; headMultiplier: number }
  move: number
  pellets: number
  spread: number
  pierce: number
  splash: number
  flight: 'instant' | 'projectile'
  flash: { duration: number; radius: number; kick: number; color: number }
  sound: readonly [cutoff: number, tail: number, level: number]
}
/** Gun shots reach across every map. `falloff` weakens them instead of a hard cut-off. */
const sightline = 100

export const weapons = {
  HG: {
    ammo: 12,
    reload: 1.15,
    delay: 0.25,
    speed: 26,
    range: sightline,
    falloff: { start: 12, end: 28, floor: 0.45 },
    damage: 12,
    zombies: { damage: 100, headMultiplier: 3 },
    move: 1,
    pellets: 1,
    spread: 0,
    pierce: 1,
    splash: 0,
    flight: 'instant',
    flash: { duration: 0.05, radius: 4.1, kick: 0.85, color: 0xffbd75 },
    sound: [3200, 0.12, 0.85],
  },
  AR: {
    ammo: 28,
    reload: 1.35,
    delay: 0.17,
    speed: 26,
    range: sightline,
    falloff: { start: 18, end: 38, floor: 0.55 },
    damage: 12,
    zombies: { damage: 100, headMultiplier: 3 },
    move: 1,
    pellets: 1,
    spread: 0,
    pierce: 1,
    splash: 0,
    flight: 'instant',
    flash: { duration: 0.06, radius: 5.6, kick: 1, color: 0xffab58 },
    sound: [2400, 0.16, 1],
  },
  SG: {
    ammo: 8,
    reload: 1.55,
    delay: 0.62,
    speed: 23,
    range: sightline,
    falloff: { start: 6, end: 18, floor: 0.2 },
    damage: 6.5,
    zombies: { damage: 90, headMultiplier: 2 },
    move: 1.03,
    pellets: 6,
    spread: 0.28,
    pierce: 1,
    splash: 0,
    flight: 'instant',
    flash: { duration: 0.086, radius: 7.4, kick: 1.65, color: 0xff9944 },
    sound: [1350, 0.27, 1.3],
  },
  RL: {
    ammo: 2,
    reload: 2.1,
    delay: 1.05,
    speed: 15,
    range: 28,
    damage: 72,
    zombies: { damage: 1100, headMultiplier: 1 },
    move: 0.78,
    pellets: 1,
    spread: 0,
    pierce: 1,
    splash: 3.6,
    flight: 'projectile',
    flash: { duration: 0.09, radius: 7.8, kick: 1.8, color: 0xff8232 },
    sound: [760, 0.34, 1.4],
  },
  MG: {
    ammo: 55,
    reload: 2.05,
    delay: 0.17,
    speed: 27,
    range: sightline,
    falloff: { start: 18, end: 38, floor: 0.55 },
    damage: 7.5,
    zombies: { damage: 85, headMultiplier: 3 },
    move: 0.95,
    pellets: 1,
    spread: 0.055,
    pierce: 1,
    splash: 0,
    flight: 'instant',
    flash: { duration: 0.066, radius: 6.2, kick: 1.17, color: 0xffaa51 },
    sound: [1900, 0.19, 1.08],
  },
  SR: {
    ammo: 5,
    reload: 1.6,
    delay: 0.92,
    speed: 42,
    range: sightline,
    falloff: { start: 30, end: 50, floor: 0.85 },
    damage: 46,
    zombies: { damage: 550, headMultiplier: 4 },
    move: 0.98,
    pellets: 1,
    spread: 0,
    pierce: 2,
    splash: 0,
    flight: 'instant',
    flash: { duration: 0.078, radius: 6.8, kick: 1.5, color: 0xffc07a },
    sound: [2900, 0.25, 1.23],
  },
  SMG: {
    ammo: 34,
    reload: 1.15,
    delay: 0.105,
    speed: 24.5,
    range: sightline,
    falloff: { start: 12, end: 28, floor: 0.45 },
    damage: 8.5,
    zombies: { damage: 65, headMultiplier: 3 },
    move: 1.09,
    pellets: 1,
    spread: 0.055,
    pierce: 1,
    splash: 0,
    flight: 'instant',
    flash: { duration: 0.045, radius: 4.1, kick: 0.68, color: 0xffbd75 },
    sound: [3200, 0.11, 0.78],
  },
  BLADE: {
    ammo: 20,
    reload: 1.6,
    delay: 0.62,
    speed: 17,
    range: 24,
    damage: 66,
    zombies: { damage: 1000, headMultiplier: 1 },
    move: 1.05,
    pellets: 1,
    spread: 0,
    pierce: 3,
    splash: 3,
    flight: 'projectile',
    flash: { duration: 0.09, radius: 5.4, kick: 1, color: 0xff3a44 },
    sound: [5200, 0.3, 1],
  },
} satisfies Record<string, WeaponDefinition>
/** Share of a gun's damage left at `distance` metres. */
export function damageAt({ falloff }: WeaponDefinition, distance: number) {
  if (!falloff) return 1
  const { start, end, floor } = falloff
  const k = Math.min(1, Math.max(0, (distance - start) / (end - start)))
  return 1 - (1 - floor) * k
}
export type Weapon = keyof typeof weapons
