import * as T from 'three'
import { loadCharacter } from '../../packages/characters'
import { FieldActors } from '../../packages/engine/field-actors'
import { disposeTree } from '../../packages/engine/stage'
import { createMatch, step } from '../../packages/simulation'
import { equip, player } from '../../packages/simulation/roster'

const width = 216
const height = 280
const cols = 9
const rows = 3
const dt = 1 / 60
const camera = new T.PerspectiveCamera(22, width / height, 0.1, 40)
camera.position.set(5.78, 1.43, 2.24)
camera.lookAt(0, 0.84, 0.02)

async function tile({ id, name }) {
  const scene = new T.Scene()
  scene.background = new T.Color(0x929eb3)
  scene.fog = new T.Fog(0x929eb3, 7, 20)
  const grid = new T.GridHelper(40, 100, 0x455267, 0x455267)
  const floor = new T.Mesh(new T.PlaneGeometry(40, 40), new T.MeshBasicMaterial({ color: 0x77859b }))
  floor.rotation.x = -Math.PI / 2
  floor.position.y = -0.002
  const shadow = new T.Mesh(
    new T.CircleGeometry(0.43, 40),
    new T.MeshBasicMaterial({ color: 0x19273b, transparent: true, opacity: 0.49 }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.005
  const sun = new T.DirectionalLight(0xfff4e6, 1.9)
  sun.position.set(3, 6, 5)
  scene.add(grid, floor, shadow, sun, new T.HemisphereLight(0xfff9f5, 0xb8c9ed, 1.85))

  const actors = new FieldActors(scene)
  await actors.load(0, id, false)
  const actor = actors.get(0)
  const base = await loadCharacter(id)
  base.root.scale.copy(actor.root.scale)

  const match = createMatch({ humans: 1 })
  Object.assign(match, {
    map: -1,
    width: 120,
    depth: 140,
    cover: [],
    stations: [],
    pickups: [],
    phase: 'break',
    time: 99,
    pending: 0,
    lift: undefined,
  })
  const p = player(match, 0, id)
  match.players = [p]
  p.z = -22
  equip(p, 'AR')
  const runner = { ...p, id: 1 }
  actors.syncEquipment(p, actor, true)
  const eq = actors.getEquipment(0)
  for (let i = 0; i < 500 && !eq.mountedWeapon; i++) await new Promise((r) => setTimeout(r, 10))
  if (eq.mountedWeapon !== 'AR') throw Error(id + ' missing rifle')
  const mount = actor.root.getObjectByName('equipped_weapon_mount')
  const { hips, head, leftHand, rightHand, chest } = actor.sharedSkeleton
  const firing = [],
    running = []
  const muzzle = new T.Vector3()
  const v = new T.Vector3()
  const q = new T.Quaternion()
  let maxDrift = 0,
    shots = 0
  const errors = new Set()
  function tick(fire) {
    step(match, [{ x: 0, z: 1, aimX: 0, aimZ: 1, pitch: 0, fire }])
    actors.syncEquipment(p, actor, true)
    actors.animate(p, actor, dt, false, false)
    grid.position.z = -p.z % 0.4
  }

  // Warm past the idle crossfade. Compare the same phase of an independent
  // run action against sustained fire, including every tick between rounds.
  for (let i = -30; i < 72; i++) {
    tick(i >= 0)
    runner.vx = p.vx
    runner.vz = p.vz
    actors.animate(runner, base, dt, false, false)
    if (i < 0) continue
    if (match.events.some((e) => e.type === 'fire')) shots++
    if (actor.currentClip() !== 'run' || !actor.clips.includes('run')) errors.add('clip')
    if (hips) {
      const y = hips.node.getWorldPosition(v).y
      const reference = base.sharedSkeleton.hips.node.getWorldPosition(v).y
      firing.push(y)
      running.push(reference)
      maxDrift = Math.max(maxDrift, Math.abs(y - reference))
      if (!(maxDrift < 1e-5)) errors.add('stride')
    }
    if (!actors.muzzlePosition(0, muzzle) || !Number.isFinite(muzzle.length())) errors.add('muzzle')
    if (!(v.set(0, 0, -1).applyQuaternion(mount.quaternion).z > 0.99)) errors.add('barrel')
    if (head && !(v.set(0, 1, 0).applyQuaternion(head.node.getWorldQuaternion(q)).z > 0.97))
      errors.add('gaze')
    if (chest && rightHand && leftHand) {
      const support = mount.worldToLocal(leftHand.node.getWorldPosition(v))
      if (!(support.z < -0.15 && Math.hypot(support.x, support.y) < 0.13)) errors.add('support')
      if (!(mount.worldToLocal(rightHand.node.getWorldPosition(v)).length() < 1e-5)) errors.add('grip')
    }
  }
  if (shots < 2) errors.add('burst')
  base.dispose()
  const travel = (a) => (a.length ? Number(((Math.max(...a) - Math.min(...a)) * 100).toFixed(2)) : null)
  const result = {
    id,
    name,
    firingCm: travel(firing),
    runningCm: travel(running),
    maxDrift,
    shots,
    mechanical: !chest,
    errors: [...errors],
  }
  for (let i = 0; i < 36; i++) tick(false)
  equip(p, 'AR')
  return {
    result,
    tick,
    render(renderer) {
      actors.updateRemoteFlashes(match, 0, false, camera, true)
      renderer.render(scene, camera)
    },
    dispose() {
      actors.dispose()
      disposeTree(scene)
    },
  }
}

function caption(ctx, result) {
  const { id, name, mechanical, firingCm, runningCm, errors } = result
  const flag = errors.length ? 'CHECK' : mechanical ? 'MECH' : firingCm < 1 ? 'FLAT' : 'AR'
  const color = flag === 'AR' ? '#a6fff0' : '#ffdb86'
  ctx.lineWidth = 4
  ctx.strokeStyle = '#151e2b'
  ctx.strokeRect(0, 0, width, height)
  const g = ctx.createLinearGradient(0, 0, 0, height)
  g.addColorStop(0, '#0b1729bf')
  g.addColorStop(0.21, '#13253a00')
  g.addColorStop(0.81, '#13253a00')
  g.addColorStop(1, '#0b1729e8')
  ctx.fillStyle = g
  ctx.fillRect(2, 2, width - 4, height - 4)
  ctx.fillStyle = '#fff'
  ctx.font = 'bold 13px Arial'
  ctx.fillText(name.toUpperCase(), 9, 19, flag === 'AR' ? 169 : 139)
  ctx.font = '12px monospace'
  ctx.fillText(id, 9, 35)
  ctx.fillStyle = color
  ctx.textAlign = 'right'
  ctx.font = 'bold 12px Arial'
  ctx.fillText(flag, width - 9, 19)
  ctx.textAlign = 'left'
  ctx.font = 'bold 13px Arial'
  const msg =
    firingCm === null
      ? 'No hip joint'
      : Math.round(firingCm) + ' cm firing  /  ' + Math.round(runningCm) + ' cm running'
  ctx.fillText(msg, 9, height - 10, width - 18)
}

export async function pageGrid(outfits) {
  const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
  const w = cols * width,
    h = rows * height
  renderer.setSize(w, h)
  renderer.setClearColor(0x151e2b)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  const tiles = await Promise.all(outfits.map(tile))
  let last = -1
  const positions = tiles.map((_, i) => [(i % cols) * width, Math.floor(i / cols) * height])
  return {
    results: tiles.map((t) => t.result),
    frame(tick) {
      while (last < tick) {
        last++
        for (const t of tiles) t.tick(last >= 15 && last < 111)
      }
      renderer.setScissorTest(false)
      renderer.clear()
      renderer.setScissorTest(true)
      tiles.forEach((t, i) => {
        const [x, y] = positions[i]
        renderer.setViewport(x, h - height - y, width, height)
        renderer.setScissor(x, h - height - y, width, height)
        t.render(renderer)
      })
      ctx.drawImage(renderer.domElement, 0, 0)
      tiles.forEach((t, i) => {
        ctx.save()
        ctx.translate(...positions[i])
        caption(ctx, t.result)
        ctx.restore()
      })
      return canvas.toDataURL('image/jpeg', 0.965).split(',')[1]
    },
    dispose() {
      for (const t of tiles) t.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
