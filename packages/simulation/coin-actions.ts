import { slide } from './arena.ts'
import { coinFloor, gateLabel, traps } from './coin.ts'
import { damage } from './combat.ts'
import { emit, type Match, type Player, type Point, type Station } from './types.ts'

export const chips = (s: Match) => s.stations.filter((q) => q.device === 'chip' && q.open).length
const finale = (s: Match) => s.stations.find((q) => q.device === 'encore')!
export function coinGuide(s: Match) {
  const last = finale(s)
  if (last.open) return 'Jackpot! Both gates to Prize Pavilion are open. Pack-a-Punch costs 5,000.'
  if (last.uses) return 'Survive the encore • clear round ' + last.uses + ' to open Prize Pavilion.'
  const missing = s.stations.find((q) => q.device === 'chip' && !q.open)
  const next =
    missing?.name === 'Silver chip'
      ? 'Follow Red Carpet up the middle stairs for silver.'
      : !s.lift?.unlocked
        ? 'Take stairs C or D down and restore power in Substation.'
        : missing?.name === 'Black chip'
          ? 'Enter the Black Vault from the north of Counting Ring.'
          : missing
            ? 'Go through the Arcade or take the lift to Suite 777 for red.'
            : 'Insert the three chips at Moon Stage.'
  return chips(s) + '/3 chips • ' + next
}
export function coinPrompt(s: Match, q: Station, p: Point = s.players[0]) {
  const hint = (label: string, locked = false) => ({ label, locked })
  if (q.lock) return hint(q.lock === 'PWR' ? 'Substation power required' : 'Complete the encore', true)
  if (q.device === 'power') return hint('Restore casino power')
  if (q.device === 'chip') return hint('Take ' + q.name)
  if (q.device === 'encore') {
    if (q.uses) return hint('Encore • clear round ' + q.uses, true)
    return chips(s) < 3
      ? hint('Jackpot • ' + chips(s) + '/3 chips', true)
      : hint('Insert chips • start encore')
  }
  if (q.kind === 'lift') {
    if (!s.lift!.unlocked) return hint('Restore substation power', true)
    if (s.tick < s.lift!.readyAt) return hint('Lift in transit', true)
    return hint('Ride to ' + q.name)
  }
  if (q.kind === 'door') return hint('Open ' + gateLabel(q, p))
  if (q.kind === 'bench') return hint('Pack-a-Punch')
  if (q.device === 'trap') {
    if (!s.lift!.unlocked) return hint('Restore substation power', true)
    if (q.until! > s.tick)
      return hint(q.name + ' active · ' + Math.ceil((q.until! - s.tick) / 60) + 's', true)
    if ((q.cooldownUntil ?? 0) > s.tick)
      return hint(q.name + ' cooling · ' + Math.ceil((q.cooldownUntil! - s.tick) / 60) + 's', true)
    return hint(q.name!)
  }
}
function unlock(s: Match, q: Station) {
  q.open = true
  q.openedAt = s.tick
}
export function coinUse(s: Match, p: Player, q: Station) {
  if (q.open || coinPrompt(s, q, p)?.locked || p.points < q.cost) return
  let message = q.name!,
    cue: 'power' | 'link' | 'teleport' | undefined
  if (q.kind === 'door') {
    unlock(s, q)
    message = gateLabel(q, p) + ' open'
    s.cover = s.cover.slice()
  } else if (q.kind === 'lift') {
    const riders = s.players
      .filter((a) => !a.team && a.hp && a.deck === q.deck && a.z < -33.2 && Math.abs(a.x) < 3.5)
      .map(({ id, x, z }) => ({ id, x, z }))
    if (!riders.some((a) => a.id === p.id)) return
    s.lift!.trip = { start: s.tick, from: q.deck!, to: q.destination!, riders }
    s.lift!.readyAt = s.tick + 420
    message = 'Departing for ' + coinFloor(q.destination!)
  } else if (q.device === 'power') {
    unlock(s, q)
    s.lift!.unlocked = true
    for (const a of s.stations) if (a.lock === 'PWR') unlock(s, a)
    s.cover = s.cover.slice()
    message = 'Power restored • lift and traps online'
    cue = 'power'
  } else if (q.device === 'chip') {
    unlock(s, q)
    message += ' • ' + chips(s) + '/3'
    cue = 'link'
  } else if (q.device === 'encore') {
    q.uses = s.round + (s.phase === 'live' ? 1 : 0)
    message = 'Encore • survive round ' + q.uses
    cue = 'teleport'
  } else if (q.device === 'trap') {
    if ((q.until ?? 0) > s.tick || (q.cooldownUntil ?? 0) > s.tick) return
    q.until = s.tick + 60 * traps.find((a) => a[0] === q.name)![4]
    q.cooldownUntil = q.until + 2700
    cue = 'power'
  } else return
  p.points -= q.cost
  emit(s, 'interact', q, p.id, -1, message).cue = cue
}
export const trapLane = (q: Station, tick: number) => Math.floor((q.until! - tick) / 45) % 3
export const spinAngle = (q: Station, tick: number) => ((tick - q.until!) * Math.PI) / 120
export function goldTrain(q: Station, tick: number) {
  const progress = 1 - Math.min(1, Math.max(0, (q.until! - tick) / (9 * 60)))
  return { x: 24 + progress * 9, z: -26 + progress * 10 }
}
export function trapTarget(s: Match, p: Player) {
  for (const q of s.stations) {
    if (q.device !== 'trap' || !(q.until! > s.tick) || q.deck !== p.deck) continue
    const d = Math.hypot(q.x - p.x, q.z - p.z)
    switch (q.name) {
      case 'Last Call':
      case 'Double Bluff':
        if (d < 16) return q
        break
      case 'All In':
        if (d < 9 && p.z < -10) return 'stun'
        break
      case 'Wild Reels':
        if (p.x > 10 && p.x < 28 && Math.abs(p.z + 12 - trapLane(q, s.tick) * 4) < 2) return 'stun'
        break
      case 'Cold Snap':
        if (p.x < -24 && p.z < 8 && p.z > -20) return 'stun'
        break
      case 'Curtain Call':
        if (Math.abs(p.x) < 5.5 && Math.abs(p.z + 23.75) < 1.5) return 'stun'
        break
    }
  }
}
export function coinTick(s: Match) {
  const last = finale(s)
  if (last.uses && !last.open && s.round > last.uses) {
    unlock(s, last)
    for (const q of s.stations) if (q.lock === 'WIN') unlock(s, q)
    s.cover = s.cover.slice()
    emit(s, 'score', last, 0, -1, 'JACKPOT • Prize Pavilion open').cue = 'teleport'
  }
  for (const q of s.stations) {
    if (q.device !== 'trap' || !(q.until! > s.tick)) continue
    const a = spinAngle(q, s.tick)
    for (const p of s.players) {
      if (!p.team || !p.hp || p.breach >= 0 || Math.abs(p.deck - q.deck!) > 0.5) continue
      const d = Math.hypot(q.x - p.x, q.z - p.z)
      let hit = false
      switch (q.name) {
        case 'Solar Spin':
          hit =
            Math.hypot(p.x, p.z - 3) < 8 && Math.abs(p.x * Math.cos(a) - (p.z - 3) * Math.sin(a)) < 0.65
          break
        case 'Coin Stamp':
          hit = Math.abs(Math.hypot(p.x, p.z) - 13) < 3 && Math.cos(Math.atan2(p.x, p.z) - a) > 0.92
          break
        case 'Glass Encore':
          if (d < 8) p.slow = 6
          hit = d < 3
          break
        case 'Cash Back':
          if (p.x > 25 && p.z > -12 && p.z < 8) slide(s, p, 0, -0.09)
          break
        case 'Tidal Wave':
          if (p.x > 24 && p.z > 16 && p.z < 33) slide(s, p, -0.045, 0.08)
          break
        case 'Gold Rush': {
          const train = goldTrain(q, s.tick)
          hit = Math.hypot(p.x - train.x, p.z - train.z) < 3.8
          break
        }
      }
      if (hit) damage(s, p, p.hp + p.shield)
    }
  }
}
