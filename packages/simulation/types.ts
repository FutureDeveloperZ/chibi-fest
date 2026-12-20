import {zombieMapNames} from './maps.ts'
import type { DropKind } from './drops.ts'
const arenas = ['Relay Yard 07', 'Lost Sector X', 'Tetra Dome']
export const rules = {
  cube_chase: { name: 'Cube Chase', seconds: 300, target: 100, players: 6, maps: arenas },
  skirmish: { name: '3v3 Skirmish', seconds: 300, target: 20, players: 6, maps: arenas },
  ffa: { name: 'Free-for-All', seconds: 240, target: 15, players: 6, maps: arenas },
  gun_game: { name: 'Gun Game', seconds: 300, target: 12, players: 6, maps: arenas },
  instagib: { name: 'Instagib SR', seconds: 240, target: 25, players: 6, maps: arenas },
  strike: {
    name: 'Nikke Strike',
    seconds: 105,
    target: 7,
    players: 6,
    maps: ['Ark Plaza', 'Missilis Lab'],
  },
  zombies: {
    name: 'Zombies',
    seconds: 0,
    target: 0,
    players: 4,
    maps: zombieMapNames,
  },
  royale: {
    name: 'Wings of Victory',
    seconds: 300,
    target: 1,
    players: 100,
    maps: ['The Surface'],
  },
}
export type Mode = keyof typeof rules
export interface MatchOptions {
  mode: Mode
  map?: number
  difficulty?: number
  seed?: number
  characters?: string[]
  /** Number of consecutive human slots starting at zero. Zero enables bot simulation. */
  humans?: number
}
export interface Point {
  deck?: number
  x: number
  z: number
}
export interface Cover extends Point {
  h?: number
  w: number
  d: number
}
/** Directions are in arena coordinates. Vectors are sanitized and capped at unit length. */
export interface Input extends Point {
  aimX: number
  aimZ: number
  pitch?: number
  ads?: boolean
  walk?: boolean
  crouch?: boolean
  fire?: boolean
  dash?: boolean
  skill?: boolean
  reload?: boolean
  bash?: boolean
  grenade?: boolean
  interact?: boolean
  swap?: boolean
  buy?: Exclude<Weapon, 'HG'> | 'armor' | 'kit'
}
import type {Weapon} from './weapons.ts'
export type {Weapon}
export interface Player extends Point {
  deck: number
  id: number
  team: number
  character: string
  role: number
  hp: number
  downed: number
  reviveTarget: number
  reviveTicks: number
  shield: number
  vx: number
  vz: number
  aimX: number
  aimZ: number
  respawn: number
  protection: number
  pitch: number
  ads: boolean
  jumpHeight: number
  jumpVelocity: number
  jumpHeld: boolean
  crouching: boolean
  walking: boolean
  damageDealt: number
  assists: number
  streak: number
  bestStreak: number
  multiKill: number
  multiUntil: number
  contributors: Record<number, number>
  kills: number
  deaths: number
  score: number
  weapon: Weapon
  ammo: number
  maxAmmo: number
  reload: number
  cooldown: number
  spin: number
  dash: number
  dashTicks: number
  dashX: number
  dashZ: number
  bash: number
  grenade: number
  burst: number
  skill: number
  active: number
  empowered: number
  boost: number
  slow: number
  zombiePace?: number
  overclock: number
  intent: Input
  points: number
  upgraded: number
  reserve: number
  perks?: string[]
  third?: Player['holster']
  boothUntil?: number
  holster: { weapon: Weapon; ammo: number; reserve: number; upgraded: number } | null
  interacting: number
  swapLock: boolean
  kit: boolean
  stamina: number
  sprinting: boolean
  exhausted: boolean
  rest: number
  breach: number
  /** Server-side horde assignment and first tick outside everyone's reach. */
  pursuit?: number
  distantSince?: number
  nextThink: number
  height: number
}
export interface Bullet extends Point {
  y: number
  vy: number
  id: number
  owner: number
  kind: Weapon | 'pulse'
  vx: number
  vz: number
  power: number
  purgeShot?: boolean
  life: number
  splash: number
  hits: number[]
  pierce: number
}
export interface Pickup extends Point {
  kind: 'medkit' | 'shield' | 'overclock' | 'ammo' | 'double' | 'purge' | 'repair' | Weapon
  cd: number
}
export interface GameEvent extends Point {
  weapon?: Weapon
  direction?: [number, number, number]
  y?: number
  message?: string
  /** Typed feedback survives collection even after the pickup despawns. */
  cue?: DropKind | 'perk' | 'box' | 'upgrade' | 'power' | 'link' | 'teleport'
  id: number
  target: number
  type:
    | 'fire'
    | 'hit'
    | 'impact'
    | 'death'
    | 'dash'
    | 'pickup'
    | 'cube'
    | 'score'
    | 'skill'
    | 'burst'
    | 'blast'
    | 'reload'
    | 'spawn'
    | 'round'
    | 'splinter'
    | 'liftMove' | 'liftArrive'
    | 'interact'
}
export interface Station extends Point {
  lock?: 'PWR' | 'WIN'
  span?: number
  alt?: Point
  zone?: { x: number; z: number; w: number; d: number }
  target?: { x: number; y: number; z: number; tick: number }
  device?: 'perk'|'trap'|'turret'|'box'|'pad'|'link'|'exit'|'chip'|'power'|'encore'
  until?: number
  cooldownUntil?: number
  uses?: number
  linked?: boolean
  kind: 'kino' | 'window' | 'door' | 'bench' | 'lift' | Weapon
  name?: string
  labels?: [string, string]
  normal?: Point
  gate?: number
  destination?: number
  cost: number
  openedAt?: number
  brokenAt?: number
  serviceHall?: boolean
  chalkHeight?: number
  chalkWidth?: number
  chalkBack?: number
  boards: number
  open: boolean
}
export interface Lift {
  unlocked: boolean
  readyAt: number
  parked: number
  trip?: {
    start: number
    from: number
    to: number
    riders: { id: number; x: number; z: number }[]
  }
}
export interface Match {
  lift?: Lift
  mode: Mode
  map: number
  difficulty: number
  seed: number
  humans: number
  tick: number
  time: number
  scores: number[]
  target: number
  over: boolean
  winner: number
  width: number
  depth: number
  cover: Cover[]
  players: Player[]
  bullets: Bullet[]
  nextBullet: number
  pickups: Pickup[]
  events: GameEvent[]
  cube: Point & { owner: number; ticks: number }
  chains: { stage: number; window: number; active: number }[]
  buyTime: number
  roundReason: string
  lossStreaks: number[]
  round: number
  phase: 'live' | 'supply' | 'planted' | 'break' | 'flight'
  sites: Point[]
  stations: Station[]
  pending: number
  repairs: number
  nextSpawn: number
  double: number
  purge: number
  radius: number
}
export const dt = 1 / 60
export function emit(
  s: Match,
  type: GameEvent['type'],
  p: Point,
  id: number,
  target = -1,
  message?: string,
  y?: number,
) {
  const event: GameEvent = { type, x: p.x, z: p.z, id, target }
  if (message) event.message = message
  if (y !== undefined || p.deck) event.y = (y??.7)+(p.deck??0)
  s.events.push(event)
  return event
}
export function random(s: Match) {
  s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0
  return s.seed / 4294967296
}
export function finish(s: Match, winner: number) {
  s.over = true
  s.winner = winner
}
