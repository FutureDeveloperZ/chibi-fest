import { B, fittings } from '../../simulation/coin'
import { Ink } from './ink'
import {
  black,
  brass,
  cloth,
  cream,
  gold,
  type Kit,
  lamp,
  metal,
  mint,
  red,
  steel,
  tau,
  wine,
} from './kit'
import {
  armoredTruck,
  bullionCart,
  bullionPallet,
  deckBasementRooms,
  forklift,
  freightScale,
  hvGenerator,
  hvSwitchgear,
  palletJack,
  palletRack,
  securityDesk,
} from './rooms'
import {
  bullionPalletExtras,
  bullionScale,
  coinConveyor,
  coolantTankExtras,
  cryoCrateCluster,
  cryoShelf,
  ingotCart,
  millShelf,
  pressExtras,
  sackCart,
  sortingBench,
  staffLockerBank,
  vaultWorksDetails,
} from './suites'

const rust = 0x984225,
  iron = 0x28323b,
  signal = 0xeca537

function laserBeam(
  k: Kit,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  r = 0.022,
) {
  const dx = bx - ax,
    dy = by - ay,
    dz = bz - az
  const horiz = Math.hypot(dx, dz),
    len = Math.hypot(horiz, dy)
  if (len < 0.01) return
  k.box(
    (ax + bx) / 2,
    (ay + by) / 2,
    (az + bz) / 2,
    len,
    r,
    r,
    red,
    lamp,
    Math.atan2(-dz, dx),
    Math.atan2(dy, horiz),
  )
}

function laserCurtain(
  k: Kit,
  ax: number,
  az: number,
  bx: number,
  bz: number,
  heights: number[],
  r = 0.021,
) {
  const { box, halo } = k
  const dx = bx - ax,
    dz = bz - az,
    yaw = Math.atan2(-dz, dx)
  // Vertical steel emitter posts anchored floor-to-top at both endpoints.
  const top = heights[heights.length - 1] + 0.36
  for (const [px, pz] of [
    [ax, az],
    [bx, bz],
  ] as const) {
    box(px, top / 2, pz, 0.14, top, 0.14, iron, 11, yaw)
    box(px, top + 0.06, pz, 0.18, 0.12, 0.18, brass, metal, yaw)
    for (const y of heights) {
      box(px, y, pz, 0.16, 0.12, 0.16, steel, metal, yaw)
      box(px, y, pz, 0.07, 0.06, 0.19, red, lamp, yaw)
    }
  }
  // Parallel wall-to-wall horizontal beams + symmetric crisscrossing diagonals (no single-point fan!).
  for (let i = 0; i < heights.length; i++) {
    laserBeam(k, ax, heights[i], az, bx, heights[i], bz, r)
    if (i + 1 < heights.length) {
      const y0 = heights[i],
        y1 = heights[i + 1]
      if (i % 2 === 0) laserBeam(k, ax, y0, az, bx, y1, bz, r * 0.92)
      else laserBeam(k, ax, y1, az, bx, y0, bz, r * 0.92)
    }
  }
  // One crisp full-height symmetric X spanning ankle-to-head across the curtain.
  if (heights.length >= 4) {
    const lo = heights[0],
      hi = heights[heights.length - 2]
    laserBeam(k, ax, lo, az, bx, hi, bz, r * 0.9)
    laserBeam(k, ax, hi, az, bx, lo, bz, r * 0.9)
  }
  halo((ax + bx) / 2, (heights[0] + heights[heights.length - 1]) / 2, (az + bz) / 2, 3.0, 2.4, '#ff2838')
}

export function vaultWorks(k: Kit) {
  const { frame, box, tube, halo, stamp, text, rand, ring } = k
  for (const q of fittings) {
    const { style, x, z, deck, w, d } = q
    if (deck !== B) continue
    frame(x, B, z, q.angle ?? 0)
    switch (style) {
      case 'cargo':
        freightScale(k)
        break
      case 'forklift':
        forklift(k)
        break
      case 'rack':
        palletRack(k)
        break
      case 'palletjack':
        palletJack(k)
        break
      case 'armoredVan':
        armoredTruck(k)
        break
      case 'bullionCart':
        bullionCart(k)
        break
      case 'securityCage':
        securityDesk(k)
        break
      case 'bullionPallet':
        bullionPallet(k)
        break
      case 'switchgear':
        hvSwitchgear(k, q)
        break
      case 'cryoShelf':
        cryoShelf(k, q)
        break
      case 'cryoLocker':
      case 'vaultLocker':
        staffLockerBank(k, q)
        break
      case 'cryoCrate':
        cryoCrateCluster(k, q)
        break
      case 'coinConveyor':
        coinConveyor(k, q)
        break
      case 'millShelf':
        millShelf(k, q)
        break
      case 'sackCart':
        sackCart(k, q)
        break
      case 'bullionScale':
        bullionScale(k, q)
        break
      case 'ingotCart':
        ingotCart(k, q)
        break
      case 'sortingBench':
        sortingBench(k, q)
        break
      case 'coolant':
        tube(0, 1.88, 0, 1.765, 3.46, steel, 11, 26)
        tube(0, 3.96, 0, 1.74, 0.734, steel, metal, 26, 0.75)
        tube(0, 5.05, 0, 0.54, 1.66, iron, 11, 14)
        for (const h of [0.218, 0.59, 2.73, 3.48, 4.31])
          tube(0, h, 0, h > 4 ? 0.82 : 1.84, 0.14, brass, metal, 26)
        for (let j = 0; j < 14; j++) {
          const a = (tau * j) / 14
          const u = Math.cos(a) * 1.811,
            v = Math.sin(a) * 1.811
          tube(u, 1.655, v, 0.069, 1.97, mint, 20, 6)
          if (j % 4 === 0) halo(u, 1.656, v, 2.25, 4.5, '#409dd5')
        }
        box(0, 3.12, 1.87, 2.38, 0.56, 0.06, iron, 11)
        text('N₂  •  COLD', 0, 3.12, 1.92, 2.28, 0.48, mint, iron)
        coolantTankExtras(k)
        break
      case 'press':
        box(0, 0.42, 0, 3.76, 0.84, 3.76, steel, 11)
        for (const a of [-1, 1])
          for (const b of [-1, 1]) {
            tube(a * 1.5, 2, b * 1.5, 0.19, 2.9, brass, metal, 10)
            tube(a * 1.5, 1, b * 1.5, 0.3, 0.48, iron, 11)
          }
        box(0, 3.27, 0, 3.79, 0.709, 3.79, rust, 11)
        for (const a of [-1, 1])
          for (let j = -3; j <= 3; j++)
            box(j * 0.45, 3.27, a * 1.92, 0.17, 0.626, 0.069, signal, 3, 0, -0.54)
        tube(0, 2.64, 0, 0.65, 0.65, iron, 11)
        tube(0, 2.237, 0, 1.263, 0.3, steel, metal, 22)
        tube(0, 0.94, 0, 1.26, 0.24, black, metal, 22)
        for (let j = 0; j < 6; j++)
          tube(0, 1.12 + j * 0.076, 0, 0.881, 0.064, j % 2 ? gold : brass, metal, 18)
        halo(0, 1.818, 0, 5, 3)
        pressExtras(k)
        break
      case 'sort':
      case 'gold':
        box(0, 0.26, 0, w, 0.52, d, iron, 11)
        for (let j = -5; j <= 5; j++) box(0, 0.523, j * 0.257, w - 0.09, 0.113, 0.182, steel, metal)
        if (style === 'gold') {
          for (let j = 0; j < 5; j++)
            for (let u = 0; u < 3; u++)
              for (let v = 0; v < 4; v++) {
                if (j > 1 && rand() > 0.78) continue
                box(
                  u * 0.59 - 0.595,
                  0.685 + j * 0.195,
                  v * 0.61 - 0.94,
                  0.521,
                  0.182,
                  0.56,
                  rand() < 0.7 ? gold : 0xecbe4d,
                  metal,
                )
              }
        } else
          for (let j = 0; j < 17; j++) {
            const h = rand() * 0.97
            tube(
              (rand() - 0.5) * 1.57,
              0.6 + h / 2,
              (rand() - 0.5) * 2.47,
              0.186,
              h + 0.03,
              j % 3 ? gold : steel,
              metal,
              9,
            )
          }
        bullionPalletExtras(k, w, d, style === 'sort')
        break
      case 'generator':
        hvGenerator(k, q)
        break
    }
  }
  deckBasementRooms(k)
  vaultWorksDetails(k)
  frame(0, B, 0)
  // Numbered service circuit, with black-and-yellow chevrons at the press.
  for (const r of [10.8, 11.03, 15.36, 15.58]) ring(0, 0.026, 0, r, 0.072, signal, metal, 96)
  for (let j = 0; j < 48; j++)
    ring(0, 0.032, 0, 15.32, 0.546, j % 2 ? black : signal, 0, 2, (tau * j) / 48, (tau * (j + 1)) / 48)
  for (let j = 0; j < 16; j++) {
    const a = (tau * (j + 0.5)) / 16
    frame(10.18 * Math.sin(a), B, 10.18 * Math.cos(a), a)
    box(0, 2.951, 0, 0.229, 5.84, 0.35, iron, 11)
    box(0, 3.54, 0.18, 0.121, 2.68, 0.142, mint, 20)
    halo(0, 3.45, 0.254, 1.3, 3.5, '#45deba')
  }
  frame(0, B, 0)
  // Crimson velvet treasure carpet and ornate gold trim inside Black Vault.
  tube(0, 0.025, 0, 7.8, 0.035, wine, cloth, 72)
  for (const r of [1.675, 1.881, 6.48, 6.91, 7.8, 8.752]) ring(0, 0.048, 0, r, 0.11, gold, metal, 64)
  // Red laser security hall: flanking floor-to-ceiling curtains inside the Black Vault vestibule,
  // ceiling-mounted overhead security grid, and Counting Ring approach corridor lasers.
  const vaultHeights = [0.38, 0.88, 1.42, 1.98, 2.56, 3.18, 3.76]
  for (const s of [-1, 1]) {
    // Flanking floor-to-ceiling laser curtains along the inner north vault walls (between jamb and display cases).
    const a0 = s * 2.86,
      a1 = s * 2.58,
      rPost = 9.64
    const ax = rPost * Math.sin(a0),
      az = rPost * Math.cos(a0)
    const bx = rPost * Math.sin(a1),
      bz = rPost * Math.cos(a1)
    laserCurtain(k, ax, az, bx, bz, vaultHeights, 0.02)
    // Recessed security conduit housing behind each flanking curtain.
    const am = (a0 + a1) / 2
    frame(9.82 * Math.sin(am), B, 9.82 * Math.cos(am), am + Math.PI)
    box(0, 2.05, 0.04, 2.4, 3.6, 0.12, iron, 11)
    for (const y of [0.9, 2.05, 3.2]) box(0, y, 0.11, 2.1, 0.1, 0.06, steel, metal)
    box(0, 3.45, 0.12, 1.6, 0.18, 0.04, 0x2a1016, 11)
    box(0, 3.45, 0.14, 1.2, 0.05, 0.03, red, lamp)
    frame(0, B, 0)
  }
  // Overhead Black Vault entry vestibule laser canopy (y = 4.08..4.72, suspended cleanly from ceiling).
  for (const s of [-1, 1]) {
    const ex = s * 2.82
    box(ex, 4.42, -7.55, 0.16, 0.84, 1.96, iron, 11)
    for (const ez of [-8.35, -6.75]) box(ex, 5.32, ez, 0.1, 1.08, 0.1, steel, metal)
    for (const ez of [-8.28, -7.55, -6.82])
      for (const ey of [4.12, 4.42, 4.72]) {
        box(ex - s * 0.07, ey, ez, 0.08, 0.09, 0.09, brass, metal)
        box(ex - s * 0.11, ey, ez, 0.04, 0.05, 0.05, red, lamp)
      }
  }
  for (const ez of [-8.28, -7.55, -6.82]) {
    for (const ey of [4.12, 4.42, 4.72]) laserBeam(k, -2.72, ey, ez, 2.72, ey, ez, 0.022)
  }
  // Clean symmetric crisscrossing X-diagonals across the overhead vestibule canopy (zero convergence bug!).
  laserBeam(k, -2.72, 4.12, -8.28, 2.72, 4.72, -6.82, 0.02)
  laserBeam(k, -2.72, 4.72, -8.28, 2.72, 4.12, -6.82, 0.02)
  laserBeam(k, -2.72, 4.12, -6.82, 2.72, 4.72, -8.28, 0.02)
  laserBeam(k, -2.72, 4.72, -6.82, 2.72, 4.12, -8.28, 0.02)
  halo(0, 4.42, -7.55, 4.8, 1.8, '#ff2838')

  // Counting Ring North Approach (Lift Pit -> Black Vault): wall-hugging floor-to-ceiling side laser
  // curtains + overhead wall-to-wall laser canopy across the x = ±2.90 corridor (z = -18.08..-17.16).
  const hallHeights = [0.38, 0.92, 1.48, 2.06, 2.66, 3.26]
  for (const s of [-1, 1]) {
    laserCurtain(k, s * 2.84, -18.08, s * 2.84, -17.16, hallHeights, 0.019)
    // Upper emitter rail mounted at y = 3.55..4.55 on both corridor walls (clear of wall sconce at z=-16.8).
    box(s * 2.88, 4.05, -17.62, 0.14, 1.22, 1.08, iron, 11)
    for (const ez of [-18.04, -17.62, -17.2])
      for (const ey of [3.58, 3.9, 4.22, 4.52]) {
        box(s * 2.8, ey, ez, 0.08, 0.09, 0.09, brass, metal)
        box(s * 2.76, ey, ez, 0.04, 0.05, 0.05, red, lamp)
      }
  }
  for (const ez of [-18.04, -17.2]) {
    for (const ey of [3.58, 4.05, 4.52]) laserBeam(k, -2.76, ey, ez, 2.76, ey, ez, 0.021)
  }
  laserBeam(k, -2.76, 3.58, -18.04, 2.76, 4.52, -17.2, 0.019)
  laserBeam(k, -2.76, 4.52, -18.04, 2.76, 3.58, -17.2, 0.019)
  laserBeam(k, -2.76, 3.58, -17.2, 2.76, 4.52, -18.04, 0.019)
  laserBeam(k, -2.76, 4.52, -17.2, 2.76, 3.58, -18.04, 0.019)
  halo(0, 4.05, -17.62, 4.2, 1.6, '#ff2838')

  // Flanking floor-to-ceiling laser security bays along Counting Ring's outer curved north wall
  // (r = 16.65, flanking the Lift Pit passage so the approach reads as a full NIKKE security hall).
  const outerHeights = [0.4, 0.96, 1.54, 2.14, 2.74, 3.34]
  for (const s of [-1, 1]) {
    const a0 = s * 2.88,
      a1 = s * 2.64,
      rOut = 16.58
    laserCurtain(
      k,
      rOut * Math.sin(a0),
      rOut * Math.cos(a0),
      rOut * Math.sin(a1),
      rOut * Math.cos(a1),
      outerHeights,
      0.021,
    )
  }
  // Treasure display cases and gold-trimmed deposit bays wrapping S/E/W (leaving North entry clear!).
  for (let j = 0; j < 19; j++) {
    const a = -2.48 + j * (4.96 / 18)
    frame(9.56 * Math.sin(a), B, 9.56 * Math.cos(a), a + Math.PI)
    if (j === 9) {
      // Tall antique Grandfather Clock centered on the South vault wall.
      box(0, 2.1, 0.15, 1.25, 4.2, 0.7, 0x3a1c16, 6)
      box(0, 2.1, 0.52, 1.02, 3.8, 0.08, 0x24100d, 11)
      for (const y of [0.2, 1.15, 2.95, 4.25]) box(0, y, 0.18, 1.38, 0.12, 0.8, gold, metal)
      tube(0, 3.55, 0.57, 0.42, 0.08, cream, lamp, 20)
      box(0, 3.55, 0.62, 0.05, 0.32, 0.04, black, metal)
      box(0.12, 3.55, 0.62, 0.24, 0.05, 0.04, black, metal)
      tube(0, 2.0, 0.57, 0.16, 0.06, gold, metal, 12)
      box(0, 2.45, 0.56, 0.04, 0.9, 0.04, brass, metal)
      halo(0, 3.55, 0.85, 2.2, 2.2, '#ffcb6b')
    } else if (j % 2 === 0) {
      // Golden museum display case with velvet cushion, gold bars & antique artifacts.
      box(0, 0.55, 0.25, 1.88, 1.1, 0.85, 0x4a161e, 6)
      for (const y of [0.12, 1.08, 2.52]) box(0, y, 0.25, 1.98, 0.09, 0.94, gold, metal)
      for (const s of [-0.9, 0.9])
        for (const d of [-0.15, 0.65]) box(s, 1.8, 0.25 + d * 0.5, 0.07, 1.42, 0.07, gold, metal)
      box(0, 1.14, 0.25, 1.65, 0.06, 0.7, wine, cloth)
      for (let g = -1; g <= 1; g++) box(g * 0.44, 1.28, 0.25, 0.32, 0.18, 0.42, gold, metal, g * 0.2)
      tube(0, 1.52, 0.25, 0.22, 0.46, j % 4 === 0 ? cream : gold, metal, 12, 0.14)
      box(0, 2.42, 0.25, 1.6, 0.05, 0.6, cream, lamp)
      halo(0, 1.85, 0.45, 2.4, 2.4, '#ffbe55')
      if (j === 4 || j === 14) stamp(Ink.Split, 0, 1.82, 0.69, 1.55, 1.25)
    } else {
      for (let u = 0; u < 5; u++) {
        box(0, 0.645 + u * 0.858, 0, 1.94, 0.802, 0.328, iron, 11)
        box(0, 0.645 + u * 0.858, 0.18, 1.716, 0.681, 0.073, steel, 11)
        box(0.426, 0.645 + u * 0.858, 0.235, 0.34, 0.073, 0.101, gold, metal)
        box(-0.5, 0.645 + u * 0.858, 0.235, 0.26, 0.107, 0.045, rand() < 0.85 ? brass : cream, metal)
      }
      if (!(j % 3)) box(0, 4.81, 0, 1.349, 0.06, 0.265, cream, lamp)
    }
  }
  // Backstage staff locker bank along Sorting west wall (Coin Rush backstage detail).
  frame(-26.35, B, -29, Math.PI / 2)
  for (let i = 0; i < 6; i++) {
    const u = (i - 2.5) * 1.18
    box(u, 1.25, 0, 1.12, 2.45, 0.65, 0x495666, 11)
    box(u, 1.25, 0.34, 1.02, 2.28, 0.05, i === 2 ? 0x221b26 : 0x58687a, 11)
    for (const y of [0.12, 2.48]) box(u, y, 0, 1.16, 0.08, 0.7, steel, metal)
    box(u + 0.36, 1.3, 0.38, 0.06, 0.24, 0.06, brass, metal)
    if (i === 2) {
      // Ajar staff locker with crimson-and-gold Tetra jacket & twin bunny ears peeking out.
      box(u - 0.48, 1.25, 0.62, 0.06, 2.28, 0.62, 0x58687a, 11, 0.45)
      box(u + 0.02, 1.12, 0.06, 0.42, 0.82, 0.22, wine, cloth)
      box(u + 0.02, 1.28, 0.18, 0.12, 0.42, 0.04, gold, metal)
      box(u - 0.12, 1.76, 0.18, 0.08, 0.36, 0.06, cream, cloth, 0, 0.15)
      box(u + 0.08, 1.76, 0.18, 0.08, 0.36, 0.06, cream, cloth, 0, -0.15)
    }
  }
}
