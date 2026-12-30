import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { boxFace, boxPhase, boxRise } from '../simulation/mystery-box'
import type { Match, Player } from '../simulation/types'
import { resolveWeaponVariant, viewScale, type WeaponSkins, weaponClasses } from '../viewmodel/catalog'
import { disposeTree } from './stage'

const loadRange = 7
const dropRange = 26
/** The gun is drawn about a metre wide, so a quarter of the texture memory is enough. */
const texture = 512

function shrink(root: T.Object3D) {
  root.traverse((node) => {
    if (!(node instanceof T.Mesh)) return
    const map: T.Texture | undefined = node.material.map
    const image = map?.image as ImageBitmap | undefined
    if (!map || !image || image.width <= texture || typeof document === 'undefined') return
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = texture
    canvas.getContext('2d')!.drawImage(image, 0, 0, texture, texture)
    const small = map.clone()
    small.source = new T.Source(canvas)
    small.needsUpdate = true
    node.material.map = small
    image.close?.()
    map.dispose()
  })
}

/** Guns cycling above the nearest rolling Mystery Box. One model draws at a time. */
export class BoxDisplay {
  private group = new T.Group()
  private loader = new GLTFLoader()
  private models = new Map<string, T.Group>()
  private failed = new Set<string>()
  private loading = false
  private generation = 0
  private disposed = false

  constructor(scene: T.Scene) {
    this.group.name = 'mystery_box_display'
    this.group.visible = false
    scene.add(this.group)
  }

  /** One decode at a time while someone stands near a box, so the roll starts with its guns ready. */
  private async load(skins?: Partial<WeaponSkins>) {
    const next = weaponClasses
      .map((w) => resolveWeaponVariant(w, skins))
      .find((v) => !this.models.has(v.id) && !this.failed.has(v.id))
    if (!next || this.loading) return
    this.loading = true
    const generation = this.generation
    try {
      const { scene } = await this.loader.loadAsync(next.modelUrl)
      if (this.disposed || generation !== this.generation) return disposeTree(scene)
      shrink(scene)
      scene.scale.setScalar(1.2 * viewScale(next))
      scene.visible = false
      this.models.set(next.id, scene)
      this.group.add(scene)
    } catch {
      this.failed.add(next.id)
    } finally {
      this.loading = false
    }
  }

  private clear() {
    this.generation++
    if (!this.models.size) return
    disposeTree(this.group)
    this.models.clear()
  }

  update(s: Match, me: Player, skins: Partial<WeaponSkins> | undefined, t: number) {
    if (s.mode !== 'zombies' || this.disposed) return
    let near = Infinity
    let rolling = Infinity
    let shown: Match['stations'][number] | undefined
    for (const q of s.stations) {
      if (q.device !== 'box' || q.open) continue
      const d = Math.hypot(q.x - me.x, q.z - me.z) + 3 * Math.abs((q.deck ?? 0) - me.deck)
      near = Math.min(near, d)
      if (!q.roll || d >= rolling) continue
      rolling = d
      shown = q
    }
    if (near < loadRange || rolling < dropRange) void this.load(skins)
    else if (near > dropRange) this.clear()

    const face = shown && rolling < dropRange ? boxFace(shown, s.tick) : undefined
    const id = face && resolveWeaponVariant(face, skins).id
    this.group.visible = Boolean(id && this.models.has(id))
    if (!this.group.visible || !shown) return
    for (const [key, model] of this.models) model.visible = key === id
    const normal = shown.normal ?? { x: 0, z: 1 }
    const settled = boxPhase(shown, s.tick) === 'ready'
    this.group.position.set(
      shown.x + normal.x * 0.12,
      (shown.deck ?? 0) +
        0.62 +
        0.88 * boxRise(shown, s.tick) +
        (settled ? 0.02 * Math.sin(t * 2.6) : 0),
      shown.z + normal.z * 0.12,
    )
    // Broadside to whoever faces the box.
    this.group.rotation.y = Math.atan2(normal.x, normal.z) + Math.PI / 2
  }

  dispose() {
    this.disposed = true
    this.clear()
    this.group.removeFromParent()
  }
}
