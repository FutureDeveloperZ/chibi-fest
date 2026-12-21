import {
  ArrowLeft,
  ChevronRight,
  Gamepad2,
  Keyboard,
  RotateCcw,
  Skull,
  SlidersHorizontal,
  Timer,
  Users,
  X,
} from 'lucide-react'
import type { Profile } from '../../../../packages/progression'
import { isCoin } from '../../../../packages/simulation/coin'
import { coinGuide } from '../../../../packages/simulation/coin-actions'
import { isKino, powerName } from '../../../../packages/simulation/kino'
import { type Match, rules } from '../../../../packages/simulation/types'
import { matchTime } from './ZombieHUD'
import '../play/briefing.css'

type Props = {
  phase: 'Intro' | 'Loading' | 'Paused' | 'Failed'
  s?: Match
  slot: number
  p: Profile
  pad: boolean
  exit: () => void
  start: () => void
  restart: () => void
  online: boolean
  cancel?: () => void
  customize?: () => void
}

export function keyTitle(value: string) {
  return value
    .replace(/^Key|^Digit/, '')
    .replace(/^(Shift|Control|Alt)(Left|Right)$/, '$1')
    .replace(/^Arrow/, 'Arrow ')
}
function Guide({ p, pad }: { p: Profile; pad: boolean }) {
  const b = p.bindings
  const bindings = pad
    ? [
        ['LS', 'Move'],
        ['RS', 'Look'],
        ['L3', 'Sprint'],
        ['R3', 'Crouch'],
        ['D-pad ↓', 'Gun bash'],
        ['X', 'Reload'],
        ['RB', 'Swap'],
        ['B', 'Interact'],
        ['View', 'Map'],
      ]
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
      <div className="pc-guide">
        <div className="guide-heading">{pad ? <Gamepad2 /> : <Keyboard />} Controls</div>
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
        <p>{pad ? 'Use the triggers to focus and fire.' : 'Hold the left mouse button to fire.'}</p>
      </div>
      <p className="touch-guide">
        Push the left stick up to sprint or lock auto-sprint. Drag anywhere or on Fire to aim while
        shooting. Tap Aim or Crouch to toggle, and tap the radar to open the map.
      </p>
    </>
  )
}

function objective(s: Match) {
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
export function ZombiesMenu({
  phase,
  s,
  slot,
  p,
  pad,
  exit,
  start,
  restart,
  online,
  cancel,
  customize,
}: Props) {
  const paused = phase === 'Paused',
    loading = phase === 'Loading',
    failed = phase === 'Failed'
  const name = rules.zombies.maps[s?.map ?? p.map]
  const me = s?.players[slot]
  return (
    <div className="veil briefing" role="dialog" aria-modal="true" aria-labelledby="briefing-title">
      <article>
        <div className="deployment">
          <Skull />
          Zombies
          <span />
          <Users />
          {online ? 'Co-op' : 'Solo'}
        </div>
        <h2 id="briefing-title">{paused ? 'Paused' : failed ? 'Unable to load' : name}</h2>
        {loading ? (
          <div className="load-stage" role="status">
            Preparing map
            <i />
          </div>
        ) : failed ? (
          <p>Map or character data could not be loaded. Try again or return to the lobby.</p>
        ) : (
          s &&
          me && (
            <>
              {paused ? (
                <>
                  <div className="run-stats">
                    <b>{name}</b>
                    <span>Round {s.round}</span>
                    <span>
                      <Timer />
                      {matchTime(s)}
                    </span>
                  </div>
                  {online && <p className="in-session">Your online match is still running.</p>}
                </>
              ) : (
                <p>Survive each round. Hold Interact to rebuild barriers and earn points.</p>
              )}
              <p className="goal">
                <ChevronRight />
                {objective(s)}
              </p>
              <Guide p={p} pad={pad} />
            </>
          )
        )}
        <div className="brief-buttons">
          {!loading && !failed && (
            <button className="primary go" autoFocus onClick={start}>
              {paused ? 'Resume' : 'Start'} <ChevronRight />
            </button>
          )}
          {paused && customize && (
            <button onClick={customize}>
              <SlidersHorizontal />
              Layout
            </button>
          )}
          {!online && (paused || failed) && (
            <button onClick={restart}>
              <RotateCcw />
              {failed ? 'Retry' : 'Restart'}
            </button>
          )}
          <button onClick={exit}>
            <ArrowLeft />
            Lobby
          </button>
          {cancel && paused && (
            <button onClick={cancel}>
              <X />
              Cancel match
            </button>
          )}
        </div>
      </article>
    </div>
  )
}
