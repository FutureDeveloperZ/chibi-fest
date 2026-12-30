import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { FieldEffects } from '../packages/engine/field-effects.ts'
import { FirstPersonRig } from '../packages/engine/rigs.ts'
import { defaults } from '../packages/progression/index.ts'
import { createMatch } from '../packages/simulation/index.ts'
import { equip } from '../packages/simulation/roster.ts'
import type { GameEvent } from '../packages/simulation/types.ts'

const event = (type: GameEvent['type'], extra: Partial<GameEvent> = {}): GameEvent => ({
  type,
  id: 0,
  target: -1,
  x: 0,
  y: 1.4,
  z: 0,
  direction: [0, 0, -900],
  ...extra,
})
/** Decode the live instances: center, size, cell, additive. */
function live(effects: FieldEffects) {
  const { geometry } = effects.mesh
  const at = (name: string) => geometry.getAttribute(name)
  return Array.from({ length: effects.mesh.visible ? geometry.instanceCount : 0 }, (_, i) => ({
    x: at('center').getX(i),
    y: at('center').getY(i),
    z: at('center').getZ(i),
    size: at('center').getW(i),
    alpha: at('tint').getW(i),
    cell: at('look').getX(i),
    additive: at('look').getY(i),
  }))
}

test('sniper scopes magnify the projected world 4x and steady the aim to match', () => {
  const p = createMatch({ mode: 'zombies' }).players[0]
  const magnify = (weapon: 'SR' | 'AR' | 'RL', skin: string) => {
    const prefs = { ...defaults, weaponSkins: { ...defaults.weaponSkins, [weapon]: skin } }
    const rig = new FirstPersonRig(prefs)
    const camera = new T.PerspectiveCamera(43, 16 / 9, 0.15, 500)
    equip(p, weapon)
    // A fixed world point beside the aim line, projected exactly as Field.draw does.
    const shot = (ads: boolean) => {
      p.ads = ads
      rig.place(camera, p, 5, 0, false)
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
      const x = new T.Vector3(0.3, 0, -10).applyMatrix4(camera.matrixWorld).project(camera).x
      const yaw = rig.yaw
      rig.look(0.1, 0)
      const turn = rig.yaw - yaw
      rig.yaw = yaw
      return { x, turn }
    }
    const hip = shot(false),
      aimed = shot(true)
    return { zoom: aimed.x / hip.x, turn: aimed.turn / hip.turn }
  }
  for (const id of ['sr_delta', 'sr_alice', 'sr_redhood']) {
    const { zoom, turn } = magnify('SR', id)
    assert.ok(Math.abs(zoom - 4) < 0.001, `${id} magnified ${zoom}x`)
    assert.ok(Math.abs(turn - 0.275) < 0.001, `${id} look scale ${turn}`)
  }
  assert.ok(Math.abs(magnify('AR', 'ar_rapi').zoom - 2.5) < 0.001)
  assert.ok(Math.abs(magnify('RL', 'rl_anis').zoom - 1.25) < 0.001)
})

test('wall impacts rebound soft dust, sparks and small chips from the surface', () => {
  const effects = new FieldEffects(new T.Scene())
  const s = createMatch({ mode: 'zombies' })
  // The visible wall stands 20 cm in front of the simulated contact.
  const contact = { point: new T.Vector3(0, 1.4, 0.2), normal: new T.Vector3(0, 0, 1) }
  effects.fromEvent(event('impact'), 1, 0xa08674, contact)
  effects.update(s, 1.03)
  const early = live(effects)
  assert.deepEqual([...new Set(early.map((v) => v.cell))].sort(), [0, 1, 2])
  assert.ok(early.every((v) => v.z >= 0.2 - 1e-5))
  for (const v of early.filter((v) => v.cell)) assert.ok(v.size < 0.1, 'solid bits stay small')
  effects.update(s, 1.2)
  const late = live(effects)
  const widest = (list: typeof early) => Math.max(...list.filter((v) => v.cell === 0).map((v) => v.size))
  assert.ok(widest(late) > widest(early) && widest(late) < 0.35)
  assert.ok(late.filter((v) => v.cell === 0).every((v) => v.alpha < 0.45 && v.additive === 0))
  effects.update(s, 3)
  assert.equal(effects.mesh.visible, false)
  effects.dispose()
})

test('headshots add a flash ring that reduced flashes removes', () => {
  const effects = new FieldEffects(new T.Scene())
  const s = createMatch({ mode: 'zombies' })
  effects.fromEvent(event('hit', { head: true }), 0)
  effects.update(s, 0.03)
  assert.ok(live(effects).some((v) => v.cell === 3))
  effects.update(s, 0.03, { quality: 2, reducedFlashes: true })
  assert.ok(live(effects).length > 0 && live(effects).every((v) => v.cell !== 3))
  effects.dispose()
})

test('sustained fire stays in one bounded draw and disposal frees its GPU resources', () => {
  const scene = new T.Scene()
  const effects = new FieldEffects(scene)
  const s = createMatch({ mode: 'zombies' })
  assert.equal(scene.children.length, 1)
  for (let i = 0; i < 600; i++) {
    effects.fromEvent(event(i % 3 ? 'impact' : i % 2 ? 'hit' : 'blast'), i / 120)
    effects.update(s, i / 120)
    assert.ok(live(effects).length <= 320)
    assert.ok(live(effects).every((v) => Number.isFinite(v.x + v.y + v.z + v.size + v.alpha)))
  }
  const { geometry, material } = effects.mesh
  const freed: string[] = []
  geometry.addEventListener('dispose', () => freed.push('geometry'))
  material.addEventListener('dispose', () => freed.push('material'))
  material.uniforms.map.value.addEventListener('dispose', () => freed.push('texture'))
  effects.dispose()
  assert.deepEqual(freed.sort(), ['geometry', 'material', 'texture'])
  assert.equal(scene.children.length, 0)
})
