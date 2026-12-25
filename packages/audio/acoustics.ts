import { coinLocation } from '../simulation/coin'
import { inPassage, rooms } from '../simulation/kino'
import type { Point } from '../simulation/types'

// The return contains only recorded reflections. Delay is measured from the muzzle attack.
export const acoustics = {
  outdoor: { delay: 0, level: 0, rate: 1, tail: 0.22 },
  small: { delay: 0.035, level: 0.065, rate: 1.65, tail: 0.6 },
  room: { delay: 0.06, level: 0.12, rate: 1.28, tail: 1 },
  wide: { delay: 0.125, level: 0.23, rate: 0.93, tail: 1 },
  tunnel: { delay: 0.055, level: 0.36, rate: 0.83, tail: 1 },
}
export type GunRoom = keyof typeof acoustics

export const roomTypes: Record<string, GunRoom> = {
  'Projector Booth': 'small',
  Lobby: 'wide',
  Auditorium: 'wide',
  Stage: 'wide',
  'Lower Hall': 'room',
  'Upper Hall': 'room',
  Alley: 'outdoor',
  Foyer: 'room',
  'Back Room': 'small',
  'Dressing Room': 'small',

  Marquee: 'wide',
  'Valet Garage': 'wide',
  'Night Market': 'room',
  'Red Carpet': 'wide',
  'Golden Sun': 'wide',
  'Grand Stair': 'wide',
  'Bunny Bar': 'room',
  Arcade: 'room',
  Aquarium: 'room',
  'Sports Book': 'room',
  'Jazz Club': 'room',
  'High Roller': 'room',
  Cashier: 'small',
  'Tetra Hall': 'wide',
  'Pit Office': 'small',
  'Loading Bay': 'wide',
  'Armored Dock': 'wide',
  Substation: 'room',
  'Coolant Tanks': 'wide',
  'Token Mill': 'wide',
  Sorting: 'room',
  'Bullion Hall': 'wide',
  'Lift Pit': 'tunnel',
  'Counting Ring': 'tunnel',
  'Black Vault': 'room',
  'Crystal Bar': 'room',
  'Suite 777': 'small',
  'Moon Stage': 'wide',
  'Mirror Maze': 'small',
  'Roof Garden': 'outdoor',
  'Pool Terrace': 'outdoor',
  'Prize Pavilion': 'room',
}

export function gunRoom(map: number, p: Point): GunRoom {
  if (map === 2) {
    const x = Math.abs(p.x)
    // The enclosed basement flights share x/z with both the Sky Club and lower landings.
    if (
      x >= 28 &&
      x <= 32 &&
      p.z >= 12 &&
      p.z <= 21 &&
      (p.deck ?? 0) <= 0 &&
      Math.abs((p.deck ?? 0) - ((p.z - 21) * 2) / 3) < 0.5
    )
      return 'tunnel'
    return roomTypes[coinLocation(p)] ?? 'room'
  }
  if (map === 1) {
    if (inPassage(p)) return 'tunnel'
    const room = rooms.find((r) => Math.abs(p.x - r.x) <= r.w / 2 && Math.abs(p.z - r.z) <= r.d / 2)
    if (room) return roomTypes[room.name] ?? 'room'
  }
  if (map === 0) {
    if (Math.abs(p.x) <= 10.5 && p.z >= -8.0 && p.z <= -4.2) return 'wide'
    return 'outdoor'
  }
  return 'room'
}
