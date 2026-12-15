import type { Pickup } from './types.ts'

/** Ordered reward cycle for all zombie maps. Labels appear only after collection. */
export const dropKinds = ['ammo', 'double', 'purge', 'repair'] as const satisfies readonly Pickup['kind'][]
export type DropKind = typeof dropKinds[number]
export const dropNames:Record<DropKind,string> = {
  ammo:'Max ammo',
  double:'Double points',
  purge:'Purge',
  repair:'Barriers repaired',
}
export function isDrop(kind:Pickup['kind']):kind is DropKind {
  return Object.hasOwn(dropNames,kind)
}
