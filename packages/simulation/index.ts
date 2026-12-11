import { dt, emit, rules, type Match, type MatchOptions, type Input, type Player } from './types.ts'
import { buildMap, clamp, dist, slide, spawn, freeForAll } from './arena.ts'
import { player, stats } from './roster.ts'
import { attack, projectiles } from './combat.ts'
import { think } from './bots.ts'
import { arenaScore } from './objectives.ts'

export * from './types.ts'
export { roles, stats } from './roster.ts'
export { clear, open } from './arena.ts'

/** Start a fresh match. All randomness and transient simulation state belong to the returned object. */
export function createMatch(o: MatchOptions): Match {
  const mode = o.mode,
    def = rules[mode]
  const int = (v: number | undefined, defaultValue: number, max: number) =>
    Number.isFinite(v) ? clamp(Math.trunc(v ?? 0), 0, max) : defaultValue
  const s: Match = {
    mode,
    map: int(o.map, 0, def.maps.length - 1),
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
    round: 1,
    phase: 'live',
    sites: [],
    stations: [],
    pending: 0,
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
  for (let i = 0; i < def.players; i++) s.players.push(player(s, i, o.characters?.[i]))
  return s
}

const idle: Input = { x: 0, z: 0, aimX: 0, aimZ: 0 }
const axis = (v: number) => (Number.isFinite(v) ? clamp(v, -1, 1) : 0)
const cool = (v: number) => (v <= dt + 1e-9 ? 0 : v - dt)

function move(s: Match, p: Player, i: Input) {
  const ax = axis(i.aimX),
    az = axis(i.aimZ),
    aim = Math.hypot(ax, az)
  if (aim > 0.001) {
    p.aimX = ax / aim
    p.aimZ = az / aim
  }
  let x = axis(i.x),
    z = axis(i.z)
  const len = Math.hypot(x, z)
  x /= Math.max(len, 1)
  z /= Math.max(len, 1)
  if (i.dash && !p.dash) {
    p.dashTicks = 10
    p.dash = s.mode === 'instagib' ? 1.8 : 3
    p.dashX = len > 0.05 ? x : p.aimX
    p.dashZ = len > 0.05 ? z : p.aimZ
    emit(s, 'dash', p, p.id)
  }
  let speed =
    5.6 *
    stats[p.weapon].move *
    (p.active && p.role === 0 ? 1.18 : 1) *
    (p.slow ? 0.72 : 1) *
    (p.overclock ? 1.22 : 1) *
    (s.chains[p.team].active ? 1.14 : 1)
  if (p.id >= s.humans) speed *= 0.75 + 0.06 * s.difficulty
  if (p.dashTicks) {
    x = p.dashX
    z = p.dashZ
    speed = 16.8
    p.dashTicks--
  }
  const beforeX = p.x,
    beforeZ = p.z
  slide(s, p, x * speed * dt, z * speed * dt)
  p.vx = (p.x - beforeX) / dt
  p.vz = (p.z - beforeZ) / dt
}

function updatePlayer(s: Match, p: Player, inputs: Input[]) {
  if (p.hp <= 0) {
    if (p.respawn && !(p.respawn = cool(p.respawn))) {
      Object.assign(p, spawn(s, p))
      p.hp = 100
      p.shield =
        p.cooldown =
        p.reload =
        p.active =
        p.slow =
        p.overclock =
        p.boost =
        p.spin =
        p.empowered =
          0
      p.ammo = p.maxAmmo
      p.protection = 1.5
      emit(s, 'spawn', p, p.id)
    }
    return
  }
  p.protection = cool(p.protection)
  p.cooldown = cool(p.cooldown)
  p.dash = cool(p.dash)
  p.grenade = cool(p.grenade)
  p.slow = cool(p.slow)
  p.active = cool(p.active)
  p.boost = cool(p.boost)
  p.overclock = cool(p.overclock)
  const input = p.id < s.humans ? (inputs[p.id] ?? idle) : think(s, p)
  move(s, p, input)
  attack(s, p, input)
}

function separate(s: Match) {
  for (const p of s.players)
    if (p.hp > 0 && !p.height)
      for (let j = 0; j < p.id; j++) {
        const q = s.players[j]
        if (q.hp <= 0 || q.height || Math.abs(p.x - q.x) > 0.96 || Math.abs(p.z - q.z) > 0.96)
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
  s.time = cool(s.time)
  for (const c of s.chains) {
    c.active = cool(c.active)
    c.window = cool(c.window)
  }
  for (const p of s.players) updatePlayer(s, p, inputs)
  separate(s)
  projectiles(s)
  arenaScore(s)
}
