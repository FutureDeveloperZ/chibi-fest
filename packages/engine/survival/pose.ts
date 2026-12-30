import type { Character } from '../../characters'
import { primaryStats, type Survival, type Survivor, weaponLevel } from '../../simulation/survival'

/** Independent presentation state for each local or remote survivor. */
export function createSurvivorPose(actor: Character) {
  let yaw = 0
  let posture = ''
  const stride = { yaw: 0, rate: 1 }
  let retreat = false
  return (s: Survival, h: Survivor, dt: number, lead: number) => {
    const speed = Math.hypot(h.vx, h.vz)
    const age = (s.tick - h.firedAt) / 60 + lead
    const primaryLevel = Math.max(1, weaponLevel(s, 'primary', h.slot))
    const hold = Math.max(0.55, primaryStats(h.fire, primaryLevel).interval + 0.16)
    const active = !h.downed && (s.phase === 'live' || s.phase === 'levelup')
    const firing = active && age < hold
    const moving = !h.downed && speed > 0.9
    const travel = Math.atan2(h.vx, h.vz)
    const wanted = firing ? Math.atan2(h.aimX, h.aimZ) : moving ? travel : yaw
    const delta = Math.atan2(Math.sin(wanted - yaw), Math.cos(wanted - yaw))
    yaw += delta * (1 - Math.exp(-dt * 16))
    const next =
      s.phase === 'lost' || h.downed
        ? 'death'
        : s.phase === 'won'
          ? 'talk_2'
          : moving
            ? 'run'
            : firing
              ? 'shot'
              : 'idle'
    if (posture !== next) {
      posture = next
      actor.play(posture, posture === 'run' || posture === 'shot' ? 'forward' : 'clip')
    }
    // Reverse the stride for backpedalling. A small dead band prevents toggling
    // direction as a target crosses the perpendicular during a strafe.
    const relative = travel - yaw
    retreat = moving && firing && Math.cos(relative) < (retreat ? 0.12 : -0.12)
    const direction = relative + (retreat ? Math.PI : 0)
    stride.yaw =
      moving && firing
        ? Math.max(
            -Math.PI / 3,
            Math.min(Math.PI / 3, Math.atan2(Math.sin(direction), Math.cos(direction))),
          )
        : 0
    stride.rate = (retreat ? -1 : 1) * Math.max(0.7, speed / 5)
    actor.root.position.set(h.x + h.vx * lead, 0, h.z + h.vz * lead)
    actor.root.rotation.y = yaw
    // Share the shot clock across run and stand so stopping mid-burst never drops aim.
    actor.update(
      dt,
      active ? age : Infinity,
      firing ? 0 : undefined,
      undefined,
      undefined,
      hold,
      posture === 'run' ? stride : undefined,
    )
  }
}
