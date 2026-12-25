import type { Profile } from '../progression'
import type { Input } from '../simulation/types'
import {
  applyRadialDeadzone,
  type GamepadFamily,
  hasGamepadInput,
  type InputDevice,
  PAD_BUTTON,
  pickActiveGamepad,
  readTrigger,
  resolveGamepadFamily,
} from './gamepad'
import { createRig, type Rig } from './rigs'

export type ControlsHooks = {
  onEmote?: () => void
  onDisconnect?: () => void
  onDeviceChange?: (device: InputDevice, family: GamepadFamily) => void
}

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
  padId = ''
  padFamily: GamepadFamily = 'xbox'
  inputMode: InputDevice = 'kbm'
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
  private padEmote = false
  private padEast = false
  private padLb = false
  private padRb = false
  private padSprint = false
  private padSprintBtn = false
  private padCrouch = false
  private padCrouchBtn = false
  private hooks: ControlsHooks

  constructor(
    public p: Profile,
    private canvas: HTMLCanvasElement,
    private pause: () => void,
    hooks: ControlsHooks = {},
  ) {
    this.hooks = hooks
    this.rig = createRig(p.mode, p)
    const initialPad = pickActiveGamepad()
    if (initialPad) {
      this.pad = true
      this.padId = initialPad.id
      this.padFamily = resolveGamepadFamily(p.gamepadPrompts, initialPad.id)
      this.inputMode = 'gamepad'
    }
    const signal = this.scope.signal
    window.addEventListener(
      'gamepadconnected',
      (e) => {
        const gp = (e as GamepadEvent).gamepad
        if (!gp) return
        this.pad = true
        this.padId = gp.id
        this.padFamily = resolveGamepadFamily(this.p.gamepadPrompts, gp.id)
        this.setDevice('gamepad')
      },
      { signal },
    )
    window.addEventListener(
      'gamepaddisconnected',
      () => {
        const next = pickActiveGamepad()
        this.pad = !!next
        this.padId = next?.id ?? ''
        this.padFamily = resolveGamepadFamily(this.p.gamepadPrompts, this.padId)
        if (!next && this.inputMode === 'gamepad') {
          this.padSprint = false
          this.padCrouch = false
          this.setDevice('kbm')
          this.hooks.onDisconnect?.()
        }
      },
      { signal },
    )
    window.addEventListener(
      'keydown',
      (e) => {
        this.setDevice('kbm')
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
          this.setDevice('touch')
          if (this.rig.fp && this.touchId < 0) {
            this.touchId = e.pointerId
            this.lastX = e.clientX
            this.lastY = e.clientY
            canvas.setPointerCapture(e.pointerId)
          }
          return
        }
        this.setDevice('kbm')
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
          this.setDevice('kbm')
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
          this.setDevice('touch')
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
          if (this.locked || (e.target === canvas && this.mouse)) {
            this.setDevice('kbm')
            this.rig.look(e.movementX * 0.0026, e.movementY * 0.0026, this.ads)
          }
        } else {
          this.ax = e.clientX - innerWidth / 2
          this.az = (e.clientY - innerHeight * 0.48) * 1.22
        }
      },
      { signal },
    )
  }

  private setDevice(device: InputDevice) {
    if (this.inputMode === device) return
    this.inputMode = device
    this.hooks.onDeviceChange?.(device, this.padFamily)
  }

  private syncPadState(g: Gamepad | null) {
    const connected = !!g
    const nextId = g?.id ?? ''
    const nextFamily = resolveGamepadFamily(this.p.gamepadPrompts, nextId)
    const changed = connected !== this.pad || nextFamily !== this.padFamily
    this.pad = connected
    this.padId = nextId
    this.padFamily = nextFamily
    if (g && hasGamepadInput(g, Math.max(0.2, this.p.gamepadDeadzone + 0.05))) {
      this.setDevice('gamepad')
    } else if (changed) {
      this.hooks.onDeviceChange?.(this.inputMode, this.padFamily)
    }
  }

  lock() {
    if (
      !this.rig.fp ||
      this.map ||
      this.inputMode === 'gamepad' ||
      document.pointerLockElement ||
      (typeof matchMedia !== 'undefined' && !matchMedia('(pointer:fine)').matches)
    )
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
    this.setDevice('touch')
    const speed = Math.hypot(dx, dy)
    const boost = 1 + Math.min(0.85, speed * 0.018)
    const scale = 0.0052 * boost
    const aiming = this.ads || this.keys.has('ads') || this.touchAds
    this.rig.look(dx * scale, dy * scale, aiming)
  }
  toggleTouchAds() {
    this.setDevice('touch')
    this.touchAds = !this.touchAds
  }
  toggleTouchCrouch() {
    this.setDevice('touch')
    this.touchCrouch = !this.touchCrouch
    if (this.touchCrouch) {
      this.autoSprint = false
      this.touchSprint = false
    }
  }
  setAutoSprint(on: boolean) {
    this.setDevice('touch')
    this.autoSprint = on
    if (on) this.touchCrouch = false
  }
  clear() {
    this.keys.clear()
    this.mouse =
      this.ads =
      this.touchAds =
      this.touchCrouch =
      this.touchSprint =
      this.autoSprint =
      this.padSprint =
      this.padCrouch =
        false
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
    const g = pickActiveGamepad()
    this.syncPadState(g)
    const start = !!g?.buttons[PAD_BUTTON.menu]?.pressed
    const map = !!g?.buttons[PAD_BUTTON.view]?.pressed
    const emote = !!g?.buttons[PAD_BUTTON.dpadUp]?.pressed
    const east = !!g?.buttons[PAD_BUTTON.east]?.pressed
    const lb = !!g?.buttons[PAD_BUTTON.lb]?.pressed
    const rb = !!g?.buttons[PAD_BUTTON.rb]?.pressed

    if (start && !this.padStart) {
      if (this.map) this.toggleMap()
      else this.pause()
    }
    if (map && !this.padMap && this.active) this.toggleMap()
    if (east && !this.padEast && this.active && this.map) this.toggleMap()
    if (emote && !this.padEmote && this.active && !this.map) this.hooks.onEmote?.()
    if (this.active && !this.map) {
      if (lb && !this.padLb) this.cycle = -1
      if (rb && !this.padRb) this.cycle = 1
    }

    this.padStart = start
    this.padMap = map
    this.padEmote = emote
    this.padEast = east
    this.padLb = lb
    this.padRb = rb
  }
  read(aimSlowdown = 1): Input {
    const b = this.p.bindings
    const g = pickActiveGamepad()
    this.syncPadState(g)
    const key = (k: keyof typeof b) => this.keys.has(b[k])
    const press = (n: number) => !!g?.buttons[n]?.pressed
    const deadzone = this.p.gamepadDeadzone ?? 0.14
    const moveStick = applyRadialDeadzone(g?.axes[0] ?? 0, g?.axes[1] ?? 0, deadzone, 1.15)
    const lookStick = applyRadialDeadzone(g?.axes[2] ?? 0, g?.axes[3] ?? 0, deadzone, 1.75)

    if (this.map || !this.active) return this.rig.command({ x: 0, z: 0, aimX: 0, aimZ: 0 })
    if (this.autoSprint && this.z > 0.25) this.autoSprint = false

    const x =
      moveStick.x ||
      this.x ||
      Number(key('right') || this.keys.has('ArrowRight')) -
        Number(key('left') || this.keys.has('ArrowLeft'))
    const z =
      moveStick.y ||
      this.z ||
      (this.autoSprint && !this.x ? -1 : 0) ||
      Number(key('down') || this.keys.has('ArrowDown')) - Number(key('up') || this.keys.has('ArrowUp'))

    const tactical = this.p.gamepadLayout === 'tactical'
    const adsTrig = readTrigger(g?.buttons[PAD_BUTTON.lt])
    const fireTrig = readTrigger(g?.buttons[PAD_BUTTON.rt])
    const sprintBtn = press(PAD_BUTTON.l3)
    const crouchBtn = press(tactical ? PAD_BUTTON.dpadDown : PAD_BUTTON.r3)
    const bashBtn = press(tactical ? PAD_BUTTON.r3 : PAD_BUTTON.dpadDown)

    // L3 sprint toggle: click once while moving forward; cancels on neutral stick, ADS, fire, or reload
    if (sprintBtn && !this.padSprintBtn) {
      this.padSprint = !this.padSprint
      if (this.padSprint) this.padCrouch = false
    }
    this.padSprintBtn = sprintBtn
    if (this.padSprint && (moveStick.magnitude < 0.25 || moveStick.y > 0.25 || adsTrig || fireTrig)) {
      this.padSprint = false
    }

    // Crouch toggle on R3 (Default) or D-pad Down (Tactical)
    if (crouchBtn && !this.padCrouchBtn) {
      this.padCrouch = !this.padCrouch
      if (this.padCrouch) this.padSprint = false
    }
    this.padCrouchBtn = crouchBtn

    const sprinting =
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight') ||
      this.padSprint ||
      sprintBtn ||
      press(PAD_BUTTON.south) ||
      this.touchSprint ||
      this.autoSprint
    if (sprinting) {
      if (this.touchCrouch) this.touchCrouch = false
      if (this.padCrouch && !crouchBtn) this.padCrouch = false
    }

    const stickActive = lookStick.magnitude > 0
    const ax = stickActive ? lookStick.x : this.ax
    const az = stickActive ? lookStick.y : this.az
    const d = Math.max(0.001, Math.hypot(ax, az))

    const value: Input = {
      x,
      z,
      aimX: ax / d,
      aimZ: az / d,
      ads: this.ads || adsTrig || this.keys.has('ads') || this.touchAds,
      walk: key('walk'),
      crouch: key('crouch') || this.padCrouch || this.touchCrouch,
      fire: this.mouse || fireTrig || this.keys.has('fire') || this.keys.has('fire-left'),
      dash: key('dash') || sprinting,
      skill: key('skill') || press(PAD_BUTTON.north),
      bash: key('bash') || bashBtn,
      grenade: key('grenade') || press(PAD_BUTTON.lb),
      reload: key('reload') || press(PAD_BUTTON.west),
      interact: key('interact') || press(PAD_BUTTON.east),
      swap: key('swap') || press(PAD_BUTTON.rb),
    }

    const now = performance.now()
    const dt = Math.min(0.05, (now - this.lastRead) / 1000)
    this.lastRead = now
    if (stickActive) {
      // Smooth outer-edge turn acceleration (>85% deflection) for quick 180 turns without twitchy micro-aim
      const outerBoost =
        lookStick.magnitude > 0.85 ? 1 + ((lookStick.magnitude - 0.85) / 0.15) * 0.55 : 1
      const padSens = (this.p.gamepadSensitivity ?? 1) * outerBoost * aimSlowdown
      this.rig.look(lookStick.x * dt * 3.4 * padSens, lookStick.y * dt * 2.35 * padSens, !!value.ads)
    }
    return this.rig.command(value)
  }
}
