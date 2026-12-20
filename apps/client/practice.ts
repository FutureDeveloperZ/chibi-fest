import type { Match } from '../../packages/simulation/types'
import type { Field } from '../../packages/engine/field'
import type { WebGLRenderer } from 'three'
import { equip, ladder, player as createPlayer } from '../../packages/simulation/roster'
import { BoxGeometry, EdgesGeometry, LineBasicMaterial, LineSegments, Group } from 'three'
import { coverHeight, slide } from '../../packages/simulation/arena'
import { walls } from '../../packages/simulation/coin'
import { isCoin } from '../../packages/simulation/coin'

/** Dynamically imported only in solo development sessions. */
export function practice(s: Match, field: Field, r: WebGLRenderer) {
  const root = document.createElement('aside')
  root.style.cssText =
    'position:fixed;right:12px;top:12px;z-index:9999;background:#081425ef;color:white;padding:14px;font:14px monospace;border-radius:8px;pointer-events:auto'
  const meter = document.createElement('pre')
  const plot = document.createElement('canvas')
  plot.width = 220
  plot.height = 42
  plot.style.cssText = 'width:220px;height:42px;position:static;display:block'
  root.append(meter, plot)
  const ctx = plot.getContext('2d')
  document.body.append(root)
  const overlay = new Group()
  const box = new BoxGeometry()
  const edge = new EdgesGeometry(box)
  box.dispose()
  const ink = new LineBasicMaterial({
    color: 0x59ffcb,
    depthTest: false,
    transparent: true,
    opacity: 0.7,
  })
  function wire(x: number, y: number, z: number, w: number, h: number, d: number, angle = 0) {
    const line = new LineSegments(edge, ink)
    line.position.set(x, y + h / 2, z)
    line.scale.set(w, h, d)
    line.rotation.y = angle
    overlay.add(line)
  }
  if (isCoin(s)) {
    for (const q of walls)
      wire(
        (q.x + q.X) / 2,
        q.deck,
        (q.z + q.Z) / 2,
        Math.hypot(q.X - q.x, q.Z - q.z),
        q.rail ? 1 : 6,
        0.28,
        -Math.atan2(q.Z - q.z, q.X - q.x),
      )
  } else for (const q of s.cover) wire(q.x, 0, q.z, q.w, coverHeight(s, q), q.d)
  overlay.visible = false
  field.scene.add(overlay)
  let rate = 1,
    single = false,
    weapon = 0,
    elapsed = 0,
    frames = 0
  const player = s.players[0]
  const botCharacter = player.character === 'c012_00' ? 'c010_00' : 'c012_00'
  const botName = botCharacter === 'c012_00' ? 'Anis' : 'Rapi'
  let botId: number | undefined
  let botMessage = ''

  function spawnBot() {
    if (s.mode !== 'zombies' || s.over || player.hp <= 0 || player.downed) return
    if (botId !== undefined && s.players[botId]?.hp > 0) {
      botMessage = 'A practice bot is already active.'
      return
    }

    for (const angle of [0, Math.PI / 4, -Math.PI / 4]) {
      const x = player.aimX * Math.cos(angle) - player.aimZ * Math.sin(angle)
      const z = player.aimZ * Math.cos(angle) + player.aimX * Math.sin(angle)
      const spot = { x: player.x, z: player.z, deck: player.deck }
      for (let i = 0; i < 10; i++) slide(s, spot, x * 0.24, z * 0.24)
      if (
        Math.abs(spot.deck - player.deck) > 0.1 ||
        Math.hypot(spot.x - player.x, spot.z - player.z) < 1.4
      )
        continue
      if (
        s.players.some(
          (p) =>
            p.hp > 0 &&
            Math.abs(p.deck - spot.deck) < 0.5 &&
            Math.hypot(p.x - spot.x, p.z - spot.z) < 0.85,
        )
      )
        continue

      const id = botId ?? s.players.length
      const bot = createPlayer(s, id, botCharacter)
      Object.assign(bot, spot, { team: 0, aimX: player.aimX, aimZ: player.aimZ })
      s.players[id] = bot
      botId = id
      botMessage = ''
      return
    }
    botMessage = 'Face an open spot and press F10 again.'
  }
  const keys: Record<string, () => void> = {
    F2: () => {
      root.hidden = !root.hidden
    },
    F3: () => {
      overlay.visible = !overlay.visible
    },
    F4: () => {
      rate = rate === 1 ? 0 : rate === 0 ? 0.25 : rate === 0.25 ? 4 : 1
    },
    F6: () => {
      single = true
      rate = 0
    },
    F7: () => {
      equip(player, ladder[weapon++ % ladder.length])
      player.reserve = player.maxAmmo * 5
    },
    F8: () => {
      player.points += 5000
    },
    F9: () => {
      player.burst = 100
      player.skill = 0
    },
  }
  if (s.mode === 'zombies') keys.F10 = spawnBot
  const handle = (event: KeyboardEvent) => {
    if (!Object.hasOwn(keys, event.code)) return
    event.preventDefault()
    if (!event.repeat) keys[event.code]()
  }
  window.addEventListener('keydown', handle)
  return {
    advance(dt: number) {
      if (single) {
        single = false
        return 1 / 60
      }
      return dt * rate
    },
    render(dt: number) {
      elapsed += dt
      frames++
      if (root.hidden || elapsed < 0.2) return
      const ms = (1000 * elapsed) / frames
      if (ctx) {
        ctx.drawImage(plot, -2, 0)
        ctx.clearRect(218, 0, 2, 42)
        ctx.fillStyle = ms > 20 ? '#ffbb6f' : '#66efc1'
        ctx.fillRect(218, 42 - Math.min(42, ms), 2, 42)
      }
      const stats = r.info
      const marks = field.scene.getObjectByName('Bullet impacts')
      const bot = botId === undefined ? undefined : s.players[botId]
      meter.textContent = [
        'OFFLINE PRACTICE   F2 hide',
        Math.round(1000 / ms) + ' fps   ' + ms.toFixed(1) + ' ms',
        stats.render.calls + ' calls   ' + stats.render.triangles + ' tris',
        stats.memory.geometries + ' meshes   ' + stats.memory.textures + ' textures',
        'Tick ' + s.tick + '   ' + s.players.length + ' actors',
        s.bullets.length + ' projectiles   ' + (marks && 'count' in marks ? marks.count : 0) + ' marks',
        'F3 walls    F4 speed ' + rate + '×',
        'F6 step     F7 weapon',
        'F8 credits  F9 ability',
        ...(s.mode === 'zombies' ? ['F10 spawn friendly bot'] : []),
        ...(bot ? [botName + ' bot · ' + bot.weapon + ' · ' + bot.ammo + ' loaded'] : []),
        ...(botMessage ? [botMessage] : []),
      ].join('\n')
      elapsed = frames = 0
    },
    dispose() {
      window.removeEventListener('keydown', handle)
      root.remove()
      overlay.removeFromParent()
      edge.dispose()
      ink.dispose()
    },
  }
}
