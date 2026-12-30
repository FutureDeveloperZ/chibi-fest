import * as T from 'three'
import type { Match } from '../simulation/types'
import { weapons } from '../simulation/weapons'

const spec = weapons.BLADE

function createRocketMesh() {
  const g = new T.Group()
  const bodyMat = new T.MeshStandardMaterial({ color: 0x4b5548, roughness: 0.55, metalness: 0.35 })
  const tipMat = new T.MeshStandardMaterial({ color: 0xc83228, roughness: 0.45, metalness: 0.25 })
  const finMat = new T.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.6, metalness: 0.5 })
  const flameMat = new T.MeshBasicMaterial({
    color: 0xffaa33,
    transparent: true,
    opacity: 0.92,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })

  const body = new T.Mesh(new T.CylinderGeometry(0.055, 0.055, 0.42, 8), bodyMat)
  body.rotation.x = Math.PI / 2
  g.add(body)

  const tip = new T.Mesh(new T.ConeGeometry(0.062, 0.18, 8), tipMat)
  tip.rotation.x = Math.PI / 2
  tip.position.z = 0.29
  g.add(tip)

  for (const rot of [0, Math.PI / 2]) {
    const fin = new T.Mesh(new T.BoxGeometry(0.22, 0.015, 0.12), finMat)
    fin.rotation.z = rot
    fin.position.z = -0.18
    g.add(fin)
  }

  const flame = new T.Mesh(new T.ConeGeometry(0.075, 0.36, 7), flameMat)
  flame.rotation.x = -Math.PI / 2
  flame.position.z = -0.38
  flame.name = 'flame'
  g.add(flame)

  g.visible = false
  return g
}

/** Sword wave: a crescent bowed forward (+Z), with a hot leading edge and a fading tail. */
function crescentGeometry() {
  const steps = 18
  const position: number[] = []
  const color: number[] = []
  const index: number[] = []
  // Leading edge, core and two tails. The tails split up and down so it never turns edge-on.
  const rows = [
    { z: 0, y: 0, tone: [1, 0.42, 0.42] },
    { z: -0.1, y: 0, tone: [0.8, 0.03, 0.06] },
    { z: -0.6, y: 0.17, tone: [0, 0, 0] },
    { z: -0.6, y: -0.17, tone: [0, 0, 0] },
  ]
  for (let i = 0; i <= steps; i++) {
    const a = ((i / steps) * 2 - 1) * 1.25
    const taper = Math.cos((a / 1.25) * (Math.PI / 2)) ** 0.7
    for (const { z, y, tone } of rows) {
      const r = 1.05 + z * taper
      position.push(Math.sin(a) * r, y * taper, Math.cos(a) * r - 1.05)
      color.push(...tone.map((v) => v * (0.25 + 0.75 * taper)))
    }
    if (i === steps) continue
    const n = i * rows.length
    for (const [p, q] of [
      [0, 1],
      [1, 2],
      [1, 3],
    ])
      index.push(n + p, n + q, n + p + 4, n + q, n + q + 4, n + p + 4)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(color, 3))
  geometry.setIndex(index)
  return geometry
}

/** One batch for in-flight streaks, one for sword waves, plus pooled 3D warheads for launchers. */
export class Tracers {
  private readonly head = new T.Vector3()
  private readonly tail = new T.Vector3()
  private readonly muzzle = new T.Vector3()
  private readonly remoteMuzzle = new T.Vector3()
  private readonly forward = new T.Vector3()
  private readonly zAxis = new T.Vector3(0, 0, 1)
  private readonly stamp = new T.Object3D()
  private readonly tint = new T.Color()
  private readonly rockets: T.Group[] = []
  readonly pool = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
    512,
  )
  private readonly waves = new T.InstancedMesh(
    crescentGeometry(),
    new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
    }),
    24,
  )
  constructor() {
    this.pool.frustumCulled = this.waves.frustumCulled = false
    this.waves.count = 0
    this.pool.add(this.waves)
    for (let i = 0; i < 16; i++) {
      const r = createRocketMesh()
      this.rockets.push(r)
      this.pool.add(r)
    }
  }
  update(
    s: Match,
    eye: T.PerspectiveCamera,
    slot: number,
    origin?: T.Vector3,
    remoteOrigin?: (owner: number, out: T.Vector3) => boolean,
  ) {
    const { head, tail, muzzle, remoteMuzzle, forward, stamp, pool, rockets } = this
    eye.updateMatrixWorld()
    if (origin) {
      muzzle
        .set(origin.x, origin.y, 0)
        .unproject(eye)
        .sub(eye.position)
        .normalize()
        .multiplyScalar(0.54)
        .add(eye.position)
    }
    let streakCount = 0
    let rocketCount = 0
    let waveCount = 0
    const pulse = 0.85 + 0.3 * Math.sin(performance.now() * 0.045)
    for (let i = 0; i < s.bullets.length; i++) {
      const b = s.bullets[i]
      forward.set(b.vx, b.vy, b.vz).normalize()
      head.set(b.x, b.y + (b.deck ?? 0), b.z)
      if (b.kind === 'RL') {
        if (rocketCount < rockets.length) {
          const r = rockets[rocketCount++]
          r.visible = true
          r.position.copy(head)
          r.quaternion.setFromUnitVectors(this.zAxis, forward)
          const flame = r.getObjectByName('flame')
          if (flame) flame.scale.set(1, pulse, 1)
        }
        continue
      }
      if (b.kind === 'BLADE') {
        if (waveCount >= 24) continue
        const age = spec.range / spec.speed - b.life
        // The player's own sword trail covers the first moments of their wave.
        if (origin && b.owner === slot && age < 0.06) continue
        stamp.position.copy(head)
        stamp.quaternion.setFromUnitVectors(this.zAxis, forward)
        // Lean with the cut, and open out of the sword instead of appearing at full size.
        stamp.rotateZ(-0.32)
        stamp.scale.setScalar(Math.min(1, 0.35 + age * 5))
        stamp.updateMatrix()
        this.waves.setMatrixAt(waveCount++, stamp.matrix)
        continue
      }
      if (streakCount >= 512) continue
      tail.copy(head).addScaledVector(forward, -0.68)
      if (origin && b.owner === slot) {
        const d = head.distanceTo(eye.position)
        if (d < 0.4) head.copy(eye.position).addScaledVector(forward, 0.4)
        tail.lerp(muzzle, Math.max(0, 1 - d / 4))
      } else if (remoteOrigin?.(b.owner, remoteMuzzle)) {
        const d = head.distanceTo(remoteMuzzle)
        if (d < 4) tail.lerp(remoteMuzzle, Math.max(0, 1 - d / 4))
      }
      const width = origin ? 0.026 : 0.094
      stamp.position.lerpVectors(head, tail, 0.5)
      stamp.scale.set(width, width, Math.max(0.04, head.distanceTo(tail)))
      stamp.quaternion.setFromUnitVectors(this.zAxis, forward.subVectors(head, tail).normalize())
      stamp.updateMatrix()
      pool.setMatrixAt(streakCount, stamp.matrix)
      pool.setColorAt(streakCount, this.tint.setHex(b.owner === slot ? 0xffdc72 : 0xff795f))
      streakCount++
    }
    for (let i = rocketCount; i < rockets.length; i++) rockets[i].visible = false
    this.waves.count = waveCount
    if (waveCount) this.waves.instanceMatrix.needsUpdate = true
    pool.count = streakCount
    pool.instanceMatrix.needsUpdate = true
    if (pool.instanceColor) pool.instanceColor.needsUpdate = true
  }
}
