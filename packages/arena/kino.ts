import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import type { MuzzleLights } from '../rendering/lighting'
import { worldUniforms } from '../rendering/world-light'
import { powerName } from '../simulation/kino'
import plan from '../simulation/kino.json' with { type: 'json' }
import type { Match } from '../simulation/types'
import { halos } from './bunker-light'
import { dust, projection } from './kino-atmosphere'
import { type DeviceHandles, devices } from './kino-devices'
import { theaterFinish } from './kino-finish'
import { theaterVisibility, type Walls } from './kino-visibility'
import { sky } from './sky'
import { environmentUrl, halfTextures, textureProfile } from './texture-set'

type SetData = {
  walls: Walls
  art: [string, number, number, number, number, number, number, number][]
  lights: [number, number, number, number, number, number, number, number, number][]
}

const SEALED_LAYERS = new Set([
  'Lobby',
  'LobbyPad',
  'Vendor0',
  'MainDoors',
  'MainDoorL',
  'MainDoorR',
  'Gate0',
  'Gate0L',
  'Gate0R',
  'Gate4',
  'Gate4L',
  'Gate4R',
  'Portal0',
  'Portal4',
  'Street',
  'Window0',
  'Window1',
  'Mystery8',
  'MysteryLid8',
])

export function kinoScene(
  scene: T.Scene,
  s: Match,
  quality = 3,
  lights?: MuzzleLights,
  world = worldUniforms(false),
) {
  const root = new T.Group(),
    bg = scene.background,
    oldFog = scene.fog
  root.name = 'Nino Theater'
  scene.add(root)
  scene.background = new T.Color(0x52657a)
  const wind = sky(scene, s, root, world)
  scene.fog = new T.FogExp2(0x44505e, 0.025)
  const textures = new Set<T.Texture>()
  const half = halfTextures(quality)
  let visibility: ReturnType<typeof theaterVisibility> | undefined
  const layers = new Map<string, T.Group>()
  const pivots = new Map<string, T.Group>()
  const handles: DeviceHandles = { turretHeads: new Map() }
  const doors = s.stations.map((q, i) => (q.kind === 'door' && q.cost ? i : -1)).filter((i) => i >= 0)
  const boxes = s.stations.map((q, i) => (q.device === 'box' ? i : -1)).filter((i) => i >= 0)
  const turrets = s.stations.map((q, i) => (q.device === 'turret' ? i : -1)).filter((i) => i >= 0)
  const boxAxes = plan.boxes.map(([, , nx, nz]) => new T.Vector3(nz, 0, -nx))
  const machine = devices(root, s, handles)
  const projector = typeof document === 'undefined' ? undefined : projection(root, textures)
  const motes = dust(root, quality >= 2 ? 975 : 300)
  let disposed = false,
    finish: T.ShaderMaterial | undefined
  function layer(name: string) {
    if (!layers.has(name)) {
      const g = new T.Group()
      g.name = name
      layers.set(name, g)
      root.add(g)
    }
    return layers.get(name)!
  }
  function makePivot(name: string, px: number, py: number, pz: number) {
    const g = layers.get(name)
    if (!g) return undefined
    const p = new T.Group()
    p.position.set(px, py, pz)
    for (const child of [...g.children]) {
      // Preserve the translation used to decode quantized positions.
      child.position.sub(p.position)
      p.add(child)
    }
    g.add(p)
    pivots.set(name, p)
    return p
  }
  const released = new Set<T.Material | T.BufferGeometry>()
  function free(item: T.Material | T.BufferGeometry) {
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
    } else if (o instanceof T.Light) o.dispose()
  }
  async function texture(file: string) {
    const tex = await new T.TextureLoader().loadAsync(environmentUrl(file + '.webp', half))
    tex.flipY = false
    tex.anisotropy = quality >= 3 ? 4 : 1
    if (disposed) tex.dispose()
    else textures.add(tex)
    return tex
  }
  async function load() {
    const [glb, surface, baked, grit, gallery, portraits, cloth, industry, tracks, data] =
      await Promise.all([
        new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/environment/kino.glb'),
        texture('kino-surfaces'),
        texture('kino-light'),
        texture('patina'),
        texture('kino-gallery'),
        texture('kino-portraits'),
        texture('missilis'),
        texture('kino-industry'),
        texture('kino-wear'),
        new T.FileLoader()
          .setResponseType('json')
          .loadAsync('/environment/kino.json') as unknown as Promise<SetData>,
      ])
    if (disposed) {
      glb.scene.traverse(release)
      return
    }
    baked.generateMipmaps = false
    baked.minFilter = T.LinearFilter
    grit.wrapS = grit.wrapT = T.RepeatWrapping
    gallery.colorSpace = portraits.colorSpace = cloth.colorSpace = industry.colorSpace = T.SRGBColorSpace
    finish = theaterFinish(surface, baked, grit, cloth, industry, tracks, quality, lights, world)
    visibility = theaterVisibility(data.walls)
    for (const part of [...glb.scene.children]) {
      if (!(part instanceof T.Mesh)) continue
      free(part.material)
      part.material = finish
      const name = part.name.split('__')[0]
      layer(name).add(part)
      if (!/^(Gate|MainDoor|SwitchLever|MysteryLid|SentinelHead|Curtain)/.test(name))
        visibility.add(part)
    }

    // Attach world-space pivots for every articulated mechanism.
    makePivot('SwitchLever', 0, 1.45, -24.113)
    doors.forEach((stationIndex, i) => {
      const q = s.stations[stationIndex]
      const nx = q.normal?.x ?? 0,
        nz = q.normal?.z ?? 1,
        y = q.deck ?? 0
      makePivot('Gate' + i, q.x, y + 1.3, q.z)
      makePivot('Gate' + i + 'L', q.x - 2 * nz, y, q.z + 2 * nx)
      makePivot('Gate' + i + 'R', q.x + 2 * nz, y, q.z - 2 * nx)
    })
    boxes.forEach((stationIndex, i) => {
      const q = s.stations[stationIndex]
      const [, , nx, nz] = plan.boxes[i]
      const y = i === 8 ? plan.gallery : (q.deck ?? 0)
      makePivot('MysteryLid' + i, q.x - 0.495 * nx, y + 0.76, q.z - 0.495 * nz)
    })
    turrets.forEach((stationIndex, i) => {
      const q = s.stations[stationIndex]
      const pivot = makePivot('SentinelHead' + i, q.x, (q.deck ?? 0) + 1.28, q.z)
      if (pivot) handles.turretHeads.set(i, pivot)
    })

    const prints = new T.MeshBasicMaterial({ map: gallery, color: 0xa19482 })
    const patrons = new T.MeshBasicMaterial({ map: portraits, color: 0xe3d5c6 })
    for (const [name, x, y, z, index, w, h, angle] of data.art) {
      const geo = new T.PlaneGeometry(w, h)
      const uv = geo.attributes.uv
      const cols = index < 4 ? 4 : 2
      for (let i = 0; i < 4; i++)
        uv.setXY(
          i,
          ((index % cols) + 0.009 + uv.getX(i) * 0.982) / cols,
          (Math.floor((index % 4) / cols) + 0.009 + (1 - uv.getY(i)) * 0.982) / 2,
        )
      const m = new T.Mesh(geo, index < 4 ? prints : patrons)
      m.position.set(x, y, z)
      m.rotation.y = angle
      layer(name).add(m)
    }
    const flare = halos()
    for (const [x, y, z, r, g, b, , , size] of data.lights) {
      flare.add(x, y, z, size, size, '#' + new T.Color(r, g, b).multiplyScalar(0.47).getHexString())
    }
    root.add(flare.build())
  }
  const ready = typeof document === 'undefined' ? Promise.resolve() : load()
  return {
    ready,
    textureProfile: (radiance?: T.Texture | null) => textureProfile(textures, half, radiance),
    update(t: number, cam: T.Camera, match = s) {
      const grid = match.stations.find((q) => q.name === powerName)
      const power = Boolean(grid?.open)
      const opening = power
        ? t === 0 || grid?.openedAt === undefined
          ? 1
          : T.MathUtils.smoothstep(match.tick - grid.openedAt, 0, 52)
        : 0
      const leverFlip = power
        ? t === 0 || grid?.openedAt === undefined
          ? 1
          : T.MathUtils.smoothstep(match.tick - grid.openedAt, 0, 18)
        : 0
      if (finish) {
        finish.uniforms.power.value = opening
        finish.uniforms.time.value = t
      }
      projector?.(match, t, opening > 0.85)
      machine(match, t, power)
      wind(t, cam)
      motes(t)
      visibility?.update(cam)
      const { x, z } = cam.position
      const lobby = z > 11 && Math.abs(x) < 17
      const sealed = lobby && !power && !doors.some((i) => match.stations[i].open)
      const booth = z < -25.5
      for (const [name, g] of layers) {
        if (booth) g.visible = ['Booth', 'Bench', 'Return'].includes(name)
        else if (['Booth', 'Bench', 'Return'].includes(name)) g.visible = false
        else if (sealed) g.visible = SEALED_LAYERS.has(name)
        else g.visible = true
      }

      // Power switch lever throw (UP when off -> pulls DOWN when power flips on).
      const lever = pivots.get('SwitchLever')
      if (lever) {
        const bounce = leverFlip > 0 && leverFlip < 1 ? Math.sin(leverFlip * Math.PI) * 0.09 : 0
        lever.rotation.x = leverFlip * 1.46 + bounce
      }

      // Main Auditorium blast doors part smoothly into the flanking walls when power comes online.
      const main = layers.get('MainDoors')
      if (main) {
        const unlock = T.MathUtils.clamp(opening * 3, 0, 1)
        main.visible &&= unlock < 1
        main.position.y = -1.2 * unlock * unlock
        main.position.z = 0.28 * unlock
      }
      for (const [name, dir] of [
        ['MainDoorL', -1],
        ['MainDoorR', 1],
      ] as const) {
        const leaf = layers.get(name)
        if (leaf) {
          const tuck = T.MathUtils.smoothstep(opening, 0, 0.22)
          const slide = T.MathUtils.smoothstep(opening, 0.14, 1)
          leaf.visible &&= slide < 0.995
          leaf.position.x = dir * 2.96 * slide
          leaf.position.z = -0.3 * tuck
        }
      }

      // Stage curtains draw open on power.
      for (const name of ['CurtainL', 'CurtainR']) {
        const panel = layers.get(name)
        if (panel) {
          panel.scale.x = 1 - 0.87 * opening
          panel.position.x = opening * (name === 'CurtainL' ? -6.53 : 6.53)
        }
      }

      // Paid double doors: cross-braces pop/fall away, then both leaves swing cleanly open on hinges.
      doors.forEach((q, i) => {
        const st = match.stations[q]
        const braces = layers.get('Gate' + i)
        const bracePivot = pivots.get('Gate' + i)
        const leftPivot = pivots.get('Gate' + i + 'L')
        const rightPivot = pivots.get('Gate' + i + 'R')
        const nx = st.normal?.x ?? 0,
          nz = st.normal?.z ?? 1
        if (!st.open) {
          if (bracePivot) {
            bracePivot.position.set(st.x, (st.deck ?? 0) + 1.3, st.z)
            bracePivot.rotation.set(0, 0, 0)
            bracePivot.scale.setScalar(1)
          }
          if (leftPivot) leftPivot.rotation.y = 0
          if (rightPivot) rightPivot.rotation.y = 0
          return
        }
        const instant = t === 0 || st.openedAt === undefined
        const elapsed = instant ? 60 : Math.max(0, match.tick - st.openedAt!)
        const pop = instant ? 1 : T.MathUtils.clamp(elapsed / 18, 0, 1)
        if (braces) braces.visible &&= pop < 1
        if (bracePivot && pop < 1) {
          bracePivot.position.set(
            st.x + nx * 0.42 * pop,
            (st.deck ?? 0) + 1.3 - 1.38 * pop * pop,
            st.z + nz * 0.42 * pop,
          )
          bracePivot.rotation.set(nz * 0.55 * pop, 0, -nx * 0.55 * pop)
          bracePivot.scale.setScalar(Math.max(0.05, 1 - 0.55 * pop * pop))
        }
        const swing = instant ? 1 : T.MathUtils.smoothstep(elapsed, 5, 46)
        const settle = swing > 0 && swing < 1 ? Math.sin(swing * Math.PI) * 0.038 : 0
        const angle = 1.605 * (swing + settle)
        if (leftPivot) leftPivot.rotation.y = -angle
        if (rightPivot) rightPivot.rotation.y = angle
      })

      // Mystery Box visibility & lid opening animation when purchased.
      boxes.forEach((q, i) => {
        const st = match.stations[q]
        const g = layers.get('Mystery' + i)
        const lid = layers.get('MysteryLid' + i)
        if (g) g.visible &&= !st.open
        if (lid) lid.visible &&= !st.open
        const lidPivot = pivots.get('MysteryLid' + i)
        if (lidPivot) {
          if (!st.open && st.openedAt !== undefined && t > 0) {
            const elapsed = match.tick - st.openedAt
            const openAmt =
              elapsed >= 0 && elapsed < 160
                ? elapsed < 20
                  ? T.MathUtils.smoothstep(elapsed, 0, 20)
                  : elapsed < 125
                    ? 1
                    : 1 - T.MathUtils.smoothstep(elapsed, 125, 160)
                : 0
            lidPivot.quaternion.setFromAxisAngle(boxAxes[i], -openAmt * 1.32)
          } else {
            lidPivot.quaternion.identity()
          }
        }
      })
    },
    dispose() {
      disposed = true
      root.removeFromParent()
      root.traverse(release)
      textures.forEach((t) => t.dispose())
      visibility?.clear()
      root.clear()
      layers.clear()
      pivots.clear()
      handles.turretHeads.clear()
      scene.background = bg
      scene.fog = oldFog
    },
  }
}
