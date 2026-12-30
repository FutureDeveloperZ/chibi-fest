import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import type { graphicsPreset } from '../../progression'
import { environmentUrl, halfTextures, textureProfile } from '../texture-set'

const haze = 0x9fb9c9
/** Anything between the camera and the street around the survivor dissolves. */
export interface Cutaway {
  hero: { value: T.Vector3 }
  /** Ground half-extents kept clear of tall structures, in metres. */
  span: { value: T.Vector2 }
}
/** Taller than every small rapture, so street cover keeps its shape. */
const cutHeight = 2.4

function streetGrain(shader: T.WebGLProgramParametersWithUniforms) {
  // The source ground is painted for a distant camera. Grain holds up close.
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
      varying vec3 vStreet;
      float grain(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        vec4 h = fract(sin(vec4(0.0, 1.0, 57.0, 58.0) + dot(mod(i, 289.0), vec2(1.0, 57.0))) * 43758.5453);
        return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y);
      }`,
    )
    .replace(
      '#include <map_fragment>',
      `#include <map_fragment>
      diffuseColor.rgb *= 0.86 + 0.16 * grain(vStreet.xz * 9.0) + 0.13 * grain(vStreet.xz * 27.0);`,
    )
}
function cutaway(shader: T.WebGLProgramParametersWithUniforms, uniforms: Cutaway) {
  Object.assign(shader.uniforms, { cutHero: uniforms.hero, cutSpan: uniforms.span })
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      '#include <common>\nvarying vec3 vStreet;\nuniform vec3 cutHero;\nuniform vec2 cutSpan;',
    )
    .replace(
      '#include <clipping_planes_fragment>',
      `#include <clipping_planes_fragment>
      {
        // Follow this pixel's ray down to the street and ask what it would hide.
        vec3 ray = vStreet - cameraPosition;
        vec2 street = vStreet.xz - ray.xz * (vStreet.y / min(ray.y, -0.01));
        vec2 off = street - cutHero.xz;
        float tall = smoothstep(${cutHeight.toFixed(1)}, ${(cutHeight + 0.5).toFixed(1)}, vStreet.y);
        // Facades behind the survivor hide little and give the city its skyline.
        float front = smoothstep(-4.5, -1.5, vStreet.z - cutHero.z);
        float wide = tall * front * (1.0 - smoothstep(0.82, 1.0, length(off / cutSpan)));
        float near = step(0.6, vStreet.y) * step(0.0, vStreet.z - cutHero.z) * (1.0 - smoothstep(0.8, 1.7, length(off)));
        float open = max(wide, near * 0.8);
        vec2 cell = mod(floor(gl_FragCoord.xy), 4.0);
        float order = mod(cell.x * 2.0 + cell.y * 5.0 + floor(cell.x * 0.5) * 3.0, 8.0) / 8.0;
        if (open > order + 0.03) discard;
      }`,
    )
}

export type SurvivalGraphics = ReturnType<typeof graphicsPreset> & { brightness: number }

/** Ruined Mega-City. Geometry and collision both come from tools/survival/build.py. */
export function survivalScene(scene: T.Scene, quality: number, settings: SurvivalGraphics) {
  const root = new T.Group()
  const half = halfTextures(quality)
  const textures = new Set<T.Texture>()
  const maps = new Map<string, Promise<T.Texture>>()
  const materials: T.Material[] = []
  const cut: Cutaway = { hero: { value: new T.Vector3() }, span: { value: new T.Vector2(17, 11) } }
  const fog = new T.Fog(haze, 34, 74)
  scene.background = new T.Color(haze)
  const sky = new T.HemisphereLight(0xe3f1ff, 0x6d7468, 2.1)
  const sun = new T.DirectionalLight(0xffe3bd, 2.3)
  const offset = new T.Vector3(-13, 26, 11)
  const frame = sun.shadow.camera
  frame.left = frame.bottom = -23
  frame.right = frame.top = 23
  frame.far = 70
  sun.shadow.mapSize.setScalar(2048)
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.05
  sun.shadow.intensity = 0.72
  const water = new T.Mesh(
    new T.PlaneGeometry(1100, 1100).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0x33616f }),
  )
  water.position.y = -7.5
  root.add(sky, sun, sun.target, water)
  scene.add(root)
  let disposed = false

  const loader = new T.TextureLoader()
  async function load(texture: string) {
    const map = await loader.loadAsync(environmentUrl(`megacity-${texture}.webp`, half))
    // glTF texture coordinates start at the top left.
    map.flipY = false
    map.colorSpace = T.SRGBColorSpace
    map.wrapS = map.wrapT = T.RepeatWrapping
    map.anisotropy = quality >= 3 ? 4 : 1
    textures.add(map)
    return map
  }
  async function material(name: string) {
    const [kind, texture] = name.split('__')
    // Ground, props and leaves often share one source sheet.
    const pending = maps.get(texture) ?? load(texture)
    maps.set(texture, pending)
    const map = await pending
    const leaf = kind === 'leaf'
    const result = new T.MeshLambertMaterial({
      map,
      alphaTest: leaf ? 0.45 : 0,
      side: leaf ? T.DoubleSide : T.FrontSide,
    })
    result.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vStreet;')
        .replace(
          '#include <project_vertex>',
          '#include <project_vertex>\nvStreet = (modelMatrix * vec4(transformed, 1.0)).xyz;',
        )
      if (kind === 'ground') streetGrain(shader)
      else cutaway(shader, cut)
    }
    result.customProgramCacheKey = () => (kind === 'ground' ? 'survival-ground' : 'survival-prop')
    materials.push(result)
    return result
  }
  const ready = (async () => {
    const { scene: city } = await new GLTFLoader()
      .setMeshoptDecoder(MeshoptDecoder)
      .loadAsync('/environment/megacity.glb')
    const meshes: T.Mesh[] = []
    city.traverse((node) => {
      if (node instanceof T.Mesh) meshes.push(node)
    })
    const names = [...new Set(meshes.map((m) => (m.material as T.Material).name))]
    const built = new Map(
      await Promise.all(names.map(async (name) => [name, await material(name)] as const)),
    )
    for (const mesh of meshes) {
      const source = mesh.material as T.Material
      const name = source.name
      source.dispose()
      mesh.material = built.get(name)!
      mesh.receiveShadow = true
      mesh.castShadow = !name.startsWith('ground')
      mesh.updateMatrixWorld(true)
      mesh.matrixAutoUpdate = false
    }
    root.add(city)
    if (disposed) release()
  })()
  function setGraphics(p: typeof settings) {
    scene.fog = p.fog ? fog : null
    sun.castShadow = p.shadows
    sun.intensity = (p.sunlight ? 3.3 : 1) * p.brightness
    sky.intensity = 2.7 * p.brightness
  }
  setGraphics(settings)
  function release() {
    root.traverse((node) => {
      if (node instanceof T.Mesh) node.geometry.dispose()
    })
    for (const texture of textures) texture.dispose()
    for (const item of materials) item.dispose()
    water.material.dispose()
    sun.dispose()
    sky.dispose()
    root.removeFromParent()
  }
  return {
    ready,
    cut,
    setGraphics,
    textureProfile: () => textureProfile(textures, half),
    follow(x: number, z: number) {
      // Step the shadow frame by whole texels so building edges do not crawl.
      const texel = 46 / 2048
      const sx = Math.round(x / texel) * texel,
        sz = Math.round(z / texel) * texel
      sun.target.position.set(sx, 0, sz)
      sun.position.copy(sun.target.position).add(offset)
      water.position.x = x
      water.position.z = z
    },
    dispose() {
      if (disposed) return
      disposed = true
      release()
    },
  }
}
export type SurvivalScene = ReturnType<typeof survivalScene>
