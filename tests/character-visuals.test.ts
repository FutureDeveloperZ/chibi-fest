import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import {
  createEquippedItem,
  isNativeWeaponMatch,
  WeaponPropCache,
} from '../packages/characters/equipment'
import { type Character, isDefaultWeaponMesh, loadCharacter } from '../packages/characters/index'
import { rifleElevation } from '../packages/characters/rifle-pose'
import { bindSharedSkeleton } from '../packages/characters/shared-skeleton'
import { isMassProducedVariant, withZombieShuffle } from '../packages/characters/zombie-shuffle'
import { FieldActors } from '../packages/engine/field-actors'
import { createSurvivorPose } from '../packages/engine/survival/pose'
import { createMatch } from '../packages/simulation/index'
import { equip } from '../packages/simulation/roster'
import { createSurvival } from '../packages/simulation/survival'
import type { Weapon } from '../packages/simulation/types'
import { massProduced } from '../packages/simulation/zombies'
import { defaultWeaponSkins, weaponClasses } from '../packages/viewmodel/catalog'

function makeWeaponScene(name: string) {
  const g = new T.Group()
  const geo = new T.BoxGeometry(0.08, 0.3, 1.0)
  const mat = new T.MeshBasicMaterial({ color: 0xffffff })
  const mesh = new T.Mesh(geo, mat)
  mesh.name = name
  g.add(mesh)
  return { group: g, geometry: geo, material: mat }
}

function makeFakeCharacter(
  id: string,
  opts: {
    withProp1?: boolean
    prop1Pos?: [number, number, number]
    withHands?: boolean
    withForearm?: boolean
    withHumanoid?: boolean
  } = {},
) {
  const root = new T.Group()
  const rig = new T.Group()
  root.add(rig)

  const skinMesh = new T.Mesh(new T.BoxGeometry(0.4, 1.5, 0.3), new T.MeshBasicMaterial())
  skinMesh.name = id + '_skin_1'
  skinMesh.userData.role = 'skin'

  const weaponMesh = new T.Mesh(new T.BoxGeometry(0.1, 0.2, 0.8), new T.MeshBasicMaterial())
  weaponMesh.name = id + '_weapon_skin_1'
  weaponMesh.userData.role = 'weapon_skin'
  rig.add(skinMesh, weaponMesh)

  let pelvis: T.Object3D | undefined
  let spine: T.Object3D | undefined
  let spine1: T.Object3D | undefined
  let neck: T.Object3D | undefined
  let head: T.Object3D | undefined
  let lFoot: T.Object3D | undefined
  let rFoot: T.Object3D | undefined
  let lHand: T.Object3D | undefined
  let rHand: T.Object3D | undefined

  if (opts.withHumanoid) {
    // Construct a Bip001-like hierarchy matching real SDP1 orientation (+X along bone)
    const bip = new T.Group()
    bip.name = 'Bip001'
    rig.add(bip)

    pelvis = new T.Group()
    pelvis.name = 'Bip001 Pelvis'
    pelvis.position.set(0, 0.65, 0)
    pelvis.quaternion.setFromRotationMatrix(
      new T.Matrix4().makeBasis(new T.Vector3(0, 1, 0), new T.Vector3(0, 0, 1), new T.Vector3(1, 0, 0)),
    )
    bip.add(pelvis)

    spine = new T.Group()
    spine.name = 'Bip001 Spine'
    spine.position.set(0.12, 0, 0)
    pelvis.add(spine)

    spine1 = new T.Group()
    spine1.name = 'Bip001 Spine1'
    spine1.position.set(0.16, 0, 0)
    spine.add(spine1)

    neck = new T.Group()
    neck.name = 'Bip001 Neck'
    neck.position.set(0.18, 0, 0)
    spine1.add(neck)

    head = new T.Group()
    head.name = 'Bip001 Head'
    head.position.set(0.15, 0, 0)
    neck.add(head)

    const makeArm = (side: 'L' | 'R', sign: 1 | -1) => {
      const clav = new T.Group()
      clav.name = `Bip001 ${side} Clavicle`
      clav.position.set(0.12, 0, sign * 0.04)
      // Point clavicle outward along ±X in root space
      clav.quaternion.setFromRotationMatrix(
        new T.Matrix4().makeBasis(
          new T.Vector3(0, 0, sign),
          new T.Vector3(0, -1, 0),
          new T.Vector3(sign, 0, 0),
        ),
      )
      spine1!.add(clav)

      const upper = new T.Group()
      upper.name = `Bip001 ${side} UpperArm`
      upper.position.set(0.12, 0, 0)
      // Start arm hanging slightly downward
      upper.quaternion.setFromAxisAngle(new T.Vector3(0, 0, 1), -sign * 1.1)
      clav.add(upper)

      const fore = new T.Group()
      fore.name = `Bip001 ${side} Forearm`
      fore.position.set(0.22, 0, 0)
      upper.add(fore)

      const hand = new T.Group()
      hand.name = `Bip001 ${side} Hand`
      hand.position.set(0.2, 0, 0)
      fore.add(hand)
      return hand
    }

    lHand = makeArm('L', 1)
    rHand = makeArm('R', -1)

    lFoot = new T.Group()
    lFoot.name = 'Bip001 L Foot'
    lFoot.position.set(-0.55, 0.15, 0.14)
    pelvis.add(lFoot)

    rFoot = new T.Group()
    rFoot.name = 'Bip001 R Foot'
    rFoot.position.set(-0.55, -0.15, -0.14)
    pelvis.add(rFoot)
  } else {
    if (opts.withHands !== false) {
      const headNode = new T.Group()
      headNode.name = 'Bip001 Head'
      headNode.position.set(0, 1.26, 0)
      const pelvisNode = new T.Group()
      pelvisNode.name = 'Bip001 Pelvis'
      pelvisNode.position.set(0, 0.64, 0)
      const spineNode = new T.Group()
      spineNode.name = 'Bip001 Spine1'
      spineNode.position.set(0, 0.9, 0)
      rHand = new T.Group()
      rHand.name = 'Bip001 R Hand'
      rHand.position.set(-0.2, 0.85, 0.22)
      lHand = new T.Group()
      lHand.name = 'Bip001 L Hand'
      lHand.position.set(0.22, 0.85, 0.25)
      rig.add(headNode, pelvisNode, spineNode, rHand, lHand)
    }
    if (opts.withForearm) {
      const fa = new T.Group()
      fa.name = 'Bip001 R Forearm001'
      fa.position.set(-0.35, 1.0, 0.3)
      const sr = new T.Group()
      sr.name = 'socket_rifle'
      sr.position.set(0, 0, 0.5)
      fa.add(sr)
      rig.add(fa)
    }
    if (opts.withProp1 !== false) {
      const p1 = new T.Group()
      p1.name = 'Bip001 Prop1'
      const pos = opts.prop1Pos ?? [0.05, 0.85, 0.24]
      p1.position.set(pos[0], pos[1], pos[2])
      // Prop1: +X right, +Y forward, +Z up
      p1.quaternion.setFromRotationMatrix(
        new T.Matrix4().makeBasis(
          new T.Vector3(0, 0, 1),
          new T.Vector3(1, 0, 0),
          new T.Vector3(0, 1, 0),
        ),
      )
      rig.add(p1)
    }
  }

  let current = 'idle'
  let defaultHidden = false
  let timeScale = 1
  let disposed = false

  const actor: Character = {
    sharedSkeleton: bindSharedSkeleton(rig),
    id,
    root,
    rig,
    clips: ['idle', 'walk', 'run', 'shot', 'death'],
    play(name: string) {
      if (disposed) return
      current = name
      const hideForTalk = name.startsWith('talk') || name === 'portrait'
      weaponMesh.visible = !defaultHidden && !hideForTalk
    },
    playDance() {},
    currentClip() {
      return current
    },
    setDefaultWeaponHidden(hidden: boolean) {
      if (disposed) return
      defaultHidden = hidden
      const hideForTalk = current.startsWith('talk') || current === 'portrait'
      weaponMesh.visible = !defaultHidden && !hideForTalk
    },
    setTimeScale(scale: number) {
      timeScale = scale
    },
    update(_dt: number) {
      root.updateMatrixWorld(true)
    },
    dispose() {
      disposed = true
      root.removeFromParent()
      skinMesh.geometry.dispose()
      weaponMesh.geometry.dispose()
      ;(skinMesh.material as T.Material).dispose()
      ;(weaponMesh.material as T.Material).dispose()
      root.clear()
    },
  }

  return {
    actor,
    weaponMesh,
    skinMesh,
    bones: { pelvis, spine, spine1, neck, head, lFoot, rFoot, lHand, rHand },
    getTimeScale: () => timeScale,
  }
}

function readSdpMeshes(id: string) {
  const buf = readFileSync(`public/characters/${id}/${id}.sdp`)
  const headerSize = buf.readUInt32LE(4)
  const header = JSON.parse(buf.subarray(8, 8 + headerSize).toString('utf8'))
  const glbStart = 8 + headerSize + header.glb[0]
  const jsonLen = buf.readUInt32LE(glbStart + 12)
  const gltf = JSON.parse(buf.subarray(glbStart + 20, glbStart + 20 + jsonLen).toString('utf8'))
  return (gltf.nodes as Array<{ name?: string; mesh?: number; extras?: { role?: string } }>)
    .filter((n) => n.mesh !== undefined)
    .map((n) => ({ name: n.name ?? '', userData: n.extras ?? {} }))
}

test('default weapon mesh predicate catches supplementary prop meshes while preserving body cosmetics', () => {
  for (const id of [
    'c010_00',
    'c262_00',
    'c262_01',
    'c511_00',
    'c094_01',
    'c580_01',
    'c140_03',
    'c232_00',
    'c810_00',
    'c993_00',
    ...massProduced,
  ]) {
    const meshes = readSdpMeshes(id)
    const weapons = meshes.filter((m) => isDefaultWeaponMesh(m))
    const bodies = meshes.filter((m) => !isDefaultWeaponMesh(m))
    assert.ok(weapons.length >= 1, `${id} should identify at least one default weapon mesh`)
    assert.ok(bodies.length >= 1, `${id} should preserve at least one body/cosmetic mesh`)
    for (const b of bodies) {
      assert.ok(
        !/weapon|sword|shield|bullet|(?:^|_)wea\d*|(?:^|_)wp(?:$|_|\d)|(?:^|_)hose(?:$|_|\d)|^cheble$/i.test(
          (b.userData.role ?? '') + ' ' + b.name,
        ),
        `${id} left weapon-like mesh visible: ${b.name} (${b.userData.role})`,
      )
    }
  }
  // Specific cosmetic preservation checks
  const c262 = readSdpMeshes('c262_00')
  assert.equal(isDefaultWeaponMesh(c262.find((m) => m.userData.role === 'hose')!), true)
  assert.equal(isDefaultWeaponMesh(c262.find((m) => m.userData.role === 'acc')!), false)
  assert.equal(isDefaultWeaponMesh(c262.find((m) => m.userData.role === 'skin')!), false)
})

test('equipped item handles bidirectional switches, same-slot replacement, upgrade tint isolation, and reset', async () => {
  const loaded = new Map<Weapon, { count: number; material: T.MeshBasicMaterial }>()
  const cache = new WeaponPropCache(async (w) => {
    const built = makeWeaponScene('mock_' + w)
    const prev = loaded.get(w)?.count ?? 0
    loaded.set(w, { count: prev + 1, material: built.material })
    return built.group
  })

  const rapi = makeFakeCharacter('c010_00')
  const anis = makeFakeCharacter('c012_00')
  const eqRapi = createEquippedItem(rapi.actor, cache)
  const eqAnis = createEquippedItem(anis.actor, cache)

  // 1. Native match: Rapi with unupgraded AR keeps her default mesh, zero loads.
  assert.equal(isNativeWeaponMatch('c010_00', 'AR', false), true)
  eqRapi.sync({ weapon: 'AR', upgraded: false, visible: true })
  assert.equal(eqRapi.mountedWeapon, null)
  assert.equal(rapi.weaponMesh.visible, true)
  assert.equal(cache.size(), 0)

  // 2. Non-native start: Anis with starting AR hides default RL and mounts AR.
  eqAnis.sync({ weapon: 'AR', upgraded: false, visible: true })
  await new Promise((r) => setTimeout(r, 10))
  assert.equal(eqAnis.mountedWeapon, 'AR')
  assert.equal(anis.weaponMesh.visible, false)

  // 3. Wall-buy switch: Rapi buys SG -> hides default mesh, mounts SG near R Hand.
  eqRapi.sync({ weapon: 'SG', upgraded: false, visible: true })
  await new Promise((r) => setTimeout(r, 10))
  assert.equal(eqRapi.mountedWeapon, 'SG')
  assert.equal(rapi.weaponMesh.visible, false)

  // Switching animations must NOT unhide the default weapon mesh!
  rapi.actor.play('run')
  rapi.actor.play('shot')
  assert.equal(rapi.weaponMesh.visible, false)

  // 4. Same-slot replacement: Rapi replaces SG with SMG.
  eqRapi.sync({ weapon: 'SMG', upgraded: false, visible: true })
  await new Promise((r) => setTimeout(r, 10))
  assert.equal(eqRapi.mountedWeapon, 'SMG')
  assert.equal(cache.users('SG'), 0)
  assert.equal(rapi.weaponMesh.visible, false)

  // 5. Upgrade tint isolation: Anis also equips upgraded SMG; neither mutates the other or source!
  eqAnis.sync({ weapon: 'SMG', upgraded: true, visible: true })
  // Cache already has SMG, so this attaches synchronously!
  assert.equal(eqAnis.mountedWeapon, 'SMG')
  assert.equal(loaded.get('SMG')!.count, 1)
  assert.equal(loaded.get('SMG')!.material.color.getHex(), 0xffffff)

  const findGunMat = (root: T.Object3D) => {
    let found: T.MeshBasicMaterial | null = null
    root.traverse((o) => {
      if (o instanceof T.Mesh && o.name === 'mock_SMG') {
        found = o.material as T.MeshBasicMaterial
      }
    })
    return found!
  }
  assert.equal(findGunMat(rapi.actor.root).color.getHex(), 0xffffff)
  assert.equal(findGunMat(anis.actor.root).color.getHex(), 0xf698ff)

  // Upgrading in-place updates tint without reloading.
  eqRapi.sync({ weapon: 'SMG', upgraded: true, visible: true })
  assert.equal(findGunMat(rapi.actor.root).color.getHex(), 0xf698ff)
  assert.equal(loaded.get('SMG')!.count, 1)

  // 6. Switch back in opposite direction: Rapi swaps back to unupgraded AR -> native restored!
  eqRapi.sync({ weapon: 'AR', upgraded: false, visible: true })
  assert.equal(eqRapi.mountedWeapon, null)
  assert.equal(rapi.weaponMesh.visible, true)

  // 7. Visibility toggle (e.g. FP shadowOnly target) detaches cleanly.
  eqAnis.sync({ weapon: 'SMG', upgraded: true, visible: false })
  assert.equal(eqAnis.mountedWeapon, null)
  assert.equal(anis.actor.root.getObjectByName('equipped_weapon_mount'), undefined)

  // 8. Match reset & cleanup drains the cache to zero.
  eqRapi.reset()
  eqAnis.reset()
  eqRapi.dispose()
  eqAnis.dispose()
  rapi.actor.dispose()
  anis.actor.dispose()
  assert.equal(cache.size(), 0)
})

test('equipped item cancels stale async loads, survives load errors, and stays gripped on bad/missing Prop1 rigs', async () => {
  const resolvers = new Map<Weapon, { resolve: (g: T.Group) => void; reject: (e: Error) => void }>()
  const cache = new WeaponPropCache(
    (w) =>
      new Promise<T.Group>((resolve, reject) => {
        resolvers.set(w, { resolve, reject })
      }),
  )

  // Unsuitable Prop1 parked 20m away (like c223_00)
  const badProp = makeFakeCharacter('c223_00', { prop1Pos: [0, -20, 0] })
  const eq = createEquippedItem(badProp.actor, cache)

  // Start SG load, then supersede with SMG before SG resolves
  eq.sync({ weapon: 'SG', visible: true })
  eq.sync({ weapon: 'SMG', visible: true })

  const smgAsset = makeWeaponScene('mock_SMG')
  resolvers.get('SMG')!.resolve(smgAsset.group)
  await new Promise((r) => setTimeout(r, 10))
  assert.equal(eq.mountedWeapon, 'SMG')

  // Now stale SG resolves late: must NOT replace SMG and must release SG from cache!
  const sgAsset = makeWeaponScene('mock_SG')
  resolvers.get('SG')!.resolve(sgAsset.group)
  await new Promise((r) => setTimeout(r, 10))
  assert.equal(eq.mountedWeapon, 'SMG')
  assert.equal(cache.users('SG'), 0)

  // Verify mount sits directly at R Hand (not at the 20m parked Prop1!)
  eq.update()
  const mount = badProp.actor.root.getObjectByName('equipped_weapon_mount')!
  assert.ok(mount)
  assert.ok(mount.position.distanceTo(badProp.bones.rHand!.position) < 0.001)

  // Load failure recovers cleanly without leaving stale weapon mounted or retrying every frame
  let srAttempts = 0
  const retryCache = new WeaponPropCache({
    loadFn: async (w) => {
      if (w === 'SR') {
        srAttempts++
        throw new Error('network offline')
      }
      return makeWeaponScene('mock_' + w).group
    },
    maxRetained: 2,
  })
  const retryChar = makeFakeCharacter('c010_00')
  const eqRetry = createEquippedItem(retryChar.actor, retryCache)
  eqRetry.sync({ weapon: 'SG', visible: true })
  await new Promise((r) => setTimeout(r, 10))
  assert.equal(eqRetry.mountedWeapon, 'SG')
  assert.equal(retryChar.weaponMesh.visible, false)
  eqRetry.sync({ weapon: 'SR', visible: true })
  await new Promise((r) => setTimeout(r, 10))
  assert.equal(eqRetry.mountedWeapon, null)
  assert.equal(retryChar.weaponMesh.visible, true)
  assert.equal(srAttempts, 1)
  // Repeated frames with the same failed weapon must NOT trigger per-frame retries
  for (let i = 0; i < 10; i++) eqRetry.sync({ weapon: 'SR', visible: true })
  await new Promise((r) => setTimeout(r, 10))
  assert.equal(srAttempts, 1)
  eqRetry.dispose()
  retryCache.dispose()
  retryChar.actor.dispose()
  assert.equal(retryCache.size(), 0)

  // Bounded retention avoids re-parsing on recent swaps and releases completely on cache.dispose()
  let sgLoads = 0
  const swapCache = new WeaponPropCache({
    loadFn: async (w) => {
      if (w === 'SG') sgLoads++
      return makeWeaponScene('mock_' + w).group
    },
    maxRetained: 2,
  })
  const rapiSwap = makeFakeCharacter('c010_00')
  const eqSwap = createEquippedItem(rapiSwap.actor, swapCache)
  eqSwap.sync({ weapon: 'SG', visible: true })
  await new Promise((r) => setTimeout(r, 10))
  assert.equal(eqSwap.mountedWeapon, 'SG')
  assert.equal(sgLoads, 1)
  // Switch back to native AR then back to SG: synchronous, zero re-parse!
  eqSwap.sync({ weapon: 'AR', visible: true })
  assert.equal(eqSwap.mountedWeapon, null)
  eqSwap.sync({ weapon: 'SG', visible: true })
  assert.equal(eqSwap.mountedWeapon, 'SG')
  assert.equal(sgLoads, 1)
  // Exceeding maxRetained=2 evicts oldest idle entry
  eqSwap.sync({ weapon: 'SMG', visible: true })
  await new Promise((r) => setTimeout(r, 10))
  eqSwap.sync({ weapon: 'MG', visible: true })
  await new Promise((r) => setTimeout(r, 10))
  eqSwap.sync({ weapon: 'RL', visible: true })
  await new Promise((r) => setTimeout(r, 10))
  assert.ok(swapCache.size() <= 3) // 1 active + at most 2 retained
  eqSwap.dispose()
  swapCache.dispose()
  rapiSwap.actor.dispose()
  assert.equal(swapCache.size(), 0)

  // Dispose while an async load is in flight releases the resolved asset cleanly
  eq.sync({ weapon: 'RL', visible: true })
  eq.dispose()
  resolvers.get('RL')!.resolve(makeWeaponScene('mock_RL').group)
  await new Promise((r) => setTimeout(r, 10))
  assert.equal(cache.size(), 0)
  badProp.actor.dispose()

  // Handless mech fallback (c993_00) and completely boneless fallback never throw or produce NaN
  const mech = makeFakeCharacter('c993_00', { withHands: false, withProp1: false, withForearm: true })
  const eqMech = createEquippedItem(mech.actor, cache)
  const fastCache = new WeaponPropCache(async (w) => makeWeaponScene('mock_' + w).group)
  const eqMechFast = createEquippedItem(mech.actor, fastCache)
  eqMechFast.sync({ weapon: 'SR', visible: true })
  await new Promise((r) => setTimeout(r, 10))
  eqMechFast.update()
  const mechMount = mech.actor.root.getObjectByName('equipped_weapon_mount')!
  assert.ok(mechMount.matrixWorld.elements.every(Number.isFinite))
  eqMech.dispose()
  eqMechFast.dispose()
  mech.actor.dispose()
  assert.equal(fastCache.size(), 0)
})

test('zombie shuffle applies outstretched asymmetric arms, hunch, and footfall-driven sway only to walking mass-produced humanoids', () => {
  assert.equal(isMassProducedVariant('c300_00'), true)
  assert.equal(isMassProducedVariant('c010_00'), false)

  // 1. Non-mass-produced player character is retained untouched.
  const playerRig = makeFakeCharacter('c010_00', { withHumanoid: true })
  const wrappedPlayer = withZombieShuffle(playerRig.actor)
  assert.equal(wrappedPlayer, playerRig.actor)
  playerRig.actor.dispose()

  // 2. Non-humanoid mob (missing humanoid Bip001 bones) is retained untouched even if forced.
  const mechRig = makeFakeCharacter('c993_00', { withHands: false, withProp1: false, withForearm: true })
  const wrappedMech = withZombieShuffle(mechRig.actor, { onlyMassProduced: false })
  assert.equal(wrappedMech, mechRig.actor)
  mechRig.actor.dispose()

  // 3. Mass-produced humanoid zombie shuffles during walk & run and preserves non-walking states.
  const z = makeFakeCharacter('c300_00', { withHumanoid: true })
  const zombie = withZombieShuffle(z.actor, { seed: 3 })

  const worldInRoot = (node: T.Object3D) => {
    z.actor.root.updateMatrixWorld(true)
    const inv = new T.Matrix4().copy(z.actor.root.matrixWorld).invert()
    return node.getWorldPosition(new T.Vector3()).applyMatrix4(inv)
  }

  // Idle pose baseline (non-walking state)
  zombie.play('idle')
  zombie.update(0.1)
  const idlePelvisPos = z.bones.pelvis!.position.clone()
  const idleHeadQuat = z.bones.head!.quaternion.clone()
  const idleLHand = worldInRoot(z.bones.lHand!)
  const idleRHand = worldInRoot(z.bones.rHand!)

  // Walking pose: arms reach clearly forward (+Z), asymmetrically
  zombie.play('walk')
  assert.ok(z.getTimeScale() < 1)
  for (let i = 0; i < 20; i++) zombie.update(1 / 30)
  const walkLHand = worldInRoot(z.bones.lHand!)
  const walkRHand = worldInRoot(z.bones.rHand!)
  assert.ok(
    walkLHand.z > idleLHand.z + 0.2,
    `L hand should reach forward: ${walkLHand.z} vs ${idleLHand.z}`,
  )
  assert.ok(
    walkRHand.z > idleRHand.z + 0.2,
    `R hand should reach forward: ${walkRHand.z} vs ${idleRHand.z}`,
  )
  assert.ok(
    Math.abs(walkLHand.y - walkRHand.y) > 0.04,
    `Arms should have asymmetrical reach height: L=${walkLHand.y.toFixed(3)}, R=${walkRHand.y.toFixed(3)}`,
  )

  // Footfall-driven weight shift & head sway respond directly to which foot is planted
  // Left foot lifted (+y in root -> Pelvis local +x), Right foot planted => weight shifts right (-X)
  z.bones.lFoot!.position.set(-0.35, 0.2, 0.14)
  z.bones.rFoot!.position.set(-0.58, -0.2, -0.14)
  for (let i = 0; i < 15; i++) zombie.update(1 / 30)
  const pelvisRightStance = worldInRoot(z.bones.pelvis!)
  const headRightStance = z.bones.head!.quaternion.clone()

  // Swap footfall: Right foot lifted, Left foot planted => weight shifts left (+X)
  z.bones.lFoot!.position.set(-0.58, -0.2, 0.14)
  z.bones.rFoot!.position.set(-0.35, 0.2, -0.14)
  for (let i = 0; i < 15; i++) zombie.update(1 / 30)
  const pelvisLeftStance = worldInRoot(z.bones.pelvis!)
  const headLeftStance = z.bones.head!.quaternion.clone()

  assert.ok(
    pelvisLeftStance.x > pelvisRightStance.x + 0.04,
    `Weight shift must track planted foot: leftStance.x=${pelvisLeftStance.x.toFixed(3)} vs rightStance.x=${pelvisRightStance.x.toFixed(3)}`,
  )
  // Gentle vertical drop keeps boots planted without clipping into the floor
  assert.ok(
    idlePelvisPos.y - pelvisLeftStance.y <= 0.025 && idlePelvisPos.y - pelvisRightStance.y <= 0.025,
    `Pelvis drop should stay gentle to prevent boot floor clipping: dropL=${(idlePelvisPos.y - pelvisLeftStance.y).toFixed(4)}`,
  )
  assert.ok(headLeftStance.angleTo(headRightStance) > 0.12, 'Head sway must respond to footfall shift')

  // Paused frames (dt = 0) must not drift/accumulate bone rotations
  const frozenHead = z.bones.head!.quaternion.clone()
  const frozenPelvis = z.bones.pelvis!.position.clone()
  for (let i = 0; i < 10; i++) zombie.update(0)
  assert.ok(frozenHead.angleTo(z.bones.head!.quaternion) < 1e-6)
  assert.ok(frozenPelvis.distanceTo(z.bones.pelvis!.position) < 1e-6)

  // Run state increases shuffle cadence while keeping shuffle active
  zombie.play('run')
  assert.ok(z.getTimeScale() > 1)
  assert.equal(zombie.currentClip(), 'run')

  // Non-walking states (shot, death, idle) smoothly restore untouched non-walking pose
  zombie.play('death')
  assert.equal(z.getTimeScale(), 1)
  for (let i = 0; i < 20; i++) zombie.update(1 / 30)
  assert.ok(z.bones.pelvis!.position.distanceTo(idlePelvisPos) < 1e-4)
  assert.ok(z.bones.head!.quaternion.angleTo(idleHeadQuat) < 1e-4)

  zombie.dispose()
})

test('shared joint bindings resolve original rig names and preserve the rest pose', () => {
  const rig = new T.Group()
  const arm = new T.Bone()
  arm.name = 'sanitizedArm'
  arm.userData.name = 'Bip001 L UpperArm001'
  arm.rotation.z = 0.25
  const rest = arm.quaternion.clone()
  const hips = new T.Group()
  hips.name = 'Bip001 Pelvis'
  rig.add(hips)
  hips.add(arm)
  const head = new T.Group()
  head.name = 'Bone_Head' // K - Undercover
  hips.add(head)

  const joints = bindSharedSkeleton(rig)
  assert.equal(joints.leftUpperArm?.node, arm)
  assert.equal(joints.hips?.node, hips)
  assert.equal(joints.head?.node, head)
  assert.equal(joints.leftThigh, undefined)
  arm.rotation.z = 0.5
  assert.deepEqual(joints.leftUpperArm?.restRotation.toArray(), rest.toArray())
})

async function loadTestActor(t: test.TestContext, id: string) {
  // Geometry and clip metadata are real. Textures only need a bitmap stub in Node.
  t.mock.method(
    globalThis,
    'fetch',
    async () => new Response(readFileSync(`public/characters/${id}/${id}.sdp`)),
  )
  Object.defineProperties(globalThis, {
    self: { configurable: true, value: globalThis },
    createImageBitmap: { configurable: true, value: async () => ({ width: 1, height: 1 }) },
  })
  t.after(() => {
    Reflect.deleteProperty(globalThis, 'self')
    Reflect.deleteProperty(globalThis, 'createImageBitmap')
  })

  const actor = await loadCharacter(id)
  t.after(() => actor.dispose())
  return actor
}

test("custom emotes preserve the lobby outfit's mesh visibility", async (t) => {
  const actor = await loadTestActor(t, 'c016_01')
  const visibility = () => {
    const meshes: Record<string, boolean> = {}
    actor.rig.traverse((node) => {
      if (node instanceof T.Mesh) meshes[node.name] = node.visible
    })
    return meshes
  }
  actor.play('talk_idle')
  const expected = visibility()
  assert.deepEqual(Object.values(expected).sort(), [false, false, true])
  actor.play('idle')
  actor.playDance(new T.AnimationClip('custom-emote', 1, []))
  actor.update(0.25)
  assert.deepEqual(visibility(), expected)
  actor.play('talk_idle')
  assert.deepEqual(visibility(), expected)
})

test('pistol lowers the support arm and a rifle swap restores its animated pose', async () => {
  const { actor, bones } = makeFakeCharacter('c012_00', { withHumanoid: true })
  const upper = actor.sharedSkeleton.leftUpperArm!.node
  const initial = upper.quaternion.clone()
  const before = bones.lHand!.getWorldPosition(new T.Vector3())
  const cache = new WeaponPropCache(async (w) => makeWeaponScene(w).group)
  const equipment = createEquippedItem(actor, cache)
  equipment.sync({ weapon: 'HG' })
  await cache.acquire('HG').then((asset) => asset.release())
  equipment.update()
  const lowered = bones.lHand!.getWorldPosition(new T.Vector3())
  assert.ok(lowered.y < before.y - 0.1)
  equipment.sync({ weapon: 'AR' })
  assert.ok(upper.quaternion.equals(initial))
  equipment.dispose()
  cache.dispose()
  actor.dispose()
})

test('a burst layers the shot over the same running stride and releases cleanly', async (t) => {
  const actor = await loadTestActor(t, 'c010_00')
  const reference = await loadCharacter(actor.id)
  const actors = new FieldActors(new T.Scene())
  t.after(() => {
    actors.dispose()
    reference.dispose()
  })
  const p = createMatch().players[0]
  p.vz = 5.6
  const dt = 1 / 60
  for (let frame = 0; frame < 90; frame++) {
    p.cooldown = frame >= 15 && frame < 60 ? (15 - (frame % 15)) * dt : 0
    if (p.cooldown === 0.25) p.ammo--
    actors.animate(p, actor, dt, false, false)
    reference.play('run')
    reference.update(dt)
    assert.equal(actor.currentClip(), 'run')
    for (const key of ['leftFoot', 'rightFoot'] as const) {
      const foot = actor.sharedSkeleton[key]!.node.getWorldPosition(new T.Vector3())
      const expected = reference.sharedSkeleton[key]!.node.getWorldPosition(new T.Vector3())
      assert.ok(foot.distanceTo(expected) < 1e-5)
    }
    const upper = actor.sharedSkeleton.chest!.node.getWorldPosition(new T.Vector3())
    const baseline = reference.sharedSkeleton.chest!.node.getWorldPosition(new T.Vector3())
    if (frame === 22) assert.ok(upper.distanceTo(baseline) > 0.04)
    if (frame === 89) assert.ok(upper.distanceTo(baseline) < 1e-5)
  }
  p.vz = 0
  p.cooldown = 0.25
  actors.animate(p, actor, dt, false, false)
  assert.equal(actor.currentClip(), 'shot')
  actor.play('talk_idle')
  actors.animate(p, actor, dt, false, true)
  assert.equal(actor.currentClip(), 'talk_idle')
})

test('a running pistol grip follows the palm, recoils and swings the free arm opposite the leg', async (t) => {
  const actor = await loadTestActor(t, 'c010_00')
  const cache = new WeaponPropCache(async (w) => makeWeaponScene(w).group)
  const eq = createEquippedItem(actor, cache)
  t.after(() => {
    eq.dispose()
    cache.dispose()
  })
  eq.sync({ weapon: 'HG' })
  await cache.acquire('HG').then((asset) => asset.release())
  actor.play('run')
  actor.root.rotation.y = 1.3
  actor.root.scale.setScalar(0.82)
  const joints = actor.sharedSkeleton
  const local = (bone: T.Object3D) => actor.root.worldToLocal(bone.getWorldPosition(new T.Vector3()))
  const mount = actor.root.getObjectByName('equipped_weapon_mount')!
  const reach: number[] = []
  const pitch: number[] = []
  for (let i = 0; i < 66; i++) {
    eq.sync({ weapon: 'HG' })
    const age = (i % 15) / 60
    actor.update(1 / 60, age)
    eq.update(age)
    if (i < 20) continue
    const wrist = local(joints.rightHand!.node)
    const forward = new T.Vector3(0, 0, -1).applyQuaternion(mount.quaternion)
    assert.ok(wrist.x < -0.04 && wrist.z > local(joints.rightUpperArm!.node).z + 0.26)
    assert.ok(forward.z > 0.97)
    assert.ok(mount.position.clone().sub(wrist).dot(forward) > 0.035)
    const finger = new T.Vector3(1, 0, 0)
      .applyQuaternion(joints.rightHand!.node.getWorldQuaternion(new T.Quaternion()))
      .applyQuaternion(actor.root.quaternion.clone().invert())
    assert.ok(finger.dot(forward) > 0.999)
    const muzzle = new T.Vector3()
    assert.ok(eq.getMuzzleWorldPosition(muzzle))
    const tip = actor.root.worldToLocal(muzzle).sub(mount.position)
    assert.ok(tip.dot(forward) > 0.36)
    pitch.push(forward.y)
    const step = local(joints.rightFoot!.node).z - local(joints.leftFoot!.node).z
    const swing = local(joints.leftHand!.node).z - local(joints.leftUpperArm!.node).z
    if (Math.abs(step) > 0.55) reach.push(Math.sign(step) * swing)
  }
  assert.ok(reach.length > 10 && Math.min(...reach) > 0.05)
  assert.ok(Math.max(...pitch) - Math.min(...pitch) > 0.05)
  eq.sync({ weapon: 'HG' })
  actor.update(1 / 60, 0)
  eq.update(0, 0.3)
  const aimed = new T.Vector3(0, 0, -1).applyQuaternion(mount.quaternion)
  assert.ok(Math.abs(aimed.y - Math.sin(0.3)) < 1e-5)
  eq.sync({ weapon: null, visible: false })
  assert.equal(mount.parent, null)
})

test('dual pistols mount one gun in each hand and release the pair on a swap', async (t) => {
  const actor = await loadTestActor(t, 'c010_00')
  const cache = new WeaponPropCache(async (w) => makeWeaponScene(w).group)
  const eq = createEquippedItem(actor, cache)
  t.after(() => {
    eq.dispose()
    cache.dispose()
  })
  eq.sync({ weapon: 'HG', variantId: 'hg_quency' })
  await new Promise((r) => setTimeout(r, 10))
  actor.play('run')
  const at = (node: T.Object3D) => node.getWorldPosition(new T.Vector3())
  for (let i = 0; i < 40; i++) {
    const age = (i % 15) / 60
    actor.update(1 / 60, age, 0, undefined, 'hg_quency')
    eq.update(age)
    actor.root.updateMatrixWorld(true)
    const right = actor.root.getObjectByName('weapon_spine_mount')!
    const left = actor.root.getObjectByName('weapon_offhand_mount')!
    assert.ok(at(right).distanceTo(at(actor.sharedSkeleton.rightHand!.node)) < 0.32)
    assert.ok(at(left).distanceTo(at(actor.sharedSkeleton.leftHand!.node)) < 0.32)
    assert.ok(at(left).x - at(right).x > 0.2)
  }
  eq.sync({ weapon: 'SG', variantId: 'sg_neon' })
  await new Promise((r) => setTimeout(r, 10))
  assert.equal(eq.mountedWeapon, 'SG')
  assert.equal(actor.root.getObjectByName('weapon_offhand_mount'), undefined)
  assert.equal(cache.users('HG', 'hg_quency'), 0)
})

test('survivor gaze stays down the firing line throughout moving and standing bursts', async (t) => {
  const actor = await loadTestActor(t, 'c010_00')
  const actors = new FieldActors(new T.Scene())
  t.after(() => actors.dispose())
  const p = createMatch().players[0]
  const head = actor.sharedSkeleton.head!.node
  const left = head.getObjectByName('eyeL_bone01')!
  const right = head.getObjectByName('eyeR_bone01')!
  for (let i = 0; i < 92; i++) {
    actor.root.rotation.y = 1.4 + i / 50
    p.vz = i < 57 ? 5.6 : 0
    p.pitch = 0.18 * Math.sin(i / 20)
    p.cooldown = i < 15 ? 0 : (15 - (i % 15)) / 60
    actors.animate(p, actor, 1 / 60, false, false)
    if (i < 15) continue
    const eyes = left.getWorldPosition(new T.Vector3()).sub(right.getWorldPosition(new T.Vector3()))
    const facing = eyes.cross(new T.Vector3(0, 1, 0)).normalize()
    assert.ok(
      facing.dot(actor.root.getWorldDirection(new T.Vector3())) > 0.999,
      'head turned on frame ' + i,
    )
  }
  const reference = await loadCharacter(actor.id)
  t.after(() => reference.dispose())
  reference.play('talk_idle')
  reference.update(0.5)
  actor.play('talk_idle')
  actors.animate(p, actor, 0.5, false, true)
  assert.ok(head.quaternion.angleTo(reference.sharedSkeleton.head!.node.quaternion) < 0.001)
})

test('match survivors only ever hold custom NIKKE weapons, even with no saved skins', async (t) => {
  const requested: string[] = []
  let fail = false
  t.mock.method(GLTFLoader.prototype, 'loadAsync', async (url: string) => {
    requested.push(url)
    if (fail) throw Error('offline')
    return { scene: makeWeaponScene('gun').group }
  })
  const settle = () => new Promise((resolve) => setImmediate(resolve))
  const p = createMatch().players[0]
  for (const skins of [undefined, { AR: 'classic_ar', SMG: 'smg_signal' }]) {
    for (const weapon of weaponClasses) {
      // Rapi's own model carries the original rifle, so it must stay hidden throughout.
      const { actor } = makeFakeCharacter('c010_00')
      const actors = new FieldActors(new T.Scene())
      actors.setWeaponSkins(skins)
      equip(p, weapon)
      requested.length = 0
      actors.syncEquipment(p, actor, true)
      const item = actors.getEquipment(p.id)!
      assert.equal(item.defaultHidden, true, weapon + ' while loading')
      await settle()
      assert.equal(item.mountedWeapon, weapon)
      assert.deepEqual(requested, [`/viewmodel/custom/${defaultWeaponSkins[weapon]}.glb`])
      actors.syncEquipment(p, actor, false)
      assert.equal(item.defaultHidden, true, weapon + ' during an emote')
      actors.dispose()
    }
  }
  fail = true
  const { actor } = makeFakeCharacter('c010_00')
  const actors = new FieldActors(new T.Scene())
  t.after(() => actors.dispose())
  actors.syncEquipment(p, actor, true)
  await settle()
  assert.equal(actors.getEquipment(p.id)!.mountedWeapon, null)
  assert.equal(actors.getEquipment(p.id)!.defaultHidden, true, 'after a failed load')
})

test('AR firing preserves the running gait, supports the barrel and follows aim through recoil', async (t) => {
  const actor = await loadTestActor(t, 'c010_00')
  const reference = await loadCharacter(actor.id)
  const item = createEquippedItem(actor, new WeaponPropCache(async () => new T.Group()))
  const p = createMatch().players[0]
  p.pitch = 0.24
  t.after(() => {
    item.dispose()
    reference.dispose()
  })
  // The hand-anchored rifle hold, without a weapon-owned pose.
  const sync = () => item.sync({ weapon: 'AR', keepNativeIfMatch: false })
  let age = 1
  const animate = (clip: string) => {
    const pitch = rifleElevation(age, p.pitch, p.ads, actor.root.scale)
    actor.play(clip)
    actor.update(1 / 60, Infinity, p.pitch, pitch)
    item.update(age, p.pitch, pitch)
  }
  sync()
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(item.mountedWeapon, 'AR')
  const mount = actor.root.getObjectByName('equipped_weapon_mount')!
  actor.root.rotation.y = 1.1
  const joint = (node: T.Object3D) => actor.root.worldToLocal(node.getWorldPosition(new T.Vector3()))
  const { leftHand, rightHand, head, hips } = actor.sharedSkeleton
  const forward = new T.Vector3()
  const muzzle = new T.Vector3()
  for (let i = 0; i < 90; i++) {
    age = i >= 15 && i < 48 && (i - 15) % 11 === 0 ? 0 : age + 1 / 60
    sync()
    animate('run')
    reference.play('run')
    reference.update(1 / 60)
    assert.ok(
      joint(hips!.node).distanceTo(
        reference.sharedSkeleton.hips!.node.getWorldPosition(new T.Vector3()),
      ) < 1e-5,
    )
    forward.set(0, 0, -1).applyQuaternion(mount.quaternion)
    assert.ok(Math.abs(forward.x) < 1e-6)
    assert.ok(joint(rightHand!.node).distanceTo(mount.position) < 1e-5)
    const support = joint(leftHand!.node).sub(mount.position)
    assert.ok(support.dot(forward) > 0.2)
    assert.ok(support.cross(forward).length() < 0.13)
    const gaze = new T.Vector3(0, 1, 0).applyQuaternion(
      head!.node.getWorldQuaternion(new T.Quaternion()),
    )
    assert.ok(gaze.dot(actor.root.getWorldDirection(new T.Vector3())) > 0.97)
    if (i === 15) {
      assert.ok(Math.abs(forward.y - Math.sin(p.pitch)) < 1e-5)
      assert.ok(item.getMuzzleWorldPosition(muzzle))
      assert.ok(actor.root.worldToLocal(muzzle).sub(mount.position).dot(forward) > 0.6)
    }
    if (i === 17) assert.ok(forward.y > Math.sin(p.pitch) + 0.035)
    if (i === 89) assert.ok(forward.y < -0.3)
  }
  p.ads = true
  age += 1 / 60
  animate('idle')
  assert.ok(
    Math.abs(forward.set(0, 0, -1).applyQuaternion(mount.quaternion).y - Math.sin(p.pitch)) < 1e-5,
  )
  actor.play('talk_idle')
  reference.play('talk_idle')
  actor.update(0.5)
  reference.update(0.5)
  for (const key of ['leftHand', 'rightHand', 'chest', 'head'] as const)
    assert.ok(
      actor.sharedSkeleton[key]!.node.quaternion.angleTo(
        reference.sharedSkeleton[key]!.node.quaternion,
      ) < 0.001,
    )
})

for (const id of ['c191_01', 'c511_03', 'c082_01']) {
  test(id + ' parked props do not shrink the running body or its rifle grip', async (t) => {
    const actor = await loadTestActor(t, id)
    const { head, leftFoot, rightFoot } = actor.sharedSkeleton
    const y = (node: T.Object3D) => node.getWorldPosition(new T.Vector3()).y
    const floor = Math.min(y(leftFoot!.node), y(rightFoot!.node))
    assert.ok(Math.abs(floor) < 0.35) // Floating outfits can hover in idle.
    assert.ok(y(head!.node) - floor > 0.8)
  })
}

async function loadTestActors(t: test.TestContext, ids: readonly string[]) {
  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const clean = url.split('?')[0].replace(/^\//, '')
    return new Response(readFileSync(`public/${clean}`))
  })
  Object.defineProperties(globalThis, {
    self: { configurable: true, value: globalThis },
    createImageBitmap: { configurable: true, value: async () => ({ width: 1, height: 1 }) },
  })
  t.after(() => {
    Reflect.deleteProperty(globalThis, 'self')
    Reflect.deleteProperty(globalThis, 'createImageBitmap')
  })

  const actors: Character[] = []
  for (const id of ids) {
    const actor = await loadCharacter(id)
    t.after(() => actor.dispose())
    actors.push(actor)
  }
  return actors
}

test('character instantiation uses a uniform body scale (except c392_00) so hats and halos do not shrink faces', async (t) => {
  const lineup = ['c010_00', 'c521_00', 'c223_00', 'c233_00', 'c233_01', 'c233_02'] as const
  const actors = await loadTestActors(t, [...lineup, 'c392_00'])
  const [rapi, crust, nayuta, dorothy0, dorothy1, dorothy2, rei] = actors

  for (const actor of [rapi, crust, nayuta, dorothy0, dorothy1, dorothy2]) {
    assert.ok(
      Math.abs(actor.rig.scale.x - 0.9) < 1e-6 &&
        Math.abs(actor.rig.scale.y - 0.9) < 1e-6 &&
        Math.abs(actor.rig.scale.z - 0.9) < 1e-6,
      `${actor.id} should use uniform 0.9 scale, got ${actor.rig.scale.x}`,
    )
  }
  assert.ok(
    Math.abs(rei.rig.scale.x - 1.15) < 1e-6,
    `c392_00 should use 1.15 scale, got ${rei.rig.scale.x}`,
  )

  const headY = (actor: Character) => {
    actor.root.updateMatrixWorld(true)
    return actor.sharedSkeleton.head!.node.getWorldPosition(new T.Vector3()).y
  }
  const rapiIdleHead = headY(rapi)
  // Chef hat (c521_00) and halo (c223_00) must not squash face height relative to Rapi.
  assert.ok(
    Math.abs(headY(crust) - rapiIdleHead) < 0.2,
    `c521_00 idle head (${headY(crust).toFixed(3)}) drifted from c010_00 (${rapiIdleHead.toFixed(3)})`,
  )
  assert.ok(
    Math.abs(headY(nayuta) - rapiIdleHead) < 0.08,
    `c223_00 idle head (${headY(nayuta).toFixed(3)}) drifted from c010_00 (${rapiIdleHead.toFixed(3)})`,
  )

  // In talk_idle all six standing outfits share closely matched face heights.
  const talkHeads = [rapi, crust, nayuta, dorothy0, dorothy1, dorothy2].map((actor) => {
    actor.play('talk_idle')
    actor.update(0.25)
    return headY(actor)
  })
  const spread = Math.max(...talkHeads) - Math.min(...talkHeads)
  assert.ok(spread < 0.1, `talk_idle head height spread should stay tight, got ${spread.toFixed(3)}`)
})

test('floor grounding ignores weapon meshes, far props (>10u), merged-skin parked props and hovering idles', async (t) => {
  const ids = [
    'c010_00',
    'c521_00',
    'c223_00',
    'c191_01',
    'c200_01',
    'c082_01',
    'c023_00',
    'c511_03',
    'c513_00',
  ] as const
  const actors = await loadTestActors(t, ids)
  const y = (node: T.Object3D) => node.getWorldPosition(new T.Vector3()).y

  for (const actor of actors) {
    assert.ok(
      actor.rig.position.y > -0.1 && actor.rig.position.y < 0.2,
      `${actor.id} rig.position.y out of grounded range: ${actor.rig.position.y}`,
    )
    actor.play('talk_idle')
    actor.update(0.25)
    actor.root.updateMatrixWorld(true)
    const { leftFoot, rightFoot } = actor.sharedSkeleton
    const footY = Math.min(y(leftFoot!.node), y(rightFoot!.node))
    assert.ok(
      footY > 0.01 && footY < 0.18,
      `${actor.id} talk_idle foot should touch the floor without sinking, got ${footY.toFixed(3)}`,
    )
  }
})

test('survival-style running shots hold upper-body aim across slow cadences without breaking the run stride', async (t) => {
  const actor = await loadTestActor(t, 'c222_00')
  const reference = await loadCharacter(actor.id)
  t.after(() => reference.dispose())
  actor.play('run')
  reference.play('run')
  const dt = 1 / 60
  const hold = 0.78
  for (let frame = 0; frame < 90; frame++) {
    const age = frame < 48 ? frame * dt : 0.48 + (frame - 48) * dt
    actor.update(dt, age, 0, undefined, undefined, hold)
    reference.update(dt)
    assert.equal(actor.currentClip(), 'run')
    for (const key of ['leftFoot', 'rightFoot'] as const) {
      const foot = actor.sharedSkeleton[key]!.node.getWorldPosition(new T.Vector3())
      const expected = reference.sharedSkeleton[key]!.node.getWorldPosition(new T.Vector3())
      assert.ok(foot.distanceTo(expected) < 1e-5, `frame ${frame} ${key} deviated`)
    }
    const chest = actor.sharedSkeleton.chest!.node.getWorldPosition(new T.Vector3())
    const baseline = reference.sharedSkeleton.chest!.node.getWorldPosition(new T.Vector3())
    // At 0.50s (well past the legacy 0.24s cutoff), upper body still holds the shot pose.
    if (frame === 30) assert.ok(chest.distanceTo(baseline) > 0.02, 'upper body held at 0.50s')
    // Past hold + 0.22s release window, upper body restores cleanly to pure run.
    if (frame === 89) assert.ok(chest.distanceTo(baseline) < 1e-5, 'upper body released cleanly')
  }
})

test('movingShot animates detached weapon rigs like Cinderella Glass Slippers while running', async (t) => {
  const actor = await loadTestActor(t, 'c511_00')
  const reference = await loadCharacter(actor.id)
  t.after(() => reference.dispose())
  actor.play('run')
  reference.play('run')
  const pod = actor.rig.getObjectByName('Dummy_wp_root001')
  const refPod = reference.rig.getObjectByName('Dummy_wp_root001')
  assert.ok(pod && refPod, 'Cinderella has detached Glass Slipper pod root')
  if (!pod || !refPod) throw Error('Missing Cinderella Glass Slipper pod root')
  const dt = 1 / 60
  const pos = new T.Vector3()
  const refPos = new T.Vector3()
  for (let frame = 0; frame < 75; frame++) {
    const age = frame < 30 ? frame * dt : 0.8 + (frame - 30) * dt
    actor.update(dt, age, 0, undefined, undefined, 0.6)
    reference.update(dt)
    if (frame === 12) {
      pod.getWorldPosition(pos)
      refPod.getWorldPosition(refPos)
      assert.ok(pos.distanceTo(refPos) > 0.05, 'detached Glass Slipper pod animated during running shot')
    }
    if (frame === 74) {
      pod.getWorldPosition(pos)
      refPod.getWorldPosition(refPos)
      assert.ok(pos.distanceTo(refPos) < 1e-4, 'detached Glass Slipper pod restored after firing')
    }
  }
})

test('Survival firing keeps the native barrel on target through a fast burst and a stop', async (t) => {
  // Standard, cover-only, reversed, detached prop and pistol flourish clips.
  const actors = await loadTestActors(t, [
    'c270_00',
    'c010_00',
    'c082_01',
    'c192_02',
    'c812_00',
    'c113_00',
    'c390_00',
    'c403_00',
  ])
  for (const actor of actors) {
    actor.root.rotation.y = 1.2
    const prop = actor.rig.getObjectByName('Bip001_Prop1')!
    const forward = new T.Vector3(0, 0, 1).applyQuaternion(actor.root.quaternion)
    const pitch: number[] = []
    actor.play('run', 'forward')
    for (let i = 0; i < 63; i++) {
      if (i === 36) actor.play('shot', 'forward')
      actor.update(1 / 60, (i % 9) / 60, 0, undefined, undefined, 0.55)
      if (i < 18) continue
      const barrel = new T.Vector3(0, 1, 0).applyQuaternion(prop.getWorldQuaternion(new T.Quaternion()))
      assert.ok(barrel.dot(forward) > 0.97, `${actor.id} barrel off target at frame ${i}`)
      if (i < 27) pitch.push(barrel.y)
    }
    if (actor.id === 'c270_00')
      assert.ok(Math.max(...pitch) - Math.min(...pitch) > 0.05, 'Blanc recoils before the next shot')
  }
})

test('running shots preserve leg motion and head accessories while the arms fire', async (t) => {
  for (const actor of await loadTestActors(t, ['c270_00', 'c361_00', 'c610_00'])) {
    const runner = await loadCharacter(actor.id)
    t.after(() => runner.dispose())
    actor.play('run')
    runner.play('run')
    for (let i = 0; i < 60; i++) {
      actor.update(1 / 60, (i % 14) / 60, 0, undefined, undefined, 0.55)
      runner.update(1 / 60)
      for (const key of ['leftFoot', 'rightFoot'] as const) {
        const foot = actor.sharedSkeleton[key]!.node.getWorldPosition(new T.Vector3())
        const expected = runner.sharedSkeleton[key]!.node.getWorldPosition(new T.Vector3())
        assert.ok(foot.distanceTo(expected) < 1e-5, `${actor.id} ${key} moved during shot`)
      }
      if (actor.id === 'c270_00') {
        for (const name of ['Bone_Hair_01', 'Bone_Ear_01'])
          assert.ok(
            actor.rig
              .getObjectByName(name)!
              .quaternion.equals(runner.rig.getObjectByName(name)!.quaternion),
            name,
          )
      }
      if (i === 30) {
        const hand = actor.sharedSkeleton.rightHand!.node.getWorldPosition(new T.Vector3())
        const baseline = runner.sharedSkeleton.rightHand!.node.getWorldPosition(new T.Vector3())
        assert.ok(hand.distanceTo(baseline) > 0.1, `${actor.id} needs a usable shot clip`)
      }
    }
  }
})

test('Survival steers the stride independently of aim through strafing, retreat and stopping', async (t) => {
  const actor = await loadTestActor(t, 'c270_00')
  const pose = createSurvivorPose(actor)
  const s = createSurvival({ character: actor.id })
  const h = s.hero
  h.aimX = 0
  h.aimZ = 1
  const prop = actor.rig.getObjectByName('Bip001_Prop1')!
  for (const [vx, vz] of [
    [0, 5],
    [5, 0],
    [-5, 0],
    [0, -5],
    [0, 0],
    [0, 5],
  ]) {
    h.vx = vx
    h.vz = vz
    let planted = 0
    const foot = actor.sharedSkeleton.leftFoot!.node
    const last = new T.Vector3()
    for (let i = 0; i < 72; i++) {
      h.firedAt = s.tick - (i % 14)
      pose(s, h, 1 / 60, 0)
      s.tick++
      const p = foot.getWorldPosition(new T.Vector3())
      if (i > 18 && p.y < 0.1 && (p.x - last.x) * vx + (p.z - last.z) * vz < -0.1) planted++
      last.copy(p)
      if (i >= 18) {
        const muzzle = new T.Vector3(0, 1, 0).applyQuaternion(
          prop.getWorldQuaternion(new T.Quaternion()),
        )
        assert.ok(muzzle.z > 0.99, `aim drifted while moving ${vx}, ${vz}`)
      }
    }
    if (vx || vz) assert.ok(planted >= 3, `feet slide while moving ${vx}, ${vz}`)
  }
})

test('Survival backpedals from the first stride while the crossfade advances', async (t) => {
  const actor = await loadTestActor(t, 'c270_00')
  const reference = await loadCharacter(actor.id)
  t.after(() => reference.dispose())
  const pose = createSurvivorPose(actor)
  const s = createSurvival({ character: actor.id })
  const h = s.hero
  h.x = h.z = h.aimX = 0
  h.aimZ = 1
  h.vz = -5
  h.firedAt = 0
  for (s.tick = 0; s.tick < 12; s.tick++) pose(s, h, 1 / 60, 0)
  // Blanc's 22-frame stride at 30 Hz, sampled six frames before the loop end.
  reference.play('run', 'forward')
  reference.update((22 - 6) / 30)
  for (const joint of ['leftFoot', 'rightFoot'] as const) {
    const actual = actor.sharedSkeleton[joint]!.node.getWorldPosition(new T.Vector3())
    const expected = reference.sharedSkeleton[joint]!.node.getWorldPosition(new T.Vector3())
    assert.ok(actual.distanceTo(expected) < 0.015, joint)
  }
})

test('running shots carry weapon meshes skinned to anonymous root bones', async (t) => {
  // Little Mermaid's bubble and Dreaming Lake's shell hang from Dummy roots beside the pelvis.
  for (const [id, bone] of [
    ['c513_00', 'Dummy005'],
    ['c513_01', 'Dummy005'],
    ['c513_02', 'Dummy005'],
    ['c513_03', 'Dummy005'],
    ['c262_01', 'Dummy005'],
  ]) {
    const actor = await loadTestActor(t, id)
    const reference = await loadCharacter(id)
    t.after(() => reference.dispose())
    const sample = (a: Character) => {
      a.root.updateMatrixWorld(true)
      const node = a.rig.getObjectByName(bone)!
      const at = node.getWorldPosition(new T.Vector3())
      at.sub(a.sharedSkeleton.spine!.node.getWorldPosition(new T.Vector3()))
      return { at, size: node.getWorldScale(new T.Vector3()).x }
    }
    reference.play('shot', 'forward')
    const authored = Array.from({ length: 160 }, () => {
      reference.update(1 / 240)
      return sample(reference)
    })
    actor.play('run', 'forward')
    for (let i = 0; i < 60; i++) {
      actor.update(1 / 60, (i % 14) / 60, 0, undefined, undefined, 0.55)
      if (i < 30) continue
      const { at, size } = sample(actor)
      const gap = Math.min(...authored.map((k) => k.at.distanceTo(at) + Math.abs(k.size - size)))
      assert.ok(gap < 0.12, `${id} weapon is ${gap.toFixed(2)} from its firing clip at frame ${i}`)
    }
  }
})
