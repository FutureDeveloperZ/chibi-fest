import * as T from 'three'
import type { Station } from '../simulation/types'

function windowExteriorTexture() {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 384
  const ctx = c.getContext('2d')!
  // Moonlit exterior night sky looking out through the breach
  const sky = ctx.createLinearGradient(0, 0, 0, 384)
  sky.addColorStop(0, '#1e3c68')
  sky.addColorStop(0.42, '#112545')
  sky.addColorStop(0.74, '#091529')
  sky.addColorStop(1, '#040912')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, 512, 384)

  // Soft moonlight haze in upper right
  const moon = ctx.createRadialGradient(380, 74, 6, 380, 74, 155)
  moon.addColorStop(0, 'rgba(215, 236, 255, 0.72)')
  moon.addColorStop(0.22, 'rgba(130, 185, 245, 0.28)')
  moon.addColorStop(1, 'rgba(15, 35, 70, 0)')
  ctx.fillStyle = moon
  ctx.fillRect(0, 0, 512, 384)

  ctx.fillStyle = '#071122'
  ctx.beginPath()
  ctx.moveTo(0, 384)
  ctx.lineTo(0, 246)
  ctx.lineTo(95, 230)
  ctx.lineTo(145, 244)
  ctx.lineTo(160, 178)
  ctx.lineTo(205, 178)
  ctx.lineTo(212, 238)
  ctx.lineTo(315, 224)
  ctx.lineTo(410, 242)
  ctx.lineTo(512, 218)
  ctx.lineTo(512, 384)
  ctx.closePath()
  ctx.fill()

  // Subtle ground mist
  const mist = ctx.createLinearGradient(0, 220, 0, 384)
  mist.addColorStop(0, 'rgba(100, 155, 215, 0.0)')
  mist.addColorStop(0.5, 'rgba(110, 165, 225, 0.14)')
  mist.addColorStop(1, 'rgba(8, 16, 30, 0.72)')
  ctx.fillStyle = mist
  ctx.fillRect(0, 220, 512, 164)

  // Broken glass shards glinting in corners
  ctx.fillStyle = 'rgba(170, 218, 255, 0.24)'
  ctx.strokeStyle = 'rgba(215, 242, 255, 0.55)'
  ctx.lineWidth = 2
  const shards = [
    [
      [0, 0],
      [118, 0],
      [52, 46],
      [22, 92],
      [0, 118],
    ],
    [
      [512, 0],
      [392, 0],
      [456, 38],
      [486, 86],
      [512, 108],
    ],
    [
      [0, 384],
      [88, 384],
      [42, 338],
      [0, 296],
    ],
    [
      [512, 384],
      [420, 384],
      [472, 344],
      [512, 304],
    ],
  ]
  for (const pts of shards) {
    ctx.beginPath()
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  }

  // Deep recessed shadow border (ambient occlusion inside frame)
  const border = ctx.createLinearGradient(0, 0, 0, 48)
  border.addColorStop(0, 'rgba(0, 0, 0, 0.85)')
  border.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = border
  ctx.fillRect(0, 0, 512, 48)
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)'
  ctx.lineWidth = 26
  ctx.strokeRect(0, 0, 512, 384)

  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}

function plankTexture(variant: number) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 96
  const ctx = c.getContext('2d')!
  ctx.fillStyle = variant % 2 ? '#8f5d38' : '#7a4d2e'
  ctx.fillRect(0, 0, 512, 96)
  // Wood grain streaks
  for (let i = 0; i < 28; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(38, 20, 9, 0.22)' : 'rgba(195, 140, 88, 0.14)'
    const y = (i * 3.6 + ((variant * 7) % 11)) % 96
    ctx.fillRect(0, y, 512, 2 + (i % 3))
  }
  // Bevel top/bottom shadow
  ctx.fillStyle = 'rgba(255, 224, 185, 0.18)'
  ctx.fillRect(0, 0, 512, 6)
  ctx.fillStyle = 'rgba(18, 8, 2, 0.42)'
  ctx.fillRect(0, 88, 512, 8)
  // Metallic nail heads near each end
  for (const x of [34, 478]) {
    for (const y of [26, 68]) {
      ctx.fillStyle = '#2b333d'
      ctx.beginPath()
      ctx.arc(x, y, 6, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#9aa8b8'
      ctx.beginPath()
      ctx.arc(x - 1.5, y - 1.5, 2.5, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}

function benchScreenTexture(cost: number) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 192
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#130b26'
  ctx.fillRect(0, 0, 512, 192)
  ctx.strokeStyle = '#ff63df'
  ctx.lineWidth = 6
  ctx.strokeRect(8, 8, 496, 176)
  ctx.textAlign = 'center'
  ctx.shadowColor = '#ff4cd8'
  ctx.shadowBlur = 12
  ctx.fillStyle = '#ffd6f8'
  ctx.font = '900 48px sans-serif'
  ctx.fillText('UPGRADE BENCH', 256, 86)
  ctx.fillStyle = '#6cf8ff'
  ctx.shadowColor = '#28e7ff'
  ctx.font = '800 36px monospace'
  ctx.fillText(`PACK OVERCLOCK • ${cost} PT`, 256, 144)
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}

/** Local +Z faces into the playable space; -Z presses flush against the perimeter wall. */
export function station(q: Station, wallOffset = 0.56) {
  const g = new T.Group()
  g.position.set(q.x, q.deck ?? 0, q.z)
  if (q.normal) g.rotation.y = Math.atan2(q.normal.x, q.normal.z)
  else if (q.kind === 'door' || Math.abs(q.x) > 16)
    g.rotation.y = q.x < 0 ? Math.PI / 2 : -Math.PI / 2
  else if (q.z > 0) g.rotation.y = Math.PI
  const boards: T.Mesh[] = []

  function part(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    lit = false,
    rough = 0.62,
  ) {
    const mat = lit
      ? new T.MeshBasicMaterial({ color })
      : new T.MeshStandardMaterial({ color, roughness: rough, metalness: 0.25 })
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), mat)
    mesh.position.set(x, y, z)
    g.add(mesh)
    return mesh
  }

  const dark = 0x142236,
    gray = 0x455568,
    amber = 0xffbe48

  if (q.kind === 'door') {
    part(0, 1.45, 0, 3.96, 2.9, 0.86, dark)
    const c = document.createElement('canvas')
    c.width = 768
    c.height = 512
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#273444'
    ctx.fillRect(0, 0, 768, 512)
    for (let i = 0; i < 2; i++) {
      const x = i * 384
      ctx.fillStyle = '#586679'
      ctx.fillRect(x + 9, 6, 366, 498)
      ctx.fillStyle = '#344058'
      ctx.fillRect(x + 26, 25, 332, 458)
      ctx.fillStyle = '#202b39'
      ctx.fillRect(x + 48, 50, 288, 92)
      ctx.fillStyle = '#fe6c42'
      ctx.fillRect(x + 54, 58, 276, 5)
      for (let r = 0; r < 4; r++) {
        ctx.fillStyle = '#4c5d69'
        ctx.fillRect(x + 55, 74 + r * 16, 274, 9)
      }
      for (let j = 0; j < 13; j++) {
        ctx.fillStyle = j % 2 ? '#f3b447' : '#121e2e'
        ctx.beginPath()
        ctx.moveTo(x + 36 + j * 23, 426)
        ctx.lineTo(x + 59 + j * 23, 426)
        ctx.lineTo(x + 82 + j * 23, 462)
        ctx.lineTo(x + 59 + j * 23, 462)
        ctx.fill()
      }
    }
    ctx.textAlign = 'center'
    ctx.fillStyle = '#ebf5ff'
    ctx.font = '900 92px sans-serif'
    ctx.fillText('GATE', 192, 293)
    ctx.fillText(q.x < 0 ? '01' : '02', 576, 293)
    ctx.font = 'bold 31px monospace'
    ctx.fillStyle = '#ffce70'
    ctx.fillText('ACCESS • ' + q.cost, 192, 352)
    ctx.fillText('LOCKED', 576, 352)
    const tex = new T.CanvasTexture(c)
    tex.colorSpace = T.SRGBColorSpace
    for (const side of [-1, 1]) {
      const face = new T.Mesh(
        new T.PlaneGeometry(3.86, 2.78),
        new T.MeshStandardMaterial({ map: tex }),
      )
      face.position.set(0, 1.44, side * 0.44)
      if (side === -1) face.rotation.y = Math.PI
      g.add(face)
      part(side * 1.92, 1.45, 0, 0.08, 2.9, 1, amber, true)
      part(0, 2.8, side * 0.465, 1.2, 0.07, 0.04, 0xff5656, true)
    }
  } else if (q.kind === 'window' && q.normal) {
    for (let i = 0; i < 4; i++) {
      const m = new T.Mesh(
        new T.BoxGeometry(2.65, 0.19, 0.08),
        new T.MeshStandardMaterial({ map: plankTexture(i), roughness: 0.86 }),
      )
      m.position.set(0, 0.59 + i * 0.44, 0.26)
      m.rotation.z = i % 2 ? 0.043 : -0.059
      g.add(m)
      boards.push(m)
    }
  } else if (q.kind === 'window') {
    const z0 = -wallOffset
    const front = 0.28
    const depth = front - z0
    const midZ = (z0 + front) * 0.5
    // Deep recessed breach alcove so zombies stand BEHIND the planks and bars, then climb out
    // Lower masonry bulkhead & sill (encloses the alcove base up to sill height)
    part(0, 0.39, midZ, 2.38, 0.78, depth + 0.08, 0x222c3a, false, 0.88)
    part(0, 0.82, midZ + 0.03, 2.48, 0.14, depth + 0.16, 0x5c6b7c, false, 0.82)
    // Heavy concrete lintel & dark alcove ceiling
    part(0, 2.38, midZ + 0.03, 2.54, 0.18, depth + 0.18, 0x546375, false, 0.82)
    // Deep side jambs forming the dark exterior alcove walls
    for (const sign of [-1, 1]) {
      part(sign * 1.13, 1.6, midZ, 0.18, 1.46, depth + 0.1, 0x2b3646, false, 0.65)
      part(sign * 1.03, 1.6, front + 0.02, 0.05, 1.42, 0.1, 0x627488, false, 0.45)
    }
    // Moonlit exterior night backdrop at the back of the alcove (behind the spawning zombie)
    const view = new T.Mesh(
      new T.PlaneGeometry(2.08, 1.44),
      new T.MeshBasicMaterial({ map: windowExteriorTexture() }),
    )
    view.position.set(0, 1.6, z0 + 0.04)
    g.add(view)
    // Cool exterior moonlight strip tucked under front lintel
    part(0, 2.27, front - 0.02, 2.02, 0.04, 0.06, 0x7cbfff, true)
    // Steel security bars across the front opening (zombie stands behind these!)
    part(0, 1.62, front - 0.02, 2.08, 0.05, 0.05, 0x1e2833, false, 0.5)
    for (const bx of [-0.74, 0.74]) {
      part(bx, 1.6, front - 0.02, 0.055, 1.44, 0.055, 0x202b36, false, 0.5)
    }
    for (const [bx, tilt] of [
      [-0.28, -0.14],
      [0.28, 0.16],
    ]) {
      const bar = part(bx, 1.6, front, 0.055, 1.42, 0.055, 0x26323f, false, 0.5)
      bar.rotation.z = tilt
    }
    // Chunky textured wooden barricade planks mounted in FRONT of the bars & zombie (0–4 boards)
    const plankMats = [0, 1].map(
      (v) =>
        new T.MeshStandardMaterial({
          map: plankTexture(v),
          roughness: 0.85,
          metalness: 0.05,
        }),
    )
    for (let i = 0; i < 4; i++) {
      const m = new T.Mesh(new T.BoxGeometry(2.24, 0.24, 0.075), plankMats[i % 2])
      m.position.set(i % 2 ? 0.03 : -0.03, 1.04 + i * 0.36, front + 0.08 + (i % 2) * 0.03)
      m.rotation.z = (i % 2 ? 1 : -1) * 0.04
      g.add(m)
      boards.push(m)
    }
  } else {
    // Pack-a-Punch / Upgrade Bench
    const z0 = -wallOffset + 0.35
    const accent = 0xff59d5
    part(0, 0.57, z0, 1.64, 1.12, 0.72, dark)
    part(0, 1.15, z0, 1.74, 0.12, 0.82, gray)
    part(0, 1.66, z0 - 0.18, 1.62, 0.84, 0.24, 0x1d263b)
    const screen = new T.Mesh(
      new T.PlaneGeometry(1.48, 0.56),
      new T.MeshBasicMaterial({ map: benchScreenTexture(q.cost) }),
    )
    screen.position.set(0, 1.72, z0 - 0.05)
    g.add(screen)
    for (let i = 0; i < 4; i++) part(0, 0.2 + i * 0.2, z0 + 0.37, 1.28, 0.08, 0.03, gray)
    for (const side of [-1, 1]) {
      part(side * 0.72, 0.64, z0 + 0.38, 0.045, 0.78, 0.045, accent, true)
      part(side * 0.74, 1.68, z0 - 0.14, 0.06, 0.82, 0.06, 0x5affec, true)
    }
    part(0, 2.1, z0 - 0.18, 1.68, 0.06, 0.26, accent, true)
  }

  return {
    group: g,
    update(next: Station, tick: number, motion: boolean) {
      g.visible = !next.open
      boards.forEach((m, i) => {
        m.visible = i < next.boards
        if (!q.normal) return
        const age = (tick - (next.brokenAt ?? -60)) / 60
        const falling = motion && i === next.boards && age >= 0 && age < 0.46
        const t = falling ? age : 0
        m.visible ||= falling
        m.position.y = 0.59 + i * 0.44 + t * 0.61 - 12 * t * t
        m.position.z = 0.26 + t * 1.32
        m.rotation.z = (i % 2 ? 1 : -1) * (0.05 + t * 1.34)
        m.rotation.x = t * 5
      })
    },
  }
}
