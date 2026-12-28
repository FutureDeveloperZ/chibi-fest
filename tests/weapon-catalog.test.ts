import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import test from 'node:test'
import * as T from 'three'
import { getWeaponMountFrame, hasWeaponPose } from '../packages/characters/weapon-pose.ts'
import { defaults, sanitizeProfile } from '../packages/progression/index.ts'
import {
  defaultWeaponSkins,
  resolveWeaponVariant,
  sanitizeWeaponSkins,
  weaponCatalog,
  weaponClasses,
} from '../packages/viewmodel/catalog.ts'

test('all 15 custom NIKKE GLBs and all 7 original classic GLBs exist on disk', () => {
  assert.equal(weaponCatalog.length, 22, 'Expected 15 custom NIKKE variants + 7 original classics')
  for (const variant of weaponCatalog) {
    const path = 'public' + variant.modelUrl
    assert.ok(existsSync(path), `Missing weapon GLB for ${variant.id}: ${path}`)
  }
})

test('every custom weapon variant has a forward-aligned (+Z) weapon-owned pose entry', () => {
  const custom = weaponCatalog.filter((v) => !v.classic)
  assert.equal(custom.length, 15)
  for (const variant of custom) {
    assert.ok(hasWeaponPose(variant.id), `Missing weapon pose for ${variant.id}`)
    for (const age of [Infinity, 0.1]) {
      const frame = getWeaponMountFrame(variant.id, age)
      assert.ok(frame, `Missing mount frame for ${variant.id}`)
      const spineQ = new T.Quaternion().fromArray(frame.spineRootQuat).normalize()
      const gunQ = new T.Quaternion().fromArray(frame.gunQuat).normalize()
      const muzzle = new T.Vector3(0, 0, -1).applyQuaternion(spineQ.multiply(gunQ))
      assert.ok(
        muzzle.z > 0.9,
        `Expected ${variant.id} muzzle to aim forward (+Z), got [${muzzle.x.toFixed(2)}, ${muzzle.y.toFixed(2)}, ${muzzle.z.toFixed(2)}]`,
      )
    }
  }
})

test('sanitizeWeaponSkins and sanitizeProfile preserve legacy saves and reject invalid variants', () => {
  const legacy = sanitizeProfile({ name: 'Tester', xp: 500 })
  assert.deepEqual(legacy.weaponSkins, defaultWeaponSkins)

  const custom = sanitizeWeaponSkins({
    RL: 'rl_laplace',
    AR: 'ar_dorothy',
    SR: 'sr_alice',
    HG: 'classic_hg',
    // Cross-class and bogus entries must fall back cleanly to class default
    SMG: 'rl_laplace',
    MG: 'nonexistent',
  })
  assert.equal(custom.RL, 'rl_laplace')
  assert.equal(custom.AR, 'ar_dorothy')
  assert.equal(custom.SR, 'sr_alice')
  assert.equal(custom.HG, 'classic_hg')
  assert.equal(custom.SMG, defaultWeaponSkins.SMG)
  assert.equal(custom.MG, defaultWeaponSkins.MG)

  for (const w of weaponClasses) {
    const resolved = resolveWeaponVariant(w, defaults.weaponSkins)
    assert.equal(resolved.weapon, w)
    assert.equal(resolved.zoom, resolved.adsMode === 'brace' ? 1.25 : 2)
  }

  // Sightless heavy weapons use side-brace focus instead of full ADS; asymmetric pistols center on sightX.
  const laplace = resolveWeaponVariant('RL', { RL: 'rl_laplace' })
  assert.equal(laplace.adsMode, 'brace')
  assert.equal(laplace.zoom, 1.25)
  const elegg = resolveWeaponVariant('MG', { MG: 'mg_elegg' })
  assert.equal(elegg.adsMode, 'brace')
  const soline = resolveWeaponVariant('HG', { HG: 'hg_soline' })
  assert.ok(typeof soline.sightX === 'number' && Math.abs(soline.sightX) > 0.01)
})
