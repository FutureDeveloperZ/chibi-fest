import type { Match, Player, Weapon } from './types.ts'
import { freeForAll, spawn } from './arena.ts'

export const roles = [
  ['c010', 'AR', 3, 'Red Ash Volley'],
  ['c011', 'SG', 1, 'Maximum Firepower'],
  ['c012', 'RL', 2, 'Pinpoint Salvo'],
  ['c013', 'MG', 3, 'First Affection'],
  ['c020', 'SR', 2, 'Recon Overcharge'],
  ['c022', 'SMG', 1, 'Signal Pulse'],
] as const
export const ladder: Weapon[] = ['RL', 'MG', 'SG', 'SMG', 'AR', 'SR']
export const stats = {
  AR: { ammo: 28, reload: 1.35, delay: 0.17, speed: 26, range: 23, damage: 12, move: 1 },
  SG: { ammo: 8, reload: 1.55, delay: 0.62, speed: 23, range: 11, damage: 6.5, move: 1.03 },
  RL: { ammo: 2, reload: 2.1, delay: 1.05, speed: 15, range: 28, damage: 72, move: 0.94 },
  MG: { ammo: 55, reload: 2.05, delay: 0.17, speed: 27, range: 22, damage: 7.5, move: 0.95 },
  SR: { ammo: 5, reload: 1.6, delay: 0.92, speed: 42, range: 34, damage: 46, move: 0.98 },
  SMG: { ammo: 34, reload: 1.15, delay: 0.105, speed: 24.5, range: 16, damage: 8.5, move: 1.09 },
}
export const maxUpgradeTier = 3
export const upgradeCosts = [5000, 15000, 30000] as const
const ammoMultipliers = [1, 1.5, 2, 2.5] as const
const reloadMultipliers = [1, 0.8, 0.7, 0.6] as const
const damageMultipliers = [1, 2.2, 3.6, 5.5] as const

export function upgradeLevel(upgraded?: number | boolean) {
  if (typeof upgraded === 'number') return Math.max(0, Math.min(maxUpgradeTier, Math.floor(upgraded)))
  return upgraded ? 1 : 0
}
export function upgradeCost(upgraded?: number | boolean, baseCost: number = upgradeCosts[0]) {
  const tier = upgradeLevel(upgraded)
  if (tier >= maxUpgradeTier) return 0
  return tier === 0 ? baseCost : upgradeCosts[tier]
}
export function ammoMultiplier(upgraded?: number | boolean) {
  return ammoMultipliers[upgradeLevel(upgraded)]
}
export function damageMultiplier(upgraded?: number | boolean) {
  return damageMultipliers[upgradeLevel(upgraded)]
}
export function reloadTime(p: Player) {
  return (
    stats[p.weapon].reload *
    (p.perks?.includes('Speed Cola') ? 0.5 : 1) *
    reloadMultipliers[upgradeLevel(p.upgraded)]
  )
}
export function equip(p: Player, weapon: Weapon, upgraded: number | boolean = 0) {
  const tier = upgradeLevel(upgraded)
  p.weapon = weapon
  p.upgraded = tier
  p.maxAmmo = Math.ceil(stats[weapon].ammo * ammoMultipliers[tier])
  p.ammo = p.maxAmmo
  p.reload = p.spin = 0
}
export function player(s: Match, id: number, chosen?: string) {
  const fallback = [0, 3, 1, 4, 2, 5][id % 6]
  const character = chosen ?? roles[fallback][0] + '_00'
  const role = Math.max(
    0,
    roles.findIndex((r) => character.startsWith(r[0] + '_')),
  )
  const team = freeForAll(s)
    ? id % 6
    : s.mode === 'royale'
      ? Math.floor(id / 5)
      : s.mode === 'zombies'
        ? Number(id >= s.humans)
        : id % 2
  const p: Player = {
    id,
    character,
    role,
    team,
    hp: 100,
    shield: 0,
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    aimX: team ? -1 : 1,
    aimZ: 0,
    respawn: 0,
    protection: 1.5,
    pitch: 0,
    ads: false,
    jumpHeight: 0,
    jumpVelocity: 0,
    jumpHeld: false,
    crouching: false,
    walking: false,
    damageDealt: 0,
    assists: 0,
    streak: 0,
    bestStreak: 0,
    multiKill: 0,
    multiUntil: 0,
    contributors: {},
    kills: 0,
    deaths: 0,
    score: 0,
    weapon: 'AR',
    ammo: 0,
    maxAmmo: 0,
    reload: 0,
    cooldown: 0,
    spin: 0,
    dash: 0,
    dashTicks: 0,
    dashX: 0,
    dashZ: 0,
    grenade: 0,
    burst: 0,
    skill: 100 / 1.8,
    active: 0,
    empowered: 0,
    boost: 0,
    slow: 0,
    overclock: 0,
    intent: { x: 0, z: 0, aimX: 0, aimZ: 0 },
    points: s.mode === 'strike' ? 800 : 500,
    upgraded: 0,
    reserve: 0,
    holster: null,
    interacting: 0,
    swapLock: false,
    kit: false,
    stamina: 100,
    sprinting: false,
    exhausted: false,
    rest: 0,
    breach: -1,
    nextThink: 0,
    deck: 0,
    height: 0,
  }
  equip(
    p,
    s.mode === 'instagib'
      ? 'SR'
      : s.mode === 'gun_game'
        ? 'RL'
        : s.mode === 'strike'
          ? 'SMG'
          : s.mode === 'zombies'
            ? 'AR'
            : roles[role][1],
  )
  p.reserve = p.maxAmmo * 3
  Object.assign(p, spawn(s, p))
  return p
}
