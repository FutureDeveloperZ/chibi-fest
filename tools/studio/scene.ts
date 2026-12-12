import * as T from 'three'
import { createArena } from '../../packages/arena'
import { loadCharacter } from '../../packages/characters'
import { disposeTree, light } from '../../packages/engine/stage'
import { createMatch, step, type Mode } from '../../packages/simulation'

export function preview(camera: T.Camera) {
  const scene = new T.Scene()
  const key = light(scene)
  const raw = scene.background
  const cyan = new T.LineBasicMaterial({
    color: 0x59ffff,
    depthTest: false,
    transparent: true,
    opacity: 0.9,
  })
  const overlay = new T.LineSegments(new T.BufferGeometry(), cyan)
  overlay.renderOrder = 20
  const normal = new T.MeshNormalMaterial()
  const wire = new T.MeshBasicMaterial({ wireframe: true, color: 0x7bf5ff })
  const custom = new Set<T.Material>()
  let disposeActor: (() => void) | undefined
  let update: (delta: number) => string = () => ''
  let extent = 1
  let version = 0
  let environment: ReturnType<typeof createArena> | undefined
  function clear() {
    version++
    disposeActor?.()
    disposeActor = undefined
    update = () => ''
    scene.overrideMaterial = null
    for (const m of custom) m.dispose()
    custom.clear()
    overlay.removeFromParent()
    environment?.dispose()
    environment = undefined
    const leftovers = new T.Group()
    for (const node of scene.children.slice()) {
      if (node instanceof T.Light) continue
      leftovers.add(node)
    }
    disposeTree(leftovers)
    scene.background = raw
    scene.fog = null
  }
  function configureShadows(span: number) {
    key.position.set(span, 0.97 * span, 0.55 * span)
    Object.assign(key.shadow.camera, {
      left: -span,
      right: span,
      bottom: -span,
      top: span,
      far: 4 * span,
      near: 0.05,
    })
    key.shadow.camera.updateProjectionMatrix()
  }
  async function character(id: string) {
    clear()
    const expected = version
    const actor = await loadCharacter(id)
    if (expected !== version) {
      actor.dispose()
      return
    }
    disposeActor = actor.dispose
    extent = 1
    configureShadows(4)
    scene.add(actor.root)
    actor.play('talk_idle')
    actor.update(0.25)
    update = (dt) => {
      actor.update(dt)
      return ''
    }
    const surfaces: { mesh: T.Mesh; original: T.Material; toon: T.Material }[] = []
    actor.root.traverse((mesh) => {
      if (!(mesh instanceof T.Mesh) || Array.isArray(mesh.material)) return
      const original: T.Material = mesh.material
      const toon = new T.MeshToonMaterial({
        map: mesh.material.map,
        side: original.side,
        alphaTest: original.alphaTest,
        transparent: original.transparent,
      })
      custom.add(toon)
      surfaces.push({ mesh, original, toon })
    })
    function material(mode: string) {
      scene.overrideMaterial = mode === 'Normals' ? normal : mode === 'Wireframe' ? wire : null
      for (const { mesh, original, toon } of surfaces)
        mesh.material = mode === 'Toon' ? toon : original
    }
    return { play: actor.play, clips: actor.clips, material }
  }
  function arena(mode: Mode, map: number) {
    clear()
    const match = createMatch({ mode, map, humans: mode === 'zombies' ? 1 : 0 })
    extent = Math.max(match.width, match.depth)
    environment = createArena(scene, match)
    // Inspect all footprints from above, even on maps with dense atmospheric fog.
    scene.fog = null
    configureShadows(extent * 0.75)
    const positions: T.Vector3[] = []
    for (const { x, z, w, d } of match.cover) {
      const xs = [x - w / 2, x + w / 2, x + w / 2, x - w / 2]
      const zs = [z - d / 2, z - d / 2, z + d / 2, z + d / 2]
      for (let i = 0; i < 4; i++)
        positions.push(
          new T.Vector3(xs[i], 0.1, zs[i]),
          new T.Vector3(xs[(i + 1) % 4], 0.1, zs[(i + 1) % 4]),
        )
    }
    overlay.geometry.dispose()
    overlay.geometry = new T.BufferGeometry().setFromPoints(positions)
    scene.add(overlay)
    const markers = new T.InstancedMesh(
      new T.OctahedronGeometry(1),
      new T.MeshBasicMaterial({ depthTest: false, transparent: true }),
      256,
    )
    markers.frustumCulled = false
    markers.renderOrder = 21
    scene.add(markers)
    let accumulator = 0
    const size = extent / 75
    const matrix = new T.Matrix4(),
      color = new T.Color()
    update = (dt) => {
      accumulator += dt
      while (accumulator >= 1 / 60 && !match.over) {
        step(match)
        accumulator -= 1 / 60
      }
      environment?.update(match.tick / 60, camera)
      let count = 0
      for (const player of match.players) {
        if (player.hp <= 0 || count === markers.instanceMatrix.count) continue
        matrix.makeScale(size, size, size).setPosition(player.x, 1, player.z)
        markers.setMatrixAt(count, matrix)
        markers.setColorAt(count++, color.setHSL((player.team * 0.61 + 0.13) % 1, 0.95, 0.64))
      }
      markers.count = count
      markers.instanceMatrix.needsUpdate = true
      if (markers.instanceColor) markers.instanceColor.needsUpdate = true
      return [
        match.cover.length + ' colliders',
        count + ' alive',
        match.over ? 'Finished' : 'Tick ' + match.tick,
      ].join(' • ')
    }
  }
  return {
    scene,
    character,
    arena,
    overlay,
    clear,
    extent: () => extent,
    update: (dt: number) => update(dt),
  }
}
