import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'
import * as T from 'three'
import {
  applyWeaponMount,
  getWeaponMountFrame,
  hasWeaponPose,
  shotWeight,
} from '../packages/characters/weapon-pose.ts'
import { defaults, sanitizeProfile } from '../packages/progression/index.ts'
import {
  defaultWeaponSkins,
  resolveWeaponVariant,
  sanitizeWeaponSkins,
  viewScale,
  weaponCatalog,
  weaponClasses,
} from '../packages/viewmodel/catalog.ts'

/** Guns hold a recorded firing pose. The sword is posed by its own cuts. */
const guns = weaponCatalog.filter((v) => v.weapon !== 'BLADE')

test('the catalog holds exactly the 14 handmade guns, the sword and their GLBs exist', () => {
  assert.deepEqual(
    weaponCatalog.map((v) => v.id),
    [
      ...['hg_soline', 'hg_quency', 'ar_rapi', 'ar_dorothy', 'smg_miranda', 'sg_neon', 'sg_drake'],
      ...['mg_diesel', 'mg_elegg', 'sr_delta', 'sr_alice', 'sr_redhood', 'rl_anis', 'rl_laplace'],
      'blade_goddeath',
    ],
  )
  for (const variant of weaponCatalog) {
    assert.equal(variant.modelUrl, `/viewmodel/custom/${variant.id}.glb`)
    assert.ok(!variant.name.includes('(1:1)'), variant.name)
    const path = 'public' + variant.modelUrl
    assert.ok(existsSync(path), `Missing weapon GLB for ${variant.id}: ${path}`)
  }
})

test('every custom gun has a forward-aligned (+Z) weapon-owned pose entry', () => {
  assert.ok(!hasWeaponPose('blade_goddeath'))
  for (const variant of guns) {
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
    HG: 'hg_quency',
    // Cross-class and bogus entries must fall back cleanly to class default
    SMG: 'rl_laplace',
    MG: 'nonexistent',
  })
  assert.equal(custom.RL, 'rl_laplace')
  assert.equal(custom.AR, 'ar_dorothy')
  assert.equal(custom.SR, 'sr_alice')
  assert.equal(custom.HG, 'hg_quency')
  assert.equal(custom.SMG, defaultWeaponSkins.SMG)
  assert.equal(custom.MG, defaultWeaponSkins.MG)
  // Saves from before the original guns and Signal's SMG were retired become the class default.
  for (const w of weaponClasses) {
    for (const id of ['classic_' + w.toLowerCase(), 'smg_signal']) {
      const saved = { [w]: id }
      assert.equal(sanitizeProfile({ weaponSkins: saved }).weaponSkins[w], defaultWeaponSkins[w])
      assert.equal(resolveWeaponVariant(w, saved).id, defaultWeaponSkins[w])
    }
  }

  for (const w of weaponClasses) {
    const resolved = resolveWeaponVariant(w, defaults.weaponSkins)
    assert.equal(resolved.weapon, w)
  }
  const zooms = { scope_sniper: 4, scope_acog: 2.5, holo: 2, iron: 2, brace: 1.25 }
  for (const variant of weaponCatalog) assert.equal(variant.zoom, zooms[variant.adsMode], variant.id)

  // Sightless heavy weapons use side-brace focus instead of full ADS; asymmetric pistols center on sightX.
  const laplace = resolveWeaponVariant('RL', { RL: 'rl_laplace' })
  assert.equal(laplace.adsMode, 'brace')
  assert.equal(laplace.zoom, 1.25)
  const elegg = resolveWeaponVariant('MG', { MG: 'mg_elegg' })
  assert.equal(elegg.adsMode, 'brace')
  const soline = resolveWeaponVariant('HG', { HG: 'hg_soline' })
  assert.ok(typeof soline.sightX === 'number' && Math.abs(soline.sightX) > 0.01)
})

function glbVertices(url: string) {
  const file = readFileSync('public' + url)
  const jsonSize = file.readUInt32LE(12)
  const gltf = JSON.parse(file.subarray(20, 20 + jsonSize).toString('utf8'))
  const bin = 28 + jsonSize
  const out: T.Vector3[] = []
  for (const primitive of gltf.meshes.flatMap((m: { primitives: unknown[] }) => m.primitives)) {
    const accessor = gltf.accessors[primitive.attributes.POSITION]
    const view = gltf.bufferViews[accessor.bufferView]
    const start = bin + (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0)
    const stride = view.byteStride ?? 12
    for (let i = 0; i < accessor.count; i++) {
      const at = start + i * stride
      out.push(new T.Vector3(file.readFloatLE(at), file.readFloatLE(at + 4), file.readFloatLE(at + 8)))
    }
  }
  return out
}

test('custom weapon sizes and muzzles agree with the owner rig and the GLB', () => {
  for (const variant of weaponCatalog) {
    if (variant.weapon !== 'BLADE')
      assert.equal(variant.nativeLength, getWeaponMountFrame(variant.id)!.gunScale, variant.id)
    const vertices = glbVertices(variant.modelUrl)
    const front = new T.Box3().setFromPoints(vertices.filter((v) => v.z < -0.49))
    assert.ok(variant.muzzle, variant.id)
    const [x, y] = variant.muzzle
    assert.ok(x > front.min.x && x < front.max.x, variant.id + ' muzzle x')
    assert.ok(y > front.min.y && y < front.max.y, variant.id + ' muzzle y')
  }
  const scale = (id: string) => viewScale(weaponCatalog.find((v) => v.id === id)!)
  assert.ok(scale('hg_soline') < scale('ar_rapi'))
  assert.ok(scale('ar_rapi') < scale('smg_miranda'))
  assert.ok(scale('sr_delta') < scale('sr_redhood'))
})

test('dual pistols keep both barrels on the firing line', () => {
  for (const id of ['hg_soline', 'hg_quency']) {
    for (const age of [Infinity, 0.1]) {
      const frame = getWeaponMountFrame(id, age)!
      assert.ok(frame.offhand, id + ' needs its second pistol')
      for (const quat of [frame.gunQuat, frame.offhand.quat]) {
        const muzzle = new T.Vector3(0, 0, -1)
          .applyQuaternion(new T.Quaternion().fromArray(quat).normalize())
          .applyQuaternion(new T.Quaternion().fromArray(frame.spineRootQuat).normalize())
        assert.ok(muzzle.z > 0.999, `${id} barrel drifts: ${muzzle.toArray()}`)
      }
    }
  }
})

test('the firing pose holds through automatic fire and eases back without a snap', () => {
  assert.equal(shotWeight(0), 1)
  assert.equal(shotWeight(0.25), 1)
  assert.equal(shotWeight(Infinity), 0)
  const gun = new T.Group()
  const last = new T.Vector3()
  for (const { id } of guns) {
    applyWeaponMount(id, 0, gun)
    last.copy(gun.position)
    const total = last.distanceTo(new T.Vector3().fromArray(getWeaponMountFrame(id)!.gunPos))
    for (let frame = 1; frame <= 40; frame++) {
      applyWeaponMount(id, frame / 60, gun)
      assert.ok(gun.position.distanceTo(last) < total * 0.2 + 1e-6, id)
      last.copy(gun.position)
    }
    assert.ok(last.distanceTo(new T.Vector3().fromArray(getWeaponMountFrame(id)!.gunPos)) < 1e-6, id)
  }
})
