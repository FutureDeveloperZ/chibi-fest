import { memo } from 'react'
import { B, coinDecks, fittings, outline, rooms, U, walls } from '../../../../packages/simulation/coin'

// Route plans, minimap and collisions use one metre-based coordinate system.
// Cache the path strings so that rotating the radar never rebuilds a floor.
const floors = coinDecks.map((deck) => {
  const floor = outline(deck)
    .map((ring) => 'M' + ring.map((p) => p.join(' ')).join('L') + 'Z')
    .join('')
  const sides = walls
    .filter((w) => w.deck === deck)
    .map((w) => 'M' + w.x + ' ' + w.z + 'L' + w.X + ' ' + w.Z)
    .join('')
  const furniture = fittings
    .filter((f) => f.deck === deck)
    .map(({ style, x, z, w, d, angle }) => {
      if (
        ['table', 'cafe', 'sun', 'island', 'pillar', 'coolant', 'blackjack', 'terrace'].includes(style)
      )
        return (
          'M' +
          (x - w / 2) +
          ' ' +
          z +
          'a' +
          w / 2 +
          ' ' +
          d / 2 +
          ' 0 1 1 ' +
          w +
          ' 0a' +
          w / 2 +
          ' ' +
          d / 2 +
          ' 0 1 1 ' +
          -w +
          ' 0Z'
        )
      if (angle) {
        const c = Math.cos(angle),
          s = Math.sin(angle),
          hw = w / 2,
          hd = d / 2
        const pt = (lx: number, lz: number) =>
          (x + c * lx + s * lz).toFixed(3) + ' ' + (z - s * lx + c * lz).toFixed(3)
        return 'M' + pt(-hw, -hd) + 'L' + pt(hw, -hd) + 'L' + pt(hw, hd) + 'L' + pt(-hw, hd) + 'Z'
      }
      return 'M' + (x - w / 2) + ' ' + (z - d / 2) + 'h' + w + 'v' + d + 'h' + -w + 'Z'
    })
    .join('')
  return { floor, sides, furniture }
})
const labelAt: Record<string, [number, number]> = {
  Marquee: [0, 29.9],
  'Golden Sun': [0, 2.7],
  'Grand Stair': [0, -9.05],
  'Bunny Bar': [-18.94, -6.52],
  Arcade: [19.74, -6.52],
  'High Roller': [40, -19.5],
  'Sports Book': [40, 5.4],
  'Black Vault': [0, 4.2],
  'Counting Ring': [0, 14.4],
  'Bullion Hall': [19, -29.1],
  'Coolant Tanks': [-35, -10],
  'Token Mill': [35, -10],
  'Armored Dock': [33, 27],
  'Suite 777': [37, -23.4],
  'Crystal Bar': [-37, -22.6],
  'Mirror Maze': [-38, -8.9],
  'Pool Terrace': [35, 28.2],
  'Roof Garden': [-35, 23.9],
  'Pit Office': [18, -33.16],
  Cashier: [-18, -33.16],
}
export const CoinPlan = memo(function CoinPlan({ deck, mini }: { deck: number; mini: boolean }) {
  const { floor, sides, furniture } = floors[coinDecks.indexOf(deck)]
  const line = deck === B ? '#85dbe5' : deck === U ? '#ffaccd' : '#ffd288'
  return (
    <>
      <path
        d={floor}
        fillRule="evenodd"
        fill={mini ? '#c5b9c742' : deck === B ? '#243744' : '#302035'}
      />
      <path d={furniture} fill={mini ? '#c7b6b6a6' : '#614453'} stroke={line} strokeWidth=".09" />
      <path d={sides} fill="none" stroke={line} strokeWidth={mini ? 0.3 : 0.23} />
      {deck === 0 && (
        <g stroke="#d5aa68" fill="none" strokeWidth=".19">
          <circle cy="3" r="7.3" />
          <circle cy="3" r="4.86" strokeWidth=".36" />
          <path d="M-1.8 10.2V36 M1.8 10.2V36 M-3 -3.7V-6.5 M3 -3.7V-6.5" />
        </g>
      )}
      {deck !== B && (
        <g stroke="#ca9a64" strokeWidth=".18" fill="#762c42">
          <path d="M-8.5 -17.5H8.5V-11.5H3.5V-6.5H-3.5V-11.5H-8.5Z" />
          <path d="M-8.5 -14.5h5M3.5 -14.5h5" strokeWidth="5.9" strokeDasharray=".18 .5" />
          <path d="M0 -11.5v5" strokeWidth="6.9" strokeDasharray=".18 .5" />
          {deck === 0 && <path d="M0 -17.5V-22.5" strokeWidth="6.4" strokeDasharray=".18 .5" />}
          <path
            d="M-5.35 -15.73L-6.64 -14.44L-5.35 -13.15M5.35 -15.73L6.64 -14.44L5.35 -13.15"
            stroke="#fff4c7"
            strokeWidth=".45"
            fill="none"
          />
        </g>
      )}
      {[-1, 1].map((a) => (
        <g key={a}>
          <g transform={'scale(' + a + ' 1)'} stroke="#ca9a64" strokeWidth=".19" fill="#762c42">
            {deck !== B && (
              <>
                <path d="M14.5 8A5 5 0 0 0 19.5 3H23.3A8.8 8.8 0 0 1 14.5 11.8Z" />
                {Array.from({ length: 11 }, (_, i) => (
                  <path key={i} d="M19.5 3H23.3" transform={'rotate(' + (i + 1) * 7.5 + ' 14.5 3)'} />
                ))}
              </>
            )}
            {deck !== U && (
              <>
                <path d="M28 12h4v9h-4Z" />
                <path d="M30 12v9" strokeWidth="4" strokeDasharray=".22 .58" />
              </>
            )}
          </g>
          {!mini && (
            <g className="stair-tag">
              {deck !== B && (
                <text x={a * 21.5} y="6.5">
                  {a < 0 ? 'A' : 'B'}
                </text>
              )}
              {deck !== U && (
                <text x={a * 30} y="17.53">
                  {a < 0 ? 'C' : 'D'}
                </text>
              )}
            </g>
          )}
        </g>
      ))}
      {!mini &&
        rooms
          .filter((r) => r[1] === deck)
          .map(([name, , x, z]) => {
            const [u, v] = labelAt[name] ?? [x, z]
            return (
              <text
                key={name}
                x={u}
                y={v + 0.62}
                className="room-tag"
                fontSize={name.length >= 12 ? 1.79 : 2.04}
              >
                {name.toUpperCase()}
              </text>
            )
          })}
    </>
  )
})
