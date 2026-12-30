import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { versionedAsset } from '../../assets/version'

const capacity = 32
/** Pod length in metres. The baked model is one unit long. */
const size = 1.6
/** Leans each pod's mirror face from straight up toward the 54° camera. */
const lean = T.MathUtils.degToRad(24)

/**
 * Cinderella's floating Glass Slippers, one draw call for every player's pods.
 * Baked by `tools/survival/extract_glass_slipper.py`. Nothing draws until `ready` resolves.
 */
export function createSlippers(scene: T.Scene, half: boolean) {
  const material = new T.MeshLambertMaterial({
    color: 0xc4e6ff,
    emissive: 0x86c8ff,
    emissiveIntensity: 0.75,
  })
  const mesh = new T.InstancedMesh(new T.BufferGeometry(), material, capacity)
  mesh.name = 'glass-slippers'
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled = false
  mesh.visible = false
  mesh.count = 0
  scene.add(mesh)
  const matrix = new T.Matrix4(),
    spin = new T.Quaternion(),
    turn = new T.Euler(),
    at = new T.Vector3(),
    scale = new T.Vector3(size, size, size)
  let disposed = false

  function release(map: T.Texture | null) {
    if (typeof ImageBitmap !== 'undefined' && map?.image instanceof ImageBitmap) map.image.close()
    map?.dispose()
  }
  async function load() {
    const gltf = await new GLTFLoader().loadAsync(versionedAsset('/survival/glass-slipper.glb'))
    const pod = gltf.scene.getObjectByProperty('isMesh', true) as
      | T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
      | undefined
    if (!pod) throw Error('Glass Slipper model has no mesh')
    const { map } = pod.material
    pod.material.dispose()
    if (disposed) {
      pod.geometry.dispose()
      release(map)
      return
    }
    if (map) map.anisotropy = half ? 1 : 4
    material.map = material.emissiveMap = map
    material.needsUpdate = true
    mesh.geometry.dispose()
    // Lay the pod flat: mirror face up, narrow blade tip along +z.
    mesh.geometry = pod.geometry.rotateX(-Math.PI / 2)
    mesh.visible = true
  }

  return {
    ready: load(),
    setCount(count: number) {
      mesh.count = Math.min(capacity, count)
    },
    /** `angle` is the orbit angle: the blade tip points along (sin angle, cos angle), away from the hero. */
    setAt(index: number, x: number, y: number, z: number, angle: number, pitch = lean) {
      if (index >= capacity) return
      matrix.compose(at.set(x, y, z), spin.setFromEuler(turn.set(pitch, angle, 0)), scale)
      mesh.setMatrixAt(index, matrix)
    },
    /** Upload this frame's transforms. */
    commit() {
      mesh.instanceMatrix.needsUpdate = true
    },
    dispose() {
      if (disposed) return
      disposed = true
      mesh.removeFromParent()
      mesh.geometry.dispose()
      mesh.dispose()
      release(material.map)
      material.dispose()
    },
  }
}
