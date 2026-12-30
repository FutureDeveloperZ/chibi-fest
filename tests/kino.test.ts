import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { Box3, Camera, Mesh, Scene, Vector3 } from 'three'
import { kinoScene } from '../packages/arena/kino.ts'
import { hiddenByWall } from '../packages/arena/kino-visibility.ts'
import { dropDisplay } from '../packages/engine/drops.ts'
import { applyFrame, encoder } from '../packages/networking/protocol.ts'
import { clear, slide } from '../packages/simulation/arena.ts'
import { damage } from '../packages/simulation/combat.ts'
import { dropKinds, dropNames, pickups } from '../packages/simulation/drops.ts'
import { theaterLane } from '../packages/simulation/entrance.ts'
import { createMatch, open } from '../packages/simulation/index.ts'
import { gallery, galleryView, kinoFloor, poweredBarrier } from '../packages/simulation/kino.ts'
import { tickKino } from '../packages/simulation/kino-actions.ts'
import { mysteryBox, tickBoxes } from '../packages/simulation/mystery-box.ts'
import { player } from '../packages/simulation/roster.ts'
import { chase, interact, nearStation } from '../packages/simulation/zombies.ts'

for (const side of [-1, 1])
  test('Kino route ' + side + ' costs 4250 and restores central access', () => {
    const s = createMatch({ mode: 'zombies', map: 1, humans: 4 })
    const scene = new Scene(),
      view = kinoScene(scene, s)
    for (const p of s.players) assert(open(s, p.x, p.z))
    const p = s.players[0]
    p.points = 4250
    function walk(x: number, z: number) {
      const steps = Math.ceil(Math.hypot(x - p.x, z - p.z) / 0.07)
      const dx = (x - p.x) / steps,
        dz = (z - p.z) / steps
      for (let i = 0; i < steps; i++) {
        const old = p.deck
        slide(s, p, dx, dz)
        assert(Math.abs(old - p.deck) < 0.05, 'continuous stairs')
      }
      assert(Math.hypot(p.x - x, p.z - z) < 0.01, `blocked moving to ${x},${z} at ${p.x},${p.z}`)
    }
    function use(x: number, z: number) {
      walk(x, z)
      p.swapLock = false
      interact(s, p, { x: 0, z: 0, aimX: 0, aimZ: -1, interact: true })
    }
    if (side > 0) {
      walk(6.15, 22)
      walk(6.15, 12.6)
      assert.equal(p.deck, 3.2)
      walk(-6.15, 12.6)
      walk(-9.56, 12.6)
      walk(-9.56, 14.7)
      assert.equal(p.deck, gallery)
      assert(!open(galleryView(s, p.deck), -11.04, 14.7))
      assert(!open(galleryView(s, p.deck), -9.56, 15.72))
      walk(-9.56, 12.6)
      walk(11, 12.6)
      walk(11, 15)
    } else {
      walk(-11, 22)
      walk(-11, 15)
      walk(-9.56, 14.7)
      assert.equal(p.deck, 0)
      walk(-9.56, 12.58)
      walk(6.12, 12.58)
      assert.equal(p.deck, 0)
      walk(-9.56, 12.58)
      walk(-11, 15)
    }
    const lane = 23 * side
    use(15 * side, 15)
    walk(lane, 15)
    use(lane, 9)
    walk(lane, -2)
    assert.equal(p.deck, 0)
    use(lane, -9)
    walk(lane, -19)
    use(15 * side, -19)
    walk(0, -19)
    assert.equal(p.points, 0)
    for (const z of [-13, 11]) assert(!open(s, 0, z))
    use(0, -22)
    assert(clear(s, { x: 0, z: -21 }, { x: 0, z: 19 }, 0.48))
    assert(!open(s, -17 * side, 15))
    view.update(0, new Camera(), s)
    view.dispose()
    assert.equal(scene.children.length, 0)
  })

function setup() {
  const s = createMatch({ mode: 'zombies', map: 1 })
  const p = s.players[0]
  p.points = 50000
  function use(name: string) {
    const q = s.stations.find((q) => (q.name ?? q.kind) === name && !q.open)!
    assert(q, name)
    assert(open(s, q.x, q.z), name)
    Object.assign(p, { x: q.x, z: q.z, deck: q.deck, swapLock: false })
    assert.equal(nearStation(s, p), q)
    interact(s, p, { x: 0, z: 0, aimX: 0, aimZ: -1, interact: true })
    return q
  }
  return { s, p, use }
}
test('Link sequence, booth upgrade, timed return and cooldown', () => {
  const { s, p, use } = setup()
  assert(!use('Stage teleporter').uses)
  use('Stage power')
  use('Stage teleporter')
  use('Lobby link pad')
  use('Stage teleporter')
  assert.equal(p.z, -30)
  use('bench')
  assert(p.upgraded)
  assert.equal(p.points, 45000)
  s.tick = 1800
  tickKino(s)
  assert.equal(p.z, 15)
  assert(!use('Stage teleporter').uses)
})
test('Kino perks, self-revive, third slot and rotating box', () => {
  const { s, p, use } = setup()
  use('Juggernog')
  assert.equal(p.points, 50000)
  use('Quick Revive')
  use('Stage power')
  for (const name of ['Juggernog', 'Mule Kick', 'Speed Cola', 'Double Tap']) use(name)
  assert.equal(p.hp, 250)
  p.protection = 0
  damage(s, p, 300)
  assert.equal(p.hp, 250)
  assert.equal(p.perks?.length, 4)
  const price = p.points
  const first = s.stations.find((q) => q.device === 'box' && !q.open)!
  for (let i = 0; i < 5; i++) {
    use('Mystery Box')
    s.tick += mysteryBox.roll
    use('Mystery Box')
    assert(!first.open, 'The box stays until its lid is shut')
    s.tick += mysteryBox.close
    tickBoxes(s)
  }
  assert(first.open)
  assert.equal(s.stations.filter((q) => q.device === 'box' && !q.open).length, 1)
  assert.equal(p.points, price - 4750)
  assert(p.third)
  assert.equal(new Set([p.weapon, p.holster?.weapon, p.third.weapon]).size, 3)
})
test('Doorway traps only kill zombies crossing their doorway, turrets track and emit shots, and duplicates are rejected', () => {
  for (const name of ['Fire trap', 'Electric trap', 'Stage turret', 'Foyer turret']) {
    const { s, p, use } = setup()
    use('Stage power')
    const targetStation = s.stations.find((q) => q.name === name)!
    if (targetStation.gate !== undefined) {
      // Doorway traps stay locked until their doorway is opened.
      const before = p.points
      use(name)
      assert.equal(p.points, before)
      const door = s.stations[targetStation.gate]
      Object.assign(p, { x: door.x, z: door.z + 1.5, deck: door.deck, swapLock: false })
      interact(s, p, { x: 0, z: 0, aimX: 0, aimZ: -1, interact: true })
      assert.equal(door.open, true)
      assert.equal(typeof door.openedAt, 'number')
    }
    const q = use(name)
    const balance = p.points
    use(name)
    assert.equal(p.points, balance)

    const enemy = player(s, 1)
    if (q.device === 'trap') {
      assert(q.zone, name + ' should have a doorway kill zone')
      // A zombie standing beside the wall switch (outside the doorway) must survive.
      Object.assign(enemy, {
        x: q.x,
        z: q.z,
        deck: q.deck ?? 0,
        team: 1,
        hp: 30,
        protection: 0,
        breach: -1,
      })
      s.players.push(enemy)
      tickKino(s)
      assert.equal(enemy.hp, 30, name + ' must not kill zombies outside the doorway')
      // Moving the zombie into the doorway kills it immediately.
      Object.assign(enemy, { x: q.zone.x, z: q.zone.z })
      tickKino(s)
      assert.equal(enemy.hp, 0, name + ' must kill zombies crossing the doorway')
    } else {
      // Turret shoots visible zombies (including Foyer stairs elevation) and records fire telemetry.
      Object.assign(enemy, {
        x: q.name === 'Foyer turret' ? 23 : q.x,
        z: q.name === 'Foyer turret' ? 3.5 : q.z + 3,
        deck: q.name === 'Foyer turret' ? 1.6 : (q.deck ?? 0),
        team: 1,
        hp: 30,
        protection: 0,
        breach: -1,
      })
      s.players.push(enemy)
      s.events.length = 0
      tickKino(s)
      assert.equal(enemy.hp, 0)
      assert(q.target, name + ' must record target for visible laser fire')
      assert(
        s.events.some((e) => e.type === 'fire'),
        name + ' must emit fire event',
      )
    }
    enemy.hp = 30
    s.tick = 1800
    tickKino(s)
    assert.equal(enemy.hp, 30)
  }
})

test('Kino breach routes reach both levels of the gallery, stairs and open theater', () => {
  const s = createMatch({ mode: 'zombies', map: 1 })
  const p = s.players[0],
    zombie = player(s, 1)
  s.players.push(zombie)
  for (const q of s.stations)
    if (q.kind === 'door') {
      q.open = true
      s.cover = s.cover.filter((c) => !poweredBarrier(c) && (c.x !== q.x || c.z !== q.z))
    }
  for (const q of s.stations) {
    if (q.kind !== 'window') continue
    for (const [x, z, deck] of [
      [-9.54, 14.35, gallery],
      [-9.54, 14.35],
      [0, 15],
      [0, 12.6],
      [0, 12.6, gallery],
      [-6, 12.6],
      [6, 12.6],
      [-6, 12.6, 3.2],
      [6, 12.6, 3.2],
      [6, 16],
      [-6, 16],
      [-11, 15],
      [13, 15],
      [-22, 16],
      [23, 18],
      [23, 3],
      [-21, 0],
      [22, -6],
      [-24, -17],
      [19, -18],
      [0, -19],
      [0, -4],
      [10, 4],
      [-11, 6],
      [15, 21],
    ]) {
      Object.assign(p, { x, z, deck: deck ?? kinoFloor(x, z), protection: 100 })
      Object.assign(zombie, {
        x: q.x + q.normal!.x,
        z: q.z + q.normal!.z,
        deck: q.deck,
        nextThink: 0,
        breach: -1,
        team: 1,
      })
      const distance = () => Math.hypot(p.x - zombie.x, p.z - zombie.z, p.deck - zombie.deck)
      for (s.tick = 0; s.tick < 5000 && distance() > 1.42; s.tick++) chase(s, zombie)
      assert(distance() <= 1.42, `Window ${q.x},${q.z} could not reach ${x},${z} at height ${p.deck}`)
    }
  }
})

test('Kino power, perk slots and a shared trip survive the online frame codec', () => {
  const s = createMatch({ mode: 'zombies', map: 1, humans: 3 })
  const send = encoder()
  let peer = structuredClone(s)
  const sync = () => (peer = applyFrame(peer, JSON.parse(JSON.stringify(send(s, [], false)))))
  send(s, [], true)
  const [p, bystander, passenger] = s.players
  assert.equal(nearStation(s, p), undefined)
  assert.equal(s.stations.find((q) => q.name === 'Quick Revive')!.cost, 1500)
  p.points = 12500
  const use = (name: string) => {
    const q = s.stations.find((q) => q.name === name && !q.open)!
    Object.assign(p, { x: q.x, z: q.z, deck: q.deck, swapLock: false })
    interact(s, p, { x: 0, z: 0, aimX: 0, aimZ: -1, interact: true })
    s.tick++
    sync()
  }
  s.tick = 90
  use('Stage power')
  assert.equal(peer.stations.find((q) => q.name === 'Stage power')!.openedAt, 90)
  assert(!peer.cover.some(poweredBarrier))
  use('Mule Kick')
  for (let i = 0; i < 2; i++) {
    use('Mystery Box')
    s.tick += mysteryBox.roll
    use('Mystery Box')
    s.tick += mysteryBox.close
    tickBoxes(s)
  }
  assert.deepEqual(peer.players[0].perks, ['Mule Kick'])
  assert.equal(peer.players[0].third?.weapon, p.third?.weapon)
  use('Stage teleporter')
  use('Lobby link pad')
  Object.assign(passenger, { x: 0.5, z: -17, deck: 0 })
  use('Stage teleporter')
  assert.equal(peer.players[0].z, -30)
  assert.equal(peer.players[2].z, -30)
  assert.equal(peer.players[1].z, bystander.z)
  s.tick += 1800
  tickKino(s)
  sync()
  assert.equal(peer.players[0].z, 15)
  assert.equal(peer.players[2].z, 15)
})

test('Kino runtime model has separate doors, curtain leaves, stations and gallery art', () => {
  const data = readFileSync(new URL('../public/environment/kino.glb', import.meta.url))
  assert.equal(data.readUInt32LE(8), data.length)
  const gltf = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString())
  assert.ok(data.length < 6_000_000)
  assert.ok(gltf.extensionsRequired.includes('EXT_meshopt_compression'))
  assert.ok(gltf.extensionsRequired.includes('KHR_mesh_quantization'))
  const layers = new Set(gltf.nodes.map((n: { name: string }) => n.name))
  for (const name of [
    'MainDoors',
    'MainDoorL',
    'MainDoorR',
    'Lobby',
    'House',
    'Seats',
    'CurtainL',
    'CurtainR',
    'Stage',
    'Switch',
    'SwitchLever',
    'Bench',
    'StagePad',
    'LobbyPad',
    'Booth',
    'Return',
    'Alley',
  ]) {
    assert(layers.has(name), name)
  }
  for (const [base, count] of Object.entries({
    Gate: 8,
    Window: 8,
    Mystery: 9,
    MysteryLid: 9,
    Vendor: 5,
    Trap: 5,
    Sentinel: 2,
    SentinelHead: 2,
  })) {
    for (let i = 0; i < count; i++) assert(layers.has(base + i), base + i)
  }
  for (let i = 0; i < 8; i++) {
    assert(layers.has('Gate' + i + 'L'), 'Gate' + i + 'L')
    assert(layers.has('Gate' + i + 'R'), 'Gate' + i + 'R')
  }
  const { art } = JSON.parse(
    readFileSync(new URL('../public/environment/kino.json', import.meta.url), 'utf8'),
  )
  for (let i = 4; i < 8; i++) assert(art.some((row: unknown[]) => row[4] === i))
})

test('Every Kino breach starts around a corner, shares the boards, then vaults the actual sill', () => {
  const s = createMatch({ mode: 'zombies', map: 1 })
  const enemy = player(s, 1),
    next = player(s, 2)
  s.players.push(enemy, next)
  for (const [i, q] of s.stations.entries()) {
    if (q.kind !== 'window') continue
    const n = q.normal!,
      p = s.players[0]
    Object.assign(p, { x: q.x, z: q.z, deck: q.deck, protection: 100 })
    assert.equal(nearStation(s, p), q)
    for (let j = 0; j < 15; j++) slide(s, p, -n.x * 0.03, -n.z * 0.03)
    assert((q.x - p.x) * n.x + (q.z - p.z) * n.z < 0.1, 'camera can pass through the boards')
    for (const bot of [enemy, next]) {
      Object.assign(bot, { team: 1, breach: i, hp: 54, deck: q.deck, jumpHeight: 0, interacting: 0 })
      theaterLane.place(bot, q)
      assert(Math.abs(theaterLane.distance(bot, q) - theaterLane.length) < 1e-6)
      assert(Math.abs(bot.aimX * n.x + bot.aimZ * n.z) < 1e-6, 'initially walks across the opening')
    }
    let jumped = false,
      turned = false
    for (s.tick = 0; s.tick < 690 && enemy.breach >= 0; s.tick++) {
      const prev = theaterLane.distance(enemy, q)
      chase(s, enemy)
      chase(s, next)
      const front = theaterLane.distance(enemy, q)
      assert(front <= prev + 1e-6 && prev - front < 0.1, 'no snapping at the corner')
      const facing = enemy.aimX * n.x + enemy.aimZ * n.z
      if (facing > 0.2 && facing < 0.8) turned = true
      if (enemy.jumpHeight > 0.45) jumped = true
      if (enemy.interacting > 0) {
        assert(Math.abs(front - theaterLane.sill - 0.63) < 0.002)
        if (next.interacting > 0) assert(Math.hypot(next.x - enemy.x, next.z - enemy.z) > 0.85)
      }
    }
    assert(turned && jumped)
    assert.equal(enemy.breach, -1)
    assert.equal(q.boards, 0)
    assert(open(s, enemy.x, enemy.z), 'enemy lands inside the playable floor')
    assert(Math.abs(enemy.deck! - q.deck!) < 0.01)
    assert.equal(nearStation(s, p), q)
    // Repairs must wait until both of the queued actors are through the opening.
    for (let j = 0; j < 90 && next.breach >= 0; j++) chase(s, next)
    assert.equal(next.breach, -1)
    p.interacting = 0
    for (let j = 0; j < 42; j++) interact(s, p, { x: 0, z: 0, aimX: -n.x, aimZ: -n.z, interact: true })
    assert.equal(q.boards, 1)
  }
})

test('The partial east route still connects a ground floor target through the balcony', () => {
  for (const [gates, x, z, goalX, goalZ] of [
    [2, 28, -3, -6, 12.6],
    [4, -6, 24, 19, -18],
  ]) {
    const s = createMatch({ mode: 'zombies', map: 1 })
    for (const q of s.stations.slice(4, 4 + gates)) {
      q.open = true
      s.cover = s.cover.filter((c) => c.x !== q.x || c.z !== q.z)
    }
    const p = s.players[0],
      bot = player(s, 1)
    Object.assign(p, { x: goalX, z: goalZ, protection: 100 })
    Object.assign(bot, { x, z, team: 1, breach: -1 })
    s.players.push(bot)
    const distance = () => Math.hypot(p.x - bot.x, p.z - bot.z, p.deck - bot.deck)
    for (s.tick = 0; s.tick < 5700 && distance() > 1.42; s.tick++) chase(s, bot)
    assert(distance() <= 1.42)
  }
})

test('Gold zombie drops use distinct pooled meshes and only announce names on collection', () => {
  const s = createMatch({ mode: 'zombies', map: 1 })
  const p = s.players[0],
    scene = new Scene(),
    draw = dropDisplay(scene),
    camera = new Camera()
  s.pickups = dropKinds.map((kind) => ({ kind, x: 0, z: p.z, cd: 0 }))
  draw(s, p, camera, 1)
  for (const kind of dropKinds) {
    const icon = scene.getObjectByName('Drop-' + kind)
    assert(icon?.visible)
    assert.equal(icon.children[0].type, 'Mesh')
    assert(!icon.children.some((o) => o.type === 'Sprite'))
  }
  const active = scene.children.slice()
  draw(s, p, camera, 2)
  assert.deepEqual(scene.children, active)
  const w = s.stations.find((q) => q.kind === 'window')!
  p.reserve = 0
  w.boards = 0
  pickups(s)
  assert.equal(p.reserve, p.maxAmmo * 5)
  assert.equal(w.boards, 4)
  assert.equal(s.double, 25)
  assert.equal(s.purge, 18)
  assert.deepEqual(
    s.events.filter((e) => e.type === 'pickup').map((e) => e.message),
    dropKinds.map((k) => dropNames[k]),
  )
  draw(s, p, camera, 3)
  assert(!scene.children.some((o) => o.visible))
})

test('Baked occluders hide only entire boxes behind solid theater walls', () => {
  const { walls } = JSON.parse(
    readFileSync(new URL('../public/environment/kino.json', import.meta.url), 'utf8'),
  )
  const eye = new Vector3(0, 1.42, 8)
  const box = (x: number, y: number, z: number) =>
    new Box3(new Vector3(x - 0.1, y - 0.1, z - 0.1), new Vector3(x + 0.1, y + 0.1, z + 0.1))
  assert.equal(hiddenByWall(eye, box(8, 1.42, 14), walls), true)
  assert.equal(hiddenByWall(eye, box(0, 1.42, 14), walls), false)
  assert.equal(hiddenByWall(eye, box(8, 1.42, 9), walls), false)
  assert.equal(hiddenByWall(eye, box(0, 7, 14), walls), true)
  assert.equal(hiddenByWall(eye, box(3.65, 1.42, 12), walls), false)
  assert.equal(hiddenByWall(new Vector3(0, 1.42, 0), box(18, 1.42, 0), walls), true)
})

test('Nino meshopt decode retains UV16 charts, vertex lighting and byte finish IDs', async () => {
  const { MeshoptDecoder } = await import('three/examples/jsm/libs/meshopt_decoder.module.js')
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js')
  const model = readFileSync(new URL('../public/environment/kino.glb', import.meta.url))
  const { scene } = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(new Uint8Array(model).buffer, '')
  let chart = 0,
    prelit = 0,
    triangles = 0
  for (const mesh of scene.children) {
    assert.ok(mesh instanceof Mesh)
    const { uv, color } = mesh.geometry.attributes
    assert.ok(uv.normalized && uv.array instanceof Uint16Array)
    assert.ok(color.normalized && color.itemSize === 4 && color.array instanceof Uint8Array)
    triangles += mesh.geometry.index.count / 3
    for (let i = 0; i < uv.count; i++) {
      if (uv.getX(i) > 0) chart++
      else prelit++
    }
    mesh.geometry.dispose()
    mesh.material.dispose()
  }
  assert.ok(triangles < 360000 && chart > 10000 && prelit > 100000)
})
