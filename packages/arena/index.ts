import * as T from 'three'
import { versionedAsset } from '../assets/version'
import { graphicsPreset } from '../progression'
import type { MuzzleLights } from '../rendering/lighting'
import { WorldLighting } from '../rendering/world-light'
import { isCoin } from '../simulation/coin'
import { isDuel } from '../simulation/duel'
import { isKino } from '../simulation/kino'
import type { Match } from '../simulation/types'
import { coinScene } from './coin'
import { duelScene } from './duel'
import { kinoScene } from './kino'
import { environmentUrl, halfTextures } from './texture-set'

/** Arena owns static meshes, lighting and streamed textures. Match view owns actors and stations. */
export function createArena(
  scene: T.Scene,
  s: Match,
  quality = 2,
  lights?: MuzzleLights,
  settings = graphicsPreset(quality),
) {
  const outdoor = isDuel(s)
  const build = outdoor ? duelScene : isCoin(s) ? coinScene : isKino(s) ? kinoScene : null
  if (!build) throw new RangeError('Unsupported map: ' + String(s.map))
  const tier = Math.max(1, quality)
  const world = new WorldLighting(scene, outdoor, settings)
  const arena = build(scene, s, tier, lights, world.uniforms)
  world.setGraphics(settings)
  const name = outdoor ? 'dusk-radiance.webp' : 'hall-radiance.webp'
  const sky =
    typeof document === 'undefined'
      ? undefined
      : world.prepare(() =>
          new T.TextureLoader().loadAsync(versionedAsset(environmentUrl(name, halfTextures(tier)))),
        )
  return {
    ready: Promise.all([arena.ready, sky]),
    textureProfile: () => arena.textureProfile(world.uniforms.radianceMap.value),
    setGraphics: (p: typeof settings) => world.setGraphics(p),
    update(t: number, camera: T.Camera, match = s) {
      world.follow(camera.position)
      arena.update(t, camera, match)
    },
    dispose() {
      arena.dispose()
      world.dispose()
    },
  }
}
