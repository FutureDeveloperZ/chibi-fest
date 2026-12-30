// Render Three.js visual verification sheets (models, walk-cycle animation strips, and 3D maps)
// directly using the game's Three.js + GLTFLoader + AnimationMixer runtime.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const outDir = resolve('artifacts/nikke-extract/previews')
mkdirSync(outDir, { recursive: true })

const raptureManifestPath = resolve('artifacts/nikke-extract/raptures/manifest.json')
const mapManifestPath = resolve('artifacts/nikke-extract/maps/manifest.json')
const raptures = existsSync(raptureManifestPath)
  ? JSON.parse(readFileSync(raptureManifestPath, 'utf8')).raptures
  : []
const maps = existsSync(mapManifestPath) ? JSON.parse(readFileSync(mapManifestPath, 'utf8')).maps : []

const server = await createServer({
  configFile: false,
  cacheDir: '.cache/nikke-preview-vite',
  server: { host: '127.0.0.1', port: 0, hmr: false },
  plugins: [
    {
      name: 'nikke-preview',
      resolveId(id) {
        if (id === '/__three.js') return '\0nikke-three'
      },
      load(id) {
        if (id === '\0nikke-three') {
          return `export * as THREE from 'three'; export { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';`
        }
      },
      configureServer(s) {
        s.middlewares.use('/__preview', (_, res) => {
          res.setHeader('Content-Type', 'text/html')
          res.end('<!doctype html><title>NIKKE Asset Preview</title>')
        })
        s.middlewares.use('/__glb', (req, res, next) => {
          const clean = decodeURIComponent((req.url || '').split('?')[0]).replace(/^\/+/, '')
          const target = resolve('artifacts/nikke-extract', clean)
          if (!target.startsWith(resolve('artifacts/nikke-extract')) || !existsSync(target)) {
            res.statusCode = 404
            res.end('Not found')
            return
          }
          res.setHeader('Content-Type', 'model/gltf-binary')
          res.end(readFileSync(target))
        })
      },
    },
  ],
})

let browser
try {
  await server.listen()
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  page.on('console', (m) => {
    if (m.type() === 'error') console.error('[browser]', m.text())
  })
  await page.goto(server.resolvedUrls.local[0] + '__preview')

  const results = await page.evaluate(
    async ({ raptures, maps }) => {
      const { THREE, GLTFLoader } = await import('/__three.js')
      const { loadCharacter } = await import('/packages/characters/index.ts')
      const loader = new GLTFLoader()

      function createRenderer(w, h) {
        const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
        renderer.setSize(w, h)
        renderer.outputColorSpace = THREE.SRGBColorSpace
        renderer.toneMapping = THREE.ACESFilmicToneMapping
        renderer.toneMappingExposure = 1.15
        return renderer
      }

      function computeSkinnedBox(root) {
        root.updateMatrixWorld(true)
        const box = new THREE.Box3()
        const v = new THREE.Vector3()
        root.traverse((obj) => {
          if (obj.isSkinnedMesh && obj.geometry?.attributes?.position) {
            const pos = obj.geometry.attributes.position
            const step = Math.max(1, Math.floor(pos.count / 120))
            for (let i = 0; i < pos.count; i += step) {
              v.fromBufferAttribute(pos, i)
              obj.applyBoneTransform(i, v)
              v.applyMatrix4(obj.matrixWorld)
              if (Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z)) {
                box.expandByPoint(v)
              }
            }
          } else if (obj.isMesh && obj.geometry?.attributes?.position) {
            obj.geometry.computeBoundingBox()
            if (obj.geometry.boundingBox) {
              const b = obj.geometry.boundingBox.clone().applyMatrix4(obj.matrixWorld)
              box.union(b)
            }
          }
        })
        if (box.isEmpty()) {
          box.set(new THREE.Vector3(-1, 0, -1), new THREE.Vector3(1, 2, 1))
        }
        return box
      }

      function makeStudioScene(bgHex = 0x111726) {
        const scene = new THREE.Scene()
        scene.background = new THREE.Color(bgHex)
        const hemi = new THREE.HemisphereLight(0xd8e8ff, 0x2a2f3d, 1.35)
        const key = new THREE.DirectionalLight(0xfff4e0, 2.2)
        key.position.set(8, 14, 10)
        const rim = new THREE.DirectionalLight(0x4fc3ff, 1.1)
        rim.position.set(-10, 6, -8)
        scene.add(hemi, key, rim)
        return scene
      }

      async function drawGrid(items, cols, cellW, cellH, renderItem) {
        const rows = Math.ceil(items.length / cols)
        const canvas = document.createElement('canvas')
        canvas.width = cols * cellW
        canvas.height = rows * cellH
        const ctx = canvas.getContext('2d')
        ctx.fillStyle = '#0b101b'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        for (let i = 0; i < items.length; i++) {
          const col = i % cols
          const row = Math.floor(i / cols)
          const { imgUrl, title, subtitle, error } = await renderItem(items[i], cellW, cellH)
          if (imgUrl) {
            const img = new Image()
            img.src = imgUrl
            await img.decode()
            ctx.drawImage(img, col * cellW, row * cellH)
          }
          ctx.fillStyle = 'rgba(7, 11, 20, 0.78)'
          ctx.fillRect(col * cellW, row * cellH + cellH - 42, cellW, 42)
          ctx.strokeStyle = 'rgba(92, 238, 255, 0.25)'
          ctx.strokeRect(col * cellW + 0.5, row * cellH + 0.5, cellW - 1, cellH - 1)
          ctx.fillStyle = error ? '#ff6b6b' : '#eef6ff'
          ctx.font = 'bold 14px sans-serif'
          ctx.fillText(title, col * cellW + 10, row * cellH + cellH - 22)
          ctx.fillStyle = '#8fa9cc'
          ctx.font = '11px monospace'
          ctx.fillText(error ? `ERR: ${error}` : subtitle, col * cellW + 10, row * cellH + cellH - 7)
        }
        return canvas.toDataURL('image/png')
      }

      // 1. Rapture Contact Sheet (all extracted raptures)
      const cellRenderer = createRenderer(320, 280)
      const raptureErrors = []
      const rapturesGrid =
        raptures.length > 0
          ? await drawGrid(raptures, 4, 320, 280, async (r) => {
              const scene = makeStudioScene(0x12192b)
              try {
                const gltf = await loader.loadAsync(`/__glb/raptures/${r.id}.glb`)
                scene.add(gltf.scene)
                if (gltf.animations.length > 0) {
                  const mixer = new THREE.AnimationMixer(gltf.scene)
                  const clip =
                    gltf.animations.find((a) => a.name === 'idle') ||
                    gltf.animations.find((a) => a.name.includes('idle')) ||
                    gltf.animations[0]
                  const act = mixer.clipAction(clip)
                  act.play()
                  mixer.update(Math.min(0.4, (clip.duration || 1) * 0.25))
                }
                const box = computeSkinnedBox(gltf.scene)
                const size = box.getSize(new THREE.Vector3())
                const center = box.getCenter(new THREE.Vector3())
                const radius = Math.max(0.5, size.length() * 0.5)
                const grid = new THREE.GridHelper(Math.max(4, radius * 3), 12, 0x3b82f6, 0x1e293b)
                grid.position.y = box.min.y
                scene.add(grid)
                const cam = new THREE.PerspectiveCamera(38, 320 / 280, 0.05, radius * 20)
                cam.position.set(
                  center.x + radius * 1.35,
                  center.y + radius * 0.65,
                  center.z + radius * 1.85,
                )
                cam.lookAt(center)
                cellRenderer.render(scene, cam)
                const imgUrl = cellRenderer.domElement.toDataURL('image/png')
                return {
                  imgUrl,
                  title: r.id,
                  subtitle: `${r.triangles} tris | ${gltf.animations.length} clips | ${size.y.toFixed(1)}m tall`,
                }
              } catch (e) {
                raptureErrors.push(`${r.id}: ${e.message}`)
                return { imgUrl: null, title: r.id, subtitle: '', error: String(e.message) }
              }
            })
          : null

      // 2. Rapture Walk-Cycle Animation Strip (6 diverse Raptures x 5 frames of move_front!)
      const walkIds = ['mmg001', 'mmg004', 'mcg001', 'bmg001', 'mma001', 'bbg002'].filter((id) =>
        raptures.some((r) => r.id === id),
      )
      const frameW = 240
      const frameH = 220
      const framesPerRow = 5
      const walkRenderer = createRenderer(frameW, frameH)
      const walkCanvas = document.createElement('canvas')
      walkCanvas.width = framesPerRow * frameW
      walkCanvas.height = Math.max(1, walkIds.length) * frameH
      const wctx = walkCanvas.getContext('2d')
      wctx.fillStyle = '#0b101b'
      wctx.fillRect(0, 0, walkCanvas.width, walkCanvas.height)
      const walkStats = []

      for (let row = 0; row < walkIds.length; row++) {
        const id = walkIds[row]
        const scene = makeStudioScene(0x131a2c)
        const gltf = await loader.loadAsync(`/__glb/raptures/${id}.glb`)
        scene.add(gltf.scene)
        const clip =
          gltf.animations.find((a) => a.name === 'move_front') ||
          gltf.animations.find((a) => a.name.startsWith('move_front')) ||
          gltf.animations.find((a) => a.name.includes('move')) ||
          gltf.animations[0]
        const mixer = new THREE.AnimationMixer(gltf.scene)
        const act = mixer.clipAction(clip)
        act.play()
        mixer.setTime(0)
        const box = computeSkinnedBox(gltf.scene)
        const size = box.getSize(new THREE.Vector3())
        const center = box.getCenter(new THREE.Vector3())
        const radius = Math.max(0.5, size.length() * 0.52)
        const grid = new THREE.GridHelper(Math.max(4, radius * 3), 10, 0x38bdf8, 0x1e293b)
        grid.position.y = box.min.y
        scene.add(grid)
        const cam = new THREE.PerspectiveCamera(38, frameW / frameH, 0.05, radius * 20)
        // Side-3/4 angle so leg strides & body sway are super clear
        cam.position.set(center.x + radius * 1.85, center.y + radius * 0.45, center.z + radius * 1.25)
        cam.lookAt(center)

        const dur = clip.duration || 1.0
        walkStats.push({
          id,
          clip: clip.name,
          duration: Number(dur.toFixed(2)),
          tracks: clip.tracks.length,
        })
        for (let f = 0; f < framesPerRow; f++) {
          const t = (f / framesPerRow) * dur
          mixer.setTime(t)
          walkRenderer.render(scene, cam)
          const img = new Image()
          img.src = walkRenderer.domElement.toDataURL('image/png')
          await img.decode()
          wctx.drawImage(img, f * frameW, row * frameH)
          wctx.fillStyle = 'rgba(7,11,20,0.75)'
          wctx.fillRect(f * frameW, row * frameH + frameH - 24, frameW, 24)
          wctx.fillStyle = '#e2f1ff'
          wctx.font = 'bold 12px monospace'
          wctx.fillText(
            f === 0 ? `${id} · ${clip.name} (${dur.toFixed(2)}s)` : `t = ${t.toFixed(2)}s`,
            f * frameW + 8,
            row * frameH + frameH - 8,
          )
        }
      }
      const walkStrip = walkIds.length ? walkCanvas.toDataURL('image/png') : null

      // 3. 3D Maps Contact Sheet
      const mapRenderer = createRenderer(420, 300)
      const mapErrors = []
      const mapsGrid =
        maps.length > 0
          ? await drawGrid(maps, 3, 420, 300, async (m) => {
              const scene = makeStudioScene(0x1b273a)
              try {
                const gltf = await loader.loadAsync(`/__glb/maps/${m.id}.glb`)
                scene.add(gltf.scene)
                const box = computeSkinnedBox(gltf.scene)
                const size = box.getSize(new THREE.Vector3())
                const center = box.getCenter(new THREE.Vector3())
                const span = Math.max(10, Math.hypot(size.x, size.z) * 0.55)
                const cam = new THREE.PerspectiveCamera(42, 420 / 300, 0.5, span * 25)
                cam.position.set(center.x + span * 0.85, center.y + span * 0.72, center.z + span * 0.95)
                cam.lookAt(center)
                mapRenderer.render(scene, cam)
                const imgUrl = mapRenderer.domElement.toDataURL('image/png')
                return {
                  imgUrl,
                  title: m.id,
                  subtitle: `${(m.triangles / 1000).toFixed(1)}k tris | ${m.instances} objs | ${size.x.toFixed(0)}x${size.z.toFixed(0)}m`,
                }
              } catch (e) {
                mapErrors.push(`${m.id}: ${e.message}`)
                return { imgUrl: null, title: m.id, subtitle: '', error: String(e.message) }
              }
            })
          : null

      // 4. Scarlet & Scarlet: Black Shadow Chibi Sword-Slash Strip (from installed .sdp packs)
      const chibiSpecs = [
        { id: 'c222_00', label: 'Scarlet (c222_00)', clip: 'shot' },
        { id: 'c222_00', label: 'Scarlet (c222_00)', clip: 'cover_reload' },
        { id: 'c225_00', label: 'Scarlet: Black Shadow (c225_00)', clip: 'shot' },
      ]
      const chibiCanvas = document.createElement('canvas')
      chibiCanvas.width = 5 * frameW
      chibiCanvas.height = chibiSpecs.length * frameH
      const cctx = chibiCanvas.getContext('2d')
      cctx.fillStyle = '#0b101b'
      cctx.fillRect(0, 0, chibiCanvas.width, chibiCanvas.height)
      for (let row = 0; row < chibiSpecs.length; row++) {
        const spec = chibiSpecs[row]
        const scene = makeStudioScene(0x161c2e)
        const actor = await loadCharacter(spec.id)
        scene.add(actor.root)
        actor.root.rotation.y = 0.45
        const grid = new THREE.GridHelper(3, 8, 0xf43f5e, 0x1e293b)
        scene.add(grid)
        const cam = new THREE.PerspectiveCamera(36, frameW / frameH, 0.05, 20)
        cam.position.set(1.45, 1.05, 2.9)
        cam.lookAt(0, 0.72, 0)
        actor.play(spec.clip)
        const dur = spec.clip === 'cover_reload' ? 2.4 : 0.95
        actor.update(0.001)
        for (let f = 0; f < 5; f++) {
          const t = (f / 5) * dur
          if (f > 0) actor.update(dur / 5)
          actor.root.updateMatrixWorld(true)
          walkRenderer.render(scene, cam)
          const img = new Image()
          img.src = walkRenderer.domElement.toDataURL('image/png')
          await img.decode()
          cctx.drawImage(img, f * frameW, row * frameH)
          cctx.fillStyle = 'rgba(7,11,20,0.78)'
          cctx.fillRect(f * frameW, row * frameH + frameH - 24, frameW, 24)
          cctx.fillStyle = '#ffe4e6'
          cctx.font = 'bold 11px monospace'
          cctx.fillText(
            f === 0 ? `${spec.label} · ${spec.clip}` : `t = ${t.toFixed(2)}s`,
            f * frameW + 8,
            row * frameH + frameH - 8,
          )
        }
        actor.dispose()
      }
      const scarletStrip = chibiCanvas.toDataURL('image/png')

      cellRenderer.dispose()
      walkRenderer.dispose()
      mapRenderer.dispose()
      return { rapturesGrid, walkStrip, mapsGrid, scarletStrip, raptureErrors, mapErrors, walkStats }
    },
    { raptures, maps },
  )

  const saveDataUrl = (url, file) => {
    if (!url) return
    const b64 = url.replace(/^data:image\/png;base64,/, '')
    writeFileSync(resolve(outDir, file), Buffer.from(b64, 'base64'))
  }
  saveDataUrl(results.rapturesGrid, 'raptures-grid.png')
  saveDataUrl(results.walkStrip, 'raptures-walk-strip.png')
  saveDataUrl(results.mapsGrid, 'maps-grid.png')
  saveDataUrl(results.scarletStrip, 'scarlet-sword-strip.png')

  console.log('Walk strip clips:', JSON.stringify(results.walkStats))
  if (results.raptureErrors.length) console.error('Rapture render errors:', results.raptureErrors)
  if (results.mapErrors.length) console.error('Map render errors:', results.mapErrors)
  console.log('Saved previews to', outDir)
} finally {
  await browser?.close()
  await server.close()
}
