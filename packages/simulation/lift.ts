import {isCoin} from './coin.ts'
import { emit, type Match, type Player, type Station, type Lift } from './types.ts'
import { floorBand, floorName, floorUnlocked, liftAvailable } from './airfield.ts'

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

export function dispatch(s: Match, p: Player, q: Station) {
  const lift = s.lift
  if (!lift || lift.trip || s.tick < lift.readyAt || q.destination === undefined) return
  if (!liftAvailable(s)) {
    emit(s, 'interact', p, p.id, -1, 'Unlock Rooftop or Basement first')
    return
  }
  lift.unlocked = true
  if (!floorUnlocked(s, q.destination)) {
    emit(s, 'interact', p, p.id, -1, 'Unlock ' + floorName(q.destination) + ' first')
    return
  }
  const from = floorBand(p.deck)
  const riders = s.players
    .filter(
      (o) =>
        !o.team &&
        o.hp &&
        floorBand(o.deck) === from &&
        (o === p || (o.x >= -17 && o.x <= -14.5 && Math.abs(o.z) < 1.94)),
    )
    .map(({ id, x, z }) => ({ id, x, z }))
  lift.trip = { start: s.tick, from, to: q.destination, riders }
  lift.readyAt = s.tick + 120 * 60
  emit(s, 'interact', p, p.id, -1, 'Departing for ' + floorName(q.destination))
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
    const x = -19.67 + row * 1.33,
      z = trip.riders.length === 1 ? 0 : col ? 0.77 : -0.77
    // Riders wait on the landing while the empty cabin answers the call.
    p.deck = pose.board ? pose.height : trip.from
    if(isCoin(s)){
      const seat=trip.riders.length===1?0:col?.72:-.72
      p.x=mix(r.x,seat,pose.board)
      p.z=mix(mix(r.z,-38.25+row*1.14,pose.board),-34.5+1.2*row,pose.exit)
      p.vx=p.vz=p.interacting=0;p.sprinting=p.ads=false;p.protection=1
      continue
    }
    p.x = mix(mix(r.x, x, pose.board), -15.75 + 1.2 * row, pose.exit)
    p.z = mix(r.z, z, pose.board)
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
