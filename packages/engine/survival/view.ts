import * as T from 'three'
import { type SurvivalGraphics, survivalScene } from '../../arena/survival'
import { halfTextures } from '../../arena/texture-set'
import { type Character, loadCharacter } from '../../characters'
import type { Profile } from '../../progression'
import {
  bossMoves,
  primaryStats,
  reviveRadius,
  type Survival,
  type SurvivalEvent,
  slipperAngle,
  weaponLevel,
} from '../../simulation/survival'
import { enemies as enemyStats, type Fire, secondary } from '../../simulation/survival-data'
import { createEffects } from './effects'
import { createHorde, enemyLift } from './horde'
import { createSlippers } from './slippers'

type Look = Pick<Profile, 'shake' | 'reducedFlashes' | 'quality' | 'motion'> & SurvivalGraphics

const pitch = T.MathUtils.degToRad(54)
const distance = 18.5
const chest = 0.72
/** Allowed player camera zoom multipliers (lower = closer, higher = wider view). */
export const survivalZoom = { min: 0.55, max: 1.32, default: 1 } as const
const styles: Record<Fire, { color: number; length: number; width: number; frame: number }> = {
  AR: { color: 0xffe2a0, length: 1.5, width: 0.5, frame: 11 },
  SMG: { color: 0xffd98c, length: 1.05, width: 0.38, frame: 11 },
  MG: { color: 0xffc070, length: 1.3, width: 0.44, frame: 11 },
  SG: { color: 0xffb060, length: 1, width: 0.42, frame: 11 },
  SR: { color: 0xc8f1ff, length: 3.4, width: 0.62, frame: 11 },
  RL: { color: 0xffa05a, length: 1.5, width: 0.7, frame: 11 },
  blade: { color: 0xc99bff, length: 2, width: 0.6, frame: 11 },
}
const bladeColor = (character: string) =>
  character.startsWith('c225') ? 0xff3a48 : character.startsWith('c472') ? 0xffd267 : 0xa65cff

/** Draws one Survival run (solo or 2–4 player co-op). It reads simulation state and never changes it. */
export async function createSurvivalView(
  s: Survival,
  p: Look,
  viewport: () => { width: number; height: number },
  localSlot = 0,
) {
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(38, 1, 1, 130)
  const half = halfTextures(p.quality)
  const city = survivalScene(scene, p.quality, p)
  const effects = createEffects(scene, half)
  const slippers = createSlippers(scene, half)
  let horde: Awaited<ReturnType<typeof createHorde>> | undefined
  let actors: Character[] = []
  let disposed = false
  const gemMaterial = new T.MeshLambertMaterial({ emissive: 0xffffff, emissiveIntensity: 0.25 })
  const gems = new T.InstancedMesh(new T.OctahedronGeometry(0.23), gemMaterial, 200)
  gems.frustumCulled = false
  gems.count = 0
  scene.add(gems)
  function dispose() {
    if (disposed) return
    disposed = true
    for (const a of actors) a.dispose()
    actors = []
    horde?.dispose()
    effects.dispose()
    slippers.dispose()
    city.dispose()
    gems.geometry.dispose()
    gems.dispose()
    gemMaterial.dispose()
  }
  const loads = await Promise.allSettled([
    city.ready,
    effects.ready,
    slippers.ready,
    createHorde(scene, half).then((value) => (horde = value)),
    Promise.all(s.heroes.map((h) => loadCharacter(h.character))).then((value) => (actors = value)),
  ])
  const failed = loads.find((load) => load.status === 'rejected')
  if (failed || !horde || !actors.length) {
    dispose()
    throw failed?.reason ?? Error('Survival failed to load')
  }
  const actor = actors[localSlot] ?? actors[0],
    pack = horde
  pack.setGraphics(p.reducedFlashes ? 0.35 : 1, p.brightness)
  for (const a of actors) {
    scene.add(a.root)
    a.root.traverse((node) => {
      if (!(node instanceof T.Mesh)) return
      node.castShadow = true
      // Some packs carry untextured rig boxes on their bones. Layers survive the clip visibility rules.
      if (/^(bone|bip)/i.test(node.name) && !(node.material as T.MeshBasicMaterial).map)
        node.layers.disableAll()
    })
  }
  const localHero = () => s.heroes[localSlot] ?? s.hero
  const animState = actors.map(() => ({ yaw: 0, posture: '', changed: 0 }))
  const initialFocus = localHero()
  const focus = new T.Vector3(initialFocus.x, 0, initialFocus.z)
  const matrix = new T.Matrix4(),
    spin = new T.Quaternion(),
    turn = new T.Euler(),
    at = new T.Vector3(),
    scale = new T.Vector3(1, 1, 1),
    tone = new T.Color()
  let shake = 0,
    clock = 0,
    hits = 0,
    zoom = 1,
    userZoom: number = survivalZoom.default,
    targetZoom: number = survivalZoom.default,
    glare = p.reducedFlashes ? 0.35 : 1

  function resize() {
    const { width, height } = viewport()
    const aspect = width / Math.max(1, height)
    camera.aspect = aspect
    // Hold the corners inside the spawn ring on ultrawide displays.
    camera.fov = T.MathUtils.radToDeg(2 * Math.atan(Math.min(0.344, 0.69 / aspect)))
    zoom = aspect < 1 ? 1.32 : 1
    camera.updateProjectionMatrix()
  }
  resize()
  function setZoom(next: number) {
    targetZoom = T.MathUtils.clamp(next, survivalZoom.min, survivalZoom.max)
    return targetZoom
  }
  function sees(x: number, z: number, r: number) {
    // Conservative ground ellipse around the frustum, scaled when zoomed out.
    const span = Math.max(1, userZoom)
    return (
      Math.abs(x - focus.x) < 27 * span + r &&
      z - focus.z < 14 * span + r &&
      z - focus.z > -26 * span - r
    )
  }
  function setPosture(index: number, name: string) {
    const st = animState[index]
    if (!st || st.posture === name) return
    st.posture = name
    st.changed = clock
    actors[index]?.play(name)
  }

  function event(e: SurvivalEvent) {
    const { x, z } = e
    const h = (e.slot !== undefined ? s.heroes[e.slot] : undefined) ?? localHero()
    const hBlade = h.fire === 'blade'
    const hEdge = bladeColor(h.character)
    const hStyle = styles[h.fire]
    const heading = Math.atan2(e.dx ?? 0, e.dz ?? 1)
    if (!sees(x, z, 3) && e.type !== 'boss') return
    const lift = e.kind ? enemyLift(e.kind) + (e.kind === 'boss' ? 1.2 : 0.55) : 0.6
    switch (e.type) {
      case 'fire': {
        const mx = x + Math.sin(heading) * 0.85,
          mz = z + Math.cos(heading) * 0.85
        const big = h.fire === 'RL' || h.fire === 'SR' || h.fire === 'SG' ? 1.7 : 1
        effects.spawn({
          x: mx,
          y: chest,
          z: mz,
          w: 0.95 * big,
          tile: 'rings',
          frame: 9 + (s.tick % 4),
          life: 0.07,
          angle: s.tick,
          color: hStyle.color,
          alpha: 0.9 * glare,
        })
        effects.spawn({
          x: mx + Math.sin(heading) * 0.4,
          y: chest,
          z: mz + Math.cos(heading) * 0.4,
          w: 1.5 * big,
          h: 0.6 * big,
          tile: 'embers',
          frame: 11,
          flat: true,
          angle: heading,
          life: 0.06,
          alpha: glare,
        })
        break
      }
      case 'slash': {
        const reach = (e.size ?? 4) * 2.1
        effects.spawn({
          x,
          y: chest,
          z,
          w: reach,
          shape: 'crescent',
          flat: true,
          angle: heading,
          life: 0.27,
          color: hEdge,
          add: 0.7,
        })
        effects.spawn({
          x: x + Math.sin(heading) * 1.6,
          y: 0.9,
          z: z + Math.cos(heading) * 1.6,
          w: 3.3,
          tile: h.character.startsWith('c225') ? 'redSlash' : 'violetSlash',
          from: h.character.startsWith('c225') ? 1 : 0,
          to: h.character.startsWith('c225') ? 8 : 5,
          life: 0.24,
          angle: s.tick * 1.7,
          color: h.character.startsWith('c472') ? 0xffd98a : 0xffffff,
          alpha: glare,
        })
        break
      }
      case 'hit':
        // Piercing volleys can land dozens per tick. A few read as many.
        if (hits++ > 5) break
        effects.spawn({
          x: x - Math.sin(heading) * 0.2,
          y: lift,
          z: z + 0.25,
          w: hBlade ? 1.9 : 1.15,
          tile: hBlade ? (h.character.startsWith('c225') ? 'redSlash' : 'violetSlash') : 'spikes',
          from: hBlade ? (h.character.startsWith('c225') ? 12 : 0) : s.tick % 2 ? 0 : 6,
          to: hBlade ? (h.character.startsWith('c225') ? 20 : 4) : s.tick % 2 ? 3 : 9,
          life: hBlade ? 0.26 : 0.16,
          angle: x * 7 + s.tick,
          color: hBlade ? 0xffffff : hStyle.color,
        })
        break
      case 'burst': {
        const size = (e.size ?? 2) * 2
        effects.spawn({
          x,
          y: 0.8,
          z,
          w: size * 1.15,
          tile: 'fireBlast',
          from: 8,
          to: 29,
          life: 0.5,
          angle: x * 5,
          add: 0.35,
        })
        effects.spawn({
          x,
          y: 0.12,
          z,
          w: size * 0.55,
          grow: 1,
          tile: 'rings',
          frame: 0,
          flat: true,
          life: 0.22,
          color: 0xffb15c,
          alpha: 0.8 * glare,
        })
        shake = Math.max(shake, 0.12)
        break
      }
      case 'death': {
        const large = e.kind === 'boss' ? 9 : e.kind === 'elite' ? 5.5 : 2.3
        effects.spawn({
          x,
          y: lift,
          z,
          w: large,
          tile: 'blueBlast',
          from: 2,
          to: 26,
          life: large > 3 ? 0.9 : 0.42,
          angle: x * 3,
          add: 0.25,
        })
        if (large > 3) {
          for (let i = 0; i < 6; i++) {
            const a = (i * Math.PI) / 3
            effects.spawn({
              x: x + Math.sin(a) * large * 0.25,
              y: lift + (i % 3) * 0.5,
              z: z + Math.cos(a) * large * 0.25,
              w: large * 0.55,
              tile: i % 2 ? 'fireBlast' : 'blueBlast',
              from: i % 2 ? 8 : 2,
              to: i % 2 ? 29 : 26,
              life: 0.7 + i * 0.12,
              angle: i,
              add: 0.3,
            })
          }
          effects.spawn({
            x,
            y: 0.15,
            z,
            w: large * 0.7,
            grow: 1.6,
            tile: 'volt',
            from: 0,
            to: 8,
            flat: true,
            life: 0.6,
            color: 0x9be8ff,
          })
          shake = Math.max(shake, e.kind === 'boss' ? 0.7 : 0.35)
        }
        break
      }
      case 'shock': {
        const size = (e.size ?? 5) * 2
        effects.spawn({
          x,
          y: 0.35,
          z,
          w: size * 0.5,
          grow: 1.15,
          tile: 'shock',
          from: 0,
          to: 8,
          flat: true,
          life: 0.42,
          color: 0x8fdcff,
        })
        effects.spawn({
          x,
          y: 0.2,
          z,
          w: size * 0.45,
          grow: 1.2,
          shape: 'ring',
          flat: true,
          life: 0.34,
          color: 0x4fb8ff,
          alpha: 0.75 * glare,
        })
        shake = Math.max(shake, 0.16)
        break
      }
      case 'thunder':
        for (let i = 0; i < 2; i++)
          effects.spawn({
            x: x + (i - 0.5) * 0.3,
            y: 3.1,
            z,
            w: 2.7,
            h: 6.4,
            tile: 'volt',
            from: 9 + i,
            to: 17 + i,
            life: 0.3,
            color: i ? 0xffffff : 0x7fd2ff,
            alpha: glare,
          })
        effects.spawn({
          x,
          y: 0.14,
          z,
          w: 3.6,
          tile: 'arcs',
          from: 16,
          to: 22,
          flat: true,
          life: 0.3,
          color: 0xa9e6ff,
          alpha: glare,
        })
        break
      case 'launch':
        effects.spawn({
          x,
          y: 1.1,
          z,
          w: 1.8,
          tile: 'dust',
          from: 0,
          to: 3,
          life: 0.4,
          grow: 0.5,
          add: 0,
          alpha: 0.6,
        })
        break
      case 'hostile':
        effects.spawn({
          x,
          y: lift,
          z,
          w: e.kind === 'crawler' ? 1.4 : 4,
          tile: 'arcs',
          from: 16,
          to: 22,
          life: 0.24,
          color: 0xff6a3a,
        })
        break
      case 'hurt':
        effects.spawn({
          x: h.x,
          y: 0.8,
          z: h.z,
          w: 2,
          tile: 'redSlash',
          from: 12,
          to: 22,
          life: 0.3,
          angle: s.tick,
        })
        if (e.slot === undefined || e.slot === localSlot) shake = Math.max(shake, 0.26)
        break
      case 'down':
        effects.spawn({
          x: h.x,
          y: 0.2,
          z: h.z,
          w: 3.4,
          grow: 1.2,
          shape: 'ring',
          flat: true,
          life: 0.55,
          color: 0xff455a,
          alpha: 0.85 * glare,
        })
        if (e.slot === localSlot) shake = Math.max(shake, 0.5)
        break
      case 'revive':
        effects.spawn({
          x: h.x,
          y: 0.2,
          z: h.z,
          w: 3.6,
          grow: 1.6,
          tile: 'rings',
          from: 0,
          to: 5,
          flat: true,
          life: 0.65,
          color: 0x5ceeff,
        })
        break
      case 'gem':
        effects.spawn({
          x: h.x,
          y: 0.9,
          z: h.z,
          vy: 1.1,
          w: 0.75,
          tile: 'glass',
          frame: 8,
          life: 0.18,
          color: e.size ? 0xff7fa9 : 0x8ff3ff,
          alpha: 0.6,
        })
        break
      case 'levelup':
        effects.spawn({
          x,
          y: 0.16,
          z,
          w: 2.2,
          grow: 2.3,
          tile: 'rings',
          from: 0,
          to: 5,
          flat: true,
          life: 0.7,
          color: 0xffdf66,
        })
        for (let i = 0; i < 9; i++) {
          const a = (i * Math.PI * 2) / 9
          effects.spawn({
            x: x + Math.sin(a) * 0.9,
            y: 0.3,
            z: z + Math.cos(a) * 0.9,
            vy: 2.2 + (i % 3),
            w: 0.7,
            tile: 'glass',
            frame: 8,
            life: 0.75,
            color: 0xffe37a,
          })
        }
        break
      case 'elite':
      case 'boss':
        effects.spawn({
          x,
          y: 0.2,
          z,
          w: 4,
          grow: 1.6,
          tile: 'shock',
          from: 0,
          to: 8,
          flat: true,
          life: 0.8,
          color: 0xff5b45,
        })
        shake = Math.max(shake, e.type === 'boss' ? 0.8 : 0.35)
        break
      case 'slam':
        effects.spawn({
          x,
          y: 1.1,
          z,
          w: bossMoves.slamRadius * 2.1,
          tile: 'fireBlast',
          from: 8,
          to: 32,
          life: 0.65,
          add: 0.35,
        })
        effects.spawn({
          x,
          y: 0.2,
          z,
          w: bossMoves.slamRadius,
          grow: 1.2,
          tile: 'arcs',
          from: 9,
          to: 15,
          flat: true,
          life: 0.45,
          color: 0xffa060,
          alpha: glare,
        })
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4
          effects.spawn({
            x: x + Math.sin(a) * 2.4,
            y: 0.6,
            z: z + Math.cos(a) * 2.4,
            vx: Math.sin(a) * 4,
            vz: Math.cos(a) * 4,
            w: 2,
            grow: 0.7,
            tile: 'dust',
            from: 0,
            to: 3,
            life: 0.7,
            add: 0,
            color: 0xc9bda8,
            alpha: 0.7,
          })
        }
        shake = Math.max(shake, 0.75)
        break
      case 'dash':
        shake = Math.max(shake, 0.4)
        break
    }
  }

  function pose(dt: number, lead: number) {
    for (let i = 0; i < s.heroes.length; i++) {
      const h = s.heroes[i]
      const a = actors[i]
      const st = animState[i]
      if (!a || !st) continue
      const speed = Math.hypot(h.vx, h.vz)
      const age = (s.tick - h.firedAt) / 60 + lead
      const primaryLevel = Math.max(1, weaponLevel(s, 'primary', h.slot))
      const hold = Math.max(0.55, primaryStats(h.fire, primaryLevel).interval + 0.16)
      const active = !h.downed && (s.phase === 'live' || s.phase === 'levelup')
      const firing = active && age < hold
      const moving = !h.downed && speed > 0.9
      let wanted = st.yaw
      if (firing) wanted = Math.atan2(h.aimX, h.aimZ)
      else if (moving) wanted = Math.atan2(h.vx, h.vz)
      const delta = Math.atan2(Math.sin(wanted - st.yaw), Math.cos(wanted - st.yaw))
      st.yaw += delta * (1 - Math.exp(-dt * 16))
      if (s.phase === 'lost' || h.downed) setPosture(i, 'death')
      else if (s.phase === 'won') setPosture(i, 'talk_2')
      else if (moving) setPosture(i, 'run')
      else setPosture(i, firing ? 'shot' : 'idle')
      // Fire over the shoulder while retreating: the run cycle plays backwards under the aimed torso.
      const retreat = moving && firing && Math.cos(Math.atan2(h.vx, h.vz) - st.yaw) < -0.3
      a.setTimeScale(
        st.posture !== 'run' || clock - st.changed < 0.2
          ? 1
          : (retreat ? -1 : 1) * Math.max(0.7, speed / 5),
      )
      a.root.position.set(h.x + h.vx * lead, 0, h.z + h.vz * lead)
      a.root.rotation.y = st.yaw
      // Layer upper-body shot over continuous running legs, keeping head aligned with aim.
      const runningShot = moving && active ? age : Infinity
      a.update(dt, runningShot, firing ? 0 : undefined, undefined, undefined, hold)
    }
  }

  function shadows(lead: number) {
    const dark = { flat: true, shape: 'disc', color: 0x05080d, add: 0 } as const
    for (const a of actors)
      effects.draw({
        ...dark,
        x: a.root.position.x,
        y: 0.05,
        z: a.root.position.z,
        w: 1.5,
        alpha: 0.55,
      })
    for (const e of s.enemies)
      if (sees(e.x, e.z, 2))
        effects.draw({
          ...dark,
          x: e.x + (e.vx + e.px) * lead,
          y: 0.05,
          z: e.z + (e.vz + e.pz) * lead,
          w: enemyStats[e.kind].radius * 3.1,
          alpha: enemyStats[e.kind].flies ? 0.36 : 0.52,
        })
  }
  function telegraphs() {
    for (let i = 0; i < s.heroes.length; i++) {
      const h = s.heroes[i]
      const a = actors[i]
      if (!a) continue
      if (h.downed && s.heroes.length > 1) {
        effects.draw({
          x: a.root.position.x,
          y: 0.12,
          z: a.root.position.z,
          w: reviveRadius * 2,
          shape: 'warning',
          flat: true,
          t: h.reviveProgress,
          color: h.reviveProgress > 0 ? 0x5ceeff : 0xffda43,
          alpha: 0.85,
          add: 0.35,
        })
        continue
      }
      const level = weaponLevel(s, 'aura', h.slot)
      if (level)
        effects.draw({
          x: a.root.position.x,
          y: 0.1,
          z: a.root.position.z,
          w: secondary.aura(level).radius * 2,
          shape: 'field',
          flat: true,
          t: clock,
          color: 0x63ffd0,
          alpha: 0.75,
        })
    }
    for (const { move, x, z } of s.enemies) {
      if (!move || move.done || s.tick > move.at) continue
      const t = 1 - (move.at - s.tick) / bossMoves.windup
      if (move.type === 'slam')
        effects.draw({
          x: move.x,
          y: 0.12,
          z: move.z,
          w: bossMoves.slamRadius * 2,
          shape: 'warning',
          flat: true,
          t,
          color: 0xff3b2e,
          alpha: 0.85,
          add: 0.3,
        })
      else
        effects.draw({
          x: (x + move.x) / 2,
          y: 0.12,
          z: (z + move.z) / 2,
          w: Math.hypot(move.x - x, move.z - z),
          h: bossMoves.dashWidth * 1.4,
          angle: Math.atan2(move.x - x, move.z - z),
          shape: 'lane',
          flat: true,
          t,
          color: 0xff3b2e,
          alpha: 0.85,
          add: 0.3,
        })
    }
  }
  function projectiles(lead: number) {
    for (const shot of s.shots) {
      const owner = s.heroes[shot.owner] ?? localHero()
      const oStyle = styles[owner.fire]
      const x = shot.x + shot.vx * lead,
        z = shot.z + shot.vz * lead,
        angle = Math.atan2(shot.vx, shot.vz)
      if (shot.kind === 'wave') {
        effects.draw({
          x: x - Math.sin(angle) * 1.4,
          y: chest,
          z: z - Math.cos(angle) * 1.4,
          w: 3.4,
          shape: 'crescent',
          flat: true,
          t: 0.54,
          angle,
          color: bladeColor(owner.character),
          alpha: Math.min(1, shot.life * 5),
          add: 0.7,
        })
        continue
      }
      const missile = shot.kind === 'missile'
      effects.draw({
        x,
        y: missile ? 1.15 : chest,
        z,
        w: missile ? 1.35 : oStyle.length,
        h: missile ? 0.62 : oStyle.width,
        tile: missile || owner.fire === 'SR' ? 'volt' : 'embers',
        frame: missile || owner.fire === 'SR' ? 23 : oStyle.frame,
        flat: true,
        angle,
      })
      if ((missile || shot.kind === 'rocket') && s.tick % 3 === shot.id % 3)
        effects.spawn({
          x,
          y: missile ? 1.1 : chest,
          z,
          w: 0.5,
          grow: 0.9,
          tile: 'glass',
          frame: 0,
          life: 0.32,
          color: missile ? 0x9bd8ff : 0xffc59b,
          alpha: 0.4,
          add: 0.4,
        })
    }
    for (const shot of s.hostile) {
      const x = shot.x + shot.vx * lead,
        z = shot.z + shot.vz * lead
      // Covering halo first, so enemy fire stays legible over bright explosions.
      effects.draw({ x, y: 0.65, z, w: 0.95, shape: 'disc', color: 0x7a0d1c, alpha: 0.85, add: 0 })
      effects.draw({ x, y: 0.65, z, w: 1.25, tile: 'embers', frame: 9, angle: clock * 5, alpha: 1 })
    }
  }
  function props(lead: number) {
    let n = 0
    for (const gem of s.gems) {
      if (n >= 200 || !sees(gem.x, gem.z, 1)) continue
      const size = gem.heal ? 1.5 : gem.value >= 6 ? 1.6 : gem.value >= 2 ? 1.2 : 1
      const color = gem.heal
        ? 0xff4f86
        : gem.value >= 6
          ? 0xffc83d
          : gem.value >= 2
            ? 0x52e08a
            : 0x35b8ff
      const y = 0.42 + Math.sin(clock * 3 + gem.id) * 0.08
      matrix.compose(
        at.set(gem.x, y, gem.z),
        spin.setFromEuler(turn.set(0, clock * 2 + gem.id, 0)),
        scale.set(size * 0.8, size * 1.25, size * 0.8),
      )
      gems.setMatrixAt(n, matrix)
      gems.setColorAt(n, tone.setHex(color))
      n++
      effects.draw({ x: gem.x, y, z: gem.z, w: size * 1.15, tile: 'glass', frame: 0, color, alpha: 0.5 })
    }
    gems.count = n
    gems.instanceMatrix.needsUpdate = true
    if (gems.instanceColor) gems.instanceColor.needsUpdate = true
    let sc = 0
    for (let hi = 0; hi < s.heroes.length; hi++) {
      const h = s.heroes[hi]
      const a = actors[hi]
      if (!a || h.downed) continue
      const level = weaponLevel(s, 'slippers', h.slot)
      if (!level) continue
      const stats = secondary.slippers(level)
      for (let i = 0; i < stats.count && sc < 32; i++) {
        const ang = slipperAngle(s, level, i) + stats.turn * lead
        const x = a.root.position.x + Math.sin(ang) * stats.radius,
          z = a.root.position.z + Math.cos(ang) * stats.radius
        if (!sees(x, z, 2)) continue
        slippers.setAt(sc++, x, 0.75, z, ang)
        effects.draw({ x, y: 0.75, z, w: 1.7, tile: 'glass', frame: 0, color: 0x59c8ff, alpha: 0.55 })
        for (let k = 1; k < 5; k++)
          effects.draw({
            x: a.root.position.x + Math.sin(ang - k * 0.11) * stats.radius,
            y: 0.72,
            z: a.root.position.z + Math.cos(ang - k * 0.11) * stats.radius,
            w: 0.75 - k * 0.1,
            tile: 'glass',
            frame: 0,
            color: 0x9fe8ff,
            alpha: 0.42 - k * 0.08,
          })
      }
    }
    slippers.setCount(sc)
    slippers.commit()
  }
  function follow(dt: number) {
    let target = localHero()
    let targetActor = actor
    if (target.downed && target.reviveProgress === 0 && s.heroes.length > 1) {
      let bestDist = Infinity
      let bestIdx = -1
      for (let i = 0; i < s.heroes.length; i++) {
        const cand = s.heroes[i]
        if (cand.downed) continue
        const d = Math.hypot(cand.x - target.x, cand.z - target.z)
        if (d < bestDist) {
          bestDist = d
          bestIdx = i
        }
      }
      if (bestIdx >= 0 && bestDist > 12) {
        target = s.heroes[bestIdx]
        targetActor = actors[bestIdx] ?? actor
      }
    }
    // Look a little ahead of travel so threats in front get more screen.
    at.set(target.x + target.vx * 0.32, 0, target.z + target.vz * 0.32)
    focus.lerp(at, 1 - Math.exp(-dt * 5.5))
    if (dt > 0) userZoom += (targetZoom - userZoom) * (1 - Math.exp(-dt * 10))
    else userZoom = targetZoom
    shake *= Math.exp(-dt * 7)
    const push = p.shake && p.motion ? shake * 0.45 : 0
    const back = distance * zoom * userZoom
    camera.position.set(
      focus.x + Math.sin(clock * 71) * push,
      Math.sin(pitch) * back + Math.sin(clock * 83) * push * 0.6,
      focus.z + Math.cos(pitch) * back + Math.sin(clock * 97) * push,
    )
    camera.rotation.set(-pitch, 0, 0)
    camera.updateMatrixWorld()
    city.cut.hero.value.copy(targetActor.root.position)
    city.follow(focus.x, focus.z)
  }
  return {
    scene,
    city,
    resize,
    event,
    actor,
    setZoom,
    getZoom: () => targetZoom,
    textures: () => city.textureProfile(),
    setGraphics(next: Look) {
      p = next
      city.setGraphics(next)
      glare = next.reducedFlashes ? 0.35 : 1
      pack.setGraphics(glare, next.brightness)
    },
    /** `lead` is unspent simulation time in seconds. */
    draw(renderer: T.WebGLRenderer, dt: number, lead: number) {
      clock += dt
      hits = 0
      pose(dt, lead)
      follow(dt)
      pack.update(s.enemies, s.tick, lead, sees)
      effects.begin()
      shadows(lead)
      telegraphs()
      projectiles(lead)
      props(lead)
      effects.end(dt)
      renderer.render(scene, camera)
    },
    dispose,
  }
}
export type SurvivalView = Awaited<ReturnType<typeof createSurvivalView>>
