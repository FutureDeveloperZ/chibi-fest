import * as T from 'three'
import type { GameEvent } from '../simulation/types'

export const surfaces = {
  stone: {
    cutoff: 2600,
    stretch: 1,
    edge: 0xbda996,
    dust: 0xa08674,
    size: 0.128,
  },
  timber: {
    cutoff: 1300,
    stretch: 1.4,
    edge: 0xd39863,
    dust: 0x95643c,
    size: 0.142,
  },
  metal: {
    cutoff: 6400,
    stretch: 1,
    edge: 0xced1d5,
    dust: 0xffbb58,
    size: 0.095,
  },
  fabric: {
    cutoff: 680,
    stretch: 1.1,
    edge: 0x8c7269,
    dust: 0x684a41,
    size: 0.11,
  },
  glass: {
    cutoff: 8100,
    stretch: 1.18,
    edge: 0xb9eaff,
    dust: 0x98d7f5,
    size: 0.15,
  },
}
export function surface(tile: number) {
  switch (tile) {
    case 1:
    case 6:
      return surfaces.timber
    case 3:
    case 11:
      return surfaces.metal
    case 2:
    case 7:
    case 9:
      return surfaces.fabric
    case 16:
      return surfaces.glass
    default:
      return surfaces.stone
  }
}

function crater() {
  const pixels = new Uint8Array(64 * 64 * 4)
  for (let i = 0; i < 4096; i++) {
    const x = (i % 64) - 31.5,
      y = Math.floor(i / 64) - 31.5
    const a = Math.atan2(y, x)
    const r = Math.hypot(x, y) * (1 + 0.08 * Math.sin(7 * a) + 0.07 * Math.cos(13 * a))
    const grain = ((i * 7919) % 139) / 139
    const value = r < 10 ? 16 : r < 15 ? 58 : 130 + 125 * grain
    pixels.set([value, value, value, r < 14 ? 255 : Math.max(0, (24 + grain * 5 - r) * 15)], i * 4)
  }
  const map = new T.DataTexture(pixels, 64, 64)
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

type Mark = {
  mesh: T.Mesh
  relative: T.Matrix4
  expires: number
  color: T.Color
}
const axis = new T.Vector3(0, 0, 1)
const samples = [
  [-0.5, -0.5],
  [0.5, -0.5],
  [-0.5, 0.5],
  [0.5, 0.5],
  [0, -0.5],
  [0, 0.5],
  [-0.5, 0],
  [0.5, 0],
]
export class Impacts {
  readonly batch: T.InstancedMesh
  /** Visible point and outward normal of the surface found by the last successful `add`. */
  readonly contact = { point: new T.Vector3(), normal: new T.Vector3() }
  private marks: (Mark | undefined)[] = []
  private next = 0
  private stamp = new T.Object3D()
  private matrix = new T.Matrix4()
  private ray = new T.Raycaster()
  private targets: T.Mesh[] = []
  constructor(private capacity = 128) {
    this.batch = new T.InstancedMesh(
      new T.PlaneGeometry(),
      new T.MeshBasicMaterial({
        map: crater(),
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -2,
      }),
      capacity,
    )
    this.batch.count = 0
    this.batch.frustumCulled = false
    this.batch.name = 'Bullet impacts'
  }
  bind(root: T.Object3D) {
    this.targets.length = 0
    root.updateWorldMatrix(true, true)
    root.traverse((o) => {
      if (o instanceof T.Mesh && o.material instanceof T.ShaderMaterial && o.material.uniforms.muzzle) {
        o.geometry.computeBoundingBox()
        this.targets.push(o)
      }
    })
  }
  constrainMuzzle(eye: T.Vector3, source: T.Vector3) {
    const { ray } = this
    ray.ray.origin.copy(eye)
    ray.ray.direction.subVectors(source, eye)
    ray.far = ray.ray.direction.length()
    if (!ray.far) return
    ray.ray.direction.normalize()
    const wall = ray.intersectObjects(this.targets, false).find((hit) => visible(hit.object))
    if (wall) ray.ray.at(Math.max(0, wall.distance - 0.025), source)
  }
  add(e: GameEvent, time: number) {
    if (!e.direction || e.y === undefined) return
    const { ray, stamp } = this
    const dir = ray.ray.direction.fromArray(e.direction).normalize()
    ray.ray.origin.set(e.x, e.y, e.z).addScaledVector(dir, -0.58)
    ray.far = 1.16
    // Resolve the visual face near the authoritative hit, never through an unrelated wall.
    const contacts = ray.intersectObjects(this.targets, false)
    let closest: T.Intersection | undefined
    for (const candidate of contacts) {
      if (!candidate.face || !visible(candidate.object)) continue
      if (!closest || Math.abs(candidate.distance - 0.58) < Math.abs(closest.distance - 0.58))
        closest = candidate
    }
    if (!(closest?.object instanceof T.Mesh)) return
    // A gate's sign or raised trim may sit ahead of its collision face.
    // Pick the exposed skin of that same assembly, never an unrelated prop.
    const mesh = closest.object
    const hit = contacts.find((c) => c.object === mesh && c.face)
    if (!hit?.face) return
    const normal = hit.face.normal
      .clone()
      .applyNormalMatrix(new T.Matrix3().getNormalMatrix(mesh.matrixWorld))
    if (normal.dot(dir) > 0) normal.negate()
    this.contact.point.copy(hit.point)
    this.contact.normal.copy(normal)
    const attrs = mesh.geometry.attributes
    const tile =
      attrs.paintID?.getW(hit.face.a) ?? Math.round((attrs.color?.getW(hit.face.a) ?? 0) * 255)
    const finish = surface(tile >= 30 ? tile - 30 : tile)
    const size = finish.size * (0.9 + 0.17 * Math.sin(this.next * 17))
    stamp.position.copy(hit.point).addScaledVector(normal, 0.002)
    stamp.quaternion.setFromUnitVectors(axis, normal)
    stamp.rotateZ(this.next * 2.4)
    stamp.scale.set(size, size * finish.stretch, 1)
    stamp.updateMatrix()
    const relative = mesh.matrixWorld.clone().invert().multiply(stamp.matrix)
    // Project both rotated half-axes into the panel's local space. Ignore
    // its normal axis so the depth offset survives even on zero-thickness planes.
    const bounds = mesh.geometry.boundingBox
    if (bounds) {
      const m = relative.elements
      let scale = 1
      for (let i = 0; i < 3; i++) {
        const extent = (Math.abs(m[i]) + Math.abs(m[i + 4])) / 2
        if (extent < 1e-7) continue
        const room = Math.min(
          bounds.max.getComponent(i) - m[12 + i],
          m[12 + i] - bounds.min.getComponent(i),
        )
        scale = Math.min(scale, room / extent)
      }
      if (scale <= 0) return finish
      if (scale < 1) relative.scale(new T.Vector3(scale, scale, 1))
    }
    // Merged meshes have cutouts and folds inside their bounding box, so
    // shrink the mark until its corners and edges all rest on the same face.
    const fit = this.fit(mesh, relative, normal)
    if (!fit) return finish
    relative.scale(new T.Vector3(fit, fit, 1))
    this.marks[this.next] = {
      mesh,
      relative,
      expires: time + 45,
      color: new T.Color(finish.edge),
    }
    this.next = (this.next + 1) % this.capacity
    return finish
  }
  private fit(mesh: T.Mesh, relative: T.Matrix4, normal: T.Vector3) {
    const { ray } = this
    const world = new T.Matrix4().multiplyMatrices(mesh.matrixWorld, relative)
    const point = new T.Vector3()
    const hitNormal = new T.Vector3()
    const normalMatrix = new T.Matrix3().getNormalMatrix(mesh.matrixWorld)
    for (const scale of [1, 0.7, 0.5, 0.35]) {
      let flush = true
      for (const [x, y] of samples) {
        point.set(x * scale, y * scale, 0).applyMatrix4(world)
        ray.ray.origin.copy(point).addScaledVector(normal, 0.05)
        ray.ray.direction.copy(normal).negate()
        ray.far = 0.1
        const hit = ray.intersectObject(mesh, false)[0]
        if (
          !hit?.face ||
          Math.abs(hitNormal.copy(hit.face.normal).applyMatrix3(normalMatrix).normalize().dot(normal)) <
            0.9
        ) {
          flush = false
          break
        }
      }
      if (flush) return scale
    }
    return 0
  }
  update(time: number) {
    const { batch } = this
    if (!this.marks.length) return
    let count = 0
    for (let i = 0; i < this.marks.length; i++) {
      const mark = this.marks[i]
      if (!mark) continue
      if (time >= mark.expires) {
        this.marks[i] = undefined
        continue
      }
      if (!visible(mark.mesh)) continue
      mark.mesh.updateWorldMatrix(true, false)
      batch.setMatrixAt(count, this.matrix.multiplyMatrices(mark.mesh.matrixWorld, mark.relative))
      batch.setColorAt(count++, mark.color)
    }
    batch.count = count
    if (count) batch.instanceMatrix.needsUpdate = true
    if (count && batch.instanceColor) batch.instanceColor.needsUpdate = true
  }
}
function visible(o: T.Object3D): boolean {
  return o.visible && (!o.parent || visible(o.parent))
}
