import { Clock, Gamepad2, Heart, Search, Star, Trophy, Users } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { roster } from '../../../../packages/characters'
import {
  type GamepadLayout,
  type GamepadPromptStyle,
  gamepadBindingsGuide,
  triggerHaptic,
} from '../../../../packages/engine/gamepad'
import { type Profile, quests } from '../../../../packages/progression'
import { type Mode, rules } from '../../../../packages/simulation/types'
import type { GamepadStatus } from '../gamepad/useGamepad'
import { GraphicsSettings } from './GraphicsSettings'

export { Locker } from './Locker'
export { rosterUnitCode } from './locker-data'
export const titles: Record<Mode, string> = {
  zombies: 'Survive the waves. Hold interact to repair barriers, unlock doors and buy upgrades.',
  duel: 'First to 5 round wins. Symmetrical rotating weapons every round in the Duel Court.',
}
export const legacyModeNames: Record<string, string> = {
  zombies: rules.zombies.name,
  duel: rules.duel.name,
  cube_chase: 'Cube Chase',
  skirmish: '3v3 Skirmish',
  ffa: 'Free-for-All',
  instagib: 'Instagib SR',
  gun_game: 'Gun Game',
  strike: 'Nikke Strike',
  royale: 'Wings of Victory',
}
export const modeLabel = (mode: string) => legacyModeNames[mode] ?? mode
export const modes: Mode[] = ['zombies', 'duel']
const activeModes: Mode[] = ['zombies', 'duel']
export function Art({ mode = 'zombies', children }: { mode?: Mode; children?: ReactNode }) {
  return <div className={'art art-' + mode}>{children}</div>
}
export const getChar = (id: string) => roster.find((c) => c.id === id) ?? roster[0]
export type MenuProps = {
  p: Profile
  patch: (v: Partial<Profile>) => void
  go: (s: string) => void
  play: () => void
  emote: (s: string) => void
}
export function Options({ p, patch }: MenuProps) {
  return (
    <div className="row">
      <select aria-label="Map" value={p.map} onChange={(e) => patch({ map: +e.target.value })}>
        {rules[p.mode].maps.map((n, i) => (
          <option key={n} value={i}>
            {n}
          </option>
        ))}
      </select>
      <select
        aria-label="Difficulty"
        value={p.difficulty}
        onChange={(e) => patch({ difficulty: +e.target.value })}
      >
        {['Easy', 'Casual', 'Normal', 'Hard', 'Nightmare'].map((n, i) => (
          <option key={n} value={i}>
            {n}
          </option>
        ))}
      </select>
    </div>
  )
}
export function Discover(props: MenuProps & { destination: string }) {
  const { p, patch, play, go } = props
  const [q, search] = useState(''),
    [tab, filter] = useState('All games'),
    [detail, show] = useState(false)
  const recent = [
    ...new Set(p.history.map((r) => r.mode).filter((m): m is Mode => activeModes.includes(m as Mode))),
  ]
  const groups: Record<string, Mode[]> = {
    'All games': activeModes,
    Recent: recent,
    Favorites: activeModes.filter((m) => p.stars.includes(m)),
    Solo: activeModes,
    Multiplayer: activeModes,
    Cooperative: activeModes,
    Survival: activeModes,
  }
  const best = p.history.filter((h) => h.mode === p.mode).map((h) => h.score)
  const list = groups[tab].filter((m) => rules[m].name.toLowerCase().includes(q.toLowerCase()))
  const shelf = (name: string, items: Mode[]) => (
    <section>
      <h2>{name}</h2>
      <div className="cards">
        {items.map((m) => (
          <button
            key={m}
            onClick={() => {
              patch({ mode: m, map: m === p.mode ? p.map : m === 'zombies' ? 1 : 0 })
              show(true)
            }}
          >
            <Art mode={m}>
              <strong>{rules[m].name}</strong>
            </Art>
            <span>
              <Users /> {rules[m].players} slots {p.stars.includes(m) && <Heart fill="#ff5799" />}
            </span>
          </button>
        ))}
      </div>
    </section>
  )
  return (
    <main className="discover">
      <div className="row">
        <h1>Discover</h1>
        <label className="search">
          <Search />
          <input placeholder="Find a game" value={q} onChange={(e) => search(e.target.value)} />
        </label>
      </div>
      <div className="row tabs">
        {Object.keys(groups).map((g) => (
          <button className={g === tab ? 'on' : ''} key={g} onClick={() => filter(g)}>
            {g}
          </button>
        ))}
      </div>
      {!list.length ? (
        <p>No games in this selection.</p>
      ) : tab === 'All games' && !q ? (
        <>
          {shelf('Available modes', list)}
          {recent.length > 0 && shelf('Jump back in', recent)}
        </>
      ) : (
        shelf(tab, list)
      )}
      {detail && (
        <div className="veil" role="dialog" aria-label={rules[p.mode].name} onClick={() => show(false)}>
          <article onClick={(e) => e.stopPropagation()}>
            <Art mode={p.mode}>
              <strong>{rules[p.mode].name}</strong>
            </Art>
            <p>{titles[p.mode]}</p>
            <p>
              <Users /> {rules[p.mode].players} player slots •{' '}
              {rules[p.mode].seconds
                ? Math.ceil(rules[p.mode].seconds / 60) + ' min timer'
                : 'Endless waves'}{' '}
              {best.length > 0 && ' • Best ' + Math.max(...best)}
            </p>
            <Options {...props} />
            <p>
              Move with WASD, aim with the pointer and hold to fire. Use touch sticks or a gamepad on
              supported devices.
            </p>
            <div className="row">
              <button onClick={() => show(false)}>Back</button>
              <button
                aria-label="Favorite mode"
                onClick={() => patch({ stars: toggle(p.stars, p.mode) })}
              >
                <Heart fill={p.stars.includes(p.mode) ? '#ff5799' : 'none'} />
              </button>
              <button onClick={() => go(props.destination)}>Select</button>
              <button className="primary" onClick={play}>
                Play solo
              </button>
            </div>
          </article>
        </div>
      )}
    </main>
  )
}
function toggle(arr: string[], v: string) {
  return arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]
}
export function Career({ p, patch }: MenuProps) {
  const n = p.history.length,
    w = p.history.filter((h) => h.win).length
  const playedModes = [...new Set(p.history.map((h) => h.mode))]
  const stats = playedModes
    .map((mode) => ({ mode, games: p.history.filter((h) => h.mode === mode) }))
    .sort((a, b) => b.games.length - a.games.length)
  return (
    <main className="panel">
      <h1>Career</h1>
      <div className="line">
        <input
          aria-label="Profile name"
          maxLength={20}
          value={p.name}
          onChange={(e) => patch({ name: e.target.value })}
        />
        <h2>LV {1 + Math.floor(p.xp / 500)}</h2>
      </div>
      <p>{getChar(p.character).name} • Local records</p>
      <div className="stats">
        {[
          [n, 'Matches'],
          [w, 'Victories'],
          [n ? Math.round((w * 100) / n) + '%' : '—', 'Win rate'],
          [Math.floor(p.history.reduce((a, h) => a + h.seconds, 0) / 60) + 'm', 'Time played'],
        ].map(([v, l]) => (
          <div key={l}>
            <b>{v}</b>
            {l}
          </div>
        ))}
      </div>
      {stats.length > 0 && (
        <>
          <h2>Favorite • {modeLabel(stats[0].mode)}</h2>
          {stats.map(({ mode, games }) => (
            <div className="line" key={mode}>
              {modeLabel(mode)}{' '}
              <span>
                {games.length} played • Best {Math.max(...games.map((h) => h.score))}
              </span>
            </div>
          ))}
        </>
      )}
      <h2>Match history</h2>
      {!n && <p>Finish your first match to record a result.</p>}
      {p.history.slice(0, 25).map((h) => (
        <div className="line" key={h.at}>
          <Clock />
          {new Date(h.at).toLocaleDateString()} • {modeLabel(h.mode)}
          <span>
            {h.win ? 'Victory' : 'Finished'} • {h.kills} KOs • +{h.xp} XP
          </span>
        </div>
      ))}
    </main>
  )
}
export function Extras({ page, p, patch, go }: MenuProps & { page: string }) {
  const levels = Math.floor(p.xp / 500) + 1
  return (
    <main className="panel">
      <h1>{page}</h1>
      {page === 'Shop' ? (
        <>
          <h2>Prize booth • {p.coins} tokens</h2>
          {['Starlight', 'Sakura', 'Mochi'].map((n, i) => (
            <div className="line" key={n}>
              <Star />
              {n} • {i === 2 ? 'Bunny companion' : 'Aura'}
              {p.owned.includes(n) ? (
                <button
                  onClick={() => {
                    patch(i === 2 ? { pet: true } : { effect: n })
                    go('Locker')
                  }}
                >
                  Equip
                </button>
              ) : (
                <button
                  disabled={p.coins < i * 25}
                  onClick={() => patch({ coins: p.coins - i * 25, owned: [...p.owned, n] })}
                >
                  {25 * i} tokens
                </button>
              )}
            </div>
          ))}
          <p>Tokens come from playing matches and completing quests.</p>
        </>
      ) : page === 'Season' ? (
        <>
          <Art mode="zombies">
            <strong>Lantern Circuit</strong>
          </Art>
          <h2>Season 01 • Level {levels}</h2>
          <progress value={p.xp % 500} max="500" />
          <p>{p.xp % 500} / 500 XP</p>
          {[2, 3, 5, 10, 20].map((l) => (
            <div className="line" key={l}>
              Level {l} • {l * 10} tokens
              <button
                disabled={l > levels || p.claimed.includes('lv' + l)}
                onClick={() => patch({ claimed: [...p.claimed, 'lv' + l], coins: p.coins + 10 * l })}
              >
                {p.claimed.includes('lv' + l) ? 'Claimed' : 'Claim'}
              </button>
            </div>
          ))}
        </>
      ) : (
        quests(p).map((q) => (
          <div key={q.id} className="line">
            <Trophy />
            <div>
              {q.title}
              <progress max={q.target} value={q.count} />
            </div>
            <button
              disabled={q.count < q.target || p.claimed.includes(q.id)}
              onClick={() => patch({ coins: p.coins + 20, claimed: [...p.claimed, q.id] })}
            >
              {p.claimed.includes(q.id) ? 'Claimed' : '+20 tokens'}
            </button>
          </div>
        ))
      )}
    </main>
  )
}
export function Settings({
  p,
  patch,
  openHudEditor,
  gamepad,
}: MenuProps & { openHudEditor?: () => void; gamepad?: GamepadStatus }) {
  const [key, set] = useState<keyof Profile['bindings']>()
  const padFamily = gamepad?.family ?? (p.gamepadPrompts === 'auto' ? 'xbox' : p.gamepadPrompts)
  const padGuide = gamepadBindingsGuide(padFamily, p.gamepadLayout)
  return (
    <main className="panel">
      <h1>Settings</h1>
      <GraphicsSettings p={p} patch={patch} />
      <h2>General</h2>
      {(['scale', 'sensitivity', 'volume', 'music', 'sfx', 'voice', 'ui'] as const).map((k, i) => (
        <label className="line" key={k}>
          {['UI scale', 'Sensitivity', 'Master', 'Music', 'Effects', 'Squad voices', 'Interface'][i]}
          <input
            type="range"
            min={[0.8, 0.25][i] ?? 0}
            max={[1.25, 2][i] ?? 100}
            step={i < 2 ? 0.05 : 1}
            value={p[k]}
            onChange={(e) => patch({ [k]: +e.target.value })}
          />
          {Math.round(p[k] * (i < 2 ? 100 : 1))}%
        </label>
      ))}
      {(['shake', 'invert', 'contrast', 'bob'] as const).map((k, i) => (
        <label className="line" key={k}>
          {['Screen shake', 'Invert vertical aim', 'High contrast teams', 'Head bob'][i]}
          <input type="checkbox" checked={p[k]} onChange={() => patch({ [k]: !p[k] })} />
        </label>
      ))}
      <label className="line">
        First-person FOV
        <input
          type="range"
          min="55"
          max="100"
          step="1"
          value={p.fov}
          onChange={(e) => patch({ fov: +e.target.value })}
        />
        {p.fov}°
      </label>
      <h2>Controller</h2>
      <div className="line pad-status">
        <span>
          <Gamepad2 />
          {gamepad?.connected
            ? `Connected · ${gamepad.name} (${padFamily === 'playstation' ? 'PlayStation' : padFamily === 'nintendo' ? 'Nintendo' : 'Xbox'})`
            : 'No controller detected — press any button on a connected gamepad'}
        </span>
        {gamepad?.connected && (
          <button
            type="button"
            onClick={() => triggerHaptic('bash', true)}
            title="Test controller vibration"
          >
            Test rumble
          </button>
        )}
      </div>
      <div className="line">
        Button layout
        <select
          aria-label="Controller button layout"
          value={p.gamepadLayout}
          onChange={(e) => patch({ gamepadLayout: e.target.value as GamepadLayout })}
        >
          <option value="default">Default (R3 Crouch · D-pad ↓ Bash)</option>
          <option value="tactical">Tactical (R3 Bash · D-pad ↓ Crouch)</option>
        </select>
      </div>
      <div className="line">
        Button prompts
        <select
          aria-label="Controller button prompts"
          value={p.gamepadPrompts}
          onChange={(e) => patch({ gamepadPrompts: e.target.value as GamepadPromptStyle })}
        >
          <option value="auto">Auto-detect</option>
          <option value="xbox">Xbox (A / B / X / Y)</option>
          <option value="playstation">PlayStation (✕ / ○ / □ / △)</option>
          <option value="nintendo">Nintendo (B / A / Y / X)</option>
        </select>
      </div>
      <label className="line">
        Controller look sensitivity
        <input
          type="range"
          min="0.25"
          max="2.5"
          step="0.05"
          value={p.gamepadSensitivity}
          onChange={(e) => patch({ gamepadSensitivity: +e.target.value })}
        />
        {Math.round(p.gamepadSensitivity * 100)}%
      </label>
      <label className="line">
        Stick deadzone
        <input
          type="range"
          min="0.05"
          max="0.35"
          step="0.01"
          value={p.gamepadDeadzone}
          onChange={(e) => patch({ gamepadDeadzone: +e.target.value })}
        />
        {Math.round(p.gamepadDeadzone * 100)}%
      </label>
      <label className="line">
        Controller vibration
        <input
          type="checkbox"
          checked={p.gamepadVibration}
          onChange={() => patch({ gamepadVibration: !p.gamepadVibration })}
        />
      </label>
      <label className="line">
        Controller aim slowdown
        <input
          type="checkbox"
          checked={p.gamepadAimAssist}
          onChange={() => patch({ gamepadAimAssist: !p.gamepadAimAssist })}
        />
      </label>
      <dl className="pad-map-grid">
        {padGuide.map(([glyph, action]) => (
          <div key={action}>
            <dt>{action}</dt>
            <dd>
              <kbd>{glyph}</kbd>
            </dd>
          </div>
        ))}
      </dl>
      <h2>Controls</h2>
      {openHudEditor && (
        <div className="line">
          Mobile HUD &amp; Buttons<button onClick={openHudEditor}>Customize Layout</button>
        </div>
      )}
      {(Object.keys(p.bindings) as (keyof Profile['bindings'])[]).map((k) => (
        <div className="line" key={k}>
          {k}
          <button
            onClick={() => set(k)}
            onBlur={() => set(undefined)}
            onKeyDown={(e) => {
              if (k === key) {
                e.preventDefault()
                e.stopPropagation()
                const b = { ...p.bindings }
                for (const a of Object.keys(b) as (keyof typeof b)[]) if (b[a] === e.code) b[a] = b[k]
                b[k] = e.code
                patch({ bindings: b })
                set(undefined)
              }
            }}
          >
            {key === k ? 'Press key' : p.bindings[k]}
          </button>
        </div>
      ))}
    </main>
  )
}
