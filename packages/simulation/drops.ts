import { dist } from './arena.ts'
import { ammoMultiplier, stats } from './roster.ts'
import { dt, emit, type Match, type Pickup } from './types.ts'

/** Ordered reward cycle for all zombie maps. Labels appear only after collection. */
export const dropKinds = ['ammo', 'double', 'purge', 'repair'] as const
export type DropKind = (typeof dropKinds)[number]
export const dropNames: Record<DropKind, string> = {
  ammo: 'Max ammo',
  double: 'Double points',
  purge: 'Purge',
  repair: 'Barriers repaired',
}
export function isDrop(kind: Pickup['kind']): kind is DropKind {
  return Object.hasOwn(dropNames, kind)
}

export function pickups(s: Match) {
  for (const item of s.pickups) {
    if (item.cd) {
      item.cd = Math.max(0, item.cd - dt)
      continue
    }
    for (const p of s.players) {
      if (
        Math.abs(p.deck - (item.deck ?? 0)) > 0.6 ||
        p.hp <= 0 ||
        p.downed ||
        p.team ||
        dist(item, p) > 1.05
      )
        continue
      switch (item.kind) {
        case 'ammo':
          for (const ally of s.players) {
            if (ally.team) continue
            ally.reserve = ally.maxAmmo * 5
            if (ally.third)
              ally.third.reserve =
                Math.ceil(stats[ally.third.weapon].ammo * ammoMultiplier(ally.third.upgraded)) * 5
            if (ally.holster)
              ally.holster.reserve =
                Math.ceil(stats[ally.holster.weapon].ammo * ammoMultiplier(ally.holster.upgraded)) * 5
          }
          item.cd = 1
          break
        case 'double':
          s.double = 25
          item.cd = 1
          break
        case 'purge':
          s.purge = 18
          item.cd = 1
          break
        case 'repair':
          for (const q of s.stations) if (q.kind === 'window') q.boards = 4
          item.cd = 1
          break
      }
      const event = emit(s, 'pickup', item, p.id)
      event.cue = item.kind
      event.message = dropNames[item.kind]
      break
    }
  }
  s.pickups = s.pickups.filter((item) => !item.cd)
}
