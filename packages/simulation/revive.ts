import { riding } from './lift.ts'
import { emit, type Match, type Player } from './types.ts'

export const rescue = {
  bleedSeconds: 30,
  range: 1.5,
  crawlScale: 0.2,
  eye: 0.52,
  holdTicks: 240,
  quickTicks: 120,
  protection: 2,
}

export function reviveTime(p: Player) {
  return p.perks?.includes('Quick Revive') ? rescue.quickTicks : rescue.holdTicks
}

export function reviveTarget(s: Match, p: Player) {
  if (s.humans < 2 || p.team || p.hp <= 0 || p.downed || p.boothUntil || riding(s, p.id)) return
  let closest: Player | undefined
  let range = rescue.range
  for (let slot = 0; slot < s.humans; slot++) {
    const teammate = s.players[slot]
    if (!teammate.downed || teammate.boothUntil || riding(s, slot)) continue
    const distance = Math.hypot(p.x - teammate.x, p.z - teammate.z, p.deck - teammate.deck)
    if (distance > range || (closest && distance === range)) continue
    closest = teammate
    range = distance
  }
  return closest
}

export function clearRevive(p: Player) {
  p.reviveTarget = -1
  p.reviveTicks = 0
}

export function revive(s: Match, p: Player, target?: Player) {
  if (!target) return clearRevive(p)
  if (p.reviveTarget !== target.id) p.reviveTicks = 0
  p.reviveTarget = target.id
  p.swapLock = true
  p.interacting = 0
  if (++p.reviveTicks < reviveTime(p)) return
  Object.assign(target, {
    downed: 0,
    hp: 100,
    protection: rescue.protection,
    crouching: false,
    vx: 0,
    vz: 0,
  })
  clearRevive(p)
  emit(s, 'interact', target, p.id, target.id, 'Teammate revived')
}
