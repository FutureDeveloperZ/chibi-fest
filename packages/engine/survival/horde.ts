import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import type { Enemy } from '../../simulation/survival'
import {
  type EnemyKind,
  enemyKinds,
  enemies as enemyStats,
  isBoss,
  survivalRules,
} from '../../simulation/survival-data'
import { slide } from '../../simulation/survival-map'

/** Size, flight height and stride length for each packed rapture. */
const looks: Record<
  EnemyKind,
  {
    id: string
    scale: number
    lift: number
    stride: number
    tile: number
    gain: number
    /** Seconds dropped from the start of the attack clip. */
    trim?: number
  }
> = {
  strider: { id: 'mmg001', scale: 0.56, lift: 0, stride: 2.6, tile: 256, gain: 1.05 },
  crawler: { id: 'mmg004', scale: 0.62, lift: 0, stride: 2.3, tile: 256, gain: 1.2 },
  biter: { id: 'bmg001', scale: 0.55, lift: 0, stride: 3.2, tile: 256, gain: 1.35 },
  flyer: { id: 'mma001', scale: 0.62, lift: 1.25, stride: 5, tile: 256, gain: 1.15 },
  elite: { id: 'mcg001', scale: 0.52, lift: 0, stride: 3.4, tile: 256, gain: 1.15 },
  // The source attack opens in mid-air and only settles into its stance after 0.1 s.
  boss: { id: 'bbg002', scale: 0.4, lift: 0, stride: 5, tile: 1024, gain: 1.35, trim: 0.1 },
  blacksmith: { id: 'bbg003', scale: 0.3, lift: 0, stride: 5, tile: 1024, gain: 1.35 },
}
const clipNames = ['move', 'attack', 'dash'] as const
type ClipName = (typeof clipNames)[number]
export interface Clip {
  start: number
  frames: number
  seconds: number
}
type Clips = Partial<Record<ClipName, Clip>>

/** Crossfade between clips, in seconds. */
const fade = 0.12
interface Gait {
  kind: EnemyKind
  clip: ClipName
  /** Walk cycle position from 0 to 1. */
  phase: number
  rate: number
  /** Seconds into the current clip, and how long one pass of it takes. */
  age: number
  span: number
  /** Frame held from the previous clip while it fades out. */
  from: number
  x: number
  z: number
  /** Bone texture rows to mix. */
  a: number
  b: number
  blend: number
  seen: number
}

/** Per-enemy clip clocks. Each advances by elapsed time, so a change of speed
 * alters the pace from here on and never rescales the time already walked. */
export function createGaits() {
  const gaits = new Map<number, Gait>()
  let pass = 0
  function advance(e: Enemy, tick: number, dt: number, lead: number, clips: Clips) {
    const clip: ClipName =
      e.move?.type === 'dash' && tick >= e.move.at && clips.dash
        ? 'dash'
        : tick < e.attackUntil && clips.attack
          ? 'attack'
          : 'move'
    const { frames, seconds, start } = clips[clip]!
    const pace = Math.min(2, Math.max(0.55, Math.hypot(e.vx, e.vz) / looks[e.kind].stride))
    let g = gaits.get(e.id)
    const fresh = !g || g.kind !== e.kind
    if (!g || fresh) {
      const phase = (e.id * 0.37) % 1
      g = { kind: e.kind, clip, phase, rate: pace, age: 0, span: seconds, from: -1 } as Gait
      gaits.set(e.id, g)
    }
    if (fresh || g.clip !== clip) {
      if (!fresh) g.from = g.blend < 0.5 ? g.a : g.b
      g.clip = clip
      g.age = 0
      // Short recoil clips play once across the attack window.
      g.span = clip === 'attack' && !isBoss(e.kind) ? Math.max(1, e.attackUntil - tick) / 60 : seconds
    } else g.age += dt
    let at: number
    if (clip === 'move') {
      g.rate += (pace - g.rate) * (1 - Math.exp(-dt * 8))
      g.phase = (g.phase + (dt * g.rate) / seconds) % 1
      at = g.phase * frames
    } else at = Math.min(frames - 1, (g.age / g.span) * frames)
    const frame = Math.min(frames - 1, Math.floor(at))
    // Only the walk loops. Attacks and dashes hold their last frame instead of wrapping.
    const next = clip === 'move' ? (frame + 1) % frames : Math.min(frames - 1, frame + 1)
    if (g.from >= 0 && g.age < fade) {
      g.a = g.from
      g.b = start + (at - frame < 0.5 ? frame : next)
      g.blend = g.age / fade
    } else {
      g.from = -1
      g.a = start + frame
      g.b = start + next
      g.blend = at - frame
    }
    g.x = e.x
    g.z = e.z
    // Extrapolate under the same wall rule as the simulation, so nothing pokes in and snaps back.
    if (lead) slide(g, (e.vx + e.px) * lead, (e.vz + e.pz) * lead, enemyStats[e.kind].radius)
    g.seen = pass
  }
  return {
    size: () => gaits.size,
    at: (id: number) => gaits.get(id),
    update(list: Enemy[], tick: number, dt: number, lead: number, clipsOf: (kind: EnemyKind) => Clips) {
      pass++
      for (const e of list) advance(e, tick, dt, lead, clipsOf(e.kind))
      for (const [id, g] of gaits) if (g.seen !== pass) gaits.delete(id)
    },
  }
}

const vertex = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
uniform highp sampler2D bones;
attribute vec4 joints;
attribute vec4 weights;
attribute vec4 tile;
attribute vec4 place;
attribute vec4 pose;
attribute float glow;
varying vec2 vMap;
varying vec4 vTile;
varying vec3 vNormalWorld;
varying float vFlash;
varying float vGlow;
varying float vHeight;
mat4 joint(int j, int frame) {
  vec4 a = texelFetch(bones, ivec2(j * 3, frame), 0);
  vec4 b = texelFetch(bones, ivec2(j * 3 + 1, frame), 0);
  vec4 c = texelFetch(bones, ivec2(j * 3 + 2, frame), 0);
  return mat4(a.x, b.x, c.x, 0.0, a.y, b.y, c.y, 0.0, a.z, b.z, c.z, 0.0, a.w, b.w, c.w, 1.0);
}
mat4 blended(int frame) {
  return joint(int(joints.x), frame) * weights.x + joint(int(joints.y), frame) * weights.y
    + joint(int(joints.z), frame) * weights.z + joint(int(joints.w), frame) * weights.w;
}
void main() {
  mat4 skin = blended(int(pose.x)) * (1.0 - pose.z) + blended(int(pose.y)) * pose.z;
  vec3 p = (skin * vec4(position, 1.0)).xyz;
  vec3 n = mat3(skin) * normal;
  float s = sin(place.w), c = cos(place.w);
  p = vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s);
  n = vec3(n.x * c + n.z * s, n.y, n.z * c - n.x * s);
  vHeight = p.y;
  vNormalWorld = normalize(n);
  vMap = uv;
  vTile = tile;
  vFlash = pose.w;
  vGlow = glow;
  vec4 mvPosition = viewMatrix * vec4(p + place.xyz, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`
const fragment = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
uniform sampler2D map;
uniform float gain;
uniform float flashes;
varying vec2 vMap;
varying vec4 vTile;
varying vec3 vNormalWorld;
varying float vFlash;
varying float vGlow;
varying float vHeight;
void main() {
  // Source coordinates may repeat. Explicit gradients hide the wrap inside each atlas tile.
  vec2 at = vTile.xy + fract(vMap) * vTile.zw;
  vec3 albedo = textureGrad(map, at, dFdx(vMap) * vTile.zw, dFdy(vMap) * vTile.zw).rgb;
  vec3 n = normalize(gl_FrontFacing ? vNormalWorld : -vNormalWorld);
  float key = max(0.0, dot(n, normalize(vec3(-0.42, 0.8, 0.36))));
  float rim = pow(1.0 - max(0.0, dot(n, normalize(vec3(0.0, 0.78, 0.62)))), 3.0);
  vec3 light = mix(vec3(0.34, 0.39, 0.5), vec3(0.78, 0.86, 1.0), n.y * 0.5 + 0.5) + vec3(1.25, 1.08, 0.86) * key;
  vec3 color = albedo * light * gain + vec3(0.32, 0.5, 0.62) * rim * 0.34;
  color = mix(color, albedo * 2.6 + vec3(0.25, 0.0, 0.0), vGlow);
  color = mix(color, vec3(1.0, 0.86, 0.8), vFlash * flashes);
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`

/** Sample one GLB into a bone texture and a single instanced mesh with one atlas draw. */
async function bake(kind: EnemyKind, half: boolean) {
  const look = looks[kind]
  const gltf = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .loadAsync(`/raptures/${look.id}.glb`)
  const root = new T.Group()
  root.add(gltf.scene)
  const meshes: T.Mesh[] = []
  gltf.scene.traverse((node) => {
    if (node instanceof T.Mesh) meshes.push(node)
  })
  const materials = [...new Set(meshes.map((m) => m.material as T.MeshStandardMaterial))]
  const columns = Math.ceil(Math.sqrt(materials.length)),
    rows = Math.ceil(materials.length / columns)
  const size = half ? look.tile / 2 : look.tile
  const canvas = document.createElement('canvas')
  canvas.width = columns * size
  canvas.height = rows * size
  const paint = canvas.getContext('2d')!
  materials.forEach((material, i) => {
    const image = material.map?.image as CanvasImageSource | undefined
    if (image) paint.drawImage(image, (i % columns) * size, Math.floor(i / columns) * size, size, size)
  })
  const map = new T.CanvasTexture(canvas)
  map.flipY = false
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = half ? 1 : 4

  // Merge every part. Each keeps its own block of joints in the bone texture.
  const parts = meshes.map((mesh) => {
    const skinned = mesh instanceof T.SkinnedMesh ? mesh : undefined
    return { mesh, skinned, joints: skinned?.skeleton.bones.length ?? 1 }
  })
  let joints = 0,
    vertices = 0,
    indices = 0
  for (const part of parts) {
    joints += part.joints
    vertices += part.mesh.geometry.attributes.position.count
    indices += part.mesh.geometry.index?.count ?? part.mesh.geometry.attributes.position.count
  }
  const position = new Float32Array(vertices * 3),
    normal = new Float32Array(vertices * 3),
    uv = new Float32Array(vertices * 2),
    joint = new Uint16Array(vertices * 4),
    weight = new Float32Array(vertices * 4),
    tile = new Float32Array(vertices * 4),
    glow = new Float32Array(vertices),
    index = new Uint32Array(indices)
  let v = 0,
    n = 0,
    block = 0
  for (const { mesh, skinned, joints: count } of parts) {
    const g = mesh.geometry.attributes
    const material = mesh.material as T.MeshStandardMaterial
    const slot = materials.indexOf(material)
    const source = mesh.geometry.index
    const total = source?.count ?? g.position.count
    for (let i = 0; i < total; i++) index[n++] = v + (source ? source.getX(i) : i)
    for (let i = 0; i < g.position.count; i++, v++) {
      position.set([g.position.getX(i), g.position.getY(i), g.position.getZ(i)], v * 3)
      normal.set([g.normal.getX(i), g.normal.getY(i), g.normal.getZ(i)], v * 3)
      uv.set([g.uv.getX(i), g.uv.getY(i)], v * 2)
      tile.set(
        [(slot % columns) / columns, Math.floor(slot / columns) / rows, 1 / columns, 1 / rows],
        v * 4,
      )
      glow[v] = material.emissiveMap ? 1 : 0
      if (skinned) {
        const w = [
          g.skinWeight.getX(i),
          g.skinWeight.getY(i),
          g.skinWeight.getZ(i),
          g.skinWeight.getW(i),
        ]
        const sum = w[0] + w[1] + w[2] + w[3] || 1
        weight.set(
          w.map((x) => x / sum),
          v * 4,
        )
        joint.set(
          [
            block + g.skinIndex.getX(i),
            block + g.skinIndex.getY(i),
            block + g.skinIndex.getZ(i),
            block + g.skinIndex.getW(i),
          ],
          v * 4,
        )
      } else {
        weight[v * 4] = 1
        joint.fill(block, v * 4, v * 4 + 4)
      }
    }
    block += count
  }

  const clips: Clips = {}
  const trim = (name: ClipName) => (name === 'attack' ? (look.trim ?? 0) : 0)
  let frames = 0
  for (const name of clipNames) {
    const clip = gltf.animations.find((c) => c.name === name)
    if (!clip) continue
    const seconds = clip.duration - trim(name)
    const count = Math.min(36, Math.max(6, Math.ceil(seconds * 16)))
    clips[name] = { start: frames, frames: count, seconds }
    frames += count
  }
  const data = new Float32Array(joints * 3 * frames * 4)
  const mixer = new T.AnimationMixer(gltf.scene)
  const matrix = new T.Matrix4(),
    size3 = new T.Matrix4().makeScale(look.scale, look.scale, look.scale)
  for (const name of clipNames) {
    const span = clips[name]
    if (!span) continue
    mixer.stopAllAction()
    const action = mixer.clipAction(gltf.animations.find((c) => c.name === name)!).play()
    // Clip roots may travel. The simulation owns position, so pin every frame to the first.
    for (let f = 0; f < span.frames; f++) {
      action.time = trim(name) + (span.seconds * f) / span.frames
      mixer.update(0)
      root.updateMatrixWorld(true)
      let column = 0
      for (const { mesh, skinned, joints: count } of parts)
        for (let j = 0; j < count; j++, column++) {
          if (skinned)
            matrix
              .multiplyMatrices(skinned.skeleton.bones[j].matrixWorld, skinned.skeleton.boneInverses[j])
              .multiply(skinned.bindMatrix)
          else matrix.copy(mesh.matrixWorld)
          matrix.premultiply(size3)
          const e = matrix.elements
          const at = ((span.start + f) * joints + column) * 12
          for (let r = 0; r < 3; r++) data.set([e[r], e[r + 4], e[r + 8], e[r + 12]], at + r * 4)
        }
    }
  }
  const bones = new T.DataTexture(data, joints * 3, frames, T.RGBAFormat, T.FloatType)
  bones.needsUpdate = true

  const geometry = new T.InstancedBufferGeometry()
  geometry.setAttribute('position', new T.BufferAttribute(position, 3))
  geometry.setAttribute('normal', new T.BufferAttribute(normal, 3))
  geometry.setAttribute('uv', new T.BufferAttribute(uv, 2))
  geometry.setAttribute('joints', new T.BufferAttribute(joint, 4))
  geometry.setAttribute('weights', new T.BufferAttribute(weight, 4))
  geometry.setAttribute('tile', new T.BufferAttribute(tile, 4))
  geometry.setAttribute('glow', new T.BufferAttribute(glow, 1))
  geometry.setIndex(new T.BufferAttribute(index, 1))
  const capacity = isBoss(kind) ? 2 : kind === 'elite' ? 8 : survivalRules.maxEnemies
  const place = new T.InstancedBufferAttribute(new Float32Array(capacity * 4), 4)
  const pose = new T.InstancedBufferAttribute(new Float32Array(capacity * 4), 4)
  place.setUsage(T.DynamicDrawUsage)
  pose.setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('place', place)
  geometry.setAttribute('pose', pose)
  geometry.instanceCount = 0
  const material = new T.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: T.UniformsUtils.merge([
      T.UniformsLib.fog,
      {
        map: { value: null },
        bones: { value: null },
        gain: { value: look.gain },
        flashes: { value: 1 },
      },
    ]),
    side: T.DoubleSide,
    fog: true,
  })
  material.uniforms.map.value = map
  material.uniforms.bones.value = bones
  const mesh = new T.Mesh(geometry, material)
  mesh.frustumCulled = false

  for (const item of meshes) {
    item.geometry.dispose()
    if (item instanceof T.SkinnedMesh) item.skeleton.dispose()
  }
  for (const item of materials) {
    for (const texture of new Set([item.map, item.emissiveMap])) {
      if (typeof ImageBitmap !== 'undefined' && texture?.image instanceof ImageBitmap)
        texture.image.close()
      texture?.dispose()
    }
    item.dispose()
  }
  mixer.uncacheRoot(gltf.scene)
  return {
    mesh,
    clips,
    place,
    pose,
    capacity,
    dispose() {
      mesh.removeFromParent()
      geometry.dispose()
      material.dispose()
      map.dispose()
      bones.dispose()
    },
  }
}
type Breed = Awaited<ReturnType<typeof bake>>

export const enemyLift = (kind: EnemyKind) => looks[kind].lift
export async function createHorde(scene: T.Scene, half: boolean) {
  const settled = await Promise.allSettled(enemyKinds.map((kind) => bake(kind, half)))
  const breeds = {} as Record<EnemyKind, Breed>
  settled.forEach((result, i) => {
    if (result.status === 'fulfilled') breeds[enemyKinds[i]] = result.value
  })
  const failed = settled.find((result) => result.status === 'rejected')
  if (failed) {
    for (const breed of Object.values(breeds)) breed.dispose()
    throw failed.reason
  }
  for (const breed of Object.values(breeds)) scene.add(breed.mesh)
  const gaits = createGaits()
  const clipsOf = (kind: EnemyKind) => breeds[kind].clips
  return {
    setGraphics(flashes: number, brightness: number) {
      for (const kind of enemyKinds) {
        const { uniforms } = breeds[kind].mesh.material
        uniforms.flashes.value = flashes
        uniforms.gain.value = looks[kind].gain * brightness
      }
    },
    /** Drawn ground position after wall clearance, shared by the body and its shadow. */
    at: (id: number) => gaits.at(id),
    /** `dt` drives the clips and is 0 while held. `lead` extrapolates sub-tick motion for
     * displays faster than 60 Hz. */
    update(
      list: Enemy[],
      tick: number,
      dt: number,
      lead: number,
      sees: (x: number, z: number, r: number) => boolean,
    ) {
      const counts = {} as Record<EnemyKind, number>
      for (const kind of enemyKinds) counts[kind] = 0
      const now = tick / 60 + lead
      gaits.update(list, tick, dt, lead, clipsOf)
      for (const e of list) {
        const breed = breeds[e.kind],
          look = looks[e.kind],
          boss = isBoss(e.kind)
        const i = counts[e.kind]
        const { x, z, a, b, blend } = gaits.at(e.id)!
        if (i >= breed.capacity || !sees(x, z, boss ? 5 : 2)) continue
        counts[e.kind]++
        const hover = look.lift ? look.lift + Math.sin(now * 2.6 + e.id) * 0.14 : 0
        // The packed raptures look down -Z.
        breed.place.setXYZW(i, x, hover, z, e.yaw + Math.PI)
        breed.pose.setXYZW(i, a, b, blend, Math.max(0, 1 - (tick - e.hitAt) / 7) * (boss ? 0.35 : 0.8))
      }
      for (const kind of enemyKinds) {
        const breed = breeds[kind]
        const n = counts[kind]
        const geometry = breed.mesh.geometry as T.InstancedBufferGeometry
        geometry.instanceCount = n
        breed.mesh.visible = n > 0
        for (const attribute of [breed.place, breed.pose]) {
          attribute.clearUpdateRanges()
          attribute.addUpdateRange(0, n * 4)
          attribute.needsUpdate = n > 0
        }
      }
    },
    dispose() {
      for (const breed of Object.values(breeds)) breed.dispose()
    },
  }
}
export type Horde = Awaited<ReturnType<typeof createHorde>>
