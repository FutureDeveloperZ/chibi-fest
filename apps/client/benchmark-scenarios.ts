import { defaults, type Profile } from '../../packages/progression'
import { createMatch, step, rules, type Input, type Mode } from '../../packages/simulation'
import { slide } from '../../packages/simulation/arena'
import type { Point } from '../../packages/simulation/types'
import { zombieMaps } from '../../packages/simulation/maps'
import { activeLimit } from '../../packages/simulation/zombies'

export const seed = 234657
const low = { quality: 1, resolution: 0.68, shadows: false, adaptive: false } as const

// Shared arenas are exercised once in Cube Chase. The other maps have unique geometry.
export const scenarios = [
  ...zombieMaps.map(({ id, name }) => ({ mode: 'zombies' as const, map: id, name })),
  ...(['cube_chase', 'strike', 'royale'] as const).flatMap((mode) =>
    rules[mode].maps.map((name, map) => ({ mode, map, name })),
  ),
]
export type Scenario = { mode: Mode; map: number; name: string }

export function benchmarkProfile(scenario: Scenario): Profile {
  const { mode, map } = scenario
  return { ...defaults, ...low, mode, map, bob: false, shake: false, motion: false }
}

export const neutral: Input = { x: 0, z: 0, aimX: 0, aimZ: -1 }
export function benchmarkState(scenario: Scenario) {
  const { mode, map } = scenario
  const match = createMatch({
    mode,
    map,
    seed,
    humans: 1,
    difficulty: 2,
    characters: [defaults.character],
  })
  const human = match.players[0]
  if (mode === 'zombies') {
    match.round = 10
    match.time = 0
    const limit = activeLimit(1)
    for (let tick = 0; match.players.length <= limit && tick < 3600; tick++) {
      human.protection = 2
      step(match, [neutral])
    }
    if (match.players.length !== limit + 1)
      throw new Error('Round 10 did not reach its active horde limit')
  }
  return match
}

const legX = [0, 1, 0, -1]
const legZ = [-1, 0, 1, 0]

/** A collision-checked walk driven by the simulation tick, independent of crowd pushback. */
export function zombieWalk(match: ReturnType<typeof createMatch>) {
  const { x, z, deck } = match.players[0]
  const position: Point = { x, z, deck }
  let leg = 0
  let remaining = 240
  return () => {
    const beforeX = position.x
    const beforeZ = position.z
    slide(match, position, legX[leg] * 0.04, legZ[leg] * 0.04)
    if (--remaining <= 0 || (position.x === beforeX && position.z === beforeZ)) {
      leg = (leg + 1) % 4
      remaining = 240
    }
    return position
  }
}
