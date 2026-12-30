import { PerspectiveCamera } from 'three'
import type { Stage } from '../../../../packages/engine/stage'
import type { SurvivalView } from '../../../../packages/engine/survival/view'
import {
  chooseUpgrade,
  type Enemy,
  type Survival,
  stepSurvival,
  weaponLevel,
} from '../../../../packages/simulation/survival'
import {
  type EnemyKind,
  type PassiveId,
  survivalRules,
  type WeaponId,
} from '../../../../packages/simulation/survival-data'
import { clearance, survivalMap } from '../../../../packages/simulation/survival-map'
import type { Point } from '../../../../packages/simulation/types'

/** Development hook for tools/survival/shots.mjs. Never part of a production bundle. */
export function attachSurvivalDebug(s: Survival, view: SurvivalView, stage: Stage, events: () => void) {
  const api = {
    s,
    view,
    /** Step quickly with a circling survivor, choosing the first card at each level. */
    run(seconds: number, options: { immortal?: boolean; stopAtLevel?: boolean } = {}) {
      for (let i = 0; i < seconds * 60; i++) {
        if (s.phase === 'levelup') {
          if (options.stopAtLevel) return
          chooseUpgrade(s, 0)
        }
        if (s.phase !== 'live') return
        if (options.immortal) s.hero.hp = s.hero.maxHp
        stepSurvival(s, { x: Math.cos(s.tick / 70), z: Math.sin(s.tick / 70) })
        // Only the last moments still have visible effects.
        if (i > seconds * 60 - 20) {
          events()
          view.draw(stage.renderer, 1 / 60, 0)
        }
      }
    },
    /** Jump to a minute with an empty street and a repeatable crowd. */
    at(seconds: number, seed = 7) {
      s.seed = seed
      s.nextId = 1
      s.shots = []
      s.hostile = []
      s.gems = []
      s.tick = Math.round(seconds * 60)
      s.spawnAt = s.tick
      s.enemies = []
      for (const w of s.weapons) w.readyAt = s.tick
      s.hero.hurtAt = s.hero.firedAt = -999
    },
    equip(
      weapons: Partial<Record<WeaponId, number>>,
      passives: Partial<Record<PassiveId, number>> = {},
    ) {
      for (const [id, level] of Object.entries(weapons) as [WeaponId, number][])
        if (weaponLevel(s, id)) s.weapons.find((w) => w.id === id)!.level = level
        else s.weapons.push({ id, level, readyAt: s.tick })
      s.passives = Object.entries(passives).map(([id, level]) => ({ id: id as PassiveId, level }))
    },
    place(p: Point) {
      s.hero.x = p.x
      s.hero.z = p.z
      s.hero.vx = s.hero.vz = 0
      // Let the camera settle on the new street.
      for (let i = 0; i < 4; i++) view.draw(stage.renderer, 1, 0)
    },
    /** Keep the clock running through staged fights. */
    hold() {
      s.xpNext = Infinity
    },
    /** Photograph the live scene from any camera without the cutaway. */
    photo(from: number[], to: number[], fov = 40, haze = false) {
      stage.match = () => {}
      const camera = new PerspectiveCamera(fov, innerWidth / innerHeight, 1, 900)
      camera.position.set(from[0], from[1], from[2])
      camera.lookAt(to[0], to[1], to[2])
      const { fog } = view.scene
      if (!haze) view.scene.fog = null
      view.city.cut.hero.value.set(0, 0, 9999)
      stage.renderer.render(view.scene, camera)
      view.scene.fog = fog
      const { render } = stage.renderer.info
      return { calls: render.calls, triangles: render.triangles }
    },
    /** Worst view on the map: a full horde of the heaviest small rapture, elites and the boss. */
    sweep(step: number, part = 0, parts = 1) {
      stage.match = () => {}
      // Counts do not depend on pixels, so draw few of them.
      stage.renderer.setPixelRatio(1)
      stage.renderer.setSize(84, 39, false)
      this.equip({ slippers: 6, aura: 6 })
      const crowd = (kind: EnemyKind, id: number) =>
        ({
          id,
          kind,
          vx: 1,
          vz: 0,
          px: 0,
          pz: 0,
          yaw: id,
          hp: 1,
          maxHp: 1,
          hitAt: 0,
          attackUntil: 0,
        }) as Enemy
      s.enemies = Array.from({ length: survivalRules.maxEnemies }, (_, i) => crowd('strider', i))
      s.enemies.push(crowd('elite', 900), crowd('elite', 901), crowd('boss', 902))
      const worst = { spots: 0, calls: 0, callsAt: '', triangles: 0, trianglesAt: '' }
      let spot = 0
      for (let x = survivalMap.left; x < survivalMap.right; x += step)
        for (let z = survivalMap.top; z < survivalMap.bottom; z += step) {
          if (clearance(x, z) < 0.5 || spot++ % parts !== part) continue
          for (const [i, e] of s.enemies.entries()) {
            e.x = x + ((i % 15) - 7) * 1.4
            e.z = z + (Math.floor(i / 15) - 5) * 1.3
          }
          s.hero.x = x
          s.hero.z = z
          view.draw(stage.renderer, 1, 0)
          const { calls, triangles } = stage.renderer.info.render
          worst.spots++
          if (calls > worst.calls)
            Object.assign(worst, { calls, callsAt: Math.round(x) + ',' + Math.round(z) })
          if (triangles > worst.triangles)
            Object.assign(worst, { triangles, trianglesAt: Math.round(x) + ',' + Math.round(z) })
        }
      return { ...worst, textures: view.textures() }
    },
    draw() {
      const { render } = stage.renderer.info
      view.draw(stage.renderer, 0, 0)
      return { calls: render.calls, triangles: render.triangles, textures: view.textures() }
    },
  }
  Object.assign(window, { survival: api })
}
