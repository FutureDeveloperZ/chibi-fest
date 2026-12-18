import { emit, type Match, type Lift } from './types.ts'

export const riding = (s: Match, id: number) => s.lift?.trip?.riders.some((r) => r.id === id) ?? false
const ease = (n: number) => {
  const t = Math.max(0, Math.min(1, n))
  return t * t * (3 - 2 * t)
}
const mix = (a: number, b: number, k: number) => a + (b - a) * k
const end = 416

/** Both the Blender cabin and the server use this timeline, including empty calls. */
export function liftPose(lift: Lift, tick: number) {
  const trip = lift.trip
  if (!trip) return { height: lift.parked, door: 0, stop: lift.parked, board: 0, exit: 0 }
  const t = tick - trip.start
  const arrive = ease(t / 80),
    ascend = ease((t - 168) / 160)
  return {
    height: mix(mix(lift.parked, trip.from, arrive), trip.to, ascend),
    door: ease((t - 80) / 20) - ease((t - 148) / 20) + ease((t - 328) / 20) - ease((t - 396) / 20),
    stop: t < 248 ? trip.from : trip.to,
    board: ease((t - 100) / 48),
    exit: ease((t - 348) / 48),
  }
}

export function advanceLift(s: Match) {
  const lift = s.lift
  if (!lift?.trip) return
  const trip = lift.trip
  const pose = liftPose(lift, s.tick)
  for (const [i, r] of trip.riders.entries()) {
    const p = s.players[r.id]
    const col = i % 2,
      row = Math.floor(i / 2)
    // Riders wait on the landing while the empty cabin answers the call.
    p.deck = pose.board ? pose.height : trip.from
    const seat = trip.riders.length === 1 ? 0 : col ? 0.72 : -0.72
    p.x = mix(r.x, seat, pose.board)
    p.z = mix(mix(r.z, -38.25 + row * 1.14, pose.board), -34.5 + 1.2 * row, pose.exit)
    p.vx = p.vz = p.interacting = 0
    p.sprinting = p.ads = false
    p.protection = 1
  }
  const elapsed = s.tick - trip.start
  if (elapsed === 168 || elapsed === 328) {
    const lead = s.players[trip.riders[0].id]
    emit(s, elapsed === 168 ? 'liftMove' : 'liftArrive', lead, lead.id)
  }
  if (elapsed >= end) {
    lift.parked = trip.to
    delete lift.trip
  }
}
