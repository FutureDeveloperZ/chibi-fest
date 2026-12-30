import {
  applyRadialDeadzone,
  hasGamepadInput,
  PAD_BUTTON,
  pickActiveGamepad,
} from '../../../../packages/engine/gamepad'
import type { Profile } from '../../../../packages/progression'
import type { Point } from '../../../../packages/simulation/types'

const travel = 52
/** Movement & camera zoom: keys, touch stick + pinch, mouse wheel, or controller. */
export class SurvivalControls {
  readonly thumb = { id: -1, x: 0, z: 0 }
  private keys = new Set<string>()
  private touches = new Map<number, { x: number; y: number }>()
  private pinchDist = 0
  private pauseHeld = true
  private scope = new AbortController()
  constructor(
    zone: HTMLElement,
    private base: HTMLElement,
    private knob: HTMLElement,
    private prefs: () => Profile,
    private pause: () => void,
    private onZoom?: (delta: number, reset?: boolean) => void,
  ) {
    const { signal } = this.scope
    addEventListener(
      'keydown',
      (e) => {
        if (e.code === 'Escape' || e.code === 'KeyP') {
          if (!e.repeat) this.pause()
          return
        }
        if (e.code === 'Equal' || e.code === 'NumpadAdd') {
          this.onZoom?.(-0.12)
          return
        }
        if (e.code === 'Minus' || e.code === 'NumpadSubtract') {
          this.onZoom?.(0.12)
          return
        }
        if (e.code === 'Digit0' || e.code === 'Numpad0') {
          if (!e.repeat) this.onZoom?.(0, true)
          return
        }
        if (e.code.startsWith('Arrow') && !(e.target instanceof HTMLSelectElement)) e.preventDefault()
        this.keys.add(e.code)
      },
      { signal },
    )
    addEventListener('keyup', (e) => this.keys.delete(e.code), { signal })
    addEventListener('blur', this.clear, { signal })
    zone.addEventListener(
      'wheel',
      (e) => {
        if (!this.onZoom) return
        e.preventDefault()
        const step = Math.sign(e.deltaY) * Math.min(0.18, Math.max(0.06, Math.abs(e.deltaY) * 0.001))
        if (step) this.onZoom(step)
      },
      { passive: false, signal },
    )
    let startX = 0,
      startY = 0
    const pinchSpan = () => {
      const pts = [...this.touches.values()]
      return pts.length >= 2 ? Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) : 0
    }
    zone.addEventListener(
      'pointerdown',
      (e) => {
        if (e.pointerType === 'mouse') return
        zone.setPointerCapture(e.pointerId)
        this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
        if (this.touches.size >= 2) {
          this.release()
          this.pinchDist = pinchSpan()
          return
        }
        if (this.thumb.id >= 0) return
        this.thumb.id = e.pointerId
        startX = e.clientX
        startY = e.clientY
        base.style.translate = startX + 'px ' + startY + 'px'
        base.dataset.on = 'true'
        this.move(0, 0)
      },
      { signal },
    )
    zone.addEventListener(
      'pointermove',
      (e) => {
        if (this.touches.has(e.pointerId)) {
          this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
          if (this.touches.size >= 2 && this.pinchDist > 0) {
            const next = pinchSpan()
            if (next > 0) {
              const delta = (this.pinchDist - next) * 0.004
              if (Math.abs(delta) > 0.002) {
                this.onZoom?.(delta)
                this.pinchDist = next
              }
            }
            return
          }
        }
        if (e.pointerId !== this.thumb.id) return
        const x = e.clientX - startX,
          y = e.clientY - startY,
          d = Math.hypot(x, y)
        // Drag the base along so reversing never needs a long trip back.
        if (d > travel) {
          startX += (x / d) * (d - travel)
          startY += (y / d) * (d - travel)
          base.style.translate = startX + 'px ' + startY + 'px'
        }
        this.move(e.clientX - startX, e.clientY - startY)
      },
      { signal },
    )
    const release = (e: PointerEvent) => {
      this.touches.delete(e.pointerId)
      if (this.touches.size < 2) this.pinchDist = 0
      if (e.pointerId === this.thumb.id) this.release()
    }
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
      zone.addEventListener(type, release, { signal })
  }
  private move(x: number, y: number) {
    this.knob.style.translate = x + 'px ' + y + 'px'
    const d = Math.hypot(x, y) / travel
    // Full speed from halfway. Dodging should not need a stretched thumb.
    const gain = d < 0.14 ? 0 : Math.min(1, d / 0.5) / d
    this.thumb.x = (x / travel) * gain
    this.thumb.z = (y / travel) * gain
  }
  private release() {
    this.thumb.id = -1
    this.thumb.x = this.thumb.z = 0
    this.base.dataset.on = 'false'
  }
  clear = () => {
    this.keys.clear()
    this.touches.clear()
    this.pinchDist = 0
    this.release()
  }
  /** Poll once per frame so Start pauses and right-stick zooms smoothly. */
  poll(live: boolean, dt = 1 / 60) {
    const pad = pickActiveGamepad()
    const held = !!pad?.buttons[PAD_BUTTON.menu]?.pressed
    if (held && !this.pauseHeld && live) this.pause()
    this.pauseHeld = held
    if (live && pad && this.onZoom && Math.abs(pad.axes[3] ?? 0) > 0.25) {
      this.onZoom((pad.axes[3] ?? 0) * dt * 0.9)
    }
  }
  read(): Point {
    if (this.thumb.id >= 0) return { x: this.thumb.x, z: this.thumb.z }
    const { bindings: b, gamepadDeadzone } = this.prefs()
    const on = (...codes: string[]) => Number(codes.some((code) => this.keys.has(code)))
    const x = on(b.right, 'ArrowRight') - on(b.left, 'ArrowLeft'),
      z = on(b.down, 'ArrowDown') - on(b.up, 'ArrowUp')
    if (x || z) return { x, z }
    const pad = pickActiveGamepad()
    if (!pad || !hasGamepadInput(pad)) return { x: 0, z: 0 }
    const held = (i: number) => Number(!!pad.buttons[i]?.pressed)
    const px = held(PAD_BUTTON.dpadRight) - held(PAD_BUTTON.dpadLeft),
      pz = held(PAD_BUTTON.dpadDown) - held(PAD_BUTTON.dpadUp)
    if (px || pz) return { x: px, z: pz }
    const stick = applyRadialDeadzone(pad.axes[0] ?? 0, pad.axes[1] ?? 0, gamepadDeadzone)
    return { x: stick.x, z: stick.y }
  }
  dispose() {
    this.scope.abort()
    this.clear()
  }
}
