import { clamp, dist, slide } from './arena.ts'
import { think } from './bots.ts'
import { isCoin } from './coin.ts'
import { attack, defeat, projectiles } from './combat.ts'
import { isDuel, setupDuel, stepDuel } from './duel.ts'
import { isKino } from './kino.ts'
import { advanceLift, riding } from './lift.ts'
import { defaultZombieMap, isZombieMap } from './maps.ts'
import { move } from './mobility.ts'
import { clearRevive, revive, reviveTarget } from './revive.ts'
import { player } from './roster.ts'
import { dt, type Input, type Match, type MatchOptions, type Player, rules } from './types.ts'
import { bunker, chase, interact, waves } from './zombies.ts'

export { clear, coverHeight, open } from './arena.ts'
export { roles, stats } from './roster.ts'
export { spectatorTarget } from './spectator.ts'
export * from './types.ts'
export { stationCost } from './zombies.ts'

/** Start a fresh match. All randomness and transient simulation state belong to the returned object. */
export function createMatch(o: MatchOptions = {}): Match {
  const mode = o.mode ?? 'zombies'
  if (mode !== 'zombies' && mode !== 'duel') throw new RangeError('Unsupported mode: ' + String(mode))
  const def = rules[mode]
  const int = (v: number | undefined, defaultValue: number, max: number) =>
    Number.isFinite(v) ? clamp(Math.trunc(v ?? 0), 0, max) : defaultValue
  const map = mode === 'duel' ? 0 : (o.map ?? defaultZombieMap)
  if (mode === 'zombies' && !isZombieMap(map)) throw new RangeError('Unsupported Zombies map')
  const humans = Math.max(1, int(o.humans, 1, def.players))
  const s: Match = {
    mode,
    map,
    difficulty: int(o.difficulty, 2, 4),
    humans,
    seed: (o.seed ?? 234657) >>> 0,
    tick: 0,
    time: def.seconds,
    scores: [0, 0],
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
    chains: [
      { stage: 0, window: 0, active: 0 },
      { stage: 0, window: 0, active: 0 },
    ],
    round: 1,
    phase: 'live',
    stations: [],
    pending: 0,
    repairs: 0,
    nextSpawn: 0,
    double: 0,
    purge: 0,
  }
  const totalPlayers = mode === 'duel' ? 2 : humans
  for (let i = 0; i < totalPlayers; i++) s.players.push(player(s, i, o.characters?.[i]))
  if (mode === 'duel') setupDuel(s)
  else bunker(s)
  return s
}

const idle: Input = { x: 0, z: 0, aimX: 0, aimZ: 0 }
const cool = (v: number) => (v <= dt + 1e-9 ? 0 : v - dt)

function updatePlayer(s: Match, p: Player, inputs: Input[]) {
  if (p.multiKill && s.tick >= p.multiUntil) p.multiKill = 0
  p.dash = cool(p.dash)
  p.bash = cool(p.bash)
  p.grenade = cool(p.grenade)
  if (p.hp <= 0) return
  p.protection = cool(p.protection)
  p.cooldown = cool(p.cooldown)
  p.slow = cool(p.slow)
  p.active = cool(p.active)
  p.boost = cool(p.boost)
  p.overclock = cool(p.overclock)
  if (p.team && !isDuel(s)) return chase(s, p)
  const input = p.id < s.humans ? (inputs[p.id] ?? idle) : think(s, p)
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
  move(s, p, input)
  attack(s, p, input)
}

function separate(s: Match) {
  for (const p of s.players)
    if (p.hp > 0 && p.breach < 0 && !riding(s, p.id))
      for (let j = 0; j < p.id; j++) {
        const q = s.players[j]
        if (
          q.hp <= 0 ||
          (isKino(s) || isCoin(s) ? Math.abs(q.deck - p.deck) > 0.7 : q.deck !== p.deck) ||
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
  if (s.humans > 1) {
    for (let slot = 0; slot < s.humans; slot++) {
      const p = s.players[slot]
      if (!p.downed) continue
      p.downed = cool(p.downed)
      if (!p.downed) defeat(s, p)
    }
  }
  for (const p of s.players) updatePlayer(s, p, inputs)
  separate(s)
  projectiles(s)
  return isDuel(s) ? stepDuel(s) : waves(s)
}
