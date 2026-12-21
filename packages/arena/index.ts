import type * as T from 'three'
import type { MuzzleLights } from '../rendering/lighting'
import { isCoin } from '../simulation/coin'
import { isKino } from '../simulation/kino'
import type { Match } from '../simulation/types'
import { coinScene } from './coin'
import { kinoScene } from './kino'

/** Arena owns its static meshes and streamed textures. Match view owns actors and stations. */
export function createArena(scene: T.Scene, s: Match, quality = 2, lights?: MuzzleLights) {
  if (isCoin(s)) return coinScene(scene, s, quality, lights)
  if (isKino(s)) return kinoScene(scene, s, quality, lights)
  throw new RangeError('Unsupported Zombies map: ' + String(s.map))
}
