import { rescue } from './revive.ts'
import { clamp, slide } from './arena.ts'
import { stats } from './roster.ts'
import { dt, emit, type Match, type Player, type Input } from './types.ts'

export const movement = { acceleration: 39, brake: 60, reverse: 72, run: 5.6, sprint: 9.6 }
const axis = (v: number) => (Number.isFinite(v) ? clamp(v, -1, 1) : 0)

function endurance(
  s: Match,
  p: Player,
  input: Input,
  moving: boolean,
  seconds: number,
  predict: boolean,
) {
  const running = Boolean(
    !p.downed && input.dash &&
    moving &&
    !p.ads &&
    !p.crouching &&
    !input.fire &&
    !input.reload &&
    !p.reload &&
    !p.exhausted,
  )
  if (running) {
    if (!predict && !p.sprinting) emit(s, 'dash', p, p.id)
    p.stamina = Math.max(0, p.stamina - (p.perks?.includes('Stamin-Up') ? 11 : 22) * seconds)
    p.rest = 1.25
    if (!p.stamina) p.exhausted = true
  } else {
    p.rest = Math.max(0, p.rest - seconds)
    if (!p.rest) p.stamina = Math.min(100, p.stamina + 16 * seconds)
    if (p.stamina >= 25) p.exhausted = false
  }
  p.sprinting = running && !p.exhausted
  return p.sprinting
}

/** Fixed-tick arcade movement. Actors slide separately on each axis, never through a wall. */
export function move(s: Match, p: Player, i: Input, previewSeconds?: number) {
  // A client can replay partial ticks on a private actor. Never emit events
  // into a snapshot or change the authoritative simulation's fixed timestep.
  const predict = previewSeconds !== undefined
  const seconds = previewSeconds ?? dt
  const firstPerson = s.mode === 'royale' || s.mode === 'zombies' || s.mode === 'strike'
  const pitch = i.pitch ?? 0
  p.pitch = firstPerson && Number.isFinite(pitch) ? clamp(pitch, -1.4, 1.4) : 0
  p.ads = firstPerson && Boolean(i.ads) && p.maxAmmo > 0 && !p.reload && !i.reload
  p.crouching = firstPerson && Boolean(p.downed || i.crouch)
  const ax = axis(i.aimX),
    az = axis(i.aimZ),
    aim = Math.hypot(ax, az)
  if (aim > 0.001) {
    p.aimX = ax / aim
    p.aimZ = az / aim
  }
  let x = axis(i.x),
    z = axis(i.z)
  const len = Math.hypot(x, z)
  x /= Math.max(len, 1)
  z /= Math.max(len, 1)
  const longRun = s.mode === 'royale' || s.mode === 'zombies'
  if (s.mode === 'strike') {
    strikeMove(s, p, i, x, z, seconds, predict)
    return
  }
  if (longRun) endurance(s, p, i, len > 0.05, seconds, predict)
  else if (i.dash && !p.dash) {
    p.dashTicks = 10
    p.dash = s.mode === 'instagib' ? 1.8 : 3
    p.dashX = len > 0.05 ? x : p.aimX
    p.dashZ = len > 0.05 ? z : p.aimZ
    if (!predict) emit(s, 'dash', p, p.id)
  }
  let speed =
    movement.run *
    stats[p.weapon].move *
    (p.active && p.role === 0 ? 1.22 : 1) *
    (p.slow ? 0.72 : 1) *
    (p.overclock ? 1.18 : 1) *
    (s.chains[p.team].active ? 1.14 : 1)
  if (p.sprinting) speed = s.mode === 'royale' ? 16 : movement.sprint
  if (p.perks?.includes('Stamin-Up')) speed *= 1.08
  if (p.ads && !p.downed) speed *= 0.62
  if (p.downed) speed *= rescue.crawlScale
  else if (p.crouching) speed *= 0.56
  if (p.id >= s.humans) speed *= 0.75 + 0.06 * s.difficulty
  if (p.dashTicks) {
    x = p.dashX
    z = p.dashZ
    speed = 16.8
    p.dashTicks = Math.max(0, p.dashTicks - (predict ? seconds / dt : 1))
  }
  const beforeX = p.x,
    beforeZ = p.z
  if (s.mode === 'zombies') {
    const rate =
      len < 0.01 ? movement.brake : p.vx * x + p.vz * z < 0 ? movement.reverse : movement.acceleration
    const blend = 1 - Math.exp(-rate * seconds)
    const vx = p.vx + (x * speed - p.vx) * blend
    const vz = p.vz + (z * speed - p.vz) * blend
    slide(s, p, Math.abs(vx) < 0.001 ? 0 : vx * seconds, Math.abs(vz) < 0.001 ? 0 : vz * seconds)
  } else slide(s, p, x * speed * seconds, z * speed * seconds)
  p.vx = (p.x - beforeX) / seconds
  p.vz = (p.z - beforeZ) / seconds
}

const mobility = { HG: 0.89, AR: 0.89, SG: 0.9, MG: 0.82, SMG: 0.96, SR: 0.79, RL: 0.82 }
/** Air steering softens while airborne. A held jump cannot repeatedly trigger on landing. */
function strikeMove(
  s: Match,
  p: Player,
  i: Input,
  x: number,
  z: number,
  seconds: number,
  predict: boolean,
) {
  p.crouching = Boolean(i.crouch)
  p.walking = Boolean(i.walk && !p.crouching)
  const speed =
    6.4 * mobility[p.weapon] * (p.ads ? 0.62 : 1) * (p.crouching ? 0.56 : p.walking ? 0.58 : 1)
  if (i.dash && !p.jumpHeld && !p.jumpHeight) {
    p.jumpVelocity = 5.8
    if (!predict) emit(s, 'dash', p, p.id)
  }
  p.jumpHeld = Boolean(i.dash)
  const acceleration = p.jumpHeight ? 5 : 18
  const gain = 1 - Math.exp(-acceleration * seconds)
  const vx = p.vx + (x * speed - p.vx) * gain
  const vz = p.vz + (z * speed - p.vz) * gain
  if (p.jumpVelocity || p.jumpHeight) {
    p.jumpHeight = Math.max(0, p.jumpHeight + p.jumpVelocity * seconds - 0.5 * 16.5 * seconds * seconds)
    p.jumpVelocity = p.jumpHeight ? p.jumpVelocity - 16.5 * seconds : 0
  }
  const beforeX = p.x,
    beforeZ = p.z
  slide(s, p, vx * seconds, vz * seconds)
  p.vx = (p.x - beforeX) / seconds
  p.vz = (p.z - beforeZ) / seconds
}
