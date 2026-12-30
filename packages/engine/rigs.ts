import * as T from 'three'
import type { Profile } from '../progression'
import { rescue } from '../simulation/revive'
import type { Input, Mode, Player } from '../simulation/types'
import { resolveWeaponVariant } from '../viewmodel/catalog'
import { relative } from './perspective'

export interface Rig {
  readonly fp: boolean
  yaw: number
  pitch: number
  look(dx: number, dy: number): void
  command(value: Input): Input
  place(camera: T.PerspectiveCamera, p: Player, dt: number, shake: number, watching: boolean): void
}

export class FirstPersonRig implements Rig {
  readonly fp = true
  yaw = Math.PI / 2
  pitch = 0
  private gait = 0
  private aim = 0
  private zoom = 1
  private sprint = 0
  private initial = true
  private crouch = 0
  private stride = 0
  constructor(private prefs: Profile) {}
  look(dx: number, dy: number) {
    // Slow with the live magnification so a target crosses the lens at the same pace at any zoom.
    // Reads the optic, not the button: holding aim through a reload keeps hipfire speed.
    const k = this.prefs.sensitivity * T.MathUtils.lerp(1, Math.min(1, 1.1 / this.zoom), this.aim)
    this.yaw += dx * k
    this.pitch = T.MathUtils.clamp(this.pitch + (this.prefs.invert ? dy : -dy) * k, -1.4, 1.4)
  }
  command(value: Input) {
    return { ...relative(value, this.yaw), pitch: this.pitch }
  }
  place(c: T.PerspectiveCamera, p: Player, dt: number, shake: number, watching: boolean) {
    const yaw = watching ? Math.atan2(p.aimX, -p.aimZ) : this.yaw
    const pitch = watching ? p.pitch : this.pitch
    this.aim = T.MathUtils.damp(this.aim, p.ads ? 1 : 0, 19, dt)
    this.sprint = T.MathUtils.damp(this.sprint, p.sprinting && !p.ads ? 1 : 0, 12, dt)
    const speed = Math.min(1, Math.hypot(p.vx, p.vz) / 5.6)
    this.stride = T.MathUtils.damp(this.stride, speed, 19, dt)
    this.gait += dt * this.stride * (p.sprinting ? 15 : 10)
    const motion = this.prefs.motion && this.prefs.bob
    const bob =
      motion && !p.jumpHeight
        ? Math.sin(this.gait) * (0.021 + 0.012 * this.sprint) * this.stride * (1 - this.aim)
        : 0
    const target = p.crouching ? 0.48 : 0
    this.crouch =
      this.initial || !this.prefs.motion ? target : T.MathUtils.damp(this.crouch, target, 26, dt)
    this.initial = false
    const eye = p.deck + p.jumpHeight + (p.downed ? rescue.eye : 1.42 - this.crouch)
    c.position.set(p.x, eye + bob, p.z)
    c.rotation.set(pitch, -yaw, shake * 0.045, 'YXZ')
    // True optical magnification: the catalog zoom divides the hipfire view tangent.
    // Field.draw rebuilds the projection matrix after every place call.
    if (p.ads) this.zoom = Math.max(1, resolveWeaponVariant(p.weapon, this.prefs.weaponSkins).zoom)
    const tangent = Math.tan((this.prefs.fov * Math.PI) / 360)
    const zoomedFov = (Math.atan(tangent / this.zoom) * 360) / Math.PI
    c.fov =
      this.prefs.fov +
      (zoomedFov - this.prefs.fov) * this.aim +
      (this.prefs.motion ? 7 * this.sprint * (1 - this.aim) : 0)
  }
}

export function createRig(_mode: Mode, p: Profile): Rig {
  return new FirstPersonRig(p)
}
