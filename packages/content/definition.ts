import type { Weapon, WeaponDefinition } from '../simulation/weapons.ts'
import type { DropKind } from '../simulation/drops.ts'

export type Content = { id: string } & (
  | { kind: 'weapon'; spec: WeaponDefinition }
  | { kind: 'character'; outfit: string; weapon: Weapon; ability: number }
  | { kind: 'ability'; charge: number; duration: number; effect: 'heal' | 'shield' | 'speed' }
  | { kind: 'enemy'; health: number; speed: number; reach: number; damage: number }
  | { kind: 'map'; name: string; floors: number[]; spawn: [number, number, number] }
  | { kind: 'mode'; players: number; seconds: number; target: number }
  | { kind: 'item'; effect: DropKind; duration: number }
)
export function validateContent(entry: Content) {
  if (!/^[a-z][a-z0-9-]{0,47}$/.test(entry.id)) throw Error('Invalid content ID')
  const positive = (...values: number[]) => {
    if (!values.every((v) => Number.isFinite(v) && v > 0))
      throw Error('Expected positive values for ' + entry.id)
  }
  switch (entry.kind) {
    case 'weapon': {
      const w = entry.spec
      positive(
        w.ammo,
        w.reload,
        w.delay,
        w.speed,
        w.range,
        w.damage,
        w.move,
        w.pierce,
        w.pellets,
        w.flash.radius,
        w.flash.duration,
        w.flash.kick,
        ...w.sound,
      )
      if (
        !Number.isInteger(w.flash.color) ||
        w.flash.color < 0 ||
        w.flash.color > 0xffffff ||
        ![w.ammo, w.pierce, w.pellets].every(Number.isInteger) ||
        ![w.spread, w.splash].every((n) => Number.isFinite(n) && n >= 0)
      )
        throw Error('Invalid firing model')
      break
    }
    case 'character':
      if (!entry.outfit || !Number.isInteger(entry.ability) || entry.ability < 0 || entry.ability > 5)
        throw Error('Unknown role')
      break
    case 'ability':
      positive(entry.charge, entry.duration)
      break
    case 'mode':
      positive(entry.players, entry.seconds, entry.target)
      if (!Number.isInteger(entry.players)) throw Error('Invalid player count')
      break
    case 'enemy':
      positive(entry.health, entry.speed, entry.reach, entry.damage)
      break
    case 'map':
      if (
        !entry.name.trim() ||
        new Set(entry.floors).size !== entry.floors.length ||
        !entry.floors.includes(entry.spawn[1]) ||
        ![...entry.spawn, ...entry.floors].every(Number.isFinite)
      )
        throw Error('Invalid map spawn')
      break
    case 'item':
      positive(entry.duration)
      break
    default:
      throw Error('Unsupported content type')
  }
}
