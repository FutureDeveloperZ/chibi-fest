// Visual QA fixtures. Imported only by the development server in hud.mjs.
import { createRoot } from 'react-dom/client'
import { ZombieHUD } from '../../apps/client/features/hud/ZombieHUD'
import { TouchControls } from '../../apps/client/features/touch/TouchControls'
import { bindings } from '../../packages/progression'
import { createMatch } from '../../packages/simulation/index'
import '@fontsource/barlow/latin-600.css'
import '@fontsource/barlow/latin-800.css'
import '@fontsource/kanit/latin-900-italic.css'
import '@fontsource/kanit/latin-800.css'
import '../../apps/client/style.css'
import '../../apps/client/features/play/play.css'

const root = createRoot(document.getElementById('app')!)
window.fixture = (type: string, scale = 1) => {
  const squad = type === 'coinmap' || type === 'squad' || type === 'map'
  const s = createMatch({ mode: 'zombies', humans: squad ? 4 : 1, map: type.startsWith('coin') ? 2 : 1 })
  const me = s.players[0]
  document.documentElement.style.setProperty('--scale', String(scale))
  s.phase = 'live'
  s.players.forEach((p, i) => {
    p.points = [5750, 13250, 2460, 580][i]
    p.kills = [26, 12, 36, 7][i]
  })
  s.tick = 7704
  s.pending = 2
  if (type === 'start') {
    me.points = 500
    me.kills = 0
  }
  if (type === 'squad' || type === 'critical') {
    s.round = type === 'squad' ? 9 : 18
    me.perks = ['Quick Revive', 'Juggernog', 'Double Tap', 'Mule Kick', 'Speed Cola']
    Object.assign(me, {
      points: 23750,
      hp: type === 'squad' ? 215 : 32,
      exhausted: type === 'critical',
      ammo: 3,
      holster: { weapon: 'SMG', ammo: 15, reserve: 36 },
      stamina: 25,
      reserve: 103,
      upgraded: true,
    })
    s.double = 17.3
    s.purge = 3.3
    const w = s.stations.find((q) => q.kind === 'window')!
    Object.assign(me, { x: w.x, z: w.z, interacting: 0.4 })
    w.boards = 2
  }
  if (type === 'gate') {
    Object.assign(me, { x: -15.16, z: 15, points: 560, hp: 72, reload: 0.24 })
    s.round = 4
  }
  if (type === 'booth') {
    s.round = 5
    Object.assign(me, { x: 0, z: -31.9, boothUntil: 1320, ammo: 12 })
  }
  root.render(
    <div key={type} className="hud zombies no-motion">
      <ZombieHUD
        s={s}
        me={me}
        interactKey="E"
        reloadKey="R"
        pad={false}
        pause={() => {}}
        toggle={() => {}}
        swapKey="Q"
      />
      <div className="reticle" style={{ width: 22 }}>
        {[0, 90, 180, 270].map((r) => (
          <i key={r} style={{ transform: 'rotate(' + r + 'deg)' }} />
        ))}
      </div>
      <TouchControls controls={null} mode="zombies" match={s} me={me} binds={bindings} />
    </div>,
  )
}
