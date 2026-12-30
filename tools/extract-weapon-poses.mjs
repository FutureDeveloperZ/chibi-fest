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

  const primaryMount = bp.mounts.find((m) => m.boneName === bp.primaryBone)
  const fromNorm = new T.Matrix4().fromArray(primaryMount.fromNormMatrix)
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

  // Dual pistols are posed independently by the owner. Turn each wrist, with its gun, about the
  // hand so both barrels share the firing line while the palm keeps its authored grip.
  const forward = new T.Vector3(0, 0, 1).applyQuaternion(spineRootQuat.clone().invert())
  const straighten = (joint, pos, quat) => {
    const hand = owner.sharedSkeleton[joint].node
    const spineInv = spineNode.matrixWorld.clone().invert()
    const pivot = hand.getWorldPosition(new T.Vector3()).applyMatrix4(spineInv)
    const muzzle = new T.Vector3(0, 0, -1).applyQuaternion(quat)
    const turn = new T.Quaternion().setFromUnitVectors(muzzle, forward)
    pos.sub(pivot).applyQuaternion(turn).add(pivot)
    quat.premultiply(turn)
    const arm = new T.Quaternion()
    for (let n = hand.parent; n && n !== spineNode; n = n.parent) arm.premultiply(n.quaternion)
    joints[joint] = qArr(arm.clone().invert().multiply(turn).multiply(arm).multiply(hand.quaternion))
  }

  let offhand
  if (bp.dualWield) {
    straighten('rightHand', gp, gq)
    const mount = bp.mounts.find((m) => m.boneName !== bp.primaryBone)
    let bone = null
    owner.rig.traverse((n) => {
      if (n.isBone && n.name === mount.boneName) bone = n
    })
    if (!bone) throw new Error('Missing offhand bone ' + mount.boneName + ' on ' + owner.id)
    const pos = new T.Vector3(), quat = new T.Quaternion()
    spineNode.matrixWorld.clone().invert().multiply(bone.matrixWorld)
      .multiply(new T.Matrix4().fromArray(mount.fromNormMatrix))
      .decompose(pos, quat, new T.Vector3())
    straighten('leftHand', pos, quat)
    offhand = { pos: vArr(pos), quat: qArr(quat) }
  }

  return {
    spineRootQuat: qArr(spineRootQuat),
    joints,
    gunPos: vArr(gp),
    gunQuat: qArr(gq),
    gunScale: r4((gs.x + gs.y + gs.z) / 3),
    ...(offhand && { offhand }),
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
    // Dual-pistol clips flip both guns skyward mid-loop. 0.4 s in, both barrels are level.
    const shot = samplePose(owner, shotClip, bp, bp.dualWield ? 0.4 : 0.14)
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
