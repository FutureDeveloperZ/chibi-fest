import type { WebGLRenderer } from 'three'
import { BoxGeometry, EdgesGeometry, Group, LineBasicMaterial, LineSegments } from 'three'
import type { Field } from '../../../../packages/engine/field'
import type { Controls } from '../../../../packages/engine/input'
import type { Profile } from '../../../../packages/progression'
import { coverHeight, slide } from '../../../../packages/simulation/arena'
import { isCoin, walls } from '../../../../packages/simulation/coin'
import { player as createPlayer, equip, ladder } from '../../../../packages/simulation/roster'
import type { Match } from '../../../../packages/simulation/types'
import {
  resolveWeaponVariant,
  type WeaponVariant,
  weaponCatalog,
} from '../../../../packages/viewmodel/catalog'

export type PracticeOptions = {
  getProfile: () => Profile
  patch: (v: Partial<Profile>) => void
  controls: Controls
  range?: boolean
}

/** Dynamically imported only in solo development sessions. */
export function practice(s: Match, field: Field, r: WebGLRenderer, opts?: PracticeOptions) {
  const root = document.createElement('aside')
  root.style.cssText =
    'position:fixed;right:12px;top:12px;z-index:9999;background:#081425ef;color:white;padding:12px;font:12px/1.35 monospace;border-radius:8px;pointer-events:auto;width:308px;max-height:calc(100vh - 24px);overflow-y:auto;border:1px solid #68e6ff44;box-shadow:0 8px 28px #00000088'
  const meter = document.createElement('pre')
  meter.style.cssText = 'margin:0 0 8px;white-space:pre-wrap'
  const plot = document.createElement('canvas')
  plot.width = 220
  plot.height = 42
  plot.style.cssText = 'width:220px;height:42px;position:static;display:block;margin-bottom:8px'
  root.append(meter, plot)
  const ctx = plot.getContext('2d')

  const player = s.players[0]
  // Snapshot live profile skins so testing other weapons in Dev Gun Range
  // never permanently overwrites the player's Zombies / 1v1 Duel loadout.
  const originalSkins = opts ? { ...opts.getProfile().weaponSkins } : undefined
  let godMode = !!opts?.range
  let infAmmo = !!opts?.range
  let freezeZombies = !!opts?.range
  let cursorMode = false
  let dummyId: number | undefined

  const workbench = document.createElement('div')
  workbench.style.cssText =
    'border-top:1px solid #68e6ff33;padding-top:8px;display:flex;flex-direction:column;gap:7px'

  const header = document.createElement('div')
  header.style.cssText =
    'display:flex;justify-content:space-between;align-items:center;font-weight:700;color:#68e6ff;font-size:11px;letter-spacing:0.06em'
  header.textContent = 'DEV GUN & AIM WORKBENCH'
  const cursorHint = document.createElement('span')
  cursorHint.style.cssText = 'color:#9cc2d8;font-weight:400'
  cursorHint.textContent = 'Tab cursor · [ ] cycle'
  header.append(cursorHint)
  workbench.append(header)

  const toggleRow = document.createElement('div')
  toggleRow.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px'
  const makeBtn = (label: string, onClick: () => void) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = label
    b.style.cssText =
      'background:#12253d;color:#d9eefc;border:1px solid #68e6ff44;border-radius:4px;padding:4px 6px;font:11px monospace;cursor:pointer;text-align:left'
    b.onclick = (e) => {
      e.stopPropagation()
      onClick()
      syncUi()
    }
    return b
  }

  const setActiveStyle = (b: HTMLButtonElement, active: boolean) => {
    b.style.background = active ? '#68e6ff' : '#12253d'
    b.style.color = active ? '#061422' : '#d9eefc'
    b.style.fontWeight = active ? '700' : '400'
  }

  const godBtn = makeBtn('God Mode', () => {
    godMode = !godMode
  })
  const ammoBtn = makeBtn('Inf Ammo', () => {
    infAmmo = !infAmmo
  })
  const freezeBtn = makeBtn('Freeze AI', () => {
    freezeZombies = !freezeZombies
  })
  const dummyBtn = makeBtn('Target Dummy', () => {
    spawnTargetDummy()
  })
  toggleRow.append(godBtn, ammoBtn, freezeBtn, dummyBtn)
  workbench.append(toggleRow)

  const papRow = document.createElement('div')
  papRow.style.cssText = 'display:grid;grid-template-columns:repeat(4,1fr);gap:4px'
  const papBtns = [0, 1, 2, 3].map((tier) =>
    makeBtn(`PaP ${tier}`, () => {
      player.upgraded = tier
      equip(player, player.weapon)
      player.upgraded = tier
      player.reserve = player.maxAmmo * 5
    }),
  )
  papRow.append(...papBtns)
  workbench.append(papRow)

  const listWrap = document.createElement('div')
  listWrap.style.cssText =
    'display:grid;grid-template-columns:1fr;gap:3px;max-height:240px;overflow-y:auto;padding-right:2px'

  const selectVariant = (variant: WeaponVariant) => {
    const tier = player.upgraded
    equip(player, variant.weapon)
    player.upgraded = tier
    player.reserve = player.maxAmmo * 5
    if (opts) {
      const current = opts.getProfile().weaponSkins ?? {}
      opts.patch({ weaponSkins: { ...current, [variant.weapon]: variant.id } })
    }
    syncUi()
  }

  const variantButtons = weaponCatalog.map((v) => {
    const b = makeBtn(`${v.weapon.padEnd(3, ' ')} · ${v.name}`, () => selectVariant(v))
    b.dataset.variantId = v.id
    b.title = `${v.name} (${v.adsMode}, ${v.zoom}× zoom)`
    listWrap.append(b)
    return { variant: v, button: b }
  })
  workbench.append(listWrap)
  root.append(workbench)
  document.body.append(root)

  const syncUi = () => {
    setActiveStyle(godBtn, godMode)
    setActiveStyle(ammoBtn, infAmmo)
    setActiveStyle(freezeBtn, freezeZombies)
    papBtns.forEach((b, idx) => setActiveStyle(b, player.upgraded === idx))
    const active = resolveWeaponVariant(player.weapon, opts?.getProfile().weaponSkins)
    for (const { variant, button } of variantButtons) {
      setActiveStyle(button, variant.id === active.id)
    }
  }
  syncUi()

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
  const botCharacter = player.character === 'c012_00' ? 'c010_00' : 'c012_00'
  const botName = botCharacter === 'c012_00' ? 'Anis' : 'Rapi'
  let botId: number | undefined
  let botMessage = ''
  const frozenPos = new Map<number, { x: number; z: number; deck: number }>()

  function spawnTargetDummy() {
    if (s.over || player.hp <= 0 || player.downed) return
    const spot = { x: player.x, z: player.z, deck: player.deck }
    for (let i = 0; i < 32; i++) slide(s, spot, player.aimX * 0.25, player.aimZ * 0.25)
    const id = dummyId ?? s.players.length
    const dummy = createPlayer(s, id, 'c012_00')
    Object.assign(dummy, spot, {
      team: 1,
      hp: 500,
      aimX: -player.aimX,
      aimZ: -player.aimZ,
    })
    s.players[id] = dummy
    dummyId = id
    frozenPos.set(id, { x: spot.x, z: spot.z, deck: spot.deck })
    botMessage = 'Target dummy placed ahead.'
  }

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

  function cycleCatalog(step: number) {
    const active = resolveWeaponVariant(player.weapon, opts?.getProfile().weaponSkins)
    const idx = weaponCatalog.findIndex((v) => v.id === active.id)
    const next = weaponCatalog[(idx + step + weaponCatalog.length) % weaponCatalog.length]
    selectVariant(next)
  }

  function toggleCursor() {
    cursorMode = !cursorMode
    if (cursorMode) {
      document.exitPointerLock?.()
    } else {
      opts?.controls.lock()
    }
  }

  const keys: Record<string, () => void> = {
    F1: toggleCursor,
    Tab: toggleCursor,
    BracketLeft: () => cycleCatalog(-1),
    BracketRight: () => cycleCatalog(1),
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
      syncUi()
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
    beforeStep() {
      if (godMode) {
        player.hp = player.perks?.includes('Juggernog') ? 250 : 100
        player.protection = 1
        if (player.points < 999999) player.points = 999999
      }
      if (infAmmo) {
        if (player.reserve < player.maxAmmo * 5) player.reserve = player.maxAmmo * 5
        if (player.ammo <= 0 && !player.reload) player.ammo = player.maxAmmo
      }
      if (freezeZombies || dummyId !== undefined) {
        for (const p of s.players) {
          if (p.hp <= 0) continue
          if (freezeZombies && p.team === 1) {
            if (!frozenPos.has(p.id)) frozenPos.set(p.id, { x: p.x, z: p.z, deck: p.deck })
          }
        }
      }
    },
    afterStep() {
      for (const p of s.players) {
        if (p.hp <= 0) continue
        const isFrozen = (freezeZombies && p.team === 1) || p.id === dummyId
        if (!isFrozen) continue
        const snap = frozenPos.get(p.id)
        if (snap) {
          p.x = snap.x
          p.z = snap.z
          p.deck = snap.deck
          p.vx = 0
          p.vz = 0
          p.cooldown = 1
        }
      }
      if (!freezeZombies && dummyId !== undefined) {
        for (const id of [...frozenPos.keys()]) {
          if (id !== dummyId) frozenPos.delete(id)
        }
      } else if (!freezeZombies) {
        frozenPos.clear()
      }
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
      const variant = resolveWeaponVariant(player.weapon, opts?.getProfile().weaponSkins)
      const speed = Math.hypot(player.vx, player.vz)
      const fov = field.cam.fov
      meter.textContent = [
        'OFFLINE PRACTICE   F2 hide',
        Math.round(1000 / ms) + ' fps   ' + ms.toFixed(1) + ' ms',
        stats.render.calls + ' calls   ' + stats.render.triangles + ' tris',
        stats.memory.geometries + ' meshes   ' + stats.memory.textures + ' textures',
        'Tick ' + s.tick + '   ' + s.players.length + ' actors',
        s.bullets.length + ' projectiles   ' + (marks && 'count' in marks ? marks.count : 0) + ' marks',
        `${variant.weapon} · ${variant.name}`,
        `ADS ${variant.adsMode}${player.ads ? ' [ON]' : ''} · FOV ${fov.toFixed(1)}° · ${speed.toFixed(2)} m/s`,
        'F3 walls    F4 speed ' + rate + '×',
        'F6 step     F7 weapon',
        'F8 credits  F9 ability',
        ...(s.mode === 'zombies' ? ['F10 spawn friendly bot'] : []),
        ...(bot ? [botName + ' bot · ' + bot.weapon + ' · ' + bot.ammo + ' loaded'] : []),
        ...(botMessage ? [botMessage] : []),
      ].join('\n')
      syncUi()
      elapsed = frames = 0
    },
    dispose() {
      window.removeEventListener('keydown', handle)
      if (opts && originalSkins) opts.patch({ weaponSkins: originalSkins })
      root.remove()
      overlay.removeFromParent()
      edge.dispose()
      ink.dispose()
    },
  }
}
