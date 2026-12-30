import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import type { Enemy } from '../../simulation/survival'
import { type EnemyKind, enemyKinds, survivalRules } from '../../simulation/survival-data'

/** Size, flight height and stride length for each packed rapture. */
const looks: Record<
  EnemyKind,
  { id: string; scale: number; lift: number; stride: number; tile: number; gain: number }
> = {
  strider: { id: 'mmg001', scale: 0.56, lift: 0, stride: 2.6, tile: 256, gain: 1.05 },
  crawler: { id: 'mmg004', scale: 0.62, lift: 0, stride: 2.3, tile: 256, gain: 1.2 },
  biter: { id: 'bmg001', scale: 0.55, lift: 0, stride: 3.2, tile: 256, gain: 1.35 },
  flyer: { id: 'mma001', scale: 0.62, lift: 1.25, stride: 5, tile: 256, gain: 1.15 },
  elite: { id: 'mcg001', scale: 0.52, lift: 0, stride: 3.4, tile: 256, gain: 1.15 },
  boss: { id: 'bbg002', scale: 0.4, lift: 0, stride: 5, tile: 1024, gain: 1.35 },
}
const clipNames = ['move', 'attack', 'dash'] as const
type ClipName = (typeof clipNames)[number]
interface Clip {
  start: number
  frames: number
  seconds: number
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

  const clips: Partial<Record<ClipName, Clip>> = {}
  let frames = 0
  for (const name of clipNames) {
    const clip = gltf.animations.find((c) => c.name === name)
    if (!clip) continue
    const count = Math.min(36, Math.max(6, Math.ceil(clip.duration * 16)))
    clips[name] = { start: frames, frames: count, seconds: clip.duration }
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
      action.time = (span.seconds * f) / span.frames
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
  const capacity = kind === 'boss' ? 2 : kind === 'elite' ? 8 : survivalRules.maxEnemies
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
  return {
    setGraphics(flashes: number, brightness: number) {
      for (const kind of enemyKinds) {
        const { uniforms } = breeds[kind].mesh.material
        uniforms.flashes.value = flashes
        uniforms.gain.value = looks[kind].gain * brightness
      }
    },
    /** `lead` extrapolates sub-tick motion for displays faster than 60 Hz. */
    update(
      list: Enemy[],
      tick: number,
      lead: number,
      sees: (x: number, z: number, r: number) => boolean,
    ) {
      const counts = {} as Record<EnemyKind, number>
      for (const kind of enemyKinds) counts[kind] = 0
      const now = tick / 60 + lead
      for (const e of list) {
        const breed = breeds[e.kind],
          look = looks[e.kind]
        const i = counts[e.kind]
        const x = e.x + (e.vx + e.px) * lead,
          z = e.z + (e.vz + e.pz) * lead
        if (i >= breed.capacity || !sees(x, z, e.kind === 'boss' ? 5 : 2)) continue
        counts[e.kind]++
        const dashing = e.move?.type === 'dash' && tick >= e.move.at && breed.clips.dash
        const attacking = tick < e.attackUntil && breed.clips.attack
        const clip = dashing || attacking || breed.clips.move!
        const pace = Math.hypot(e.vx, e.vz) / look.stride
        const time =
          clip === breed.clips.attack && e.kind !== 'boss'
            ? // Short recoil clips play once across the attack window.
              clip.seconds * (1 - Math.min(1, (e.attackUntil - tick) / 26))
            : now * (clip === breed.clips.move ? Math.max(0.55, pace) : 1) + e.id * 0.37
        const at = ((time / clip.seconds) * clip.frames) % clip.frames
        const frame = Math.floor(at)
        const hover = look.lift ? look.lift + Math.sin(now * 2.6 + e.id) * 0.14 : 0
        // The packed raptures look down -Z.
        breed.place.setXYZW(i, x, hover, z, e.yaw + Math.PI)
        breed.pose.setXYZW(
          i,
          clip.start + frame,
          clip.start + ((frame + 1) % clip.frames),
          at - frame,
          Math.max(0, 1 - (tick - e.hitAt) / 7) * (e.kind === 'boss' ? 0.35 : 0.8),
        )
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
