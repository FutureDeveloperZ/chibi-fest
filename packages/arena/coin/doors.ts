import * as T from 'three'
import { B, coinDecks, coinFloor } from '../../simulation/coin'
import { liftPose } from '../../simulation/lift'
import type { Match, Station } from '../../simulation/types'
import { black, brass, cream, gold, type Kit, lamp, metal, mint, red, steel, wine } from './kit'

export const faces = (q: Station) => Math.atan2(q.normal!.x, q.normal!.z)
export const nearby = (q: Station, c: T.Vector3, range = 36) =>
  Math.abs(q.deck! - c.y) < 9 && (q.x - c.x) ** 2 + (q.z - c.z) ** 2 < range * range
type Change = (s: Match, t: number, eye: T.Vector3, show: boolean) => void

// All four boards of a breach use one geometry. Changing the draw range
// restores or removes a plank without regenerating textures or geometry.
export function entrances(k: Kit, s: Match) {
  const { frame, box, text, part, halo } = k
  const updates: { q: Station; apply: Change }[] = []
  for (const [i, q] of s.stations.entries()) {
    const y = q.deck!,
      a = faces(q)
    if (q.kind === 'window') {
      frame(0, 0, 0, 0, true)
      for (let j = 0; j < 4; j++) {
        const h = 0.71 + j * 0.49,
          r = (j % 2 ? -1 : 1) * (0.05 + 0.071 * k.rand())
        box(0, h, 0.21, 2.88, 0.29, 0.121, j % 2 ? 0xb77543 : 0x875538, 6, 0, r)
        box(0, h - 0.115, 0.277, 2.87, 0.027, 0.018, 0x543728, 6, 0, r)
        for (const x of [-1.29, 1.29]) {
          box(x, h + x * r, 0.287, 0.073, 0.067, 0.045, steel, metal, 0, 0.55)
          box(x * 0.52, h + x * 0.52 * r + 0.08, 0.28, 0.34, 0.016, 0.008, 0x583623, 6, 0, r)
        }
      }
      const boards = part(),
        count = boards.geometry.index!.count / 4
      boards.position.set(q.x, y, q.z)
      boards.rotation.y = a
      updates.push({
        q,
        apply: (match, t, eye, show) => {
          const n = match.stations[i].boards
          boards.visible = show && !!n && nearby(q, eye, 32)
          if (boards.visible) boards.geometry.setDrawRange(0, n * count)
        },
      })
      continue
    }
    if (q.kind !== 'door') continue
    const w = q.span!,
      vault = q.name === 'Black Vault',
      below = y === B
    const accent = vault ? gold : q.lock === 'WIN' ? 0xff92ce : q.lock ? mint : below ? 0xafdbef : gold
    const height = vault ? 3.84 : 3.21
    frame(q.x, y, q.z, a)
    // Permanent transom and fluted jambs enclose the full opening.
    box(
      0,
      (5.93 + height) / 2,
      0,
      w + 0.31,
      5.93 - height,
      0.49,
      vault ? 0x27313d : below ? 0x354455 : 0x4a1620,
      11,
    )
    for (const f of [-1, 1]) {
      const x = f * (w / 2 + 0.002)
      box(x, 2.9, 0, vault ? 0.34 : 0.24, 5.8, vault ? 0.88 : 0.65, vault ? 0x1f2833 : black, 11)
      for (const h of [0.18, 0.44, height, height + 0.8, 5.54])
        box(x, h, 0, vault ? 0.48 : 0.36, 0.12, vault ? 0.98 : 0.76, vault ? gold : brass, metal)
      for (const b of [-1, 1]) {
        box(
          x,
          1.81,
          b * (vault ? 0.46 : 0.339),
          0.078,
          2.54,
          0.07,
          below && !vault ? steel : gold,
          metal,
        )
        box(x, 2.35, b * (vault ? 0.52 : 0.395), 0.045, 1.4, 0.045, vault ? red : accent, lamp)
      }
      if (vault) halo(x, 2.35, -0.6, 2.4, 2.8, '#ff4a38')
    }
    for (const h of [height - 0.04, height + 0.94, 5.57])
      box(0, h, 0, w, 0.095, vault ? 0.9 : 0.65, below && !vault ? steel : gold, metal)
    if (vault) {
      // Heavy circular bank-vault bulkhead collar framing the doorway.
      for (let j = 0; j < 16; j++) {
        const ang = (j * Math.PI) / 15,
          rx = Math.cos(ang) * 2.08,
          ry = 1.96 + Math.sin(ang) * 1.9
        box(rx, ry, -0.48, 0.52, 0.22, 0.24, steel, metal, 0, ang - Math.PI / 2)
        if (j % 2 === 0) box(rx * 0.92, ry, -0.61, 0.14, 0.14, 0.12, gold, metal, 0, ang)
      }
      halo(0, height + 0.45, -0.7, 4.8, 1.8, '#ffb84d')
    }
    for (const f of [0, Math.PI]) {
      frame(q.x, y, q.z, a + f)
      const title = q.labels ? q.labels[f ? 1 : 0] : q.name!
      if (q.name !== 'Red Carpet' || f !== 0)
        text(
          title,
          0,
          height + 0.449,
          vault ? 0.675 : 0.278,
          w - (vault ? 0.578 : 0.459),
          0.658,
          vault ? cream : below ? 0xaffff2 : cream,
          vault ? 0x3a0f18 : below ? 0x162836 : 0x2c0e14,
        )
      for (let j = -5; j <= 5; j++)
        box(j * w * 0.08, height + 0.962, vault ? 0.5 : 0.365, 0.055, 0.055, 0.045, accent, lamp)
      for (const b of [-1, 1]) {
        box(b * w * 0.308, 5.02, vault ? 0.48 : 0.27, w * 0.268, 0.059, 0.053, gold, metal)
        box(b * w * 0.32, 4.88, vault ? 0.48 : 0.27, w * 0.237, 0.033, 0.053, brass, metal)
      }
      if (!vault && q.name !== 'Red Carpet') k.art(9, 0, 4.89, 0.285, 1.09, 0.73)
    }
    frame(0, 0, 0, 0, true)
    if (vault) {
      // Iconic armored circular Bank Vault door with spoked brass locking wheel.
      box(0, height / 2, 0, w, height, 0.28, 0x2b3642, 11)
      for (let j = 0; j < 24; j++) {
        const ang = (j * Math.PI) / 12,
          rx = Math.cos(ang) * 1.62,
          ry = 1.88 + Math.sin(ang) * 1.62
        box(rx, ry, 0, 0.48, 0.22, 0.36, steel, metal, 0, ang - Math.PI / 2)
        if (j % 3 === 0) box(rx * 1.04, ry, 0, 0.16, 0.28, 0.44, gold, metal, 0, ang)
      }
      for (let j = 0; j < 16; j++) {
        const ang = (j * Math.PI) / 8,
          rx = Math.cos(ang) * 1.12,
          ry = 1.88 + Math.sin(ang) * 1.12
        box(rx, ry, 0, 0.5, 0.16, 0.42, 0x1d252e, metal, 0, ang - Math.PI / 2)
      }
      for (const f of [-1, 1]) {
        for (let j = 0; j < 8; j++) {
          const ang = (j * Math.PI) / 4
          box(
            Math.cos(ang) * 0.42,
            1.88 + Math.sin(ang) * 0.42,
            f * 0.28,
            0.86,
            0.08,
            0.08,
            gold,
            metal,
            0,
            ang,
          )
        }
        for (let j = 0; j < 16; j++) {
          const ang = (j * Math.PI) / 8
          box(
            Math.cos(ang) * 0.82,
            1.88 + Math.sin(ang) * 0.82,
            f * 0.31,
            0.35,
            0.09,
            0.09,
            gold,
            metal,
            0,
            ang - Math.PI / 2,
          )
        }
        box(0, 1.88, f * 0.3, 0.34, 0.34, 0.14, brass, metal, 0, Math.PI / 4)
        // Crisp parallel + symmetric X-crossing security lasers between emitter pods on the locked vault door.
        const lx = w * 0.455,
          lz = f * 0.37
        for (const ly of [0.58, 1.24, 1.9, 2.56]) {
          for (const s of [-1, 1]) {
            box(s * lx, ly, lz, 0.13, 0.15, 0.12, steel, metal)
            box(s * (lx - 0.06), ly, lz, 0.04, 0.06, 0.06, red, lamp)
          }
          box(0, ly, lz, lx * 2 - 0.1, 0.024, 0.024, red, lamp)
        }
        const diagLen = Math.hypot(lx * 2 - 0.1, 1.98),
          diagAng = Math.atan2(1.98, lx * 2 - 0.1)
        box(0, 1.57, f * 0.4, diagLen, 0.024, 0.024, red, lamp, 0, diagAng)
        box(0, 1.57, f * 0.4, diagLen, 0.024, 0.024, red, lamp, 0, -diagAng)
      }
      box(0, 3.15, 0, 2.1, 0.72, 0.44, black, 11)
      for (const f of [-1, 1]) {
        const h = 3.15,
          z = f * 0.25
        const uv = k.label('POWER', gold, 0x340c14)
        k.quad(
          [-0.86 * f, h + 0.24, z],
          [0.86 * f, h + 0.24, z],
          [0.86 * f, h - 0.24, z],
          [-0.86 * f, h - 0.24, z],
          0xffffff,
          17,
          uv,
        )
      }
    } else {
      box(0, height / 2, 0, w, height, 0.221, below ? 0x384557 : 0x4f1822, 11)
      for (const f of [-1, 1]) {
        const x = f * w * 0.25
        box(x, height / 2, 0, w * 0.457, height - 0.28, 0.268, below ? 0x243745 : 0x321118, 11)
        for (const u of [-1, 1])
          box(x + u * w * 0.196, height / 2, 0, 0.049, height - 0.48, 0.294, brass, metal)
        for (const h of [0.32, height - 0.32]) box(x, h, 0, w * 0.382, 0.052, 0.293, brass, metal)
        for (let j = -3; j <= 3; j++)
          box(x + j * w * 0.043, height / 2, 0, 0.029, height - 0.9, 0.292, below ? steel : brass, metal)
        box(x, height * 0.5, 0, 0.18, height * 0.84, 0.307, brass, metal, 0, 0.44 * f)
        box(x, height * 0.5, 0, 0.18, height * 0.84, 0.307, brass, metal, 0, -0.44 * f)
        box(0, 1.73 + f * 0.313, 0, 2.05, 0.043, 0.411, q.lock ? accent : red, lamp)
        box(f * 0.91, 1.73, 0, 0.073, 0.55, 0.425, brass, metal)
      }
      for (const h of [0.24, 1.014, height - 0.24])
        box(0, h, 0, w, 0.148, 0.335, below ? steel : brass, metal)
      box(0, 1.73, 0, 1.96, 0.76, 0.38, black, 11)
      const price = q.lock === 'PWR' ? 'POWER' : q.lock === 'WIN' ? 'JACKPOT' : String(q.cost)
      for (const f of [-1, 1]) {
        // Sign UVs face each corridor, including the back of a locked gate.
        const h = 1.73,
          z = f * 0.222
        const uv = k.label(price, q.lock ? accent : cream, 0x230d19)
        k.quad(
          [-0.81 * f, h + 0.25, z],
          [0.81 * f, h + 0.25, z],
          [0.81 * f, h - 0.25, z],
          [-0.81 * f, h - 0.25, z],
          0xffffff,
          17,
          uv,
        )
      }
    }
    const shutter = part()
    shutter.position.set(q.x, y, q.z)
    shutter.rotation.y = a
    updates.push({
      q,
      apply: (match, t, eye, show) => {
        const now = match.stations[i]
        const opened = now.open
          ? t === 0 || now.openedAt === undefined
            ? 1
            : T.MathUtils.smoothstep(match.tick - now.openedAt, 0, 17)
          : 0
        shutter.visible = show && opened < 1 && nearby(q, eye, 52)
        if (shutter.visible) {
          shutter.position.y = y + height * opened
          shutter.scale.y = 1 - opened
        }
      },
    })
  }
  // Recessed lift. The floor, riders and each pair of landing doors all sample
  // the same simulation timeline, including when an empty car comes to us.
  const leaves: { deck: number; side: number; mesh: T.Mesh }[] = []
  for (const deck of coinDecks) {
    frame(0, deck, -36.22)
    box(0, 4.67, 0, 6.94, 2.4, 0.3, black, 11)
    text('TETRA   •   LIFT', 0, 4.16, 0.18, 4.42, 0.78)
    text(coinFloor(deck), 0, 5.14, 0.18, 3.17, 0.59, mint)
    for (const sign of [-1, 1]) {
      box(sign * 2.48, 1.77, 0, 1.95, 3.56, 0.39, deck === B ? steel : wine, 11)
      box(sign * 1.55, 1.78, 0.23, 0.11, 3.57, 0.18, gold, metal)
      box(sign * 2.36, 1.57, 0.26, 1.19, 1.95, 0.22, black, 11)
      const q = s.stations.find((q) => q.kind === 'lift' && q.deck === deck && Math.sign(q.x) === sign)!
      text(q.name!, sign * 2.36, 2.07, 0.38, 1.64, 0.37, mint)
      for (const f of [-1, 1])
        box(
          sign * 2.36 + f * 0.117,
          1.46,
          0.412,
          0.085,
          0.394,
          0.1,
          mint,
          20,
          0,
          Math.sign(q.destination! - deck) * f * 0.72,
        )
      box(sign * 2.36, 0.91, 0.386, 0.93, 0.044, 0.1, mint, 20)
      box(sign * 2.138, 2.91, -1.84, 0.09, 6.1, 3.65, steel, 11)
      frame(0, 0, 0, 0, true)
      box(0, 1.74, 0, 1.5, 3.48, 0.117, steel, 11)
      for (const u of [-0.62, -0.5, 0.5, 0.62]) box(u, 1.74, 0, 0.044, 3.36, 0.156, brass, metal)
      for (const h of [0.22, 3.24]) box(0, h, 0, 1.5, 0.078, 0.169, gold, metal)
      box(-sign * 0.67, 1.74, 0, 0.025, 2.96, 0.17, mint, 20)
      const mesh = part()
      mesh.position.set(sign * 0.75, deck, -36.25)
      leaves.push({ deck, side: sign, mesh })
      frame(0, deck, -36.22)
    }
    halo(0, 3.62, 0.38, 4, 1.1, '#69ffcf')
  }
  frame(0, 0, 0, 0, true)
  // Luxury Art-Deco lift cabin interior with inlaid carpet, brass wainscoting & single continuous grab bar.
  for (const h of [-0.05, 3.65]) box(0, h, 0, 4.19, 0.114, 3.51, black, 11)
  box(0, 0.018, 0, 3.62, 0.024, 3.02, wine, 7)
  for (const a of [-1, 1]) {
    box(0, 0.032, a * 1.52, 3.68, 0.012, 0.06, gold, metal)
    box(a * 1.82, 0.032, 0, 0.06, 0.012, 3.1, gold, metal)
  }
  box(0, 1.83, -1.71, 4.19, 3.67, 0.085, 0x612d40, 8)
  // Framed gilded molding around the rear 777 emblem crest.
  box(0, 2.08, -1.66, 2.38, 1.62, 0.04, gold, metal)
  box(0, 2.08, -1.65, 2.26, 1.5, 0.04, black, 11)
  k.art(9, 0, 2.08, -1.62, 2.14, 1.42)
  box(0, 1.1, -1.56, 3.74, 0.082, 0.082, gold, metal)
  for (const u of [-1.45, 1.45]) box(u, 1.1, -1.62, 0.06, 0.06, 0.12, brass, metal)
  for (const f of [-1, 1]) {
    box(f * 2, 1.83, 0, 0.13, 3.64, 3.44, 0x361822, 8)
    box(f * 1.92, 0.54, 0, 0.04, 1.02, 3.26, black, 11)
    for (const y of [0.12, 1.05, 3.48]) box(f * 1.9, y, 0, 0.06, 0.06, 3.34, gold, metal)
    box(f * 1.34, 3.57, 0, 0.22, 0.1, 3, cream, lamp)
    box(f * 1.34, 3.55, 0, 0.3, 0.04, 3.08, brass, metal)
    box(f * 1.83, 1.1, 0, 0.082, 0.082, 3.36, gold, metal)
  }
  box(0, 1.74, 1.714, 3.98, 3.49, 0.075, steel, 11)
  const car = part()
  car.position.z = -38.05
  // Last panel is the cabin's inside sliding screen.
  const cap = car.geometry.index!.count
  return (
    match: Match,
    t: number,
    eye: T.Vector3,
    sealed: boolean,
    cellar: boolean,
    upper: boolean,
    main: boolean,
  ) => {
    for (const { q, apply } of updates) {
      const show = q.deck === B ? cellar : q.deck === 0 ? main : upper
      apply(match, t, eye, show && (!sealed || (q.z >= 20 && Math.abs(q.x) <= 10)))
    }
    const pose = liftPose(match.lift!, match.tick)
    car.visible = eye.z < -9 && Math.abs(eye.x) < 32
    car.position.y = pose.height
    car.geometry.setDrawRange(0, pose.door > 0.001 ? cap - 36 : cap)
    for (const { deck, side, mesh } of leaves) {
      mesh.visible = car.visible && Math.abs(eye.y - deck) < 8
      mesh.position.x = side * (0.751 + (pose.stop === deck ? 1.458 * pose.door : 0))
    }
  }
}
