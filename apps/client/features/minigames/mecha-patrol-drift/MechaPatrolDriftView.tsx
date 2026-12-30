import { useEffect, useRef } from 'react'
import { bank, save } from '../../../../../packages/progression/minigames'
import {
  autopilot,
  FUEL,
  GIFTS_PER_FEVER,
  Sim,
  type SimEvent,
  type SleighId,
  STEP,
  type Surface,
} from '../../../../../packages/simulation/minigames/mecha-patrol-drift'
import { type Assets, disposeAssets, loadAssets, styleArt } from './assets'
import { type Bgm, Sound } from './audio'
import { Ui } from './ui'
import { Turntable, World } from './world'
import '@fontsource/barlow/latin-600.css'
import '@fontsource/barlow/latin-800.css'
import '@fontsource/barlow-condensed/latin-800.css'
import './style.css'

type Mode = 'loading' | 'title' | 'count' | 'run' | 'paused' | 'end'
const STEER_KEYS = new Set(['Space', 'Enter', 'ArrowRight', 'KeyD'])
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

/** Builds the game inside `root`. The returned dispose() undoes everything, even halfway through loading. */
function mount(root: HTMLElement, muted: boolean, exit: () => void) {
  const gone = new AbortController()
  const { signal } = gone
  const sound = new Sound(muted)
  const held = new Set<string>()
  let mode: Mode = 'loading'
  let resumeTo: Mode = 'run'
  let assets: Assets | undefined
  let world!: World
  let sim: Sim
  let table: Turntable | undefined
  let tableOpen = false
  let raf = 0
  let last = 0
  let debt = 0
  let countdown = 0
  let countShown: number | 'start' | null = null
  let ending = 0
  let warned = 0
  let reviveVision = 0
  let busy = false
  let bot = false

  styleArt(root)
  const fit = document.createElement('div')
  fit.className = 'mpd-fit'
  const column = document.createElement('div')
  column.className = 'mpd-column'
  const canvas = document.createElement('canvas')
  canvas.className = 'mpd-game'
  canvas.setAttribute('aria-label', 'Mecha Patrol Drift')
  column.append(canvas)
  fit.append(column)
  root.append(fit)

  const ui = new Ui(
    column,
    sound,
    {
      start: (id) => void begin(id),
      retry: () => void begin(sim.sleigh.id),
      home: () => void home(),
      exit,
      reload: () => void boot(),
      pause,
      resume: () => {
        if (mode !== 'paused') return
        mode = resumeTo
        held.clear()
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
      },
      preview: (slot, id) => {
        tableOpen = !!slot
        if (!slot || !assets) return
        // One renderer is kept for the whole visit, and its canvas moves between popups.
        table ??= new Turntable(document.createElement('canvas'), assets)
        if (slot !== table.canvas) slot.replaceWith(table.canvas)
        table.show(id!)
      },
    },
    signal,
  )

  async function swap(change: () => void) {
    if (busy) return
    busy = true
    ui.fade(true)
    await sleep(220)
    if (signal.aborted) return
    change()
    world.render(0)
    ui.fade(false)
    busy = false
  }

  function home() {
    sound.silence()
    return swap(() => {
      mode = 'title'
      sim = new Sim({ sleigh: save.sleigh, seed: 1, cruise: true })
      sim.start()
      world.setSim(sim)
      ui.title()
      void sound.play('title')
    })
  }

  function begin(id: SleighId) {
    sound.silence()
    return swap(() => {
      sim = new Sim({
        sleigh: id,
        seed: Math.floor(Math.random() * 2 ** 31),
        upgrades: { ...save.levels },
      })
      world.setSim(sim)
      ui.hud()
      held.clear()
      debt = warned = ending = reviveVision = 0
      startCount()
      void sound.play('stage1')
    })
  }

  function startCount() {
    mode = 'count'
    countdown = 3.2
    countShown = null
  }

  function pause() {
    if ((mode !== 'run' && mode !== 'count') || busy) return
    resumeTo = mode
    mode = 'paused'
    held.clear()
    sound.silence()
    ui.paused(sim.score)
  }

  function onEvent(e: SimEvent) {
    world.handle(e)
    const slick = (s: Surface) => (s === 'ice' ? 'drift_ice' : 'drift')
    switch (e.type) {
      case 'item':
        if (e.kind === 'coin') sound.sfx('item_coin', sim.phase === 'fever' ? 0.12 : 0.45)
        else sound.sfx(e.kind === 'fuel' ? 'item_fuel' : 'item_fever', 0.9)
        if (e.kind === 'fuel') warned = 0
        break
      case 'drift':
        sound.sfx(`${slick(e.surface)}_${e.on ? 'in' : 'out'}`, 0.55)
        break
      case 'feverStart':
        sound.sfx('fever')
        ui.shout()
        break
      case 'feverEnd':
        sound.sfx('fever_end')
        break
      case 'stage':
        void sound.play(`stage${e.stage + 1}` as Bgm)
        break
      case 'fall':
        sound.silence()
        sound.sfx('character_dead_fall')
        break
      case 'fuelOut':
        sound.silence()
        sound.sfx('character_dead_nofuel')
        break
      case 'revive':
        startCount()
        warned = 0
        break
    }
  }

  function tickCount(dt: number) {
    countdown -= dt
    const show =
      countdown > 2.4 ? null : countdown > 1.6 ? 3 : countdown > 0.8 ? 2 : countdown > 0 ? 1 : 'start'
    if (show !== countShown) {
      countShown = show
      ui.count(show)
      if (show === 'start') sound.sfx('count_start')
      else if (show) sound.sfx('count')
    }
    if (countdown > 0) return
    mode = 'run'
    sim.start()
    sound.sfx('move_start', 0.7)
    setTimeout(() => {
      if (signal.aborted || countShown !== 'start') return
      countShown = null
      if (ui.inRun) ui.count(null)
    }, 700)
  }

  function runFrame() {
    const active = mode === 'run' && (sim.phase === 'drive' || sim.phase === 'fever')
    const left = sim.fuelSeconds
    const low = sim.phase === 'drive' && left < FUEL.low
    if (active && low && warned < 1) {
      warned = 1
      sound.sfx('warning_5sec', 0.7)
    }
    if (active && low && left < 3 && warned < 2) {
      warned = 2
      sound.sfx('warning_3sec', 0.8)
    }
    sound.loop(sim.sleigh.moveSound, active ? 0.35 : 0)
    sound.loop('move_snow_loop', active && sim.surface === 'snow' ? 0.5 : 0)
    sound.loop('move_storm_loop', active && sim.surface === 'storm' ? 0.55 : 0)
    ui.live({
      score: sim.score,
      fuel: sim.fuel / FUEL.max,
      low,
      gauge: sim.gauge / GIFTS_PER_FEVER,
      fever: sim.phase === 'fever',
      ready: (active && sim.driftReady) || (mode === 'count' && held.size > 0),
    })
    if (sim.phase === 'over') {
      mode = 'end'
      ending = 0.25
    }
  }

  function drawVision(dt: number) {
    // The circle closes in on a fall that still has a life left. The countdown then shows the whole road.
    const saved = (sim.phase === 'falling' || sim.phase === 'stopped') && sim.lives > 0
    if (mode !== 'paused') reviveVision = saved ? 1 : Math.max(0, reviveVision - dt * 4)
    const storm = world.stormLevel
    if (reviveVision > 0.01)
      ui.vision({ ...world.project(0), size: 1 + (1 - reviveVision) * 3, alpha: 0.85, soft: false })
    else if (storm > 0.01)
      ui.vision({
        ...world.project(1.5),
        size: sim.stormVision * (1 + (1 - storm) * 1.5),
        alpha: 0.8 * storm,
        soft: true,
      })
    else ui.vision(null)
  }

  function frame(now: number) {
    raf = requestAnimationFrame(frame)
    const dt = Math.min(0.05, Math.max(0, now - last) / 1000)
    last = now
    if (mode === 'count') tickCount(dt)
    if (mode === 'run' || mode === 'title') {
      debt += dt
      while (debt >= STEP) {
        debt -= STEP
        sim.step(mode === 'run' && (bot ? autopilot(sim) : held.size > 0))
        for (const e of sim.drain()) onEvent(e)
      }
    }
    if (mode === 'run' || mode === 'count') runFrame()
    if (mode === 'end' && ending > 0) {
      ending -= dt
      if (ending <= 0) {
        const result = bank(sim)
        sound.sfx('result')
        ui.result(result)
      }
    }
    world.render(dt, mode === 'paused')
    if (ui.inRun) drawVision(dt)
    if (tableOpen) table?.render(dt)
  }

  const resize = new ResizeObserver(() => {
    ui.resize()
    world?.resize()
    world?.render(0)
  })

  function bindInput() {
    const playing = () => mode === 'run' || mode === 'count'
    // The whole window steers, so a thumb or mouse outside the portrait column still counts.
    window.addEventListener(
      'pointerdown',
      (e) => {
        sound.unlock()
        const onButton = e.target instanceof Element && e.target.closest('button')
        if (!playing() || onButton || (e.pointerType === 'mouse' && e.button !== 0)) return
        held.add(`p${e.pointerId}`)
      },
      { signal },
    )
    for (const type of ['pointerup', 'pointercancel'] as const)
      window.addEventListener(
        type,
        (e) => {
          // Touch only counts as a user gesture for audio once the finger lifts.
          if (type === 'pointerup') sound.unlock()
          held.delete(`p${e.pointerId}`)
        },
        { signal },
      )
    window.addEventListener(
      'keydown',
      (e) => {
        sound.unlock()
        if (e.code === 'Escape' && !e.defaultPrevented && !e.repeat) pause()
        if (!playing() || !STEER_KEYS.has(e.code)) return
        e.preventDefault()
        if (!e.repeat) held.add(e.code)
      },
      { signal },
    )
    window.addEventListener('keyup', (e) => held.delete(e.code), { signal })
    window.addEventListener('blur', () => held.clear(), { signal })
    document.addEventListener(
      'visibilitychange',
      () => {
        sound.hidden(document.hidden)
        if (document.hidden) pause()
      },
      { signal },
    )
    root.addEventListener('contextmenu', (e) => e.preventDefault(), { signal })
  }

  async function boot() {
    // One failed file rejects the load while others still finish, and those must not redraw the bar.
    let failed = false
    ui.loading(0)
    try {
      const loaded = await loadAssets((r) => {
        if (!signal.aborted && !failed) ui.loading(r)
      })
      if (signal.aborted) return disposeAssets(loaded)
      assets = loaded
      await document.fonts.ready
      if (signal.aborted) return
      world = new World(canvas, loaded)
    } catch (error) {
      failed = true
      if (signal.aborted) return
      console.error(error)
      if (assets) disposeAssets(assets)
      assets = undefined
      ui.failed()
      return
    }
    // The tap that opened the minigame already allows sound in most browsers.
    if (navigator.userActivation?.hasBeenActive) sound.unlock()
    await home()
    if (signal.aborted) return
    bindInput()
    last = performance.now()
    raf = requestAnimationFrame(frame)
    if (import.meta.env.DEV) exposeDebug()
  }

  function exposeDebug() {
    const debug = {
      get sim() {
        return sim
      },
      get mode() {
        return mode
      },
      set bot(on: boolean) {
        bot = on
      },
      world,
      sound,
      skip(steps: number) {
        for (let i = 0; i < steps && sim.phase !== 'over'; i++) {
          sim.step(autopilot(sim))
          sim.drain()
        }
      },
    }
    Object.assign(window, { mpd: debug })
    signal.addEventListener('abort', () => Reflect.deleteProperty(window, 'mpd'))
  }

  ui.resize()
  resize.observe(fit)
  void boot()

  return {
    setMuted: (value: boolean) => sound.setMuted(value),
    dispose() {
      gone.abort()
      cancelAnimationFrame(raf)
      resize.disconnect()
      sound.dispose()
      if (assets) disposeAssets(assets)
      table?.dispose()
      world?.dispose()
      root.replaceChildren()
    },
  }
}

export interface MechaPatrolDriftViewProps {
  muted?: boolean
  onExit: () => void
}

export function MechaPatrolDriftView({ muted = false, onExit }: MechaPatrolDriftViewProps) {
  const root = useRef<HTMLDivElement>(null)
  const game = useRef<ReturnType<typeof mount>>(null)
  const exit = useRef(onExit)
  exit.current = onExit

  useEffect(() => {
    const mounted = mount(root.current!, muted, () => exit.current())
    game.current = mounted
    return () => {
      game.current = null
      mounted.dispose()
    }
  }, [])
  useEffect(() => game.current?.setMuted(muted), [muted])

  return <div className="mpd-root" ref={root} />
}

export default MechaPatrolDriftView
