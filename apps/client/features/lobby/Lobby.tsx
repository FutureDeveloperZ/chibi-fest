import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  Cloud,
  Compass,
  Crosshair,
  Crown,
  Gamepad2,
  Gauge,
  Images,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  Plus,
  Settings,
  Shirt,
  Smile,
  Star,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { versionedAsset } from '../../../../packages/assets/version'
import { roster } from '../../../../packages/characters'
import { type GamepadFamily, gamepadGlyph } from '../../../../packages/engine/gamepad'
import type { Room } from '../../../../packages/networking'
import { lineup } from '../../../../packages/plaza/layout'
import { rules } from '../../../../packages/simulation/types'
import type { CloudSession } from '../party/cloud'
import { EmoteWheel } from './EmoteWheel'
import { Art, getChar, type MenuProps } from './menu'
import './lobby.css'

const tabs = [
  ['Play', Gamepad2],
  ['Discover', Compass],
  ['Locker', Shirt],
  ['Career', Trophy],
] as const
export type Popup = 'menu' | 'account' | 'emotes' | 'backdrop' | ''
export type LobbyProps = MenuProps & {
  page: string
  status: string
  room?: Room
  muted: boolean
  mute: (next: boolean) => void
  pop: Popup
  open: (s: Popup) => void
  ready: () => void
  leave: () => void
  devRange?: () => void
  cloud?: CloudSession
  syncState?: 'idle' | 'syncing' | 'synced' | 'error'
  inActivity?: boolean
  loginDiscord?: () => void
  logoutDiscord?: () => void
  pad?: boolean
  padFamily?: GamepadFamily
}

function PopupMenu(props: LobbyProps) {
  const {
    pop,
    page,
    open,
    p,
    patch,
    go,
    status,
    emote,
    cloud,
    syncState,
    inActivity,
    loginDiscord,
    logoutDiscord,
  } = props
  useEffect(() => {
    if (!pop || pop === 'emotes') return
    const outside = (e: PointerEvent) => {
      if (e.target instanceof Element && !e.target.closest('.popup,[aria-expanded]')) open('')
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [pop, open])
  if (pop === 'emotes')
    return (
      <EmoteWheel
        slots={p.emoteSlots}
        close={() => open('')}
        play={emote}
        pad={!!props.pad}
        padFamily={props.padFamily}
      />
    )
  if (!pop) return null
  return (
    <div className={'popup pop-' + pop} role="dialog" aria-label={pop}>
      <div className="pop-title">
        {pop === 'backdrop' ? 'Lobby scene' : pop === 'account' ? p.name || 'Commander' : pop}
        <button aria-label="Close" onClick={() => open('')}>
          <X />
        </button>
      </div>
      {pop === 'menu' ? (
        <>
          {tabs.map(([label, Icon]) => (
            <button key={label} onClick={() => go(label)}>
              <Icon />
              {label}
              {page === label && <Check />}
            </button>
          ))}
          <button onClick={() => go('Social')}>
            <Users />
            Party
          </button>
        </>
      ) : pop === 'account' ? (
        <>
          <p>{status}</p>
          {cloud?.authenticated && cloud.user ? (
            <>
              <p>
                <Cloud /> {cloud.user.globalName || cloud.user.username} ·{' '}
                {syncState === 'syncing'
                  ? 'Syncing…'
                  : syncState === 'error'
                    ? 'Sync failed'
                    : 'Cloud synced'}
              </p>
              {cloud.inventory && (
                <p>
                  💎 {cloud.inventory.gems.toLocaleString()} · 🎟️ {cloud.inventory.tickets} ·{' '}
                  {Object.keys(cloud.inventory.units).length} units
                </p>
              )}
              {!inActivity && (
                <button
                  onClick={() => {
                    logoutDiscord?.()
                    open('')
                  }}
                >
                  <LogOut />
                  Sign out of Discord
                </button>
              )}
            </>
          ) : !inActivity && cloud?.configured ? (
            <button
              onClick={() => {
                loginDiscord?.()
              }}
            >
              <LogIn />
              Sign in with Discord
            </button>
          ) : null}
          <button onClick={() => go('Career')}>
            <Trophy />
            Edit profile
          </button>
          <button onClick={() => go('Social')}>
            <Users />
            Party
          </button>
        </>
      ) : pop === 'backdrop' ? (
        (['Operations', 'Lantern Pier'] as const).map((n) => (
          <button
            key={n}
            aria-pressed={p.backdrop === n}
            onClick={() => {
              patch({ backdrop: n })
              open('')
            }}
          >
            <span
              className="backdrop-preview"
              style={{
                backgroundImage:
                  'url(' +
                  versionedAsset(
                    '/plaza/' + (n === 'Operations' ? 'operations' : 'twilight') + '.webp',
                  ) +
                  ')',
              }}
            />
            {n}
            {p.backdrop === n && <Check />}
          </button>
        ))
      ) : null}
    </div>
  )
}

export function LobbyHeader(props: LobbyProps) {
  const { p, go, muted, mute, page, room, pop, open } = props
  const toggle = (name: Popup) => () => open(pop === name ? '' : name)
  const hero = getChar(p.character)
  return (
    <>
      <header className="festival-nav">
        <button className="brand" aria-label="Chibi Fest" onClick={() => go('Play')}>
          <i>CHIBI</i>
          <i>
            FEST
            <Star fill="currentColor" />
          </i>
        </button>
        <nav aria-label="Main navigation">
          {props.pad && <kbd className="nav-bumper">{gamepadGlyph('prevTab', props.padFamily)}</kbd>}
          {tabs.map(([n, Icon]) => (
            <button
              className={page === n ? 'selected' : ''}
              aria-current={page === n ? 'page' : undefined}
              key={n}
              onClick={() => go(n)}
            >
              <Icon />
              {n}
            </button>
          ))}
          {props.pad && <kbd className="nav-bumper">{gamepadGlyph('nextTab', props.padFamily)}</kbd>}
        </nav>
        <div className="tools">
          <button
            title="Toggle audio"
            className="icon mute"
            aria-pressed={muted}
            onClick={() => mute(!muted)}
          >
            {muted ? <VolumeX /> : <Volume2 />}
          </button>
          <button
            className="icon"
            title="Lobby scene"
            aria-expanded={pop === 'backdrop'}
            onClick={toggle('backdrop')}
          >
            <Images />
          </button>
          <button
            className="icon"
            title="Social"
            aria-pressed={page === 'Social'}
            onClick={() => go(page === 'Social' ? 'Play' : 'Social')}
          >
            <Users />
            {!!room?.social.incoming.length && <b>{room.social.incoming.length}</b>}
          </button>
          <button
            className="icon"
            title="Settings"
            aria-pressed={page === 'Settings'}
            onClick={() => go('Settings')}
          >
            <Settings />
          </button>
          <button
            className="commander"
            title="Account"
            aria-expanded={pop === 'account'}
            onClick={toggle('account')}
          >
            <span className="account-level">
              <span>
                <b>LV. {1 + Math.floor(p.xp / 500)}</b>
                <span>{p.xp % 500} / 500 XP</span>
              </span>
              <progress max={500} value={p.xp % 500} aria-label="Level progress" />
            </span>
            <span className="account-image">
              <img src={versionedAsset(hero.portrait)} alt="" />
              <i className={room ? 'online' : ''} />
            </span>
          </button>
          <button
            className="icon mobile"
            title="Menu"
            aria-expanded={pop === 'menu'}
            onClick={toggle('menu')}
          >
            <Menu />
          </button>
        </div>
      </header>
      <PopupMenu {...props} />
    </>
  )
}

// Real maps, one-click selection. The carousel never changes the configured match on its own.
import { zombieMaps as maps } from '../../../../packages/simulation/maps'

function Spotlight({ patch, p }: MenuProps) {
  const [index, setIndex] = useState(0)
  const [hover, setHover] = useState(false)
  const [picked, setPicked] = useState(false)
  const target = maps[index]
  const active = p.mode === 'zombies' && p.map === target.id
  useEffect(() => {
    if (!p.motion || hover || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = window.setTimeout(() => setIndex((n) => (n + 1) % maps.length), 11000)
    return () => window.clearTimeout(t)
  }, [p.motion, hover, index])
  useEffect(() => {
    if (!picked) return
    const t = window.setTimeout(() => setPicked(false), 1650)
    return () => window.clearTimeout(t)
  }, [picked])
  return (
    <aside
      className="spotlight"
      aria-label="Featured maps"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocus={() => setHover(true)}
      onBlur={() => setHover(false)}
    >
      <button
        className="feature"
        title={'Select ' + rules.zombies.maps[target.id]}
        aria-pressed={active}
        onClick={() => {
          patch({ mode: 'zombies', map: target.id })
          setPicked(true)
        }}
      >
        <img key={target.image} src={versionedAsset('/plaza/' + target.image + '.webp')} alt="" />
        <span className="feature-text">
          <span>
            {active && picked ? (
              <>
                <Check />
                Selected
              </>
            ) : (
              'Featured map'
            )}
          </span>
          <b>{rules.zombies.maps[target.id]}</b>
        </span>
      </button>
      <button
        className="next-feature"
        aria-label="Next featured map"
        onClick={() => {
          setIndex((index + 1) % maps.length)
          setPicked(false)
        }}
      >
        <ChevronRight />
      </button>
      <div className="feature-index">
        {maps.map((m, i) => (
          <i key={m.id} className={index === i ? 'active' : ''} />
        ))}
      </div>
    </aside>
  )
}

function PartyStage({ p, room, go, page }: LobbyProps) {
  const [viewport, resize] = useState([innerWidth, innerHeight])
  useEffect(() => {
    const onResize = () => resize([innerWidth, innerHeight])
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  const others = room?.players.filter((m) => m.slot !== room.self) ?? []
  const me = room?.players.find((m) => m.slot === room.self)
  const party = page === 'Social'
  const layout = lineup(viewport[0], viewport[1], party, others.length)
  return (
    <>
      <div className="self-plate" style={{ left: layout.focus * 100 + '%' }}>
        <span className="squad-crest">
          {!room || room.leader === room.self ? <Crown fill="currentColor" /> : <Users />}
        </span>
        <div>
          <b>{me?.name || p.name || 'Commander'}</b>
          {room ? (
            <span className={me?.ready ? 'ready' : 'waiting'}>{me?.ready ? 'Ready' : 'Not ready'}</span>
          ) : (
            <span>LV. {1 + Math.floor(p.xp / 500)}</span>
          )}
        </div>
      </div>
      {layout.positions.map(({ fraction }, idx) => {
        const m = others[idx]
        if (party && !m) return null
        return (
          <button
            key={idx}
            title={m ? m.name : 'Invite to party'}
            className={
              'party-position ' + (m ? 'occupied' : 'empty') + (others.length >= 3 ? ' full' : '')
            }
            onClick={() => go('Social')}
            style={{ left: fraction * 100 + '%' }}
          >
            {m ? (
              <>
                <b>{m.name}</b>
                <span className={m.connected && m.ready ? 'ready' : 'waiting'}>
                  {!m.connected ? 'Away' : m.ready ? 'Ready' : 'Not ready'}
                </span>
              </>
            ) : (
              <Plus />
            )}
          </button>
        )
      })}
    </>
  )
}

const levels = ['Easy', 'Casual', 'Normal', 'Hard', 'Nightmare']
function Queue({ p, room, patch, go, play, ready, leave }: LobbyProps) {
  const game = rules[room?.mode ?? p.mode]
  const mine = room?.players.find((m) => m.slot === room.self)
  return (
    <div className="queue">
      <button className="choice" onClick={() => go(room ? 'Social' : 'Discover')}>
        <Art mode={room?.mode ?? p.mode}>
          <small>
            {room ? 'Party room' : 'Change mode'} <ChevronRight />
          </small>
          <strong>{game.name}</strong>
        </Art>
      </button>
      <div className="play-config">
        {!room && (
          <div className="segmented">
            <button aria-pressed="true" onClick={() => go('Discover')}>
              <Gamepad2 />
              Solo
            </button>
            <button onClick={() => go('Social')}>
              <Users />
              Party
            </button>
          </div>
        )}
        <div className={room ? 'launch-options squad-details' : 'launch-options'}>
          {room && (room.self !== room.leader || room.playing) ? (
            <span>
              <MapPin />
              {game.maps[room.map]}
            </span>
          ) : (
            <label>
              <MapPin />
              <select
                aria-label="Map"
                value={room?.map ?? p.map}
                onChange={(e) => patch({ map: +e.target.value })}
              >
                {game.maps.map((n, i) => (
                  <option key={n} value={i}>
                    {n}
                  </option>
                ))}
              </select>
              <ChevronDown />
            </label>
          )}
          {room ? (
            <span>
              <Users />
              {room.players.length} in party
            </span>
          ) : (
            <label>
              <Gauge />
              <select
                aria-label="Difficulty"
                value={p.difficulty}
                onChange={(e) => patch({ difficulty: +e.target.value })}
              >
                {levels.map((n, i) => (
                  <option key={n} value={i}>
                    {n}
                  </option>
                ))}
              </select>
              <ChevronDown />
            </label>
          )}
        </div>
      </div>
      <button className="primary big" onClick={room ? ready : play}>
        {room ? (mine?.ready ? 'Unready' : 'Ready up') : 'Play'}
        <ChevronsRight />
      </button>
      {room && (
        <button className="leave-room" onClick={leave}>
          Leave party
        </button>
      )}
    </div>
  )
}

// The six starter outfits are included with the offline game.
const starters = roster.filter((c) => /^c0(10|11|12|13|20|22)_00$/.test(c.id))
const outfits = [...starters, ...roster.filter((c) => !starters.includes(c) && !/^C\d+$/.test(c.name))]
function Operator({ p, patch, open, pop, go, room, pad, padFamily, devRange }: LobbyProps) {
  const hero = getChar(room?.players.find((m) => m.slot === room.self)?.character ?? p.character)
  const rotate = (step: number) => {
    const list = navigator.onLine ? outfits : starters
    const idx = list.indexOf(hero)
    patch({ character: list[idx < 0 ? 0 : (idx + step + list.length) % list.length].id })
  }
  return (
    <div className="operator">
      {import.meta.env.DEV && !room && devRange && (
        <button className="dev-range" onClick={devRange}>
          <Crosshair />
          Dev Gun Range
        </button>
      )}
      <div className="operator-select">
        {!room && (
          <button aria-label="Previous outfit" onClick={() => rotate(-1)}>
            <ChevronLeft />
          </button>
        )}
        <button className="operator-profile" title="View character" onClick={() => go('Locker')}>
          <img src={versionedAsset(hero.portrait)} alt="" />
          <span>
            <small>{hero.rarity}</small>
            <b>{hero.name}</b>
          </span>
        </button>
        {!room && (
          <button aria-label="Next outfit" onClick={() => rotate(1)}>
            <ChevronRight />
          </button>
        )}
      </div>
      <div className="operator-tools">
        <button
          title="Emote"
          aria-expanded={pop === 'emotes'}
          onClick={() => open(pop === 'emotes' ? '' : 'emotes')}
        >
          <Smile />
          Emote<kbd>{pad ? gamepadGlyph('skill', padFamily) : 'B'}</kbd>
        </button>
        <button title="Party members" onClick={() => go('Social')}>
          <Users />
          {room?.players.length ?? 1}
        </button>
      </div>
    </div>
  )
}

export function Lobby(props: LobbyProps) {
  return (
    <>
      <PartyStage {...props} />
      {props.page === 'Play' && (
        <>
          {!props.room && <Spotlight {...props} />}
          <Queue {...props} />
          <Operator {...props} />
        </>
      )}
    </>
  )
}
