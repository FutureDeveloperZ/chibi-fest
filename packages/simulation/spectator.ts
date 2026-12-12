import type { Match, Player } from './types.ts'

/**
 * Select a camera subject locally. Follow surviving teammates first, then
 * surviving opponents only when no teammates remain. No gameplay mutation.
 */
export function spectatorTarget(s: Match, slot: number, currentId: number, direction = 0): Player {
  const self = s.players[slot] ?? s.players[0]
  if (self.hp > 0) return self
  const friends = s.players.filter((p) => p.hp > 0 && p.team === self.team)
  const candidates = friends.length ? friends : s.players.filter((p) => p.hp > 0)
  if (!candidates.length) return self
  const current = candidates.findIndex((p) => p.id === currentId)
  if (current < 0) return direction < 0 ? candidates[candidates.length - 1] : candidates[0]
  return candidates[(current + Math.sign(direction) + candidates.length) % candidates.length]
}
