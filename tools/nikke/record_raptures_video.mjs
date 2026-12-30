// Record a frame-exact 30fps MP4 showcasing extracted NIKKE Raptures performing their native
// walk/stalk and attack animations with live extracted NIKKE Rapture VFX and synced WAV SFX.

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
const rawVideoPath = resolve(outDir, '.raptures-raw.mp4')
const finalVideoPath = resolve(outDir, 'raptures-showcase.mp4')
const checkGridPath = resolve(outDir, 'raptures-video-check.png')

const sfxPath = (file) => resolve('artifacts/nikke-extract/sfx/raptures', file)
const vfxRoot = resolve('artifacts/nikke-extract/vfx')
const glbRoot = resolve('artifacts/nikke-extract/raptures')
const vfxManifest = JSON.parse(readFileSync(resolve(vfxRoot, 'manifest.json'), 'utf8')).effects

const SHOWCASE = [
  {
    id: 'mmg001',
    name: 'MMG-001 · TROOPER',
    subtitle: 'Bipedal Mass-Produced Rapture · Twin AR',
    accent: '#ef4444',
    walkClip: 'move_front',
    shotClip: 'shot_01',
    walkDur: 2.9,
    shotDur: 2.5,
    vfxMuz: 'fx_m_ins_muz_red_strong',
    vfxHit: 'fx_m_ins_hit_red_strong',
    sfx: [
      { t: 0.18, kind: 'step', file: 'sfx_scn_2rapturestep.wav' },
      { t: 1.05, kind: 'howl', file: 'sfx_scn_smallrapturehowl1.wav' },
      { t: 1.7, kind: 'step', file: 'sfx_scn_2rapturestep.wav' },
      { t: 3.05, kind: 'shot', file: 'mob_common_proj_shot_1.wav' },
      { t: 3.65, kind: 'shot', file: 'mob_common_proj_shot_2.wav' },
      { t: 4.25, kind: 'shot', file: 'mob_common_proj_shot_3.wav' },
    ],
  },
  {
    id: 'mmg004',
    name: 'MMG-004 · SPIDER',
    subtitle: 'Quadruped Crawler · Scuttling Gait + Energy Blasters',
    accent: '#38bdf8',
    walkClip: 'move_front',
    shotClip: 'shot_01',
    walkDur: 2.9,
    shotDur: 2.5,
    vfxMuz: 'fx_m_ins_muz_blue_strong',
    vfxHit: 'fx_m_proj_des_hit_01_blue',
    sfx: [
      { t: 0.15, kind: 'step', file: 'sfx_scn_4rapturestep.wav' },
      { t: 1.45, kind: 'step', file: 'sfx_scn_5rapturestep.wav' },
      { t: 3.05, kind: 'shot', file: 'mob_common_proj_shot_4.wav' },
      { t: 3.7, kind: 'shot', file: 'mob_common_proj_shot_2.wav' },
      { t: 4.35, kind: 'shot', file: 'exp_mob_energy_1.wav' },
    ],
  },
  {
    id: 'bmg001',
    name: 'BMG-001 · STALKER',
    subtitle: 'Spindly Quadruped · Uncanny Insect Stride',
    accent: '#f97316',
    walkClip: 'move_front',
    shotClip: 'shot_01',
    walkDur: 2.9,
    shotDur: 2.5,
    vfxMuz: 'fx_m_ins_muz_normal_strong',
    vfxHit: 'fx_m_ins_hit_red_strong',
    sfx: [
      { t: 0.15, kind: 'step', file: 'sfx_scn_3rapturestep.wav' },
      { t: 0.9, kind: 'howl', file: 'sfx_scn_smallrapturehowl2.wav' },
      { t: 1.7, kind: 'step', file: 'sfx_scn_3rapturestep.wav' },
      { t: 3.05, kind: 'shot', file: 'mob_common_proj_shot_1.wav' },
      { t: 3.75, kind: 'shot', file: 'exp_mob_energy_2.wav' },
      { t: 4.4, kind: 'shot', file: 'mob_common_proj_shot_3.wav' },
    ],
  },
  {
    id: 'mcg001',
    name: 'MCG-001 · TYRANT CLASS',
    subtitle: 'Heavy 7.6m Armored Walker · Dual Cannon & EMP',
    accent: '#dc2626',
    walkClip: 'move_front',
    shotClip: 'shot_02',
    walkDur: 3.0,
    shotDur: 2.7,
    vfxMuz: 'fx_mmg008_emp_shot_red',
    vfxHit: 'fx_m_mcg001_enforce_red',
    sfx: [
      { t: 0.12, kind: 'step', file: 'sfx_scn_rapturemovinghuge.wav' },
      { t: 1.5, kind: 'howl', file: 'sfx_scn_rapturehowl.wav' },
      { t: 3.1, kind: 'shot', file: 'sfx_scn_raptureaim.wav' },
      { t: 3.6, kind: 'shot', file: 'sfx_scn_rapturebeam.wav' },
      { t: 4.45, kind: 'shot', file: 'exp_mob_energy_3.wav' },
    ],
  },
  {
    id: 'mma001',
    name: 'MMA-001 · FLYER',
    subtitle: 'Aerial Drone Rapture · Winged Hover & Plasma Fire',
    accent: '#22d3ee',
    walkClip: 'move_front',
    shotClip: 'shot_01',
    walkDur: 2.7,
    shotDur: 2.4,
    vfxMuz: 'fx_m_ins_muz_blue_strong',
    vfxHit: 'fx_m_proj_des_hit_01_blue',
    sfx: [
      { t: 0.15, kind: 'step', file: 'sfx_scn_flyrapturerun.wav' },
      { t: 1.25, kind: 'step', file: 'xba001_move_1.wav' },
      { t: 2.85, kind: 'shot', file: 'mob_common_proj_shot_2.wav' },
      { t: 3.45, kind: 'shot', file: 'mob_common_proj_shot_4.wav' },
      { t: 4.05, kind: 'shot', file: 'exp_mob_energy_4.wav' },
    ],
  },
  {
    id: 'bbg002',
    name: 'BBG-002 · BLACKSMITH',
    subtitle: '15.4m Tyrant Boss · Heavy Stomp, Tentacles & Slam',
    accent: '#f43f5e',
    walkClip: 'move_front_01',
    shotClip: 'shot_fire_01',
    walkDur: 3.3,
    shotDur: 2.8,
    vfxMuz: 'fx_bbg002_hit',
    vfxHit: 'fx_bbg002_shot_05_grondsmoke',
    sfx: [
      { t: 0.15, kind: 'step', file: 'bbg002_appear_1.wav' },
      { t: 1.45, kind: 'step', file: 'bbg002_dash_land_1.wav' },
      { t: 3.4, kind: 'shot', file: 'bbg002_shot04_1.wav' },
      { t: 4.45, kind: 'shot', file: 'bbg002_shot05_1.wav' },
    ],
  },
  {
    id: 'bbg003',
    name: 'BBG-003 · SIEGE BOSS',
    subtitle: '15.1m Armored Fortress · Gatling & Red Barrier Laser',
    accent: '#fb7185',
    walkClip: 'move_front_01',
    shotClip: 'shot_fire_01',
    walkDur: 3.0,
    shotDur: 2.9,
    vfxMuz: 'fx_bbg003_sk3_hit',
    vfxHit: 'fx_bbg003_immune_barrier_red',
    sfx: [
      { t: 0.15, kind: 'step', file: 'bbg003_footstep1.wav' },
      { t: 1.25, kind: 'step', file: 'bbg003_footstep2.wav' },
      { t: 1.8, kind: 'howl', file: 'sfx_scn_rapturehowlhuge.wav' },
      { t: 3.1, kind: 'shot', file: 'bbg003_shot_02_gatling.wav' },
      { t: 4.25, kind: 'shot', file: 'bbg003_sk4_lasershot.wav' },
    ],
  },
]

const audioEvents = []
let cursorSec = 0
for (const entry of SHOWCASE) {
  entry.shotStart = entry.walkDur
  entry.segDur = entry.walkDur + entry.shotDur + 0.25
  entry.frames = Math.round(entry.segDur * FPS)
  entry.globalStart = cursorSec
  for (const s of entry.sfx) {
    const absPath = sfxPath(s.file)
    if (!existsSync(absPath)) {
      console.warn('Missing Rapture SFX:', absPath)
      continue
    }
    audioEvents.push({
      path: absPath,
      delayMs: Math.round((cursorSec + s.t) * 1000),
      label: s.file,
      kind: s.kind,
    })
  }
  cursorSec += entry.frames / FPS
}
const totalDurationSec = cursorSec
console.log(
  `Recording ${SHOWCASE.length} Raptures with live NIKKE VFX + SFX (${totalDurationSec.toFixed(1)}s, ${audioEvents.length} SFX cues)...`,
)

const server = await createServer({
  configFile: false,
  cacheDir: '.cache/nikke-rapture-video-vite',
  server: { host: '127.0.0.1', port: 0, hmr: false },
  plugins: [
    {
      name: 'nikke-rapture-video',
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
            '<!doctype html><title>Raptures VFX+SFX Showcase</title><body style="margin:0;background:#0a0f1c"></body>',
          )
        })
        s.middlewares.use('/__rapture', (req, res) => {
          const clean = decodeURIComponent((req.url || '').split('?')[0]).replace(/^\/+/, '')
          const target = resolve(glbRoot, clean)
          if (!target.startsWith(glbRoot) || !existsSync(target)) {
            res.statusCode = 404
            res.end('Not found')
            return
          }
          res.setHeader('Content-Type', 'model/gltf-binary')
          res.end(readFileSync(target))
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
          if (layer.size < maxSize * 0.04) continue
          const tex = await getTex(layer.texture)
          tex.needsUpdate = true
          tex.repeat.set(1 / layer.tilesX, 1 / layer.tilesY)

          const isAdd = layer.blend === 'additive'
          const [r, g, b, a] = layer.color
          const col = new THREE.Color(r, g, b)
          if (isAdd && r + g + b < 0.3) col.setRGB(1.0, 0.22, 0.18)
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
          const normScale = Math.max(targetWorldSize * 0.25, (layer.size / maxSize) * targetWorldSize)
          if (layer.mesh) {
            const geo = await getMeshGeo(layer.mesh)
            if (geo) {
              geo.computeBoundingBox()
              const bsz = geo.boundingBox.getSize(new THREE.Vector3())
              const maxDim = Math.max(0.01, bsz.x, bsz.y, bsz.z)
              mesh = new THREE.Mesh(geo, mat)
              mesh.userData.baseScale = (normScale / maxDim) * 1.15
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
          instances.push({ mesh, mat, tex, layer, isBillboard, baseAlpha: a })
        }

        return {
          group,
          update(age, cam) {
            let anyVisible = false
            for (const inst of instances) {
              const { mesh, mat, tex, layer, isBillboard, baseAlpha } = inst
              const tLocal = age - (layer.delay || 0)
              const visLife = Math.max(0.38, Math.min(0.75, layer.life * 1.5))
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

              const sGrow = 0.72 + u * 0.58
              mesh.scale.setScalar(mesh.userData.baseScale * sGrow)
              const envAlpha = u < 0.14 ? u / 0.14 : 1 - (u - 0.14) / 0.86
              mat.opacity = Math.max(0, Math.min(1, baseAlpha * envAlpha * 1.2))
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
              box.union(obj.geometry.boundingBox.clone().applyMatrix4(obj.matrixWorld))
            }
          }
        })
        if (box.isEmpty()) box.set(new THREE.Vector3(-1, 0, -1), new THREE.Vector3(1, 2, 1))
        return box
      }

      const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
      renderer.setSize(WIDTH, HEIGHT)
      renderer.outputColorSpace = THREE.SRGBColorSpace
      renderer.toneMapping = THREE.ACESFilmicToneMapping
      renderer.toneMappingExposure = 1.25

      const scene = new THREE.Scene()
      scene.background = new THREE.Color(0x0b101d)

      const hemi = new THREE.HemisphereLight(0xdbeafe, 0x262f44, 1.55)
      const key = new THREE.DirectionalLight(0xfff4e0, 2.35)
      key.position.set(14, 24, 18)
      const rim = new THREE.DirectionalLight(0xef4444, 2.0)
      rim.position.set(-16, 10, -12)
      const flashLight = new THREE.PointLight(0xff4444, 0, 40)
      scene.add(hemi, key, rim, flashLight)

      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(1, 48),
        new THREE.MeshStandardMaterial({ color: 0x131b2e, roughness: 0.75, metalness: 0.15 }),
      )
      floor.rotation.x = -Math.PI / 2
      scene.add(floor)
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.94, 1.0, 48),
        new THREE.MeshBasicMaterial({
          color: 0xef4444,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.7,
        }),
      )
      ring.rotation.x = -Math.PI / 2
      scene.add(ring)
      const grid = new THREE.GridHelper(10, 20, 0xef4444, 0x1e293b)
      scene.add(grid)

      const cam = new THREE.PerspectiveCamera(38, WIDTH / HEIGHT, 0.05, 500)
      const comp = document.createElement('canvas')
      comp.width = WIDTH
      comp.height = HEIGHT
      const ctx = comp.getContext('2d')

      window.__rstage = {
        THREE,
        gltfLoader,
        buildVfxRig,
        computeSkinnedBox,
        renderer,
        scene,
        cam,
        rim,
        ring,
        floor,
        grid,
        flashLight,
        comp,
        ctx,
        curGroup: null,
        mixer: null,
        actions: {},
        activeKey: null,
        center: new THREE.Vector3(),
        radius: 2,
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
      const st = window.__rstage
      if (st.curGroup) {
        st.scene.remove(st.curGroup)
        st.curGroup = null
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

      const gltf = await st.gltfLoader.loadAsync(`/__rapture/${entry.id}.glb`)
      st.curGroup = gltf.scene
      st.scene.add(st.curGroup)
      st.mixer = new st.THREE.AnimationMixer(st.curGroup)
      st.actions = {}
      const walkClip =
        gltf.animations.find((a) => a.name === entry.walkClip) ||
        gltf.animations.find((a) => a.name.startsWith('move_front')) ||
        gltf.animations[0]
      const shotClip =
        gltf.animations.find((a) => a.name === entry.shotClip) ||
        gltf.animations.find((a) => a.name.startsWith('shot')) ||
        walkClip
      st.actions.walk = st.mixer.clipAction(walkClip)
      st.actions.shot = st.mixer.clipAction(shotClip)
      st.actions.walk.play()
      st.activeKey = 'walk'
      st.mixer.update(0.01)

      const box = st.computeSkinnedBox(st.curGroup)
      const size = box.getSize(new st.THREE.Vector3())
      st.center = box.getCenter(new st.THREE.Vector3())
      st.radius = Math.max(1.0, size.length() * 0.5)

      // Fit stage floor/ring/grid to Rapture's real scale
      st.floor.position.set(st.center.x, box.min.y, st.center.z)
      st.floor.scale.setScalar(st.radius * 3.2)
      st.ring.position.set(st.center.x, box.min.y + st.radius * 0.004, st.center.z)
      st.ring.scale.setScalar(st.radius * 1.15)
      st.ring.material.color.set(entry.accent)
      st.grid.position.set(st.center.x, box.min.y + st.radius * 0.002, st.center.z)
      st.grid.scale.setScalar(st.radius * 0.65)
      st.rim.color.set(entry.accent)
      st.flashLight.distance = st.radius * 6
      st.flashLight.position.set(
        st.center.x,
        st.center.y + st.radius * 0.2,
        st.center.z + st.radius * 0.85,
      )
      st.cam.near = Math.max(0.05, st.radius * 0.02)
      st.cam.far = st.radius * 30
      st.cam.updateProjectionMatrix()

      if (entry.vfxMuz) {
        st.muzRig = await st.buildVfxRig(entry.vfxMuz, st.radius * 1.05)
        if (st.muzRig) {
          st.muzRig.group.position.set(
            st.center.x,
            st.center.y + size.y * 0.08,
            st.center.z + st.radius * 0.65,
          )
          st.scene.add(st.muzRig.group)
        }
      }
      if (entry.vfxHit) {
        st.hitRig = await st.buildVfxRig(entry.vfxHit, st.radius * 0.95)
        if (st.hitRig) {
          st.hitRig.group.position.set(
            st.center.x + st.radius * 0.25,
            st.center.y,
            st.center.z + st.radius * 1.15,
          )
          st.scene.add(st.hitRig.group)
        }
      }
    }, entry)

    const dt = 1 / FPS
    for (let f = 0; f < entry.frames; f++) {
      const t = f * dt
      const b64 = await page.evaluate(
        ({ entry, t, dt, idx, total }) => {
          const st = window.__rstage
          const phase = t >= entry.shotStart ? 'ATTACK / FIRE' : 'WALK / STALK'
          const wanted = t >= entry.shotStart ? 'shot' : 'walk'
          if (st.activeKey !== wanted) {
            const prev = st.actions[st.activeKey]
            const next = st.actions[wanted]
            next.reset().play()
            if (prev) next.crossFadeFrom(prev, 0.14, false)
            st.activeKey = wanted
          }
          st.mixer.update(dt)

          // Smooth side-3/4 to front-3/4 camera arc showing creepy legs & attack front
          const angle = 0.78 - Math.min(1, t / entry.segDur) * 0.42
          const dist = st.radius * 2.45
          st.cam.position.set(
            st.center.x + Math.sin(angle) * dist,
            st.center.y + st.radius * 0.55,
            st.center.z + Math.cos(angle) * dist,
          )
          st.cam.lookAt(st.center)

          let activeSfx = null
          let latestShotAge = 99
          let flash = 0
          for (const s of entry.sfx) {
            const age = t - s.t
            if (age >= 0 && age < 0.78) {
              activeSfx = { label: s.file, age, kind: s.kind }
              if (s.kind === 'shot') {
                latestShotAge = Math.min(latestShotAge, age)
                if (age < 0.28) flash = Math.max(flash, (1 - age / 0.28) * 14)
              }
            }
          }
          if (st.muzRig) st.muzRig.update(latestShotAge, st.cam)
          if (st.hitRig) st.hitRig.update(latestShotAge - 0.1, st.cam)

          st.flashLight.intensity = flash
          st.flashLight.color.set(entry.accent)
          st.renderer.render(st.scene, st.cam)

          const { ctx, comp } = st
          ctx.drawImage(st.renderer.domElement, 0, 0)

          const fadeIn = Math.min(1, t / 0.18)
          const fadeOut = Math.min(1, Math.max(0, (entry.segDur - t) / 0.2))
          const fade = Math.min(fadeIn, fadeOut)

          // Top-left header pill
          ctx.fillStyle = 'rgba(8, 12, 24, 0.84)'
          ctx.fillRect(24, 20, 440, 68)
          ctx.fillStyle = entry.accent
          ctx.fillRect(24, 20, 5, 68)
          ctx.fillStyle = '#f8fafc'
          ctx.font = 'bold 22px sans-serif'
          ctx.fillText(entry.name, 42, 50)
          ctx.fillStyle = '#94a3b8'
          ctx.font = '13px monospace'
          ctx.fillText(entry.subtitle, 42, 74)

          // Top-right counter + phase badge
          ctx.fillStyle = 'rgba(8, 12, 24, 0.84)'
          ctx.fillRect(comp.width - 220, 20, 196, 40)
          ctx.fillStyle = phase === 'ATTACK / FIRE' ? entry.accent : '#38bdf8'
          ctx.font = 'bold 14px monospace'
          ctx.fillText(`${idx + 1}/${total} · ${phase}`, comp.width - 206, 45)

          // Bottom-left live SFX + VFX badge
          if (activeSfx) {
            const hasVfx = activeSfx.kind === 'shot' && entry.vfxMuz
            const boxH = hasVfx ? 56 : 40
            const boxY = comp.height - boxH - 18
            ctx.fillStyle = 'rgba(8, 12, 24, 0.88)'
            ctx.fillRect(24, boxY, 410, boxH)
            ctx.strokeStyle = entry.accent
            ctx.lineWidth = 1.5
            ctx.strokeRect(24, boxY, 410, boxH)
            const env = Math.max(0.15, 1 - activeSfx.age / 0.78)
            ctx.fillStyle = entry.accent
            for (let b = 0; b < 5; b++) {
              const h = 6 + Math.abs(Math.sin(t * 28 + b * 1.4)) * 22 * env
              ctx.fillRect(38 + b * 7, boxY + boxH - 10 - h, 4, h)
            }
            ctx.fillStyle = '#e2e8f0'
            ctx.font = 'bold 13px monospace'
            ctx.fillText(`SFX: ${activeSfx.label}`, 82, boxY + 24)
            if (hasVfx) {
              ctx.fillStyle = '#fca5a5'
              ctx.font = '12px monospace'
              ctx.fillText(`VFX: ${entry.vfxMuz}`, 82, boxY + 44)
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

// Mix all synced NIKKE Rapture WAV SFX onto the video timeline
console.log('Muxing synced NIKKE Rapture WAV SFX into final MP4...')
const ffArgs = ['-y', '-i', rawVideoPath]
const filterParts = []
const mixInputs = []
for (let i = 0; i < audioEvents.length; i++) {
  const ev = audioEvents[i]
  ffArgs.push('-i', ev.path)
  const inIdx = i + 1
  filterParts.push(
    `[${inIdx}:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,adelay=${ev.delayMs}|${ev.delayMs},volume=0.88[a${i}]`,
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

// Extract visual verification frames (one per Rapture during attack VFX burst)
spawnSync('ffmpeg', [
  '-y',
  '-i',
  finalVideoPath,
  '-vf',
  `fps=1/5.5,scale=320:-1,tile=4x2`,
  '-frames:v',
  '1',
  checkGridPath,
])
console.log('DONE:', finalVideoPath)
