import { liftPose } from '../simulation/lift'
import { roof as helipad, basement } from '../simulation/airfield'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { Match } from '../simulation/types'
import { halos } from './bunker-light'
import { sky } from './sky'
import { rainFilm } from './rain'
import { plume } from './plume'
import { contacts, finish } from './airfield-finish'

function practicals(root: T.Group, quality: number) {
  const glow = halos()
  for (const z of [-12.14, -8.06, -1.5, 9])
    glow.add(-4.94, z < -2 ? 2.84 : 3.35, z, 3.4, 3.4, '#ff152d')
  for (let i = 0; i < 6; i++) glow.add(-4.6, 3.42, -11.7 + 0.62 * i, 1.6, 1.6, '#ff1530')
  for (const [x, z] of [
    [37, -5],
    [37, 17],
    [-2, 29],
    [16, -30],
    [-10, 30],
  ])
    glow.add(x - 0.4, 8.23, z + 0.12, 5, 4, '#ffc192')
  glow.add(9.1, 1.6, 5.4, 2.6, 2.6, '#ff5015')
  for (const x of [-27, -23, -15, -11, -7])
    for (const z of [-9, -4, 4, 9]) glow.add(x, 5.54, z, 2.3, 2, '#ffaf66')
  glow.add(-23, 1.58, -11.55, 2.45, 2.03, '#00dcff')
  glow.add(-22.35, 2.46, -12.15, 1.7, 1.7, '#ff193b')
  glow.add(12, 1.7, -20.35, 3.1, 2.5, '#d352ff')
  glow.add(-16.5, 2.93, 0, 4, 1.3, '#008bff')
  root.add(glow.build())
  function light(x: number, y: number, z: number, color: number, power: number, r: number) {
    const l = new T.PointLight(color, power, r)
    l.position.set(x, y, z)
    root.add(l)
    return l
  }
  const alarm = light(-5.64, 2.8, -8.65, 0xff090d, 32, 9)
  const crash = light(8.55, 1.5, 5.38, 0xff440a, 7, 5)
  const lab = light(-8, -2.2, 0, 0x00bdff, 44, 10)
  if (quality >= 2) {
    light(-14, -2.2, 6, 0x973cff, 28, 7)
    light(-2, -2.2, -6, 0x17ceff, 30, 7)
    light(-23.8, -1.8, 0.8, 0x5ab8ff, 18, 9)
    light(12, 1.68, -20.25, 0xda31ff, 10, 4.5)
    light(-16.34, 2.68, 0, 0x49acff, 11, 5)
    light(-23, 1.64, -11.35, 0x02adff, 8, 4.2)
    light(-5.7, 2.42, 8.45, 0xff233f, 23, 7.5)
    light(-9.7, 4.5, -3.6, 0xffaf7b, 21, 9)
    light(-4, 3.8, 2.4, 0x559fff, 35, 10)
  }
  return (t: number) => {
    lab.intensity = 39 + 5 * Math.cos(t * 2)
    alarm.intensity = 28 + 4 * Math.sin(t * 3.8)
    crash.intensity = 7 + 2 * Math.sin(t * 14) + Math.sin(t * 24)
  }
}

function embers(root: T.Group) {
  const g = new T.BufferGeometry()
  const particles = new T.BufferAttribute(new Float32Array(90 * 3), 3)
  g.setAttribute('position', particles)
  const cloud = new T.Points(
    g,
    new T.PointsMaterial({
      color: 0xff903f,
      size: 0.048,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  cloud.frustumCulled = false
  root.add(cloud)
  return (t: number) => {
    for (let i = 0; i < particles.count; i++) {
      const age = (i * 0.618 + t * (0.21 + 0.06 * Math.cos(i))) % 1
      particles.setXYZ(
        i,
        8.98 + Math.cos(i * 28) * 0.4 - age * 0.68,
        1.32 + age * age * 3.81,
        5.27 + Math.sin(i * 11) * 0.65 + age * 1.31,
      )
    }
    particles.needsUpdate = true
  }
}

/** Keep static batches together and drive the lift from the authoritative clock. */
export function airfieldScene(scene: T.Scene, s: Match, quality: number) {
  const root = new T.Group(),
    bg = scene.background,
    fog = scene.fog
  scene.add(root)
  const wind = sky(scene, s, root)
  const flicker = practicals(root, quality)
  const drift = embers(root)
  const smoke = plume(root)
  const layers = new Map<string, T.Group>()
  function layer(name: string) {
    const g = new T.Group()
    layers.set(name, g)
    root.add(g)
    return g
  }
  const doors = s.stations.filter((q) => q.kind === 'door').map((_, i) => layer('Gate' + (i + 1)))
  const roof = layer('Roof'),
    cabin = layer('Cabin'),
    lab = layer('Sublevel'),
    top = layer('Helideck')
  const stops = [0, helipad, basement].map((y, i) => ({
    y,
    left: layer('Door' + i + 'L'),
    right: layer('Door' + i + 'R'),
  }))
  let closed = false,
    mirror: ReturnType<typeof rainFilm> | undefined
  const textures = new Set<T.Texture>()
  async function load(name: string) {
    const tex = await new T.TextureLoader().loadAsync('/environment/' + name + '.webp')
    tex.wrapS = tex.wrapT = T.RepeatWrapping
    tex.anisotropy = quality >= 3 ? 8 : quality >= 1 ? 4 : 1
    if (closed) tex.dispose()
    else textures.add(tex)
    return tex
  }
  function release(obj: T.Object3D) {
    if (obj instanceof T.Mesh || obj instanceof T.Points) {
      obj.geometry.dispose()
      obj.material.dispose()
      if (obj instanceof T.InstancedMesh) obj.dispose()
    } else if (obj instanceof T.Light) obj.dispose()
  }
  async function build() {
    const [asset, cement, normal, grain] = await Promise.all([
      new GLTFLoader().loadAsync('/environment/airfield.glb'),
      load('concrete'),
      quality >= 2 ? load('asphalt-normal') : null,
      load('asphalt'),
    ])
    if (closed) {
      asset.scene.traverse(release)
      return
    }
    cement.colorSpace = grain.colorSpace = T.SRGBColorSpace
    const ao = contacts(s)
    textures.add(ao)
    for (const node of [...asset.scene.children]) {
      if (!(node instanceof T.Mesh)) continue
      const m: T.MeshStandardMaterial = node.material
      const floor = m.name === 'Tarmac'
      const glow = m.emissiveIntensity > 0 && m.emissive.getHex() !== 0
      node.castShadow = !glow && !floor
      node.receiveShadow = !glow
      if (!glow) finish(node, m, cement, grain, normal, ao)
      const target = layers.get(node.name.split('_')[0]) ?? root
      target.add(node)
    }
    if (quality >= 3 && normal) {
      mirror = rainFilm(normal, quality)
      root.add(mirror)
    }
  }
  const ready = build()
  return {
    ready,
    update(t: number, cam: T.Camera, match = s) {
      wind(t, cam)
      flicker(t)
      drift(t)
      smoke(t)
      roof.visible = cam.position.y > -2.0 && cam.position.y < 16
      lab.visible = cam.position.y < 3.5
      top.visible = cam.position.y > -0.5 && cam.position.y < 18
      if (mirror) mirror.visible = cam.position.y > -0.5 && cam.position.y < 7.4
      if (match.lift) {
        const pose = liftPose(match.lift, match.tick)
        cabin.position.y = pose.height
        for (const { y, left, right } of stops) {
          right.position.z = y === pose.stop ? pose.door * 1.28 : 0
          left.position.z = -right.position.z
        }
      }
      doors.forEach((g, i) => (g.visible = !match.stations[i].open))
    },
    dispose() {
      closed = true
      root.removeFromParent()
      mirror?.dispose()
      root.traverse(release)
      textures.forEach((tex) => tex.dispose())
      root.clear()
      scene.background = bg
      scene.fog = fog
    },
  }
}
