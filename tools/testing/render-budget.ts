import { WebGLRenderer } from 'three'
import { benchmarkProfile, scenarios, seed } from '../../apps/client/features/dev/benchmark-scenarios'
import { Field } from '../../packages/engine/field'
import { Controls } from '../../packages/engine/input'
import { createMatch, type Point } from '../../packages/simulation'

const limits = { calls: 500, triangles: 230_000 }
type View = Point & { heading: number; calls: number; triangles: number; label: string }

export async function sweepRenderBudget() {
  if (!import.meta.env.DEV) throw new Error('Render budget requires the development server')
  const canvas = document.querySelector('canvas')!
  const renderer = new WebGLRenderer({ canvas, antialias: true })
  renderer.info.autoReset = false
  renderer.shadowMap.enabled = false
  // Count actual submissions at phone aspect and drawing-buffer size.
  const gl = renderer.getContext() as WebGL2RenderingContext
  gl.enable(gl.RASTERIZER_DISCARD)
  const results = []
  try {
    for (const scenario of scenarios) {
      const prefs = benchmarkProfile(scenario)
      renderer.setPixelRatio(2 * prefs.resolution)
      renderer.setSize(innerWidth, innerHeight, false)
      const { mode, map, name } = scenario
      const match = createMatch({
        mode,
        map,
        seed,
        characters: [prefs.character],
        humans: 4,
      })
      const anchors: (Point & { label: string })[] = []
      for (const p of match.players)
        anchors.push({ x: p.x, z: p.z, deck: p.deck, label: `spawn ${p.id + 1}` })
      for (const q of match.stations) {
        anchors.push({ x: q.x, z: q.z, deck: q.deck, label: q.name ?? q.kind })
        if (q.alt)
          anchors.push({ ...q.alt, deck: q.alt.deck ?? q.deck, label: `${q.name ?? q.kind} alternate` })
        if (q.kind === 'door') q.open = true
      }
      const player = match.players[0]
      const controls = new Controls(prefs, canvas, () => {})
      const field = new Field(match, 0, prefs, controls)
      try {
        await field.prepare(match, true)
        let worstCalls: View | undefined
        let worstTriangles: View | undefined
        for (const anchor of anchors)
          for (let heading = 0; heading < 360; heading += 45) {
            const yaw = (heading * Math.PI) / 180
            Object.assign(player, {
              x: anchor.x,
              z: anchor.z,
              deck: anchor.deck ?? 0,
              height: 0,
              hp: 100,
            })
            controls.rig.yaw = yaw
            controls.rig.pitch = 0
            renderer.info.reset()
            field.draw(renderer, match, 0)
            const { calls, triangles } = renderer.info.render
            const view = { ...anchor, heading, calls, triangles }
            if (!worstCalls || calls > worstCalls.calls) worstCalls = view
            if (!worstTriangles || triangles > worstTriangles.triangles) worstTriangles = view
          }
        const failed = worstCalls!.calls > limits.calls || worstTriangles!.triangles > limits.triangles
        const result = { map: name, views: anchors.length * 8, worstCalls, worstTriangles, failed }
        if (failed) console.error('Render budget exceeded', JSON.stringify(result))
        results.push(result)
      } finally {
        field.dispose()
        controls.dispose()
      }
      // Let resource releases and browser tasks run between maps.
      await new Promise((resolve) => setTimeout(resolve, 0))
    }
  } finally {
    gl.disable(gl.RASTERIZER_DISCARD)
    renderer.dispose()
  }
  return results
}
