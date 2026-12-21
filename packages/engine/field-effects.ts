import * as T from 'three'
import type { GameEvent, Match } from '../simulation/types'

export type BurstKind = 'default' | 'wall' | 'body' | 'head' | 'blast'

interface ParticleBurst {
  x: number
  y: number
  z: number
  born: number
  color: number
  kind: BurstKind
  dirX: number
  dirY: number
  dirZ: number
}

/** Bounded instanced burst pool shared by impacts, hits, blasts, dashes and rocket trails. */
export class FieldEffects {
  readonly mesh = new T.InstancedMesh(
    new T.OctahedronGeometry(0.09),
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.92 }),
    320,
  )
  private particles: ParticleBurst[] = []
  private color = new T.Color()
  private matrix = new T.Matrix4()

  constructor(scene: T.Scene) {
    this.mesh.frustumCulled = false
    scene.add(this.mesh)
  }

  push(
    x: number,
    y: number,
    z: number,
    born: number,
    color: number,
    kind: BurstKind = 'default',
    dirX = 0,
    dirY = 0,
    dirZ = 0,
  ) {
    this.particles.push({ x, y, z, born, color, kind, dirX, dirY, dirZ })
    while (this.particles.length > 32) this.particles.shift()
  }

  fromEvent(e: GameEvent, t: number, dustColor?: number) {
    if (!['impact', 'hit', 'death', 'dash', 'blast', 'pickup', 'skill'].includes(e.type)) return
    const y = e.y ?? 0.7
    if (e.type === 'hit') {
      const head = Boolean(e.head)
      const [dx, dy, dz] = e.direction ?? [0, 0, 0]
      const len = Math.hypot(dx, dy, dz) || 1
      this.push(
        e.x,
        y,
        e.z,
        t,
        head ? 0xffe46b : 0xff4658,
        head ? 'head' : 'body',
        dx / len,
        dy / len,
        dz / len,
      )
      return
    }
    if (e.type === 'impact') {
      const [dx, dy, dz] = e.direction ?? [0, 0, 0]
      const len = Math.hypot(dx, dy, dz) || 1
      this.push(e.x, y, e.z, t, dustColor ?? 0xd8c8a8, 'wall', -dx / len, -dy / len, -dz / len)
      return
    }
    this.push(
      e.x,
      y,
      e.z,
      t,
      e.type === 'dash' ? 0x44ffff : e.type === 'blast' ? 0xff5a1f : 0xffbe47,
      e.type === 'blast' ? 'blast' : 'default',
    )
    if (e.type === 'blast') this.push(e.x, y + 0.35, e.z, t - 0.04, 0xffd466, 'blast')
  }

  update(s: Match, t: number) {
    if (s.tick % 2 === 0) {
      for (const b of s.bullets) {
        if (b.kind === 'RL') this.push(b.x, b.y + (b.deck ?? 0), b.z, t - 0.14, 0xd8cfc4)
      }
    }
    this.particles = this.particles.filter((v) => t - v.born < 0.38)
    let n = 0
    for (const v of this.particles) {
      const age = t - v.born
      if (v.kind === 'body' || v.kind === 'head') {
        // Quick white flash core + directional spray along the bullet path.
        if (age < 0.09) {
          const flashScale = (v.kind === 'head' ? 2.5 : 1.9) * (1 - age / 0.09)
          this.matrix.makeScale(flashScale, flashScale, flashScale).setPosition(v.x, v.y, v.z)
          this.mesh.setMatrixAt(n, this.matrix)
          this.mesh.setColorAt(n++, this.color.setHex(0xffffff))
        }
        const count = v.kind === 'head' ? 9 : 8
        for (let i = 0; i < count && n < 320; i++) {
          const spread = (i - count / 2) * 0.42
          const speed = 3.2 + (i % 3) * 1.4
          const px = v.x + (v.dirX * speed + Math.sin(i * 2.1) * 1.8) * age
          const py = v.y + (v.dirY * speed + 2.4 + Math.cos(i * 1.7) * 1.1) * age - 10 * age * age
          const pz = v.z + (v.dirZ * speed + Math.cos(i * 2.1 + spread) * 1.8) * age
          const sc = Math.max(0.05, 1.05 - age * 2.5)
          this.matrix.makeScale(sc * 0.85, sc * 1.35, sc * 0.85).setPosition(px, py, pz)
          this.mesh.setMatrixAt(n, this.matrix)
          this.mesh.setColorAt(
            n++,
            this.color.setHex(v.kind === 'head' && i % 2 === 0 ? 0xffffff : v.color),
          )
        }
        continue
      }
      if (v.kind === 'wall') {
        // Rebounding sparks + 1 soft dust puff.
        for (let i = 0; i < 7 && n < 320; i++) {
          const speed = 3.6 + (i % 3) * 1.3
          const px = v.x + (v.dirX * speed + Math.sin(i * 2.7) * 2.2) * age
          const py = v.y + (v.dirY * speed + 2.8) * age - 13 * age * age
          const pz = v.z + (v.dirZ * speed + Math.cos(i * 2.7) * 2.2) * age
          const sc = Math.max(0.05, 0.9 - age * 2.2)
          this.matrix.makeScale(sc * 0.45, sc * 1.4, sc * 0.45).setPosition(px, py, pz)
          this.mesh.setMatrixAt(n, this.matrix)
          this.mesh.setColorAt(n++, this.color.setHex(i < 5 ? 0xfff3d6 : v.color))
        }
        if (n < 320) {
          const puff = 1.4 + age * 4
          this.matrix.makeScale(puff, puff, puff).setPosition(v.x, v.y + age * 0.9, v.z)
          this.mesh.setMatrixAt(n, this.matrix)
          this.mesh.setColorAt(n++, this.color.setHex(v.color))
        }
        continue
      }
      for (let i = 0; i < 10 && n < 320; i++) {
        this.matrix
          .makeScale(1 - age * 2, 1.5 - age * 3, 1 - age * 2)
          .setPosition(
            v.x + Math.sin(i * 2.4) * age * 4,
            v.y + age * 4 - age * 12 * age,
            v.z + Math.cos(i * 2.4) * age * 4,
          )
        this.mesh.setMatrixAt(n, this.matrix)
        this.mesh.setColorAt(n++, this.color.setHex(v.color))
      }
    }
    this.mesh.count = n
    this.mesh.instanceMatrix.needsUpdate = true
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true
  }
}
