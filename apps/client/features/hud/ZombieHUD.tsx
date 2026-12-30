import {
  BatteryCharging,
  ChevronsRight,
  ChevronsUp,
  Footprints,
  HeartPulse,
  LockKeyhole,
  type LucideIcon,
  Pause,
  ShieldPlus,
  Skull,
  Sparkles,
  Star,
  Swords,
  Timer,
  Zap,
} from 'lucide-react'
import { type CSSProperties, useEffect, useRef, useState } from 'react'
import { versionedAsset } from '../../../../packages/assets/version'
import { type GamepadFamily, gamepadGlyph } from '../../../../packages/engine/gamepad'
import { type HudLayout, hudBindings } from '../../../../packages/progression/layout'
import { coinFloor, isCoin } from '../../../../packages/simulation/coin'
import { chips, coinPrompt } from '../../../../packages/simulation/coin-actions'
import { duelWeaponNames } from '../../../../packages/simulation/duel'
import { powerName } from '../../../../packages/simulation/kino'
import { devicePrompt } from '../../../../packages/simulation/kino-actions'
import { riding } from '../../../../packages/simulation/lift'
import { boxPrompt } from '../../../../packages/simulation/mystery-box'
import { rescue, reviveTarget, reviveTime } from '../../../../packages/simulation/revive'
import { maxUpgradeTier, reloadTime, upgradeLevel } from '../../../../packages/simulation/roster'
import {
  type Match,
  type Player,
  rules,
  type Station,
  type Weapon,
} from '../../../../packages/simulation/types'
import { weapons } from '../../../../packages/simulation/weapons'
import { nearStation, stationCost, waveSize } from '../../../../packages/simulation/zombies'
import { resolveWeaponVariant, type WeaponSkins } from '../../../../packages/viewmodel/catalog'
import { getChar } from '../lobby/menu'
import { bearing, location, Radar } from './TacticalMap'
import '@fontsource/barlow-condensed/latin-600.css'
import '@fontsource/barlow-condensed/latin-800.css'
import './zombies.css'

type HUDProps = {
  s: Match
  me: Player
  interactKey: string
  reloadKey: string
  swapKey: string
  pad: boolean
  padFamily?: GamepadFamily
  toggle: () => void
  pause: () => void
  onInteract?: (active: boolean) => void
  layout?: HudLayout
  weaponSkins?: Partial<WeaponSkins>
}
const emblems: Record<string, [LucideIcon, string]> = {
  'Quick Revive': [HeartPulse, '#22a9e1'],
  Juggernog: [ShieldPlus, '#e63324'],
  'Double Tap': [ChevronsRight, '#df7d18'],
  'Speed Cola': [Zap, '#3cb664'],
  'Stamin-Up': [Footprints, '#e0a42a'],
  'Mule Kick': [Star, '#709038'],
}
const playerColors = ['#fff5de', '#70c5ff', '#f6b042', '#7fe7a1']

// Each tally has its own dry edge and paint flecks. Keep them as vectors so
// even the small screen layout can draw them without a texture download.
function Scratches({ count }: { count: number }) {
  return (
    <svg
      className="scratches"
      viewBox={'0 0 ' + Math.min(79, 7 + count * 17) + ' 80'}
      aria-hidden="true"
    >
      {[-5, 3, -1, 5].slice(0, count).map((a, i) => (
        <g key={i} transform={`translate(${11 + i * 17} ${[2, 6, -1, 3][i]}) rotate(${a} 0 35)`}>
          <path fill="#710c0e" d="M-5 8 3 3 6 17 4 39 6 56 3 71 -2 67 -3 27Z" />
          <path
            fill="#e4261a"
            d="M-5 9 -2 9 0 3 2 6 4 2 5 14 3 19 5 28 3 51 4 60 1 73 -1 65 -3 69 -2 49 -4 40 -3 23Z"
          />
          <path fill="#ff6645" d="M-3 10 1 6 -1 24 0 36 -2 38Z M0 40 2 29 1 54 -1 60Z" />
          <path fill="#fa482e" d="M-7 17 -6 12 -6 37Z M5 41 7 37 6 52Z M0 76 2 73 1 78Z" />
          <path fill="#651715" d="M-4 18 3 14 -2 19Z M1 48 6 39 4 45Z" />
        </g>
      ))}
      {count >= 5 && (
        <>
          <path fill="#80110c" d="M0 55 23 41 72 20 78 24 69 31 6 58Z" />
          <path fill="#f23720" d="M0 56 8 49 5 48 32 39 42 32 74 20 68 25 78 22 55 35 52 34 20 50Z" />
          <path fill="#ff8c58" d="M3 54 32 40 21 47Z M46 35 72 23 58 31Z" />
        </>
      )}
    </svg>
  )
}

function Round({ round }: { round: number }) {
  return (
    <div key={round} className="round-ink" aria-label={'Round ' + round} role="img">
      {round <= 5 ? <Scratches count={round} /> : <b>{round}</b>}
      <span>Round {round}</span>
    </div>
  )
}

export function matchTime(s: Match) {
  const seconds = s.mode === 'duel' ? Math.max(0, Math.ceil(s.time)) : Math.floor(s.tick / 60)
  return [Math.floor(seconds / 60), seconds % 60].map((n) => String(n).padStart(2, '0')).join(':')
}
const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
function DuelScoreboard({ s, me, layout }: Pick<HUDProps, 's' | 'me' | 'layout'>) {
  const myTeam = me.team === 1 ? 1 : 0
  const oppTeam = myTeam === 1 ? 0 : 1
  const myScore = s.scores[myTeam] ?? 0
  const oppScore = s.scores[oppTeam] ?? 0
  const target = rules.duel.target
  const weaponLabel = duelWeaponNames[me.weapon] ?? me.weapon
  return (
    <div className="z-navigation duel-nav" {...hudBindings(layout, 'nav')}>
      <div className="duel-scoreboard" role="status" aria-label="1v1 Duel scoreboard">
        <div className="duel-side duel-side-me">
          <span className="duel-tag">YOU</span>
          <div className="duel-pips" aria-hidden="true">
            {Array.from({ length: target }, (_, i) => (
              <i key={i} className={i < myScore ? 'won' : ''} />
            ))}
          </div>
          <b className="duel-score">{myScore}</b>
        </div>
        <div className="duel-center">
          <small>
            <Swords size={12} /> ROUND {s.round}
          </small>
          <span className="duel-weapon-pill">{weaponLabel}</span>
        </div>
        <div className="duel-side duel-side-opp">
          <b className="duel-score">{oppScore}</b>
          <div className="duel-pips" aria-hidden="true">
            {Array.from({ length: target }, (_, i) => (
              <i key={i} className={i < oppScore ? 'won' : ''} />
            ))}
          </div>
          <span className="duel-tag">OPP</span>
        </div>
      </div>
    </div>
  )
}
function Heading({ s, me, layout }: Pick<HUDProps, 's' | 'me' | 'layout'>) {
  if (s.mode === 'duel') return <DuelScoreboard s={s} me={me} layout={layout} />
  const degrees = bearing(me)
  const center = Math.round(degrees / 15)
  const total = waveSize(s)
  const remaining =
    s.phase === 'break' ? total : s.pending + s.players.filter((p) => p.team && p.hp > 0).length
  const progress = Math.max(0, Math.min(1, 1 - remaining / total))
  return (
    <div className="z-navigation" {...hudBindings(layout, 'nav')}>
      <div
        className="compass"
        aria-label={'Heading ' + (Math.round(degrees) % 360) + ' degrees'}
        role="img"
      >
        <div
          className="azimuth"
          style={{ transform: 'translateX(' + ((center - degrees / 15) * 100) / 9 + '%)' }}
          aria-hidden="true"
        >
          {Array.from({ length: 11 }, (_, i) => {
            const step = (center + i - 5 + 24) % 24
            return (
              <span key={step} className={step % 3 ? '' : 'cardinal'}>
                {step % 3 ? 15 * step : directions[step / 3]}
              </span>
            )
          })}
        </div>
        <i />
      </div>
      <span className="place-name">
        {location(s, me)}
        {isCoin(s) && (
          <span className="chip-count" aria-label={chips(s) + ' of 3 chips'}>
            {s.stations
              .filter((q) => q.device === 'chip')
              .map((q) => (
                <i key={q.name} className={q.open ? 'collected' : ''} />
              ))}
          </span>
        )}
      </span>
      <div
        className="wave-track"
        aria-label="Round progress"
        role="progressbar"
        aria-valuenow={total - remaining}
        aria-valuemax={total}
      >
        <i style={{ width: progress * 100 + '%' }} />
      </div>
    </div>
  )
}

function SquadMember({
  player,
  local,
  showPoints = true,
}: {
  player: Player
  local: boolean
  showPoints?: boolean
}) {
  const points = player.points
  const last = useRef(points)
  const [delta, showDelta] = useState(0)
  useEffect(() => {
    if (last.current === points) return
    showDelta(points - last.current)
    last.current = points
    const clear = window.setTimeout(() => showDelta(0), 910)
    return () => window.clearTimeout(clear)
  }, [points])
  const character = getChar(player.character)
  const name = character.name.split(' - ')[0]
  const max = player.perks?.includes('Juggernog') ? 250 : 100
  const ratio = player.downed
    ? player.downed / rescue.bleedSeconds
    : Math.max(0, Math.min(1, player.hp / max))
  const status =
    player.downed || !ratio ? 'down' : ratio <= 0.26 ? 'critical' : ratio <= 0.5 ? 'injured' : ''
  return (
    <div
      className={'z-member ' + status + (local ? ' local' : ' teammate')}
      style={{ '--player': playerColors[player.id] } as CSSProperties}
    >
      <span className="z-portrait">
        <img
          src={versionedAsset(character.portrait)}
          alt={name}
          onError={(e) => {
            e.currentTarget.hidden = true
          }}
        />
      </span>
      <div className="z-readout">
        <div className="z-score">
          {showPoints && (
            <span className="z-points" aria-label={points + ' points'}>
              <svg viewBox="0 0 26 26" aria-hidden="true">
                <path
                  d="M16 1 25 12 16 24H8L1 14 9 1Z"
                  fill="#281e17"
                  stroke="#ffde81"
                  strokeWidth="1.5"
                />
                <path d="M17 0 5 15H12L9 26 21 10H14Z" fill="currentColor" />
              </svg>
              {points}
            </span>
          )}
          {local ? (
            <span className="z-kills" aria-label={player.kills + ' eliminations'}>
              <Skull />
              {player.kills}
            </span>
          ) : (
            <span className="crew-name">{name}</span>
          )}
        </div>
        <div
          className="z-hp"
          aria-label={
            player.downed
              ? 'Downed, ' + Math.ceil(player.downed) + ' seconds left'
              : Math.max(0, Math.ceil(player.hp)) + ' health'
          }
        >
          <span className="ink-track">
            <i style={{ transform: 'scaleX(' + ratio + ')' }} />
          </span>
          <b>{player.downed ? 'DOWN' : player.hp > 0 ? Math.ceil(player.hp) : 'KO'}</b>
        </div>
        {local && (
          <div
            className={'z-sprint' + (player.exhausted ? ' depleted' : '')}
            aria-label={'Stamina ' + Math.round(player.stamina)}
          >
            <span className="ink-track">
              <i style={{ transform: 'scaleX(' + player.stamina / 100 + ')' }} />
            </span>
            <Footprints />
          </div>
        )}
      </div>
      {showPoints && !!delta && (
        <span className={'z-change' + (delta < 0 ? ' spend' : '')} key={points}>
          {delta > 0 ? '+' : ''}
          {delta}
        </span>
      )}
    </div>
  )
}

function Vitals({ s, me, layout }: Pick<HUDProps, 's' | 'me' | 'layout'>) {
  const duel = s.mode === 'duel'
  return (
    <div className="z-vitals health" {...hudBindings(layout, 'vitals')}>
      {!duel && s.humans > 1 && (
        <div className="z-squad" {...hudBindings(layout, 'squad')}>
          {s.players
            .slice(0, s.humans)
            .filter((p) => p.id !== me.id)
            .map((p) => (
              <SquadMember key={p.id} player={p} local={false} />
            ))}
        </div>
      )}
      <SquadMember player={me} local showPoints={!duel} />
    </div>
  )
}

// The inner dial tracks the magazine, then fills through the reload interval.
function Cell({ me }: { me: Player }) {
  const ratio = me.reload > 0 ? Math.max(0, 1 - me.reload / reloadTime(me)) : me.ammo / me.maxAmmo
  return (
    <div className="power-cell">
      <svg aria-hidden="true" viewBox="0 0 100 100">
        <defs>
          <linearGradient x1="0" y1="0" x2=".25" y2="1" id="cell-housing">
            <stop stopColor="#dceafa" />
            <stop offset=".12" stopColor="#60697a" />
            <stop offset=".42" stopColor="#323e4b" />
            <stop offset=".47" stopColor="#778e9e" />
            <stop offset=".7" stopColor="#0f161e" />
            <stop offset="1" stopColor="#a0b4c0" />
          </linearGradient>
          <radialGradient id="cell-screen">
            <stop stopColor="#1e5367" />
            <stop offset="1" stopColor="#08121d" />
          </radialGradient>
        </defs>
        <path d="M32 4H68L94 30V70L68 96H32L6 70V30Z" fill="#0b1823" stroke="#04101a" strokeWidth="3" />
        <path
          d="M32 4H68L94 30V70L68 96H32L6 70V30Z"
          fill="none"
          stroke="url(#cell-housing)"
          strokeWidth="5"
        />
        <circle
          cx="50"
          cy="50"
          r="32"
          fill="url(#cell-screen)"
          stroke="url(#cell-housing)"
          strokeWidth="2"
        />
        <circle
          cx="50"
          cy="50"
          r="39.5"
          fill="none"
          stroke="#4b6572"
          strokeWidth="5"
          strokeDasharray="1.5 2.5"
        />
        <circle
          cx="50"
          cy="50"
          r="39.5"
          pathLength="100"
          fill="none"
          stroke="currentColor"
          strokeWidth="5.8"
          strokeDasharray={82 * ratio + ' 100'}
          transform="rotate(122 50 50)"
        />
        {[0, 90, 180, 270].map((r) => (
          <g key={r} transform={'rotate(' + r + ' 50 50)'}>
            <path d="M16 30 30 16M32 5H49" fill="none" stroke="#101d27" strokeWidth="2" />
            <circle cx="18" cy="18" r="2" fill="#b9c9d0" stroke="#192630" strokeWidth="1.5" />
            <path d="M46 22H54L50 26Z" fill="currentColor" />
          </g>
        ))}
        <path d="M40 86H60L55 93H45Z" fill="currentColor" />
      </svg>
      <span title={me.weapon === 'HG' ? 'Soline pistol' : undefined}>{me.weapon}</span>
    </div>
  )
}

function Loadout({
  me,
  reloadKey,
  swapKey,
  layout,
}: Pick<HUDProps, 'me' | 'reloadKey' | 'swapKey' | 'layout'>) {
  if (me.hp <= 0) return null
  const low = me.ammo <= Math.max(1, me.maxAmmo * 0.23)
  return (
    <div
      className={'z-resources' + (me.upgraded ? ' upgraded' : '') + (low && !me.reload ? ' low' : '')}
      {...hudBindings(layout, 'resources')}
    >
      <div className="z-ammo">
        <div className="magazine" aria-label={me.ammo + ' loaded, ' + me.reserve + ' reserve'}>
          <b>{me.ammo}</b>
          <span className="divider">/</span>
          <span className="reserve">{me.reserve}</span>
        </div>
        <div className="z-loadout">
          {me.upgraded > 0 && (
            <>
              <ChevronsUp />
              <span>{['', 'I', 'II', 'III'][upgradeLevel(me.upgraded)]}</span>
            </>
          )}
          <span className="z-mag-ticks" aria-hidden="true">
            <i style={{ width: Math.ceil((me.ammo / me.maxAmmo) * 100) + '%' }} />
          </span>
          {me.holster && (
            <span className="z-swap">
              <kbd>{swapKey}</kbd>
              {me.holster.weapon}
              {me.third ? ' · ' + me.third.weapon : ''}
            </span>
          )}
        </div>
      </div>
      <Cell me={me} />
      {me.reload > 0 ? (
        <span className="z-reload">
          <BatteryCharging /> Reloading
        </span>
      ) : low ? (
        <span className="z-reload">
          {me.reserve ? (
            <>
              <kbd>{reloadKey}</kbd> Reload
            </>
          ) : (
            'No reserve'
          )}
        </span>
      ) : null}
    </div>
  )
}

function Effects({ s, me, layout }: Pick<HUDProps, 's' | 'me' | 'layout'>) {
  return (
    <div className="z-effects" {...hudBindings(layout, 'effects')}>
      {(s.double > 0 || s.purge > 0) && (
        <div className="z-boosts">
          {(
            [
              ['double', 'Double points'],
              ['purge', 'Purge'],
            ] as const
          ).map(([key, label]) => {
            const seconds = Math.ceil(s[key])
            if (!seconds) return null
            return (
              <span
                key={key}
                className={'z-boost' + (seconds < 5 ? ' expiring' : '')}
                aria-label={label + ' ' + seconds + ' seconds'}
              >
                {key === 'double' ? <b>×2</b> : <Skull />}
                <span>{seconds}s</span>
              </span>
            )
          })}
        </div>
      )}
      {me.perks?.length ? (
        <div className="perk-rack">
          {me.perks.map((name) => {
            const [Icon, color] = emblems[name] ?? [Sparkles, '#987fd8']
            return (
              <span
                className="cap"
                key={name}
                style={{ '--cap': color } as CSSProperties}
                role="img"
                aria-label={name}
                title={name}
              >
                <Icon />
              </span>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}

type Instruction = { label: string; locked?: boolean; cost?: number; hold?: boolean; bonus?: number }
function instruction(
  s: Match,
  p: Player,
  q: Station,
  weaponSkins?: Partial<WeaponSkins>,
): Instruction | undefined {
  const cost = stationCost(p, q)
  if (q.device === 'box') {
    const { label, locked } = boxPrompt(q, p, s.tick)
    if (locked) return { label, locked }
    return q.roll
      ? { label: 'Take ' + resolveWeaponVariant(q.roll.weapon, weaponSkins).name }
      : { label, cost }
  }
  if (isCoin(s)) {
    const hint = coinPrompt(s, q)
    if (hint && q.kind !== 'bench') return { ...hint, cost: hint.locked ? 0 : cost }
  }
  switch (q.kind) {
    case 'window':
      if (q.boards === 4) return
      return {
        label: `Rebuild barrier · ${q.boards}/4`,
        hold: true,
        bonus: s.repairs < 6 ? (s.double ? 10 : 5) : 0,
      }
    case 'lift':
      return
    case 'door':
      return { label: q.name === powerName ? 'Turn on stage power' : 'Open ' + (q.name ?? 'gate'), cost }
    case 'kino': {
      const { label, locked } = devicePrompt(s, p, q)
      return { label, locked, cost: locked ? 0 : cost }
    }
    case 'bench': {
      const tier = upgradeLevel(p.upgraded)
      if (tier >= maxUpgradeTier) return { label: p.weapon + ' max upgraded (III)', locked: true }
      const roman = ['I', 'II', 'III'][tier]
      return { label: (isCoin(s) ? 'Pack-a-Punch ' : 'Upgrade ' + p.weapon + ' ') + roman, cost }
    }
    default: {
      const owned = [p.weapon, p.holster?.weapon, p.third?.weapon].includes(q.kind)
      const label = Object.hasOwn(weapons, q.kind)
        ? resolveWeaponVariant(q.kind as Weapon, weaponSkins).name
        : (q.name ?? q.kind)
      return { label: 'Buy ' + label + (owned ? ' ammo' : ''), cost }
    }
  }
}

function Prompt({
  s,
  me,
  interactKey,
  onInteract,
  layout,
  weaponSkins,
}: Pick<HUDProps, 's' | 'me' | 'interactKey' | 'onInteract' | 'layout' | 'weaponSkins'>) {
  if (me.hp <= 0 || me.downed) return null
  const target = reviveTarget(s, me)
  const q = target ? undefined : nearStation(s, me)
  const action: Instruction | undefined = target
    ? { label: 'Revive ' + getChar(target.character).name.split(' - ')[0], hold: true }
    : q && instruction(s, me, q, weaponSkins)
  if (!action) return null
  const progress = target && me.reviveTarget === target.id ? me.reviveTicks / reviveTime(me) : 0
  const { label, locked, cost = 0, hold, bonus } = action
  const interactive = !locked && !!onInteract
  return (
    <div
      className={
        'interact-prompt' + (cost > me.points ? ' short' : '') + (interactive ? ' touchable' : '')
      }
      role="status"
      {...hudBindings(layout, 'prompt')}
      onPointerDown={
        interactive
          ? (e) => {
              if (e.pointerType === 'touch') {
                e.currentTarget.setPointerCapture(e.pointerId)
                onInteract(true)
              }
            }
          : undefined
      }
      onPointerUp={interactive ? () => onInteract(false) : undefined}
      onPointerCancel={interactive ? () => onInteract(false) : undefined}
      onLostPointerCapture={interactive ? () => onInteract(false) : undefined}
    >
      <div className="prompt-line">
        {locked ? (
          <LockKeyhole />
        ) : (
          <>
            {hold && <span>Hold</span>}
            <kbd>{interactKey}</kbd>
          </>
        )}
        <span>{label}</span>
        {!!cost && <b>{cost} PT</b>}
        {!!bonus && <b>+{bonus} PT</b>}
      </div>
      {target ? (
        <ReviveRing progress={progress} />
      ) : (
        hold && (
          <div className="prompt-bar">
            <i style={{ width: Math.min(100, (me.interacting / 0.65) * 100) + '%' }} />
          </div>
        )
      )}
    </div>
  )
}

function ReviveRing({ progress }: { progress: number }) {
  const percent = Math.round(Math.max(0, Math.min(1, progress)) * 100)
  return (
    <div
      className="z-revive-ring"
      role="progressbar"
      aria-label="Revive progress"
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <svg viewBox="0 0 28 28" aria-hidden="true">
        <circle cx="14" cy="14" r="11" />
        <circle cx="14" cy="14" r="11" pathLength="100" strokeDasharray={percent + ' 100'} />
      </svg>
      <HeartPulse aria-hidden="true" />
    </div>
  )
}

export function ZombieHUD(props: HUDProps) {
  const { s, me, pad, padFamily = 'xbox', toggle, pause, layout } = props
  const duel = s.mode === 'duel'
  const travel = !duel && s.lift?.trip && riding(s, me.id)
  const helper =
    !duel && me.downed
      ? s.players.slice(0, s.humans).find((p) => p.reviveTarget === me.id && p.reviveTicks > 0)
      : undefined
  const objective = me.downed
    ? 'Downed · ' + Math.ceil(me.downed) + 's to bleed out'
    : me.boothUntil
      ? 'Returning in ' + Math.ceil((me.boothUntil - s.tick) / 60) + 's'
      : travel
        ? 'Lift · ' + coinFloor(s.lift!.trip!.to)
        : s.phase === 'break'
          ? duel
            ? 'Next round starting...'
            : 'Round ' + s.round + ' in ' + Math.ceil(s.time) + 's'
          : null
  return (
    <>
      <Radar s={s} me={me} pad={pad} padFamily={padFamily} toggle={toggle} layout={layout} />
      <Heading s={s} me={me} layout={layout} />
      <div className="z-tools" {...hudBindings(layout, 'tools')}>
        <div className="z-clock">
          <Timer />
          <time>{matchTime(s)}</time>
          <button aria-label="Pause" title="Pause" className="pause" onClick={pause}>
            <Pause fill="currentColor" />
            <kbd>{pad ? gamepadGlyph('pause', padFamily) : 'Esc'}</kbd>
          </button>
        </div>
        {!duel && <Round round={s.round} />}
      </div>
      <Vitals s={s} me={me} layout={layout} />
      <Loadout {...props} />
      {!duel && <Effects s={s} me={me} layout={layout} />}
      {!duel && <Prompt {...props} />}
      {objective && (
        <div className={'objective z-status' + (me.downed ? ' z-bleedout' : '')} role="status">
          {objective}
          {helper && <ReviveRing progress={helper.reviveTicks / reviveTime(helper)} />}
        </div>
      )}
    </>
  )
}
