import assert from 'node:assert/strict'
import test from 'node:test'
import { DoubleSide, Group, MeshBasicMaterial, Raycaster, Vector3 } from 'three'
import { architecture } from '../packages/arena/coin/house'
import { toolkit, type XYZ } from '../packages/arena/coin/kit'
import { B, gateLabel, gates, U } from '../packages/simulation/coin'
import { coinPrompt } from '../packages/simulation/coin-actions'
import { createMatch } from '../packages/simulation/index'

test('Coin Rush stair walls meet both sides of the balcony and both glazed corners', () => {
  // Sample the actual batched triangles, not the (already closed) collision walls.
  const group = new Group()
  const material = new MeshBasicMaterial({ side: DoubleSide })
  const k = toolkit(group, material, () => [0, 0, 1, 1])
  architecture(k)
  const parts = k.finish()
  function sealed(point: XYZ, normal: XYZ) {
    const direction = new Vector3(...normal)
    const origin = new Vector3(...point).addScaledVector(direction, -0.4)
    const ray = new Raycaster(origin, direction, 0, 0.8)
    assert.ok(
      parts.some(
        ({ bounds, m }) =>
          bounds.distanceToPoint(origin) <= 0.8 && ray.intersectObject(m, false).length > 0,
      ),
      'Missing wall at ' + point.join(', '),
    )
  }
  for (const a of [-1, 1]) {
    for (const y of [3.19, 3.84, 4.5, 5.11]) {
      for (const z of [-11.3, -10.5, -9.6, -8.53]) sealed([3.5 * a, y, z], [a, 0, 0])
      for (const x of [3.75, 4.1, 4.84, 5.5, 6.27, 7.1, 8.33]) sealed([x * a, y, -11.5], [0, 0, 1])
    }
    for (const y of [6.8, 7.22, 8.7, 10, 11.68]) {
      for (const x of [23.49, 23.78, 23.99, 24.19]) sealed([a * x, y, 3], [0, 0, 1])
    }
    for (const [x, z] of [
      [0.35, 0.8],
      [2, 1],
      [1, 2],
      [3.15, 2.8],
      [4.4, 1],
    ])
      sealed([a * (14.5 + x), 5.95, 3 + z], [0, 1, 0])
  }
})

test('Service stairs C and D seal the 0.15m ceiling seam, carry opaque directional labels, and clear the lift shaft', () => {
  const group = new Group()
  const material = new MeshBasicMaterial({ side: DoubleSide })
  const labels: string[] = []
  const k = toolkit(group, material, (title) => {
    const i = labels.push(title) - 1
    return [i, 0, i + 1, 1]
  })
  architecture(k)
  const parts = k.finish()
  const indoor = parts.filter((p) => !p.shell)

  // Verify the 0.15m B1 ceiling seam (z = 12..13.7, y = -0.15) and sloped soffit are watertight on both C and D.
  for (const a of [-1, 1]) {
    for (const x of [a * 28.4, a * 30, a * 31.6]) {
      for (const z of [12.05, 12.5, 13.0, 13.6]) {
        const origin = new Vector3(x, -1.2, z)
        const ray = new Raycaster(origin, new Vector3(0, 1, 0), 0, 1.25)
        const hits = indoor.flatMap(({ bounds, m }) =>
          bounds.distanceToPoint(origin) <= 1.3 ? ray.intersectObject(m, false) : [],
        )
        assert.ok(hits.length > 0, `Missing flat stair soffit at [${x}, ${z}]`)
        const lowest = Math.min(...hits.map((h) => h.point.y))
        assert.ok(
          lowest <= -0.14 && lowest >= -0.2,
          `Stair soffit at [${x}, ${z}] should seal at B1 ceiling y=-0.15, got ${lowest}`,
        )
      }
      // Verify sloped soffit continuity from z = 14.25 up toward z = 20.6.
      for (const z of [14.25, 16.5, 19.0, 20.6]) {
        const expectedY = -0.16 + ((z - 13.7) / 7.3) * 6.02
        const origin = new Vector3(x, expectedY - 1.0, z)
        const ray = new Raycaster(origin, new Vector3(0, 1, 0), 0, 1.4)
        assert.ok(
          indoor.some(
            ({ bounds, m }) =>
              bounds.distanceToPoint(origin) <= 1.5 && ray.intersectObject(m, false).length > 0,
          ),
          `Missing sloped stair soffit at [${x}, ${z}]`,
        )
      }
    }
    // Verify opaque sign backing separates front and back directional labels at both ends of C and D.
    for (const [y, z] of [
      [B + 3.96, 12.0],
      [4.82, 21.0],
    ]) {
      const origin = new Vector3(a * 30, y, z + 0.6)
      const ray = new Raycaster(origin, new Vector3(0, 0, -1), 0, 1.2)
      const hits = indoor.flatMap(({ bounds, m }) =>
        bounds.distanceToPoint(origin) <= 1.4 ? ray.intersectObject(m, false) : [],
      )
      assert.ok(
        hits.length >= 4,
        `Expected opaque double-sided sign housing at [${a * 30}, ${y}, ${z}], got ${hits.length} hits`,
      )
    }
  }
  for (const expected of [
    'C  ▲  VALET GARAGE',
    'C  ▼  LOADING BAY',
    'D  ▲  NIGHT MARKET',
    'D  ▼  ARMORED DOCK',
  ]) {
    assert.ok(labels.includes(expected), 'Missing stair directional label: ' + expected)
  }

  // Verify the lift shaft back wall at x = 0, z = -39.75 is clear of encroaching pilasters on every deck.
  for (const deck of [B, 0, U]) {
    const origin = new Vector3(0, deck + 2.0, -38.8)
    const ray = new Raycaster(origin, new Vector3(0, 0, -1), 0, 1.02)
    const hits = indoor.flatMap(({ bounds, m }) =>
      bounds.distanceToPoint(origin) <= 1.2 ? ray.intersectObject(m, false) : [],
    )
    assert.equal(hits.length, 0, `Encroaching shaft pilaster inside lift travel volume on deck ${deck}`)
  }

  // Verify single-mesh indoor backing shell exists and does not enclose the open Roof Garden / Pool Terrace sky.
  const shells = parts.filter((p) => p.shell)
  assert.equal(shells.length, 1)
  for (const a of [-1, 1]) {
    const origin = new Vector3(a * 35, U + 1.5, 27)
    const ray = new Raycaster(origin, new Vector3(0, 1, 0), 0, 20)
    assert.equal(
      ray.intersectObject(shells[0].m, false).length,
      0,
      `Indoor shell must not roof over outdoor terrace (${a * 35}, 27)`,
    )
  }
})

test('Two-way Coin Rush gates display distinct reverse destinations and matching interaction prompts', () => {
  const s = createMatch({ mode: 'zombies', map: 2 })
  for (const q of gates) {
    const n = q.normal!
    const a = gateLabel(q, { x: q.x + n.x * 2, z: q.z + n.z * 2 })
    const b = gateLabel(q, { x: q.x - n.x * 2, z: q.z - n.z * 2 })
    assert.notEqual(a, b, `Gate ${q.name} at [${q.x},${q.z}] repeats identical label on both faces`)
  }
  // Leaving Valet Garage toward Marquee must show Marquee on both corridor gates and prompt "Open Marquee".
  const gValet = s.stations.find((q) => q.kind === 'door' && q.x === -20 && q.z === 29.5)!
  assert.equal(gateLabel(gValet, { x: -22, z: 29.5 }), 'Marquee')
  assert.equal(gateLabel(gValet, { x: -18, z: 29.5 }), 'Valet Garage')
  assert.equal(coinPrompt(s, gValet, { x: -22, z: 29.5 })?.label, 'Open Marquee')
  assert.equal(coinPrompt(s, gValet, { x: -18, z: 29.5 })?.label, 'Open Valet Garage')
  // Leaving Black Vault toward Counting Ring must label Counting Ring, while entering labels Black Vault.
  const gVault = s.stations.find((q) => q.kind === 'door' && q.name === 'Black Vault')!
  assert.equal(gateLabel(gVault, { x: 0, z: -7 }), 'Counting Ring')
  assert.equal(gateLabel(gVault, { x: 0, z: -12 }), 'Black Vault')
})

test('Twenty Coin Rush approaches have indoor ceilings and walls while the other 14 face outside', () => {
  const group = new Group()
  const material = new MeshBasicMaterial({ side: DoubleSide })
  const k = toolkit(group, material, () => [0, 0, 1, 1])
  architecture(k)
  const parts = k.finish().filter((p) => !p.shell)
  const windows = createMatch({ mode: 'zombies', map: 2 }).stations.filter((q) => q.kind === 'window')
  assert.equal(windows.length, 34)
  for (const q of windows) {
    const n = q.normal!
    const origin = new Vector3(q.x - n.x * 2, q.deck! + 1.42, q.z - n.z * 2)
    for (const direction of [new Vector3(0, 1, 0), new Vector3(-n.x, 0, -n.z)]) {
      const ray = new Raycaster(origin, direction, 0, 4.2)
      const hits = parts.flatMap(({ m, bounds }) =>
        bounds.distanceToPoint(origin) < 4.2 ? ray.intersectObject(m, false) : [],
      )
      const first = hits.sort((a, b) => a.distance - b.distance)[0]
      assert.ok(first?.face)
      const mesh = first.object as import('three').Mesh
      assert.equal(
        mesh.geometry.getAttribute('paintID').getW(first.face.a),
        [1, 3, 4, 5, 6, 10, 11, 12, 13, 15, 17, 18, 19, 20, 22, 25, 26, 27, 31, 32].includes(
          windows.indexOf(q),
        )
          ? 44
          : 42,
        'Unexpected window finish at ' + [q.x, q.deck, q.z] + ' along ' + direction.toArray(),
      )
    }
  }
  for (const child of group.children)
    if ('geometry' in child) (child as import('three').Mesh).geometry.dispose()
  material.dispose()
})
