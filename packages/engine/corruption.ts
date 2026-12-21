import * as T from 'three'
import { type Character, isDefaultWeaponMesh } from '../characters'
import { withZombieShuffle } from '../characters/zombie-shuffle'

/** Keep the unmodified character available to a survivor wearing the same outfit. */
export function corrupted(actor: Character, seed = 0) {
  const overrides = new Set<T.Material>()
  const skin = (original: T.Material) => {
    const m = original.clone()
    if (m instanceof T.MeshBasicMaterial || m instanceof T.MeshStandardMaterial)
      m.color.multiply(new T.Color(0xba88e5))
    overrides.add(m)
    return m
  }
  actor.setDefaultWeaponHidden(true)
  actor.root.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    if (isDefaultWeaponMesh(o)) {
      // Exclude equipment from every clip, including the barricade lunge.
      o.layers.mask = 0
      return
    }
    o.material = Array.isArray(o.material) ? o.material.map(skin) : skin(o.material)
  })
  const shuffler = withZombieShuffle(actor, { seed })
  const geometry = new T.BufferGeometry()
  const motes = new T.BufferAttribute(new Float32Array(12 * 3), 3)
  geometry.setAttribute('position', motes)
  const material = new T.PointsMaterial({
    color: 0xde5bff,
    size: 0.045,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  const cloud = new T.Points(geometry, material)
  cloud.frustumCulled = false
  shuffler.root.add(cloud)
  let t = 0
  return {
    ...shuffler,
    update(dt: number) {
      shuffler.update(dt)
      t += dt
      for (let i = 0; i < motes.count; i++) {
        const k = (i * 0.618 + t * 0.58) % 1
        const a = i * 2.4 + t * 1.9
        const radius = 0.37 + 0.27 * Math.sin(k * Math.PI)
        motes.setXYZ(i, Math.cos(a) * radius, 0.12 + k * 1.64, Math.sin(a) * radius)
      }
      motes.needsUpdate = true
    },
    dispose() {
      material.dispose()
      geometry.dispose()
      overrides.forEach((m) => m.dispose())
      shuffler.dispose()
    },
  }
}
