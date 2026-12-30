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
import { matchIntroMs } from '../../../../packages/networking/protocol'
import { LocalShotClock } from '../../../../packages/networking/shot-clock'
import type { Match } from '../../../../packages/simulation/types'
import { resolveWeaponVariant } from '../../../../packages/viewmodel/catalog'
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
import { ScopeOverlay } from './ScopeOverlay'

type Props = MenuProps & {
  benchmark?: BenchmarkMatch
  devRange?: boolean
  initial?: Match
  online?: OnlineSession
  leader: boolean
  slot: number
  stage: Stage
  sound: Sound
  complete: (s: Match, i: number) => void
  record?: (s: Match, i: number) => void
  exit: () => void
  restart: () => void
}
type Phase =
  'Loading' | 'Countdown' | 'Play' | 'Paused' | 'Controls' | 'Layout' | 'Graphics' | 'Failed' | 'Over'

const submenu = (phase: Phase) => phase === 'Controls' || phase === 'Graphics' || phase === 'Layout'
const paused = (phase: Phase) => phase === 'Paused' || submenu(phase) || phase === 'Over'
export function Battle({
  p,
  patch,
  devRange,
  initial,
  online,
  leader,
  slot,
  stage,
  sound,
  complete,
  record,
  exit,
  benchmark,
}: Props) {
  const [flash, mark] = useState(0),
    [headFlash, markHead] = useState(0),
    [hitSeq, bumpHit] = useState(0),
    [callout, say] = useState(''),
    [hurt, damage] = useState(0)
  const [phase, set] = useState<Phase>('Loading'),
    [count, tick] = useState(0),
    [revealMs, setRevealMs] = useState(0),
    [match, paint] = useState<Match>(),
    [run, retry] = useState(0)
  const mode = initial?.mode ?? p.mode,
    controls = useRef<Controls | null>(null),
    state = useRef<Phase>('Loading')
  const [wheel, setWheel] = useState(false)
  const [device, setDevice] = useState<InputDevice>('kbm')
  const [padFamily, setPadFamily] = useState<GamepadFamily>(() => resolveGamepadFamily(p.gamepadPrompts))
  const wheelOpen = useRef(false),
    fieldRef = useRef<Field | null>(null),
    endedRef = useRef<{ match: Match; slot: number } | null>(null),
    profileRef = useRef(p)
  profileRef.current = p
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
    if (next === 'Play') {
      if (!benchmark) c.lock()
    } else if (next !== 'Countdown') c.clear()
  }
  function pause() {
    if (benchmark) return
    if (state.current === 'Play' || submenu(state.current)) show('Paused')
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
    endedRef.current = null
    stage.stopEmote()
    const introEnd = performance.now() + matchIntroMs
    show('Loading')
    // Capture the mouse while the lobby click is still a user gesture. A cold load
    // plus the countdown can outlast browser activation. Input stays inactive.
    if (!benchmark && !online) c.lock()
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
        import.meta.env.DEV &&
        !benchmark &&
        !online &&
        (devRange || new URLSearchParams(location.search).has('debug'))
          ? await import('../dev/practice')
          : undefined
      if (dead) return
      const panel = debug?.practice(s, field, stage.renderer, {
        getProfile: () => profileRef.current,
        patch,
        controls: c,
        range: !!devRange,
      })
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
      // Count map preparation toward the intro. Keep all three digits on slow solo loads.
      const preparedAt = performance.now()
      const duration = Math.max(online ? 0 : 3000, introEnd - preparedAt)
      const playAt = preparedAt + duration
      let remaining = Math.ceil(duration / 1000)
      // Commit the overlay before the next WebGL draw so the fade and clock start together.
      flushSync(() => {
        paint({ ...s })
        show(benchmark || devRange || !duration || (online && s.tick > 0) ? 'Play' : 'Countdown')
        setRevealMs(duration)
        tick(remaining)
      })
      let acc = 0,
        cool = 0,
        until = 0
      const shotClock = online ? new LocalShotClock() : undefined
      const events = () => {
        const started = perf?.start()
        for (const e of s.events) {
          const feedback = field.event(e, s)
          if (e.type === 'hit' && e.id === slot) {
            const now = performance.now()
            mark(now + 185)
            bumpHit((n) => n + 1)
            if (e.head) markHead(now + 240)
          }
          if (e.type === 'death' && e.id === slot) {
            const now = performance.now()
            mark(now + 240)
            markHead(now + 240)
            bumpHit((n) => n + 1)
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
          const secondsLeft = Math.ceil((playAt - performance.now()) / 1000)
          if (secondsLeft !== remaining) {
            remaining = secondsLeft
            if (remaining < 3) sound.cue('score')
            flushSync(() => {
              if (remaining <= 0) show('Play')
              else tick(remaining)
            })
          }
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
            panel?.beforeStep?.()
            step(s, [input()])
            panel?.afterStep?.()
            events()
            acc -= 1 / 60
          }
          perf?.end('sim', simStarted, s.tick - tickBefore)
          if (s.over) {
            perf?.endDraw(false)
            if (benchmark) {
              stage.match = undefined
              benchmark.fail()
              return
            }
            if (panel) {
              stage.match = undefined
              exit()
              return
            }
            endedRef.current = { match: s, slot }
            paint({ ...s })
            sound.finish(s.winner === s.players[slot].team)
            show('Over')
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
    enabled: !benchmark && (paused(phase) || phase === 'Failed'),
    vibration: p.gamepadVibration,
    onActivate: () => sound.unlock(),
    onStart: () => {
      if (phase === 'Over') {
        if (!online) {
          if (endedRef.current) record?.(endedRef.current.match, endedRef.current.slot)
          endedRef.current = null
          retry((r) => r + 1)
        }
        return
      }
      if (phase === 'Paused') {
        if (matchMedia('(pointer: coarse)').matches) void enterMobileFullscreen()
        show('Play')
      }
    },
    onBack: () => {
      if (phase === 'Over') {
        if (endedRef.current) complete(endedRef.current.match, endedRef.current.slot)
        else exit()
      } else if (submenu(phase)) show('Paused')
      else if (phase === 'Paused') show('Play')
      else if (phase === 'Failed') exit()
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
            weaponSkins={p.weaponSkins}
            onInteract={(on) => {
              if (on) controls.current?.keys.add(binds.interact)
              else controls.current?.keys.delete(binds.interact)
            }}
          />
          {!fieldRef.current?.emoting &&
            me.hp > 0 &&
            (() => {
              const variant = resolveWeaponVariant(me.weapon, p.weaponSkins)
              const scoped =
                me.ads &&
                !me.reload &&
                (variant.adsMode === 'scope_sniper' || variant.adsMode === 'scope_acog')
              const now = performance.now()
              const hitActive = flash > now
              const headActive = headFlash > now
              return (
                <>
                  {scoped ? (
                    <ScopeOverlay variant={variant} hit={hitActive} headHit={headActive} />
                  ) : (
                    <div
                      className={'reticle ' + (me.ads && variant.adsMode !== 'brace' ? 'aiming ' : '')}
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
                  )}
                  {!scoped && hitActive && (
                    <svg
                      key={hitSeq}
                      className={'hitmarker' + (headActive ? ' head' : '')}
                      viewBox="0 0 44 44"
                      aria-hidden="true"
                    >
                      <g className="hm-outline">
                        <line x1="7" y1="7" x2="16" y2="16" />
                        <line x1="37" y1="7" x2="28" y2="16" />
                        <line x1="7" y1="37" x2="16" y2="28" />
                        <line x1="37" y1="37" x2="28" y2="28" />
                      </g>
                      <g className="hm-ticks">
                        <line x1="7" y1="7" x2="16" y2="16" />
                        <line x1="37" y1="7" x2="28" y2="16" />
                        <line x1="7" y1="37" x2="16" y2="28" />
                        <line x1="37" y1="37" x2="28" y2="28" />
                      </g>
                    </svg>
                  )}
                  {hurt > now && <div className="hurt" />}
                </>
              )
            })()}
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
        <>
          <div
            aria-hidden="true"
            className={'match-reveal' + (p.motion ? '' : ' still')}
            style={{ animationDuration: revealMs + 'ms' }}
          />
          {count <= 3 && (
            <h1 className={'z-launch' + (p.motion ? '' : ' no-motion')} key={count}>
              {count}
            </h1>
          )}
        </>
      ) : (
        phase !== 'Play' &&
        (phase === 'Layout' ? (
          <HudEditor
            p={p}
            match={match}
            slot={slot}
            onSave={(hudLayout) => patch({ hudLayout })}
            onClose={() => show('Paused')}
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
            exit={() => {
              if (phase === 'Over' && endedRef.current) {
                const ended = endedRef.current
                endedRef.current = null
                complete(ended.match, ended.slot)
                return
              }
              exit()
            }}
            online={!!online}
            cancel={online && leader ? () => online.cancel() : undefined}
            customize={() => show('Layout')}
            graphics={() => show('Graphics')}
            guide={() => show('Controls')}
            back={() => show('Paused')}
            resume={() => {
              if (matchMedia('(pointer: coarse)').matches) void enterMobileFullscreen()
              show('Play')
            }}
            restart={() => {
              if (phase === 'Over' && endedRef.current) {
                record?.(endedRef.current.match, endedRef.current.slot)
                endedRef.current = null
              }
              retry((r) => r + 1)
            }}
          />
        ))
      )}
    </>
  )
}
