// Stable save and wire IDs. Zero is permanently retired in Zombies only.
export const zombieMaps = [
  { id: 2, name: 'Coin Rush', image: 'coin' },
  { id: 1, name: 'Nino Theater', image: 'nino' },
] as const
export type ZombieMapId = (typeof zombieMaps)[number]['id']
export const defaultZombieMap = 1
export const zombieMapNames: string[] = []
for (const map of zombieMaps) zombieMapNames[map.id] = map.name
export function isZombieMap(id: unknown): id is ZombieMapId {
  return zombieMaps.some((map) => map.id === id)
}
export function zombieMapById(id: number) {
  return zombieMaps.find((map) => map.id === id)
}
