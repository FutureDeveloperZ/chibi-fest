import type { Input, Player } from '../simulation/types'

export function interruptsEmote(input: Input) {
  return (
    Math.hypot(input.x, input.z) > 0.01 ||
    Boolean(
      input.fire ||
        input.dash ||
        input.reload ||
        input.bash ||
        input.grenade ||
        input.skill ||
        input.interact ||
        input.swap ||
        input.ads ||
        input.crouch,
    )
  )
}

export function canEmote(player: Player) {
  return (
    player.hp > 0 &&
    !player.downed &&
    !player.reviveTicks &&
    !player.height &&
    !player.jumpHeight &&
    !player.interacting &&
    Math.hypot(player.vx, player.vz) <= 0.15
  )
}
