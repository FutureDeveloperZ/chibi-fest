import {
  ArrowLeft,
  ChevronsRight,
  Crosshair,
  Gamepad2,
  House,
  type LucideIcon,
  Monitor,
  Pause,
  RotateCcw,
  Skull,
  SlidersHorizontal,
  Swords,
  Timer,
  Users,
  X,
} from 'lucide-react'
import { versionedAsset } from '../../../../packages/assets/version'
import {
  type GamepadFamily,
  gamepadBindingsGuide,
  gamepadGlyph,
} from '../../../../packages/engine/gamepad'
import type { Profile } from '../../../../packages/progression'
import { isCoin } from '../../../../packages/simulation/coin'
import { coinGuide } from '../../../../packages/simulation/coin-actions'
import { isKino, powerName } from '../../../../packages/simulation/kino'
import { type Match, rules } from '../../../../packages/simulation/types'
import { getChar } from '../lobby/menu'
import { matchTime } from './ZombieHUD'
import '../play/briefing.css'

type Props = {
  phase: 'Controls' | 'Loading' | 'Paused' | 'Failed' | 'Over'
  s?: Match
  slot: number
  p: Profile
  pad: boolean
  padFamily?: GamepadFamily
  exit: () => void
  resume: () => void
  guide: () => void
  back: () => void
  restart: () => void
  online: boolean
  cancel?: () => void
  customize: () => void
  graphics: () => void
}

export function keyTitle(value: string) {
  return value
    .replace(/^Key|^Digit/, '')
    .replace(/^(Shift|Control|Alt)(Left|Right)$/, '$1')
    .replace(/^Arrow/, 'Arrow ')
}
function Guide({ p, pad, padFamily }: { p: Profile; pad: boolean; padFamily: GamepadFamily }) {
  const b = p.bindings
  const bindings = pad
    ? gamepadBindingsGuide(padFamily, p.gamepadLayout)
    : [
        [[b.up, b.left, b.down, b.right].map(keyTitle).join(' '), 'Move'],
        ['RMB', 'Focus'],
        ['Shift', 'Sprint'],
        [keyTitle(b.crouch), 'Crouch'],
        [keyTitle(b.bash), 'Gun bash'],
        [keyTitle(b.reload), 'Reload'],
        [keyTitle(b.swap), 'Swap'],
        [keyTitle(b.interact), 'Interact'],
        ['M', 'Map'],
      ]
  return (
    <>
      <div className={pad ? 'pc-guide pad-guide' : 'pc-guide'}>
        <div className="guide-heading">
          {pad ? 'Controller' : 'Keyboard & mouse'}
          {pad && p.gamepadLayout === 'tactical' ? ' · Tactical' : ''}
        </div>
        <dl>
          {bindings.map(([key, action]) => (
            <div key={action}>
              <dt>{action}</dt>
              <dd>
                <kbd>{key}</kbd>
              </dd>
            </div>
          ))}
        </dl>
        <p>
          {pad
            ? `Hold ${gamepadGlyph('ads', padFamily)} to focus and ${gamepadGlyph('fire', padFamily)} to fire.`
            : 'Hold the left mouse button to fire.'}
        </p>
      </div>
      <p className="touch-guide">
        Push the left stick up to sprint or lock auto-sprint. Drag anywhere or on Fire to aim while
        shooting. Tap Aim or Crouch to toggle, and tap the radar to open the map.
      </p>
    </>
  )
}

function objective(s: Match) {
  if (s.mode === 'duel')
    return `Win ${rules.duel.target} rounds to take the duel. Weapons change each round.`
  if (isCoin(s)) return coinGuide(s)
  if (isKino(s)) {
    if (!s.stations.find((q) => q.name === powerName)?.open)
      return 'Take either hall to the stage. Switch on the power to open the auditorium.'
    const pad = s.stations.find((q) => q.device === 'pad')
    if (pad?.linked) return 'Meet on the stage pad to teleport to the projector booth.'
    if (pad?.uses) return 'Link the teleporter at the lobby pad, then return to the stage.'
    return 'Activate the stage pad and link it in the lobby to reach the projector booth.'
  }
  return 'Open gates to reach new rooms and upgrade your gear. Watch the barriers between rounds.'
}
function MenuTile({
  icon: Icon,
  label,
  action,
}: {
  icon: LucideIcon
  label: string
  action: () => void
}) {
  return (
    <button className="menu-tile" onClick={action}>
      <Icon aria-hidden="true" />
      {label}
      <Icon className="watermark" aria-hidden="true" />
    </button>
  )
}

export function ZombiesMenu({
  phase,
  s,
  slot,
  p,
  pad,
  padFamily = 'xbox',
  exit,
  resume,
  back,
  guide,
  restart,
  online,
  cancel,
  customize,
  graphics,
}: Props) {
  const loading = phase === 'Loading',
    failed = phase === 'Failed',
    over = phase === 'Over'
  const mode = s?.mode ?? p.mode
  const duel = mode === 'duel'
  const name = rules[mode].maps[s?.map ?? p.map]
  const me = s?.players[slot]
  const win = over && !!s && !!me && s.winner === me.team
  const session = duel ? (online ? 'PvP' : 'Bot') : online ? 'Co-op' : 'Solo'
  const ModeIcon = duel ? Swords : Skull
  if ((phase === 'Paused' || phase === 'Controls') && s && me) {
    const controls = phase === 'Controls'
    const team = me.team === 1 ? 1 : 0
    return (
      <div
        className={'veil pause-menu' + (p.motion ? '' : ' still')}
        role="dialog"
        aria-modal="true"
        aria-labelledby="pause-title"
      >
        <article>
          <div className="pause-heading">
            <h2 id="pause-title">
              {controls ? <Gamepad2 /> : <Pause fill="currentColor" />}
              {controls ? 'Controls' : online ? 'Match menu' : 'Paused'}
            </h2>
            <button
              aria-label={controls ? 'Close controls' : 'Close menu'}
              onClick={controls ? back : resume}
            >
              <X />
            </button>
          </div>
          <div className="pause-sheet">
            {controls ? (
              <div className="pause-guide">
                <Guide p={p} pad={pad} padFamily={padFamily} />
                <button className="pause-secondary" autoFocus onClick={back}>
                  <ArrowLeft /> Back
                </button>
              </div>
            ) : (
              <>
                <div className="pause-summary">
                  <div className="pause-banner">
                    <img src={versionedAsset(getChar(me.character).portrait)} alt="" />
                    <div className="pause-mode">
                      <ModeIcon /> {rules[mode].name} <span>{session}</span>
                    </div>
                    <h3>{name}</h3>
                    <div className="pause-stats">
                      <span>Round {s.round}</span>
                      <span>
                        {duel
                          ? `Score ${s.scores[team]}–${s.scores[1 - team]}`
                          : me.kills === 1
                            ? '1 kill'
                            : `${me.kills} kills`}
                      </span>
                      <span>
                        <Timer /> {matchTime(s)}
                      </span>
                    </div>
                  </div>
                  {online && <p className="pause-live">Your match is still running.</p>}
                  <p className="pause-goal">
                    <Crosshair />
                    {objective(s)}
                  </p>
                </div>
                <div className="pause-actions">
                  <button className="primary go" autoFocus onClick={resume}>
                    Resume <ChevronsRight />
                  </button>
                  <MenuTile icon={Monitor} label="Graphics" action={graphics} />
                  <MenuTile icon={SlidersHorizontal} label="Layout" action={customize} />
                  <MenuTile icon={Gamepad2} label="Controls" action={guide} />
                  {!online && <MenuTile icon={RotateCcw} label="Restart" action={restart} />}
                  <button
                    className={online ? 'pause-secondary' : 'pause-secondary solo-exit'}
                    onClick={exit}
                  >
                    <House /> Lobby
                  </button>
                  {cancel && (
                    <button className="pause-secondary cancel" onClick={cancel}>
                      <X /> Cancel match
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </article>
      </div>
    )
  }
  if (loading)
    return (
      <div className="veil match-loading">
        <div className="load-stage" role="status">
          Preparing {name}
          <i />
        </div>
        <button onClick={exit}>
          <ArrowLeft /> Lobby
        </button>
      </div>
    )
  const title = over
    ? duel
      ? win
        ? 'YOU WIN!'
        : 'YOU LOSE!'
      : win
        ? 'YOU SURVIVED!'
        : 'YOU GOT INFECTED'
    : failed
      ? 'Unable to load'
      : name
  return (
    <div
      className={'veil briefing' + (over ? (win ? ' over-win' : ' over-loss') : '')}
      role="dialog"
      aria-modal="true"
      aria-labelledby="briefing-title"
    >
      <article>
        <div className="deployment">
          <ModeIcon />
          {rules[mode].name}
          <span />
          <Users />
          {session}
        </div>
        <h2 id="briefing-title">{title}</h2>
        {failed ? (
          <p>Map or character data could not be loaded. Try again or return to the lobby.</p>
        ) : over && s && me ? (
          <>
            <p className="over-subtitle">
              {duel
                ? win
                  ? 'You claimed the duel.'
                  : 'Your opponent took the match.'
                : win
                  ? 'You outlasted the horde.'
                  : 'The horde overwhelmed you.'}
            </p>
            <div className="run-stats">
              <b>{name}</b>
              <span>{duel ? `Score ${s.round}` : `Round ${s.round}`}</span>
              <span>{duel ? `${me.kills} KOs` : `${me.kills} Kills`}</span>
              {!duel && <span>{me.points.toLocaleString()} pts</span>}
              <span>
                <Timer />
                {matchTime(s)}
              </span>
            </div>
          </>
        ) : null}
        <div className="brief-buttons">
          {over ? (
            <>
              {!online && (
                <button className="primary go" autoFocus onClick={restart}>
                  <RotateCcw />
                  Play Again
                </button>
              )}
              <button autoFocus={online} onClick={exit}>
                <ArrowLeft />
                Return to Lobby
              </button>
            </>
          ) : (
            <>
              {!online && failed && (
                <button onClick={restart}>
                  <RotateCcw />
                  Retry
                </button>
              )}
              <button onClick={exit}>
                <ArrowLeft />
                Lobby
              </button>
            </>
          )}
        </div>
      </article>
    </div>
  )
}
