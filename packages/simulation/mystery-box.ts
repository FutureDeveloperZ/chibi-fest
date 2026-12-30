import { duelWeaponNames } from './duel.ts'
import { ammoMultiplier, giveWeapon, stats } from './roster.ts'
import { emit, type Match, type Player, random, type Station, type Weapon } from './types.ts'

/** Ticks for the roll, the time to take the result and the lid. Uses count before the box moves. */
export const mysteryBox = { roll: 240, take: 600, close: 45, moves: 5 } as const

const order = ['HG', 'MG', 'AR', 'BLADE', 'SG', 'SMG', 'SR', 'RL'] as const satisfies readonly Weapon[]
/** Weapons shown before the roll lands. The last is the result. */
export const boxFaces = 27
/** The wonder weapon lands about once in ten rolls against a usual pool of six guns. */
const weight = (w: Weapon) => (w === 'BLADE' ? 2 : 3)

const smoothstep = (v: number, lo: number, hi: number) => {
  const k = Math.min(1, Math.max(0, (v - lo) / (hi - lo)))
  return k * k * (3 - 2 * k)
}

type Phase = 'idle' | 'rolling' | 'ready' | 'closing'
export function boxPhase(q: Station, tick: number): Phase {
  if (q.roll) return tick - (q.openedAt ?? 0) < mysteryBox.roll ? 'rolling' : 'ready'
  return (q.cooldownUntil ?? 0) > tick ? 'closing' : 'idle'
}

/** Weapons passed so far: quick at first, then slowing until the result lands. */
export function boxStep(elapsed: number) {
  const k = Math.min(1, Math.max(0, elapsed / mysteryBox.roll))
  return Math.floor(boxFaces * (1 - (1 - k) ** 1.7))
}

/** Weapon to draw above the box. Neighbouring faces always differ and the last is the result. */
export function boxFace(q: Station, tick: number): Weapon | undefined {
  if (!q.roll) return
  const left = boxFaces - boxStep(tick - (q.openedAt ?? 0))
  const at = order.indexOf(q.roll.weapon) - left
  return order[((at % order.length) + order.length) % order.length]
}

/** 0 inside the box, 1 fully risen. The result sinks back while it waits to be taken. */
export function boxRise(q: Station, tick: number) {
  const elapsed = tick - (q.openedAt ?? 0)
  if (elapsed < mysteryBox.roll) return smoothstep(elapsed, 6, 130)
  return 1 - 0.85 * Math.min(1, (elapsed - mysteryBox.roll) / mysteryBox.take)
}

/** 0 shut, 1 open. */
export function boxLid(q: Station, tick: number) {
  if (q.roll) return smoothstep(tick - (q.openedAt ?? 0), 0, 18)
  return smoothstep((q.cooldownUntil ?? 0) - tick, 0, mysteryBox.close)
}

export function boxPrompt(q: Station, p: Player, tick: number) {
  switch (boxPhase(q, tick)) {
    case 'rolling':
      return { label: 'Mystery Box rolling', locked: true }
    case 'closing':
      return { label: 'Mystery Box closing', locked: true }
    case 'ready':
      return q.roll!.owner === p.id
        ? { label: 'Take ' + duelWeaponNames[q.roll!.weapon], locked: false }
        : { label: 'Waiting for the buyer', locked: true }
    default:
      return { label: q.name!, locked: false }
  }
}

function close(s: Match, q: Station) {
  q.roll = undefined
  q.cooldownUntil = s.tick + mysteryBox.close
}

const slots = (p: Player) => [p, p.holster, p.third]

export function useBox(s: Match, p: Player, q: Station) {
  const phase = boxPhase(q, s.tick)
  if (phase === 'idle') {
    if (p.points < q.cost) return
    const pool = order.filter((w) => !slots(p).some((slot) => slot?.weapon === w))
    let pick = random(s) * pool.reduce((sum, w) => sum + weight(w), 0)
    const weapon = pool.find((w) => (pick -= weight(w)) < 0) ?? pool[pool.length - 1]
    p.points -= q.cost
    q.roll = { owner: p.id, weapon }
    q.openedAt = s.tick
    q.cooldownUntil = undefined
    q.uses = (q.uses ?? 0) + 1
    emit(s, 'interact', q, p.id).cue = 'box'
    return
  }
  if (phase !== 'ready' || q.roll!.owner !== p.id) return
  const { weapon } = q.roll!
  // The buyer can pick the same gun off a wall while the box rolls.
  const owned = slots(p).find((slot) => slot?.weapon === weapon)
  if (owned) owned.reserve = Math.ceil(stats[weapon].ammo * ammoMultiplier(owned.upgraded)) * 5
  else giveWeapon(p, weapon)
  close(s, q)
  emit(s, 'interact', q, p.id, -1, 'Mystery Box • ' + duelWeaponNames[weapon])
}

/** Shut boxes nobody claimed, then move a worn-out theater box once its lid is down. */
export function tickBoxes(s: Match) {
  for (const q of s.stations) {
    if (q.device !== 'box' || q.open) continue
    if (q.roll) {
      if (s.tick - (q.openedAt ?? 0) >= mysteryBox.roll + mysteryBox.take) close(s, q)
    } else if (q.cooldownUntil && q.cooldownUntil <= s.tick) {
      q.cooldownUntil = undefined
      const others = s.stations.filter((a) => a.device === 'box' && a.open)
      if (!others.length || (q.uses ?? 0) < mysteryBox.moves) continue
      others[Math.floor(random(s) * others.length)].open = false
      q.open = true
      q.uses = 0
      emit(s, 'interact', q, -1, -1, 'Mystery Box moved')
    }
  }
}
