import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { versionedAsset } from '../../assets/version'
import type { MuzzleLights } from '../../rendering/lighting'
import { worldUniforms } from '../../rendering/world-light'
import { duelCover, duelDepth, duelWidth } from '../../simulation/duel'
import type { Match } from '../../simulation/types'
import { halos } from '../bunker-light'
import { environmentUrl, halfTextures, textureProfile } from '../texture-set'
import { buildOverpassFinish, buildOverpassSky } from './finish'
import { groundGrowth } from './ground'
import {
  buildBannerMaterial,
  buildOverpassDust,
  buildOverpassLight,
  buildSignMaterial,
  buildSignSheet,
  QuadBatcher,
  type SignId,
} from './kit'

function placeOverlays(quality: number) {
  const signs = buildSignSheet(quality)
  const signBatch = new QuadBatcher()
  const bannerBatch = new QuadBatcher()
  const flare = halos()

  function signQuad(x: number, y: number, z: number, w: number, h: number, id: SignId, ry = 0, rz = 0) {
    const g = new T.PlaneGeometry(w, h)
    const [u0, v0, u1, v1] = signs.uvs[id]
    const uv = g.attributes.uv
    uv.setXY(0, u0, v0)
    uv.setXY(1, u1, v0)
    uv.setXY(2, u0, v1)
    uv.setXY(3, u1, v1)
    const m = new T.Matrix4().makeTranslation(x, y, z).multiply(new T.Matrix4().makeRotationY(ry))
    if (rz) m.multiply(new T.Matrix4().makeRotationZ(rz))
    signBatch.push(g, m)
  }

  function missilisBanner(x: number, y: number, z: number, w: number, h: number, ry = 0) {
    // Subdivide vertically (6 segments) so the cloth ripples gently in the dusk breeze
    const g = new T.PlaneGeometry(w, h, 1, 6)
    const m = new T.Matrix4().makeTranslation(x, y, z).multiply(new T.Matrix4().makeRotationY(ry))
    bannerBatch.push(g, m)
  }

  // Cover-mounted NIKKE plaques, hazard chevrons, faction stripes, terminal screens & flares
  for (const c of duelCover) {
    const h = c.h ?? 1.7
    switch (c.kind) {
      case 'monument': {
        signQuad(c.x - 1.13, 1.28, c.z, 1.22, 0.64, 'goddess', -Math.PI / 2)
        signQuad(c.x + 1.13, 1.28, c.z, 1.22, 0.64, 'goddess', Math.PI / 2)
        flare.add(c.x, 3.45, c.z, 1.78, 1.66, '#ffd67a')
        for (const ux of [-0.82, 0.82]) {
          for (const uz of [-0.64, 0.64]) {
            flare.add(c.x + ux, 1.98, c.z + uz, 0.68, 0.55, '#ffd485')
          }
        }
        break
      }
      case 'elysionWall':
      case 'elysionBlock': {
        if (c.d > c.w) {
          // Recessed neatly INSIDE the two armored bays framed by the 3 vertical ribs!
          for (const bz of [-0.82, 0.82]) {
            signQuad(c.x + c.w / 2 - 0.04, h * 0.52, c.z + bz, 1.24, 0.42, 'elysionStripe', Math.PI / 2)
            signQuad(c.x - c.w / 2 + 0.04, h * 0.52, c.z + bz, 1.24, 0.42, 'elysionStripe', -Math.PI / 2)
          }
        } else {
          for (const bx of [-0.52, 0.52]) {
            signQuad(c.x + bx, h * 0.48, c.z + c.d / 2 - 0.04, 0.78, 0.32, 'elysionStripe', 0)
            signQuad(c.x + bx, h * 0.48, c.z - c.d / 2 + 0.04, 0.78, 0.32, 'elysionStripe', Math.PI)
          }
        }
        break
      }
      case 'missilisWall':
      case 'missilisBlock': {
        if (c.d > c.w) {
          // Recessed neatly INSIDE the two armored bays framed by the vertical ribs & X-braces!
          for (const bz of [-0.88, 0.88]) {
            signQuad(c.x - c.w / 2 + 0.04, h * 0.42, c.z + bz, 1.42, 0.32, 'hazard', -Math.PI / 2)
            signQuad(c.x + c.w / 2 - 0.04, h * 0.42, c.z + bz, 1.42, 0.32, 'hazard', Math.PI / 2)
          }
          signQuad(c.x + c.w / 2 + 0.12, h * 0.72, c.z + 0.92, 0.9, 0.56, 'terminal', Math.PI / 2)
          for (const sz of [-1, 1]) {
            flare.add(c.x, h + 0.18, c.z + sz * (c.d / 2 - 0.26), 1.05, 1.05, '#ffb347')
          }
        } else {
          for (const bx of [-0.54, 0.54]) {
            signQuad(c.x + bx, h * 0.44, c.z + c.d / 2 - 0.04, 0.8, 0.3, 'hazard', 0)
            signQuad(c.x + bx, h * 0.44, c.z - c.d / 2 + 0.04, 0.8, 0.3, 'hazard', Math.PI)
          }
          flare.add(c.x + c.w / 2 - 0.24, h + 0.16, c.z, 1.05, 1.05, '#ffb347')
        }
        break
      }
      case 'overpassPier': {
        signQuad(c.x, 1.72, c.z + c.d / 2 - 0.05, 1.38, 0.88, 'rapture', 0)
        break
      }
      case 'plazaColumn': {
        const west = c.x < 0
        flare.add(c.x, 2.55, c.z - c.d / 2 - 0.08, 1.35, 1.35, west ? '#68ecff' : '#ffb84d')
        break
      }
      case 'shelter': {
        signQuad(c.x, 3.88, c.z - 0.95, 3.45, 0.62, 'transit', Math.PI)
        signQuad(c.x, 3.88, c.z - 0.69, 3.45, 0.62, 'transit', 0)
        flare.add(c.x, 3.24, c.z, 1.9, 1.0, '#72e8ff')
        break
      }
      case 'drums': {
        signQuad(c.x + 0.78, 0.72, c.z - 0.6, 0.74, 0.48, 'terminal', Math.PI)
        break
      }
    }
  }

  // Perimeter NIKKE banners, billboards, floodlight halos & orbital spire halo
  const hw = duelWidth / 2
  const hd = duelDepth / 2

  // West Elysion Forward Post banners & quad floodlights
  signQuad(-hw + 0.08, 2.0, -7.8, 1.9, 2.6, 'elysion', Math.PI / 2)
  signQuad(-hw + 0.08, 2.0, 7.8, 1.9, 2.6, 'elysion', Math.PI / 2)
  for (const lz of [-9.8, 9.8]) flare.add(-hw + 0.25, 6.9, lz, 3.8, 3.0, '#72f4ff')

  // East Missilis Salvage Bulkhead hazard strip, swaying banners & salvage gantry lamps
  signQuad(hw - 0.16, 0.54, 0, 7.6, 0.62, 'hazard', -Math.PI / 2)
  missilisBanner(hw - 0.1, 2.05, -7.8, 1.85, 2.75, -Math.PI / 2)
  missilisBanner(hw - 0.1, 2.05, 7.8, 1.85, 2.75, -Math.PI / 2)
  for (const gz of [-4.8, 4.8]) flare.add(hw + 1.1, 8.65, gz, 2.8, 2.8, '#ffb347')
  flare.add(hw + 0.85, 7.26, 0, 3.2, 2.2, '#ffbc5e')

  // Follow the sag of the existing sign gantry, just clear of its front plate.
  signQuad(8.6, 8.2, -4.248, 3.56, 0.83, 'transit', 0, -0.09)

  // North highway cobra streetlamps
  for (const lx of [-11.0, 11.0]) flare.add(lx, 6.86, -hd + 1.05, 2.8, 2.4, '#ffc26e')

  // South "ARK RECLAMATION · SECTOR 01" raised highway billboard, gooseneck lamps & ticket kiosk glow
  signQuad(0, 4.95, hd + 0.34, 10.8, 2.85, 'reclamation', Math.PI)
  for (const sx of [-3.4, 0, 3.4]) flare.add(sx, 6.58, hd - 0.28, 1.9, 1.5, '#ffd485')
  flare.add(-5.4, 1.94, hd - 0.58, 1.4, 0.6, '#72e8ff')

  // Distant NIKKE Orbital Space Elevator cyan halo flare
  flare.add(2.0, 21.5, -91.5, 15, 6, '#5ee8ff')

  return {
    signsTex: signs.tex,
    signGeo: signBatch.toGeometry(),
    bannerGeo: bannerBatch.toGeometry(),
    haloMesh: flare.build(),
  }
}

/**
 * Reclamation Overpass (Surface Sector 01) — dedicated NIKKE 1v1 Duel arena.
 * Loads Blender-authored `public/environment/overpass.glb` (1:1 with `duelCover`)
 * paired with a triplanar weathered shader, MuzzleLights, NIKKE signage, and dusk atmosphere.
 */
export function duelScene(
  scene: T.Scene,
  _s: Match,
  quality = 2,
  lights?: MuzzleLights,
  world = worldUniforms(true),
) {
  const root = new T.Group()
  root.name = 'Reclamation Overpass'
  scene.add(root)
  const oldFog = scene.fog

  const visible: T.Object3D[] = []
  const textures = new Set<T.Texture>()
  const disposables = new Set<T.BufferGeometry | T.Material>()
  const half = halfTextures(quality)
  let disposed = false
  let bannerMat: T.ShaderMaterial | undefined

  let growth: ReturnType<typeof groundGrowth> | undefined
  buildOverpassSky(scene, root, world)
  const dustMotes = buildOverpassDust(root, quality >= 2 ? 280 : 110)

  const released = new Set<T.BufferGeometry | T.Material>()
  function free(item: T.BufferGeometry | T.Material) {
    if (released.has(item)) return
    item.dispose()
    released.add(item)
  }

  function release(o: T.Object3D) {
    if (o instanceof T.Mesh || o instanceof T.Points || o instanceof T.Line) {
      free(o.geometry)
      if (Array.isArray(o.material)) o.material.forEach(free)
      else free(o.material)
      if (o instanceof T.InstancedMesh) o.dispose()
    }
  }

  async function loadTexture(file: string, repeat: boolean, srgb = true, flipY = false) {
    const url = versionedAsset(environmentUrl(file, half))
    const tex = await new T.TextureLoader().loadAsync(url)
    tex.flipY = flipY
    if (srgb) tex.colorSpace = T.SRGBColorSpace
    if (repeat) {
      tex.wrapS = T.RepeatWrapping
      tex.wrapT = T.RepeatWrapping
    }
    tex.anisotropy = quality >= 2 ? 4 : 1
    if (disposed) tex.dispose()
    else textures.add(tex)
    return tex
  }

  async function load() {
    const [glb, atlasTex, patinaTex, missilisTex, stone, normalRoughness, localProbes] =
      await Promise.all([
        new GLTFLoader()
          .setMeshoptDecoder(MeshoptDecoder)
          .loadAsync(versionedAsset('/environment/overpass.glb')),
        loadTexture('kino-surfaces.webp', true, true, false),
        loadTexture('patina.webp', true, false, false),
        loadTexture('missilis.webp', false, true, true),
        loadTexture('overpass-stone.webp', false),
        loadTexture('overpass-relief.webp', false, false),
        loadTexture('overpass-probes.webp', false, false),
      ])
    if (disposed) {
      glb.scene.traverse(release)
      return
    }

    const lightTex = buildOverpassLight()
    textures.add(lightTex)
    growth = groundGrowth(world, half)
    root.add(growth.mesh)
    textures.add(growth.wear)
    const finish = buildOverpassFinish(
      {
        atlas: atlasTex,
        patina: patinaTex,
        lightmap: lightTex,
        stone,
        normalRoughness,
        localProbes,
        decay: growth.wear,
      },
      world,
      quality,
      lights,
    )
    disposables.add(finish)

    for (const part of [...glb.scene.children]) {
      if (!(part instanceof T.Mesh)) continue
      if (Array.isArray(part.material)) part.material.forEach((m) => m.dispose())
      else part.material.dispose()
      part.material = finish
      part.castShadow = part.name !== 'Skyline'
      root.add(part)
      if (part.name === 'Solid') visible.push(part)
    }

    // Crisp NIKKE signage, swaying Missilis banners & additive light halos
    const overlays = placeOverlays(quality)
    textures.add(overlays.signsTex)

    const signMat = buildSignMaterial(overlays.signsTex, world)
    disposables.add(overlays.signGeo)
    disposables.add(signMat)
    root.add(new T.Mesh(overlays.signGeo, signMat))

    bannerMat = buildBannerMaterial(missilisTex, world)
    disposables.add(overlays.bannerGeo)
    disposables.add(bannerMat)
    root.add(new T.Mesh(overlays.bannerGeo, bannerMat))

    disposables.add(overlays.haloMesh.geometry)
    disposables.add(overlays.haloMesh.material as T.Material)
    root.add(overlays.haloMesh)
  }

  const ready = typeof document === 'undefined' ? Promise.resolve() : load()

  return {
    group: root,
    visible,
    ready,
    textureProfile: (radiance?: T.Texture | null) => textureProfile(textures, half, radiance),
    update(t: number) {
      if (growth) growth.mesh.material.uniforms.time.value = t
      dustMotes.update(t)
      if (bannerMat) bannerMat.uniforms.time.value = t
    },
    dispose() {
      disposed = true
      root.removeFromParent()
      root.traverse(release)
      for (const d of disposables) free(d)
      for (const tex of textures) tex.dispose()
      disposables.clear()
      textures.clear()
      root.clear()
      scene.fog = oldFog
    },
  }
}
