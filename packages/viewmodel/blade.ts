import * as T from 'three'

/** Grip point of the sword GLB (-Z tip, +Y cutting edge), one unit long. */
export const bladeGrip = [0, 0.004, 0.386] as const
const tipReach = 0.886

const cutTime = 0.17
const hold = 0.24
const settle = 0.5

/** Seconds a cut stays visible, including the return to rest. */
export const bladeSwingTime = settle

/** Where a cut is at `age` seconds: `sweep` from -1 to 1, and its weight over the resting pose. */
export function bladeCut(age: number) {
  if (!(age < settle)) return { sweep: 1, weight: 0 }
  const k = Math.min(1, age / cutTime)
  return {
    sweep: 1 - 2 * (1 - k) ** 2.2,
    weight: Math.min(1, 0.45 + age / 0.05) * (1 - T.MathUtils.smoothstep(age, hold, settle)),
  }
}

const rest = { position: new T.Vector3(0.09, -0.02, 0.1), rotation: new T.Quaternion() }
rest.rotation.setFromEuler(new T.Euler(0.62, 0.34, 0.12, 'YXZ'))
const up = new T.Vector3()
const forward = new T.Vector3()
const right = new T.Vector3()
const basis = new T.Matrix4()
const turned = new T.Quaternion()
const spot = new T.Vector3()

/** Resting guard and alternating diagonal cuts in view space. */
function pose(age: number, side: number, amount: number, position: T.Vector3, rotation: T.Quaternion) {
  const { sweep, weight } = bladeCut(age)
  const across = sweep * side
  const yaw = across * 1.3
  // The blade falls as it crosses, so consecutive cuts trace an X.
  const pitch = 0.3 - sweep * 0.42
  forward.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch))
  // The cutting edge leads.
  up.set(-Math.cos(yaw) * side, -0.32, Math.sin(yaw) * side)
  right.crossVectors(forward, up).normalize()
  up.crossVectors(right, forward).normalize()
  basis.makeBasis(right, up, forward.clone().negate())
  turned.setFromRotationMatrix(basis)
  spot.set(-0.17 - across * 0.17, 0.05 - sweep * 0.05, -0.06)
  const blend = weight * amount
  position.copy(rest.position).lerp(spot, blend)
  rotation.copy(rest.rotation).slerp(turned, blend)
}

const samples = 16
const trailTime = 0.085

/** First-person sword: it holds the model by the grip and draws the light its cut leaves behind. */
export class BladeView {
  readonly group = new T.Group()
  private hand = new T.Group()
  private trail: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>
  private age = Infinity
  private side = -1
  private length = 1
  private position = new T.Vector3()
  private rotation = new T.Quaternion()
  private point = new T.Vector3()

  constructor() {
    const geometry = new T.BufferGeometry()
    geometry.setAttribute(
      'position',
      new T.BufferAttribute(new Float32Array(samples * 9), 3).setUsage(T.DynamicDrawUsage),
    )
    geometry.setAttribute(
      'color',
      new T.BufferAttribute(new Float32Array(samples * 9), 3).setUsage(T.DynamicDrawUsage),
    )
    const index: number[] = []
    for (let i = 0; i < samples - 1; i++)
      for (const row of [0, 1]) {
        const n = i * 3 + row
        index.push(n, n + 1, n + 3, n + 1, n + 4, n + 3)
      }
    geometry.setIndex(index)
    this.trail = new T.Mesh(
      geometry,
      new T.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        blending: T.AdditiveBlending,
      }),
    )
    this.trail.frustumCulled = false
    this.trail.visible = this.group.visible = false
    this.group.add(this.hand, this.trail)
  }

  hold(model: T.Object3D, scale: number) {
    this.hand.add(model)
    this.length = scale
    model.position.fromArray(bladeGrip).multiplyScalar(-scale)
  }

  swing() {
    this.age = 0
    this.side = -this.side
  }

  update(dt: number, held: boolean, motion: boolean, reducedFlashes: boolean) {
    this.group.visible = held
    if (!held) {
      this.age = Infinity
      return
    }
    // The first frame of a cut draws its start.
    const amount = motion ? 1 : 0.22
    pose(this.age, this.side, amount, this.hand.position, this.hand.quaternion)
    this.trail.visible = motion && this.age > 0 && this.age < cutTime + trailTime
    if (this.trail.visible) this.draw(reducedFlashes ? 0.3 : 1)
    this.age += dt
  }

  private draw(strength: number) {
    const { position, color } = this.trail.geometry.attributes
    const fade = 1 - T.MathUtils.smoothstep(this.age, cutTime * 0.7, cutTime + trailTime)
    for (let i = 0; i < samples; i++) {
      const back = i / (samples - 1)
      pose(Math.max(0, this.age - back * trailTime), this.side, 1, this.position, this.rotation)
      const light = (1 - back) ** 1.6 * fade * strength
      for (const [row, reach] of [0.42, 0.72, tipReach].entries()) {
        this.point
          .set(0, 0.012, -reach * this.length)
          .applyQuaternion(this.rotation)
          .add(this.position)
        position.setXYZ(i * 3 + row, this.point.x, this.point.y, this.point.z)
        const glow = light * [0, 0.55, 1][row]
        color.setXYZ(i * 3 + row, glow, glow * 0.07 * (1 + row), glow * 0.09 * (1 + row))
      }
    }
    position.needsUpdate = color.needsUpdate = true
  }

  dispose() {
    this.trail.geometry.dispose()
    this.trail.material.dispose()
    this.group.clear()
  }
}
