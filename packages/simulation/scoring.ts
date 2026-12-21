import type { Match, Player } from './types.ts'

/** Count actual damage to health and shield. */
export function recordHit(_s: Match, source: Player, _victim: Player, dealt: number) {
  source.damageDealt += dealt
}

export function elimination(s: Match, victim: Player, source?: Player) {
  victim.streak = victim.multiKill = victim.multiUntil = 0
  victim.jumpHeight = victim.jumpVelocity = victim.interacting = 0
  victim.walking = victim.crouching = victim.sprinting = victim.ads = false
  victim.contributors = {}
  if (!source) return
  source.kills++
  source.streak++
  source.bestStreak = Math.max(source.bestStreak, source.streak)
  source.multiKill++
  source.multiUntil = s.tick + 270
  if (source.multiKill === 2) return 'Double KO!'
  if (source.multiKill === 3) return 'Triple KO!'
  if (source.multiKill >= 4 || source.streak === 5) return 'Rampage!'
}
