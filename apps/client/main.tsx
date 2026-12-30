import { ArrowLeft, RotateCcw, Star } from 'lucide-react'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { DefaultLoadingManager } from 'three'
import { versionedAsset } from '../../packages/assets/version'
import { startGraphics } from './graphics'
import { GraphicsAdvisory, GraphicsUnavailable, UpdatedNotice, UpdateWarning } from './SiteWarning'
import { useBuildUpdate } from './useBuildUpdate'
import '@fontsource/barlow/latin-600.css'
import '@fontsource/barlow/latin-800.css'
import '@fontsource/kanit/latin-900-italic.css'
import '@fontsource/kanit/latin-800.css'
import './menu-theme.css'
import './style.css'
import { Sound } from '../../packages/audio'
import { gamepadGlyph } from '../../packages/engine/gamepad'
import { Stage } from '../../packages/engine/stage'
import { connect, type OnlineSession, type RequestRoom, type Room } from '../../packages/networking'
import { award, mergeProfiles, type Profile, type Result, read, save } from '../../packages/progression'
import { defaultZombieMap } from '../../packages/simulation/maps'
import type { OfficialMinigameId } from '../../packages/simulation/minigames/catalog'
import type { Survival as SurvivalState } from '../../packages/simulation/survival'
import { type Match, rules } from '../../packages/simulation/types'
import { useGamepadNav, useGamepadStatus } from './features/gamepad/useGamepad'
import { Lobby, LobbyHeader, type Popup } from './features/lobby/Lobby'
import { Career, Discover, Locker, modeLabel, Settings } from './features/lobby/menu'
import {
  type CloudSession,
  discordLoginUrl,
  fetchCloudSession,
  logoutCloudSession,
  pushCloudProfile,
} from './features/party/cloud'
import { bootDiscordActivity, isDiscordActivity } from './features/party/discord'
import { PartyLobby } from './features/party/PartyLobby'
import { Battle } from './features/play/play'
import { Survival, survivalResult } from './features/survival/Survival'
import { HudEditor } from './features/touch/LazyHudEditor'
import { enterMobileFullscreen, MobileGuard } from './features/touch/MobileGuard'

const MechaPatrolDriftView = lazy(() => import('./features/minigames/mecha-patrol-drift'))

DefaultLoadingManager.setURLModifier(versionedAsset)
document.documentElement.style.setProperty('--mode-art', `url("${versionedAsset('/modes.webp')}")`)
const initial = read()
const sound = new Sound(initial)
let notify = (s: string) => console.warn(s)
// The store and live events are paused. Keep previous unlocks and balances intact.
const pages = new Set(['Play', 'Discover', 'Locker', 'Career', 'Settings', 'Social'])
const flags = new URLSearchParams(location.search)
const invite = flags.get('room') ?? ''
let session: OnlineSession | undefined
function App({ stage, limitedGraphics }: { stage: Stage; limitedGraphics: boolean }) {
  const [showGraphicsWarning, setShowGraphicsWarning] = useState(limitedGraphics)
  const buildUpdate = useBuildUpdate()
  const [p, set] = useState(
      invite && rules[initial.mode].players === 1
        ? { ...initial, mode: 'zombies' as const, map: defaultZombieMap }
        : initial,
    ),
    [page, show] = useState(invite ? 'Social' : 'Play'),
    [error, warn] = useState(''),
    [status, statusChange] = useState('Local play'),
    [code, enter] = useState(invite),
    [room, update] = useState<Room>(),
    [game, start] = useState<{
      match?: Match
      survival?: SurvivalState
      slot: number
      devRange?: boolean
    }>(),
    [minigame, setMinigame] = useState<OfficialMinigameId>(),
    [result, finish] = useState<Result>(),
    [pop, open] = useState<Popup>(''),
    [muted, mute] = useState(false),
    [editingHud, setEditingHud] = useState(false),
    [cloud, setCloud] = useState<CloudSession>({
      configured: false,
      authenticated: false,
      user: null,
      profile: null,
    }),
    [syncState, setSyncState] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle'),
    [dismissedLogin, setDismissedLogin] = useState(() => sessionStorage.getItem('cf_guest') === '1')
  const cloudReady = useRef(false)
  notify = warn
  const patch = (v: Partial<Profile>) => {
    if (v.character && room && !room.playing) session?.outfit(v.character)
    if (v.map !== undefined && room && !room.playing && room.self === room.leader) session?.map(v.map)
    set((old) => ({ ...old, ...v }))
  }
  const [destination, returnTo] = useState('Play')
  const level = 1 + Math.floor(p.xp / 500)
  const gamepad = useGamepadStatus(p.gamepadPrompts)
  const navTabs = ['Play', 'Discover', 'Locker', 'Career'] as const
  function go(s: string) {
    // Parties only run room modes.
    if (s === 'Social' && rules[p.mode].players === 1) patch({ mode: 'zombies', map: defaultZombieMap })
    if (s === 'Discover' && page !== 'Discover') returnTo(page === 'Social' ? 'Social' : 'Play')
    open('')
    show(pages.has(s) ? s : 'Play')
    finish(undefined)
  }
  function leave() {
    session?.leave()
    session = undefined
    update(undefined)
    statusChange('Local play')
    start(undefined)
  }
  function play() {
    if (matchMedia('(pointer: coarse)').matches) void enterMobileFullscreen()
    leave()
    setMinigame(undefined)
    finish(undefined)
    open('')
    start({ slot: 0 })
  }
  function playMinigame(id: OfficialMinigameId) {
    leave()
    finish(undefined)
    open('')
    sound.track = ''
    setMinigame(id)
  }
  function launchDevRange() {
    if (!import.meta.env.DEV) return
    if (matchMedia('(pointer: coarse)').matches) void enterMobileFullscreen()
    leave()
    finish(undefined)
    open('')
    patch({ mode: 'zombies' })
    start({ slot: 0, devRange: true })
  }
  function buildResult(s: Match, slot: number): Result {
    const me = s.players[slot],
      win = s.winner === me.team
    const score = s.round
    return {
      mode: s.mode,
      win,
      score,
      kills: me.kills,
      at: Date.now(),
      seconds: Math.floor(s.tick / 60),
      xp: 40 + Math.min(100, me.kills * 4) + (win ? 60 : 0),
      online: !!session,
    }
  }
  function record(s: Match, slot: number) {
    const r = buildResult(s, slot)
    set((old) => award(old, r))
  }
  function complete(s: Match, slot: number) {
    const r = buildResult(s, slot)
    set((old) => award(old, r))
    start(undefined)
    finish(r)
    show('Results')
    sound.track = 'Play'
    sound.finish(r.win)
    stage.emote(r.win ? 'talk_2' : 'death')
  }
  function join(
    kind: RequestRoom['kind'],
    override?: {
      code?: string
      name?: string
      character?: string
      mode?: Profile['mode']
      map?: number
    },
  ) {
    leave()
    const solo = rules[override?.mode ?? p.mode].players === 1
    session = connect(
      {
        kind,
        code: override?.code ?? code,
        name: (override?.name ?? p.name) || 'Commander',
        mode: solo ? 'zombies' : (override?.mode ?? p.mode),
        map: solo ? defaultZombieMap : (override?.map ?? p.map),
        character: override?.character ?? p.character,
      },
      {
        status: statusChange,
        room: (r) => {
          update(r)
          patch({ mode: r.mode, map: r.map })
        },
        start: (match, slot) => {
          finish(undefined)
          start({ match, slot })
        },
        end: complete,
        survivalStart: (survival, slot) => {
          finish(undefined)
          start({ survival, slot })
        },
        survivalEnd: (survival, slot) => {
          const r = survivalResult(survival, Date.now(), true, slot)
          set((old) => award(old, r))
          start(undefined)
          finish(r)
          show('Results')
          sound.track = 'Play'
          sound.finish(r.win)
          stage.emote(r.win ? 'talk_2' : 'death')
        },
        cancel: () => {
          start(undefined)
          go('Social')
        },
      },
    )
  }
  useEffect(() => {
    let cancelled = false
    void fetchCloudSession().then(async (s) => {
      if (cancelled) return
      setCloud(s)
      if (isDiscordActivity() && s.clientId) {
        try {
          const booted = await bootDiscordActivity(s.clientId)
          if (cancelled || !booted) return
          setCloud({
            configured: true,
            clientId: s.clientId,
            authenticated: true,
            user: booted.user,
            profile: booted.profile,
            inventory: booted.inventory,
            updatedAt: booted.updatedAt,
          })
          let syncedProfile = booted.profile
          set((local) => {
            const merged = mergeProfiles(local, booted.profile)
            syncedProfile = merged
            void pushCloudProfile(merged).then((r) => {
              if (cancelled) return
              setSyncState(r ? 'synced' : 'error')
              if (r?.inventory) setCloud((c) => ({ ...c, inventory: r.inventory }))
            })
            return merged
          })
          cloudReady.current = true
          join('activity', {
            code: booted.instanceId,
            name: syncedProfile.name,
            character: syncedProfile.character,
            mode: syncedProfile.mode,
            map: syncedProfile.map,
          })
          show('Social')
        } catch (err) {
          console.warn('Discord Activity boot failed:', err)
        }
        return
      }
      if (s.authenticated && s.profile) {
        set((local) => {
          const merged = mergeProfiles(local, s.profile!)
          void pushCloudProfile(merged).then((r) => {
            if (cancelled) return
            setSyncState(r ? 'synced' : 'error')
            if (r?.inventory) setCloud((c) => ({ ...c, inventory: r.inventory }))
          })
          return merged
        })
        cloudReady.current = true
      }
    })
    return () => {
      cancelled = true
    }
  }, [])
  useEffect(() => {
    try {
      save(p)
    } catch {
      warn('Local storage is full. Changes are temporary.')
    }
    stage.set(p, page)
    sound.prefs = muted || minigame ? { ...p, volume: 0 } : p
    document.documentElement.style.setProperty('--scale', String(p.scale))
    if (!cloud.authenticated || !cloudReady.current) return
    setSyncState('syncing')
    const timer = setTimeout(() => {
      void pushCloudProfile(p).then((r) => {
        if (!r) {
          setSyncState('error')
          return
        }
        setSyncState('synced')
        if (r.inventory) setCloud((c) => ({ ...c, inventory: r.inventory }))
      })
    }, 600)
    return () => clearTimeout(timer)
  }, [p, page, muted, minigame, cloud.authenticated])

  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        game ||
        minigame ||
        (e.target instanceof Element && e.target.closest('dialog')) ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement
      )
        return
      if (e.code === 'Escape') {
        if (pop) open('')
        else go('Play')
      }
      if (e.code === 'KeyB' && !e.repeat && (page === 'Play' || page === 'Social'))
        open(pop === 'emotes' ? '' : 'emotes')
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [game, minigame, pop, page])
  useEffect(() => {
    stage.party(room?.players.filter((m) => m.slot !== room.self).map((m) => m.character) ?? [])
  }, [room])
  useGamepadNav({
    enabled: !game && !minigame && !editingHud,
    vibration: p.gamepadVibration,
    onActivate: () => sound.unlock(),
    onBack: () => {
      if (pop) {
        open('')
        return
      }
      const modal = document.querySelector<HTMLElement>('.discover .veil[role="dialog"]')
      if (modal) {
        const backBtn = Array.from(modal.querySelectorAll('button')).find((b) =>
          /back|close/i.test(b.textContent ?? ''),
        )
        if (backBtn) {
          backBtn.click()
          return
        }
      }
      const lockerBack = document.querySelector<HTMLElement>(
        '.emote-picker-back, .locker-style-back, .locker-popover, .emote-popover',
      )
      if (lockerBack) {
        if (lockerBack.matches('button')) lockerBack.click()
        else window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape' }))
        return
      }
      if (result) {
        go('Play')
        return
      }
      if (page !== 'Play') go('Play')
    },
    onTabStep: (step) => {
      if (pop || result) return
      const idx = navTabs.indexOf(page as (typeof navTabs)[number])
      const next = idx < 0 ? 0 : (idx + step + navTabs.length) % navTabs.length
      go(navTabs[next])
    },
    onStart: () => {
      if (pop) return
      if (result) {
        if (result.online) go('Social')
        else play()
        return
      }
      if (page === 'Play') {
        if (room) session?.ready(!room.players.find((m) => m.slot === room.self)?.ready)
        else play()
      }
    },
    onQuickEmote: () => {
      if (!result && (page === 'Play' || page === 'Social')) {
        open(pop === 'emotes' ? '' : 'emotes')
      }
    },
  })
  const props = { p, patch, go, play, emote: stage.emote }
  const hub = {
    ...props,
    page,
    room,
    muted,
    mute,
    pop,
    open,
    status,
    leave,
    devRange: import.meta.env.DEV ? launchDevRange : undefined,
    pad: gamepad.active,
    padFamily: gamepad.family,
    ready: () => session?.ready(!room?.players.find((m) => m.slot === room.self)?.ready),
    cloud,
    syncState,
    inActivity: isDiscordActivity(),
    loginDiscord: () => {
      location.href = discordLoginUrl()
    },
    logoutDiscord: () => {
      void logoutCloudSession().then(() => {
        cloudReady.current = false
        setCloud((c) => ({ ...c, authenticated: false, user: null, profile: null }))
        setSyncState('idle')
      })
    },
  }
  if (minigame === 'mecha-patrol-drift')
    return (
      <Suspense fallback={<div className="mpd-loading">Loading Mecha Patrol Drift…</div>}>
        <MechaPatrolDriftView
          muted={muted}
          onExit={() => {
            setMinigame(undefined)
            sound.track = 'Play'
            show('Discover')
          }}
        />
      </Suspense>
    )
  if (game && !game.match && !game.devRange && (game.survival || p.mode === 'survival'))
    return (
      <>
        <Survival
          p={p}
          patch={patch}
          stage={stage}
          sound={sound}
          online={game.survival ? session : undefined}
          leader={room?.self === room?.leader}
          initial={game.survival}
          slot={game.slot}
          members={room?.players}
          record={(r) => set((old) => award(old, r))}
          exit={() => {
            leave()
            go('Play')
          }}
        />
        <MobileGuard />
      </>
    )
  if (game)
    return (
      <>
        <Battle
          {...props}
          devRange={game.devRange}
          stage={stage}
          sound={sound}
          online={game.match ? session : undefined}
          leader={room?.self === room?.leader}
          initial={game.match}
          slot={game.slot}
          complete={complete}
          record={record}
          exit={() => {
            leave()
            go('Play')
          }}
          restart={() => start({ slot: 0, devRange: game.devRange })}
        />
        <MobileGuard />
      </>
    )
  return (
    <div className={'shell ' + page + (p.motion ? '' : ' still')}>
      {page !== 'Results' && <LobbyHeader {...hub} />}
      {(page === 'Play' || page === 'Social') && <Lobby {...hub} />}
      {page === 'Locker' && (
        <Locker {...props} inventory={cloud.authenticated ? cloud.inventory : undefined} />
      )}
      {page === 'Discover' && (
        <Discover {...props} destination={destination} playMinigame={playMinigame} />
      )}
      {page === 'Career' && <Career {...props} />}
      {page === 'Settings' && (
        <Settings {...props} gamepad={gamepad} openHudEditor={() => setEditingHud(true)} />
      )}
      {page === 'Social' && (
        <PartyLobby
          {...hub}
          key={room?.code ?? 'join'}
          session={session}
          code={code}
          enter={enter}
          join={join}
        />
      )}
      {result &&
        (() => {
          const isBest = p.history
            .slice(1)
            .every((h) => h.mode !== result.mode || h.score < result.score)
          const mins = Math.floor(result.seconds / 60)
          const secs = String(result.seconds % 60).padStart(2, '0')
          const xpInLevel = p.xp % 500
          const xpPct = Math.min(100, Math.round((xpInLevel / 500) * 100))
          const heading =
            result.mode === 'zombies'
              ? result.win
                ? 'Survived!'
                : 'Infected'
              : result.win
                ? 'Victory!'
                : 'Defeat'
          return (
            <main className={'panel results-card ' + (result.win ? 'win' : 'loss')}>
              <div className="results-banner">
                <div className="results-top">
                  <small>{modeLabel(result.mode)}</small>
                  {isBest && (
                    <span className="pb-badge">
                      <Star fill="currentColor" /> Personal best
                    </span>
                  )}
                </div>
                <h1>{heading}</h1>
              </div>
              <div className="results-stats">
                <div>
                  <span>
                    {result.mode === 'survival'
                      ? 'Squad Kills'
                      : result.mode === 'duel'
                        ? 'Score'
                        : 'Round'}
                  </span>
                  <b>{result.score}</b>
                </div>
                <div>
                  <span>{result.mode === 'duel' ? 'KOs' : 'Kills'}</span>
                  <b>{result.kills}</b>
                </div>
                <div>
                  <span>Time</span>
                  <b>
                    {mins}:{secs}
                  </b>
                </div>
              </div>
              <div className="results-xp">
                <div className="results-xp-head">
                  <span className="results-level">Level {level}</span>
                  <span className="reward">+{result.xp} XP</span>
                </div>
                <div
                  className="results-xp-track"
                  role="progressbar"
                  aria-valuenow={xpInLevel}
                  aria-valuemax={500}
                >
                  <i style={{ width: xpPct + '%' }} />
                </div>
                <div className="results-xp-sub">{xpInLevel} / 500 XP to next level</div>
              </div>
              <div className="row results-actions">
                <button onClick={() => go('Play')}>
                  <ArrowLeft /> Lobby
                </button>
                <button className="primary" onClick={() => (result.online ? go('Social') : play())}>
                  <RotateCcw /> {result.online ? 'Party' : 'Replay'}
                </button>
              </div>
            </main>
          )
        })()}
      {error && (
        <button
          className="error"
          onClick={() => {
            warn('')
            patch({ character: 'c010_00' })
          }}
        >
          {error} • Restore Rapi
        </button>
      )}
      {editingHud && (
        <HudEditor
          p={p}
          onSave={(hudLayout) => patch({ hudLayout })}
          onClose={() => setEditingHud(false)}
        />
      )}
      {!cloud.authenticated && cloud.configured && !dismissedLogin && !isDiscordActivity() && (
        <div className="popup pop-account sync-prompt" role="dialog" aria-label="Discord sign in">
          <div className="pop-title">Sync with Discord</div>
          <p>Sign in with Discord to sync your Enikk inventory, gems, and loadouts.</p>
          <button
            className="primary"
            onClick={() => {
              location.href = discordLoginUrl()
            }}
          >
            Sign in with Discord
          </button>
          <button
            onClick={() => {
              sessionStorage.setItem('cf_guest', '1')
              setDismissedLogin(true)
            }}
          >
            Continue as guest
          </button>
        </div>
      )}
      {showGraphicsWarning && <GraphicsAdvisory dismiss={() => setShowGraphicsWarning(false)} />}
      {!room &&
        !editingHud &&
        !session &&
        (buildUpdate.available ? (
          <UpdateWarning refresh={buildUpdate.refresh} />
        ) : (
          buildUpdate.applied && <UpdatedNotice dismiss={buildUpdate.dismiss} />
        ))}
      {gamepad.active && !editingHud && (
        <div className="pad-bar" aria-hidden="true">
          <span>
            <kbd>{gamepadGlyph('confirm', gamepad.family)}</kbd> Select
          </span>
          <span>
            <kbd>{gamepadGlyph('back', gamepad.family)}</kbd> Back
          </span>
          {!pop && !result && (
            <span>
              <kbd>{gamepadGlyph('prevTab', gamepad.family)}</kbd>
              <kbd>{gamepadGlyph('nextTab', gamepad.family)}</kbd> Tabs
            </span>
          )}
          {(page === 'Play' || page === 'Social') && !pop && !result && (
            <span>
              <kbd>{gamepadGlyph('skill', gamepad.family)}</kbd> Emotes
            </span>
          )}
          {page === 'Play' && !pop && !result && (
            <span>
              <kbd>{gamepadGlyph('pause', gamepad.family)}</kbd> {room ? 'Ready' : 'Play'}
            </span>
          )}
        </div>
      )}
      <MobileGuard />
    </div>
  )
}
const root = createRoot(document.getElementById('app')!)
const graphics = startGraphics(document.querySelector<HTMLCanvasElement>('#world')!)
if (graphics) {
  window.addEventListener('pointerdown', sound.unlock, { once: true })
  window.addEventListener('click', (e) => {
    if (e.target instanceof Element && e.target.closest('button')) sound.click()
  })
  const stage = new Stage(initial, graphics.renderer, (s) => notify(s), sound.dance)
  const app = <App stage={stage} limitedGraphics={graphics.limited} />
  if (flags.has('perf')) {
    void import('../../packages/engine/perf')
      .then(async ({ Perf }) => {
        stage.perf = new Perf(stage.renderer)
        if (flags.has('bench')) {
          const { Benchmark } = await import('./features/dev/benchmark')
          root.render(<Benchmark stage={stage} sound={sound} original={initial} />)
        } else root.render(app)
      })
      .catch((error) => {
        console.error('Unable to start performance tools', error)
        root.render(app)
      })
  } else root.render(app)
} else {
  root.render(<GraphicsUnavailable />)
}
if (import.meta.env.PROD && 'serviceWorker' in navigator)
  navigator.serviceWorker
    .register('/sw', { updateViaCache: 'none' })
    .catch(() => notify('Offline cache unavailable'))
