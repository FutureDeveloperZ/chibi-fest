// Record a frame-exact 30fps MP4 showcasing NIKKE chibi character-specific shooting/sword/reload
// animations synced with their extracted NIKKE WAV SFX AND actual extracted NIKKE VFX flipbooks/meshes.

import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { extname, resolve } from 'node:path'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const FPS = 30
const WIDTH = 960
const HEIGHT = 540
const outDir = resolve('artifacts/nikke-extract/previews')
mkdirSync(outDir, { recursive: true })
const rawVideoPath = resolve(outDir, '.chibi-sfx-raw.mp4')
const finalVideoPath = resolve(outDir, 'chibi-sfx-showcase.mp4')
const checkGridPath = resolve(outDir, 'chibi-sfx-check.png')

const sfxPath = (cid, file) => resolve('artifacts/nikke-extract/sfx/characters', cid, file)
const vfxRoot = resolve('artifacts/nikke-extract/vfx')
const vfxManifest = JSON.parse(readFileSync(resolve(vfxRoot, 'manifest.json'), 'utf8')).effects

// Each segment: aim_start -> shot (with live NIKKE VFX + SFX) -> cover_reload
const SHOWCASE = [
  {
    id: 'c222_00',
    cid: 'c222',
    name: 'SCARLET',
    subtitle: 'Fleetly Fading · Katana Slash VFX + SFX',
    accent: '#c084fc',
    camDist: 2.95,
    camY: 1.15,
    lookY: 0.78,
    aimDur: 0.55,
    shotDur: 1.0,
    shotCycles: 3,
    reloadDur: 2.5,
    vfxMuz: 'fx_c222_normal_muz',
    vfxHit: 'fx_c222_normal_hit',
    vfxMuzPos: [0.0, 0.78, 0.55],
    vfxHitPos: [-0.08, 0.82, 1.32],
    sfx: [
      { phase: 'shot', offset: 0.12, file: 'c222_fire_1.wav', label: 'c222_fire_1.wav' },
      { phase: 'shot', offset: 1.12, file: 'c222_fire_2.wav', label: 'c222_fire_2.wav' },
      { phase: 'shot', offset: 2.12, file: 'c222_fire_3.wav', label: 'c222_fire_3.wav' },
      { phase: 'reload', offset: 0.25, file: 'c222_reload_1.wav', label: 'c222_reload_1.wav' },
      { phase: 'reload', offset: 1.75, file: 'c222_reload_2.wav', label: 'c222_reload_2.wav' },
    ],
  },
  {
    id: 'c225_00',
    cid: 'c225',
    name: 'SCARLET: BLACK SHADOW',
    subtitle: 'Iaido Katana · Crimson Slash Wave VFX + SFX',
    accent: '#f43f5e',
    camDist: 3.05,
    camY: 1.15,
    lookY: 0.78,
    aimDur: 0.55,
    shotDur: 1.0,
    shotCycles: 3,
    reloadDur: 2.5,
    vfxMuz: 'fx_c225_normal_muz',
    vfxHit: 'fx_c225_normal_hit',
    vfxMuzPos: [0.0, 0.76, 0.62],
    vfxHitPos: [0.0, 0.8, 1.38],
    sfx: [
      { phase: 'shot', offset: 0.12, file: 'c225_fire_1.wav', label: 'c225_fire_1.wav' },
      { phase: 'shot', offset: 1.12, file: 'c225_fire_2.wav', label: 'c225_fire_2.wav' },
      { phase: 'shot', offset: 2.12, file: 'c225_fire_3.wav', label: 'c225_fire_3.wav' },
      { phase: 'reload', offset: 0.35, file: 'c225_reload_1.wav', label: 'c225_reload_1.wav' },
      { phase: 'reload', offset: 1.55, file: 'c225_reload_2.wav', label: 'c225_reload_2.wav' },
    ],
  },
  {
    id: 'c511_00',
    cid: 'c511',
    name: 'CINDERELLA',
    subtitle: 'Glass Slippers · Crystal Muzzle & Shock VFX + SFX',
    accent: '#38bdf8',
    camDist: 4.15,
    camY: 1.55,
    lookY: 1.15,
    aimDur: 0.6,
    shotDur: 0.633,
    shotCycles: 4,
    reloadDur: 2.4,
    vfxMuz: 'fx_c511_muz',
    vfxHit: 'fx_c511_hit',
    vfxMuzPos: [0.0, 1.05, 0.75],
    vfxHitPos: [0.0, 1.05, 1.65],
    sfx: [
      { phase: 'shot', offset: 0.08, file: 'c511_sd_fire_1.wav', label: 'c511_sd_fire_1.wav' },
      { phase: 'shot', offset: 0.72, file: 'c511_sd_fire_2.wav', label: 'c511_sd_fire_2.wav' },
      { phase: 'shot', offset: 1.36, file: 'c511_sd_fire_3.wav', label: 'c511_sd_fire_3.wav' },
      { phase: 'reload', offset: 0.3, file: 'c511_reload_1.wav', label: 'c511_reload_1.wav' },
      { phase: 'reload', offset: 1.25, file: 'c511_reload_2.wav', label: 'c511_reload_2.wav' },
    ],
  },
  {
    id: 'c220_00',
    cid: 'c220',
    name: 'SNOW WHITE',
    subtitle: 'Seven Dwarves · Heavy Rifle Blast VFX + SFX',
    accent: '#94a3b8',
    camDist: 2.95,
    camY: 1.15,
    lookY: 0.78,
    aimDur: 0.55,
    shotDur: 0.633,
    shotCycles: 4,
    reloadDur: 2.3,
    vfxMuz: 'fx_c220_ult_muz',
    vfxHit: null,
    vfxMuzPos: [-0.08, 0.74, 0.85],
    vfxHitPos: [0.0, 0.74, 1.5],
    sfx: [
      { phase: 'shot', offset: 0.08, file: 'c220_fire.wav', label: 'c220_fire.wav' },
      { phase: 'shot', offset: 0.72, file: 'c220_fire.wav', label: 'c220_fire.wav' },
      { phase: 'shot', offset: 1.35, file: 'c220_fire.wav', label: 'c220_fire.wav' },
      { phase: 'reload', offset: 0.4, file: 'c220_reload_1.wav', label: 'c220_reload_1.wav' },
      { phase: 'reload', offset: 1.1, file: 'c220_reload_2.wav', label: 'c220_reload_2.wav' },
      { phase: 'reload', offset: 1.8, file: 'c220_reload_3.wav', label: 'c220_reload_3.wav' },
    ],
  },
  {
    id: 'c100_00',
    cid: 'c100',
    name: 'LAPLACE',
    subtitle: 'Hero Cannon · Plasma Blast & Hit VFX + SFX',
    accent: '#facc15',
    camDist: 3.1,
    camY: 1.15,
    lookY: 0.78,
    aimDur: 0.7,
    shotDur: 0.8,
    shotCycles: 3,
    reloadDur: 2.6,
    vfxMuz: 'fx_c100_proj_muz',
    vfxHit: 'fx_c100_proj_hit',
    vfxMuzPos: [-0.06, 0.66, 0.92],
    vfxHitPos: [-0.06, 0.72, 1.68],
    sfx: [
      { phase: 'shot', offset: 0.1, file: 'c100_fire.wav', label: 'c100_fire.wav' },
      { phase: 'shot', offset: 0.9, file: 'c100_fire_2.wav', label: 'c100_fire_2.wav' },
      { phase: 'shot', offset: 1.7, file: 'c100_fire.wav', label: 'c100_fire.wav' },
      { phase: 'reload', offset: 0.35, file: 'c100_reload_2.wav', label: 'c100_reload_2.wav' },
      { phase: 'reload', offset: 1.95, file: 'c100_reload_3.wav', label: 'c100_reload_3.wav' },
    ],
  },
  {
    id: 'c470_00',
    cid: 'c470',
    name: 'RED HOOD',
    subtitle: 'Wolfsbane · Crimson Sniper Flash VFX + SFX',
    accent: '#ef4444',
    camDist: 3.1,
    camY: 1.15,
    lookY: 0.78,
    aimDur: 0.6,
    shotDur: 0.633,
    shotCycles: 4,
    reloadDur: 2.3,
    vfxMuz: 'fx_c470_ult_step03_muz',
    vfxHit: 'fx_c470_ult_step03_hit',
    vfxMuzPos: [-0.05, 0.76, 0.95],
    vfxHitPos: [-0.05, 0.78, 1.7],
    sfx: [
      { phase: 'shot', offset: 0.08, file: 'c470_fire.wav', label: 'c470_fire.wav' },
      { phase: 'shot', offset: 1.35, file: 'c470_fire.wav', label: 'c470_fire.wav' },
      { phase: 'reload', offset: 0.4, file: 'c470_reload_1.wav', label: 'c470_reload_1.wav' },
      { phase: 'reload', offset: 1.2, file: 'c470_reload_2.wav', label: 'c470_reload_2.wav' },
      { phase: 'reload', offset: 1.8, file: 'c470_reload_3.wav', label: 'c470_reload_3.wav' },
    ],
  },
  {
    id: 'c260_00',
    cid: 'c260',
    name: 'MODERNIA',
    subtitle: 'New Age · Heavy MG Muzzle & Hit VFX + SFX',
    accent: '#e879f9',
    camDist: 3.0,
    camY: 1.15,
    lookY: 0.78,
    aimDur: 0.55,
    shotDur: 0.633,
    shotCycles: 4,
    reloadDur: 2.3,
    vfxMuz: 'fx_c260_ult_muzzle',
    vfxHit: 'fx_c260_ult_hitshot',
    vfxMuzPos: [0.0, 0.78, 0.72],
    vfxHitPos: [0.0, 0.8, 1.5],
    sfx: [
      { phase: 'shot', offset: 0.05, file: 'c260_fire.wav', label: 'c260_fire.wav' },
      { phase: 'shot', offset: 0.65, file: 'c260_fire_loop.wav', label: 'c260_fire_loop.wav' },
      { phase: 'shot', offset: 1.35, file: 'c260_fire_loop.wav', label: 'c260_fire_loop.wav' },
      { phase: 'shot', offset: 2.0, file: 'c260_fire_echo.wav', label: 'c260_fire_echo.wav' },
      { phase: 'reload', offset: 0.3, file: 'c260_reload_1.wav', label: 'c260_reload_1.wav' },
      { phase: 'reload', offset: 1.1, file: 'c260_reload_2.wav', label: 'c260_reload_2.wav' },
    ],
  },
  {
    id: 'c016_00',
    cid: 'c016',
    name: 'RAPI: RED HOOD',
    subtitle: 'Seven Dwarves Zero · Drill-Rifle VFX + SFX',
    accent: '#fb7185',
    camDist: 3.0,
    camY: 1.15,
    lookY: 0.78,
    aimDur: 0.65,
    shotDur: 0.8,
    shotCycles: 3,
    reloadDur: 2.3,
    vfxMuz: 'fx_c016_sk2_muz',
    vfxHit: 'fx_c016_sk2_hit',
    vfxMuzPos: [-0.04, 0.7, 0.92],
    vfxHitPos: [-0.04, 0.74, 1.68],
    sfx: [
      { phase: 'shot', offset: 0.06, file: 'c016_fire.wav', label: 'c016_fire.wav' },
      { phase: 'shot', offset: 0.7, file: 'c016_fire_loop.wav', label: 'c016_fire_loop.wav' },
      { phase: 'shot', offset: 1.3, file: 'c016_fire_loop.wav', label: 'c016_fire_loop.wav' },
      { phase: 'shot', offset: 1.9, file: 'c016_fire_echo.wav', label: 'c016_fire_echo.wav' },
      { phase: 'reload', offset: 0.3, file: 'c016_reload_1.wav', label: 'c016_reload_1.wav' },
      { phase: 'reload', offset: 1.25, file: 'c016_reload_2.wav', label: 'c016_reload_2.wav' },
    ],
  },
]

// Compute exact global audio schedule
const audioEvents = []
let cursorSec = 0
for (const entry of SHOWCASE) {
  const shotStart = entry.aimDur
  const shotLen = entry.shotDur * entry.shotCycles
  const reloadStart = shotStart + shotLen
  const segDur = reloadStart + entry.reloadDur + 0.25
  entry.shotStart = shotStart
  entry.reloadStart = reloadStart
  entry.segDur = segDur
  entry.frames = Math.round(segDur * FPS)
  entry.globalStart = cursorSec
  for (const s of entry.sfx) {
    const absPath = sfxPath(entry.cid, s.file)
    if (!existsSync(absPath)) {
      console.warn('Missing SFX:', absPath)
      continue
    }
    const localSec = (s.phase === 'shot' ? shotStart : reloadStart) + s.offset
    audioEvents.push({
      path: absPath,
      delayMs: Math.round((cursorSec + localSec) * 1000),
      label: s.label,
      charId: entry.id,
      localSec,
    })
  }
  cursorSec += entry.frames / FPS
}
const totalDurationSec = cursorSec
console.log(
  `Recording ${SHOWCASE.length} characters with live NIKKE VFX + SFX (${totalDurationSec.toFixed(1)}s, ${audioEvents.length} SFX cues)...`,
)

const server = await createServer({
  configFile: false,
  cacheDir: '.cache/nikke-video-vite',
  server: { host: '127.0.0.1', port: 0, hmr: false },
  plugins: [
    {
      name: 'nikke-video',
      resolveId(id) {
        if (id === '/__three.js') return '\0nikke-three'
      },
      load(id) {
        if (id === '\0nikke-three') {
          return `export * as THREE from 'three'; export { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';`
        }
      },
      configureServer(s) {
        s.middlewares.use('/__stage', (_, res) => {
          res.setHeader('Content-Type', 'text/html')
          res.end(
            '<!doctype html><title>Chibi VFX+SFX Showcase</title><body style="margin:0;background:#0a0f1c"></body>',
          )
        })
        s.middlewares.use('/__vfx', (req, res) => {
          const clean = decodeURIComponent((req.url || '').split('?')[0]).replace(/^\/+/, '')
          const target = resolve(vfxRoot, clean)
          if (!target.startsWith(vfxRoot) || !existsSync(target)) {
            res.statusCode = 404
            res.end('Not found')
            return
          }
          const ext = extname(target).toLowerCase()
          res.setHeader(
            'Content-Type',
            ext === '.png' ? 'image/png' : ext === '.glb' ? 'model/gltf-binary' : 'application/json',
          )
          res.end(readFileSync(target))
        })
      },
    },
  ],
})

const ffmpegVid = spawn('ffmpeg', [
  '-y',
  '-f',
  'image2pipe',
  '-vcodec',
  'mjpeg',
  '-r',
  String(FPS),
  '-i',
  '-',
  '-c:v',
  'libx264',
  '-preset',
  'veryfast',
  '-crf',
  '19',
  '-pix_fmt',
  'yuv420p',
  rawVideoPath,
])
let ffErr = ''
ffmpegVid.stderr.on('data', (d) => {
  ffErr += d.toString()
})

let browser
try {
  await server.listen()
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } })
  await page.goto(server.resolvedUrls.local[0] + '__stage')

  await page.evaluate(
    async ({ WIDTH, HEIGHT, vfxManifest }) => {
      const { THREE, GLTFLoader } = await import('/__three.js')
      const { loadCharacter } = await import('/packages/characters/index.ts')
      const gltfLoader = new GLTFLoader()
      const texLoader = new THREE.TextureLoader()
      const texCache = new Map()
      const meshCache = new Map()

      async function getTex(rel) {
        if (!texCache.has(rel)) {
          const t = await texLoader.loadAsync('/__vfx/' + rel)
          t.colorSpace = THREE.SRGBColorSpace
          t.wrapS = THREE.ClampToEdgeWrapping
          t.wrapT = THREE.ClampToEdgeWrapping
          texCache.set(rel, t)
        }
        return texCache.get(rel).clone()
      }

      async function getMeshGeo(rel) {
        if (!meshCache.has(rel)) {
          const g = await gltfLoader.loadAsync('/__vfx/' + rel)
          let geo = null
          g.scene.traverse((o) => {
            if (!geo && o.isMesh) geo = o.geometry
          })
          meshCache.set(rel, geo)
        }
        return meshCache.get(rel)
      }

      async function buildVfxRig(fxId, targetWorldSize) {
        const desc = vfxManifest[fxId]
        if (!desc?.layers?.length) return null
        const group = new THREE.Group()
        const maxSize = Math.max(0.5, ...desc.layers.map((l) => l.size || 1))
        const instances = []

        for (let li = 0; li < desc.layers.length; li++) {
          const layer = desc.layers[li]
          if (layer.size < maxSize * 0.04) continue // skip microscopic spark specks
          const tex = await getTex(layer.texture)
          tex.needsUpdate = true
          tex.repeat.set(1 / layer.tilesX, 1 / layer.tilesY)

          const isAdd = layer.blend === 'additive'
          const [r, g, b, a] = layer.color
          const col = new THREE.Color(r, g, b)
          // Boost additive layers slightly so painted slash arcs shine against dark navy studio
          if (isAdd && r + g + b < 0.3) col.setRGB(0.8, 0.2, 0.2)
          const mat = new THREE.MeshBasicMaterial({
            map: tex,
            color: col,
            transparent: true,
            opacity: a,
            depthWrite: false,
            side: THREE.DoubleSide,
            blending: isAdd ? THREE.AdditiveBlending : THREE.NormalBlending,
          })

          let mesh
          let isBillboard = true
          const normScale = Math.max(0.28, (layer.size / maxSize) * targetWorldSize)
          if (layer.mesh) {
            const geo = await getMeshGeo(layer.mesh)
            if (geo) {
              geo.computeBoundingBox()
              const bsz = geo.boundingBox.getSize(new THREE.Vector3())
              const maxDim = Math.max(0.01, bsz.x, bsz.y, bsz.z)
              mesh = new THREE.Mesh(geo, mat)
              mesh.userData.baseScale = (normScale / maxDim) * 1.1
              mesh.rotation.set(0.15, 0.3, layer.rotZ || 0)
              isBillboard = false
            }
          }
          if (!mesh) {
            mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat)
            mesh.userData.baseScale = normScale
            mesh.renderOrder = 20 + li
          }
          mesh.visible = false
          group.add(mesh)
          instances.push({ mesh, mat, tex, layer, isBillboard, baseAlpha: a, isAdd })
        }

        return {
          group,
          id: fxId,
          update(age, cam) {
            let anyVisible = false
            for (const inst of instances) {
              const { mesh, mat, tex, layer, isBillboard, baseAlpha } = inst
              const tLocal = age - (layer.delay || 0)
              // Give ultra-short 0.10s Unity flashes at least 0.32s screen visibility at 30fps
              const visLife = Math.max(0.32, Math.min(0.62, layer.life * 1.6))
              if (tLocal < 0 || tLocal > visLife) {
                mesh.visible = false
                continue
              }
              anyVisible = true
              mesh.visible = true
              const u = Math.min(0.999, tLocal / visLife)
              const totalTiles = layer.tilesX * layer.tilesY
              const fFloat = layer.startFrame + u * Math.max(1, layer.endFrame - layer.startFrame)
              const frameIdx = Math.min(totalTiles - 1, Math.max(0, Math.floor(fFloat)))
              const col = frameIdx % layer.tilesX
              const row = Math.floor(frameIdx / layer.tilesX)
              tex.offset.set(col / layer.tilesX, 1 - (row + 1) / layer.tilesY)

              const sGrow = 0.72 + u * 0.55
              mesh.scale.setScalar(mesh.userData.baseScale * sGrow)
              const envAlpha = u < 0.15 ? u / 0.15 : 1 - (u - 0.15) / 0.85
              mat.opacity = Math.max(0, Math.min(1, baseAlpha * envAlpha * 1.15))
              if (isBillboard) {
                mesh.quaternion.copy(cam.quaternion)
                if (layer.rotZ) mesh.rotateZ(layer.rotZ)
              }
            }
            group.visible = anyVisible
          },
          dispose() {
            for (const inst of instances) {
              inst.tex.dispose()
              inst.mat.dispose()
            }
            group.clear()
          },
        }
      }

      const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
      renderer.setSize(WIDTH, HEIGHT)
      renderer.outputColorSpace = THREE.SRGBColorSpace
      renderer.toneMapping = THREE.ACESFilmicToneMapping
      renderer.toneMappingExposure = 1.15

      const scene = new THREE.Scene()
      scene.background = new THREE.Color(0x0d1424)
      scene.fog = new THREE.Fog(0x0d1424, 7, 20)

      const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 1.35)
      const key = new THREE.DirectionalLight(0xfff7ed, 2.15)
      key.position.set(3.5, 6, 5)
      const rim = new THREE.DirectionalLight(0x38bdf8, 1.8)
      rim.position.set(-4, 3, -3)
      const flashLight = new THREE.PointLight(0xffb454, 0, 5)
      flashLight.position.set(0.2, 0.85, 0.9)
      scene.add(hemi, key, rim, flashLight)

      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(4.8, 48),
        new THREE.MeshStandardMaterial({ color: 0x131d33, roughness: 0.72, metalness: 0.15 }),
      )
      floor.rotation.x = -Math.PI / 2
      scene.add(floor)
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.95, 1.02, 48),
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.7,
        }),
      )
      ring.rotation.x = -Math.PI / 2
      ring.position.y = 0.004
      scene.add(ring)
      const grid = new THREE.GridHelper(12, 24, 0x2563eb, 0x1a2640)
      grid.position.y = 0.002
      scene.add(grid)

      const cam = new THREE.PerspectiveCamera(34, WIDTH / HEIGHT, 0.05, 30)
      const comp = document.createElement('canvas')
      comp.width = WIDTH
      comp.height = HEIGHT
      const ctx = comp.getContext('2d')

      window.__stage = {
        THREE,
        loadCharacter,
        buildVfxRig,
        renderer,
        scene,
        cam,
        rim,
        ring,
        flashLight,
        comp,
        ctx,
        actor: null,
        muzRig: null,
        hitRig: null,
      }
    },
    { WIDTH, HEIGHT, vfxManifest },
  )

  for (let si = 0; si < SHOWCASE.length; si++) {
    const entry = SHOWCASE[si]
    console.log(`Rendering [${si + 1}/${SHOWCASE.length}] ${entry.name} (${entry.frames} frames)...`)
    await page.evaluate(async (entry) => {
      const st = window.__stage
      if (st.actor) {
        st.actor.dispose()
        st.actor = null
      }
      if (st.muzRig) {
        st.scene.remove(st.muzRig.group)
        st.muzRig.dispose()
        st.muzRig = null
      }
      if (st.hitRig) {
        st.scene.remove(st.hitRig.group)
        st.hitRig.dispose()
        st.hitRig = null
      }
      st.actor = await st.loadCharacter(entry.id)
      st.scene.add(st.actor.root)
      st.rim.color.set(entry.accent)
      st.ring.material.color.set(entry.accent)
      st.actor.play('aim_start')
      st.actor.update(0.001)

      if (entry.vfxMuz) {
        st.muzRig = await st.buildVfxRig(entry.vfxMuz, 1.35)
        if (st.muzRig) {
          st.muzRig.group.position.set(...entry.vfxMuzPos)
          st.scene.add(st.muzRig.group)
        }
      }
      if (entry.vfxHit) {
        st.hitRig = await st.buildVfxRig(entry.vfxHit, 1.1)
        if (st.hitRig) {
          st.hitRig.group.position.set(...entry.vfxHitPos)
          st.scene.add(st.hitRig.group)
        }
      }
    }, entry)

    const dt = 1 / FPS
    for (let f = 0; f < entry.frames; f++) {
      const t = f * dt
      const b64 = await page.evaluate(
        ({ entry, t, dt, idx, total }) => {
          const st = window.__stage
          let phase = 'AIM'
          if (t >= entry.reloadStart) {
            phase = 'RELOAD'
            if (st.actor.currentClip() !== 'cover_reload') st.actor.play('cover_reload')
          } else if (t >= entry.shotStart) {
            phase = 'FIRE / SLASH'
            if (st.actor.currentClip() !== 'shot') st.actor.play('shot')
          } else {
            if (st.actor.currentClip() !== 'aim_start') st.actor.play('aim_start')
          }
          st.actor.update(dt)

          // Camera framed cleanly for each character (wider for Cinderella's wings)
          const sway = Math.sin(t * 0.85) * 0.16
          const dist = entry.camDist || 3.0
          st.cam.position.set(dist * 0.48 + sway, entry.camY || 1.15, dist * 0.92)
          st.cam.lookAt(0, entry.lookY || 0.78, 0.25)

          // Find most recent active SFX/VFX trigger
          let activeSfx = null
          let latestShotAge = 99
          let flash = 0
          for (const s of entry.sfx) {
            const cueT = (s.phase === 'shot' ? entry.shotStart : entry.reloadStart) + s.offset
            const age = t - cueT
            if (age >= 0 && age < 0.72) {
              activeSfx = { label: s.label, age, phase: s.phase }
              if (s.phase === 'shot') {
                latestShotAge = Math.min(latestShotAge, age)
                if (age < 0.25) flash = Math.max(flash, (1 - age / 0.25) * 6.5)
              }
            }
          }

          if (st.muzRig) st.muzRig.update(latestShotAge, st.cam)
          if (st.hitRig) st.hitRig.update(latestShotAge - 0.08, st.cam)

          st.flashLight.intensity = flash
          st.flashLight.color.set(entry.accent)
          st.renderer.render(st.scene, st.cam)

          const { ctx, comp } = st
          ctx.drawImage(st.renderer.domElement, 0, 0)

          const fadeIn = Math.min(1, t / 0.18)
          const fadeOut = Math.min(1, Math.max(0, (entry.segDur - t) / 0.2))
          const fade = Math.min(fadeIn, fadeOut)

          // Top-left header pill
          ctx.fillStyle = 'rgba(8, 13, 26, 0.82)'
          ctx.fillRect(24, 20, 420, 68)
          ctx.fillStyle = entry.accent
          ctx.fillRect(24, 20, 5, 68)
          ctx.fillStyle = '#f8fafc'
          ctx.font = 'bold 22px sans-serif'
          ctx.fillText(entry.name, 42, 50)
          ctx.fillStyle = '#94a3b8'
          ctx.font = '13px monospace'
          ctx.fillText(`${entry.id} · ${entry.subtitle}`, 42, 74)

          // Top-right counter + phase badge
          ctx.fillStyle = 'rgba(8, 13, 26, 0.82)'
          ctx.fillRect(comp.width - 210, 20, 186, 40)
          ctx.fillStyle =
            phase === 'FIRE / SLASH' ? entry.accent : phase === 'RELOAD' ? '#fbbf24' : '#38bdf8'
          ctx.font = 'bold 14px monospace'
          ctx.fillText(`${idx + 1}/${total} · ${phase}`, comp.width - 196, 45)

          // Bottom-left live SFX + VFX badge
          if (activeSfx) {
            const hasVfx = activeSfx.phase === 'shot' && entry.vfxMuz
            const boxH = hasVfx ? 56 : 40
            const boxY = comp.height - boxH - 18
            ctx.fillStyle = 'rgba(8, 13, 26, 0.88)'
            ctx.fillRect(24, boxY, 370, boxH)
            ctx.strokeStyle = entry.accent
            ctx.lineWidth = 1.5
            ctx.strokeRect(24, boxY, 370, boxH)
            const env = Math.max(0.15, 1 - activeSfx.age / 0.72)
            ctx.fillStyle = entry.accent
            for (let b = 0; b < 5; b++) {
              const h = 6 + Math.abs(Math.sin(t * 28 + b * 1.4)) * 22 * env
              ctx.fillRect(38 + b * 7, boxY + boxH - 10 - h, 4, h)
            }
            ctx.fillStyle = '#e2e8f0'
            ctx.font = 'bold 13px monospace'
            ctx.fillText(`SFX: ${activeSfx.label}`, 82, boxY + 24)
            if (hasVfx) {
              ctx.fillStyle = '#7dd3fc'
              ctx.font = '12px monospace'
              ctx.fillText(`VFX: ${entry.vfxMuz}${entry.vfxHit ? ' + hit' : ''}`, 82, boxY + 44)
            }
          }

          if (fade < 1) {
            ctx.fillStyle = `rgba(6, 10, 20, ${1 - fade})`
            ctx.fillRect(0, 0, comp.width, comp.height)
          }
          return comp.toDataURL('image/jpeg', 0.92).slice('data:image/jpeg;base64,'.length)
        },
        { entry, t, dt, idx: si, total: SHOWCASE.length },
      )
      const ok = ffmpegVid.stdin.write(Buffer.from(b64, 'base64'))
      if (!ok) await new Promise((r) => ffmpegVid.stdin.once('drain', r))
    }
  }

  ffmpegVid.stdin.end()
  await new Promise((resolveDone, rejectDone) => {
    ffmpegVid.on('close', (code) => {
      if (code === 0) resolveDone()
      else rejectDone(new Error(`ffmpeg video encode failed (${code}): ${ffErr.slice(-500)}`))
    })
  })
} finally {
  await browser?.close()
  await server.close()
}

// Mix all synced NIKKE WAV SFX onto the video timeline
console.log('Muxing synced NIKKE WAV SFX into final MP4...')
const ffArgs = ['-y', '-i', rawVideoPath]
const filterParts = []
const mixInputs = []
for (let i = 0; i < audioEvents.length; i++) {
  const ev = audioEvents[i]
  ffArgs.push('-i', ev.path)
  const inIdx = i + 1
  filterParts.push(
    `[${inIdx}:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,adelay=${ev.delayMs}|${ev.delayMs},volume=0.85[a${i}]`,
  )
  mixInputs.push(`[a${i}]`)
}
filterParts.push(
  `${mixInputs.join('')}amix=inputs=${mixInputs.length}:duration=longest:dropout_transition=0:normalize=0,alimiter=limit=0.95[aout]`,
)
ffArgs.push(
  '-filter_complex',
  filterParts.join(';'),
  '-map',
  '0:v:0',
  '-map',
  '[aout]',
  '-c:v',
  'copy',
  '-c:a',
  'aac',
  '-b:a',
  '192k',
  '-t',
  totalDurationSec.toFixed(3),
  '-movflags',
  '+faststart',
  finalVideoPath,
)

const mux = spawnSync('ffmpeg', ffArgs, { encoding: 'utf8' })
if (mux.status !== 0) {
  throw new Error(`ffmpeg audio mux failed: ${mux.stderr?.slice(-800)}`)
}

// Capture a 4x2 frame check right during each character's VFX burst
const selectFrames = SHOWCASE.map((e) => {
  const firstShot = e.sfx.find((s) => s.phase === 'shot')
  return Math.round((e.globalStart + e.shotStart + (firstShot?.offset || 0.1) + 0.12) * FPS)
})
const selExpr = selectFrames.map((n) => `eq(n\\,${n})`).join('+')
spawnSync('ffmpeg', [
  '-y',
  '-i',
  finalVideoPath,
  '-vf',
  `select='${selExpr}',scale=320:-1,tile=4x2`,
  '-vsync',
  '0',
  '-frames:v',
  '1',
  checkGridPath,
])
console.log('DONE:', finalVideoPath)
