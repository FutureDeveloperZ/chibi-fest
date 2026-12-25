import './probes.mjs'
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import sharp from 'sharp'
import { createServer } from 'vite'
import { open, sight } from '../../packages/simulation/arena.ts'
import { duelSpawns } from '../../packages/simulation/duel.ts'
import { createMatch } from '../../packages/simulation/index.ts'
import { playMatches, walk } from './routes.mjs'

const outDir = process.env.DUEL_OUTPUT || 'docs/maps/reclamation-overpass'
const tourDir = `${outDir}/tour`
mkdirSync(tourDir, { recursive: true })

// 1. Generate Built Plan SVG + Bot Heat Map directly from simulation state
const sim = createMatch({ mode: 'duel', seed: 234657, humans: 1, difficulty: 3 })
assert.equal(sight(sim, duelSpawns[0], duelSpawns[1]), false, 'Spawn sightline must be blocked')
assert.equal(open(sim, duelSpawns[0].x, duelSpawns[0].z), true)
assert.equal(open(sim, duelSpawns[1].x, duelSpawns[1].z), true)

const { samples: heat, results: matches, zones } = playMatches()
const walked = walk()
console.log({ matches, zones, walked })
assert.equal(walked.zones.length, 5)
for (const match of matches) {
  assert.ok(match.firstExit < 60, 'bot failed to clear spawn in one second')
  assert.ok(match.longest < 60, 'stationary bot without a line of sight')
}

const builtSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-26 -20 52 40" width="1040" height="800" font-family="system-ui, sans-serif">
  <rect x="-26" y="-20" width="52" height="40" fill="#0b111c" />
  <text x="-22" y="-17.3" fill="#f3f8ff" font-size=".99" font-weight="800">RECLAMATION OVERPASS · MEASURED DECK y = 0 (${sim.width}m × ${sim.depth}m, ${sim.cover.length} solids)</text>
  <rect x="${-sim.width / 2}" y="${-sim.depth / 2}" width="${sim.width}" height="${sim.depth}" fill="#141e2e" stroke="#d8ecff" stroke-width="0.32" />
  ${heat.map(([hx, hz, id]) => `<circle cx="${hx.toFixed(2)}" cy="${hz.toFixed(2)}" r="0.32" fill="${id === 0 ? '#55d8ff47' : '#ff776a47'}" />`).join('\n  ')}
  ${sim.cover
    .map(
      (c) =>
        `<rect x="${(c.x - c.w / 2).toFixed(2)}" y="${(c.z - c.d / 2).toFixed(2)}" width="${c.w.toFixed(2)}" height="${c.d.toFixed(2)}" fill="${(c.h ?? 0) < 1.4 ? '#46695e' : '#3a4758'}" stroke="${(c.h ?? 0) < 1.4 ? '#7bffd1' : '#d8ecff'}" stroke-width="0.18" />`,
    )
    .join('\n  ')}
  <g font-weight="600" font-size=".8" fill="#d4e5f8">
    <text x="-22" y="17.5" fill="#66e0ff">WEST  ·  FLANK ROUTES</text>
    <text x="-6.8" y="17.5">${matches.length} MATCHES  /  ${heat.length} SAMPLES</text>
    <text x="22" y="17.5" text-anchor="end" fill="#ff8577">EAST  ·  BOT</text>
  </g>
  <circle cx="${duelSpawns[0].x}" cy="${duelSpawns[0].z}" r="0.72" fill="#5be8ff" stroke="#fff" stroke-width="0.16" />
  <circle cx="${duelSpawns[1].x}" cy="${duelSpawns[1].z}" r="0.72" fill="#ff6b8b" stroke="#fff" stroke-width="0.16" />
</svg>`

writeFileSync(`${outDir}/built-plan.svg`, builtSvg)
await sharp(`${outDir}/built-plan.svg`).png().toFile(`${outDir}/built-plan.png`)
console.log(
  `Built plan written: ${outDir}/built-plan.png (${sim.cover.length} solids, ${heat.length} heat samples)`,
)

// 2. Render the fixed cameras with the High world pipeline. The live Low sweep includes actors and the weapon.
const views = [
  { name: '0-sunset', pos: [0.85, 1.42, 9.05], look: [-1.2, 4.46, -12], fov: 62 },
  { name: '10-south-lane', pos: [-5.4, 1.42, 12.9], look: [3, 3.9, -8.5], fov: 62 },
  { name: '11-northwest', pos: [-20.2, 1.42, -13.7], look: [0, 2.8, -4] },
  { name: '12-northeast', pos: [20.2, 1.42, -13.7], look: [1, 2.7, 1] },
  { name: '13-southwest', pos: [-20.2, 1.42, 13.7], look: [0, 3, 2] },
  { name: '14-southeast', pos: [20.2, 1.42, 13.7], look: [-6, 3.2, 0] },
  { name: '8-highway-sun', pos: [2, 1.42, -8.5], look: [-10, 5.2, -25] },
  { name: '9-pavement', pos: [-4.6, 1.42, 3.3], look: [1, 0, -0.5], fov: 64 },
  { name: '1-west-elysion-spawn', pos: [-18.2, 1.55, 0.0], look: [0.0, 1.9, -1.5] },
  { name: '2-east-missilis-spawn', pos: [18.2, 1.55, 0.0], look: [0.0, 1.9, -1.5] },
  { name: '3-mid-goddess-monument', pos: [-8.2, 1.6, 5.2], look: [0.0, 2.5, -2.5] },
  { name: '4-north-highway-cqc', pos: [-14.0, 1.5, -10.5], look: [4.0, 1.4, -10.5] },
  { name: '5-south-transit-plaza', pos: [-14.0, 1.5, 9.8], look: [2.0, 2.0, 10.6] },
  { name: '6-aerial-overview', pos: [-26.5, 16.5, 22.5], look: [0.0, 1.2, -2.5] },
]

const server = await createServer({
  server: { host: '127.0.0.1', port: 0, hmr: false },
  logLevel: 'error',
})
let browser
try {
  await server.listen()
  const origin = server.resolvedUrls.local[0]
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader'],
  })

  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  await page.route(origin, (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html><head><link rel="icon" href="data:,"></head><body></body></html>',
    }),
  )
  await page.goto(origin)

  const metrics = await page.evaluate(async (viewSpecs) => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { createArena } = await import('/packages/arena/index.ts')
    const { WorldPost } = await import('/packages/rendering/world-post.ts')
    const { defaults, graphicsPreset } = await import('/packages/progression/index.ts')
    const prefs = { ...defaults, ...graphicsPreset(3) }
    const post = new WorldPost()
    const { createMatch } = await import('/packages/simulation/index.ts')
    const { MuzzleLights } = await import('/packages/rendering/lighting.ts')

    document.body.innerHTML = ''
    const canvas = document.createElement('canvas')
    canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;display:block;'
    document.body.appendChild(canvas)

    const renderer = new T.WebGLRenderer({ canvas, antialias: true })
    renderer.setSize(window.innerWidth, window.innerHeight)
    renderer.setPixelRatio(1)
    renderer.outputColorSpace = T.SRGBColorSpace
    renderer.shadowMap.enabled = prefs.shadows
    renderer.shadowMap.type = T.PCFShadowMap
    renderer.info.autoReset = false

    const scene = new T.Scene()
    const match = createMatch({ mode: 'duel', seed: 234657, humans: 2 })
    const lights = new MuzzleLights(scene, 0)
    const arena = createArena(scene, match, prefs.quality, lights, prefs)
    await arena.ready
    const textures = arena.textureProfile()

    const camera = new T.PerspectiveCamera(74, window.innerWidth / window.innerHeight, 0.1, 220)
    window.__duelCam = { renderer, scene, camera, arena, lights, post, prefs, viewSpecs }
    return { ready: true, textures }
  }, views)

  assert.equal(metrics.ready, true)

  const report = []
  for (const v of views) {
    const stats = await page.evaluate((view) => {
      const { renderer, scene, camera, arena, lights, post, prefs } = window.__duelCam
      camera.fov = view.fov ?? 74
      camera.updateProjectionMatrix()
      camera.position.set(view.pos[0], view.pos[1], view.pos[2])
      camera.lookAt(view.look[0], view.look[1], view.look[2])
      camera.updateMatrixWorld(true)
      lights.update(1 / 60, 1.0, false, 1.0, camera)
      arena.update(1.0, camera)
      renderer.info.reset()
      post.render(renderer, scene, camera, prefs, 0)
      return {
        name: view.name,
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
      }
    }, v)
    if (errors.length) throw new Error(errors.join('\n'))
    console.log(stats)
    await page.screenshot({ path: `${tourDir}/${v.name}.png` })
    report.push(stats)
  }

  assert.deepEqual(errors, [], `Page errors during photo sweep: ${errors.join('; ')}`)
  const peakCalls = Math.max(...report.map((r) => r.calls))
  const peakTris = Math.max(...report.map((r) => r.triangles))
  console.log('Photo sweep complete:')
  for (const r of report) {
    console.log(`  ${r.name}: ${r.calls} calls, ${r.triangles} triangles`)
  }
  console.log(`Peak: ${peakCalls} calls (budget <= 500), ${peakTris} tris (budget <= 230,000)`)
  assert.ok(peakCalls <= 500, `Exceeded call budget: ${peakCalls}`)
  assert.ok(peakTris <= 230000, `High world triangles: ${peakTris}`)
  await page.evaluate(() => {
    const { renderer, arena, lights, post } = window.__duelCam
    post.dispose()
    arena.dispose()
    lights.dispose()
    renderer.dispose()
  })
  writeFileSync(
    `${outDir}/budget.json`,
    JSON.stringify(
      {
        quality: 'High',
        textures: metrics.textures,
        peakCalls,
        peakTris,
        views: report,
        walked,
        matches,
        zones,
      },
      null,
      2,
    ) + '\n',
  )
} finally {
  await browser?.close()
  await server.close()
}
