import {
  ArrowLeft,
  Ban,
  ChevronsRight,
  ChevronsUp,
  Crosshair,
  HeartPulse,
  House,
  Monitor,
  Pause,
  RotateCcw,
  Skull,
  Timer,
  TriangleAlert,
  User,
  Users,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { type CSSProperties, useEffect, useRef, useState } from 'react'
import { versionedAsset } from '../../../../packages/assets/version'
import type { Sound } from '../../../../packages/audio'
import type { Stage } from '../../../../packages/engine/stage'
import type { OnlineSession, Room } from '../../../../packages/networking'
import type { Profile, Result } from '../../../../packages/progression'
import type { Survival as Run } from '../../../../packages/simulation/survival'
import {
  bossName,
  isBoss,
  isWeapon,
  maxLevel,
  survivalRules,
} from '../../../../packages/simulation/survival-data'
import { rules } from '../../../../packages/simulation/types'
import { useGamepadNav } from '../gamepad/useGamepad'
import { PauseGraphics } from '../lobby/GraphicsSettings'
import { getChar } from '../lobby/menu'
import { enterMobileFullscreen, isFullscreenActive, isFullscreenSupported } from '../touch/MobileGuard'
import { SurvivalControls } from './controls'
import { describe, iconOf, nameOf } from './upgrades'
import '@fontsource/barlow-condensed/latin-600.css'
import '@fontsource/barlow-condensed/latin-800.css'
import '../play/briefing.css'
import './survival.css'

type Props = {
  p: Profile
  patch: (v: Partial<Profile>) => void
  stage: Stage
  sound: Sound
  online?: OnlineSession
  leader?: boolean
  initial?: Run
  slot?: number
  members?: readonly Room['players'][number][]
  record: (r: Result) => void
  exit: () => void
}
type Notice = { text: string; tag?: string; tone?: 'horde' | 'boss' }
type Phase = 'Loading' | 'Play' | 'Paused' | 'Graphics' | 'Failed' | 'Over'

const clock = (seconds: number) =>
  Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0')

const standingBosses = (s: Run) => s.enemies.filter((e) => isBoss(e.kind))
const namesOf = (bosses: Run['enemies']) =>
  [...new Set(bosses.map((e) => bossName(e.kind)))].join(' and ')
const finalBoss = bossName('boss'),
  midBoss = bossName('blacksmith')

function goal(s: Run, seconds: number) {
  const names = namesOf(standingBosses(s))
  if (s.endless) return `Survive as long as you can. Elites, ${midBoss} and ${finalBoss} keep returning.`
  if (seconds >= survivalRules.seconds) return `Destroy ${names || finalBoss} to secure the city.`
  const task = names ? `Destroy ${names} and hold out until extraction.` : 'Hold out until extraction.'
  if (seconds >= survivalRules.bossAt) return task
  const next = `${finalBoss} arrives at ${clock(survivalRules.bossAt)}.`
  return seconds >= survivalRules.midBossAt
    ? `${task} ${next}`
    : `${task} ${midBoss} arrives at ${clock(survivalRules.midBossAt)} and ${next}`
}

export function survivalResult(s: Run, at = Date.now(), online = false, slot = 0): Result {
  const win = s.phase === 'won'
  const seconds = Math.floor(s.tick / 60)
  const mine = s.heroes[slot] ?? s.hero
  const timeBonus = s.endless ? Math.min(120, Math.floor(seconds / 15)) : 0
  return {
    mode: 'survival',
    win,
    score: s.kills,
    kills: online ? mine.kills : s.kills,
    seconds,
    at,
    xp: 40 + Math.min(120, Math.floor(s.kills / 10)) + (win ? 80 : timeBonus),
    online,
  }
}

export function Survival({
  p,
  patch,
  stage,
  sound,
  online,
  leader,
  initial,
  slot = 0,
  members,
  record,
  exit,
}: Props) {
  const [phase, set] = useState<Phase>('Loading'),
    [run, retry] = useState(0),
    [, paint] = useState(0),
    [notice, say] = useState<Notice>()
  const state = useRef<Phase>('Loading'),
    sim = useRef<Run | null>(null),
    pick = useRef<(i: number) => void>(() => {}),
    controls = useRef<SurvivalControls | null>(null),
    graphics = useRef<((p: Profile) => void) | null>(null),
    adjustZoom = useRef<(delta: number, reset?: boolean) => void>(() => {}),
    [zoom, setZoomState] = useState(1),
    prefs = useRef(p),
    roster = useRef(members),
    zone = useRef<HTMLDivElement>(null),
    base = useRef<HTMLDivElement>(null),
    knob = useRef<HTMLElement>(null),
    wound = useRef<HTMLDivElement>(null)
  prefs.current = p
  roster.current = members
  const localSlot = online ? slot : 0

  function show(next: Phase) {
    state.current = next
    sound.paused = !online && (next === 'Paused' || next === 'Graphics')
    if (next !== 'Play') controls.current?.clear()
    set(next)
  }
  function pause() {
    if (state.current === 'Play') show('Paused')
    else if (state.current === 'Graphics') show('Paused')
    else if (state.current === 'Paused') show('Play')
  }
  function resume() {
    if (matchMedia('(pointer: coarse)').matches) void enterMobileFullscreen()
    show('Play')
  }

  useEffect(() => {
    let dead = false,
      cleanup = () => {}
    const input = new SurvivalControls(
      zone.current!,
      base.current!,
      knob.current!,
      () => prefs.current,
      pause,
      (delta, reset) => {
        if (state.current === 'Play') adjustZoom.current(delta, reset)
      },
    )
    controls.current = input
    stage.stopEmote()
    sound.track = 'survival'
    show('Loading')
    say(undefined)
    const hide = () => {
      if (document.hidden && state.current === 'Play') show('Paused')
    }
    const guard = () => {
      if (state.current !== 'Play' || !matchMedia('(pointer: coarse)').matches) return
      if (innerHeight > innerWidth || (isFullscreenSupported() && !isFullscreenActive())) show('Paused')
    }
    document.addEventListener('visibilitychange', hide)
    document.addEventListener('fullscreenchange', guard)
    addEventListener('resize', guard)
    async function load() {
      const [{ createSurvival, stepSurvival, chooseUpgrade }, { createSurvivalView, survivalZoom }] =
        await Promise.all([
          import('../../../../packages/simulation/survival'),
          import('../../../../packages/engine/survival/view'),
        ])
      if (dead) return
      const s =
        online && initial
          ? initial
          : createSurvival({
              character: p.character,
              difficulty: p.difficulty,
              endless: p.map === 1,
              seed: Math.floor(Math.random() * 4294967296),
            })
      const audio = sound.survival(s.heroes[localSlot] ?? s.hero)
      const view = await createSurvivalView(
        s,
        prefs.current,
        () => ({
          width: innerWidth,
          height: innerHeight,
        }),
        localSlot,
      )
      if (dead) {
        view.dispose()
        return
      }
      sim.current = s
      graphics.current = view.setGraphics
      adjustZoom.current = (delta, reset) => {
        const next = view.setZoom(reset ? survivalZoom.default : view.getZoom() + delta)
        setZoomState(next)
      }
      setZoomState(view.getZoom())
      view.setGraphics(prefs.current)
      addEventListener('resize', view.resize)
      let acc = 0,
        cool = 0,
        offeredAt = 0,
        lastOfferKey = '',
        until = performance.now() + 5200
      function announce(notice: Notice, seconds: number) {
        say(notice)
        until = performance.now() + seconds * 1000
      }
      function labelOf(heroSlot?: number) {
        const idx = heroSlot ?? localSlot
        const member = roster.current?.find((m) => m.slot === idx)
        if (member) return member.name
        const h = s.heroes[idx]
        return h ? getChar(h.character).name : 'Teammate'
      }
      function events() {
        const listener = s.heroes[localSlot] ?? s.hero
        for (const e of s.events) {
          view.event(e)
          audio?.event(e, listener)
          if (e.type === 'horde')
            announce({ tag: 'Warning', text: 'Horde incoming', tone: 'horde' }, 2.2)
          else if (e.type === 'elite')
            announce({ tag: 'Warning', text: 'Elite rapture', tone: 'boss' }, 2.6)
          else if (e.type === 'boss')
            announce({ tag: 'Boss rapture', text: bossName(e.kind ?? 'boss'), tone: 'boss' }, 3.4)
          else if (e.type === 'down')
            announce({ tag: 'Squad', text: `${labelOf(e.slot)} is down`, tone: 'boss' }, 2.6)
          else if (e.type === 'revive')
            announce({ tag: 'Squad', text: `${labelOf(e.slot)} revived`, tone: 'horde' }, 2.2)
          else if (e.type === 'levelup') offeredAt = performance.now()
          else if (e.type === 'hurt' && (e.slot === undefined || e.slot === localSlot) && wound.current)
            wound.current.animate(
              [{ opacity: prefs.current.reducedFlashes ? 0.35 : 0.9 }, { opacity: 0 }],
              {
                duration: 420,
                easing: 'ease-out',
              },
            )
        }
      }
      let recorded = false
      function finished() {
        if (online || recorded || (s.phase !== 'won' && s.phase !== 'lost')) return
        recorded = true
        record(survivalResult(s))
        sound.finish(s.phase === 'won')
        show('Over')
      }
      pick.current = (i) => {
        // A thumb already on its way down must not choose a card.
        if (state.current !== 'Play' || performance.now() - offeredAt < 320) return
        if (online) {
          const mine = s.heroes[localSlot] ?? s.hero
          if (!mine.choices[i]) return
          online.pickUpgrade(i)
          audio?.pick()
          offeredAt = performance.now()
          paint((n) => n + 1)
          return
        }
        if (!chooseUpgrade(s, i)) return
        audio?.pick()
        if (s.phase === 'levelup') offeredAt = performance.now()
        paint((n) => n + 1)
      }
      const advance = (dt: number) => {
        acc = Math.min(0.25, acc + dt)
        while (acc >= 1 / 60) {
          acc -= 1 / 60
          stepSurvival(s, input.read())
          events()
          if (s.phase !== 'live') {
            acc = 0
            if (s.phase === 'levelup') input.clear()
            break
          }
        }
      }
      stage.match = (dt) => {
        input.poll(state.current === 'Play' || state.current === 'Paused', dt)
        const currentPhase = state.current
        if (online) {
          const move = currentPhase === 'Play' ? input.read() : { x: 0, z: 0 }
          online.input({ x: move.x, z: move.z, aimX: 0, aimZ: 1 })
          const sampled = online.sampleSurvival()
          if (sampled?.events.length) events()
          const mine = s.heroes[localSlot] ?? s.hero
          const key = `${s.level}:${mine.pendingLevels}:${mine.choices.join(',')}`
          if (key !== lastOfferKey) {
            lastOfferKey = key
            if (mine.choices.length) offeredAt = performance.now()
          }
          if (until && performance.now() > until) {
            until = 0
            say(undefined)
          }
          view.draw(stage.renderer, dt, 0)
        } else {
          if (currentPhase === 'Play' && s.phase === 'live') advance(dt)
          finished()
          if (until && performance.now() > until) {
            until = 0
            say(undefined)
          }
          const held = state.current === 'Paused' || state.current === 'Graphics'
          view.draw(stage.renderer, held || s.phase === 'levelup' ? 0 : dt, s.phase === 'live' ? acc : 0)
        }
        cool -= dt
        if (cool <= 0 || s.phase !== 'live') {
          cool = 0.1
          paint((n) => n + 1)
        }
      }
      cleanup = () => {
        stage.match = undefined
        removeEventListener('resize', view.resize)
        delete stage.renderer.domElement.dataset.mapTextures
        view.dispose()
      }
      stage.renderer.domElement.dataset.mapTextures = view.textures()
      if (import.meta.env.DEV && new URLSearchParams(location.search).has('debug')) {
        const { attachSurvivalDebug } = await import('./debug')
        if (dead) return
        attachSurvivalDebug(s, view, stage, events)
      }
      say({
        text:
          s.heroes.length > 1
            ? 'Stay near downed teammates to revive them.'
            : 'Keep moving. Your weapons fire on their own.',
      })
      show(document.hidden && !online ? 'Paused' : 'Play')
    }
    void load().catch((error) => {
      console.error(error)
      if (!dead) show('Failed')
    })
    return () => {
      dead = true
      document.removeEventListener('visibilitychange', hide)
      document.removeEventListener('fullscreenchange', guard)
      removeEventListener('resize', guard)
      sim.current = null
      graphics.current = null
      adjustZoom.current = () => {}
      controls.current = null
      pick.current = () => {}
      cleanup()
      input.dispose()
      sound.track = 'Play'
    }
  }, [run])
  useEffect(() => graphics.current?.(p), [p])

  const s = sim.current
  const mine = s ? (s.heroes[localSlot] ?? s.hero) : undefined
  const coop = !!online || (s?.heroes.length ?? 1) > 1
  const offer =
    phase === 'Play' && s && mine
      ? coop
        ? s.phase === 'live' && !mine.downed && mine.choices.length > 0
          ? mine.choices
          : undefined
        : s.phase === 'levelup'
          ? s.choices
          : undefined
      : undefined
  useEffect(() => {
    if (!offer) return
    const key = (e: KeyboardEvent) => {
      const i = ['1', '2', '3'].indexOf(e.key)
      if (i >= 0 && !e.repeat) pick.current(i)
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [offer])
  useGamepadNav({
    enabled:
      phase === 'Paused' || phase === 'Graphics' || phase === 'Failed' || phase === 'Over' || !!offer,
    vibration: p.gamepadVibration,
    onActivate: () => sound.unlock(),
    onStart: () => {
      if (phase === 'Over') retry((n) => n + 1)
    },
    onBack: () => {
      if (phase === 'Over' || phase === 'Failed') exit()
      else if (phase === 'Paused' || phase === 'Graphics') pause()
    },
  })

  const seconds = s ? s.tick / 60 : 0
  const endless = s ? s.endless : p.map === 1
  const mapName = rules.survival.maps[endless ? 1 : 0]
  const boss = s?.enemies.find((e) => isBoss(e.kind)) ?? s?.enemies.find((e) => e.kind === 'elite')
  return (
    <div className={'survival' + (p.motion ? '' : ' still')}>
      <div className="sv-zone" ref={zone} />
      <div className="sv-stick" ref={base} data-on="false" aria-hidden="true">
        <i ref={knob} />
      </div>
      <div className="sv-wound" ref={wound} aria-hidden="true" />
      {s && phase !== 'Loading' && phase !== 'Failed' && (
        <Hud
          s={s}
          localSlot={localSlot}
          members={members}
          seconds={seconds}
          zoom={zoom}
          zoomBy={(delta) => adjustZoom.current(delta)}
          pause={() => show('Paused')}
          playing={phase === 'Play' && (!offer || coop)}
        />
      )}
      {s && mine && coop && mine.downed && phase === 'Play' && s.phase === 'live' && (
        <div className="sv-downed" role="status">
          <HeartPulse aria-hidden="true" />
          <div>
            <b>{mine.reviveProgress > 0 ? 'Reviving…' : 'Downed'}</b>
            <span>
              {mine.reviveProgress > 0
                ? `${Math.round(mine.reviveProgress * 100)}% — Teammate stabilizing you`
                : 'A teammate can revive you by standing nearby'}
            </span>
          </div>
        </div>
      )}
      {s && phase === 'Play' && boss && (
        <div
          className="sv-boss"
          role="progressbar"
          aria-label={(isBoss(boss.kind) ? bossName(boss.kind) : 'Elite rapture') + ' health'}
          aria-valuenow={Math.round((Math.max(0, boss.hp) / boss.maxHp) * 100)}
        >
          <b>
            <Skull aria-hidden="true" />
            {isBoss(boss.kind) ? bossName(boss.kind) : 'Elite rapture'}
            <small>{Math.ceil((Math.max(0, boss.hp) / boss.maxHp) * 100)}%</small>
          </b>
          <span className="sv-track">
            <i style={{ scale: `${Math.max(0, boss.hp / boss.maxHp)} 1` }} />
          </span>
        </div>
      )}
      {phase === 'Play' && notice && !offer && (
        <div className={'sv-notice ' + (notice.tone ?? 'tip')} role="status" key={notice.text}>
          {notice.tag && (
            <small>
              <TriangleAlert aria-hidden="true" /> {notice.tag}
            </small>
          )}
          <b>{notice.text}</b>
        </div>
      )}
      {offer && s && (
        <LevelUp
          s={s}
          offer={offer}
          coop={coop}
          queued={mine?.pendingLevels ?? 0}
          pick={(i) => pick.current(i)}
        />
      )}
      {phase === 'Loading' && (
        <div className="veil match-loading">
          <div className="load-stage" role="status">
            Preparing {mapName}
            <i />
          </div>
          <button onClick={exit}>
            <ArrowLeft /> Lobby
          </button>
        </div>
      )}
      {phase === 'Paused' && s && (
        <div
          className={'veil pause-menu' + (p.motion ? '' : ' still')}
          role="dialog"
          aria-modal="true"
          aria-labelledby="sv-pause-title"
        >
          <article>
            <div className="pause-heading">
              <h2 id="sv-pause-title">
                <Pause fill="currentColor" /> Paused
              </h2>
              <button aria-label="Close menu" onClick={resume}>
                <X />
              </button>
            </div>
            <div className="pause-sheet">
              <div className="pause-summary">
                <div className="pause-banner">
                  <img src={versionedAsset(getChar(s.hero.character).portrait)} alt="" />
                  <div className="pause-mode">
                    {coop ? <Users /> : <Crosshair />} {rules.survival.name}{' '}
                    <span>
                      {(coop ? `Co-Op · ${s.heroes.length} players` : 'Solo') +
                        (s.endless ? ' · Endless' : '')}
                    </span>
                  </div>
                  <h3>{mapName}</h3>
                  <div className="pause-stats">
                    <span>Level {s.level}</span>
                    <span>{s.kills === 1 ? '1 kill' : s.kills.toLocaleString() + ' kills'}</span>
                    <span>
                      <Timer /> {clock(seconds)}
                    </span>
                  </div>
                </div>
                <Loadout s={s} />
                <p className="pause-goal">
                  <Crosshair />
                  {online
                    ? s.endless
                      ? 'Online endless run continues while paused. Stay near downed teammates to revive them.'
                      : 'Online match continues while paused. Stay near downed teammates to revive them.'
                    : goal(s, seconds)}
                </p>
              </div>
              <div className="pause-actions">
                <button className="primary go" autoFocus onClick={resume}>
                  Resume <ChevronsRight />
                </button>
                <button className="menu-tile" onClick={() => show('Graphics')}>
                  <Monitor aria-hidden="true" />
                  Graphics
                  <Monitor className="watermark" aria-hidden="true" />
                </button>
                {!online && (
                  <button className="menu-tile" onClick={() => retry((n) => n + 1)}>
                    <RotateCcw aria-hidden="true" />
                    Restart
                    <RotateCcw className="watermark" aria-hidden="true" />
                  </button>
                )}
                {online && leader && (
                  <button className="menu-tile" onClick={() => online.cancel()}>
                    <Ban aria-hidden="true" />
                    Cancel match
                    <Ban className="watermark" aria-hidden="true" />
                  </button>
                )}
                <button className="pause-secondary solo-exit" onClick={exit}>
                  <House /> {online ? 'Leave match' : 'Lobby'}
                </button>
              </div>
            </div>
          </article>
        </div>
      )}
      {phase === 'Graphics' && (
        <PauseGraphics p={p} patch={patch} online={!!online} back={() => show('Paused')} />
      )}
      {(phase === 'Over' || phase === 'Failed') && (
        <div
          className={
            'veil briefing sv-over' +
            (phase === 'Over' ? (s?.phase === 'won' ? ' over-win' : ' over-loss') : '')
          }
          role="dialog"
          aria-modal="true"
          aria-labelledby="sv-over-title"
        >
          <article>
            <div className="deployment">
              <Crosshair /> {rules.survival.name}
              <span />
              <User /> {endless ? 'Solo · Endless' : 'Solo'}
            </div>
            {phase === 'Failed' || !s ? (
              <>
                <h2 id="sv-over-title">Unable to load</h2>
                <p>Map or character data could not be loaded. Try again or return to the lobby.</p>
              </>
            ) : (
              <>
                <div className="pause-banner">
                  <img src={versionedAsset(getChar(s.hero.character).portrait)} alt="" />
                  <div className="pause-mode">{mapName}</div>
                  <h2 id="sv-over-title">{s.phase === 'won' ? 'CITY SECURED' : 'OVERRUN'}</h2>
                  <p>
                    {s.phase === 'won'
                      ? `You outlasted the raptures. ${midBoss} and ${finalBoss} are down.`
                      : s.endless
                        ? `You held the city for ${clock(seconds)} against the endless swarm.`
                        : seconds >= survivalRules.seconds
                          ? `You reached extraction, but ${namesOf(standingBosses(s)) || finalBoss} still held the city.`
                          : `The raptures caught you ${clock(survivalRules.seconds - seconds)} short of extraction.`}
                  </p>
                </div>
                <dl className="sv-stats">
                  {[
                    ['Survived', clock(seconds)],
                    ['Level', s.level],
                    ['Kills', s.kills.toLocaleString()],
                    ['Damage', Math.round(s.damage).toLocaleString()],
                    ['XP earned', '+' + survivalResult(s).xp],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
                <Loadout s={s} />
              </>
            )}
            <div className="brief-buttons">
              <button className="primary go" autoFocus onClick={() => retry((n) => n + 1)}>
                <RotateCcw />
                {phase === 'Failed' ? 'Try again' : 'Play Again'}
              </button>
              <button onClick={exit}>
                <ArrowLeft />
                Return to Lobby
              </button>
            </div>
          </article>
        </div>
      )}
    </div>
  )
}

function LevelUp({
  s,
  offer,
  coop,
  queued,
  pick,
}: {
  s: Run
  offer: Run['choices']
  coop: boolean
  queued: number
  pick: (i: number) => void
}) {
  return (
    <div
      className={'veil pause-menu sv-levelup' + (coop ? ' coop' : '')}
      role="dialog"
      aria-modal={!coop}
      aria-labelledby="sv-level-title"
    >
      <article>
        <div className="pause-heading">
          <h2 id="sv-level-title">
            <ChevronsUp /> Level {s.level}
          </h2>
          <small>
            Choose one upgrade
            {queued > 0 ? ` · +${queued} queued` : ''}
          </small>
        </div>
        <div className="sv-cards" key={s.level}>
          {offer.map((id, i) => {
            const Icon = iconOf(s, id)
            const { level, max, lines } = describe(s, id)
            const kind = id === 'heal' ? 'Supply' : isWeapon(id) ? 'Weapon' : 'Passive'
            return (
              <button
                key={id + i}
                className={'sv-card ' + kind.toLowerCase()}
                style={{ '--i': i } as CSSProperties}
                onClick={() => pick(i)}
              >
                <span className="sv-art">
                  <Icon className="watermark" aria-hidden="true" />
                  <Icon aria-hidden="true" />
                  <span className="sv-kind">{kind}</span>
                  <span className={'sv-rank' + (level === 1 ? ' fresh' : max ? ' max' : '')}>
                    {level === 0 ? 'Bonus' : max ? 'Max' : level === 1 ? 'New' : 'LV ' + level}
                  </span>
                </span>
                <span className="sv-body">
                  <b>{nameOf(s, id)}</b>
                  {level > 0 && (
                    <span className="sv-pips" aria-hidden="true">
                      {Array.from({ length: maxLevel[id] }, (_, n) => (
                        <i key={n} className={n < level - 1 ? 'on' : n === level - 1 ? 'next' : ''} />
                      ))}
                    </span>
                  )}
                  <span className="sv-lines">
                    {lines.map((line) =>
                      'text' in line ? (
                        <span key={line.text}>{line.text}</span>
                      ) : (
                        <span className="sv-stat" key={line.label}>
                          {line.label}{' '}
                          <span>
                            {line.from && (
                              <>
                                {line.from} <ChevronsRight role="img" aria-label="to" />{' '}
                              </>
                            )}
                            <b>{line.to}</b>
                          </span>
                        </span>
                      ),
                    )}
                  </span>
                </span>
                <span className="sv-select">
                  <kbd aria-hidden="true">{i + 1}</kbd> Select
                </span>
              </button>
            )
          })}
        </div>
      </article>
    </div>
  )
}

function Loadout({ s }: { s: Run }) {
  const row = (
    items: { id: Run['weapons'][number]['id'] | Run['passives'][number]['id']; level: number }[],
    size: number,
    kind: string,
  ) => (
    <div className={'sv-slots ' + kind}>
      {Array.from({ length: size }, (_, i) => {
        const item = items[i]
        if (!item) return <span className="empty" key={i} />
        const Icon = iconOf(s, item.id)
        return (
          <span key={i} title={nameOf(s, item.id) + ', level ' + item.level}>
            <Icon aria-label={nameOf(s, item.id)} />
            <b>{item.level}</b>
          </span>
        )
      })}
    </div>
  )
  return (
    <div className="sv-loadout">
      {row(s.weapons, survivalRules.weaponSlots, 'weapons')}
      {row(s.passives, survivalRules.passiveSlots, 'passives')}
    </div>
  )
}

function Hud({
  s,
  localSlot,
  members,
  seconds,
  zoom,
  zoomBy,
  pause,
  playing,
}: {
  s: Run
  localSlot: number
  members?: readonly Room['players'][number][]
  seconds: number
  zoom: number
  zoomBy: (delta: number) => void
  pause: () => void
  playing: boolean
}) {
  const hero = s.heroes[localSlot] ?? s.hero
  const teammates = s.heroes.filter((h) => h.slot !== hero.slot)
  const health = Math.max(0, hero.hp / hero.maxHp)
  const late = !s.endless && seconds >= survivalRules.seconds
  const bosses = standingBosses(s),
    kinds = new Set(bosses.map((e) => e.kind))
  return (
    <div className="sv-hud" aria-hidden={!playing}>
      <div className="sv-left">
        <div className="sv-vitals">
          <div className="sv-portrait">
            <img src={versionedAsset(getChar(hero.character).portrait)} alt="" />
            <b>
              <small>LV</small> {s.level}
            </b>
          </div>
          <div className="sv-readout">
            <div className={'sv-hp' + (health < 0.3 || hero.downed ? ' low' : '')}>
              <b>
                {hero.downed ? (
                  'DOWN'
                ) : (
                  <>
                    {Math.ceil(hero.hp)}
                    <small>/{hero.maxHp}</small>
                  </>
                )}
              </b>
              <span className="sv-track">
                <i style={{ scale: `${hero.downed ? hero.reviveProgress : health} 1` }} />
              </span>
            </div>
            <div
              className="sv-xp"
              role="progressbar"
              aria-label="Level progress"
              aria-valuenow={Math.round((s.xp / s.xpNext) * 100)}
            >
              <b>XP</b>
              <span className="sv-track">
                <i style={{ scale: `${Math.min(1, s.xp / s.xpNext)} 1` }} />
              </span>
            </div>
          </div>
          <Loadout s={s} />
        </div>
        {teammates.length > 0 && (
          <div className="sv-squad" aria-label="Squad status">
            {teammates.map((mate) => {
              const label =
                members?.find((m) => m.slot === mate.slot)?.name ?? getChar(mate.character).name
              const pct = Math.max(0, mate.hp / mate.maxHp)
              return (
                <div className={'sv-mate' + (mate.downed ? ' downed' : '')} key={mate.slot}>
                  <img src={versionedAsset(getChar(mate.character).portrait)} alt="" />
                  <div>
                    <span>
                      <b>{label}</b>
                      {mate.downed && (
                        <small>
                          {mate.reviveProgress > 0
                            ? `REV ${Math.round(mate.reviveProgress * 100)}%`
                            : 'DOWN'}
                        </small>
                      )}
                    </span>
                    <span className="sv-track">
                      <i style={{ scale: `${mate.downed ? mate.reviveProgress : pct} 1` }} />
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
      <div className={'sv-clock' + (late ? ' late' : s.endless ? ' endless' : '')}>
        <small>{s.endless ? 'Endless' : late ? 'Final target' : 'Extraction'}</small>
        <b>
          {s.endless
            ? clock(seconds)
            : late
              ? `Beat ${kinds.size > 1 ? 'both bosses' : namesOf(bosses) || finalBoss}`
              : clock(survivalRules.seconds - seconds)}
        </b>
      </div>
      <div className="sv-right">
        <span className="sv-kills">
          <Skull aria-hidden="true" />
          <b>{s.kills.toLocaleString()}</b>
          <small>{s.kills === 1 ? 'Kill' : 'Kills'}</small>
        </span>
        {playing && (
          <div className="sv-zoom" role="group" aria-label="Camera zoom">
            <button
              aria-label="Zoom out"
              title="Zoom out (-)"
              disabled={zoom >= 1.31}
              onClick={() => zoomBy(0.15)}
            >
              <ZoomOut />
            </button>
            <button
              aria-label="Zoom in"
              title="Zoom in (+)"
              disabled={zoom <= 0.56}
              onClick={() => zoomBy(-0.15)}
            >
              <ZoomIn />
            </button>
          </div>
        )}
        {playing && (
          <button aria-label="Pause" onClick={pause}>
            <Pause fill="currentColor" />
          </button>
        )}
      </div>
    </div>
  )
}
