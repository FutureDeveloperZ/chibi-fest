import type { Profile } from '../progression'
import type { Input } from '../simulation/types'
import { createRig, type Rig } from './rigs'

/** One lifetime per match. No global input listeners survive dispose. */
export class Controls {
  keys = new Set<string>()
  mouse = false
  ads = false
  touchAds = false
  touchCrouch = false
  touchSprint = false
  autoSprint = false
  x = 0
  z = 0
  ax = 0
  az = 0
  pad = false
  active = false
  map = false
  cycle = 0
  readonly rig: Rig
  private lastRead = 0
  private scope = new AbortController()
  private lockWanted = false
  private locked = false
  private settle = false
  private unlockAt = 0
  private touchId = -1
  private lastX = 0
  private lastY = 0
  private padStart = false
  private padMap = false
  constructor(
    public p: Profile,
    private canvas: HTMLCanvasElement,
    private pause: () => void,
  ) {
    this.rig = createRig(p.mode, p)
    const signal = this.scope.signal
    window.addEventListener(
      'keydown',
      (e) => {
        if (!e.repeat) {
          if (e.code === 'Escape') {
            if (this.map) this.toggleMap()
            else if (performance.now() - this.unlockAt > 250) pause()
          } else if (e.code === 'KeyM') this.toggleMap()
          else if (e.code === p.bindings.swap) this.cycle = -1
          else if (e.code === p.bindings.interact) this.cycle = 1
        }
        this.keys.add(e.code)
      },
      { signal },
    )
    window.addEventListener('keyup', (e) => this.keys.delete(e.code), { signal })
    window.addEventListener(
      'blur',
      () => {
        this.clear()
        if (this.active) pause()
      },
      { signal },
    )
    document.addEventListener(
      'pointerlockchange',
      () => {
        const was = this.locked
        this.locked = document.pointerLockElement === canvas
        if (!was && this.locked) this.settle = true
        if (this.locked && !this.lockWanted) document.exitPointerLock()
        if (was && !this.locked && this.lockWanted && this.active && !this.map) {
          this.unlockAt = performance.now()
          pause()
        }
      },
      { signal },
    )
    canvas.addEventListener('contextmenu', (e) => e.preventDefault(), { signal })
    canvas.addEventListener(
      'pointerdown',
      (e) => {
        if (!this.active || this.map) return
        if (e.pointerType === 'touch') {
          if (this.rig.fp && this.touchId < 0) {
            this.touchId = e.pointerId
            this.lastX = e.clientX
            this.lastY = e.clientY
            canvas.setPointerCapture(e.pointerId)
          }
          return
        }
        if (e.button === 0) {
          this.mouse = true
          this.cycle = 1
        }
        if (e.button === 2) this.ads = true
        this.lock()
      },
      { signal },
    )
    window.addEventListener(
      'mousedown',
      (e) => {
        if (this.active && !this.map && this.locked) {
          if (e.button === 0) this.mouse = true
          if (e.button === 2) this.ads = true
        }
      },
      { signal },
    )
    window.addEventListener(
      'mouseup',
      (e) => {
        if (e.button === 0) this.mouse = false
        if (e.button === 2) this.ads = false
      },
      { signal },
    )
    canvas.addEventListener(
      'lostpointercapture',
      (e) => {
        if (e.pointerId === this.touchId) this.touchId = -1
      },
      { signal },
    )
    window.addEventListener(
      'pointermove',
      (e) => {
        if (!this.active || this.map) return
        if (e.pointerType === 'touch') {
          if (this.touchId === e.pointerId) {
            this.lookTouch(e.clientX - this.lastX, e.clientY - this.lastY)
            this.lastX = e.clientX
            this.lastY = e.clientY
          }
          return
        }
        if (this.rig.fp) {
          if (this.settle) {
            this.settle = false
            return
          }
          if (this.locked || (e.target === canvas && this.mouse))
            this.rig.look(e.movementX * 0.0026, e.movementY * 0.0026, this.ads)
        } else {
          this.ax = e.clientX - innerWidth / 2
          this.az = (e.clientY - innerHeight * 0.48) * 1.22
        }
      },
      { signal },
    )
  }
  lock() {
    if (!this.rig.fp || this.map || document.pointerLockElement || !matchMedia('(pointer:fine)').matches)
      return
    this.lockWanted = true
    void this.canvas.requestPointerLock?.()?.catch(() => {
      this.lockWanted = false
    })
  }
  toggleMap() {
    if (!this.active) return
    this.map = !this.map
    this.clear()
    if (!this.map) this.lock()
  }
  lookTouch(dx: number, dy: number) {
    if (!this.active || this.map || !this.rig.fp) return
    const speed = Math.hypot(dx, dy)
    const boost = 1 + Math.min(0.85, speed * 0.018)
    const scale = 0.0052 * boost
    const aiming = this.ads || this.keys.has('ads') || this.touchAds
    this.rig.look(dx * scale, dy * scale, aiming)
  }
  toggleTouchAds() {
    this.touchAds = !this.touchAds
  }
  toggleTouchCrouch() {
    this.touchCrouch = !this.touchCrouch
    if (this.touchCrouch) {
      this.autoSprint = false
      this.touchSprint = false
    }
  }
  setAutoSprint(on: boolean) {
    this.autoSprint = on
    if (on) this.touchCrouch = false
  }
  clear() {
    this.keys.clear()
    this.mouse = this.ads = this.touchAds = this.touchCrouch = this.touchSprint = this.autoSprint = false
    this.x = this.z = this.ax = this.az = 0
    this.cycle = 0
    this.touchId = -1
    this.lockWanted = false
    if (document.pointerLockElement === this.canvas) document.exitPointerLock()
  }
  dispose() {
    this.active = false
    this.scope.abort()
    this.clear()
  }
  poll() {
    const g = navigator.getGamepads?.().find(Boolean)
    const start = !!g?.buttons[9]?.pressed,
      map = !!g?.buttons[8]?.pressed
    if (start && !this.padStart) this.pause()
    if (map && !this.padMap) this.toggleMap()
    this.padStart = start
    this.padMap = map
  }
  read(): Input {
    const b = this.p.bindings,
      g = navigator.getGamepads?.().find(Boolean)
    const key = (k: keyof typeof b) => this.keys.has(b[k])
    const press = (n: number) => !!g?.buttons[n]?.pressed
    const axis = (n: number) => {
      const v = g?.axes[n] ?? 0
      return Math.abs(v) < 0.16 ? 0 : v
    }
    const stick = !!(axis(2) || axis(3))
    this.pad = !!g
    if (this.map || !this.active) return this.rig.command({ x: 0, z: 0, aimX: 0, aimZ: 0 })
    if (this.autoSprint && this.z > 0.25) this.autoSprint = false
    const x =
      axis(0) ||
      this.x ||
      Number(key('right') || this.keys.has('ArrowRight')) -
        Number(key('left') || this.keys.has('ArrowLeft'))
    const z =
      axis(1) ||
      this.z ||
      (this.autoSprint && !this.x ? -1 : 0) ||
      Number(key('down') || this.keys.has('ArrowDown')) - Number(key('up') || this.keys.has('ArrowUp'))
    const ax = stick ? axis(2) : this.ax,
      az = stick ? axis(3) : this.az
    const d = Math.max(0.001, Math.hypot(ax, az))
    const sprinting =
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight') ||
      press(10) ||
      this.touchSprint ||
      this.autoSprint
    if (sprinting && this.touchCrouch) this.touchCrouch = false
    const value: Input = {
      x,
      z,
      aimX: ax / d,
      aimZ: az / d,
      ads: this.ads || press(6) || this.keys.has('ads') || this.touchAds,
      walk: key('walk'),
      crouch: key('crouch') || press(11) || this.touchCrouch,
      fire: this.mouse || press(7) || this.keys.has('fire') || this.keys.has('fire-left'),
      dash: key('dash') || sprinting || press(0),
      skill: key('skill') || press(3),
      bash: key('bash') || press(13),
      grenade: key('grenade') || press(4),
      reload: key('reload') || press(2),
      interact: key('interact') || press(1),
      swap: key('swap') || press(5),
    }
    const now = performance.now(),
      dt = Math.min(0.05, (now - this.lastRead) / 1000)
    this.lastRead = now
    this.rig.look(ax * dt * 3.8, az * dt * 2.6, !!value.ads)
    return this.rig.command(value)
  }
}
