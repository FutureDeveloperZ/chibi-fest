import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { sanitizeProfile } from '../packages/progression/index.ts'
import { Impacts, surface, surfaces } from '../packages/rendering/impacts.ts'
import { flicker, lightShader, MuzzleLights } from '../packages/rendering/lighting.ts'
import { clear, sight } from '../packages/simulation/arena.ts'
import { createMatch, step } from '../packages/simulation/index.ts'
import { zombieMaps } from '../packages/simulation/maps.ts'
import { equip, stats } from '../packages/simulation/roster.ts'
import { type Weapon, weapons } from '../packages/simulation/weapons.ts'

for (const { name, id } of zombieMaps)
  for (const weapon of Object.keys(weapons) as Weapon[]) {
    test(name + ' / ' + weapon + ' firing, cadence, wall contact and ammo', () => {
      const s = createMatch({ mode: 'zombies', map: id })
      const p = s.players[0]
      equip(p, weapon)
      p.z = id === 1 ? 13 : 22
      const input = { x: 0, z: 0, aimX: 0, aimZ: -1, fire: true }
      step(s, [input])
      assert.equal(s.events.find((e) => e.type === 'fire')?.weapon, weapon)
      assert.equal(p.ammo, stats[weapon].ammo - 1)
      if (weapon === 'RL' || weapon === 'BLADE') assert.equal(s.bullets[0]?.kind, weapon)
      else {
        assert.equal(s.bullets.length, 0)
        const hits = s.events.filter((e) => e.type === 'impact')
        assert.equal(hits.length, weapons[weapon].pellets)
        for (const hit of hits) {
          assert.ok(hit.direction && hit.direction[2] < 0)
          assert.ok(hit.z < p.z && hit.z > p.z - 2)
        }
      }
      step(s, [input])
      assert.equal(p.ammo, stats[weapon].ammo - 1)
      assert.ok(weapons[weapon].flash.duration < 0.1)
    })
  }
test('lighting circuits vary independently, are deterministic and can be disabled', () => {
  const values = Array.from({ length: 1200 }, (_, i) => flicker(i / 60, 1, false))
  assert.ok(Math.min(...values) > 0.4 && Math.min(...values) < 0.8)
  assert.ok(Math.max(...values) <= 1)
  assert.ok(values.some((v, i) => v !== flicker(i / 60, 2, false)))
  values.forEach((v, i) => {
    assert.equal(v, flicker(i / 60, 1, false))
    assert.equal(flicker(i / 60, 1, true), 1)
  })
  assert.equal(sanitizeProfile({ brightness: Infinity }).brightness, 1)
  assert.equal(sanitizeProfile({ brightness: 10 }).brightness, 1.6)
})
test('remote shots cannot steal local light, reduced flashes attenuate and all lights expire', () => {
  const scene = new T.Scene(),
    eye = new T.Camera(),
    pool = new MuzzleLights(scene, 0)
  for (let id = 0; id < 50; id++) pool.fire({ id, x: id, z: 0, type: 'fire', weapon: 'SG', target: -1 })
  pool.update(0.016, 1, false, 1, eye)
  assert.equal(scene.children.length, 3)
  assert.equal(pool.slots[0].owner, 0)
  const full = pool.slots[0].light.intensity
  assert.ok(full > 0)
  pool.update(0, 1, true, 1, eye)
  assert.ok(pool.slots[0].light.intensity < full * 0.1)
  pool.update(0.1, 1, false, 1, eye)
  assert.ok(pool.slots.every((s) => s.light.intensity === 0))
})
test('surface registry and decals follow moving meshes, culling and expiry', () => {
  assert.equal(surface(3), surfaces.metal)
  assert.equal(surface(6), surfaces.timber)
  assert.equal(surface(7), surfaces.fabric)
  const marks = new Impacts(4)
  const panel = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({ uniforms: { muzzle: { value: 0 } } }),
  )
  marks.bind(panel)
  assert.equal(
    marks.add(
      {
        type: 'impact',
        id: 0,
        x: 0,
        y: 0,
        z: 0,
        target: -1,
        direction: [0, 0, -1],
      },
      0,
    ),
    surfaces.stone,
  )
  panel.position.x = 4
  panel.updateMatrixWorld()
  marks.update(1)
  const matrix = new T.Matrix4()
  marks.batch.getMatrixAt(0, matrix)
  assert.equal(matrix.elements[12], 4)
  assert.ok(Math.abs(matrix.elements[14] - 0.002) < 0.00001)
  panel.visible = false
  marks.update(2)
  assert.equal(marks.batch.count, 0)
  panel.visible = true
  marks.update(3)
  assert.equal(marks.batch.count, 1)
  marks.update(46)
  assert.equal(marks.batch.count, 0)
})

test('impact stamps stay inside the hit panel even near a corner', () => {
  const marks = new Impacts(4)
  const panel = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({ uniforms: { muzzle: { value: 0 } } }),
  )
  marks.bind(panel)
  for (const x of [0.98, -0.98])
    marks.add(
      {
        type: 'impact',
        id: 0,
        x,
        y: 0.98,
        z: 0,
        target: -1,
        direction: [0, 0, -1],
      },
      0,
    )
  marks.update(0)
  assert.equal(marks.batch.count, 2)
  const matrix = new T.Matrix4()
  for (let i = 0; i < 2; i++) {
    marks.batch.getMatrixAt(i, matrix)
    for (const x of [-0.5, 0.5])
      for (const y of [-0.5, 0.5]) {
        const p = new T.Vector3(x, y, 0).applyMatrix4(matrix)
        assert.ok(Math.max(Math.abs(p.x), Math.abs(p.y)) <= 1.000001)
      }
  }
})

test('nearby trim does not steal a wall hit, and expired marks release their mesh', () => {
  const root = new T.Group()
  for (const z of [0, 0.45]) {
    const panel = new T.Mesh(
      new T.PlaneGeometry(),
      new T.ShaderMaterial({ uniforms: { muzzle: { value: 0 } } }),
    )
    panel.position.z = z
    root.add(panel)
  }
  const marks = new Impacts()
  marks.bind(root)
  marks.add(
    {
      type: 'impact',
      id: 0,
      x: 0,
      y: 0,
      z: 0,
      target: -1,
      direction: [0, 0, -1],
    },
    0,
  )
  marks.update(0)
  const matrix = new T.Matrix4()
  marks.batch.getMatrixAt(0, matrix)
  assert.ok(Math.abs(matrix.elements[14] - 0.002) < 0.00001)
  marks.update(46)
  marks.update(0)
  assert.equal(marks.batch.count, 0)
})

test('a close wall holds the muzzle light on the camera side until hidden', () => {
  const wall = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({ uniforms: { muzzle: { value: 0 } } }),
  )
  wall.position.z = -0.12
  const marks = new Impacts()
  marks.bind(wall)
  const lights = new MuzzleLights(undefined, 0, marks)
  const camera = new T.Camera()
  lights.fire({ type: 'fire', id: 0, x: 0, z: 0, target: -1, weapon: 'AR' })
  lights.update(0.016, 1, false, 1, camera)
  const source = lights.slots[0]
  assert.ok(source.light.position.z > wall.position.z)
  assert.equal(source.pulse.z, source.light.position.z)
  wall.visible = false
  lights.update(0.001, 1, false, 1, camera)
  assert.equal(source.light.position.z, -0.25)
})

test('impact stamps never overhang a cutout inside a merged mesh', () => {
  const shape = new T.Shape([
    new T.Vector2(-1, -1),
    new T.Vector2(1, -1),
    new T.Vector2(1, 1),
    new T.Vector2(-1, 1),
  ])
  shape.holes.push(
    new T.Path([
      new T.Vector2(-0.5, -0.5),
      new T.Vector2(-0.5, 0.5),
      new T.Vector2(0.5, 0.5),
      new T.Vector2(0.5, -0.5),
    ]),
  )
  const wall = new T.Mesh(
    new T.ShapeGeometry(shape),
    new T.ShaderMaterial({ uniforms: { muzzle: { value: 0 } } }),
  )
  const marks = new Impacts()
  marks.bind(wall)
  const shoot = (x: number) =>
    marks.add(
      {
        type: 'impact',
        id: 0,
        x,
        y: 0,
        z: 0,
        target: -1,
        direction: [0, 0, -1],
      },
      0,
    )
  shoot(0.55)
  shoot(0.51)
  shoot(0.8)
  marks.update(0)
  assert.ok(marks.batch.count >= 2)
  const matrix = new T.Matrix4()
  for (let i = 0; i < marks.batch.count; i++) {
    marks.batch.getMatrixAt(i, matrix)
    for (const [x, y] of [
      [-0.5, 0],
      [0.5, 0],
      [0, 0.5],
      [0, -0.5],
    ]) {
      const p = new T.Vector3(x, y, 0).applyMatrix4(matrix)
      assert.ok(Math.max(Math.abs(p.x), Math.abs(p.y)) >= 0.499999, 'inside the cutout')
      assert.ok(Math.max(Math.abs(p.x), Math.abs(p.y)) <= 1.000001)
    }
  }
})

test('muzzle light reach stops at walls and the shader clips to it', () => {
  const lights = new MuzzleLights(undefined, 0)
  const wallAt = (x: number) => (ax: number, _az: number, bx: number) => !(ax < x && bx > x)
  lights.fire({ type: 'fire', id: 0, x: 0, z: 0, target: -1, weapon: 'SG' }, wallAt(2))
  const radius = weapons.SG.flash.radius
  const reach = lights.uniforms.reach.value
  const bins = reach.length / 3
  assert.equal(bins, 32)
  assert.ok(reach[0] > 1.8 && reach[0] < 2.6, 'wall direction +x: ' + reach[0])
  assert.ok(reach[bins / 2] >= radius - 0.01, 'open direction -x')
  // Remote shots without a probe stay unclipped, and a new shot resets stale reach.
  lights.fire({ type: 'fire', id: 1, x: 0, z: 0, target: -1, weapon: 'AR' })
  assert.ok(reach.slice(bins, bins * 2).every((r) => r >= weapons.AR.flash.radius - 0.01))
  assert.match(lightShader, /reach\[/)
})

test('impact stamps also land on faces that point away from the shooter', () => {
  const wall = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: { muzzle: { value: 0 } },
      side: T.DoubleSide,
    }),
  )
  const marks = new Impacts()
  marks.bind(wall)
  marks.add(
    {
      type: 'impact',
      id: 0,
      x: 0,
      y: 0,
      z: 0,
      target: -1,
      direction: [0, 0, 1],
    },
    0,
  )
  marks.update(0)
  assert.equal(marks.batch.count, 1)
})

test('shotgun pellets scatter randomly in both directions, within the cone', () => {
  const shots = (map: number) => {
    const s = createMatch({ mode: 'zombies', map })
    const p = s.players[0]
    equip(p, 'SG')
    p.z = map === 1 ? 13 : 22
    const out: { x: number; y: number }[] = []
    for (let i = 0; i < 12; i++) {
      p.ammo = stats.SG.ammo
      p.cooldown = 0
      s.events.length = 0
      step(s, [{ x: 0, z: 0, aimX: 0, aimZ: -1, fire: true }])
      for (const e of s.events) if (e.type === 'impact') out.push({ x: e.x - p.x, y: e.y ?? 0 })
    }
    return out
  }
  for (const { id } of zombieMaps) {
    const hits = shots(id)
    assert.ok(hits.length >= 60)
    const ys = new Set(hits.map((h) => h.y.toFixed(3)))
    assert.ok(ys.size > hits.length / 2, 'vertical scatter: ' + ys.size + ' heights')
    const xs = new Set(hits.map((h) => h.x.toFixed(3)))
    assert.ok(xs.size > hits.length / 2, 'horizontal scatter')
    // Not an evenly spaced fan: consecutive pellets are not monotonic left to right.
    const fan = hits.slice(0, 6).map((h) => h.x)
    assert.ok(fan.some((x, i) => i > 0 && x < fan[i - 1]) && fan.some((x, i) => i > 0 && x > fan[i - 1]))
    assert.deepEqual(shots(id), hits, 'deterministic for a given match seed')
  }
})

test('eye-level sight lets muzzle light pass low furniture but not tall obstacles', () => {
  for (const { id } of zombieMaps) {
    const s = createMatch({ mode: 'zombies', map: id })
    const base = s.players[0]
    let lowOnly = 0,
      tall = 0
    for (const origin of [base, ...s.stations.slice(0, 40)]) {
      const from = { x: origin.x, z: origin.z, deck: base.deck }
      for (let k = 0; k < 64; k++)
        for (const d of [2, 3.5, 5]) {
          const a = (k / 64) * Math.PI * 2
          const to = { x: from.x + Math.cos(a) * d, z: from.z + Math.sin(a) * d, deck: base.deck }
          const walk = clear(s, from, to)
          const view = sight(s, from, to)
          if (!walk && view) lowOnly++
          if (!view) tall++
        }
    }
    assert.ok(lowOnly > 0, 'map ' + id + ' has low furniture that light passes')
    assert.ok(tall > 0, 'map ' + id + ' still blocks light with tall obstacles')
  }
})

test('sight checks follow crouch height and deck changes with shared cover', () => {
  const s = createMatch({ mode: 'zombies', map: 1 })
  s.cover = [{ x: 0, z: 0, w: 2, d: 0.4, h: 1.1 }]
  const visible = (deck: number, eye: number) =>
    sight(s, { x: 0, z: 1, deck }, { x: 0, z: -1, deck }, eye)
  assert.ok(visible(0, 1.42))
  assert.ok(!visible(0, 0.94))
  assert.ok(visible(3.2, 0.94))
  s.cover[0].h = 5
  assert.ok(!visible(3.2, 1.42))
})

test('muzzle floor masks cover solid decks and preserve the open atrium and lift shaft', () => {
  for (const { id } of zombieMaps) {
    const lights = new MuzzleLights(undefined, 0, undefined, id)
    const mask = lights.uniforms.deckMask.value!
    const { data, width, height } = mask.image
    assert.ok(data)
    const sample = (x: number, z: number, k = 0) =>
      data[2 * (Math.floor(z * 4 + height / 2) * width + Math.floor(x * 4 + width / 2)) + k]
    if (id === 1) {
      assert.equal(sample(0, 12), 255)
      assert.equal(sample(0, 19), 0)
      assert.equal(sample(0, 12, 1), 0)
    } else {
      assert.equal(sample(0, 31), 255)
      assert.equal(sample(0, 31, 1), 255)
      assert.equal(sample(0, 3, 1), 0)
      assert.equal(sample(0, -38), 0)
      assert.equal(sample(0, -38, 1), 0)
    }
    let disposed = false
    mask.addEventListener('dispose', () => {
      disposed = true
    })
    lights.dispose()
    assert.ok(disposed)
  }
})

test('raised trim on a single assembly receives a visible mark ahead of its backing panel', () => {
  const panel = new T.PlaneGeometry(2, 2)
  const front = panel.clone().translate(0, 0, 0.39)
  const merged = new T.BufferGeometry()
  merged.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [
        ...panel.toNonIndexed().attributes.position.array,
        ...front.toNonIndexed().attributes.position.array,
      ],
      3,
    ),
  )
  const mesh = new T.Mesh(merged, new T.ShaderMaterial({ uniforms: { muzzle: { value: 0 } } }))
  const marks = new Impacts()
  marks.bind(mesh)
  marks.add({ type: 'impact', id: 0, x: 0, y: 0, z: 0, target: -1, direction: [0, 0, -1] }, 0)
  marks.update(0)
  assert.equal(marks.batch.count, 1)
  const matrix = new T.Matrix4()
  marks.batch.getMatrixAt(0, matrix)
  assert.ok(matrix.elements[14] > 0.39)
})
