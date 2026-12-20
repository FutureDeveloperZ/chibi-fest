import { dist, spawn } from './arena.ts'
import { equip, ladder, stats } from './roster.ts'
import { dt, emit, finish, type Input, type Match, type Player, type Weapon } from './types.ts'

export const prices: Record<NonNullable<Input['buy']>, number> = {
  armor: 650,
  kit: 400,
  SMG: 1250,
  SG: 1050,
  AR: 2900,
  MG: 3400,
  SR: 4750,
  RL: 3600,
}
/** Purchases are available in the team's home circle during the first 20 seconds. */
export function canBuy(s: Match, p: Player) {
  return (
    s.mode === 'strike' &&
    !s.over &&
    p.hp > 0 &&
    s.buyTime > 0 &&
    (s.phase === 'supply' || s.phase === 'live') &&
    Math.hypot(p.x - (p.team ? 27 : -27), p.z) < 9.5
  )
}
export function supply(s: Match) {
  s.buyTime = 20
  s.roundReason = ''
  s.phase = 'supply'
  s.time = 5
  s.bullets.length = 0
  for (const p of s.players) {
    if (p.holster) p.holster.ammo = stats[p.holster.weapon].ammo
    if (!p.hp) {
      equip(p, 'SMG')
      p.shield = 0
      p.kit = false
      p.holster = null
    }
    Object.assign(p, spawn(s, p), {
      jumpHeight: 0,
      jumpVelocity: 0,
      jumpHeld: false,
      crouching: false,
      walking: false,
      contributors: {},
      multiKill: 0,
      multiUntil: 0,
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
  const carrier =
    s.players.find((p) => p.team === 1 && p.id < s.humans) ?? s.players[1 + 2 * ((s.round - 1) % 3)]
  Object.assign(s.cube, { owner: carrier.id, x: carrier.x, z: carrier.z })
  emit(s, 'round', carrier, carrier.id)
}

function buy(s: Match, p: Player, key: NonNullable<Input['buy']>) {
  if (!canBuy(s, p)) return
  const price = prices[key]
  if (!Number.isFinite(price) || price > p.points) return
  if (key === 'armor') {
    if (p.shield >= 100) return
    p.shield = 100
  } else if (key === 'kit') {
    if (p.team || p.kit) return
    p.kit = true
  } else {
    if (p.weapon === key) return
    if (!p.holster || p.weapon === 'SMG') p.holster = reserve(p)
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
  s.buyTime = s.buyTime <= dt + 1e-9 ? 0 : s.buyTime - dt
  if (s.phase === 'planted' && !s.time) {
    roundEnd(s, 1, 'Core discharged', 3500)
    return true
  }
  if (s.phase === 'live' || s.phase === 'planted') {
    if (!s.time) {
      roundEnd(s, 0, 'Sites held')
      return true
    }
    for (const p of s.players) {
      const i = inputs[p.id]
      if (!p.hp || !i) {
        p.swapLock = false
        continue
      }
      if (!p.swapLock) {
        if (i.buy) buy(s, p, i.buy)
        else if (i.swap && p.holster) {
          const previous = reserve(p),
            next = p.holster
          equip(p, next.weapon)
          p.ammo = next.ammo
          p.holster = previous
          emit(s, 'interact', p, p.id)
        }
      }
      p.swapLock = Boolean(i.buy || i.swap)
    }
    return false
  }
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
        const cycle = [...ladder, ...ladder].slice(ladder.findIndex((w) => w === p.weapon) + 1)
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

function reserve(p: Player) {
  return { ammo: p.ammo, weapon: p.weapon, reserve: p.reserve, upgraded: 0 }
}
function roundEnd(s: Match, team: number, reason: string, prize = 3250) {
  const loser = 1 - team
  s.lossStreaks[team] = Math.max(0, s.lossStreaks[team] - 1)
  s.lossStreaks[loser] = Math.min(4, s.lossStreaks[loser] + 1)
  const compensation =
    1400 + 500 * s.lossStreaks[loser] + (loser === 1 && s.phase === 'planted' ? 800 : 0)
  s.roundReason = reason
  s.buyTime = 0
  s.scores[team]++
  s.phase = 'break'
  s.time = 4.2
  for (const p of s.players) {
    p.points = Math.min(16000, p.points + (p.team === team ? prize : compensation))
    p.interacting = 0
    p.vx = p.vz = 0
  }
  emit(s, 'score', s.cube, -1, team, reason)
  if (s.scores[team] >= s.target) finish(s, team)
}

export function objective(s: Match, p: Player, i: Input) {
  if (p.team === 1 && s.phase === 'live' && s.cube.owner === -1 && dist(p, s.cube) < 1.8) {
    s.cube.owner = p.id
    emit(s, 'pickup', p, p.id)
  }
  const deploy =
    s.phase === 'live' && s.cube.owner === p.id && s.sites.some((site) => dist(site, p) < 3.2)
  const recover = s.phase === 'planted' && p.team === 0 && dist(p, s.cube) < 3
  if (p.jumpHeight || !i.interact || (!deploy && !recover)) {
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
      s.buyTime = 0
      p.points = Math.min(16000, p.points + 300)
    } else {
      p.points = Math.min(16000, p.points + 300)
      roundEnd(s, 0, 'Core recovered', 3500)
    }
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
  const defense = s.players.some((p) => p.hp > 0 && !p.team)
  const offense = s.players.some((p) => p.hp > 0 && p.team)
  if (!defense && !offense)
    return roundEnd(s, s.phase === 'planted' ? 1 : 0, 'Both squads eliminated')
  if (!defense) return roundEnd(s, 1, 'Defense eliminated')
  if (!offense && s.phase !== 'planted') roundEnd(s, 0, 'Attackers eliminated')
}
