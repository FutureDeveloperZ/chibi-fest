import * as T from 'three'
import type { MuzzleLights } from '../../rendering/lighting'
import { worldUniforms } from '../../rendering/world-light'
import { B, U } from '../../simulation/coin'
import type { Match } from '../../simulation/types'
import { dust } from '../kino-atmosphere'
import { sky } from '../sky'
import { environmentUrl, halfTextures, textureProfile } from '../texture-set'
import { bills } from './bills'
import { skyClub } from './club'
import { machines } from './devices'
import { entrances } from './doors'
import { trapEffects } from './effects'
import { floor } from './floor'
import { architecture, grandHall } from './house'
import { ink } from './ink'
import { houseMaterial, printing, toolkit } from './kit'
import { vaultWorks } from './works'

export function coinScene(
  scene: T.Scene,
  s: Match,
  quality: number,
  lights?: MuzzleLights,
  world = worldUniforms(false),
) {
  const root = new T.Group(),
    bg = scene.background,
    fog = scene.fog
  root.name = 'Coin Rush'
  scene.add(root)
  scene.background = new T.Color(0x1b1012)
  const wind = sky(scene, s, root, world)
  scene.fog = new T.FogExp2(0x221210, 0.026)
  const textures = new Set<T.Texture>()
  const half = halfTextures(quality)
  let disposed = false
  let render: ((t: number, cam: T.Camera, match: Match) => void) | undefined
  async function load() {
    const images = new T.ImageLoader()
    const [tile, grit, blanc, noir, ...art] = await Promise.all(
      [
        'kino-surfaces.webp',
        'patina.webp',
        'coin-blanc.png',
        'coin-noir.png',
        'coin-sisters.webp',
        'coin-777.png',
        'coin-impresario.webp',
        'coin-mustang.webp',
      ].map((name) => images.loadAsync(environmentUrl(name, half))),
    )
    if (disposed) return
    const surfaces = new T.Texture(tile),
      wear = new T.Texture(grit)
    surfaces.flipY = wear.flipY = false
    surfaces.needsUpdate = wear.needsUpdate = true
    wear.wrapS = wear.wrapT = T.RepeatWrapping
    surfaces.anisotropy = quality >= 3 ? 4 : 1
    const atlasQuality = half ? 1 : quality
    const marks = ink(blanc, noir),
      cards = bills(art, atlasQuality),
      { tex, sign } = printing(atlasQuality)
    const material = houseMaterial(tex, [surfaces, wear, cards, marks], lights, world)
    for (const t of [surfaces, wear, cards, marks, tex, material.uniforms.illum.value]) textures.add(t)
    const k = toolkit(root, material, sign, quality)
    architecture(k)
    grandHall(k)
    floor(k)
    vaultWorks(k)
    skyClub(k)
    const doors = entrances(k, s),
      stations = machines(k, s),
      effects = trapEffects(k, s)
    const parts = k.finish(),
      motes = dust(root, quality === 1 ? 200 : 650)
    const grid = s.stations.findIndex((q) => q.device === 'power')
    const exits = s.stations.flatMap((q, i) =>
      q.kind === 'door' && q.deck === 0 && q.z > 20 && Math.abs(q.x) <= 10 ? [i] : [],
    )
    const range = quality === 1 ? 31 : 46
    const inBox = (min: T.Vector3, max: T.Vector3, x0: number, x1: number, z0: number, z1: number) =>
      max.x >= x0 && min.x <= x1 && max.z >= z0 && min.z <= z1
    render = (t, cam, match) => {
      const q = match.stations[grid]
      material.uniforms.time.value = t
      material.uniforms.power.value = q?.open
        ? t === 0 || q.openedAt === undefined
          ? 1
          : T.MathUtils.smoothstep(match.tick - q.openedAt, 0, 48)
        : 0
      const { x, y, z } = cam.position
      const shaft = Math.abs(x) < 5.5 && z < -31.5
      const stairW = x < -20 && x > -40 && z > 7 && z < 28
      const stairE = x > 20 && x < 40 && z > 7 && z < 28
      const stairs = stairW || stairE
      const atrium = Math.abs(x) < 31 && z < 24 && z > -25
      const sealed =
        y > 0 && y < 5 && z >= 20 && Math.abs(x) < 10 && !exits.some((i) => match.stations[i].open)
      const onCellar = y < 0.55
      const onMain = y > -0.5 && y < 6.15
      const onUpper = y > 4
      const cellar = !sealed && (onCellar || shaft || (stairs && y < 3))
      const upper = !sealed && (onUpper || shaft || (onMain && atrium))
      const main = onMain || shaft || stairs || (onUpper && atrium)
      for (const { m, deck, bounds, sky, shell, slab } of parts) {
        const { min, max } = bounds
        if (shell) {
          m.visible = !sealed
          continue
        }
        if (sky) {
          m.visible = upper && !sealed && (z > 4 || (Math.abs(x) > 18 && z > -12))
          continue
        }
        const active = deck === B ? cellar : deck === U ? upper : main
        if (!active) {
          m.visible = false
          continue
        }
        if (sealed) {
          m.visible = max.z >= 18 && min.x < 12 && max.x > -12
          continue
        }
        if (bounds.distanceToPoint(cam.position) >= range) {
          m.visible = false
          continue
        }
        // Only submit cells on a non-current floor that sit near a vertical opening (atrium, lift shaft, or service stairs).
        const ownDeck = deck === B ? onCellar : deck === U ? onUpper : onMain
        if (!ownDeck && !slab) {
          let throughPortal = false
          if (shaft && inBox(min, max, -10, 10, -42, -26)) throughPortal = true
          if (!throughPortal && deck !== B && !onCellar && atrium && inBox(min, max, -29, 29, -24, 22))
            throughPortal = true
          if (!throughPortal && (deck === B || onCellar)) {
            if (stairW && inBox(min, max, -42, -18, 5, 30)) throughPortal = true
            if (stairE && inBox(min, max, 18, 42, 5, 30)) throughPortal = true
          }
          if (!throughPortal) {
            m.visible = false
            continue
          }
        }
        m.visible = true
      }
      doors(match, t, cam.position, sealed, cellar, upper, main)
      stations(match, t, cam.position)
      effects(match)
      motes(t)
      wind(t, cam)
    }
  }
  return {
    textureProfile: (radiance?: T.Texture | null) => textureProfile(textures, half, radiance),
    ready: typeof document === 'undefined' ? Promise.resolve() : load(),
    update(t: number, cam: T.Camera, match = s) {
      render?.(t, cam, match)
    },
    dispose() {
      disposed = true
      render = undefined
      root.removeFromParent()
      const materials = new Set<T.Material>()
      root.traverse((o) => {
        if (o instanceof T.Mesh || o instanceof T.Points) {
          o.geometry.dispose()
          materials.add(o.material)
          if (o instanceof T.InstancedMesh) o.dispose()
        }
      })
      materials.forEach((m) => m.dispose())
      textures.forEach((t) => t.dispose())
      root.clear()
      scene.background = bg
      scene.fog = fog
    },
  }
}
