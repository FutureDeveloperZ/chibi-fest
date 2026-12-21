import type { Fixture } from '../../simulation/coin'
import { Ink } from './ink'
import {
  black,
  brass,
  cloth,
  cream,
  gold,
  ivory,
  type Kit,
  lamp,
  metal,
  mint,
  red,
  steel,
  tau,
  wine,
  type XYZ,
} from './kit'

const wood = 0x6e3d2b,
  mahogany = 0x461c1d,
  ebony = 0x1d161b,
  teal = 0x1d5f5e,
  slate = 0x2a333d,
  velvet = 0x6b1426

// Flat circular medallion facing +Z (XY plane) for wall records, vault wheels, gauges & portholes.
export function discZ(
  k: Kit,
  x: number,
  y: number,
  z: number,
  r: number,
  col: number,
  kind = 11,
  n = 12,
) {
  const { quad } = k
  for (let j = 0; j < n; j++) {
    const a0 = (tau * j) / n,
      a1 = (tau * (j + 1)) / n
    quad(
      [x, y, z],
      [x + r * Math.cos(a0), y + r * Math.sin(a0), z],
      [x + r * Math.cos(a1), y + r * Math.sin(a1), z],
      [x, y, z],
      col,
      kind,
    )
  }
}

// Horizontal cylinder along X (for raffle drums, overhead pipes & rollers).
export function cylX(
  k: Kit,
  x: number,
  y: number,
  z: number,
  r: number,
  len: number,
  col: number,
  kind = metal,
  n = 10,
) {
  const { quad } = k,
    hl = len / 2
  for (let j = 0; j < n; j++) {
    const a0 = (tau * j) / n,
      a1 = (tau * (j + 1)) / n
    const c0 = Math.cos(a0) * r,
      s0 = Math.sin(a0) * r,
      c1 = Math.cos(a1) * r,
      s1 = Math.sin(a1) * r
    quad(
      [x - hl, y + s0, z + c0],
      [x + hl, y + s0, z + c0],
      [x + hl, y + s1, z + c1],
      [x - hl, y + s1, z + c1],
      col,
      kind,
    )
    for (const s of [-1, 1])
      quad(
        [x + s * hl, y, z],
        [x + s * hl, y + s0, z + c0],
        [x + s * hl, y + s1, z + c1],
        [x + s * hl, y, z],
        col,
        kind,
      )
  }
}

// Compact sculpted twin-rabbit plushie (Blanc white or Noir dark).
// Used on Night Market prize shelves and Prize Pavilion showcases.
export function miniBunny(
  k: Kit,
  x: number,
  y: number,
  z: number,
  white: boolean,
  sc = 1,
  rot = 0,
  tipped = false,
) {
  const { box, oval } = k
  const fur = white ? 0xf7e4c8 : 0x2b1e2c,
    inner = white ? 0xf39282 : 0x7e2a44,
    bow = white ? 0x261d2b : 0xdc2f58
  const eye = white ? 0x3a1412 : gold
  const cr = Math.cos(rot),
    sr = Math.sin(rot)
  const pt = (lx: number, ly: number, lz: number): XYZ => {
    if (tipped) {
      // Resting sideways on the floor/counter as an outbreak detail.
      const rx = ly * sc,
        ry = (lx + 0.12) * sc,
        rz = lz * sc
      return [x + rx * cr + rz * sr, y + ry, z + rz * cr - rx * sr]
    }
    return [x + (lx * cr + lz * sr) * sc, y + ly * sc, z + (lz * cr - lx * sr) * sc]
  }
  const pBody = pt(0, 0.13, 0),
    pHead = pt(0, 0.28, 0),
    pNose = pt(0, 0.27, 0.092),
    pTail = pt(0, 0.09, -0.08)
  oval(
    pBody[0],
    pBody[1],
    pBody[2],
    0.085 * sc,
    0.105 * sc,
    0.075 * sc,
    fur,
    cloth,
    6,
    4,
    rot,
    tipped ? Math.PI / 2 : 0,
  )
  oval(
    pHead[0],
    pHead[1],
    pHead[2],
    0.095 * sc,
    0.09 * sc,
    0.088 * sc,
    fur,
    cloth,
    7,
    4,
    rot,
    tipped ? Math.PI / 2 : 0,
  )
  oval(pNose[0], pNose[1], pNose[2], 0.014 * sc, 0.012 * sc, 0.014 * sc, inner, 11, 5, 3, rot)
  oval(pTail[0], pTail[1], pTail[2], 0.032 * sc, 0.032 * sc, 0.032 * sc, fur, cloth, 5, 3, rot)
  for (const e of [-1, 1]) {
    const pEar = pt(e * 0.042, 0.43, 0),
      pIn = pt(e * 0.043, 0.43, 0.022)
    const pEye = pt(e * 0.038, 0.29, 0.082),
      pFoot = pt(e * 0.045, 0.04, 0.045)
    oval(
      pEar[0],
      pEar[1],
      pEar[2],
      0.028 * sc,
      0.105 * sc,
      0.028 * sc,
      fur,
      cloth,
      5,
      3,
      rot,
      tipped ? Math.PI / 2 - e * 0.18 : -e * 0.22,
    )
    oval(
      pIn[0],
      pIn[1],
      pIn[2],
      0.015 * sc,
      0.068 * sc,
      0.012 * sc,
      inner,
      cloth,
      5,
      3,
      rot,
      tipped ? Math.PI / 2 - e * 0.18 : -e * 0.22,
    )
    oval(pEye[0], pEye[1], pEye[2], 0.012 * sc, 0.018 * sc, 0.01 * sc, eye, white ? 11 : lamp, 4, 3, rot)
    oval(pFoot[0], pFoot[1], pFoot[2], 0.032 * sc, 0.034 * sc, 0.046 * sc, fur, cloth, 5, 3, rot)
    const pBow = pt(e * 0.026, 0.195, 0.072)
    box(pBow[0], pBow[1], pBow[2], 0.036 * sc, 0.032 * sc, 0.018 * sc, bow, cloth, rot, 0.6)
  }
  const pGem = pt(0, 0.195, 0.084)
  oval(pGem[0], pGem[1], pGem[2], 0.016 * sc, 0.016 * sc, 0.014 * sc, gold, metal, 5, 3, rot)
}

// ============================================================================
// 1. JAZZ CLUB — Piano stage ensemble, vintage mic, double bass, sax, bar upgrades,
//    draped cabaret curtains & warm stage acoustics.
// ============================================================================
export function jazzPianoStage(k: Kit, q: Fixture) {
  const { box, tube, oval, quad, halo } = k
  const inClub = q.x < -20
  // Grand piano body, curved tail, golden inner soundboard harp & strings.
  box(0, 0.84, 0.18, 1.72, 0.38, 1.18, ebony, 11)
  tube(0.28, 0.84, -0.46, 0.62, 0.38, ebony, 11, 16)
  for (const y of [0.66, 1.04]) box(0, y, 0.18, 1.76, 0.04, 1.22, gold, metal)
  box(0.04, 1.035, 0.04, 1.44, 0.025, 0.92, brass, metal)
  for (let s = -4; s <= 4; s++)
    box(s * 0.14, 1.055, -0.04, 0.014, 0.012, 1.14 - Math.abs(s) * 0.06, gold, metal)
  // Raised angled piano lid + golden prop stick.
  box(0, 1.36, -0.12, 1.68, 0.06, 1.26, 0x241c22, 11, 0, 0.32)
  box(0.52, 1.26, 0.34, 0.035, 0.64, 0.035, gold, metal, 0, -0.18)
  // Keyboard, black sharps & sheet music stand with printed staff lines.
  box(0, 0.74, 0.86, 1.54, 0.14, 0.36, 0x22191e, 11)
  box(0, 0.82, 0.88, 1.44, 0.04, 0.24, ivory, 11)
  for (let j = -6; j <= 6; j++)
    if (j % 3 !== 0) box(j * 0.1, 0.845, 0.82, 0.048, 0.035, 0.13, 0x181216, 11)
  box(0, 1.12, 0.68, 0.6, 0.38, 0.03, 0x261a1c, 6, 0, -0.18)
  for (const s of [-1, 1]) {
    box(s * 0.12, 1.14, 0.705, 0.21, 0.28, 0.018, 0xf6ebd4, 1, 0, -0.18)
    for (let l = -2; l <= 2; l++)
      box(s * 0.12, 1.14 + l * 0.04, 0.716, 0.15, 0.009, 0.008, 0x342422, 11, 0, -0.18)
  }
  // Warm brass piano banker lamp on the lid edge.
  box(-0.56, 1.08, 0.56, 0.18, 0.04, 0.12, brass, metal)
  tube(-0.56, 1.16, 0.56, 0.02, 0.14, brass, metal, 6)
  box(-0.56, 1.24, 0.6, 0.3, 0.07, 0.1, gold, metal)
  box(-0.56, 1.2, 0.6, 0.24, 0.03, 0.07, cream, lamp)
  // Three fluted legs + brass casters + pedal lyre.
  for (const [lx, lz] of [
    [-0.72, 0.68],
    [0.72, 0.68],
    [0.28, -0.82],
  ]) {
    tube(lx, 0.34, lz, 0.07, 0.66, ebony, 11, 8, 0.09)
    tube(lx, 0.06, lz, 0.08, 0.08, gold, metal, 8)
  }
  box(0, 0.34, 0.45, 0.28, 0.54, 0.06, 0x22191e, 11)
  for (const p of [-0.08, 0, 0.08]) box(p, 0.1, 0.5, 0.035, 0.04, 0.14, gold, metal)
  // Padded crimson velvet piano bench.
  box(0, 0.48, 1.36, 0.88, 0.11, 0.4, 0x641824, cloth)
  box(0, 0.42, 1.36, 0.9, 0.03, 0.42, gold, metal)
  for (const a of [-0.36, 0.36])
    for (const b of [-0.14, 0.14]) box(a, 0.24, 1.36 + b, 0.055, 0.46, 0.055, 0x20181c, 11)
  if (!inClub) return

  // Live Jazz Club stage instruments (kept tightly inside the piano's w=2.5, d=2.1 footprint).
  // 1) Vintage chrome/brass ribbon microphone on round tripod base (front-left).
  const mx = -1.04,
    mz = 0.78
  tube(mx, 0.04, mz, 0.19, 0.07, ebony, 11, 10, 0.15)
  tube(mx, 0.08, mz, 0.14, 0.03, brass, metal, 10)
  tube(mx, 0.76, mz, 0.024, 1.34, steel, metal, 8)
  tube(mx, 1.46, mz, 0.035, 0.05, gold, metal, 8)
  oval(mx, 1.56, mz, 0.062, 0.092, 0.052, steel, metal, 8, 5)
  for (let r = -2; r <= 2; r++) box(mx, 1.56 + r * 0.026, mz, 0.128, 0.01, 0.106, gold, metal)
  halo(mx, 1.58, mz + 0.08, 1.3, 1.3, '#ffd18a')

  // 2) Upright Double Bass (Contrabass) resting on an endpin stand (back-right tail).
  const bx = 1.06,
    bz = -0.48
  tube(bx, 0.03, bz, 0.16, 0.05, ebony, 11, 8)
  tube(bx, 0.14, bz, 0.018, 0.22, steel, metal, 6)
  // Sculpted varnished amber-mahogany hourglass bouts.
  oval(bx, 0.54, bz, 0.23, 0.26, 0.11, 0x7e3418, 6, 8, 5, -0.35)
  oval(bx, 0.88, bz, 0.18, 0.21, 0.1, 0x7e3418, 6, 8, 5, -0.35)
  box(bx, 0.71, bz, 0.34, 0.04, 0.06, 0x582112, 6, -0.35)
  // Ebony fingerboard, tailpiece, maple bridge, scroll & leaned bow.
  box(bx, 1.18, bz + 0.07, 0.065, 0.94, 0.045, ebony, 11, -0.35)
  box(bx, 0.48, bz + 0.1, 0.07, 0.24, 0.03, ebony, 11, -0.35)
  box(bx, 0.66, bz + 0.11, 0.13, 0.03, 0.025, ivory, 6, -0.35)
  oval(bx, 1.68, bz + 0.05, 0.048, 0.075, 0.048, 0x642714, 6, 6, 4, -0.35)
  for (const p of [-1, 1]) box(bx + p * 0.05, 1.58, bz + 0.06, 0.06, 0.02, 0.02, brass, metal, -0.35)
  box(bx + 0.24, 0.78, bz + 0.1, 0.022, 0.96, 0.022, 0x8b4a24, 6, -0.35, 0.22)

  // 3) Alto Brass Saxophone on compact stand (back-left).
  const sx = -1.04,
    sz = -0.22
  tube(sx, 0.04, sz, 0.14, 0.05, ebony, 11, 8)
  tube(sx, 0.26, sz, 0.022, 0.42, ebony, 11, 6)
  tube(sx, 0.58, sz, 0.042, 0.44, gold, metal, 8, 0.03)
  oval(sx, 0.38, sz + 0.06, 0.062, 0.072, 0.062, gold, metal, 7, 4)
  tube(sx, 0.52, sz + 0.14, 0.082, 0.26, gold, metal, 8, 0.048)
  tube(sx, 0.82, sz - 0.02, 0.022, 0.14, brass, metal, 6)
  for (let kIdx = 0; kIdx < 4; kIdx++)
    oval(sx + 0.042, 0.46 + kIdx * 0.07, sz, 0.016, 0.016, 0.016, ivory, 11, 4, 3)

  // 4) Standalone folding music stand with open jazz chart (front-right).
  const nx = 0.98,
    nz = 0.72
  tube(nx, 0.04, nz, 0.15, 0.04, ebony, 11, 6)
  tube(nx, 0.52, nz, 0.02, 0.96, brass, metal, 6)
  box(nx, 1.02, nz, 0.46, 0.32, 0.024, ebony, 11, -0.45, -0.28)
  box(nx, 1.04, nz + 0.018, 0.38, 0.26, 0.014, 0xf5e8cf, 1, -0.45, -0.28)
  quad(
    [nx - 0.15, 1.11, nz + 0.03],
    [nx + 0.15, 1.11, nz + 0.03],
    [nx + 0.15, 1.08, nz + 0.03],
    [nx - 0.15, 1.08, nz + 0.03],
    0x2e2120,
    11,
  )
  halo(0, 1.55, 0.25, 3.2, 2.4, '#ffbd66')
}

// Upgraded details for Jazz Club, Suite 777 & Crystal Bar counters (within existing w x d).
export function barCounterExtras(k: Kit, w: number, name: string) {
  const { box, tube, oval, halo } = k
  const jazz = name === 'Jazz Club'
  // Hanging brass stemware rack beneath the canopy with upside-down cocktail glasses.
  for (let j = -2; j <= 2; j++) {
    const u = j * 0.68
    box(u, 2.76, -0.36, 0.52, 0.028, 0.28, brass, metal)
    for (const s of [-0.14, 0.14]) {
      tube(u + s, 2.67, -0.36, 0.042, 0.015, ivory, metal, 6)
      tube(u + s, 2.6, -0.36, 0.012, 0.12, 0xdce8ee, 23, 6)
      tube(u + s, 2.5, -0.36, 0.018, 0.09, 0xdce8ee, 23, 6, 0.065)
    }
  }
  // Center backdrop panel behind bar gap: Jazz acoustic brass slats & vinyl crest or Suite mirror arch.
  if (jazz) {
    box(0, 1.98, -0.6, w * 0.34, 1.62, 0.05, velvet, cloth)
    for (let s = -4; s <= 4; s++) box(s * 0.28, 1.98, -0.56, 0.055, 1.52, 0.04, gold, metal)
    // Decorative gold vinyl record centerpiece (flat in XY plane facing +Z).
    discZ(k, 0, 2.14, -0.53, 0.34, ebony, 11, 16)
    discZ(k, 0, 2.14, -0.52, 0.13, gold, metal, 12)
    discZ(k, 0, 2.14, -0.515, 0.035, ebony, 11, 8)
    box(0, 1.28, -0.54, w * 0.32, 0.06, 0.05, cream, lamp)
  } else {
    box(0, 1.98, -0.6, w * 0.32, 1.58, 0.05, 0xd4e0e6, 23)
    for (const s of [-1, 1]) box(s * w * 0.16, 1.98, -0.57, 0.06, 1.64, 0.06, gold, metal)
    box(0, 2.78, -0.57, w * 0.33, 0.06, 0.06, gold, metal)
  }
  // Countertop service props (clear of existing bottle clusters at u = ±0.22..0.47*w).
  // Brass cocktail shaker + chilled champagne ice bucket + cocktail glasses.
  tube(-0.42, 1.22, 0.16, 0.055, 0.22, steel, metal, 8, 0.038)
  tube(-0.42, 1.35, 0.16, 0.028, 0.05, gold, metal, 8)
  tube(0.54, 1.22, 0.14, 0.12, 0.23, gold, metal, 10, 0.15)
  tube(0.54, 1.38, 0.14, 0.045, 0.22, 0x1f6d46, 11, 7, 0.026)
  tube(0.54, 1.49, 0.14, 0.028, 0.05, gold, metal, 7)
  for (const [gx, gz] of [
    [0.18, 0.22],
    [0.82, 0.18],
    [-0.95, 0.2],
  ]) {
    tube(gx, 1.11, gz, 0.04, 0.012, ivory, metal, 6)
    tube(gx, 1.17, gz, 0.012, 0.11, 0xdbe8ee, 23, 6)
    tube(gx, 1.25, gz, 0.058, 0.07, 0xdbe8ee, 23, 6, 0.016)
    oval(gx, 1.25, gz, 0.024, 0.024, 0.024, jazz ? 0xf08c32 : 0xd8284a, 11, 5, 3)
  }
  // Brass draft tap tower on center-left edge.
  tube(-1.32, 1.26, 0.1, 0.055, 0.32, brass, metal, 8)
  box(-1.32, 1.42, 0.15, 0.08, 0.09, 0.12, gold, metal)
  box(-1.32, 1.52, 0.2, 0.032, 0.14, 0.032, ebony, 11, 0, -0.22)
  halo(0, 1.45, 0.22, 2.4, 1.3, jazz ? '#ffb866' : '#ffc48e')
}

// ============================================================================
// 2. NIGHT MARKET — Differentiated stalls: Lucky Draw (twin-rabbit plush & raffle)
//    vs 777 Souvenirs (tea set, folding fans, framed mini prints, keepsakes).
// ============================================================================
function lantern(k: Kit, x: number, y: number, z: number, col: number, r = 0.17, h = 0.3) {
  const { tube, oval, box } = k
  tube(x, y + h * 0.58, z, 0.018, 0.24, brass, metal, 5)
  oval(x, y, z, r, h * 0.55, r, col, lamp, 8, 5)
  for (const s of [-1, 1]) tube(x, y + s * h * 0.49, z, r * 0.56, 0.048, s > 0 ? brass : gold, metal, 8)
  // Hanging silk tassel beneath lantern.
  tube(x, y - h * 0.65, z, 0.024, 0.2, 0xc61d34, cloth, 6, 0.012)
  box(x, y - h * 0.54, z, 0.045, 0.045, 0.045, gold, metal)
}

export function marketStall(k: Kit, q: Fixture) {
  const { box, tube, oval, quad, text, stamp, halo } = k
  const lucky = q.x < 30
  const stripeA = lucky ? 0xae1d32 : 0x175c5d
  const panelCol = lucky ? 0x681726 : 0x16444a
  const accent = lucky ? gold : 0xe8c474

  // Panelled timber stall counter with brass corner braces & front market fascia.
  box(0, 0.515, 0, 2.8, 1.03, 4.31, wood, 6)
  box(0, 1.055, 0, 2.92, 0.06, 4.42, mahogany, 6)
  for (const y of [0.1, 1.02]) box(0, y, 0, 2.88, 0.055, 4.38, brass, metal)
  for (const a of [-1, 1]) {
    for (const j of [-1.4, 0, 1.4]) {
      box(a * 1.42, 0.52, j, 0.04, 0.64, 1.16, panelCol, cloth)
      const gx = a * 1.448
      quad([gx, 0.67, j], [gx, 0.52, j + 0.16], [gx, 0.37, j], [gx, 0.52, j - 0.16], accent, metal)
    }
    for (const b of [-1, 1]) box(a * 1.4, 1.48, b * 2.14, 0.1, 2.96, 0.1, brass, metal)
    // Striped pitched canvas awning + scalloped overhang valance.
    for (let j = 0; j < 10; j++) {
      const c = j % 2 ? stripeA : ivory,
        z = j * 0.456 - 2.28
      quad(
        [0, 3.24, z],
        [0, 3.24, z + 0.456],
        [a * 1.66, 2.64, z + 0.456],
        [a * 1.66, 2.64, z],
        c,
        cloth,
      )
      box(a * 1.62, 2.5, z + 0.228, 0.048, 0.27, 0.452, c, cloth)
      box(a * 1.64, 2.36, z + 0.228, 0.055, 0.04, 0.452, accent, metal)
    }
    // Varied bulbous ribbed paper lanterns with tassels along both eaves.
    const hues = lucky
      ? [0xff6630, 0xff9e38, 0xff5240, 0xffb448]
      : [0xffa63c, 0x4ad8c4, 0xff6e52, 0xffcc5c]
    for (let j = 0; j < 4; j++) {
      const lz = -1.52 + j * 1.02,
        drop = (j % 2) * 0.1
      lantern(k, a * 1.52, 2.14 - drop, lz, hues[j], 0.15 + (j % 2) * 0.03, 0.28 + (j % 2) * 0.05)
      if (j === 1 || j === 3) halo(a * 1.58, 2.12 - drop, lz, 1.7, 1.5, lucky ? '#ff8d44' : '#ffbe62')
    }
  }
  // Ornamental roof ridge beam & twin upturned corner finials.
  box(0, 3.27, 0, 0.14, 0.12, 4.68, accent, metal)
  for (const b of [-1, 1]) oval(0, 3.36, b * 2.32, 0.09, 0.12, 0.09, gold, metal, 6, 4)
  // Wooden back-lattice screen at the north end (-Z) to ground the stall silhouette.
  for (let i = -2; i <= 2; i++) box(i * 0.52, 1.78, -2.12, 0.05, 1.42, 0.05, wood, 6)
  for (let h = 0; h < 3; h++) box(0, 1.32 + h * 0.44, -2.12, 2.68, 0.05, 0.05, wood, 6)

  // Front illuminated fascia sign (+Z face) + gold frame diamonds.
  box(0, 2.02, 2.13, 2.78, 0.68, 0.1, black, 11)
  for (const dy of [-0.34, 0.34]) box(0, 2.02 + dy, 2.14, 2.84, 0.05, 0.12, gold, metal)
  text(
    lucky ? 'Lucky Draw' : '777 Souvenirs',
    0,
    2.02,
    2.19,
    2.66,
    0.56,
    lucky ? cream : 0xa8ffe8,
    lucky ? 0x2b0e18 : 0x10282c,
  )
  // Hanging painted wooden side menu tags near the front posts.
  for (const a of [-1, 1]) {
    box(a * 1.46, 1.62, 1.88, 0.05, 0.46, 0.32, mahogany, 6, 0, a * 0.05)
    box(a * 1.49, 1.62, 1.88, 0.02, 0.36, 0.22, ivory, 1, 0, a * 0.05)
  }

  // Tiered display risers on counter (y = 1.085..1.44).
  box(0, 1.18, -0.3, 1.56, 0.19, 2.95, mahogany, 6)
  box(0, 1.28, -0.3, 1.58, 0.025, 2.97, lucky ? wine : teal, cloth)
  box(0, 1.36, -0.55, 0.88, 0.17, 2.1, mahogany, 6)
  box(0, 1.45, -0.55, 0.9, 0.025, 2.12, gold, metal)

  if (lucky) {
    // STALL 1: LUCKY DRAW — Twin-rabbit plushies (Blanc & Noir), raffle drum & gacha capsules.
    // 3 pairs of Blanc & Noir plushies staged neatly on the upper & middle risers.
    miniBunny(k, -0.22, 1.465, -1.22, true, 1.02, 0.35)
    miniBunny(k, 0.22, 1.465, -1.18, false, 1.02, -0.28)
    miniBunny(k, -0.24, 1.465, -0.52, false, 0.95, 0.18)
    miniBunny(k, 0.24, 1.465, -0.48, true, 0.95, -0.22)
    miniBunny(k, -0.56, 1.295, 0.22, true, 0.88, 0.55)
    miniBunny(k, 0.56, 1.295, 0.26, false, 0.88, -0.48)
    // One tipped-over plushie on the front-left edge for lived-in outbreak charm.
    miniBunny(k, -0.96, 1.09, 1.26, true, 0.86, 0.9, true)

    // Golden spinning hexagonal raffle drum at front-center (+Z end of counter).
    const rz = 1.34
    for (const s of [-1, 1]) box(s * 0.36, 1.26, rz, 0.06, 0.34, 0.28, wood, 6)
    box(0, 1.11, rz, 0.82, 0.05, 0.38, mahogany, 6)
    cylX(k, 0, 1.38, rz, 0.25, 0.58, gold, metal, 6)
    cylX(k, 0, 1.38, rz, 0.265, 0.06, brass, metal, 6)
    box(0.45, 1.38, rz, 0.16, 0.04, 0.04, brass, metal)
    box(0.53, 1.44, rz, 0.04, 0.16, 0.04, ivory, 11)
    // Open brass-framed gacha prize tray brimming with visible colorful capsules.
    box(0.68, 1.13, 0.78, 0.58, 0.08, 0.56, mahogany, 6)
    for (const s of [-1, 1])
      for (const t of [-1, 1])
        box(0.68 + s * 0.27, 1.25, 0.78 + t * 0.26, 0.032, 0.26, 0.032, gold, metal)
    for (const s of [-1, 1]) box(0.68 + s * 0.27, 1.38, 0.78, 0.03, 0.03, 0.56, gold, metal)
    for (const t of [-1, 1]) box(0.68, 1.38, 0.78 + t * 0.26, 0.56, 0.03, 0.03, gold, metal)
    const caps = [0xe6364e, 0xf4b63c, 0x42d6c4, 0xf8e5c0, 0xd648a2]
    for (let c = 0; c < 10; c++) {
      const cx = 0.5 + (c % 3) * 0.17,
        cz = 0.6 + Math.floor(c / 3) * 0.14,
        cy = 1.2 + (c > 5 ? 0.1 : 0)
      oval(cx, cy, cz, 0.068, 0.068, 0.068, caps[c % caps.length], 11, 6, 4)
    }
    // Stacked red lucky envelopes & raffle ticket rolls on west counter apron.
    for (let r = 0; r < 4; r++)
      box(-0.96, 1.105 + r * 0.026, -0.4 + r * 0.36, 0.26, 0.022, 0.16, 0xc21e34, cloth, r * 0.28)
    for (let t = 0; t < 3; t++)
      tube(-0.92, 1.14, 0.72 - t * 0.22, 0.075, 0.11, t % 2 ? cream : 0xf4a836, 1, 8)
    stamp(Ink.Admit, -0.42, 1.095, 1.72, 0.3, 0.19, 0.42, true)
    stamp(Ink.Admit, 0.36, 1.095, 1.68, 0.3, 0.19, -0.25, true)
  } else {
    // STALL 2: 777 SOUVENIRS — Tea set, folding fans, Blanc/Noir framed prints, trophies & gift boxes.
    // Miniature Blanc & Noir souvenir photo frames standing on tilted brass easels.
    for (const [fx, fz, id] of [
      [-0.22, -1.15, Ink.Blanc],
      [0.24, -1.15, Ink.Noir],
    ] as const) {
      box(fx, 1.64, fz, 0.34, 0.42, 0.04, gold, metal, 0, -0.16)
      box(fx, 1.64, fz + 0.022, 0.28, 0.36, 0.02, black, 11, 0, -0.16)
      stamp(id, fx, 1.64, fz + 0.036, 0.26, 0.34, 0)
    }
    // Decorative folding hand-fans standing upright along the middle riser.
    const fanCols = [0xb81e36, 0x1d706c, 0x8c2860]
    for (let f = 0; f < 3; f++) {
      const fx = -0.56 + f * 0.56,
        fz = 0.18 + (f % 2) * 0.38
      box(fx, 1.31, fz, 0.24, 0.04, 0.1, ebony, 11)
      for (let seg = -2; seg <= 2; seg++) {
        const a0 = seg * 0.38 - 0.18,
          a1 = seg * 0.38 + 0.18,
          r = 0.28
        quad(
          [fx, 1.32, fz],
          [fx + Math.sin(a0) * r, 1.32 + Math.cos(a0) * r, fz],
          [fx + Math.sin(a1) * r, 1.32 + Math.cos(a1) * r, fz],
          [fx, 1.32, fz],
          seg % 2 ? ivory : fanCols[f],
          cloth,
        )
      }
      box(fx, 1.35, fz + 0.015, 0.06, 0.06, 0.03, gold, metal, 0, 0.785)
    }
    // Glazed ceramic tea set (teapot + 4 tiny cups on a gold-rimmed lacquer tray).
    box(-0.82, 1.105, 0.52, 0.62, 0.03, 0.76, mahogany, 6, 0.12)
    oval(-0.84, 1.21, 0.44, 0.14, 0.11, 0.14, 0x257472, 11, 8, 5)
    tube(-0.84, 1.31, 0.44, 0.05, 0.04, gold, metal, 8)
    box(-0.68, 1.22, 0.44, 0.12, 0.035, 0.035, 0x257472, 11, 0, 0.35)
    for (let tc = 0; tc < 4; tc++)
      tube(
        -0.92 + (tc % 2) * 0.22,
        1.15,
        0.68 + Math.floor(tc / 2) * 0.14,
        0.042,
        0.068,
        ivory,
        11,
        7,
        0.03,
      )
    // Miniature golden 777 souvenir trophy cups on the upper center tier.
    for (const tz of [-0.52, 0.08]) {
      tube(0, 1.52, tz, 0.09, 0.12, ebony, 11, 8)
      tube(0, 1.68, tz, 0.05, 0.18, gold, metal, 8, 0.11)
      oval(0, 1.76, tz, 0.09, 0.07, 0.09, gold, metal, 7, 4)
    }
    // Ribbon-tied souvenir gift boxes stacked along the east counter & front.
    const gifts: [number, number, number, number, number, number, number][] = [
      [0.88, 1.22, -1.12, 0.42, 0.26, 0.38, 0x941f32],
      [0.86, 1.44, -1.1, 0.3, 0.18, 0.28, teal],
      [0.92, 1.2, 0.15, 0.38, 0.22, 0.44, 0x342442],
      [0.84, 1.2, 1.26, 0.44, 0.24, 0.36, 0x9e2438],
      [-0.78, 1.2, -1.28, 0.4, 0.24, 0.4, teal],
      [-0.76, 1.4, -1.26, 0.28, 0.16, 0.28, ivory],
    ]
    for (const [gx, gy, gz, gw, gh, gd, gc] of gifts) {
      box(gx, gy, gz, gw, gh, gd, gc, cloth, 0.15)
      box(gx, gy, gz, gw + 0.02, gh + 0.015, 0.045, gold, metal, 0.15)
      box(gx, gy, gz, 0.045, gh + 0.015, gd + 0.02, gold, metal, 0.15)
    }
    // Stacked souvenir chip tins & lucky charm coins at front center.
    for (let s = 0; s < 3; s++)
      tube(-0.15 + s * 0.28, 1.13, 1.48, 0.1, 0.09, s % 2 ? gold : teal, metal, 10)
    stamp(Ink.Admit, -0.52, 1.095, 1.78, 0.3, 0.19, -0.35, true)
  }
}

// ============================================================================
// 3. CASHIER vs PIT OFFICE — Completely differentiated desks, tellers, monitors & props.
// ============================================================================
export function cashierDesk(k: Kit, q: Fixture) {
  const { box, tube, oval, text, halo, stamp, rand } = k
  const { w, d } = q
  // Mahogany & burgundy teller base with brass kickplate & marble deal top.
  box(0, 0.485, 0, w, 0.95, d, wood, 6)
  for (const y of [0.12, 0.8, 1.0]) box(0, y, 0, w + 0.08, 0.06, d + 0.08, brass, metal)
  box(0, 1.055, 0, w + 0.16, 0.09, d + 0.16, black, 11)
  for (let i = 0; i < 6; i++) {
    const u = i + 0.5 - 3
    box(u, 0.48, d / 2 + 0.024, 0.84, 0.5, 0.046, wine, 8)
    box(u, 0.48, d / 2 + 0.054, 0.22, 0.22, 0.034, brass, metal, 0, 0.785)
  }
  // 4 solid wood-and-brass teller piers creating 3 framed teller windows (no monotonous bare fence).
  for (const px of [-2.88, -0.96, 0.96, 2.88]) {
    box(px, 2.14, 0, 0.22, 2.12, 0.26, mahogany, 6)
    for (const s of [-1, 1]) box(px + s * 0.11, 2.14, 0, 0.04, 2.1, 0.3, gold, metal)
  }
  // Horizontal brass transom rail + 3 framed grille bays with pass-through deal openings!
  box(0, 2.56, 0, w - 0.08, 0.08, 0.18, gold, metal)
  for (const bay of [-1.92, 0, 1.92]) {
    // Fine vertical security bars inside each window bay, lifted above the central deal-tray cutout.
    for (let j = -3; j <= 3; j++) {
      const bx = bay + j * 0.21
      const cut = Math.abs(j) <= 1
      const y0 = cut ? 1.44 : 1.1,
        h = 3.02 - y0
      box(bx, y0 + h / 2, 0.02, 0.032, h, 0.042, brass, metal)
    }
    // Curved/stepped brass pass-through arch lintel above each deal tray.
    box(bay, 1.44, 0.02, 0.64, 0.05, 0.09, gold, metal)
    // Recessed stainless/brass cash deal tray on counter.
    box(bay, 1.108, 0.16, 0.54, 0.024, 0.34, steel, metal)
    box(bay, 1.116, 0.16, 0.44, 0.014, 0.24, 0x232a32, 11)
    // Tiny gilded window number diamond plaque on the transom.
    box(bay, 2.78, 0.06, 0.28, 0.22, 0.04, black, 11)
    box(bay, 2.78, 0.08, 0.16, 0.12, 0.03, gold, metal, 0, 0.785)
  }
  // Illuminated Art-Deco CASHIER canopy header + warm teller downlights.
  box(0, 3.34, 0, w + 0.12, 0.68, 0.36, black, 11)
  for (const dy of [-0.34, 0.34]) box(0, 3.34 + dy, 0, w + 0.18, 0.05, 0.4, gold, metal)
  text('Cashier', 0, 3.34, 0.195, w * 0.84, 0.56)
  for (const bay of [-1.92, 0, 1.92]) {
    box(bay, 2.98, 0.02, 0.88, 0.04, 0.16, 0xffbe74, lamp)
    halo(bay, 2.72, 0.18, 2.1, 1.6, '#ffba66')
  }
  // Outbreak EVACUATE notice taped FLAT on the left lower front panel (never floating over bars!).
  stamp(Ink.Warning, -2.05, 0.52, d / 2 + 0.076, 0.62, 0.76, -0.09)
  // Cracked teller glass decals & 'CLOSED' / 'NOW HIRING' plaques at the cage windows!
  stamp(Ink.Split, -1.92, 2.02, 0.05, 1.25, 1.15, 0.14)
  stamp(Ink.Split, 1.92, 1.92, 0.05, 1.15, 1.05, -0.18)
  box(0, 1.25, 0.24, 0.64, 0.24, 0.04, black, 11)
  text('CLOSED', 0, 1.25, 0.268, 0.56, 0.18, red, 0x2a0f16)
  box(1.92, 1.25, 0.24, 0.78, 0.24, 0.04, black, 11)
  text('NOW HIRING', 1.92, 1.25, 0.268, 0.7, 0.18, cream, 0x1e1218)

  // Believable Cashier counter props seated cleanly on y = 1.10 (behind the grille at z = -.24..-.46).
  // 1) Two slotted mahogany casino chip racks brimming with color-coded chip stacks.
  const chipCols = [0xa82034, 0x1d7c74, 0xefe2c4, gold, 0x2d2438]
  for (const rx of [-1.88, 0.06]) {
    box(rx, 1.135, -0.28, 0.62, 0.07, 0.32, mahogany, 6)
    for (let col = 0; col < 5; col++) {
      const ch = 0.05 + (col % 3) * 0.04
      tube(rx - 0.22 + col * 0.11, 1.16 + ch / 2, -0.28, 0.042, ch, chipCols[col], 11, 7)
    }
  }
  // 2) Banded green/ivory cash stacks & brass coin rolls.
  for (const [cx, cz, stacks] of [
    [-0.82, -0.22, 3],
    [0.88, -0.26, 2],
    [1.42, -0.18, 4],
    [-2.44, -0.2, 2],
  ] as const) {
    for (let s = 0; s < stacks; s++) {
      box(cx, 1.115 + s * 0.026, cz, 0.24, 0.022, 0.12, 0x587654, 1, 0.14 * s)
      box(cx, 1.116 + s * 0.026, cz, 0.055, 0.025, 0.126, gold, metal, 0.14 * s)
    }
  }
  for (let r = 0; r < 4; r++)
    tube(-0.52 + r * 0.07, 1.12, 0.38, 0.026, 0.14, r % 2 ? brass : 0xc28a44, metal, 6)
  // 3) Compact bill-counter / adding machine on east teller bay (z = -.26).
  box(1.94, 1.21, -0.26, 0.42, 0.21, 0.34, slate, 11, 0.15)
  box(1.94, 1.33, -0.21, 0.34, 0.06, 0.14, 0x142228, 11, 0.15)
  box(1.94, 1.34, -0.13, 0.24, 0.04, 0.02, mint, 20, 0.15)
  // 4) Twin classic emerald-glass brass banker's lamps (seated cleanly at ends of counter).
  for (const lx of [-2.42, 2.42]) {
    tube(lx, 1.12, -0.36, 0.09, 0.04, brass, metal, 8)
    tube(lx, 1.26, -0.36, 0.024, 0.26, brass, metal, 6)
    box(lx, 1.4, -0.32, 0.26, 0.09, 0.14, 0x146e48, lamp)
    box(lx, 1.45, -0.32, 0.28, 0.03, 0.15, gold, metal)
    halo(lx, 1.38, -0.24, 1.3, 1.1, '#96ffba')
  }
  // 5) Open ledger + scattered loose bills on counter.
  box(-0.08, 1.11, 0.36, 0.44, 0.02, 0.28, ivory, 1, 0.12)
  for (let i = 0; i < 10; i++)
    box(
      (rand() - 0.5) * 4.6,
      1.106 + i * 0.0015,
      (rand() - 0.5) * 0.85,
      0.24,
      0.012,
      0.12,
      i % 2 ? 0x688462 : ivory,
      1,
      rand() * tau,
    )
}

export function pitOfficeDesk(k: Kit, q: Fixture) {
  const { box, tube, oval, text, halo, stamp } = k
  const { w, d } = q
  // Sleek open executive floor-operations console — NO teller cage bars!
  box(0, 0.48, 0, w, 0.94, d * 0.88, 0x2a242c, 11)
  box(0, 1.04, 0, w + 0.16, 0.1, d + 0.14, mahogany, 6)
  for (const y of [0.1, 0.96]) box(0, y, 0, w + 0.1, 0.05, d + 0.04, brass, metal)
  // Front upholstered leather inset panels & brushed-brass reveals.
  for (const u of [-1.95, 0, 1.95]) {
    box(u, 0.52, d * 0.44 + 0.02, 1.68, 0.58, 0.04, 0x3a1820, cloth)
    box(u, 0.52, d * 0.44 + 0.045, 1.74, 0.03, 0.02, gold, metal)
  }
  // Rear under-desk filing drawer pedestals with brass handles (readable from behind!).
  for (const u of [-2.05, 2.05]) {
    box(u, 0.48, -d * 0.28, 1.35, 0.88, 0.54, 0x221d24, 11)
    for (let dr = 0; dr < 3; dr++) box(u, 0.24 + dr * 0.26, -d * 0.56, 0.34, 0.035, 0.04, brass, metal)
  }
  // Low bevelled smoked-glass & brass end modesty dividers (height 1.48m — center fully open!).
  for (const s of [-1, 1]) {
    box(s * 2.92, 1.28, 0, 0.06, 0.42, d * 0.92, 0x203444, 23)
    box(s * 2.92, 1.5, 0, 0.08, 0.04, d * 0.96, gold, metal)
    // Slender corner brass suspension rods holding the overhead Pit Office sign.
    tube(s * 2.82, 2.24, -0.04, 0.042, 2.28, brass, metal, 8)
  }
  // Suspended overhead PIT OFFICE marquee header.
  box(0, 3.34, -0.04, w + 0.12, 0.68, 0.34, black, 11)
  for (const dy of [-0.34, 0.34]) box(0, 3.34 + dy, -0.04, w + 0.18, 0.05, 0.38, gold, metal)
  text('Pit Office', 0, 3.34, 0.145, w * 0.84, 0.56, 0xb8f6ff, 0x12222c)
  for (const lx of [-1.6, 0, 1.6]) {
    box(lx, 2.98, -0.04, 0.82, 0.04, 0.14, 0x8ae8ff, 20)
    if (lx === 0) halo(0, 2.75, 0.12, 3.4, 1.8, '#7ae2ff')
  }
  // Outbreak EVACUATE notice flat on right front desk panel (zero clipping!).
  stamp(Ink.Warning, 1.95, 0.52, d * 0.44 + 0.062, 0.58, 0.72, 0.08)
  box(-1.95, 0.54, d * 0.44 + 0.06, 0.86, 0.3, 0.03, black, 11)
  text('NOW HIRING', -1.95, 0.54, d * 0.44 + 0.082, 0.78, 0.22, cream, 0x1e1218)

  // Executive leather blotter pad in center.
  box(-0.35, 1.098, 0.08, 1.55, 0.014, 0.62, 0x1c2824, cloth)
  // 3-Monitor Curved CCTV Surveillance Console (seated cleanly at y = 1.09, procedural telemetry displays!).
  const mons: [number, number, number, number][] = [
    [-1.32, -0.2, 0.26, 0],
    [-0.48, -0.26, 0, 1],
    [0.36, -0.2, -0.26, 2],
  ]
  for (const [mx, mz, rot, mode] of mons) {
    const cr = Math.cos(rot),
      sr = Math.sin(rot)
    box(mx, 1.11, mz, 0.3, 0.03, 0.22, slate, 11, rot)
    box(mx, 1.24, mz - 0.04 * cr, 0.09, 0.24, 0.08, slate, 11, rot)
    box(mx, 1.46, mz, 0.74, 0.48, 0.1, 0x1d232b, 11, rot)
    box(mx, 1.46, mz, 0.76, 0.5, 0.06, brass, metal, rot)
    // Recessed dark phosphor CCTV screen + glowing floor telemetry bars/blips (proud at local z = +.056).
    box(mx + 0.052 * sr, 1.46, mz + 0.052 * cr, 0.64, 0.38, 0.014, 0x0d1f26, 11, rot)
    const px = (u: number, v: number, zOff = 0.063): XYZ => [
      mx + u * cr + zOff * sr,
      1.46 + v,
      mz - u * sr + zOff * cr,
    ]
    // Header scan bar + live REC indicator dot.
    const hd = px(-0.06, 0.14)
    box(hd[0], hd[1], hd[2], 0.42, 0.028, 0.01, mode === 1 ? 0x5ae8d8 : 0x44c4e8, 20, rot)
    const dot = px(0.25, 0.14)
    box(dot[0], dot[1], dot[2], 0.05, 0.028, 0.01, mode === 2 ? red : mint, 20, rot)
    if (mode === 1) {
      // Center monitor: casino floor radar / telemetry grid.
      for (let g = -1; g <= 1; g++) {
        const h = px(0, g * 0.08 - 0.03)
        box(h[0], h[1], h[2], 0.54, 0.012, 0.008, 0x1e5c68, 20, rot)
      }
      for (const [bu, bv, bc] of [
        [-0.14, 0.02, mint],
        [0.06, -0.04, cream],
        [0.18, 0.04, red],
      ] as const) {
        const b = px(bu, bv, 0.066)
        box(b[0], b[1], b[2], 0.045, 0.045, 0.01, bc, 20, rot)
      }
    } else {
      // Side monitors: 4-quadrant CCTV feed frames & signal waveform bars.
      for (let r = 0; r < 4; r++) {
        const bar = px(-0.2 + r * 0.13, -0.05 + (r % 2) * 0.04)
        box(
          bar[0],
          bar[1],
          bar[2],
          0.08,
          0.11 + (r % 2) * 0.07,
          0.008,
          r === 2 && mode === 2 ? 0xe88a38 : 0x329ca8,
          20,
          rot,
        )
      }
    }
    // Rear ventilation boss + bezel power LED.
    box(mx - 0.06 * sr, 1.44, mz - 0.06 * cr, 0.46, 0.3, 0.08, 0x272f3a, 11, rot)
    box(mx + 0.28 * cr + 0.055 * sr, 1.26, mz - 0.28 * sr + 0.055 * cr, 0.04, 0.025, 0.02, mint, 20, rot)
  }
  // Mechanical keyboard, mouse & brass pit intercom console.
  box(-0.48, 1.115, 0.22, 0.56, 0.032, 0.2, 0x252b34, 11)
  box(-0.04, 1.112, 0.22, 0.09, 0.024, 0.13, slate, 11)
  box(1.18, 1.16, -0.1, 0.42, 0.12, 0.28, slate, 11, -0.12)
  box(1.18, 1.23, -0.04, 0.32, 0.03, 0.1, 0x42e0c4, 20, -0.12)
  tube(1.26, 1.32, -0.16, 0.016, 0.24, brass, metal, 6)
  oval(1.26, 1.45, -0.12, 0.032, 0.042, 0.032, black, 11, 6, 4)
  // Desk organizer with upright manila folders, pit logbooks & spilled coffee mug.
  box(1.94, 1.22, -0.16, 0.44, 0.26, 0.3, wood, 6)
  for (let f = 0; f < 4; f++)
    box(1.8 + f * 0.09, 1.28, -0.14, 0.04, 0.28, 0.24, f % 2 ? ivory : 0xc89d66, 1)
  box(1.68, 1.13, 0.26, 0.36, 0.06, 0.28, wine, cloth, 0.22)
  // Tipped coffee mug + dark coffee spill.
  box(2.38, 1.135, 0.16, 0.11, 0.08, 0.08, ivory, 11, 0.55)
  stamp(Ink.Spill, 2.24, 1.102, 0.28, 0.48, 0.34, 0.4, true)
  // Articulated brass architect desk lamp on far west end.
  tube(-2.32, 1.12, -0.12, 0.11, 0.04, brass, metal, 8)
  box(-2.32, 1.34, -0.14, 0.035, 0.44, 0.035, brass, metal, 0, 0.24)
  box(-2.16, 1.56, -0.06, 0.035, 0.32, 0.035, brass, metal, 0, -0.45)
  tube(-2.02, 1.6, 0.02, 0.1, 0.12, gold, metal, 8, 0.04)
  oval(-2.02, 1.55, 0.02, 0.05, 0.04, 0.05, cream, lamp, 6, 4)
  halo(-2.02, 1.48, 0.06, 1.6, 1.2, '#ffd18a')
}

// ============================================================================
// 4. AQUARIUM — Framed double-sided living showcase tank (shader kind 22).
// ============================================================================
export function aquariumTank(k: Kit, q: Fixture) {
  const { box, quad, tube, text, stamp, halo } = k
  const { w, d } = q,
    h = 3.5
  const hd = d / 2,
    hw = w / 2
  // Solid stepped dark-marble & brass lower filtration cabinet (y = 0..0.52).
  box(0, 0.26, 0, w, 0.52, d, black, 11)
  box(0, 0.5, 0, w + 0.1, 0.08, d + 0.12, brass, metal)
  box(0, 0.07, 0, w + 0.08, 0.12, d + 0.1, gold, metal)
  for (const s of [-1, 1]) {
    for (let i = -1; i <= 1; i++)
      box(i * (w * 0.28), 0.27, s * (hd + 0.015), w * 0.22, 0.28, 0.03, 0x143038, 11)
    box(0, 0.27, s * (hd + 0.024), w * 0.22, 0.03, 0.02, gold, metal)
  }
  text('Tetra Reef', 0, 0.27, hd + 0.036, 1.45, 0.26, 0x96f6ff, 0x0f252e)
  // Side filtration pressure dial & brass valve on both end cabinets.
  for (const s of [-1, 1]) {
    box(s * (hw + 0.025), 0.28, 0, 0.05, 0.2, 0.2, brass, metal)
    box(s * (hw + 0.055), 0.28, 0, 0.02, 0.12, 0.12, mint, 20)
  }
  // Stepped Art-Deco crown canopy (y = 3.24..3.50) & 4 sculpted corner brass mullions.
  box(0, 3.37, 0, w + 0.08, 0.26, d + 0.1, black, 11)
  for (const y of [3.24, 3.48]) box(0, y, 0, w + 0.14, 0.07, d + 0.14, gold, metal)
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      box(a * (hw - 0.09), 1.88, b * (hd - 0.09), 0.18, 2.76, 0.18, gold, metal)
      box(a * (hw - 0.09), 1.88, b * (hd - 0.09), 0.12, 2.78, 0.22, black, 11)
    }
  // Glowing living Aquarium glass panes (kind 22 shader) on FRONT, REAR and BOTH SIDES!
  const y0 = 0.53,
    y1 = 3.23,
    gw = hw - 0.16,
    gz = hd - 0.06
  // Front (+Z) & Rear (-Z) full wide glass panes.
  quad([-gw, y1, gz], [gw, y1, gz], [gw, y0, gz], [-gw, y0, gz], 0xffffff, 22, [0, 0, 1, 1])
  quad([gw, y1, -gz], [-gw, y1, -gz], [-gw, y0, -gz], [gw, y0, -gz], 0xffffff, 22, [0, 0, 1, 1])
  // Left (-X) & Right (+X) end viewing panes (UV slice [0.32..0.68] preserves fish aspect ratio!).
  quad([-gw, y1, -gz], [-gw, y1, gz], [-gw, y0, gz], [-gw, y0, -gz], 0xffffff, 22, [0.32, 0, 0.68, 1])
  quad([gw, y1, gz], [gw, y1, -gz], [gw, y0, -gz], [gw, y0, gz], 0xffffff, 22, [0.32, 0, 0.68, 1])

  // Subtle glass crack on just one tank, offset neatly so the central fish school stays clear!
  if (q.z < 0) stamp(Ink.Split, -w * 0.28, 1.42, gz + 0.018, 1.35, 1.25, 0.18)
  // Overhead cyan aquarium LED hood bars on both front & rear canopies.
  for (const s of [-1, 1]) {
    for (let u = -hw + 1.05; u < hw - 0.6; u += 2.0) {
      box(u, 3.21, s * (hd - 0.02), 1.75, 0.045, 0.065, mint, 20)
      if (s > 0) halo(u, 3.02, hd + 0.28, 4.6, 3.4, '#38e6eb')
    }
  }
}

// ============================================================================
// 5. DECK 0 ROOM-LEVEL SCENERY — Flush walls, overhead bunting, floor carpets,
//    and localized outbreak storytelling across Jazz Club, Night Market,
//    Cashier, Pit Office & Aquarium (zero collision/walkway obstructions!).
// ============================================================================
function curtainSpan(k: Kit, span: number, h = 4.95, colA = velvet, colB = 0x4c1020) {
  const { tube, box, halo } = k
  const pleats = Math.max(4, Math.round(span / 0.44))
  const pitch = span / pleats
  for (let i = 0; i < pleats; i++) {
    const u = (i + 0.5) * pitch - span / 2
    const r = 0.15 + (i % 2) * 0.03
    tube(u, h / 2 + 0.16, 0.24, r, h, i % 2 ? colA : colB, cloth, 7)
  }
  // Gilded scalloped cabaret pelmet valance & gold tieback cord.
  box(0, h + 0.08, 0.3, span + 0.16, 0.34, 0.22, colB, cloth)
  for (const dy of [-0.17, 0.17]) box(0, h + 0.08 + dy, 0.33, span + 0.22, 0.055, 0.24, gold, metal)
  box(0, 1.65, 0.36, span + 0.08, 0.06, 0.08, gold, metal)
  halo(0, h - 0.45, 0.62, span * 0.85, 2.2, '#ffae58')
}

function pennantString(k: Kit, a: XYZ, b: XYZ, sag: number, count: number) {
  const { box, quad, oval } = k
  const cols = [0xc42038, gold, ivory, 0x22827c, 0xe66832]
  for (let i = 0; i < count; i++) {
    const t0 = i / count,
      t1 = (i + 1) / count,
      tm = (t0 + t1) / 2
    const p0: XYZ = [
      a[0] + (b[0] - a[0]) * t0,
      a[1] + (b[1] - a[1]) * t0 - 4 * sag * t0 * (1 - t0),
      a[2] + (b[2] - a[2]) * t0,
    ]
    const p1: XYZ = [
      a[0] + (b[0] - a[0]) * t1,
      a[1] + (b[1] - a[1]) * t1 - 4 * sag * t1 * (1 - t1),
      a[2] + (b[2] - a[2]) * t1,
    ]
    const pm: XYZ = [
      a[0] + (b[0] - a[0]) * tm,
      a[1] + (b[1] - a[1]) * tm - 4 * sag * tm * (1 - tm),
      a[2] + (b[2] - a[2]) * tm,
    ]
    const dx = p1[0] - p0[0],
      dz = p1[2] - p0[2],
      len = Math.hypot(dx, dz)
    // Cord segment.
    box(pm[0], pm[1], pm[2], len + 0.02, 0.022, 0.022, black, 11, -Math.atan2(dz, dx))
    // Hanging triangular festival pennant flag.
    quad(
      p0,
      p1,
      [pm[0], pm[1] - 0.34, pm[2]],
      [pm[0], pm[1] - 0.34, pm[2]],
      cols[i % cols.length],
      cloth,
    )
    if (i % 2 === 0) oval(pm[0], pm[1] - 0.05, pm[2], 0.045, 0.055, 0.045, cream, lamp, 5, 3)
  }
}

function jazzClubRoom(k: Kit) {
  const { frame, box, tube, ring, text, stamp, halo, rand } = k
  // 1) Flush curved burgundy-and-gold stage rug framing the piano corner (walkable, y = 0.012).
  frame(-44.8, 0, -13.6, 0.45)
  tube(0, 0.012, 0, 2.55, 0.014, 0x5a1424, cloth, 28)
  for (const r of [2.36, 2.54]) ring(0, 0.022, 0, r, 0.05, gold, metal, 28)
  // Subtle warm stage edge footlight hoods tucked along the front edge of the piano mat.
  for (const a of [-0.7, -0.25, 0.25, 0.7]) {
    const fx = Math.sin(a) * 2.28,
      fz = Math.cos(a) * 2.28
    box(fx, 0.06, fz, 0.22, 0.08, 0.12, brass, metal, a)
    box(fx, 0.07, fz - 0.04, 0.16, 0.04, 0.04, cream, lamp, a)
  }

  // 2) Wrap-around cabaret velvet curtains directly behind the piano stage:
  //    West wall south of breach (-48, -16.2..-12.8) & SW diagonal (-48, -12.5) -> (-45, -9.5).
  frame(-47.82, 0, -14.55, Math.PI / 2)
  curtainSpan(k, 3.35, 4.95)
  frame(-46.38, 0, -11.12, (3 * Math.PI) / 4)
  curtainSpan(k, 3.65, 4.95)
  // Illuminated "LIVE JAZZ" Art-Deco marquis crest mounted high above the SW stage curtain.
  box(0, 4.68, 0.4, 2.72, 0.58, 0.14, black, 11)
  for (const dy of [-0.29, 0.29]) box(0, 4.68 + dy, 0.42, 2.78, 0.045, 0.16, gold, metal)
  text('Live Jazz', 0, 4.68, 0.485, 2.46, 0.46, 0xffd088, 0x2a0f1c)

  // 3) Unused West wall north of breach (-48, -24.5..-19.29): two bay-centered framed gold-record plaques
  //    (strictly clear of the wall pilaster at z = -21.9!).
  for (const wz of [-23.2, -20.6]) {
    frame(-47.82, 0, wz, Math.PI / 2)
    box(0, 2.75, 0.14, 1.76, 1.72, 0.08, mahogany, 6)
    box(0, 2.75, 0.19, 1.6, 1.56, 0.04, velvet, cloth)
    discZ(k, -0.36, 2.75, 0.225, 0.3, gold, metal, 14)
    discZ(k, -0.36, 2.75, 0.232, 0.11, wine, cloth, 10)
    discZ(k, 0.36, 2.75, 0.225, 0.3, gold, metal, 14)
    discZ(k, 0.36, 2.75, 0.232, 0.11, ebony, 11, 10)
    box(0, 3.72, 0.24, 1.15, 0.05, 0.12, brass, metal)
    box(0, 3.68, 0.26, 0.96, 0.03, 0.07, cream, lamp)
  }
  halo(-47.4, 3.4, -21.9, 2.6, 1.8, '#ffbe6e')

  // 4) Unused East wall south of Speed Cola (x = -32, centered cleanly in wall bays z = -22.5 & -18.5).
  for (const ez of [-22.5, -18.5]) {
    frame(-32.18, 0, ez, -Math.PI / 2)
    box(0, 2.72, 0.14, 1.92, 2.38, 0.08, mahogany, 6)
    box(0, 2.72, 0.19, 1.76, 2.2, 0.04, velvet, cloth)
    for (let r = -2; r <= 2; r++) box(r * 0.24, 2.72, 0.22, 0.038, 1.96, 0.03, brass, metal)
    discZ(k, 0, 2.72, 0.242, 0.3, gold, metal, 14)
    discZ(k, 0, 2.72, 0.248, 0.11, ebony, 11, 10)
  }

  // 5) SE diagonal (-35.5, -9) -> (-32, -12.5): warm cabaret drape greeting players from Aquarium.
  frame(-33.62, 0, -10.88, (-3 * Math.PI) / 4)
  curtainSpan(k, 3.6, 4.95)

  // 6) Overhead theatrical stage spotlight canisters on ceiling coffer beams (y = 5.42).
  frame(-40, 0, -18)
  for (const [sx, sz, rot] of [
    [-4.2, 3.4, 0.6],
    [-2.2, -3.4, 0],
    [3.2, 2.8, -0.6],
  ] as const) {
    tube(sx, 5.42, sz, 0.14, 0.32, ebony, 11, 8)
    tube(sx, 5.25, sz, 0.12, 0.06, gold, metal, 8)
    box(sx, 5.22, sz, 0.16, 0.03, 0.16, cream, lamp, rot)
    halo(sx, 5.08, sz, 2.6, 1.8, '#ffbc62')
  }
  // Subtle floor scatter: fallen admission tickets & sheet-music flyers near stage edge.
  for (let j = 0; j < 6; j++) {
    stamp(
      j % 2 ? Ink.Admit : Ink.Ace,
      -2.8 + (rand() - 0.5) * 6.5,
      0.018 + j * 0.0006,
      2.2 + (rand() - 0.5) * 6.5,
      0.24,
      0.15,
      rand() * tau,
      true,
    )
  }
  // Brass velvet stanchion pair framing the piano stage corner + warm torchere lamp near SE bar wing.
  frame(-40, 0, -18)
  ropeStanchion(k, -2.4, 6.4, -4.4, 6.8)
  tube(5.4, 0.06, -4.4, 0.18, 0.08, gold, metal, 10)
  tube(5.4, 1.05, -4.4, 0.032, 1.94, brass, metal, 8)
  tube(5.4, 2.08, -4.4, 0.1, 0.26, cream, lamp, 10, 0.22)
  halo(5.4, 2.14, -4.4, 2.2, 2.0, '#ffbe6c')
}

function nightMarketRoom(k: Kit) {
  const { frame, box, tube, text, stamp, halo, rand } = k
  // 1) Overhead festive pennant bunting strings between the two stalls & outer piers (y = 3.6..4.5).
  frame(0, 0, 0)
  for (const z of [29.1, 31.0, 32.9]) {
    pennantString(k, [25.45, 3.92, z], [33.55, 3.92, z], 0.34, 11)
  }
  pennantString(k, [24.0, 3.88, 28.8], [21.2, 4.42, 24.8], 0.28, 7)
  pennantString(k, [35.0, 3.88, 28.8], [38.2, 4.42, 24.2], 0.28, 7)
  pennantString(k, [24.0, 3.88, 33.2], [22.2, 4.35, 35.6], 0.22, 6)
  pennantString(k, [35.0, 3.88, 33.2], [37.6, 4.35, 35.4], 0.22, 6)

  // 2) NW diagonal wall (24, 21) -> (20, 25): flush wooden festival prize notice board centered cleanly
  //    inside the north half-bay (23.0, 22.0) — strictly clear of the midpoint pilaster at (22, 23)!
  frame(23.02, 0, 22.22, Math.PI / 4)
  box(0, 2.55, 0.14, 2.08, 1.64, 0.09, mahogany, 6)
  box(0, 2.55, 0.19, 1.9, 1.46, 0.04, 0x2c151c, 11)
  text('Prizes  •  777', 0, 3.0, 0.225, 1.76, 0.36, cream, 0x3a121c)
  for (let r = -1; r <= 1; r++) {
    box(r * 0.58, 2.24, 0.22, 0.48, 0.74, 0.03, r === 0 ? 0x1b4c4e : 0x721c2c, cloth)
    box(r * 0.58, 2.24, 0.245, 0.32, 0.05, 0.02, gold, metal)
  }
  for (const s of [-1.18, 1.18]) lantern(k, s, 2.92, 0.36, s < 0 ? 0xff6c38 : 0xffb848, 0.14, 0.26)

  // 3) Subtle outbreak storytelling tucked cleanly into unused SW & SE diagonal corners!
  //    SW corner (22.6, 35.1) well off the stalls & main aisle: overturned prize crate + dropped Noir plush.
  frame(22.55, 0, 35.05, 0.62)
  box(0, 0.22, 0, 0.74, 0.44, 0.52, wood, 6, 0.28, 0.42)
  box(0.16, 0.24, 0.04, 0.64, 0.36, 0.44, 0x2a1816, 11, 0.28, 0.42)
  miniBunny(k, 0.54, 0.03, 0.42, false, 1.05, 1.2, true)
  for (let c = 0; c < 4; c++)
    k.oval(
      0.38 + c * 0.15,
      0.065,
      -0.12 + (c % 2) * 0.24,
      0.06,
      0.06,
      0.06,
      [0xe6364e, gold, mint, ivory][c],
      11,
      5,
      3,
    )
  //    SE corner (37.5, 34.8): stacked & tilted souvenir crates + spilled gift box.
  frame(37.55, 0, 34.85, -0.58)
  box(0, 0.26, 0, 0.72, 0.52, 0.58, wood, 6)
  box(0.06, 0.66, -0.04, 0.54, 0.3, 0.44, teal, cloth, 0.22)
  box(-0.58, 0.14, 0.32, 0.36, 0.24, 0.3, 0x941f32, cloth, 0.45)
  //    Fallen unlit paper lantern lying on its side near south breach (28.1, 36.0).
  frame(28.1, 0, 35.95, 0.8)
  k.oval(0, 0.14, 0, 0.22, 0.14, 0.14, 0x8a3e28, cloth, 7, 4, 0)
  tube(0.22, 0.14, 0, 0.08, 0.04, brass, metal, 6)
  //    Scattered raffle tickets & playing cards across the night market tiles.
  frame(30, 0, 30)
  for (let j = 0; j < 10; j++) {
    const u = (rand() - 0.5) * 7.2,
      v = (rand() - 0.5) * 9.2
    stamp(
      j % 3 ? Ink.Admit : Ink.Queen,
      u,
      0.018 + j * 0.0006,
      v,
      j % 3 ? 0.26 : 0.14,
      j % 3 ? 0.16 : 0.19,
      rand() * tau,
      true,
    )
  }
  halo(30, 3.85, 31, 4.8, 2.8, '#ffaa54')
}

// ============================================================================
// 5B. NEW DECK 0 FITTINGS & SHARED LUXURY PROPS — Champagne Cart, Potted Palm,
//     Office Safe, Velvet Stanchions & Executive / Toppled Office Chairs.
// ============================================================================
export function champagneCart(k: Kit) {
  const { box, tube, oval, halo } = k
  // Rolling 2-tier Art-Deco brass & mahogany champagne / chip service trolley (1.3 x 0.85 x 1.15).
  for (const a of [-0.52, 0.52])
    for (const b of [-0.32, 0.32]) {
      tube(a, 0.07, b, 0.06, 0.06, black, 11, 8)
      tube(a, 0.54, b, 0.024, 0.88, gold, metal, 6)
    }
  for (const hy of [0.24, 0.84]) {
    box(0, hy, 0, 1.14, 0.05, 0.72, mahogany, 6)
    box(0, hy + 0.025, 0, 1.18, 0.035, 0.76, gold, metal)
  }
  // Curved brass push-handle at +X end.
  box(0.6, 0.98, 0, 0.04, 0.04, 0.68, gold, metal)
  // Chilled gold ice bucket + emerald champagne bottle + 4 crystal flutes + chip tray.
  tube(-0.24, 0.99, -0.06, 0.13, 0.26, gold, metal, 10, 0.16)
  tube(-0.24, 1.14, -0.06, 0.045, 0.24, 0x1f6d46, 11, 7, 0.026)
  tube(-0.24, 1.26, -0.06, 0.028, 0.05, gold, metal, 7)
  for (const [gx, gz] of [
    [0.12, -0.16],
    [0.3, -0.16],
    [0.12, 0.14],
    [0.3, 0.14],
  ]) {
    tube(gx, 0.88, gz, 0.035, 0.012, ivory, metal, 6)
    tube(gx, 0.95, gz, 0.01, 0.11, 0xdbe8ee, 23, 6)
    tube(gx, 1.03, gz, 0.045, 0.07, 0xdbe8ee, 23, 6, 0.016)
  }
  box(-0.12, 0.32, 0.04, 0.46, 0.08, 0.36, mahogany, 6, 0.12)
  for (let c = 0; c < 4; c++)
    tube(-0.24 + c * 0.09, 0.41, 0.04, 0.036, 0.1, [wine, teal, gold, ivory][c], 11, 6)
  halo(-0.12, 1.15, 0, 1.8, 1.3, '#ffd188')
}

export function pottedPalm(k: Kit) {
  const { tube, quad, oval, box } = k
  // Sculpted Art-Deco fluted ivory & gold pedestal urn + lush arching tropical palm fronds (0.95 x 0.95 x 2.1).
  tube(0, 0.1, 0, 0.32, 0.18, gold, metal, 12, 0.26)
  tube(0, 0.52, 0, 0.24, 0.68, ivory, 11, 12, 0.34)
  tube(0, 0.88, 0, 0.38, 0.08, gold, metal, 12)
  tube(0, 0.84, 0, 0.32, 0.04, 0x2a1c16, 6, 10)
  // Central woody palm stems + 12 lush layered arching fronds.
  for (const [ox, oz, h] of [
    [0, 0, 0.62],
    [-0.08, 0.06, 0.48],
    [0.08, -0.05, 0.52],
  ] as const) {
    tube(ox, 0.86 + h / 2, oz, 0.038, h, 0x5a3a26, 6, 6, 0.024)
  }
  for (let j = 0; j < 12; j++) {
    const a = (tau * j) / 12 + (j % 2) * 0.15,
      len = 0.52 + (j % 3) * 0.12,
      y0 = 1.22 + (j % 3) * 0.16
    const pt = (d: number, v: number, s = 0): XYZ => [
      Math.cos(a) * d + Math.sin(a) * s,
      y0 + v,
      Math.sin(a) * d - Math.cos(a) * s,
    ]
    const r0 = pt(0, 0),
      m1 = pt(len * 0.48, 0.34),
      t2 = pt(len, 0.04)
    quad(r0, m1, t2, pt(len * 0.48, 0.24, 0.11), 0x2f6b3e, 6)
    quad(r0, m1, t2, pt(len * 0.48, 0.24, -0.11), 0x1c462c, 6)
  }
}

export function officeSafe(k: Kit) {
  const { box } = k
  // Heavy dark-steel Pit Manager's Combination Safe (1.1 x 0.95 x 1.55) facing West (-X) or South (+Z).
  box(0, 0.74, 0, 1.02, 1.46, 0.86, slate, 11)
  box(0, 0.74, 0.44, 0.88, 1.28, 0.05, 0x343f4c, metal)
  for (const y of [0.08, 1.46]) box(0, y, 0, 1.08, 0.07, 0.92, 0x222932, metal)
  discZ(k, 0.08, 0.82, 0.48, 0.2, gold, metal, 12)
  discZ(k, 0.08, 0.82, 0.488, 0.14, 0x2a333d, 11, 12)
  for (const ang of [0, Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4])
    box(0.08, 0.82, 0.5, 0.36, 0.028, 0.028, gold, metal, 0, ang)
  discZ(k, -0.22, 1.08, 0.475, 0.075, black, 11, 10)
  // Stacked pit ledger binders & brass cash box resting on top.
  box(-0.14, 1.58, -0.04, 0.46, 0.16, 0.38, wine, cloth, 0.12)
  box(0.22, 1.59, 0.06, 0.38, 0.18, 0.3, 0x2c3c36, metal, -0.16)
}

function ropeStanchion(k: Kit, x0: number, z0: number, x1: number, z1: number) {
  const { tube, oval, box } = k
  for (const [px, pz] of [
    [x0, z0],
    [x1, z1],
  ]) {
    tube(px, 0.04, pz, 0.15, 0.07, gold, metal, 10, 0.11)
    tube(px, 0.46, pz, 0.026, 0.82, gold, metal, 8)
    oval(px, 0.9, pz, 0.052, 0.052, 0.052, gold, metal, 7, 4)
  }
  const segs = 6
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs,
      t1 = (i + 1) / segs
    const ax = x0 + (x1 - x0) * t0,
      az = z0 + (z1 - z0) * t0,
      ay = 0.82 - 0.2 * 4 * t0 * (1 - t0)
    const bx = x0 + (x1 - x0) * t1,
      bz = z0 + (z1 - z0) * t1,
      by = 0.82 - 0.2 * 4 * t1 * (1 - t1)
    const dx = bx - ax,
      dy = by - ay,
      dz = bz - az,
      len = Math.hypot(dx, dy, dz)
    box(
      (ax + bx) / 2,
      (ay + by) / 2,
      (az + bz) / 2,
      len + 0.015,
      0.044,
      0.044,
      wine,
      cloth,
      -Math.atan2(dz, dx),
      Math.atan2(dy, Math.hypot(dx, dz)),
    )
  }
}

function officeChair(k: Kit, x: number, y: number, z: number, rot: number, tipped = false, col = wine) {
  const { frame, box, tube } = k
  frame(x, y, z, rot)
  if (tipped) {
    // Toppled casino/office chair lying on its side (low outbreak clutter, <0.52m tall).
    box(0, 0.28, 0, 0.52, 0.52, 0.1, col, cloth)
    box(0, 0.28, 0.06, 0.56, 0.56, 0.04, gold, metal)
    box(0.34, 0.28, -0.22, 0.1, 0.52, 0.54, col, cloth)
    for (const s of [-0.2, 0.2])
      for (const t of [-0.2, 0.2]) box(-0.22, 0.28 + s, t, 0.42, 0.04, 0.04, black, 11)
    return
  }
  // Upright tufted leather swivel executive chair.
  for (let j = 0; j < 5; j++) {
    const a = (tau * j) / 5
    box(Math.cos(a) * 0.18, 0.06, Math.sin(a) * 0.18, 0.36, 0.04, 0.05, black, 11, a)
  }
  tube(0, 0.26, 0, 0.04, 0.38, brass, metal, 8)
  box(0, 0.48, 0, 0.56, 0.1, 0.54, col, cloth)
  box(0, 0.84, -0.24, 0.54, 0.68, 0.1, col, cloth)
  for (const s of [-0.28, 0.28]) box(s, 0.62, -0.04, 0.06, 0.24, 0.42, mahogany, 6)
}

function cashierAndPitRooms(k: Kit) {
  const { frame, box, tube, text, poster, stamp, halo } = k
  // === CASHIER ROOM (x = -18, z = -31) ===
  // 0) Plush crimson-and-gold teller carpet runner framing the cage approach (walkable, y = 0.014).
  frame(-18, 0, -30.1)
  box(0, 0.014, 0, 7.6, 0.014, 3.4, 0x6e1424, cloth)
  for (const s of [-1, 1]) {
    box(0, 0.018, s * 1.72, 7.68, 0.01, 0.06, gold, metal)
    box(s * 3.82, 0.018, 0, 0.06, 0.01, 3.48, gold, metal)
  }
  // Flanking red velvet rope & brass teller queue stanchions (leaves 4.4m wide center open!).
  ropeStanchion(k, -3.7, -0.3, -2.3, -0.3)
  ropeStanchion(k, 2.3, -0.3, 3.7, -0.3)

  // 1) Heavy steel armored drop-safe tucked flush against NW diagonal (-22.2,-37.5)->(-25,-34.7).
  frame(-23.46, 0, -35.96, Math.PI / 4)
  box(0, 0.98, 0.32, 1.24, 1.94, 0.62, slate, 11)
  box(0, 0.98, 0.64, 1.06, 1.74, 0.06, 0x343f4c, metal)
  for (const y of [0.12, 1.94]) box(0, y, 0.34, 1.32, 0.08, 0.68, 0x222932, metal)
  discZ(k, 0.12, 1.06, 0.69, 0.24, gold, metal, 12)
  discZ(k, 0.12, 1.06, 0.698, 0.18, 0x2a333d, 11, 12)
  for (const ang of [0, Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4])
    box(0.12, 1.06, 0.715, 0.44, 0.032, 0.032, gold, metal, 0, ang)
  discZ(k, 0.12, 1.06, 0.73, 0.065, brass, metal, 8)
  discZ(k, -0.26, 1.32, 0.685, 0.09, black, 11, 10)
  discZ(k, -0.26, 1.32, 0.692, 0.05, brass, metal, 8)
  box(-0.16, 2.09, 0.28, 0.54, 0.24, 0.4, 0x2c3c36, metal, 0.12)
  box(0.22, 2.08, 0.34, 0.42, 0.22, 0.34, mahogany, 6, -0.18)
  // 2) NE diagonal (-11,-34.7)->(-13.8,-37.5): Exchange Rate plaque + steel 4-drawer filing cabinet underneath.
  frame(-12.54, 0, -35.96, -Math.PI / 4)
  box(0, 2.75, 0.14, 2.15, 1.42, 0.08, mahogany, 6)
  box(0, 2.75, 0.19, 1.96, 1.24, 0.04, black, 11)
  text('Exchange', 0, 3.14, 0.22, 1.78, 0.34, cream, 0x2a141c)
  for (let row = 0; row < 3; row++) {
    box(0, 2.68 - row * 0.26, 0.22, 1.64, 0.08, 0.02, [gold, 0x4ad6c4, 0xd6364e][row], metal)
  }
  for (const cx of [-0.42, 0.42]) {
    box(cx, 0.76, 0.28, 0.76, 1.52, 0.52, slate, 11)
    for (let dr = 0; dr < 4; dr++) {
      const open = cx < 0 && dr === 2
      const dz = open ? 0.64 : 0.55
      box(cx, 0.24 + dr * 0.35, dz, 0.68, 0.3, open ? 0.24 : 0.04, 0x3a4552, metal)
      box(cx, 0.24 + dr * 0.35, dz + (open ? 0.13 : 0.035), 0.22, 0.03, 0.03, brass, metal)
    }
  }
  // 3) Framed Blanc & Noir posters on Cashier north bays flanking breach + 777 poster on SE south wall bay.
  frame(-20.74, 0, -37.24, 0)
  poster(0, 0, 3.22, 0, 2.6)
  frame(-15.26, 0, -37.24, 0)
  poster(1, 0, 3.22, 0, 2.6)
  frame(-15.9, 0, -24.74, Math.PI)
  poster(5, 0, 3.38, 0, 2.35)
  // 4) Teller swivel chair behind cage, toppled waiting chair, spilled cash/chips & bloodstain.
  officeChair(k, -18.8, 0, -33.3, 0.25, false, wine)
  officeChair(k, -21.6, 0, -28.5, 0.75, true, wine)
  frame(-18, 0, -30.3)
  stamp(Ink.Spill, -2.6, 0.022, 1.5, 1.4, 0.95, 0.3, true)
  for (let j = 0; j < 10; j++)
    box(
      -2.8 + j * 0.62,
      0.02,
      ((j % 3) - 1) * 0.52,
      0.24,
      0.008,
      0.12,
      j % 2 ? 0x587654 : ivory,
      1,
      0.4 * j,
    )
  for (let j = 0; j < 8; j++)
    tube(-2.2 + j * 0.64, 0.022, 0.6 + (j % 2) * 0.4, 0.06, 0.022, j % 2 ? gold : wine, metal, 7)

  // === PIT OFFICE ROOM (x = 18, z = -31) ===
  // 0) Plush burgundy-and-gold executive area rug under and in front of Pit Office console (walkable!).
  frame(18, 0, -31.2)
  box(0, 0.014, 0, 7.8, 0.014, 4.2, 0x581424, cloth)
  for (const s of [-1, 1]) {
    box(0, 0.018, s * 2.12, 7.88, 0.01, 0.06, gold, metal)
    box(s * 3.92, 0.018, 0, 0.06, 0.01, 4.28, gold, metal)
  }
  // 1) Big unused South wall (z = -24.5, facing -Z): twin bay-centered CCTV Surveillance Banks & Credenzas
  //    flanking the center marble pilaster at x = 18.0 (zero pilaster clipping!).
  for (const [bx, isWest] of [
    [15.9, true],
    [20.1, false],
  ] as const) {
    frame(bx, 0, -24.66, Math.PI)
    // Steel credenza cabinet flush in each bay (width 3.0m, depth 0.44m).
    box(0, 0.46, 0.24, 3.0, 0.92, 0.44, slate, 11)
    box(0, 0.94, 0.24, 3.12, 0.07, 0.5, mahogany, 6)
    for (const u of [-0.96, 0, 0.96]) {
      box(u, 0.48, 0.47, 0.84, 0.72, 0.04, 0x343e4a, 11)
      box(u, 0.68, 0.5, 0.28, 0.035, 0.03, brass, metal)
    }
    if (isWest) {
      for (let f = 0; f < 4; f++)
        box(-0.9 + f * 0.11, 1.1, 0.22, 0.07, 0.26, 0.24, f % 2 ? wine : 0x234c54, 11)
      box(0.75, 1.06, 0.24, 0.46, 0.16, 0.26, 0x212830, 11)
      box(0.75, 1.1, 0.38, 0.28, 0.04, 0.02, mint, 20)
    } else {
      box(-0.65, 1.04, 0.24, 0.54, 0.12, 0.36, ivory, 1, 0.08)
      box(0.55, 1.11, 0.24, 0.42, 0.24, 0.3, wood, 6)
    }
    // Bay-fitted 2x2 CCTV Telemetry Monitor Bank (y = 1.48..3.48, width 3.0m).
    box(0, 2.46, 0.14, 3.02, 2.1, 0.16, 0x1d232c, 11)
    for (const dy of [-1.05, 1.05]) box(0, 2.46 + dy, 0.16, 3.1, 0.06, 0.2, brass, metal)
    text(isWest ? 'CCTV  •  Pit Ops' : 'Floor Status', 0, 3.22, 0.235, 2.68, 0.38, 0xa4f4ff, 0x12222c)
    for (let row = 0; row < 2; row++)
      for (const col of [-0.7, 0.7]) {
        const sy = 2.64 - row * 0.74
        box(col, sy, 0.2, 1.22, 0.58, 0.05, black, 11)
        box(col, sy, 0.232, 1.1, 0.46, 0.016, 0x0c1e26, 11)
        box(col - 0.12, sy + 0.15, 0.244, 0.72, 0.04, 0.01, isWest ? 0x4ee6d6 : 0x66c8f4, 20)
        box(col + 0.42, sy + 0.15, 0.244, 0.1, 0.04, 0.01, row === 0 && col < 0 ? red : mint, 20)
        for (let b = -2; b <= 2; b++) {
          const bh = 0.08 + Math.abs((b + row + (isWest ? 1 : 2)) % 3) * 0.07
          box(
            col + b * 0.18,
            sy - 0.08 + bh * 0.35,
            0.244,
            0.1,
            bh,
            0.01,
            b === 1 && row === 1 ? 0xe89c38 : 0x2e8e9c,
            20,
          )
        }
      }
    halo(0, 2.52, 0.52, 3.2, 2.4, '#64d8f0')
  }

  // 2) NW diagonal (11,-34.7)->(13.8,-37.5): Operations Cork Bulletin Board with pinned memos & 'CLOSED' sign.
  frame(12.54, 0, -35.96, Math.PI / 4)
  box(0, 2.45, 0.14, 2.24, 1.46, 0.08, wood, 6)
  box(0, 2.45, 0.19, 2.06, 1.28, 0.04, 0x8c5e3a, 6)
  stamp(Ink.Warning, -0.46, 2.58, 0.22, 0.54, 0.68, -0.12)
  stamp(Ink.Admit, 0.44, 2.68, 0.22, 0.48, 0.3, 0.15)
  box(0.36, 2.18, 0.22, 0.52, 0.36, 0.018, ivory, 1, 0, -0.06)
  box(-0.42, 2.05, 0.22, 0.44, 0.28, 0.018, ivory, 1, 0, 0.1)
  // 3) NE diagonal (25,-34.7)->(22.2,-37.5): twin dark-steel 4-drawer filing cabinets (one drawer ajar!).
  frame(23.46, 0, -35.96, -Math.PI / 4)
  for (const cx of [-0.42, 0.42]) {
    box(cx, 0.76, 0.28, 0.76, 1.52, 0.52, slate, 11)
    for (let dr = 0; dr < 4; dr++) {
      const open = cx > 0 && dr === 2
      const dz = open ? 0.66 : 0.55
      box(cx, 0.24 + dr * 0.35, dz, 0.68, 0.3, open ? 0.28 : 0.04, 0x3a4552, metal)
      box(cx, 0.24 + dr * 0.35, dz + (open ? 0.15 : 0.035), 0.22, 0.03, 0.03, brass, metal)
      if (open)
        for (let fl = -1; fl <= 1; fl++)
          box(cx + fl * 0.14, 0.32 + dr * 0.35, 0.64, 0.16, 0.22, 0.16, ivory, 1)
    }
  }
  // 4) Framed Blanc & Noir posters on Pit Office north wall bays flanking breach + potted urn palms in corners.
  frame(15.26, 0, -37.24, 0)
  poster(0, 0, 3.22, 0, 2.6)
  frame(20.74, 0, -37.24, 0)
  poster(1, 0, 3.22, 0, 2.6)
  frame(14.3, 0, -36.5)
  pottedPalm(k)
  frame(21.7, 0, -36.5)
  pottedPalm(k)
  // 5) Executive leather swivel chair behind console + toppled office chair + tipped brass wastebasket + papers.
  officeChair(k, 17.6, 0, -33.3, -0.18, false, 0x321c22)
  officeChair(k, 14.8, 0, -29.2, -0.65, true, 0x321c22)
  frame(21.6, 0, -30.8, 0.4)
  tube(0, 0.16, 0, 0.16, 0.3, brass, metal, 10, 0.12)
  frame(18, 0, -29.2)
  stamp(Ink.Spill, -2.4, 0.022, 0.6, 1.3, 0.9, -0.25, true)
  for (let p = 0; p < 9; p++)
    box(
      (p - 4) * 0.62,
      0.02,
      ((p % 3) - 1) * 0.65,
      0.24,
      0.008,
      0.3,
      p % 3 === 0 ? 0xc89d66 : ivory,
      1,
      0.5 * p,
    )
  for (let j = 0; j < 6; j++)
    tube(-1.8 + j * 0.72, 0.022, -0.4 + (j % 2) * 0.6, 0.06, 0.022, j % 2 ? gold : teal, metal, 7)
  // Subtle scattered office papers on floor near the open cabinet.
  frame(22.2, 0, -34.6)
  for (let p = 0; p < 5; p++)
    box((p - 2) * 0.28, 0.014, p % 2 ? -0.22 : 0.18, 0.24, 0.008, 0.3, ivory, 1, 0.5 * p)
}

function aquariumRoom(k: Kit) {
  const { frame, box, tube, ring } = k
  // Flush sea-teal & brass Art-Deco compass medallion in open Aquarium floor center (-40, 4).
  frame(-40, 0, 4)
  tube(0, 0.014, 0, 2.45, 0.012, 0x143c44, 11, 28)
  for (const r of [1.15, 2.24, 2.44]) ring(0, 0.022, 0, r, 0.055, gold, metal, 28)
  for (let i = 0; i < 8; i++) box(0, 0.021, 0, 0.07, 0.01, 4.35, brass, metal, (i * tau) / 8)
  // Lush corner Art-Deco potted palms & velvet stanchion flanking the reef showcase (clear of doors & Juggernog).
  frame(-47.4, 0, 11.6)
  pottedPalm(k)
  frame(-47.4, 0, -4.4)
  pottedPalm(k)
  frame(-37.4, 0, -7.15)
  ropeStanchion(k, -2.4, 1.25, -1.2, 1.25)
}

export function deckZeroVenues(k: Kit) {
  jazzClubRoom(k)
  nightMarketRoom(k)
  cashierAndPitRooms(k)
  aquariumRoom(k)
}
