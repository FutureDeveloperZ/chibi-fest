import { readFileSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const WEAPONS = [
  ['hg_soline', 'c071_00'],
  ['hg_quency', 'c403_00'],
  ['ar_rapi', 'c010_00'],
  ['ar_dorothy', 'c233_01'],
  ['smg_signal', 'c022_00'],
  ['smg_miranda', 'c032_00'],
  ['sg_neon', 'c011_00'],
  ['sg_drake', 'c101_00'],
  ['mg_diesel', 'c072_00'],
  ['mg_elegg', 'c500_00'],
  ['sr_delta', 'c020_00'],
  ['sr_alice', 'c191_00'],
  ['sr_redhood', 'c470_00'],
  ['rl_anis', 'c012_00'],
  ['rl_laplace', 'c100_00'],
]

const blueprints = Object.fromEntries(
  WEAPONS.map(([key]) => [
    key,
    JSON.parse(readFileSync(`artifacts/custom-weapons/blueprints/${key}.json`, 'utf8')),
  ]),
)

const pageHtml = `<!doctype html>
<html><head><link rel="icon" href="data:,"></head><body>
<script type="module">
import * as T from 'three'
import { loadCharacter } from '/packages/characters/index.ts'

const UPPER_JOINTS = [
  'spine', 'chest', 'neck',
  'leftShoulder', 'leftUpperArm', 'leftForearm', 'leftHand',
  'rightShoulder', 'rightUpperArm', 'rightForearm', 'rightHand',
]

const r4 = (n) => Math.round(n * 10000) / 10000
const qArr = (q) => [r4(q.x), r4(q.y), r4(q.z), r4(q.w)]
const vArr = (v) => [r4(v.x), r4(v.y), r4(v.z)]

function samplePose(owner, clipName, bp, advanceSec) {
  const clip = owner.clips.includes(clipName) ? clipName : 'shot'
  owner.play(clip)
  for (let i = 0; i < 45; i++) owner.update(0.02)
  if (advanceSec > 0) owner.update(advanceSec)
  owner.root.updateMatrixWorld(true)

  const spineNode = owner.sharedSkeleton.spine?.node
  if (!spineNode) throw new Error('Missing spine on ' + owner.id)

  let primaryBone = null
  owner.rig.traverse((n) => {
    if (n.isBone && n.name === bp.primaryBone) primaryBone = n
  })
  if (!primaryBone) throw new Error('Missing primaryBone ' + bp.primaryBone + ' on ' + owner.id)

  const rootInv = owner.root.matrixWorld.clone().invert()
  const spineWorld = rootInv.clone().multiply(spineNode.matrixWorld)
  const sp = new T.Vector3(), spineRootQuat = new T.Quaternion(), ss = new T.Vector3()
  spineWorld.decompose(sp, spineRootQuat, ss)

  const fromNorm = new T.Matrix4().fromArray(bp.mounts[0].fromNormMatrix)
  const gunInSpine = spineNode.matrixWorld.clone().invert().multiply(primaryBone.matrixWorld).multiply(fromNorm)
  const gp = new T.Vector3(), gq = new T.Quaternion(), gs = new T.Vector3()
  gunInSpine.decompose(gp, gq, gs)

  // Auto-align upper-body spine yaw (and level steep pitch on dual-pistol flourishes like Quency)
  // so the weapon barrel (-Z in normalized weapon space) points 100% straight forward along actor +Z!
  const gunWorldQ = spineRootQuat.clone().multiply(gq)
  const muzzleDir = new T.Vector3(0, 0, -1).applyQuaternion(gunWorldQ).normalize()
  const yawErr = Math.atan2(muzzleDir.x, muzzleDir.z)
  const alignYaw = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), -yawErr)
  spineRootQuat.premultiply(alignYaw)
  muzzleDir.applyQuaternion(alignYaw)
  if (Math.abs(muzzleDir.y) > 0.2) {
    const pitchErr = Math.asin(Math.max(-1, Math.min(1, muzzleDir.y)))
    const alignPitch = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), pitchErr)
    spineRootQuat.premultiply(alignPitch)
  }

  const joints = {}
  for (const j of UPPER_JOINTS) {
    const node = owner.sharedSkeleton[j]?.node
    if (node) joints[j] = qArr(node.quaternion)
  }

  return {
    spineRootQuat: qArr(spineRootQuat),
    joints,
    gunPos: vArr(gp),
    gunQuat: qArr(gq),
    gunScale: r4((gs.x + gs.y + gs.z) / 3),
  }
}

window.extractAll = async function(list, bps) {
  const out = {}
  for (const [key, charId] of list) {
    const bp = bps[key]
    const owner = await loadCharacter(charId)
    const holdClip = owner.clips.includes('aim_idle') ? 'aim_idle' : (owner.clips.includes('cover_shot') ? 'cover_shot' : 'shot')
    const shotClip = owner.clips.includes('cover_shot') && bp.dualWield ? 'cover_shot' : 'shot'
    const hold = samplePose(owner, holdClip, bp, 0.05)
    const shot = samplePose(owner, shotClip, bp, 0.14)
    owner.dispose()
    out[key] = { owner: charId, hold, shot }
  }
  return out
}
</script></body></html>`

const server = await createServer({
  configFile: false,
  cacheDir: '.cache/weapons-nikke/vite-extract-poses',
  logLevel: 'error',
  server: { host: '127.0.0.1', port: 0, hmr: false },
  plugins: [
    {
      name: 'extract-poses',
      configureServer(s) {
        s.middlewares.use('/__extract', async (_req, res) => {
          res.setHeader('Content-Type', 'text/html')
          res.end(await s.transformIndexHtml('/__extract', pageHtml))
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
  const page = await browser.newPage()
  page.on('pageerror', (e) => console.error('PAGEERROR:', e))
  await page.goto(server.resolvedUrls.local[0] + '__extract')
  const poses = await page.evaluate(({ list, bps }) => window.extractAll(list, bps), {
    list: WEAPONS,
    bps: blueprints,
  })
  writeFileSync('packages/characters/weapon-poses.json', JSON.stringify(poses, null, 2) + '\n')
  console.log('Extracted weapon poses:', Object.keys(poses).length)
} finally {
  await browser?.close()
  await server.close()
}
