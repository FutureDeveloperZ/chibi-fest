import { B, type Fixture, U } from '../../simulation/coin'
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
} from './kit'
import { cylX, discZ, miniBunny } from './venues'

const iron = 0x263039,
  slate = 0x303a46,
  mahogany = 0x481c1e,
  velvet = 0x681426,
  signal = 0xeca537,
  rust = 0x944024

// Horizontal cylinder along Z (for overhead coolant manifolds & pipes).
function cylZ(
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
      [x + c0, y + s0, z - hl],
      [x + c0, y + s0, z + hl],
      [x + c1, y + s1, z + hl],
      [x + c1, y + s1, z - hl],
      col,
      kind,
    )
    for (const s of [-1, 1])
      quad(
        [x, y, z + s * hl],
        [x + c0, y + s0, z + s * hl],
        [x + c1, y + s1, z + s * hl],
        [x, y, z + s * hl],
        col,
        kind,
      )
  }
}

// Illuminated industrial circular dial gauge facing +Z.
function dialGauge(k: Kit, x: number, y: number, z: number, r = 0.15) {
  const { box } = k
  discZ(k, x, y, z, r, brass, metal, 12)
  discZ(k, x, y, z + 0.008, r * 0.8, 0x14222c, 11, 12)
  box(x, y + r * 0.3, z + 0.014, r * 0.88, r * 0.18, 0.012, mint, 20)
  box(x + r * 0.14, y + r * 0.04, z + 0.02, r * 0.55, r * 0.08, 0.012, red, lamp, 0, 0.45)
}

// Red/brass industrial shutoff handwheel facing +Z.
function valveWheel(k: Kit, x: number, y: number, z: number, r = 0.16, col = 0xb82428) {
  const { box } = k
  discZ(k, x, y, z, r, col, metal, 10)
  discZ(k, x, y, z + 0.006, r * 0.7, iron, 11, 10)
  for (const ang of [0, Math.PI / 3, (2 * Math.PI) / 3])
    box(x, y, z + 0.014, r * 1.85, 0.032, 0.028, col, metal, 0, ang)
  discZ(k, x, y, z + 0.026, 0.042, brass, metal, 8)
}

// Brass stanchion post & draped velvet barrier rope (zero gameplay obstruction when tucked along rims).
function stanchionPair(k: Kit, x0: number, z0: number, x1: number, z1: number) {
  const { tube, oval, box } = k
  for (const [px, pz] of [
    [x0, z0],
    [x1, z1],
  ]) {
    tube(px, 0.04, pz, 0.16, 0.07, gold, metal, 10, 0.12)
    tube(px, 0.48, pz, 0.028, 0.86, gold, metal, 8)
    oval(px, 0.94, pz, 0.055, 0.055, 0.055, gold, metal, 7, 4)
  }
  // Sagging red velvet cord between the two posts.
  const segs = 6
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs,
      t1 = (i + 1) / segs,
      tm = (t0 + t1) / 2
    const ax = x0 + (x1 - x0) * t0,
      az = z0 + (z1 - z0) * t0,
      ay = 0.86 - 0.22 * 4 * t0 * (1 - t0)
    const bx = x0 + (x1 - x0) * t1,
      bz = z0 + (z1 - z0) * t1,
      by = 0.86 - 0.22 * 4 * t1 * (1 - t1)
    const dx = bx - ax,
      dy = by - ay,
      dz = bz - az,
      len = Math.hypot(dx, dy, dz)
    box(
      (ax + bx) / 2,
      (ay + by) / 2,
      (az + bz) / 2,
      len + 0.015,
      0.046,
      0.046,
      wine,
      cloth,
      -Math.atan2(dz, dx),
      Math.atan2(dy, Math.hypot(dx, dz)),
    )
  }
}

// ============================================================================
// DECK U (02 SKY CLUB) — Moon Stage, Suite 777, Crystal Bar & Prize Pavilion.
// ============================================================================
function moonStageExtras(k: Kit) {
  const { frame, box, tube, oval, stamp, halo, rand } = k
  // 1) Warm brass stage footlights arrayed along the FRONT circular rim of Moon Stage (clear of north lift).
  frame(0, U, -31)
  for (let i = 0; i < 11; i++) {
    const a = 0.28 + (i * (Math.PI - 0.56)) / 10
    const fx = Math.cos(a) * 5.7,
      fz = Math.sin(a) * 5.7
    const rot = Math.atan2(fx, fz)
    box(fx, 0.17, fz, 0.24, 0.09, 0.15, brass, metal, rot)
    box(fx, 0.18, fz - 0.04, 0.16, 0.045, 0.04, cream, lamp, rot)
    if (i % 3 === 1) halo(fx, 0.28, fz, 1.3, 0.9, '#ffc978')
  }
  // 2) Art-Deco gilded crescent sunburst crest crowning the MOON STAGE header + ceiling stage spotlights.
  for (let r = -3; r <= 3; r++) {
    const ang = r * 0.24
    box(Math.sin(ang) * 0.95, 5.16 + Math.cos(ang) * 0.18, 0.04, 0.07, 0.48, 0.07, gold, metal, 0, -ang)
  }
  oval(0, 5.24, 0.1, 0.34, 0.22, 0.1, 0xffd088, lamp, 10, 5)
  for (const s of [-1, 1]) {
    tube(s * 4.4, 5.42, 4.4, 0.15, 0.34, black, 11, 8)
    tube(s * 4.4, 5.24, 4.4, 0.12, 0.06, gold, metal, 8)
    box(s * 4.4, 5.21, 4.4, 0.16, 0.03, 0.16, cream, lamp)
    halo(s * 4.4, 5.05, 4.4, 2.6, 1.8, '#ffbe72')
    // Velvet stanchions framing the outer organ-pipe wings (far clear of breaches & gates).
    stanchionPair(k, s * 7.4, -2.6, s * 9.4, -3.8)
  }
  // 3) Subtle encore storytelling: scattered golden chips & admission tickets on the stage edge.
  for (let j = 0; j < 10; j++) {
    const a = 0.4 + j * 0.24,
      r = 3.4 + rand() * 1.8
    if (j % 2) tube(Math.cos(a) * r, 0.145, Math.sin(a) * r, 0.06, 0.022, j % 4 ? gold : wine, metal, 7)
    else
      stamp(
        j % 4 ? Ink.Admit : Ink.Ace,
        Math.cos(a) * r,
        0.14 + j * 0.0005,
        Math.sin(a) * r,
        0.22,
        0.14,
        rand() * tau,
        true,
      )
  }
}

function suiteAndCrystalRooms(k: Kit) {
  const { frame, box, tube, oval, stamp, halo, rand } = k
  for (const side of [-1, 1]) {
    const suite = side > 0
    // 1) Woven luxury Art-Deco floor carpet centered under the main lounge (walkable, y = 0.018).
    frame(side * 37, U, -25.8)
    box(0, 0.018, 0, 11.2, 0.014, 10.6, suite ? 0x661626 : 0x1b2742, cloth)
    for (const s of [-1, 1]) {
      box(0, 0.023, s * 5.25, 11.28, 0.01, 0.06, gold, metal)
      box(s * 5.56, 0.023, 0, 0.06, 0.01, 10.68, gold, metal)
      box(0, 0.023, s * 4.82, 10.32, 0.01, 0.035, brass, metal)
      box(s * 5.12, 0.023, 0, 0.035, 0.01, 9.72, brass, metal)
    }
    for (const a of [-1, 1])
      for (const b of [-1, 1]) box(a * 4.65, 0.024, b * 4.35, 0.46, 0.01, 0.46, gold, metal, Math.PI / 4)
    // Central inlaid gold Art-Deco starburst compass medallion (breaks up the large open carpet floor).
    for (const r of [1.15, 2.25, 2.48]) k.ring(0, 0.026, 0, r, 0.055, gold, metal, 32)
    for (let i = 0; i < 8; i++) box(0, 0.025, 0, 0.06, 0.008, 4.45, brass, metal, (i * tau) / 8)
    // Flanking brass & red velvet rope stanchions framing the bar approach cleanly off walkways.
    for (const s of [-1, 1]) stanchionPair(k, s * 4.4, -5.4, s * 5.4, -4.4)
    // Subtle scattered cards & tickets on the lounge carpet.
    for (let j = 0; j < 6; j++) {
      stamp(
        j % 2 ? Ink.Admit : Ink.Queen,
        (rand() - 0.5) * 7.5,
        0.028 + j * 0.0006,
        (rand() - 0.5) * 6.5,
        j % 2 ? 0.22 : 0.13,
        j % 2 ? 0.14 : 0.18,
        rand() * tau,
        true,
      )
    }

    // 2) Outer wall feature flush against x = ±47, z = -26 (depth <= 0.56m, clear of portraits above y=1.5!).
    frame(side * 46.78, U, -26, (-side * Math.PI) / 2)
    if (suite) {
      // SUITE 777: Low-backed tufted burgundy velvet VIP banquette sitting cleanly below the portrait + brass torchere lamps.
      box(0, 0.26, 0.3, 3.6, 0.48, 0.56, mahogany, 6)
      box(0, 0.52, 0.32, 3.52, 0.13, 0.52, velvet, cloth)
      box(0, 0.92, 0.14, 3.56, 0.72, 0.18, 0x74182a, cloth)
      for (let j = -3; j <= 3; j++) box(j * 0.48, 0.92, 0.24, 0.04, 0.64, 0.04, gold, metal)
      for (const s of [-1, 1]) {
        box(s * 1.78, 0.62, 0.3, 0.16, 0.58, 0.56, mahogany, 6)
        box(s * 1.78, 0.93, 0.3, 0.18, 0.045, 0.58, gold, metal)
        // Flanking tall brass Art-Deco torchere floor lamps aligned cleanly outside the bay.
        const lx = s * 2.32
        tube(lx, 0.06, 0.3, 0.18, 0.08, gold, metal, 10)
        tube(lx, 1.05, 0.3, 0.032, 1.94, brass, metal, 8)
        tube(lx, 2.08, 0.3, 0.1, 0.26, cream, lamp, 10, 0.22)
        halo(lx, 2.14, 0.42, 2.2, 2.0, '#ffbe6c')
      }
    } else {
      // CRYSTAL BAR: Illuminated arched mirror & crystal decanter display cabinet centered cleanly in bay (w = 3.5m).
      box(0, 0.46, 0.26, 3.5, 0.92, 0.48, 0x1e202c, 11)
      box(0, 0.94, 0.26, 3.62, 0.07, 0.54, gold, metal)
      box(0, 2.52, 0.14, 3.44, 3.04, 0.1, 0xd2e2ec, 23)
      for (const s of [-1.72, 0, 1.72]) box(s, 2.52, 0.18, 0.11, 3.08, 0.18, gold, metal)
      box(0, 4.06, 0.18, 3.6, 0.12, 0.24, gold, metal)
      for (const sy of [1.62, 2.42, 3.22]) {
        box(0, sy, 0.24, 3.34, 0.05, 0.32, 0xc4dae8, 23)
        box(0, sy - 0.03, 0.24, 3.28, 0.025, 0.24, 0x94e8ff, 20)
        for (let b = -3; b <= 3; b++) {
          if (b === 0) continue
          const bx = b * 0.44
          tube(bx, sy + 0.14, 0.25, 0.07, 0.24, b % 2 ? 0x68d4e8 : 0xe89c54, 23, 7, 0.04)
          oval(bx, sy + 0.29, 0.25, 0.04, 0.04, 0.04, gold, metal, 5, 3)
        }
      }
      stamp(Ink.Split, -0.88, 2.2, 0.21, 1.15, 1.05, 0.18)
      halo(0, 2.55, 0.52, 3.8, 2.4, '#8ee4ff')
    }
  }
}

function prizePavilionRoom(k: Kit) {
  const { frame, box, tube, oval, ring, stamp, halo } = k
  // 1) Grand royal crimson-and-gold carpet runner + central sunburst medallion (y = 0.012, flush walkable).
  frame(0, U, 30)
  box(0, 0.012, -1.6, 3.4, 0.014, 13.6, 0x701526, cloth)
  for (const s of [-1, 1]) box(s * 1.74, 0.016, -1.6, 0.06, 0.01, 13.6, gold, metal)
  box(0, 0.012, 2.0, 21.4, 0.014, 2.8, 0x701526, cloth)
  for (const s of [-1, 1]) box(0, 0.016, 2.0 + s * 1.44, 21.4, 0.01, 0.06, gold, metal)
  tube(0, 0.016, 0, 3.15, 0.014, 0x581222, cloth, 32)
  for (const r of [1.85, 2.92, 3.14]) ring(0, 0.024, 0, r, 0.06, gold, metal, 32)
  for (let i = 0; i < 12; i++) box(0, 0.022, 0, 0.06, 0.01, 5.6, brass, metal, (i * tau) / 12)

  // 2) Brass & red velvet stanchions flanking the grand approach to Pack-a-Punch (6.5m clear runway!).
  for (const s of [-1, 1]) {
    stanchionPair(k, s * 3.25, -6.8, s * 3.25, -4.4)
  }

  // 3) 4 Illuminated Prize Showcase Pedestals tucked cleanly into the 4 diagonal corners.
  const cases: [number, number, number, number][] = [
    [-9.05, 22.95, Math.PI / 4, 0],
    [9.05, 22.95, -Math.PI / 4, 1],
    [-9.05, 37.05, (3 * Math.PI) / 4, 2],
    [9.05, 37.05, (-3 * Math.PI) / 4, 3],
  ]
  for (const [cx, cz, rot, kind] of cases) {
    frame(cx, U, cz, rot)
    // Mahogany & gold plinth + velvet cushion + 4 slender brass corner posts + canopy lamp.
    box(0, 0.52, 0, 1.24, 1.04, 0.86, mahogany, 6)
    for (const y of [0.08, 1.02, 2.38]) box(0, y, 0, 1.32, 0.08, 0.94, gold, metal)
    box(0, 1.08, 0, 1.06, 0.06, 0.7, velvet, cloth)
    for (const a of [-1, 1])
      for (const b of [-1, 1]) box(a * 0.58, 1.7, b * 0.39, 0.05, 1.28, 0.05, gold, metal)
    box(0, 2.31, 0, 0.96, 0.04, 0.58, cream, lamp)
    halo(0, 1.75, 0.18, 2.1, 2.0, '#ffca74')
    if (kind === 0) {
      // Giant Golden 777 Championship Trophy Cup.
      tube(0, 1.18, 0, 0.2, 0.14, black, 11, 10)
      tube(0, 1.42, 0, 0.07, 0.32, gold, metal, 10, 0.09)
      tube(0, 1.76, 0, 0.15, 0.4, gold, metal, 12, 0.26)
      for (const s of [-1, 1]) oval(s * 0.27, 1.76, 0, 0.08, 0.16, 0.04, gold, metal, 6, 4)
    } else if (kind === 1) {
      // Collector Twin-Rabbit Blanc & Noir Plush Pair!
      miniBunny(k, -0.24, 1.12, 0, true, 1.35, 0.22)
      miniBunny(k, 0.24, 1.12, 0, false, 1.35, -0.22)
    } else if (kind === 2) {
      // Golden Crown & Bullion Bar Stack on Velvet Cushion.
      for (let b = -1; b <= 1; b++) box(b * 0.26, 1.18, 0, 0.2, 0.12, 0.38, gold, metal, b * 0.08)
      tube(0, 1.36, 0, 0.22, 0.16, gold, metal, 10, 0.26)
      for (let j = 0; j < 6; j++) {
        const a = (tau * j) / 6
        oval(
          Math.cos(a) * 0.22,
          1.47,
          Math.sin(a) * 0.22,
          0.04,
          0.06,
          0.04,
          j % 2 ? 0xec3248 : cream,
          lamp,
          5,
          3,
        )
      }
    } else {
      // Crystal Champagne Tower & Jackpot Medallion (with subtle outbreak glass crack).
      for (let g = -1; g <= 1; g++) tube(g * 0.18, 1.26, 0, 0.07, 0.24, 0xd6eef6, 23, 7, 0.03)
      tube(0, 1.52, 0, 0.08, 0.24, 0xd6eef6, 23, 7, 0.03)
      discZ(k, 0, 1.82, 0, 0.22, gold, metal, 12)
      stamp(Ink.Split, 0.24, 1.92, 0.44, 0.64, 0.64, 0.14)
    }
  }

  // 4) South-West wall waiting bench tucked cleanly beneath the existing portrait (clear of pilaster & breach!).
  frame(-2.4, U, 39.24, Math.PI)
  box(0, 0.34, 0.3, 2.8, 0.44, 0.54, mahogany, 6)
  box(0, 0.58, 0.3, 2.72, 0.12, 0.5, 0x78182a, cloth)
  for (const s of [-1.2, 0, 1.2]) box(s, 0.12, 0.3, 0.12, 0.22, 0.44, gold, metal)
  for (const s of [-1.62, 1.62]) {
    tube(s, 0.06, 0.3, 0.15, 0.07, gold, metal, 8)
    tube(s, 0.95, 0.3, 0.028, 1.72, brass, metal, 6)
    tube(s, 1.86, 0.3, 0.09, 0.22, cream, lamp, 8, 0.18)
  }
}

export function skyClubSuites(k: Kit) {
  moonStageExtras(k)
  suiteAndCrystalRooms(k)
  prizePavilionRoom(k)
}

// ============================================================================
// DECK B (B1 VAULT WORKS) — Reusable industrial props, physical fittings &
//                           Coolant Tanks, Token Mill, Bullion Hall, Sorting & Lift Pit.
// ============================================================================
function hangingCageLamp(k: Kit, x: number, y: number, z: number, tint = cream, glow = '#ffcb78') {
  const { tube, oval, halo } = k
  const drop = 5.85 - y
  tube(x, y + drop / 2, z, 0.024, drop, iron, 11, 6)
  tube(x, y + 0.14, z, 0.24, 0.16, iron, 11, 10, 0.1)
  tube(x, y + 0.05, z, 0.26, 0.04, brass, metal, 10)
  oval(x, y - 0.03, z, 0.11, 0.13, 0.11, tint, lamp, 7, 4)
  halo(x, y - 0.06, z, 3.0, 2.2, glow)
}

function fireExtinguisher(k: Kit, x: number, y: number, z: number, rot = 0) {
  const { frame, box, tube } = k
  frame(x, y, z, rot)
  box(0, 1.25, 0.05, 0.24, 0.68, 0.06, iron, 11)
  tube(0, 1.22, 0.16, 0.095, 0.54, 0xc41e26, metal, 10)
  tube(0, 1.52, 0.16, 0.06, 0.08, 0xc41e26, metal, 8, 0.03)
  box(0, 1.58, 0.16, 0.06, 0.08, 0.06, brass, metal)
  box(0.08, 1.6, 0.16, 0.16, 0.03, 0.04, black, 11, 0, 0.22)
  box(-0.09, 1.38, 0.2, 0.03, 0.32, 0.03, black, 11)
  box(0, 1.34, 0.255, 0.11, 0.14, 0.012, ivory, 1)
}

function mopBucket(k: Kit, x: number, y: number, z: number, rot = 0) {
  const { frame, box, tube } = k
  frame(x, y, z, rot)
  // Yellow rolling janitorial mop bucket + wringer + angled wooden mop handle.
  box(0, 0.28, 0, 0.44, 0.42, 0.38, signal, 11)
  box(0, 0.49, 0, 0.48, 0.05, 0.42, 0xc88a1e, 11)
  box(-0.1, 0.56, 0, 0.22, 0.22, 0.34, iron, 11)
  for (const a of [-0.18, 0.18])
    for (const b of [-0.15, 0.15]) tube(a, 0.04, b, 0.04, 0.06, black, 11, 6)
  box(0.06, 0.92, 0.02, 0.04, 1.36, 0.04, 0x8c5e3a, 6, 0, -0.18)
  // Adjacent yellow folding "WET FLOOR" A-frame caution sign.
  box(0.62, 0.28, 0.12, 0.3, 0.56, 0.035, signal, 11, 0.25, 0.18)
  box(0.62, 0.28, -0.04, 0.3, 0.56, 0.035, signal, 11, 0.25, -0.18)
  box(0.62, 0.32, 0.15, 0.14, 0.14, 0.015, black, 11, 0.25, 0.785)
}

function toppledStool(k: Kit, x: number, y: number, z: number, rot = 0) {
  const { frame, box, tube } = k
  frame(x, y, z, rot)
  // Knocked-over industrial steel workshop stool lying on its side (low clutter, <0.35m high).
  cylX(k, -0.24, 0.22, 0, 0.21, 0.07, slate, metal, 10)
  cylX(k, -0.28, 0.22, 0, 0.19, 0.04, 0x3a4450, 11, 10)
  for (const a of [-0.12, 0.12])
    for (const b of [-0.12, 0.12]) {
      box(0.08, 0.22 + a, b, 0.56, 0.035, 0.035, iron, 11)
    }
  box(0.16, 0.22, 0, 0.04, 0.24, 0.24, steel, metal)
}

function drainGrate(k: Kit, x: number, y: number, z: number, w: number, d: number) {
  const { frame, box } = k
  frame(x, y, z)
  box(0, 0.01, 0, w, 0.012, d, 0x141b22, 11)
  for (const s of [-1, 1]) {
    box(0, 0.014, s * (d / 2 - 0.04), w, 0.014, 0.08, steel, metal)
    box(s * (w / 2 - 0.04), 0.014, 0, 0.08, 0.014, d, steel, metal)
  }
  const bars = Math.max(4, Math.floor(d / 0.18))
  for (let i = 1; i < bars; i++) {
    box(0, 0.016, -d / 2 + (i * d) / bars, w - 0.12, 0.01, 0.045, iron, metal)
  }
}

function handTruck(k: Kit, x: number, y: number, z: number, rot = 0, withSack = true) {
  const { box, tube } = k
  const cr = Math.cos(rot),
    sr = Math.sin(rot)
  const pt = (lx: number, ly: number, lz: number): [number, number, number] => [
    x + lx * cr + lz * sr,
    y + ly,
    z + lz * cr - lx * sr,
  ]
  // Tilted red tubular steel dolly frame + nose plate + twin rubber wheels.
  for (const s of [-0.22, 0.22]) {
    const p = pt(s, 0.62, -0.1)
    box(p[0], p[1], p[2], 0.045, 1.22, 0.045, 0xb82428, metal, rot)
    const w = pt(s * 1.28, 0.14, -0.18)
    box(w[0], w[1], w[2], 0.08, 0.24, 0.24, black, 11, rot)
  }
  for (const hy of [0.26, 0.68, 1.12]) {
    const p = pt(0, hy, -0.1)
    box(p[0], p[1], p[2], 0.48, 0.045, 0.045, 0xb82428, metal, rot)
  }
  const toe = pt(0, 0.05, 0.16)
  box(toe[0], toe[1], toe[2], 0.52, 0.04, 0.46, iron, metal, rot)
  if (withSack) {
    const s1 = pt(0, 0.3, 0.12),
      s2 = pt(0, 0.66, 0.08)
    tube(s1[0], s1[1], s1[2], 0.23, 0.44, ivory, cloth, 9, 0.17)
    tube(s1[0], s1[1] + 0.2, s1[2], 0.1, 0.06, brass, metal, 8)
    tube(s2[0], s2[1], s2[2], 0.2, 0.38, 0xdcc6a0, cloth, 9, 0.15)
  }
}

// Physical Deck B Fittings (matched to coin.ts fit() entries!)
export function cryoShelf(k: Kit, q: Fixture) {
  const { box, tube } = k
  // Heavy 3-tier steel industrial shelving (w=1.3, d=3.6, h=2.5) facing East (+X) in Coolant Tanks.
  for (const sx of [-0.56, 0.56])
    for (const sz of [-1.68, 0, 1.68]) box(sx, 1.24, sz, 0.09, 2.48, 0.09, 0x2a4e6e, metal)
  for (const sy of [0.22, 1.12, 2.02]) box(0, sy, 0, 1.18, 0.07, 3.44, steel, metal)
  // Tier 1: heavy wooden cryo valve crates + frosted N2 cylinders.
  box(0, 0.56, -1.02, 0.92, 0.62, 1.12, 0x765a3c, 6)
  box(0, 0.56, -1.02, 0.96, 0.09, 1.16, iron, 11)
  for (let c = 0; c < 4; c++) {
    const cz = 0.25 + c * 0.34
    tube(0.05, 0.64, cz, 0.13, 0.76, c % 2 ? 0x2e6486 : 0x3c7894, metal, 9, 0.1)
    tube(0.05, 1.06, cz, 0.05, 0.1, brass, metal, 6)
  }
  // Tier 2: bright yellow mechanic's toolbox + stacked supply boxes & coil spools.
  box(0, 1.34, -0.95, 0.72, 0.36, 0.92, signal, metal, 0.06)
  box(0, 1.54, -0.95, 0.28, 0.05, 0.06, black, 11, 0.06)
  box(0, 1.42, 0.18, 0.84, 0.52, 0.82, 0x4c5a68, 11, -0.05)
  box(0, 1.42, 1.12, 0.82, 0.52, 0.86, 0x705840, 6, 0.08)
  // Tier 3: spare pressure gauges & coolant canisters.
  for (let i = -2; i <= 2; i++) tube(0, 2.3, i * 0.62, 0.16, 0.48, i % 2 ? 0x3a6e88 : slate, metal, 8)
}

export function staffLockerBank(k: Kit, q: Fixture) {
  const { box, frame } = k
  // Steel staff locker bank (oriented along the longer axis, facing into the room).
  const eastWest = q.w > q.d
  const len = Math.max(q.w, q.d)
  const count = Math.max(3, Math.floor(len / 0.82))
  const step = len / count
  // Rotate local frame so lockers always face +Z into the walkable room.
  if (!eastWest) frame(q.x, B, q.z, q.x < 0 ? -Math.PI / 2 : Math.PI / 2)
  for (let i = 0; i < count; i++) {
    const u = (i - (count - 1) / 2) * step
    const ajar = i === 1
    box(u, 1.22, -0.04, step - 0.05, 2.42, 0.82, 0x3f4e5e, 11)
    if (!ajar) {
      box(u, 1.22, 0.39, step - 0.12, 2.24, 0.05, 0x4f6072, 11)
      for (let v = 0; v < 3; v++) box(u, 2.02 + v * 0.09, 0.42, step * 0.55, 0.03, 0.02, iron, 11)
      box(u + step * 0.32, 1.26, 0.43, 0.05, 0.22, 0.05, brass, metal)
    } else {
      // Dark interior bay with swung-open door, folded Tetra jacket & bunny plushie peeking out!
      box(u, 1.22, 0.02, step - 0.14, 2.22, 0.7, 0x1a1e26, 11)
      box(u, 1.76, 0.02, step - 0.16, 0.04, 0.64, steel, metal)
      box(u - step * 0.44, 1.22, 0.64, 0.05, 2.24, 0.66, 0x4f6072, 11, 0.55)
      // Crimson-and-gold Tetra staff jacket hanging inside!
      box(u + 0.04, 1.28, 0.04, 0.38, 0.78, 0.22, wine, cloth)
      box(u + 0.04, 1.44, 0.16, 0.12, 0.42, 0.04, gold, metal)
      // Cute Blanc/Noir plushie sitting on the upper locker shelf!
      miniBunny(k, u, 1.78, 0.14, q.x < 0, 1.05, 0.18)
    }
  }
  for (const y of [0.08, 2.44]) box(0, y, -0.02, len + 0.04, 0.07, 0.88, steel, metal)
}

export function cryoCrateCluster(k: Kit, q: Fixture) {
  const { box, tube, stamp } = k
  // Stacked cryo wooden shipping crates + steel drum + red hand truck (w=2.6, d=1.8).
  box(-0.52, 0.48, -0.12, 1.18, 0.96, 1.16, 0x745b3e, 6, 0.06)
  for (const y of [0.1, 0.86]) box(-0.52, y, -0.12, 1.22, 0.09, 1.2, iron, 11, 0.06)
  box(-0.56, 1.22, -0.16, 0.86, 0.52, 0.86, 0x644f38, 6, -0.14)
  tube(0.56, 0.46, -0.36, 0.3, 0.92, 0x255a7e, 11, 12)
  for (const h of [0.1, 0.46, 0.84]) tube(0.56, h, -0.36, 0.315, 0.045, iron, metal, 12)
  handTruck(k, 0.62, 0, 0.44, -0.35, true)
  stamp(Ink.Warning, -0.52, 0.52, 0.48, 0.42, 0.48, -0.06)
}

export function coinConveyor(k: Kit, q: Fixture) {
  const { box, tube, text, halo } = k
  // Token Mill centerpiece: waist-high steel roller conveyor + brass coin-counting hopper (1.5 x 5.2 x 1.18).
  const len = q.d - 0.24
  // Heavy steel frame rails & legs.
  for (const sx of [-0.62, 0.62]) {
    box(sx, 0.88, 0, 0.1, 0.16, len, iron, 11)
    box(sx, 0.97, 0, 0.12, 0.04, len, signal, metal)
    for (const sz of [-2.2, -0.75, 0.75, 2.2]) box(sx, 0.44, sz, 0.1, 0.88, 0.1, iron, 11)
  }
  // Conveyor roller bed & alternating brushed-steel rollers.
  box(0, 0.84, 0, 1.16, 0.08, len - 0.08, 0x1d242c, 11)
  for (let j = -10; j <= 10; j++) {
    cylX(k, 0, 0.91, j * 0.22, 0.055, 1.12, j % 2 ? steel : brass, metal, 8)
  }
  // North-end automated Coin-Counting Hopper & digital tally bridge (z = -1.75).
  box(0, 1.22, -1.75, 1.34, 0.52, 0.82, 0x25303c, 11)
  box(0, 1.5, -1.75, 1.4, 0.06, 0.88, brass, metal)
  tube(0, 1.66, -1.75, 0.42, 0.28, steel, metal, 12, 0.56)
  tube(0, 1.72, -1.75, 0.36, 0.08, gold, metal, 12)
  text('COUNT  •  777', 0, 1.24, -1.325, 1.16, 0.28, mint, 0x102228)
  halo(0, 1.45, -1.25, 2.2, 1.6, '#52e6ff')
  // Steel coin catch totes riding along the roller belt, brimming with gleaming gold coin stacks!
  for (const tz of [-0.55, 0.65, 1.78]) {
    box(0, 1.06, tz, 0.88, 0.22, 0.76, slate, metal)
    box(0, 1.18, tz, 0.92, 0.04, 0.8, brass, metal)
    for (let c = -2; c <= 2; c++)
      for (let r = -1; r <= 1; r++) {
        const ch = 0.06 + Math.abs((c + r * 2) % 3) * 0.06
        tube(c * 0.14, 1.14 + ch / 2, tz + r * 0.2, 0.055, ch, gold, metal, 7)
      }
  }
  // Overflow coin catch bin & spilled gold coins on the floor under the south end.
  box(0.06, 0.24, 2.1, 0.92, 0.44, 0.72, iron, 11)
  for (let m = 0; m < 8; m++)
    tube(-0.42 + m * 0.12, 0.02, 2.52 + (m % 2) * 0.14, 0.055, 0.02, gold, metal, 6)
}

export function millShelf(k: Kit, q: Fixture) {
  const { box, tube } = k
  // Heavy 3-tier industrial shelving (w=1.3, d=3.6, h=2.55) facing West (-X) in Token Mill.
  for (const sx of [-0.56, 0.56])
    for (const sz of [-1.68, 0, 1.68]) box(sx, 1.26, sz, 0.09, 2.52, 0.09, 0x2a4e6e, metal)
  for (const sy of [0.22, 1.14, 2.06]) box(0, sy, 0, 1.18, 0.07, 3.44, steel, metal)
  // Tier 1: tied ivory canvas coin sacks & banded coin-blank crate.
  for (let s = 0; s < 4; s++) {
    const sz = -1.3 + s * 0.54
    tube(0, 0.5, sz, 0.24, 0.48, s % 2 ? ivory : 0xdcc6a0, cloth, 9, 0.17)
    tube(0, 0.74, sz, 0.1, 0.06, brass, metal, 8)
  }
  box(0, 0.58, 1.04, 0.94, 0.66, 1.08, 0x765a3c, 6)
  box(0, 0.58, 1.04, 0.98, 0.09, 1.12, iron, 11)
  // Tier 2: stacked brass minting dies & yellow coin totes.
  for (let d = -2; d <= 2; d++) tube(0, 1.32, d * 0.58, 0.22, 0.28, d % 2 ? gold : brass, metal, 10)
  // Tier 3: shrink-wrapped token boxes.
  for (let b = -1; b <= 1; b++)
    box(0, 2.34, b * 1.04, 0.88, 0.48, 0.86, b === 0 ? 0x495868 : 0x785c3e, 6)
}

export function sackCart(k: Kit, q: Fixture) {
  const { box, tube } = k
  // Wooden shipping pallet piled with tied canvas coin sacks & token crates + red hand truck.
  const w = q.w - 0.36,
    d = q.d - 0.28
  box(-0.22, 0.09, 0, w * 0.68, 0.16, d, 0x825f3c, 6)
  // Tied canvas coin sacks stacked 2 tiers high.
  for (const [sx, sz, sy] of [
    [-0.56, -0.32, 0.4],
    [-0.12, -0.36, 0.4],
    [-0.52, 0.28, 0.4],
    [-0.08, 0.24, 0.4],
    [-0.34, -0.04, 0.82],
  ] as const) {
    tube(sx, sy, sz, 0.23, 0.44, sy > 0.6 ? 0xe4cfa8 : ivory, cloth, 9, 0.16)
    tube(sx, sy + 0.21, sz, 0.09, 0.06, brass, metal, 7)
  }
  // Gleaming gold coin box resting beside the sacks.
  box(-0.32, 0.36, 0.44, 0.58, 0.36, 0.42, 0x70563c, 6, 0.15)
  for (let c = -1; c <= 1; c++) tube(-0.32 + c * 0.15, 0.58, 0.44, 0.06, 0.12, gold, metal, 7)
  // Red steel hand truck parked alongside.
  handTruck(k, w * 0.34, 0, 0.08, 0.45, true)
}

export function bullionScale(k: Kit, q: Fixture) {
  const { box, tube, text, halo } = k
  // High-security Gold Assay & Weighing Station (3.6 x 1.5 x 1.45) facing North (-Z) in Bullion Hall!
  box(0, 0.46, 0, 3.44, 0.92, 1.34, iron, 11)
  box(0, 0.95, 0, 3.56, 0.08, 1.44, steel, metal)
  for (const u of [-1.1, 0, 1.1]) box(u, 0.46, -0.69, 0.96, 0.72, 0.04, slate, metal)
  // Built-in heavy brass weigh-scale platform on the west half + gleaming gold bars being weighed!
  box(-0.76, 1.03, 0, 1.22, 0.1, 0.96, 0x222a32, 11)
  box(-0.76, 1.09, 0, 1.12, 0.03, 0.86, brass, metal)
  for (let g = 0; g < 3; g++) box(-0.96 + g * 0.24, 1.18, -0.08, 0.18, 0.14, 0.42, gold, metal)
  box(-0.72, 1.33, -0.08, 0.42, 0.14, 0.18, 0xffd65c, metal, 0.25)
  // Digital assay readout display post (facing -Z into Bullion Hall).
  tube(-0.16, 1.28, 0.42, 0.045, 0.58, steel, metal, 8)
  box(-0.16, 1.62, 0.42, 1.26, 0.4, 0.14, black, 11)
  // South-back face + North-front face (facing into room at local -Z).
  k.frame(q.x, B, q.z, Math.PI)
  text('ASSAY  •  999.9', 0.16, 1.62, -0.33, 1.12, 0.28, gold, 0x141e26)
  halo(0.16, 1.62, -0.18, 2.2, 1.4, '#ffcb68')
  // Open assay ledger, brass calibration weights & articulated work lamp on east half.
  box(-1.05, 1.01, -0.1, 0.58, 0.03, 0.4, ivory, 1, 0.14)
  for (let w = 0; w < 4; w++)
    tube(-0.42 - w * 0.12, 1.05 + w * 0.015, 0.22, 0.04 + w * 0.01, 0.08 + w * 0.03, brass, metal, 8)
  tube(-1.46, 1.02, 0.28, 0.1, 0.04, brass, metal, 8)
  box(-1.46, 1.26, 0.24, 0.035, 0.46, 0.035, brass, metal, 0, -0.22)
  tube(-1.32, 1.46, 0.14, 0.11, 0.12, gold, metal, 8, 0.04)
  halo(-1.32, 1.38, 0.1, 1.8, 1.2, '#ffd18a')
}

export function ingotCart(k: Kit, q: Fixture) {
  const { box, tube } = k
  // Armored heavy-duty flatbed bullion cart (2.2 x 1.5 x 1.45) loaded high with gold bars!
  box(0, 0.26, 0, 1.98, 0.14, 1.28, iron, 11)
  box(0, 0.34, 0, 2.04, 0.05, 1.34, signal, metal)
  for (const sx of [-0.78, 0.78])
    for (const sz of [-0.48, 0.48]) tube(sx, 0.1, sz, 0.1, 0.16, black, 11, 10)
  // Tubular steel push handle at the east end.
  for (const sz of [-0.52, 0.52]) tube(0.96, 0.68, sz, 0.038, 0.84, steel, metal, 8)
  box(0.96, 1.08, 0, 0.05, 0.05, 1.08, steel, metal)
  // Stacked gleaming gold bullion pyramid + locked gunmetal vault case.
  for (let r = 0; r < 4; r++)
    for (let u = -1; u <= 1; u++)
      for (let v = -1; v <= 0; v++) {
        if (r === 3 && u !== 0) continue
        box(
          -0.34 + u * 0.32,
          0.45 + r * 0.16,
          v * 0.44 + 0.22,
          0.26,
          0.14,
          0.38,
          r % 2 ? gold : 0xf2c24c,
          metal,
        )
      }
  box(0.46, 0.58, 0, 0.64, 0.44, 0.86, 0x273340, 11, 0.08)
  box(0.46, 0.58, 0.44, 0.22, 0.12, 0.04, gold, metal, 0.08)
}

export function sortingBench(k: Kit, q: Fixture) {
  const { box, tube, text, halo } = k
  // Motorized Coin-Counting & Sorting Bench (3.4 x 1.5 x 1.35) in Sorting Hall.
  box(0, 0.46, 0, 3.24, 0.9, 1.28, iron, 11)
  box(0, 0.94, 0, 3.36, 0.08, 1.38, steel, metal)
  // Twin motorized brass coin-sorting hopper drums + counter readouts.
  for (const sx of [-0.88, 0.52]) {
    box(sx, 1.2, -0.12, 0.88, 0.44, 0.64, slate, 11)
    tube(sx, 1.52, -0.16, 0.28, 0.24, brass, metal, 12, 0.38)
    tube(sx, 1.58, -0.16, 0.24, 0.06, gold, metal, 12)
    box(sx, 1.22, 0.22, 0.54, 0.16, 0.04, 0x102228, 11)
    box(sx, 1.22, 0.245, 0.42, 0.08, 0.02, mint, 20)
  }
  // Color-coded casino chip sorting trays on right end.
  const cols = [0xa82034, 0x1d7c74, ivory, gold]
  box(1.26, 1.02, 0.1, 0.62, 0.08, 0.76, 0x48261e, 6)
  for (let c = 0; c < 4; c++) {
    const h = 0.08 + (c % 3) * 0.06
    tube(1.26, 1.06 + h / 2, -0.18 + c * 0.16, 0.055, h, cols[c], 11, 7)
  }
  // Tied canvas coin sacks stowed underneath the bench apron.
  for (const sx of [-1.05, -0.45, 0.15]) tube(sx, 0.24, 0.32, 0.22, 0.42, ivory, cloth, 8, 0.16)
  text('SORT  •  B1', -0.18, 0.52, 0.66, 1.8, 0.34, cream, 0x182634)
  halo(0, 1.45, 0.32, 2.8, 1.6, '#64d8f0')
}

export function coolantTankExtras(k: Kit) {
  const { box, tube, ring } = k
  // Frosted base ring + bolted side cryo manifold with gauge & red shutoff handwheel (inside r <= 1.98).
  ring(0, 0.032, 0, 1.98, 0.16, 0x7ad6e8, 11, 24)
  box(0, 1.42, 1.82, 0.82, 0.92, 0.24, iron, 11)
  box(0, 1.42, 1.95, 0.7, 0.78, 0.04, slate, metal)
  dialGauge(k, -0.16, 1.56, 1.98, 0.14)
  valveWheel(k, 0.19, 1.28, 1.98, 0.15)
  // Vertical steel structural stiffener ribs on the N/S/E/W quadrants.
  for (const a of [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2]) {
    const u = Math.cos(a) * 1.84,
      v = Math.sin(a) * 1.84
    tube(u, 1.88, v, 0.06, 3.34, iron, metal, 6)
  }
}

export function pressExtras(k: Kit) {
  const { box, tube, halo } = k
  // Overhead press exhaust collar + glowing amber/mint status beacon atop the crown (inside 3.8x3.8).
  tube(0, 4.68, 0, 0.44, 2.14, iron, 11, 10)
  tube(0, 3.72, 0, 0.54, 0.16, steel, metal, 10)
  tube(0, 3.74, 1.62, 0.11, 0.22, signal, lamp, 8)
  halo(0, 3.82, 1.62, 1.5, 1.2, '#ffba4a')
  // Bolted front control box with gauge + brass minting coin catch hopper brimming with gold stacks!
  box(1.22, 1.2, 1.88, 0.54, 0.58, 0.18, iron, 11)
  dialGauge(k, 1.22, 1.32, 1.98, 0.12)
  box(1.22, 1.06, 1.98, 0.32, 0.08, 0.04, mint, 20)
  box(-0.55, 0.94, 1.56, 0.96, 0.24, 0.58, iron, 11)
  box(-0.55, 1.06, 1.56, 1.0, 0.04, 0.62, brass, metal)
  for (let c = 0; c < 6; c++) {
    const h = 0.08 + (c % 3) * 0.06
    tube(-0.84 + c * 0.12, 1.07 + h / 2, 1.56 + ((c % 2) - 0.5) * 0.16, 0.055, h, gold, metal, 7)
  }
}

export function bullionPalletExtras(k: Kit, w: number, d: number, sort: boolean) {
  const { box, tube } = k
  // Heavy steel shipping straps & brass lifting eyes around the plinth (strictly inside w x d).
  for (const s of [-1, 1]) {
    box(s * (w / 2 - 0.04), 0.26, 0, 0.06, 0.54, d + 0.04, steel, metal)
    box(s * (w / 2 - 0.18), 0.55, d / 2 - 0.16, 0.09, 0.09, 0.09, brass, metal)
  }
  box(0, 0.28, d / 2 + 0.02, 0.68, 0.24, 0.03, brass, metal)
  if (sort) {
    // Tied canvas coin sacks & tally clipboard atop sorting pallet.
    for (const [sx, sz] of [
      [-0.45, 0.72],
      [0.42, -0.65],
    ] as const) {
      tube(sx, 0.74, sz, 0.24, 0.34, ivory, cloth, 8, 0.16)
      tube(sx, 0.9, sz, 0.11, 0.06, brass, metal, 8)
    }
  } else {
    // One gleaming gold bullion bar resting slightly askew atop the stack.
    box(0.18, 1.62, 0.24, 0.52, 0.18, 0.26, 0xffd258, metal, 0.42)
  }
}

function coolantRoomDetails(k: Kit) {
  const { frame, box, tube, text, halo } = k
  // 1) Overhead cryo-coolant pipe network bridging all 4 N2 tanks (y = 5.08..5.28, high above head!).
  frame(0, B, 0)
  for (const z of [-13, 1]) {
    cylX(k, -35, 5.12, z, 0.24, 10.2, steel, metal, 10)
    for (const x of [-38, -35, -32]) tube(x, 5.12, z, 0.3, 0.12, brass, metal, 10)
    box(-35, 4.88, z, 9.6, 0.04, 0.06, mint, 20)
  }
  for (const x of [-40, -30]) {
    cylZ(k, x, 5.12, -6, 0.22, 14.0, steel, metal, 10)
    for (const z of [-9.5, -6, -2.5]) tube(x, 5.12, z, 0.28, 0.12, brass, metal, 10)
    box(x, 4.88, -6, 0.06, 0.04, 13.4, mint, 20)
  }
  // 2) Flush cryo floor trench grates & yellow/black hazard borders in open aisles (y = 0.014).
  frame(-35, B, -6)
  for (const [w, d] of [
    [1.45, 15.6],
    [15.2, 1.45],
  ] as const) {
    box(0, 0.012, 0, w, 0.012, d, iron, 11)
    box(0, 0.015, 0, w - 0.26, 0.008, d - 0.26, 0x34a8c4, 20)
  }
  for (let j = -12; j <= 12; j++) {
    box(0, 0.019, j * 0.62, 1.36, 0.01, 0.12, slate, metal)
    box(j * 0.6, 0.019, 0, 0.12, 0.01, 1.36, slate, metal)
  }
  // 3) North wall Cryo Manifold Gauge Boards centered cleanly inside wall bays (x = -36.75 & -33.25),
  //    strictly clear of the wall pilaster at x = -35.0!
  for (const [bx, label] of [
    [-36.75, 'Cryo Manifold'],
    [-33.25, 'N₂  Pressure'],
  ] as const) {
    frame(bx, B, -19.72)
    box(0, 2.35, 0.16, 2.84, 2.14, 0.18, iron, 11)
    box(0, 2.35, 0.26, 2.62, 1.92, 0.04, slate, metal)
    text(label, 0, 3.08, 0.29, 2.42, 0.38, mint, 0x10222c)
    for (const g of [-0.68, 0.68]) {
      dialGauge(k, g, 2.42, 0.3, 0.22)
      valveWheel(k, g, 1.72, 0.31, 0.18)
      tube(g, 4.32, 0.16, 0.1, 2.16, steel, metal, 8)
    }
    halo(0, 2.42, 0.52, 2.8, 2.2, '#48d4f0')
  }

  // 4) East wall Liquid-Nitrogen Cryo Cylinder Rack centered cleanly in bay z = -6.0 (clear of pilaster at -8.0!).
  frame(-24.44, B, -6.0, -Math.PI / 2)
  box(0, 1.15, 0.16, 2.85, 2.28, 0.14, iron, 11)
  box(0, 1.18, 0.44, 2.8, 0.07, 0.06, signal, metal)
  for (let c = -2; c <= 2; c++) {
    tube(c * 0.52, 0.92, 0.28, 0.16, 1.72, c % 2 ? 0x2e6486 : 0x3c7894, metal, 10, 0.12)
    tube(c * 0.52, 1.84, 0.28, 0.07, 0.18, brass, metal, 8)
  }
  // Outbreak detail: one tipped frosted cryo canister & caution cone near NW wall corner.
  frame(-38.6, B, -19.0, 0.55)
  cylX(k, 0, 0.17, 0, 0.16, 1.18, 0x346e8e, metal, 9)
  box(0.82, 0.025, 0.24, 0.36, 0.05, 0.36, black, 11)
  tube(0.82, 0.28, 0.24, 0.13, 0.5, 0xe85a20, 11, 8, 0.035)

  // 5) Floor hazard perimeter frames around all 4 coolant tanks + recessed floor drain grates.
  for (const tx of [-40, -30])
    for (const tz of [-13, 1]) {
      frame(tx, B, tz)
      for (const s of [-1, 1]) {
        box(0, 0.014, s * 2.18, 4.42, 0.01, 0.09, signal, metal)
        box(s * 2.18, 0.014, 0, 0.09, 0.01, 4.42, signal, metal)
      }
    }
  drainGrate(k, -35, B, -15.4, 1.6, 0.95)
  drainGrate(k, -35, B, 3.8, 1.6, 0.95)
  // 6) Overhead hanging industrial cage lamps along center cryo aisle.
  frame(0, B, 0)
  for (const lz of [-13, -6, 1]) hangingCageLamp(k, -35, 4.62, lz, 0xb8f6ff, '#58dcff')
  // 7) Wall-mounted red fire extinguisher (west wall south of breach), janitorial mop bucket & toppled stool.
  fireExtinguisher(k, -45.82, B, -2.2, Math.PI / 2)
  mopBucket(k, -25.4, B, -2.6, -Math.PI / 2)
  toppledStool(k, -36.4, B, -2.4, 0.65)
  // Outbreak bloodstain & scattered casino chips on the cryo floor.
  frame(-35, B, -6)
  k.stamp(Ink.Spill, -1.8, 0.02, 2.8, 1.6, 1.1, 0.4, true)
  for (let j = 0; j < 8; j++)
    tube(-3.2 + j * 0.92, 0.02, ((j % 3) - 1) * 2.4, 0.065, 0.02, j % 2 ? gold : wine, metal, 7)
}

function tokenMillRoomDetails(k: Kit) {
  const { frame, box, tube, text, halo } = k
  // 1) Overhead steel crane gantry rails spanning above the 4 coin presses (y = 5.05..5.35).
  frame(0, B, 0)
  for (const z of [-13, 1]) {
    box(35, 5.16, z, 14.8, 0.32, 0.26, iron, 11)
    box(35, 5.0, z, 14.8, 0.06, 0.38, signal, metal)
  }
  // Overhead mobile hoist bridge across center aisle (x = 35, z = -13..1).
  box(35, 4.88, -6, 0.42, 0.26, 14.2, rust, 11)
  box(35, 4.74, -6, 0.48, 0.05, 14.2, signal, metal)
  box(35, 4.58, -6, 0.78, 0.32, 0.96, iron, 11)
  tube(35, 4.28, -6, 0.04, 0.38, brass, metal, 6)

  // 2) Flush steel center work corridor & spilled gleaming gold coins beside presses.
  frame(35, B, -6)
  box(0, 0.012, 0, 2.35, 0.012, 15.6, 0x2a333c, 11)
  for (const s of [-1, 1]) box(s * 1.2, 0.015, 0, 0.09, 0.01, 15.6, signal, metal)
  for (const [cx, cz] of [
    [-2.4, -4.6],
    [2.3, -4.4],
    [-2.3, 4.2],
    [2.4, 4.5],
  ] as const) {
    for (let m = 0; m < 5; m++) {
      const ang = m * 1.25
      tube(
        cx + Math.cos(ang) * 0.32,
        0.022 + (m % 2) * 0.012,
        cz + Math.sin(ang) * 0.32,
        0.065,
        0.022 + (m % 2) * 0.024,
        gold,
        metal,
        7,
      )
    }
  }

  // 3) West wall Mint Quality-Control Workbench & Tool Board centered cleanly in bay z = -6.0
  //    (strictly clear of the wall pilaster/sconce at z = -8.0 and STAFF ONLY sign at z = -10.0!).
  frame(24.46, B, -6.0, Math.PI / 2)
  box(0, 0.92, 0.28, 3.1, 0.08, 0.56, steel, metal)
  for (const s of [-1.42, 0, 1.42]) box(s, 0.46, 0.28, 0.12, 0.9, 0.5, iron, 11)
  box(0, 0.34, 0.28, 2.95, 0.06, 0.48, slate, 11)
  // Wall pegboard & illuminated MINT PRESS sign above workbench.
  box(0, 2.24, 0.1, 3.05, 1.52, 0.1, iron, 11)
  text('Mint Press', 0, 2.74, 0.165, 2.75, 0.38, signal, 0x241a16)
  for (let t = -3; t <= 3; t++) box(t * 0.38, 2.08, 0.17, 0.08, 0.48, 0.04, t % 2 ? steel : brass, metal)
  // Brass coin-weighing balance scale + stacked golden coin trays on bench top.
  tube(-0.88, 1.16, 0.28, 0.035, 0.4, brass, metal, 6)
  box(-0.88, 1.34, 0.28, 0.48, 0.03, 0.04, gold, metal)
  for (const s of [-0.22, 0.22]) tube(-0.88 + s, 1.14, 0.28, 0.1, 0.03, gold, metal, 8)
  for (let tr = 0; tr < 3; tr++) {
    box(0.24 + tr * 0.42, 0.99, 0.28, 0.34, 0.06, 0.34, iron, 11)
    tube(0.24 + tr * 0.42, 1.06, 0.28, 0.11, 0.09, gold, metal, 8)
  }
  halo(0, 2.15, 0.46, 3.0, 2.0, '#ffba56')

  // 4) North wall spare press dies & brass blank bin (x = 37.5, z = -19.55, facing +Z, depth 0.50m).
  frame(37.5, B, -19.55)
  box(0, 0.44, 0.26, 2.8, 0.88, 0.5, iron, 11)
  box(0, 0.9, 0.26, 2.88, 0.06, 0.54, rust, 11)
  for (let d = -1; d <= 1; d++) tube(d * 0.74, 1.06, 0.26, 0.28, 0.24, d === 0 ? gold : steel, metal, 12)

  // 5) Floor hazard frames around all 4 coin presses + recessed floor drain grates.
  for (const px of [30, 40])
    for (const pz of [-13, 1]) {
      frame(px, B, pz)
      for (const s of [-1, 1]) {
        box(0, 0.014, s * 2.15, 4.36, 0.01, 0.09, signal, metal)
        box(s * 2.15, 0.014, 0, 0.09, 0.01, 4.36, signal, metal)
      }
    }
  drainGrate(k, 35, B, -15.6, 1.6, 0.95)
  drainGrate(k, 35, B, 4.2, 1.6, 0.95)
  // 6) Overhead hanging industrial cage lamps along center press aisle.
  frame(0, B, 0)
  for (const lz of [-13, -6, 1]) hangingCageLamp(k, 35, 4.42, lz, cream, '#ffbe68')
  // 7) Fire extinguisher (east wall south of breach), mop bucket & toppled steel shop stool beside conveyor.
  fireExtinguisher(k, 45.82, B, -2.2, -Math.PI / 2)
  mopBucket(k, 25.6, B, -14.8, Math.PI / 2)
  toppledStool(k, 33.6, B, -2.4, -0.55)
  frame(35, B, -6)
  k.stamp(Ink.Spill, 1.9, 0.02, 4.8, 1.5, 1.0, -0.3, true)
}

function bullionAndSortingDetails(k: Kit) {
  const { frame, box, tube, text, halo } = k
  // 1) Bullion Hall East wall Heavy Steel Security Vault Racks nestled cleanly in both bays
  //    (z = -32.25 & -27.75, strictly clear of the center wall pilaster at z = -30.0!).
  for (const [rz, title] of [
    [-32.25, 'Bullion Vault'],
    [-27.75, 'Reserve Gold'],
  ] as const) {
    frame(31.52, B, rz, -Math.PI / 2)
    // Open-front recessed steel vault cabinet (thin back wall + side cheeks + header so gold bars shine inside!).
    box(0, 1.76, 0.08, 3.65, 3.52, 0.12, 0x1d242c, 11)
    for (const s of [-1, 1]) box(s * 1.78, 1.76, 0.29, 0.12, 3.52, 0.54, iron, 11)
    box(0, 3.26, 0.29, 3.65, 0.56, 0.54, iron, 11)
    box(0, 0.1, 0.29, 3.65, 0.2, 0.54, iron, 11)
    for (const y of [0.22, 1.12, 2.02, 2.92]) box(0, y, 0.3, 3.48, 0.07, 0.5, steel, metal)
    text(title, 0, 3.26, 0.575, 3.25, 0.38, gold, 0x1d1814)
    for (let bay = -1; bay <= 1; bay++) {
      const bx = bay * 1.08
      box(bx, 1.58, 0.54, 0.045, 2.68, 0.045, brass, metal)
      for (let sh = 0; sh < 3; sh++) {
        const sy = 0.34 + sh * 0.9
        if ((bay + sh) % 2 === 0) {
          for (let g = -1; g <= 1; g++) box(bx + g * 0.26, sy, 0.34, 0.21, 0.14, 0.34, gold, metal)
          for (let g = -1; g <= 1; g++)
            box(bx + g * 0.26, sy + 0.15, 0.34, 0.21, 0.14, 0.34, 0xf5c852, metal)
        } else {
          box(bx, sy + 0.14, 0.34, 0.74, 0.32, 0.36, slate, metal)
          box(bx, sy + 0.14, 0.53, 0.24, 0.08, 0.04, gold, metal)
        }
      }
    }
    box(0, 2.96, 0.57, 3.42, 0.04, 0.04, red, 20)
    halo(0, 2.0, 0.72, 3.4, 2.4, '#ffba4e')
  }

  // 2) Bullion Hall Overhead Steel Cable Ladder & Ceiling CCTV Cameras (y = 5.18..5.52).
  frame(0, B, 0)
  box(21, 5.36, -29.6, 17.2, 0.1, 0.56, iron, 11)
  for (let r = 0; r < 12; r++) box(13 + r * 1.45, 5.36, -29.6, 0.08, 0.12, 0.6, steel, metal)
  for (const cx of [14.5, 26.5]) {
    tube(cx, 5.48, -28.5, 0.05, 0.62, iron, 11, 6)
    box(cx, 5.12, -28.5, 0.22, 0.2, 0.44, 0x232a32, 11, cx < 20 ? 0.35 : -0.45)
    box(cx, 5.12, -28.26, 0.1, 0.1, 0.04, red, lamp, cx < 20 ? 0.35 : -0.45)
  }

  // 3) Bullion Hall Floor Vault Bay Stripes, Drain Grate, Hanging Lamps, Extinguisher & Outbreak Clutter.
  frame(17, B, -32)
  for (const s of [-1, 1]) {
    box(0, 0.014, s * 2.05, 11.2, 0.01, 0.11, signal, metal)
    box(s * 5.58, 0.014, 0, 0.11, 0.01, 4.2, signal, metal)
  }
  drainGrate(k, 18.5, B, -27.2, 2.2, 1.1)
  frame(0, B, 0)
  for (const lx of [14, 21, 27.5]) hangingCageLamp(k, lx, 4.68, -27.2, cream, '#ffc66c')
  fireExtinguisher(k, 10.18, B, -33.2, Math.PI / 2)
  mopBucket(k, 12.2, B, -23.6, 0.35)
  toppledStool(k, 23.2, B, -28.2, 0.7)
  frame(22.95, B, -33.0, 0.35)
  box(0, 0.14, 0, 0.58, 0.26, 0.38, slate, metal, 0.22, 0.35)
  for (let g = 0; g < 4; g++)
    box(0.36 + g * 0.16, 0.075, ((g % 2) - 0.5) * 0.28, 0.38, 0.12, 0.18, gold, metal, 0.4 * g)
  frame(19, B, -27)
  k.stamp(Ink.Spill, -3.4, 0.02, 1.2, 1.5, 1.0, 0.4, true)
  for (let j = 0; j < 8; j++)
    tube(-2.5 + j * 0.85, 0.02, -1.2 + (j % 3) * 0.8, 0.065, 0.02, gold, metal, 7)

  // 4) Sorting Hall: overhead cable tray, hanging cage lamps, drain grate, fire extinguisher, mop bucket & clutter.
  frame(-17, B, -32)
  for (const s of [-1, 1]) {
    box(0, 0.014, s * 2.05, 11.2, 0.01, 0.1, signal, metal)
    box(s * 5.58, 0.014, 0, 0.1, 0.01, 4.2, signal, metal)
  }
  drainGrate(k, -17.5, B, -27.4, 2.2, 1.1)
  frame(0, B, 0)
  box(-17.5, 5.36, -28.5, 15.6, 0.1, 0.56, iron, 11)
  for (let r = 0; r < 10; r++) box(-24.5 + r * 1.55, 5.36, -28.5, 0.08, 0.12, 0.6, steel, metal)
  for (const lx of [-22, -17.5, -13]) hangingCageLamp(k, lx, 4.68, -27.4, 0xb8f4ff, '#5cd8ff')
  fireExtinguisher(k, -9.18, B, -32.2, -Math.PI / 2)
  mopBucket(k, -25.2, B, -24.6, 0.45)
  toppledStool(k, -16.8, B, -25.6, -0.6)
  frame(-17.5, B, -27.4)
  k.stamp(Ink.Spill, 2.4, 0.02, 0.8, 1.4, 0.95, -0.35, true)
  for (let j = 0; j < 8; j++)
    tube(-3.2 + j * 0.9, 0.02, ((j % 3) - 1) * 0.9, 0.065, 0.02, j % 2 ? gold : steel, metal, 7)
}

function liftPitDetails(k: Kit) {
  const { frame, box, tube, text, halo } = k
  // 1) Yellow/black lift threshold safety apron & recessed drainage grate ahead of lift doors (walkable!).
  frame(0, B, -32.2)
  for (const s of [-1, 1]) box(s * 2.8, 0.014, 0, 0.1, 0.01, 7.2, signal, metal)
  box(0, 0.014, -3.1, 5.6, 0.01, 0.12, signal, metal)
  for (let j = -3; j <= 3; j++)
    box(j * 0.78, 0.015, -2.94, 0.36, 0.01, 0.18, j % 2 ? black : signal, metal)
  drainGrate(k, 0, B, -31.4, 2.4, 0.95)
  // 2) East alcove Elevator Service Breaker Cabinet & ceiling conduit pipes (clear of lift buttons!).
  frame(6.82, B, -33.8, -Math.PI / 2)
  box(0, 1.56, 0.14, 2.2, 2.48, 0.28, 0x24303c, 11)
  for (const y of [0.28, 2.82]) box(0, y, 0.16, 2.28, 0.07, 0.32, steel, metal)
  text('LIFT POWER  •  B1', 0, 2.48, 0.3, 1.98, 0.34, mint, 0x14222c)
  for (const gx of [-0.56, 0, 0.56]) {
    dialGauge(k, gx, 1.82, 0.3, 0.16)
    box(gx, 1.16, 0.3, 0.22, 0.36, 0.05, gx === 0 ? red : mint, 20)
  }
  for (const cx of [-0.55, 0.55]) tube(cx, 4.35, 0.14, 0.07, 2.95, steel, metal, 8)
  halo(0, 1.9, 0.55, 2.6, 1.8, '#4cd8ff')
  // 3) Wall-mounted fire extinguisher on east wall & NE corner maintenance mop bucket + hand truck.
  fireExtinguisher(k, 6.82, B, -31.8, -Math.PI / 2)
  mopBucket(k, 5.2, B, -37.6, -Math.PI * 0.75)
  frame(0, B, 0)
  handTruck(k, 5.8, 0, -35.6, -Math.PI * 0.65, false)
  // 4) Overhead steel cable tray & hanging cage lamps over Lift Pit floor.
  box(0, 5.38, -28.5, 12.8, 0.1, 0.56, iron, 11)
  for (let r = 0; r < 9; r++) box(-5.6 + r * 1.4, 5.38, -28.5, 0.08, 0.12, 0.6, steel, metal)
  for (const lx of [-3.6, 3.6]) hangingCageLamp(k, lx, 4.82, -29.2, 0xb8f4ff, '#5cd8ff')
}

export function vaultWorksDetails(k: Kit) {
  coolantRoomDetails(k)
  tokenMillRoomDetails(k)
  bullionAndSortingDetails(k)
  liftPitDetails(k)
}
