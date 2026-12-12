import { airfield, activeBreach, isAirfield } from './airfield.ts'
import { clear, dist, slide, waypoint } from './arena.ts'
import { damage } from './combat.ts'
import { pickups } from './objectives.ts'
import { equip, player, stats } from './roster.ts'
import { dt, emit, finish, type Input, type Match, type Player, type Station } from './types.ts'

function survivorStart(s: Match, p: Player) {
  if (isAirfield(s)) return { x: -15, z: [0, 1.6, -1.6, 3.2][p.id] }
  return { x: -12 + (p.id % 2) * 1.7, z: Math.floor(p.id / 2) * 1.7 }
}
export function bunker(s: Match) {
  for (const p of s.players) Object.assign(p, survivorStart(s, p), { team: 0 })
  s.phase = 'break'
  s.time = 4
  if (isAirfield(s)) return airfield(s)
  s.width = 36
  s.depth = 26
  const gates = [
    [6, -6],
    [-8, -4],
    [0, 7],
    [-4, 4],
  ][s.map - 1]
  function place(kind: Station['kind'], x: number, z: number, cost = 0) {
    s.stations.push({ kind, x, z, cost, boards: kind === 'window' ? 4 : 0, open: false })
  }
  for (const [i, x] of [-6, 6].entries()) {
    const z = gates[i]
    place('door', x, z, 1000)
    s.cover.push(
      { x, z: (z - 15) / 2, w: 1, d: z + 11 },
      { x, z: (z + 15) / 2, w: 1, d: 11 - z },
      { x, z, w: 1, d: 4 },
    )
  }
  place('window', -17, -7)
  place('window', -10, 12)
  place('window', 2, -12)
  place('window', 17, 5)
  place('AR', -17, 1, 500)
  place('SMG', -11, -12, 600)
  place('SG', -3, 12, 850)
  place('MG', -3, -12, 1400)
  place('SR', 12, 12, 1500)
  place('bench', 12, -12, 3200)
  const obstacles = [
    [
      [-14, 4, 2, 4],
      [-10, -6, 3, 3],
      [1, 3, 2, 6],
      [13, 3, 5, 2],
    ],
    [
      [-13, -6, 1, 6],
      [-11, 5, 4, 2],
      [2, 6, 2, 6],
      [12, -3, 4, 3],
    ],
    [
      [-13, 5, 3, 2],
      [-12, -5, 3, 2],
      [0, 5, 5, 1],
      [0, -5, 5, 1],
      [12, 0, 4, 1],
    ],
    [
      [-13, -5, 4, 1],
      [-11, 6, 1, 4],
      [0, 0, 5, 2],
      [12, -3, 2, 7],
    ],
  ]
  for (const [x, z, w, d] of obstacles[s.map - 1]) s.cover.push({ x, z, w, d })
}

function loadout(p: Player) {
  return { weapon: p.weapon, ammo: p.ammo, reserve: p.reserve, upgraded: p.upgraded }
}

export function stationCost(p: Player, q: Station) {
  const owned = p.weapon === q.kind ? p : p.holster?.weapon === q.kind ? p.holster : null
  return owned ? (owned.upgraded ? 900 : Math.floor(q.cost / 2)) : q.cost
}
export function interact(s: Match, p: Player, i: Input) {
  const locked = p.swapLock
  p.swapLock = Boolean(i.interact || i.swap)
  if (i.swap && !locked && p.holster) {
    const prev = loadout(p),
      next = p.holster
    equip(p, next.weapon, next.upgraded)
    Object.assign(p, next, { holster: prev })
    emit(s, 'interact', p, p.id)
  }
  if (!i.interact) {
    p.interacting = 0
    return
  }
  const q = s.stations.find((t) => !t.open && dist(t, p) <= 2.65)
  if (!q) {
    p.interacting = 0
    return
  }
  const price = stationCost(p, q)
  if (q.kind === 'window') {
    if (q.boards === 4) return
    p.interacting += dt
    if (p.interacting < 0.65) return
    p.interacting = 0
    q.boards++
    if (s.repairs < 6) {
      p.points += s.double ? 20 : 10
      s.repairs++
    }
  } else {
    if (locked || price > p.points) return
    if (q.kind === 'door') {
      q.open = true
      s.cover = s.cover.filter((c) => c.x !== q.x || c.z !== q.z)
    } else if (q.kind === 'bench') {
      if (p.upgraded) return
      equip(p, p.weapon, true)
      p.reserve = p.maxAmmo * 5
    } else if (q.kind === p.weapon) p.reserve = p.maxAmmo * 5
    else if (q.kind === p.holster?.weapon)
      p.holster.reserve = Math.ceil((p.holster.upgraded ? 1.5 : 1) * stats[q.kind].ammo) * 5
    else {
      if (!p.holster) p.holster = loadout(p)
      equip(p, q.kind)
      p.reserve = p.maxAmmo * 3
    }
    p.points -= price
  }
  emit(s, 'interact', q, p.id)
}
export function windowNormal(q: Pick<Station, 'x' | 'z'>) {
  if (Math.abs(q.x) > 16) return { x: q.x < 0 ? 1 : -1, z: 0 }
  return { x: 0, z: q.z < 0 ? 1 : -1 }
}
function spawnEnemy(s: Match) {
  const doors = s.stations.filter((q) => q.kind === 'door' && q.open).length
  const choices = s.stations.filter(
    (q) => q.kind === 'window' && (isAirfield(s) ? activeBreach(s, q) : q.x < doors * 12 - 6),
  )
  const q = choices[(s.round + s.pending) % choices.length]
  const n = windowNormal(q)
  const dead = s.players.find((p) => p.team && p.hp <= 0)
  const slot = dead?.id ?? s.players.length
  const p = player(s, slot, ['c012_00', 'c011_00', 'c020_00'][slot % 3])
  Object.assign(p, {
    x: q.x - n.x * 0.18,
    z: q.z - n.z * 0.18,
    aimX: n.x,
    aimZ: n.z,
    jumpHeight: 0.44,
    protection: 0,
    hp: 54 + (s.round - 1) * 17 + Math.max(0, s.round - 8) * 12,
  })
  p.breach = s.stations.indexOf(q)
  s.players[slot] = p
  s.pending--
  s.nextSpawn = s.tick + Math.round(60 * Math.max(0.4, 1.8 - s.round * 0.14))
  emit(s, 'spawn', p, p.id)
}
export function chase(s: Match, p: Player) {
  let victim: Player | undefined,
    nearest = Infinity
  for (let n = 0; n < s.humans; n++) {
    const human = s.players[n]
    if (!human.hp) continue
    const distance = dist(p, human)
    if (distance < nearest) {
      nearest = distance
      victim = human
    }
  }
  if (!victim) return
  const window = p.breach >= 0 ? s.stations[p.breach] : undefined
  const d = dist(p, victim)
  if (window) {
    const n = windowNormal(window)
    p.aimX = n.x
    p.aimZ = n.z
    if (window.boards > 0) {
      p.vx = 0
      p.vz = 0
      p.jumpHeight = 0.44
      p.interacting += dt
      if (p.interacting >= 1.55) {
        window.boards--
        p.interacting = 0
        emit(s, 'interact', window, p.id)
      }
      return
    }
    // Vault smoothly through the broken window into the playable floor
    const progress = (p.x - window.x) * n.x + (p.z - window.z) * n.z
    if (progress < 0.68) {
      const climb = 3.0
      p.vx = n.x * climb
      p.vz = n.z * climb
      p.x += p.vx * dt
      p.z += p.vz * dt
      const t = Math.max(0, Math.min(1, (progress + 0.18) / 0.86))
      p.jumpHeight = 0.44 * (1 - t) + Math.sin(t * Math.PI) * 0.22
      return
    }
    p.jumpHeight = 0
    p.breach = -1
  }
  if (s.tick >= p.nextThink) {
    const goal = waypoint(s, p, victim)
    const a = Math.atan2(goal.z - p.z, goal.x - p.x)
    p.aimX = Math.cos(a)
    p.aimZ = Math.sin(a)
    p.nextThink = s.tick + 9
  }
  const speed =
    Math.min(2.8, 1.12 + s.round * 0.11) * (0.8 + s.difficulty * 0.1) * (p.slow ? 0.65 : 1)
  p.vx = p.aimX * speed
  p.vz = p.aimZ * speed
  if (d > 1) slide(s, p, p.vx * dt, p.vz * dt)
  if (d < 1.55 && !p.cooldown && !victim.protection && clear(s, p, victim)) {
    damage(s, victim, Math.min(30, 15 + s.round * 2), p)
    p.cooldown = 1.2
    victim.protection = 0.35
  }
}
export function waves(s: Match) {
  if (!s.players.some((p) => !p.team && p.hp > 0)) return finish(s, 1)
  s.double = Math.max(0, s.double - dt)
  s.purge = Math.max(0, s.purge - dt)
  pickups(s)
  if (s.phase === 'break') {
    if (s.time) return
    s.phase = 'live'
    s.pending = Math.ceil((6 + (s.round - 1) * 3) * (1 + (s.humans - 1) * 0.5))
    s.nextSpawn = s.tick
    s.repairs = 0
    emit(s, 'round', s.players[0], 0)
  }
  let living = 0
  for (const p of s.players) if (p.hp && p.team) living++
  if (s.pending && living < 20 && s.tick >= s.nextSpawn) return spawnEnemy(s)
  if (!living && !s.pending) {
    s.round++
    s.phase = 'break'
    s.time = 8
    for (let i = 0; i < s.humans; i++) {
      const p = s.players[i]
      if (!p.hp) {
        Object.assign(p, survivorStart(s, p), {
          ammo: p.maxAmmo,
          protection: 2,
          swapLock: false,
          reload: 0,
          cooldown: 0,
          interacting: 0,
          stamina: 100,
          exhausted: false,
          ads: false,
        })
        p.reserve = Math.max(p.reserve, p.maxAmmo)
        emit(s, 'spawn', p, p.id)
      }
      p.hp = 100
    }
    emit(s, 'score', s.players[0], 0)
  }
}
