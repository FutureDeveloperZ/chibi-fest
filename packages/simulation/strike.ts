import { dist, spawn } from './arena.ts'
import { equip, ladder } from './roster.ts'
import { dt, emit, finish, type Input, type Match, type Player, type Weapon } from './types.ts'

export const prices: Record<Weapon | 'armor' | 'kit', number> = {
  armor: 650,
  kit: 400,
  SMG: 1250,
  SG: 1050,
  AR: 2900,
  MG: 3400,
  SR: 4750,
  RL: 3600,
}
export function supply(s: Match) {
  s.phase = 'supply'
  s.time = 5
  s.bullets.length = 0
  for (const p of s.players) {
    if (!p.hp) {
      equip(p, 'SMG')
      p.shield = 0
      p.kit = false
    }
    Object.assign(p, spawn(s, p), {
      hp: 100,
      interacting: 0,
      ammo: p.maxAmmo,
      grenade: 0,
      protection: 0,
      swapLock: false,
      vx: 0,
      vz: 0,
      reload: 0,
      dashTicks: 0,
      dash: 0,
      cooldown: 0,
    })
  }
  const carrier = s.players[1 + 2 * ((s.round - 1) % 3)]
  Object.assign(s.cube, { owner: carrier.id, x: carrier.x, z: carrier.z })
  emit(s, 'round', carrier, carrier.id)
}

function buy(s: Match, p: Player, key: NonNullable<Input['buy']>) {
  const price = prices[key]
  if (!Number.isFinite(price) || price > p.points) return
  if (key === 'armor') {
    if (p.shield >= 75) return
    p.shield = 75
  } else if (key === 'kit') {
    if (p.team || p.kit) return
    p.kit = true
  } else {
    if (p.weapon === key) return
    equip(p, key)
  }
  p.points -= price
  emit(s, 'interact', p, p.id)
}
export function strikeWait(s: Match, inputs: Input[]) {
  if (s.phase === 'break') {
    if (!s.time) {
      s.round++
      supply(s)
    }
    return true
  }
  if (s.phase !== 'supply') return false
  for (const p of s.players) {
    if (p.id >= s.humans) {
      if (s.time > 4.98) {
        buy(s, p, 'armor')
        buy(s, p, p.points >= 2900 ? 'AR' : 'SG')
        buy(s, p, 'kit')
      }
      continue
    }
    const i = inputs[p.id]
    if (!p.swapLock && i) {
      if (i.buy) buy(s, p, i.buy)
      else if (i.interact) buy(s, p, 'armor')
      else if (i.swap) {
        const cycle = [...ladder, ...ladder].slice(ladder.indexOf(p.weapon) + 1)
        const choice = cycle.find((w) => w !== p.weapon && p.points >= prices[w])
        if (choice) buy(s, p, choice)
      }
    }
    p.swapLock = Boolean(i?.swap || i?.interact || i?.buy)
  }
  if (!s.time) {
    s.phase = 'live'
    s.time = 105
  }
  return true
}

function roundEnd(s: Match, team: number) {
  s.scores[team]++
  s.phase = 'break'
  s.time = 4.2
  for (const p of s.players) {
    p.points = Math.min(16000, p.points + (p.team === team ? 3250 : 1400))
    p.interacting = 0
    p.vx = p.vz = 0
  }
  emit(s, 'score', s.cube, -1, team)
  if (s.scores[team] >= s.target) finish(s, team)
}

export function objective(s: Match, p: Player, i: Input) {
  if (p.team === 1 && s.phase === 'live' && s.cube.owner === -1 && dist(p, s.cube) < 1.8) {
    s.cube.owner = p.id
    emit(s, 'pickup', p, p.id)
  }
  const deploy =
    s.phase === 'live' && s.cube.owner === p.id && s.sites.some((site) => dist(site, p) < 3.2)
  const recover = s.phase === 'planted' && p.team === 0 && dist(p, s.cube) < 2.25
  if (!i.interact || (!deploy && !recover)) {
    p.interacting = 0
    return false
  }
  p.vx = p.vz = 0
  p.interacting += dt
  if (p.interacting + 1e-7 >= (deploy ? 3.2 : p.kit ? 2.5 : 5)) {
    p.interacting = 0
    emit(s, 'interact', p, p.id)
    if (deploy) {
      s.phase = 'planted'
      s.time = 40
      Object.assign(s.cube, { owner: -1, x: p.x, z: p.z })
      p.points += 300
    } else roundEnd(s, 0)
  }
  return true
}
export function strikeScore(s: Match) {
  if (s.phase === 'break') return
  const holder = s.players[s.cube.owner]
  if (holder) {
    s.cube.x = holder.x
    s.cube.z = holder.z
  }
  if (!s.players.some((p) => p.hp > 0 && !p.team)) return roundEnd(s, 1)
  if (s.phase === 'planted') {
    if (!s.time) roundEnd(s, 1)
  } else if (!s.time || !s.players.some((p) => p.hp > 0 && p.team)) roundEnd(s, 0)
}
