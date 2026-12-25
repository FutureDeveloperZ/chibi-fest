import { ArrowDownToLine, ArrowLeftRight, Footprints, Hand, RefreshCw } from 'lucide-react'
import { type PointerEvent, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import type { Sound } from '../../../../packages/audio'
import {
  aimAssistScale,
  type GamepadFamily,
  gamepadGlyph,
  type InputDevice,
  resolveGamepadFamily,
  triggerHaptic,
} from '../../../../packages/engine/gamepad'
import { Controls } from '../../../../packages/engine/input'
import type { Stage } from '../../../../packages/engine/stage'
import type { OnlineSession } from '../../../../packages/networking'
import { interruptsEmote } from '../../../../packages/networking/emotes'
import { LocalShotClock } from '../../../../packages/networking/shot-clock'
import type { Match } from '../../../../packages/simulation/types'
import type { BenchmarkMatch } from '../dev/benchmark'
import { useGamepadNav } from '../gamepad/useGamepad'
import type { MenuProps } from '../lobby/menu'
import './play.css'
import type { Field } from '../../../../packages/engine/field'
import { TacticalMap } from '../hud/TacticalMap'
import { ZombieHUD } from '../hud/ZombieHUD'
import { keyTitle, ZombiesMenu } from '../hud/ZombiesMenu'
import { EmoteWheel } from '../lobby/EmoteWheel'
import { PauseGraphics } from '../lobby/GraphicsSettings'
import { HudEditor } from '../touch/LazyHudEditor'
import { enterMobileFullscreen, isFullscreenActive, isFullscreenSupported } from '../touch/MobileGuard'
import { TouchControls } from '../touch/TouchControls'

type Props = MenuProps & {
  benchmark?: BenchmarkMatch
  initial?: Match
  online?: OnlineSession
  leader: boolean
  slot: number
  stage: Stage
  sound: Sound
  complete: (s: Match, i: number) => void
  exit: () => void
  restart: () => void
}
type Phase = 'Loading' | 'Intro' | 'Countdown' | 'Play' | 'Paused' | 'Graphics' | 'Failed'

const paused = (phase: Phase) => phase === 'Paused' || phase === 'Graphics'
export function Battle({
  p,
  patch,
  initial,
  online,
  leader,
  slot,
  stage,
  sound,
  complete,
  exit,
  benchmark,
}: Props) {
  const [flash, mark] = useState(0),
    [headFlash, markHead] = useState(0),
    [callout, say] = useState(''),
    [hurt, damage] = useState(0)
  const [phase, set] = useState<Phase>('Loading'),
    [count, tick] = useState(3),
    [match, paint] = useState<Match>(),
    [run, retry] = useState(0),
    [editingHud, setEditingHud] = useState(false)
  const mode = initial?.mode ?? p.mode,
    controls = useRef<Controls | null>(null),
    state = useRef<Phase>('Loading')
  const [wheel, setWheel] = useState(false)
  const [device, setDevice] = useState<InputDevice>('kbm')
  const [padFamily, setPadFamily] = useState<GamepadFamily>(() => resolveGamepadFamily(p.gamepadPrompts))
  const wheelOpen = useRef(false),
    fieldRef = useRef<Field | null>(null)
  function openWheel() {
    const c = controls.current
    if (!c || state.current !== 'Play' || wheelOpen.current || c.map) return
    wheelOpen.current = true
    c.active = false
    c.clear()
    setWheel(true)
  }
  function closeWheel() {
    if (!wheelOpen.current) return
    wheelOpen.current = false
    setWheel(false)
    const c = controls.current
    if (c && state.current === 'Play') {
      c.clear()
      c.active = true
      c.lock()
    }
  }
  function show(next: Phase) {
    sound.paused = paused(next)
    state.current = next
    set(next)
    const c = controls.current
    if (!c) return
    c.active = next === 'Play' && !benchmark
    if (next !== 'Play') {
      closeWheel()
      fieldRef.current?.stopEmote()
      online?.emote(null)
    }
    c.map = false
    if (next !== 'Play') c.clear()
    else if (!benchmark) c.lock()
  }
  function pause() {
    if (benchmark) return
    if (state.current === 'Play' || state.current === 'Graphics') show('Paused')
    else if (state.current === 'Paused') show('Play')
  }
  useEffect(() => {
    let dead = false,
      cleanup = () => {}
    const c = new Controls({ ...p, mode }, stage.renderer.domElement, pause, {
      onEmote: () => {
        if (!benchmark) openWheel()
      },
      onDisconnect: () => {
        if (!benchmark && !online && state.current === 'Play') {
          say('Controller disconnected')
          pause()
        }
      },
      onDeviceChange: (nextDevice, nextFamily) => {
        setDevice(nextDevice)
        setPadFamily(nextFamily)
      },
    })
    setDevice(c.inputMode)
    setPadFamily(c.padFamily)
    controls.current = c
    stage.stopEmote()
    show('Loading')
    say('')
    mark(0)
    markHead(0)
    damage(0)
    sound.track = mode
    const hide = () => {
      if (benchmark) {
        benchmark.skipDelta = true
        return
      }
      if (!online && document.hidden && state.current === 'Play') pause()
    }
    const mobileCheck = () => {
      if (benchmark || online || state.current !== 'Play' || !matchMedia('(pointer: coarse)').matches)
        return
      if (window.innerHeight > window.innerWidth || (isFullscreenSupported() && !isFullscreenActive()))
        pause()
    }
    const key = (event: KeyboardEvent) => {
      if (
        !benchmark &&
        event.code === 'KeyB' &&
        !event.repeat &&
        !wheelOpen.current &&
        !event.defaultPrevented
      )
        openWheel()
    }
    window.addEventListener('keydown', key)
    document.addEventListener('visibilitychange', hide)
    window.addEventListener('resize', mobileCheck)
    document.addEventListener('fullscreenchange', mobileCheck)
    async function load() {
      const [{ createMatch, step }, { Field }] = await Promise.all([
        import('../../../../packages/simulation/index'),
        import('../../../../packages/engine/field'),
      ])
      if (dead) return
      const perf = stage.perf
      let s =
        benchmark?.match ??
        initial ??
        createMatch({
          mode,
          map: p.map,
          difficulty: p.difficulty,
          characters: [p.character],
          seed: Math.floor(Math.random() * 4294967296),
        })
      c.rig.yaw = Math.atan2(s.players[slot].aimX, -s.players[slot].aimZ)
      c.rig.pitch = s.players[slot].pitch
      const field = new Field(s, slot, p, c)
      fieldRef.current = field
      cleanup = () => field.dispose()
      const input = () => {
        if (benchmark) return benchmark.input()
        const slow =
          p.gamepadAimAssist && c.inputMode === 'gamepad'
            ? aimAssistScale(s, slot, c.rig.yaw, c.rig.pitch)
            : 1
        const command = c.read(slow)
        if (!online && interruptsEmote(command)) field.stopEmote()
        return command
      }
      await field.prepare(s, !!benchmark)
      if (dead) return
      const debug =
        import.meta.env.DEV && !benchmark && !online && new URLSearchParams(location.search).has('debug')
          ? await import('../dev/practice')
          : undefined
      if (dead) return
      const panel = debug?.practice(s, field, stage.renderer)
      cleanup = () => {
        if (benchmark && perf) perf.onSample = undefined
        panel?.dispose()
        field.dispose()
      }
      if (benchmark && perf)
        perf.onSample = (sample) => {
          if (benchmark.sample(sample)) stage.match = undefined
        }
      field.draw(stage.renderer, s, 0)
      show(benchmark ? 'Play' : online || run ? 'Countdown' : 'Intro')
      paint({ ...s })
      tick(3)
      let remaining = 3,
        acc = 0,
        cool = 0,
        until = 0
      const shotClock = online ? new LocalShotClock() : undefined
      const events = () => {
        const started = perf?.start()
        for (const e of s.events) {
          const feedback = field.event(e, s)
          if (e.type === 'hit' && e.id === slot) {
            const now = performance.now()
            mark(now + 190)
            if (e.head) markHead(now + 230)
          }
          if (e.type === 'hit' && e.target === slot) {
            damage(performance.now() + 240)
            field.stopEmote()
          }
          if (
            e.message &&
            (e.id === slot ||
              e.target === slot ||
              e.type === 'score' ||
              (s.mode === 'zombies' && e.type === 'pickup'))
          ) {
            say(e.message)
            until = performance.now() + 1800
          }
          sound.event(s, e, slot, feedback, !!online)
          if (p.gamepadVibration && c.inputMode === 'gamepad') {
            if (e.type === 'hit' && e.target === slot) triggerHaptic('damage', true)
            else if (e.type === 'hit' && e.id === slot)
              triggerHaptic(s.players[slot].bash > 0 ? 'bash' : e.head ? 'headshot' : 'hit', true)
            else if (e.type === 'fire' && e.id === slot) triggerHaptic('fire', true)
            else if (e.type === 'reload' && e.id === slot) triggerHaptic('reload', true)
            else if (e.type === 'burst' && e.id === slot) triggerHaptic('bash', true)
          }
        }
        perf?.end('events', started)
      }
      stage.match = (dt, seconds) => {
        if (!benchmark) c.poll()
        else {
          dt = benchmark.skipDelta || seconds > 0.5 ? 0 : seconds
          benchmark.skipDelta = false
        }
        if (state.current === 'Play') perf?.beginMatch()
        if (until && performance.now() > until) {
          say('')
          until = 0
        }
        if (state.current === 'Countdown') {
          remaining -= dt
          if (Math.ceil(remaining) !== Math.ceil(remaining + dt)) sound.cue('score')
          tick(Math.max(1, Math.ceil(remaining)))
          if (remaining <= 0) show('Play')
        }
        if (online) {
          const started = perf?.start()
          const cmd = state.current === 'Play' ? input() : { x: 0, z: 0, aimX: 0, aimZ: 0 }
          online.input(cmd)
          const frame = online.sample()
          perf?.end('net', started)
          if (frame) {
            s = frame
            events()
            shotClock?.sync(s.players[slot])
            if (s.tick > 0 && state.current === 'Countdown') show('Play')
            const volume =
              state.current === 'Play'
                ? Math.min(1, (sound.prefs.volume * sound.prefs.music) / 10000)
                : 0
            field.syncEmotes(s, online.emotes(), volume)
          }
          if (state.current === 'Play' && shotClock && s.players[slot]) {
            const predicted = shotClock.step(dt, cmd, s.players[slot], s.chains)
            if (predicted) {
              field.triggerLocalShot(predicted.weapon, predicted.upgraded)
              sound.localShot(predicted.weapon, s, slot)
              if (p.gamepadVibration && c.inputMode === 'gamepad') triggerHaptic('fire', true)
            }
          }
        } else if (state.current === 'Play') {
          const simStarted = perf?.start()
          const tickBefore = perf ? s.tick : 0
          const god = import.meta.env.DEV && new URLSearchParams(location.search).has('god')
          acc += panel?.advance(dt) ?? dt
          while (acc >= 1 / 60 && !s.over) {
            if (god) {
              const me = s.players[slot]
              me.hp = me.perks?.includes('Juggernog') ? 250 : 100
              me.protection = 1
              if (me.points < 999999) me.points = 999999
            }
            step(s, [input()])
            events()
            acc -= 1 / 60
          }
          perf?.end('sim', simStarted, s.tick - tickBefore)
          if (s.over) {
            perf?.endDraw(false)
            stage.match = undefined
            if (benchmark) benchmark.fail()
            else if (panel) exit()
            else complete(s, slot)
            return
          }
        }
        if (benchmark) benchmark.camera(field, c.rig)
        const drawDt = paused(state.current) ? 0 : dt
        if (!perf) field.draw(stage.renderer, s, drawDt, true, undefined, !!online)
        else {
          const drawStarted = perf.start()
          let drawn = false
          try {
            field.draw(stage.renderer, s, drawDt, true, perf, !!online)
            drawn = state.current === 'Play'
          } finally {
            perf.end('draw', drawStarted)
            perf.endDraw(drawn)
          }
        }
        panel?.render(dt)
        cool -= dt
        if (cool <= 0) {
          if (state.current === 'Play') sound.environment(s, slot)
          const started = perf?.start()
          if (started === undefined) paint({ ...s })
          else {
            flushSync(() => paint({ ...s }))
            perf?.end('ui', started)
          }
          cool = 0.065
        }
      }
    }
    void load().catch((e) => {
      console.error(e)
      if (!dead) {
        if (benchmark) benchmark.fail(e)
        else show('Failed')
      }
    })
    // Changing tracks disposes the score and clears pause. Unpausing first restarts it on exit.
    return () => {
      dead = true
      fieldRef.current = null
      window.removeEventListener('keydown', key)
      document.removeEventListener('visibilitychange', hide)
      window.removeEventListener('resize', mobileCheck)
      document.removeEventListener('fullscreenchange', mobileCheck)
      stage.match = undefined
      cleanup()
      c.dispose()
      sound.track = 'Play'
    }
  }, [run])
  useEffect(() => {
    const c = controls.current
    if (!c) return
    // Controls and its camera rig share a private copy for the life of the match.
    Object.assign(c.p, p, { mode })
    fieldRef.current?.setGraphics(p)
    setPadFamily(resolveGamepadFamily(p.gamepadPrompts, c.padId))
  }, [p, mode])

  useGamepadNav({
    enabled: !benchmark && !editingHud && (phase === 'Intro' || paused(phase) || phase === 'Failed'),
    vibration: p.gamepadVibration,
    onActivate: () => sound.unlock(),
    onStart: () => {
      if (phase === 'Intro' || phase === 'Paused') {
        if (matchMedia('(pointer: coarse)').matches) void enterMobileFullscreen()
        show(phase === 'Intro' ? 'Countdown' : 'Play')
      }
    },
    onBack: () => {
      if (phase === 'Graphics') show('Paused')
      else if (phase === 'Paused') show('Play')
      else if (phase === 'Intro' || phase === 'Failed') exit()
    },
  })

  const me = match?.players[slot]
  const binds = p.bindings
  const actions = ['dash', 'interact', 'reload', 'crouch', 'bash', 'swap'] as (keyof typeof binds)[]
  const pad = device === 'gamepad' || (!!controls.current?.pad && device !== 'touch')
  const family = padFamily
  const toggleMap = () => controls.current?.toggleMap()
  const interactKey = pad ? gamepadGlyph('interact', family, p.gamepadLayout) : keyTitle(binds.interact)
  const actionIcons = {
    dash: Footprints,
    interact: Hand,
    reload: RefreshCw,
    crouch: ArrowDownToLine,
    swap: ArrowLeftRight,
  }
  const keyFor = (k: keyof typeof binds) => (k === 'dash' ? 'ShiftLeft' : binds[k])
  function held(key: string) {
    const release = () => controls.current?.keys.delete(key)
    return {
      onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        controls.current?.keys.add(key)
      },
      onLostPointerCapture: release,
      onPointerUp: release,
      onPointerCancel: release,
    }
  }
  return (
    <>
      {phase === 'Play' && match && me && (
        <div className={'hud zombies' + (p.motion ? '' : ' no-motion')}>
          {controls.current?.map && (
            <TacticalMap s={match} me={me} close={toggleMap} pad={pad} padFamily={family} />
          )}
          {wheel && (
            <EmoteWheel
              slots={p.emoteSlots}
              close={closeWheel}
              pad={pad}
              padFamily={family}
              play={(id) => {
                if (!me.hp || me.jumpHeight) return
                if (online) online.emote(id)
                else void fieldRef.current?.playEmote(id, sound.dance)
              }}
            />
          )}
          <ZombieHUD
            s={match}
            me={me}
            interactKey={interactKey}
            reloadKey={pad ? gamepadGlyph('reload', family, p.gamepadLayout) : keyTitle(binds.reload)}
            swapKey={pad ? gamepadGlyph('swap', family, p.gamepadLayout) : keyTitle(binds.swap)}
            pad={pad}
            padFamily={family}
            toggle={toggleMap}
            pause={pause}
            layout={p.hudLayout}
            onInteract={(on) => {
              if (on) controls.current?.keys.add(binds.interact)
              else controls.current?.keys.delete(binds.interact)
            }}
          />
          {!fieldRef.current?.emoting && me.hp > 0 && (
            <>
              <div
                className={
                  'reticle ' +
                  (me.ads ? 'aiming ' : '') +
                  (flash > performance.now() ? 'hit ' : '') +
                  (headFlash > performance.now() ? 'head-hit' : '')
                }
                data-ads={me.ads}
                data-hits={me.damageDealt}
                style={{
                  width:
                    2 * (me.ads ? 4 : 8) +
                    (me.cooldown > 0 ? 9 : 0) +
                    Math.min(10, Math.hypot(me.vx, me.vz)) +
                    (me.weapon === 'SG' ? 14 : 0),
                }}
              >
                {[0, 90, 180, 270].map((n) => (
                  <i key={n} style={{ transform: 'rotate(' + n + 'deg)' }} />
                ))}
              </div>
              {hurt > performance.now() && <div className="hurt" />}
            </>
          )}
          {callout && <div className="callout">{callout}</div>}
          {me.hp <= 0 && (
            <h1 className="respawn">
              {match.mode === 'duel'
                ? 'Round Over — Next Round'
                : pad
                  ? `Spectating • ${gamepadGlyph('prevTab', family)} / ${gamepadGlyph('nextTab', family)}`
                  : 'Spectating • Q / E'}
            </h1>
          )}
          <div className="actions">
            {actions.map((k) => {
              const name = k === 'dash' ? 'Sprint' : k
              const Icon = actionIcons[k as keyof typeof actionIcons]
              const padAction = {
                dash: 'sprint',
                interact: 'interact',
                swap: 'swap',
                bash: 'bash',
                reload: 'reload',
                crouch: 'crouch',
              } as const
              return (
                <button key={k} {...held(keyFor(k))}>
                  {Icon ? (
                    <Icon />
                  ) : (
                    <small>
                      {pad
                        ? gamepadGlyph(padAction[k as keyof typeof padAction], family, p.gamepadLayout)
                        : k === 'dash'
                          ? 'SHIFT'
                          : binds[k].replace('Key', '')}
                    </small>
                  )}
                  <span className="action-name">
                    {name}
                    {k === 'dash' && me[k] > 0 ? ' ' + Math.ceil(me[k]) : ''}
                  </span>
                </button>
              )
            })}
          </div>
          {device !== 'gamepad' && (
            <TouchControls
              controls={controls.current}
              mode={mode}
              match={match}
              me={me}
              binds={binds}
              layout={p.hudLayout}
              openEmotes={openWheel}
            />
          )}
        </div>
      )}
      {phase === 'Countdown' ? (
        <h1 className={'count z-launch' + (p.motion ? '' : ' no-motion')} key={count}>
          {count}
        </h1>
      ) : (
        phase !== 'Play' &&
        (editingHud ? (
          <HudEditor
            p={p}
            match={match}
            slot={slot}
            onSave={(hudLayout) => patch({ hudLayout })}
            onClose={() => setEditingHud(false)}
          />
        ) : phase === 'Graphics' ? (
          <PauseGraphics p={p} patch={patch} online={!!online} back={() => show('Paused')} />
        ) : (
          <ZombiesMenu
            phase={phase}
            s={match}
            slot={slot}
            p={p}
            pad={pad}
            padFamily={family}
            exit={exit}
            online={!!online}
            cancel={online && leader ? () => online.cancel() : undefined}
            customize={() => setEditingHud(true)}
            graphics={() => show('Graphics')}
            start={() => {
              if (matchMedia('(pointer: coarse)').matches) void enterMobileFullscreen()
              show(phase === 'Intro' ? 'Countdown' : 'Play')
            }}
            restart={() => retry((r) => r + 1)}
          />
        ))
      )}
    </>
  )
}
