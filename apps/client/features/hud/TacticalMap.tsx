import { ArrowLeft, ChevronRight, MapPin, Navigation2 } from 'lucide-react'
import { type CSSProperties, memo, useEffect, useState } from 'react'
import {
  type GamepadFamily,
  gamepadGlyph,
  PAD_BUTTON,
  pickActiveGamepad,
} from '../../../../packages/engine/gamepad'
import { type HudLayout, hudBindings } from '../../../../packages/progression/layout'
import { B, coinBand, coinFloor, coinLocation, isCoin, U } from '../../../../packages/simulation/coin'
import { coinGuide } from '../../../../packages/simulation/coin-actions'
import { duelZone, isDuel } from '../../../../packages/simulation/duel'
import { galleryView, isKino, onGallery, powerName, rooms } from '../../../../packages/simulation/kino'
import {
  type Cover,
  type Match,
  type Player,
  rules,
  type Station,
} from '../../../../packages/simulation/types'
import { CoinPlan } from './CoinPlan'
import './tactical-map.css'

type Pilot = { s: Match; me: Player }
export const bearing = (p: Player) => ((Math.atan2(p.aimX, -p.aimZ) * 180) / Math.PI + 360) % 360

export function location(s: Match, p: Player) {
  if (isDuel(s)) return duelZone(p)
  if (isCoin(s)) return coinLocation(p)
  if (isKino(s)) {
    const room = rooms.find((r) => Math.abs(p.x - r.x) <= r.w / 2 && Math.abs(p.z - r.z) <= r.d / 2)
    return room?.name === 'Lobby' && onGallery(p) ? 'Balcony' : (room?.name ?? 'Theater')
  }
  return rules[s.mode].maps[s.map]
}

function guidance(s: Match, me: Player) {
  if (isDuel(s)) return 'First to 5 round wins. Symmetrical rotating weapons every round.'
  if (isCoin(s)) return coinGuide(s)
  if (isKino(s)) {
    if (!s.stations.find((q) => q.name === powerName)?.open)
      return 'Reach the stage by either hall and switch on the power.'
    if (me.boothUntil) return 'Use the upgrade bench before the booth timer ends.'
    const pad = s.stations.find((q) => q.device === 'pad')!
    if ((pad.until ?? 0) > s.tick)
      return 'Teleporter recharging · ' + Math.ceil((pad.until! - s.tick) / 60) + 's'
    if (pad.linked) return 'Gather on the stage pad to enter the projector booth.'
    return pad.uses ? 'Link the teleporter at the lobby pad.' : 'Activate the teleporter on stage.'
  }
  return 'Open gates to reach supplies and the upgrade bench.'
}

const icons = {
  chip: ['#fff4cb', 'Chip', 'M0 -7A7 7 0 1 1 0 7A7 7 0 1 1 0 -7M0 -4 -3 0 0 4 3 0Z'],
  encore: ['#ff9ad8', 'Jackpot', 'M-7 -4 -3 0 0 -6 3 0 7 -4 5 4H-5ZM-5 5H5V7H-5Z'],
  power: ['#ffd467', 'Power', 'M0 -8 -6 1 -1 1 -2 8 6 -2 1 -2 3 -8Z'],
  box: [
    '#ffcd54',
    'Mystery box',
    'M-5 -3Q-5 -7 0 -7Q6 -7 6 -3Q6 -1 3 1L1.5 2V3H-1.7V1L2 -2Q4 -5 0 -5Q-2 -5 -2 -3ZM-2 4H1.5V7H-2Z',
  ],
  perk: ['#4ef5c5', 'Perk', 'M-2 -6H2V-2H6V2H2V6H-2V2H-6V-2H-2Z'],
  pad: [
    '#b4a3ff',
    'Teleporter',
    'M0 -7 6 -2H3L0 -4 -3 -2H-6ZM0 7 -6 2H-3L0 4 3 2H6ZM0 -2 2 0 0 2 -2 0Z',
  ],
  guard: ['#ff8268', 'Defense', 'M-6 -5H6V1Q5 4 0 7Q-5 4 -6 1ZM-3 -2V1L0 4 3 1V-2Z'],
  lift: ['#cba2ff', 'Lift', 'M0 -7 5 -1H-5ZM0 7 -5 1H5Z'],
  bench: ['#ff9bdf', 'Upgrade', 'M-6 0V-3L0 -7 6 -3V0L0 -3ZM-6 6V3L0 -1 6 3V6L0 3Z'],
  supply: [
    '#83d8ff',
    'Supply',
    'M-6 -4 -4 -7 -3 -4V4H-6ZM-1 -4 0 -7 2 -4V4H-1ZM4 -4 5 -7 7 -4V4H4ZM-6 5H7V7H-6Z',
  ],
  downed: ['#ff8277', 'Downed teammate', 'M-2 -6H2V-2H6V2H2V6H-2V2H-6V-2H-2Z'],
  gate: ['#ffb866', 'Gate', 'M-5 -7H5V7H-5ZM-3 -5V5H3V-5ZM0 -1H2V1H0Z'],
} as const
type Mark = keyof typeof icons
function mark(q: Station): Mark {
  if (q.device === 'chip' || q.device === 'encore' || q.device === 'power') return q.device
  if (q.name === powerName) return 'power'
  if (q.kind === 'door') return 'gate'
  if (q.kind === 'lift') return 'lift'
  if (q.kind === 'bench') return 'bench'
  if (q.device === 'pad' || q.device === 'link' || q.device === 'exit') return 'pad'
  if (q.device === 'perk' || q.device === 'box') return q.device
  if (q.device === 'turret' || q.device === 'trap') return 'guard'
  return 'supply'
}
function SymbolMark({ type }: { type: Mark }) {
  const [color, , d] = icons[type]
  return (
    <g strokeWidth="1.25">
      <path fill="#111923" stroke={color} d="M-7 -10H7L10 -7V7L7 10H-7L-10 7V-7Z" />
      <path fill={color} fillRule="evenodd" d={d} />
    </g>
  )
}
const kinoLabels = rooms.map(
  (r) =>
    [
      r.name,
      r.x,
      (
        {
          Auditorium: -10,
          Stage: -20,
          Lobby: 18.2,
          Foyer: -1.1,
          Alley: 0,
          'Lower Hall': 13,
          'Upper Hall': 13,
        } as Record<string, number>
      )[r.name] ?? r.z,
    ] as const,
)
// A single compound path per surface keeps the moving map cheap on mobile.
const pathOf = (c: Cover) =>
  'M' + (c.x - c.w / 2) + ' ' + (c.z - c.d / 2) + 'h' + c.w + 'v' + c.d + 'h-' + c.w + 'Z'
const DuelGround = memo(function DuelGround({
  width,
  depth,
  cover,
}: {
  width: number
  depth: number
  cover: Cover[]
}) {
  const hw = width / 2
  const hd = depth / 2
  return (
    <g>
      <rect
        x={-hw}
        y={-hd}
        width={width}
        height={depth}
        fill="#142338"
        stroke="#6ecfff88"
        strokeWidth="0.35"
      />
      <line
        x1="0"
        y1={-hd}
        x2="0"
        y2={hd}
        stroke="#ffd47288"
        strokeWidth="0.25"
        strokeDasharray="1 0.8"
      />
      <path d={cover.map(pathOf).join('')} fill="#2c496e" stroke="#8ce6ffaa" strokeWidth="0.2" />
    </g>
  )
})

const Ground = memo(function Ground({ cover, mini }: { cover: Cover[]; mini: boolean }) {
  const area = rooms.map(pathOf).join('')
  const pieces = cover.filter(
    (c) =>
      !(
        c.z === 29.5 ||
        c.z === -25.5 ||
        (Math.abs(c.x) === 15 && c.z === 0) ||
        c.z === 23 ||
        c.z === -30
      ),
  )
  return (
    <>
      <path d={area} stroke="#99b8c9" strokeWidth=".26" fill={mini ? '#b9c9cc42' : '#273b4a'} />
      <path
        d={pieces
          .filter((c) => (c.h ?? 0) < 3)
          .map(pathOf)
          .join('')}
        fill={mini ? '#a9c3d38c' : '#536877'}
      />
      <path
        d={pieces
          .filter((c) => (c.h ?? 0) >= 3)
          .map(pathOf)
          .join('')}
        fill={mini ? '#a1b1bd' : '#96abb8'}
      />
    </>
  )
})

function Blueprint({ s, me, mini = false, viewFloor }: { mini?: boolean; viewFloor?: number } & Pilot) {
  const coin = isCoin(s)
  const kino = isKino(s)
  const band = coinBand
  const deck = viewFloor ?? (s.lift ? band(me.deck) : 0)
  const cover = coin ? s.cover : kino ? galleryView(s, me.deck).cover : s.cover
  const labels = coin ? [] : kino ? kinoLabels : []
  const heading = mini ? bearing(me) : 0
  const scale = mini ? 1.18 : coin ? 1.43 : s.width / 60
  const range = mini ? 13 : Infinity
  const view = mini
    ? '-12 -12 24 24'
    : coin
      ? '-51 -42 102 84'
      : [-s.width / 2 - 1.8, -s.depth / 2 - 1.8, s.width + 3.6, s.depth + 3.6].join(' ')
  return (
    <svg className="floor-plan" viewBox={view} aria-label={mini ? 'Local area' : 'Field map'} role="img">
      <g
        transform={mini ? 'rotate(' + -heading + ') translate(' + -me.x + ' ' + -me.z + ')' : undefined}
      >
        {coin ? (
          <CoinPlan deck={deck} mini={mini} />
        ) : isDuel(s) ? (
          <DuelGround width={s.width} depth={s.depth} cover={cover} />
        ) : (
          <Ground cover={cover} mini={mini} />
        )}
        {!mini &&
          labels.map(([name, x, z]) => (
            <text
              key={name}
              className="room-tag"
              x={x}
              y={z + 0.5}
              fontSize={name.length > 11 ? 1.45 : 1.72}
            >
              {name.toUpperCase()}
            </text>
          ))}
        {s.stations.map((q, i) => {
          if (
            q.open ||
            (!kino && (coin ? coinBand(q.deck) : (q.deck ?? 0)) !== deck) ||
            Math.hypot(q.x - me.x, q.z - me.z) > range
          )
            return null
          if (q.kind === 'window') {
            if (!q.normal) return null
            return (
              <path
                key={i}
                d="M-1.35 0h2.7"
                transform={'translate(' + q.x + ' ' + q.z + ') rotate(' + (q.normal.x ? 90 : 0) + ')'}
                stroke={q.boards ? '#a68868' : '#ff8961'}
                strokeWidth=".38"
                strokeDasharray=".75 .16"
              />
            )
          }
          // A single full-map icon represents both destination panels.
          if (coin && q.kind === 'lift' && !mini && q.x < 0) return null
          const type = mark(q)
          const x = coin && q.kind === 'lift' && !mini ? 0 : q.x
          const price = type === 'gate' && !mini
          // Separate two adjacent wall mounts enough for their symbols to stay readable.
          const z =
            price && q.name === 'ROOFTOP'
              ? -15.7
              : kino && q.x === -28 && q.z === 3
                ? 1.2
                : kino && q.x === -23 && q.z === -13
                  ? -14.1
                  : q.z
          return (
            <g
              key={i}
              transform={'translate(' + x + ' ' + z + ') rotate(' + heading + ') scale(' + scale + ')'}
            >
              {!mini && (
                <title>
                  {q.name ?? icons[type][1]}
                  {q.cost ? ' · ' + q.cost : ''}
                </title>
              )}
              {price ? (
                <>
                  <rect
                    x="-2.13"
                    y="-1.02"
                    width="4.26"
                    height="2.04"
                    rx=".32"
                    fill="#38251b"
                    stroke="#f1b35e"
                    strokeWidth=".14"
                  />
                  <text className="door-price" y=".51" fontSize="1.6">
                    {q.lock ?? q.cost}
                  </text>
                </>
              ) : (
                <g transform="scale(.108)">
                  <SymbolMark type={type} />
                </g>
              )}
            </g>
          )
        })}
        {s.players
          .slice(0, s.humans)
          .filter((p) => p.id !== me.id && p.hp > 0 && (!s.lift || band(p.deck) === deck))
          .map((p) => (
            <g
              key={p.id}
              transform={
                'translate(' +
                p.x +
                ' ' +
                p.z +
                ') rotate(' +
                (p.downed ? 0 : bearing(p)) +
                ') scale(' +
                scale +
                ')'
              }
            >
              {p.downed ? (
                <g transform="scale(.14)" aria-label="Downed teammate">
                  <SymbolMark type="downed" />
                </g>
              ) : (
                <path d="M0 -1.3 1 .9 0 .6 -1 .9Z" fill="#55ecff" stroke="#06121f" strokeWidth=".21" />
              )}
            </g>
          ))}
        {(!coin || coinBand(me.deck) === deck) && (
          <g
            transform={
              'translate(' + me.x + ' ' + me.z + ') rotate(' + bearing(me) + ') scale(' + scale + ')'
            }
          >
            {mini && <path d="M0 0 -5 -7 Q0 -10 5 -7Z" fill="#cceeff34" />}
            <path
              d="M0 -1.43 1.06 1 -.02 .65 -1.06 1Z"
              fill="#ffd957"
              stroke="#090e16"
              strokeWidth=".46"
              paintOrder="stroke"
            />
            <path d="M0 -1.43 1.06 1 -.02 .65 -1.06 1Z" fill="none" stroke="white" strokeWidth=".15" />
          </g>
        )}
      </g>
    </svg>
  )
}

export function Radar({
  s,
  me,
  toggle,
  pad,
  padFamily = 'xbox',
  layout,
}: {
  toggle: () => void
  pad: boolean
  padFamily?: GamepadFamily
  layout?: HudLayout
} & Pilot) {
  return (
    <button
      type="button"
      aria-label="Map"
      className="view radar"
      onClick={toggle}
      title="Open map"
      {...hudBindings(layout, 'radar')}
    >
      <span className="scope">
        <Blueprint s={s} me={me} mini />
      </span>
      <span className="north" style={{ '--north': -bearing(me) + 'deg' } as CSSProperties}>
        <span>N</span>
      </span>
      <kbd>{pad ? gamepadGlyph('map', padFamily) : 'M'}</kbd>
    </button>
  )
}

export function TacticalMap({
  s,
  me,
  close,
  pad = false,
  padFamily = 'xbox',
}: Pilot & { close: () => void; pad?: boolean; padFamily?: GamepadFamily }) {
  const coin = isCoin(s)
  const [floor, setFloor] = useState<number>()
  const deck = floor ?? coinBand(me.deck)
  const decks = [B, 0, U]

  useEffect(() => {
    if (!coin) return
    let raf = 0
    let prevLb = true
    let prevRb = true
    const poll = () => {
      raf = requestAnimationFrame(poll)
      const g = pickActiveGamepad()
      if (!g) {
        prevLb = prevRb = false
        return
      }
      const lb = !!g.buttons[PAD_BUTTON.lb]?.pressed
      const rb = !!g.buttons[PAD_BUTTON.rb]?.pressed
      if (lb && !prevLb) {
        setFloor((cur) => {
          const idx = decks.indexOf(cur ?? coinBand(me.deck))
          return decks[(idx - 1 + decks.length) % decks.length]
        })
      } else if (rb && !prevRb) {
        setFloor((cur) => {
          const idx = decks.indexOf(cur ?? coinBand(me.deck))
          return decks[(idx + 1) % decks.length]
        })
      }
      prevLb = lb
      prevRb = rb
    }
    raf = requestAnimationFrame(poll)
    return () => cancelAnimationFrame(raf)
  }, [coin, me.deck])

  const legend = (Object.keys(icons) as Mark[]).filter((k) =>
    s.stations.some((q) => q.kind !== 'window' && mark(q) === k),
  )
  const mapTitle = rules[s.mode]?.maps[s.map] ?? rules.zombies.maps[s.map]
  return (
    <div
      className={'veil fieldmap tactical' + (coin ? ' casino-plan' : '')}
      role="dialog"
      aria-modal="true"
      aria-label="Tactical map"
    >
      <article>
        <div className="blueprint">
          <Blueprint s={s} me={me} viewFloor={coin ? deck : undefined} />
          <span className="north-key">
            N<Navigation2 fill="currentColor" />
          </span>
        </div>
        <div className="map-info">
          <span className="live-location">
            <MapPin />
            {coin ? coinFloor(coinBand(me.deck)).slice(0, 2) + ' · ' : ''}
            {location(s, me)}
          </span>
          <h2>{mapTitle}</h2>
          {coin && (
            <div className="casino-floors" role="group" aria-label="View floor">
              {decks.map((y) => (
                <button key={y} onClick={() => setFloor(y)} aria-pressed={deck === y}>
                  <b>{coinFloor(y).slice(0, 2)}</b>
                  <span>{coinFloor(y).slice(3)}</span>
                </button>
              ))}
            </div>
          )}
          <p>
            {guidance(s, me)}
            {coin && pad
              ? ` (${gamepadGlyph('prevTab', padFamily)} / ${gamepadGlyph('nextTab', padFamily)} switch floor)`
              : ''}
          </p>
          {coin && (
            <div className="stair-key">
              <b>A</b> Bar <b>B</b> Arcade <b>C / D</b> Vault
            </div>
          )}
          <div className="map-key">
            <span>
              <Navigation2 fill="#ffd957" />
              You
            </span>
            <span>
              <Navigation2 fill="#55ecff" />
              Squad
            </span>
            {s.humans > 1 && (
              <span>
                <svg viewBox="-11 -11 22 22">
                  <SymbolMark type="downed" />
                </svg>
                {icons.downed[1]}
              </span>
            )}
            {legend.map((type) => (
              <span key={type}>
                <svg viewBox="-11 -11 22 22">
                  <SymbolMark type={type} />
                </svg>
                {icons[type][1]}
              </span>
            ))}
          </div>
          <button onClick={close} autoFocus>
            <ArrowLeft />
            Close map{pad ? ` (${gamepadGlyph('back', padFamily)})` : ''}
            <ChevronRight />
          </button>
        </div>
      </article>
    </div>
  )
}
