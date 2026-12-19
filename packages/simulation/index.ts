import { clearRevive, revive, reviveTarget } from './revive.ts'
import {defaultZombieMap,isZombieMap} from './maps.ts'
import {isCoin} from './coin.ts'
import { isKino } from './kino.ts'
import { dt, emit, rules, type Match, type MatchOptions, type Input, type Player } from './types.ts'
import { buildMap, clamp, dist, slide, spawn, freeForAll } from './arena.ts'
import { move } from './mobility.ts'
import { player } from './roster.ts'
import { attack, defeat, projectiles } from './combat.ts'
import { think } from './bots.ts'
import { arenaScore } from './objectives.ts'

import { objective, strikeScore, strikeWait, supply } from './strike.ts'
import { advanceLift, riding } from './lift.ts'
import { bunker, interact, chase, waves } from './zombies.ts'
import { flight, descend, loot, circle } from './royale.ts'
export { spectatorTarget } from './spectator.ts'
export { prices, canBuy } from './strike.ts'
export { stationCost } from './zombies.ts'
export * from './types.ts'
export { roles, stats } from './roster.ts'
export { clear, open, coverHeight } from './arena.ts'

/** Start a fresh match. All randomness and transient simulation state belong to the returned object. */
export function createMatch(o: MatchOptions): Match {
  const mode = o.mode,
    def = rules[mode]
  const int = (v: number | undefined, defaultValue: number, max: number) =>
    Number.isFinite(v) ? clamp(Math.trunc(v ?? 0), 0, max) : defaultValue
  const map = mode === 'zombies' ? o.map ?? defaultZombieMap : int(o.map, 0, def.maps.length - 1)
  if (mode === 'zombies' && !isZombieMap(map)) throw new RangeError('Unsupported Zombies map')
  const s: Match = {
    mode,
    map,
    difficulty: int(o.difficulty, 2, 4),
    humans: int(o.humans, 1, def.players),
    seed: (o.seed ?? 234657) >>> 0,
    tick: 0,
    time: def.seconds,
    scores: [],
    target: def.target,
    over: false,
    winner: -1,
    width: 68,
    depth: 44,
    cover: [],
    players: [],
    bullets: [],
    nextBullet: 0,
    pickups: [],
    events: [],
    cube: { x: 0, z: 0, owner: -1, ticks: 0 },
    chains: [],
    buyTime: 0,
    roundReason: '',
    lossStreaks: [0, 0],
    round: 1,
    phase: 'live',
    sites: [],
    stations: [],
    pending: 0,
    repairs: 0,
    nextSpawn: 0,
    double: 0,
    purge: 0,
    radius: 360,
  }
  const teams = freeForAll(s) ? 6 : mode === 'royale' ? 20 : 2
  for (let i = 0; i < teams; i++) {
    s.scores.push(0)
    s.chains.push({ stage: 0, window: 0, active: 0 })
  }
  buildMap(s)
  if (mode === 'zombies') s.humans = Math.max(1, s.humans)
  const slots = mode === 'zombies' ? s.humans : def.players
  for (let i = 0; i < slots; i++) s.players.push(player(s, i, o.characters?.[i]))
  if (mode === 'strike') supply(s)
  if (mode === 'zombies') bunker(s)
  if (mode === 'royale') flight(s)
  return s
}

const idle: Input = { x: 0, z: 0, aimX: 0, aimZ: 0 }
const cool = (v: number) => (v <= dt + 1e-9 ? 0 : v - dt)

function updatePlayer(s: Match, p: Player, inputs: Input[]) {
  if (p.multiKill && s.tick >= p.multiUntil) p.multiKill = 0
  p.dash = cool(p.dash)
  p.bash = cool(p.bash)
  p.grenade = cool(p.grenade)
  if (p.hp <= 0) {
    if (!p.respawn) return
    p.respawn = cool(p.respawn)
    if (!p.respawn) {
      Object.assign(p, spawn(s, p))
      p.hp = 100
      Object.assign(p, {
        shield: 0,
        cooldown: 0,
        reload: 0,
        active: 0,
        slow: 0,
        overclock: 0,
        boost: 0,
        spin: 0,
        empowered: 0,
      })
      p.ammo = p.maxAmmo
      p.protection = 1.5
      emit(s, 'spawn', p, p.id)
    }
    return
  }
  p.protection = cool(p.protection)
  p.cooldown = cool(p.cooldown)
  p.slow = cool(p.slow)
  p.active = cool(p.active)
  p.boost = cool(p.boost)
  p.overclock = cool(p.overclock)
  if (s.mode === 'zombies' && p.team) return chase(s, p)
  if (s.mode === 'royale' && p.height) return descend(s, p, inputs[p.id] ?? idle)
  const input = p.id < s.humans ? (inputs[p.id] ?? idle) : think(s, p)
  if (s.mode === 'strike' && objective(s, p, input)) return
  if (s.mode === 'zombies') {
    if (p.downed) {
      if (riding(s, p.id)) return
      move(s, p, input)
      attack(s, p, input)
      return
    }
    if (riding(s, p.id)) return clearRevive(p)
    if (input.interact && reviveTarget(s, p)) {
      move(s, p, input)
      revive(s, p, reviveTarget(s, p))
      return
    }
    if (p.reviveTicks) clearRevive(p)
    interact(s, p, input)
    if (riding(s, p.id)) return
  }
  if (s.mode === 'royale') loot(s, p, input)
  move(s, p, input)
  attack(s, p, input)
}

function separate(s: Match) {
  for (const p of s.players)
    if (p.hp > 0 && !p.height && p.breach < 0 && !riding(s, p.id))
      for (let j = 0; j < p.id; j++) {
        const q = s.players[j]
        if (
          q.hp <= 0 ||
          q.height ||
          (isKino(s)||isCoin(s) ? Math.abs(q.deck-p.deck) > .7 : q.deck !== p.deck) ||
          riding(s, q.id) ||
          q.breach >= 0 ||
          Math.abs(p.x - q.x) > 0.96 ||
          Math.abs(p.z - q.z) > 0.96
        )
          continue
        const d = dist(p, q)
        if (d > 0.96) continue
        const scale = (0.96 - d) / 2
        const x = d ? ((p.x - q.x) * scale) / d : scale,
          z = d ? ((p.z - q.z) * scale) / d : 0
        slide(s, p, x, z)
        slide(s, q, -x, -z)
      }
}

/** Advance exactly 1/60 second. Input slots without a human command remain neutral. */
export function step(s: Match, inputs: Input[] = []) {
  if (s.over) return
  s.events.length = 0
  s.tick++
  if (s.lift) advanceLift(s)
  s.time = cool(s.time)
  for (const c of s.chains) {
    c.active = cool(c.active)
    c.window = cool(c.window)
  }
  if (s.mode === 'strike' && strikeWait(s, inputs)) return
  if (s.mode === 'zombies' && s.humans > 1) {
    for (let slot = 0; slot < s.humans; slot++) {
      const p = s.players[slot]
      if (!p.downed) continue
      p.downed = cool(p.downed)
      if (!p.downed) defeat(s, p)
    }
  }
  for (const p of s.players) {
    updatePlayer(s, p, inputs)
    if (s.mode === 'strike' && s.phase === 'break') return
  }
  separate(s)
  projectiles(s)
  switch (s.mode) {
    case 'strike':
      return strikeScore(s)
    case 'zombies':
      return waves(s)
    case 'royale':
      return circle(s)
    default:
      return arenaScore(s)
  }
}
