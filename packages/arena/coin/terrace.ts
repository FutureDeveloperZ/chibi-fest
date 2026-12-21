import { type Fixture, fittings, U } from '../../simulation/coin'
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
  steel,
  tau,
  wine,
  type XYZ,
} from './kit'

const stone = 0x3d2432,
  coping = 0xd8c3a5,
  soil = 0x231715,
  slate = 0x26212c,
  teak = 0x6b3b27,
  teal = 0x1e6f7a

// Catenary festoon strand with real cable segments, vertical drop cords,
// brass sockets and glowing bulbs anchored cleanly at both ends.
function stringLight(k: Kit, a: XYZ, b: XYZ, sag: number, bulbs: number) {
  const { quad, tube, oval, halo } = k
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    dz = b[2] - a[2]
  const len = Math.hypot(dx, dz) || 1,
    nx = (-dz / len) * 0.016,
    nz = (dx / len) * 0.016
  const at = (t: number): XYZ => [a[0] + dx * t, a[1] + dy * t - 4 * sag * t * (1 - t), a[2] + dz * t]
  const segs = Math.max(12, bulbs * 2)
  for (let j = 0; j < segs; j++) {
    const p = at(j / segs),
      q = at((j + 1) / segs)
    quad(
      [p[0] - nx, p[1], p[2] - nz],
      [q[0] - nx, q[1], q[2] - nz],
      [q[0] + nx, q[1] + 0.026, q[2] + nz],
      [p[0] + nx, p[1] + 0.026, p[2] + nz],
      black,
      11,
    )
    quad(
      [p[0] + nx, p[1], p[2] + nz],
      [q[0] + nx, q[1], q[2] + nz],
      [q[0] - nx, q[1] + 0.026, q[2] - nz],
      [p[0] - nx, p[1] + 0.026, p[2] - nz],
      black,
      11,
    )
  }
  for (let j = 1; j < bulbs; j++) {
    const p = at(j / bulbs),
      drop = 0.13 + (j % 3) * 0.018
    tube(p[0], p[1] - drop / 2, p[2], 0.012, drop, black, 11, 5)
    tube(p[0], p[1] - drop - 0.018, p[2], 0.028, 0.044, brass, metal, 6)
    const rose = j % 3 === 1,
      amber = j % 3 === 2
    const tint = rose ? 0xff92b6 : amber ? 0xffc470 : cream
    oval(p[0], p[1] - drop - 0.095, p[2], 0.056, 0.078, 0.056, tint, lamp, 7, 4)
    if (j % 2 === 1) halo(p[0], p[1] - drop - 0.1, p[2], 1.45, 1.45, rose ? '#ff5b9a' : '#ffaa48')
  }
}

// Ornate wrought-brass lamp standard mounted directly onto parapet rails or masonry coping.
function lampStandard(k: Kit, x: number, y0: number, z: number, topY: number) {
  const { tube, box, oval, halo } = k
  const h = topY - y0
  tube(x, y0 + 0.06, z, 0.14, 0.12, brass, metal, 8, 0.1)
  tube(x, y0 + h / 2, z, 0.052, h, black, 11, 8, 0.042)
  for (const r of [0.16, 0.52, 0.88]) tube(x, y0 + h * r, z, 0.078, 0.06, gold, metal, 8)
  tube(x, topY - 0.03, z, 0.11, 0.08, gold, metal, 8, 0.07)
  box(x, topY + 0.06, z, 0.18, 0.12, 0.18, brass, metal)
  oval(x, topY + 0.18, z, 0.11, 0.13, 0.11, cream, lamp, 8, 5)
  tube(x, topY + 0.31, z, 0.08, 0.05, gold, metal, 8, 0.02)
  halo(x, topY + 0.18, z, 2.1, 2.1, '#ffad4a')
}

// Lush layered botanical cluster (broad folded leaves + optional roses/blossoms).
function foliageCluster(
  k: Kit,
  x: number,
  y: number,
  z: number,
  scale: number,
  blooms: boolean,
  tropical = false,
) {
  const { quad, oval, rand } = k
  const blades = tropical ? 9 : 7
  for (let j = 0; j < blades; j++) {
    const a = (tau * j) / blades + rand() * 0.38
    const r = (tropical ? 0.68 : 0.52) * scale * (0.78 + rand() * 0.38)
    const h = (tropical ? 0.95 : 0.62) * scale * (0.75 + rand() * 0.42)
    const pt = (d: number, v: number, s = 0): XYZ => [
      x + Math.cos(a) * d + Math.sin(a) * s,
      y + v,
      z + Math.sin(a) * d - Math.cos(a) * s,
    ]
    const root = pt(0, 0),
      mid = pt(r * 0.52, h),
      tip = pt(r, h * (tropical ? 0.55 : 0.42))
    const w = (tropical ? 0.18 : 0.15) * scale
    const lit = tropical ? 0x3a7a4a : j % 2 ? 0x35693a : 0x4a7b3b
    const shade = tropical ? 0x1f4b34 : 0x21442c
    quad(root, mid, tip, pt(r * 0.48, h * 0.82, w), lit, 6)
    quad(root, mid, tip, pt(r * 0.48, h * 0.82, -w), shade, 6)
  }
  if (blooms) {
    const n = 2 + Math.floor(rand() * 3)
    for (let j = 0; j < n; j++) {
      const a = rand() * tau,
        d = (0.12 + rand() * 0.28) * scale,
        by = y + (0.34 + rand() * 0.28) * scale
      const tone = [0xc81d45, 0xe85a82, 0xf6d4c8][j % 3]
      oval(
        x + Math.cos(a) * d,
        by,
        z + Math.sin(a) * d,
        0.072 * scale,
        0.064 * scale,
        0.072 * scale,
        tone,
        cloth,
        6,
        3,
      )
    }
  }
}

// Slender multi-frond rooftop resort palm tree for the Pool Terrace planter.
function palmTree(k: Kit, x: number, y: number, z: number, h: number) {
  const { tube, quad, rand } = k
  const segs = 6
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs,
      t1 = (i + 1) / segs
    const bend = (t: number) => t * t * 0.22
    tube(
      x + bend((t0 + t1) / 2),
      y + (h * (t0 + t1)) / 2,
      z,
      0.095 - 0.03 * t0,
      h / segs + 0.02,
      0x5e3c29,
      6,
      8,
      0.095 - 0.03 * t1,
    )
  }
  const tx = x + 0.22,
    ty = y + h,
    tz = z
  for (let j = 0; j < 10; j++) {
    const a = (tau * j) / 10 + (j % 2) * 0.14,
      len = 0.88 + rand() * 0.32,
      arch = 0.28 + (j % 3) * 0.12
    const pt = (d: number, v: number, s = 0): XYZ => [
      tx + Math.cos(a) * d + Math.sin(a) * s,
      ty + v,
      tz + Math.sin(a) * d - Math.cos(a) * s,
    ]
    const r0 = pt(0, 0),
      m1 = pt(len * 0.45, arch),
      t2 = pt(len, -0.22 + arch * 0.3)
    const w = 0.16
    quad(r0, m1, t2, pt(len * 0.45, arch * 0.78, w), 0x3b7d48, 6)
    quad(r0, m1, t2, pt(len * 0.45, arch * 0.78, -w), 0x204d31, 6)
  }
}

// Sculpted tiered Art-Deco garden topiary tree on a wood trunk.
function topiary(k: Kit, x: number, y: number, z: number, h: number, tall = false) {
  const { tube, oval, box } = k
  box(x, y + 0.12, z, 0.52, 0.24, 0.52, ivory, 11)
  box(x, y + 0.25, z, 0.58, 0.05, 0.58, gold, metal)
  tube(x, y + h * 0.42, z, 0.055, h * 0.65, teak, 6, 7, 0.04)
  if (tall) {
    oval(x, y + h * 0.52, z, 0.42, 0.34, 0.42, 0x255134, cloth, 10, 5)
    oval(x, y + h * 0.82, z, 0.31, 0.26, 0.31, 0x33693e, cloth, 9, 5)
    oval(x, y + h * 1.04, z, 0.19, 0.18, 0.19, 0x437c46, cloth, 8, 4)
  } else {
    oval(x, y + h * 0.72, z, 0.46, 0.42, 0.46, 0x2b5a37, cloth, 10, 5)
    oval(x + 0.14, y + h * 0.78, z + 0.1, 0.22, 0.2, 0.22, 0x3f7543, cloth, 7, 4)
    oval(x - 0.14, y + h * 0.66, z - 0.12, 0.22, 0.2, 0.22, 0x21492f, cloth, 7, 4)
  }
}

function gardenBed(k: Kit, f: Fixture) {
  const { frame, box, tube, oval, halo, rand } = k
  const { x, z, w, d } = f,
    large = w > 6
  frame(x, U, z)
  // Raised masonry planter wall with fluted pilasters, gold plinth and wide stone coping.
  box(0, 0.41, 0, w - 0.08, 0.82, d - 0.08, stone, 11)
  for (const y of [0.1, 0.74]) box(0, y, 0, w - 0.02, 0.065, d - 0.02, gold, metal)
  const bays = Math.max(2, Math.round(w / 2.2))
  for (let i = 0; i <= bays; i++) {
    const u = -w / 2 + 0.12 + (i * (w - 0.24)) / bays
    for (const s of [-1, 1]) box(u, 0.42, s * (d / 2 - 0.04), 0.16, 0.72, 0.08, brass, metal)
  }
  // Recessed coping frame + soil interior.
  const rim = 0.24
  for (const s of [-1, 1]) {
    box(0, 0.87, s * (d / 2 - rim / 2), w + 0.04, 0.13, rim + 0.04, coping, 11)
    box(s * (w / 2 - rim / 2), 0.87, 0, rim + 0.04, 0.13, d - rim * 2 + 0.06, coping, 11)
  }
  box(0, 0.8, 0, w - rim * 2 + 0.04, 0.06, d - rim * 2 + 0.04, soil, 6)

  // Lush greenery: dense foliage clusters, flowering rose bushes and manicured topiaries.
  const innerW = w - rim * 2 - 0.55,
    innerD = d - rim * 2 - 0.55
  if (large) {
    // Central wrought-brass Art-Deco garden pergola trellis arch inside the bed footprint.
    for (const a of [-1, 1]) {
      for (const b of [-1, 1]) {
        box(a * 2.2, 2.05, b * (d / 2 - 0.34), 0.11, 2.45, 0.11, brass, metal)
        box(a * 2.2, 0.96, b * (d / 2 - 0.34), 0.2, 0.14, 0.2, gold, metal)
      }
      box(a * 2.2, 3.26, 0, 0.12, 0.12, d - 0.56, gold, metal)
      for (let j = 0; j < 4; j++) {
        const hy = 1.25 + j * 0.48
        box(a * 2.2, hy, 0, 0.04, 0.04, d - 0.64, brass, metal)
      }
    }
    for (let j = -3; j <= 3; j++) {
      const u = j * 0.72
      box(u, 3.34, 0, 0.09, 0.12, d - 0.48, gold, metal)
      if (j % 2 === 0) {
        box(u, 3.44, 0, 0.14, 0.08, d - 0.36, brass, metal)
        // Climbing rose vines along the trellis top.
        foliageCluster(k, u, 3.36, (j % 4 === 0 ? 1 : -1) * 0.45, 0.52, true, false)
      }
    }
    // Warm hanging pergola lantern at the arch center.
    tube(0, 3.12, 0, 0.018, 0.38, black, 11, 6)
    tube(0, 2.92, 0, 0.12, 0.06, gold, metal, 8)
    oval(0, 2.78, 0, 0.14, 0.18, 0.14, cream, lamp, 8, 5)
    tube(0, 2.6, 0, 0.09, 0.04, gold, metal, 8)
    halo(0, 2.76, 0, 3.4, 2.8, '#ffad4d')

    // Three sculpted topiaries flanking the trellis.
    topiary(k, -3.9, 0.83, 0, 1.65, true)
    topiary(k, 3.9, 0.83, 0, 1.65, true)
    topiary(k, 0, 0.83, 0, 1.25, false)
    for (let j = 0; j < 28; j++) {
      const u = (rand() - 0.5) * innerW,
        v = (rand() - 0.5) * innerD
      foliageCluster(k, u, 0.82, v, 0.76 + rand() * 0.38, j % 2 === 0, false)
    }
    // Low garden bollard uplights nestled in the bed.
    for (const u of [-2.9, 0, 2.9]) {
      tube(u, 1.02, d / 2 - 0.42, 0.045, 0.42, black, 11, 6)
      tube(u, 1.24, d / 2 - 0.42, 0.07, 0.09, cream, lamp, 6)
      tube(u, 1.3, d / 2 - 0.42, 0.1, 0.03, gold, metal, 6)
      halo(u, 1.25, d / 2 - 0.42, 1.6, 1.2, '#ffaa44')
    }
  } else {
    // Smaller inner planter: tropical palm centerpiece on Pool Terrace, rose topiary on Roof Garden.
    const poolSide = x > 0
    if (poolSide) {
      palmTree(k, 0.15, 0.82, -0.08, 1.55)
      for (let j = 0; j < 8; j++) {
        const u = (rand() - 0.5) * innerW,
          v = (rand() - 0.5) * innerD
        foliageCluster(k, u, 0.82, v, 0.74 + rand() * 0.26, j % 3 === 0, true)
      }
      // Small corner stone lantern.
      box(-0.95, 1.08, 0.65, 0.24, 0.46, 0.24, ivory, 11)
      box(-0.95, 1.36, 0.65, 0.2, 0.16, 0.2, cream, lamp)
      box(-0.95, 1.47, 0.65, 0.3, 0.06, 0.3, gold, metal)
      halo(-0.95, 1.38, 0.65, 1.7, 1.4, '#ffb255')
    } else {
      topiary(k, 0, 0.83, 0, 1.42, false)
      for (let j = 0; j < 12; j++) {
        const u = (rand() - 0.5) * innerW,
          v = (rand() - 0.5) * innerD
        foliageCluster(k, u, 0.82, v, 0.74 + rand() * 0.3, j % 2 === 0, false)
      }
    }
  }
  // Subtle scattered fallen rose petals on the coping & floor next to the Roof Garden beds.
  if (x < 0) {
    for (let j = 0; j < 12; j++) {
      const u = (rand() - 0.5) * (w - 0.8),
        edge = d / 2 + 0.16 + rand() * 0.55
      box(u, 0.015, edge, 0.09, 0.008, 0.07, j % 2 ? 0xc42048 : 0xe86c8e, cloth, rand() * tau)
    }
  }
}

function poolBasin(k: Kit, f: Fixture) {
  const { frame, box, tube, oval, halo, stamp } = k
  const { x, z, w, d } = f
  frame(x, U, z)
  // Exterior stone walls with fluted brass pilasters and teal mosaic accent band.
  box(0, 0.39, 0, w - 0.08, 0.78, d - 0.08, stone, 11)
  box(0, 0.68, 0, w - 0.04, 0.16, d - 0.04, teal, 11)
  for (const y of [0.09, 0.58, 0.77]) box(0, y, 0, w - 0.01, 0.055, d - 0.01, gold, metal)
  const bays = 6
  for (let i = 0; i <= bays; i++) {
    const u = -w / 2 + 0.12 + (i * (w - 0.24)) / bays
    for (const s of [-1, 1]) box(u, 0.39, s * (d / 2 - 0.04), 0.16, 0.7, 0.08, brass, metal)
  }
  // Overhanging travertine marble coping around all 4 sides.
  const rim = 0.34
  for (const s of [-1, 1]) {
    box(0, 0.87, s * (d / 2 - rim / 2), w + 0.08, 0.14, rim + 0.06, coping, 11)
    box(s * (w / 2 - rim / 2), 0.87, 0, rim + 0.06, 0.14, d - rim * 2 + 0.06, coping, 11)
  }
  // Inner recessed mosaic liner walls + submerged glowing LED strip under the lip.
  const iw = w - rim * 2,
    id = d - rim * 2
  box(0, 0.62, 0, iw, 0.06, id, 0x144e63, 11)
  for (const s of [-1, 1]) {
    box(0, 0.74, s * (id / 2 - 0.02), iw, 0.2, 0.04, 0x227c8e, 11)
    box(s * (iw / 2 - 0.02), 0.74, 0, 0.04, 0.2, id, 0x227c8e, 11)
    // Continuous underwater LED strip tucked cleanly beneath the coping overhang.
    for (let j = -3; j <= 3; j++) {
      box(j * 1.35, 0.81, s * (id / 2 - 0.04), 1.05, 0.042, 0.042, mint, 20)
    }
  }
  // Recessed animated caustic pool water surface.
  box(0, 0.79, 0, iw - 0.04, 0.04, id - 0.04, 0x49c9e4, 22)
  for (const u of [-3.4, 0, 3.4]) halo(u, 1.02, 0.35, 4.2, 1.9, '#3fc8ff')

  // Curved brass/chrome pool ladder anchored into the south coping near west end.
  const lx = -3.6,
    lz = d / 2 - 0.24
  for (const a of [-0.24, 0.24]) {
    tube(lx + a, 1.22, lz, 0.026, 0.68, steel, metal, 8)
    tube(lx + a, 1.12, lz - 0.34, 0.026, 0.82, steel, metal, 8)
    box(lx + a, 1.56, lz - 0.17, 0.052, 0.052, 0.38, steel, metal)
    tube(lx + a, 0.95, lz, 0.055, 0.04, gold, metal, 8)
  }
  for (const ry of [0.76, 1.02]) box(lx, ry, lz - 0.34, 0.46, 0.038, 0.07, brass, metal)

  // Corner brass pool lanterns on the far corners (east end) + subtle water splash on coping/floor.
  for (const s of [-1, 1]) {
    const cx = w / 2 - 0.2,
      cz = s * (d / 2 - 0.2)
    box(cx, 1.06, cz, 0.24, 0.24, 0.24, brass, metal)
    oval(cx, 1.24, cz, 0.11, 0.13, 0.11, cream, lamp, 7, 4)
    box(cx, 1.38, cz, 0.26, 0.04, 0.26, gold, metal)
    halo(cx, 1.25, cz, 1.8, 1.5, '#ffba62')
  }
  // Outbreak detail: wet dark splash & folded resort towel left on coping.
  box(2.4, 0.96, d / 2 - 0.18, 0.78, 0.045, 0.34, ivory, cloth, 0.12)
  box(2.4, 0.986, d / 2 - 0.18, 0.78, 0.012, 0.09, 0x278899, cloth, 0.12)
  stamp(Ink.Spill, -3.4, 0.014, d / 2 + 0.65, 1.2, 0.85, 0.4, true)
}

function outdoorChair(k: Kit, u: number, v: number, angle: number, fabric: number) {
  const { box, tube, oval } = k
  const s = Math.sin(angle),
    c = Math.cos(angle)
  for (const i of [-1, 1])
    for (const j of [-1, 1]) {
      box(
        u + i * c * 0.22 + j * s * 0.2,
        0.23,
        v - i * s * 0.22 + j * c * 0.2,
        0.042,
        0.46,
        0.042,
        black,
        11,
        angle,
      )
    }
  tube(u, 0.46, v, 0.31, 0.055, brass, metal, 10)
  tube(u, 0.51, v, 0.29, 0.075, fabric, cloth, 10)
  const bx = u + s * 0.28,
    bz = v + c * 0.28
  for (const a of [-1, 1])
    box(bx + a * c * 0.2, 0.74, bz - a * s * 0.2, 0.038, 0.48, 0.038, black, 11, angle)
  oval(bx, 0.96, bz, 0.31, 0.26, 0.065, brass, metal, 8, 4, angle)
  oval(bx, 0.96, bz, 0.26, 0.22, 0.085, fabric, cloth, 8, 4, angle)
}

function parasol(k: Kit, x: number, y: number, z: number, accent: number) {
  const { tube, quad, oval } = k
  tube(x, y + 1.45, z, 0.042, 2.9, brass, metal, 10)
  tube(x, y + 2.94, z, 0.08, 0.12, gold, metal, 8, 0.03)
  const ribs = 10,
    r = 1.52,
    topY = y + 2.92,
    rimY = y + 2.54
  for (let j = 0; j < ribs; j++) {
    const a = (tau * j) / ribs,
      b = (tau * (j + 1)) / ribs
    const ax = x + Math.cos(a) * r,
      az = z + Math.sin(a) * r
    const bx = x + Math.cos(b) * r,
      bz = z + Math.sin(b) * r
    const tone = j % 2 ? accent : ivory
    quad([x, topY, z], [ax, rimY, az], [bx, rimY, bz], [x, topY, z], tone, cloth)
    // Scalloped hanging valance along each edge.
    quad([ax, rimY, az], [bx, rimY, bz], [bx, rimY - 0.14, bz], [ax, rimY - 0.14, az], tone, cloth)
  }
  // Warm under-canopy accent bulb.
  oval(x, topY - 0.32, z, 0.09, 0.09, 0.09, cream, lamp, 7, 4)
}

function terraceSeating(k: Kit, f: Fixture) {
  const { frame, tube, box, ring, oval, halo, stamp, rand } = k
  const poolSide = f.x > 0,
    outer = Math.abs(f.x) > 35
  const fabric = poolSide ? teal : wine
  frame(f.x, U, f.z)

  if (outer && poolSide) {
    // Poolside umbrella cabana with twin teak sun loungers & brass side table.
    parasol(k, 0, 0, 0, teal)
    halo(0, 2.55, 0, 2.8, 2.2, '#ffbd6a')
    for (const a of [-1, 1]) {
      const lx = a * 0.62
      box(lx, 0.32, 0, 0.64, 0.1, 1.72, teak, 6)
      for (const b of [-1, 1])
        for (const c of [-1, 1]) box(lx + b * 0.24, 0.15, c * 0.68, 0.05, 0.3, 0.05, black, 11)
      // Padded cream resort cushion + raised backrest + rolled pillow.
      box(lx, 0.41, 0.18, 0.58, 0.09, 1.22, ivory, cloth)
      box(lx, 0.58, -0.56, 0.58, 0.09, 0.56, ivory, cloth, 0, 0.48)
      tube(lx, 0.72, -0.72, 0.08, 0.5, teal, cloth, 8)
    }
    // Small brass cocktail table between the loungers.
    tube(0, 0.26, 0, 0.04, 0.52, brass, metal, 8)
    tube(0, 0.52, 0, 0.28, 0.04, ivory, 11, 12)
    tube(0, 0.55, 0, 0.3, 0.025, gold, metal, 12)
    tube(0.08, 0.64, 0.05, 0.045, 0.16, 0x64d6d6, 11, 7, 0.06)
    return
  }

  // Elegant circular wrought-brass & ivory-marble terrace bistro table.
  tube(0, 0.07, 0, 0.44, 0.12, black, 11, 12, 0.22)
  tube(0, 0.42, 0, 0.075, 0.68, brass, metal, 10)
  tube(0, 0.78, 0, 0.76, 0.07, gold, metal, 18)
  tube(0, 0.82, 0, 0.72, 0.045, ivory, 11, 18)
  ring(0, 0.848, 0, 0.64, 0.025, brass, metal, 24)

  if (outer) {
    parasol(k, 0, 0, 0, wine)
    halo(0, 2.55, 0, 2.8, 2.2, '#ffad58')
  } else {
    // Warm brass table lantern at center of bistro table.
    tube(0, 0.91, 0, 0.09, 0.12, brass, metal, 8)
    oval(0, 1.03, 0, 0.095, 0.12, 0.095, cream, lamp, 8, 4)
    tube(0, 1.15, 0, 0.11, 0.04, gold, metal, 8, 0.04)
    halo(0, 1.04, 0, 2.2, 1.8, '#ffaa48')
  }
  // Drinks, wine glass & outbreak detail (dropped cards/tickets on tabletop).
  tube(0.34, 0.92, 0.14, 0.04, 0.14, 0x85c9b8, 11, 7, 0.055)
  tube(-0.28, 0.89, -0.18, 0.045, 0.11, wine, 11, 7, 0.055)
  // Tipped-over cocktail glass on one table for subtle abandoned feel.
  box(-0.36, 0.87, 0.24, 0.14, 0.05, 0.05, 0x8ab8b2, 11, 0.6)
  stamp(rand() < 0.5 ? Ink.Ace : Ink.Queen, 0.22, 0.852, -0.26, 0.12, 0.17, rand() * tau, true)
  if (rand() > 0.4) stamp(Ink.Admit, -0.16, 0.852, 0.32, 0.19, 0.12, -0.35, true)

  for (let i = 0; i < 3; i++) {
    const a = (i * tau) / 3 + (outer ? 0.52 : 0.18)
    outdoorChair(k, Math.sin(a) * 0.96, Math.cos(a) * 0.96, a, fabric)
  }
}

function terraceBench(k: Kit, f: Fixture) {
  const { frame, box, tube, oval } = k
  const poolSide = f.x > 0,
    fabric = poolSide ? teal : wine
  frame(f.x, U, f.z)
  // Sleek teak & brass Art-Deco parapet bench facing north into the terrace.
  box(0, 0.38, 0, f.w - 0.9, 0.1, 0.62, teak, 6)
  box(0, 0.46, 0, f.w - 0.96, 0.1, 0.56, fabric, cloth)
  box(0, 0.78, 0.28, f.w - 0.9, 0.52, 0.1, teak, 6)
  box(0, 0.78, 0.22, f.w - 0.98, 0.42, 0.08, fabric, cloth)
  for (const a of [-1, 1]) {
    box(a * (f.w / 2 - 0.48), 0.44, 0, 0.1, 0.58, 0.68, black, 11)
    box(a * (f.w / 2 - 0.48), 0.74, 0, 0.12, 0.05, 0.72, gold, metal)
    // Flanking miniature stone planter urns within the bench footprint.
    const ux = a * (f.w / 2 - 0.22)
    tube(ux, 0.24, 0, 0.2, 0.48, ivory, 11, 8, 0.15)
    tube(ux, 0.49, 0, 0.22, 0.05, gold, metal, 8)
    oval(ux, 0.66, 0, 0.2, 0.2, 0.2, 0x2e6138, cloth, 7, 4)
  }
}

// Continuous exterior architecture around Prize Pavilion, corridors, side wings
// and under-parapet aprons so no floating service tunnel or raw void shows.
function terraceExterior(k: Kit) {
  const { frame, box, tube, oval, halo } = k

  // 1. Prize Pavilion back & side exterior enclosure + stepped Art-Deco crown.
  // Wraps strictly outside the south breach window recess (x:2.4..5.6, z:39.5..45.8, y:5.8..9.3).
  frame(0, U, 0)
  // Back exterior facade at z = 46.3 (behind all 3 floor south recesses) down into podium.
  box(0, -6.0, 46.3, 23.6, 24.8, 0.42, 0x35141e, 8)
  for (const y of [-6.0, 0.2, 5.9, 6.3]) box(0, y, 46.48, 23.8, 0.18, 0.34, gold, metal)
  // Flanking side facades of the south service penthouse (strictly outside x = ±11.5).
  for (const a of [-1, 1]) {
    box(a * 11.7, -6.0, 41.0, 0.42, 24.8, 10.8, 0x35141e, 8)
    for (const y of [0.2, 5.9, 6.3]) box(a * 11.86, y, 41.0, 0.32, 0.18, 11.0, gold, metal)
    // Fluted ivory-and-gold exterior pilasters & warm illuminated facade windows.
    for (const z of [36.8, 40.8, 44.8]) {
      box(a * 11.86, 3.1, z, 0.28, 6.2, 0.36, ivory, 11)
      box(a * 11.98, 5.95, z, 0.34, 0.22, 0.46, gold, metal)
    }
    for (const z of [38.8, 42.8]) {
      box(a * 11.92, 3.1, z, 0.08, 3.2, 1.65, 0x64222c, 29)
      box(a * 11.96, 3.1, z, 0.06, 3.36, 1.8, gold, metal)
    }
  }
  // Continuous roof cap over Prize Pavilion & south service penthouse (local y >= 6.02).
  box(0, 6.22, 33.4, 23.8, 0.46, 26.2, slate, 11)
  for (const y of [6.04, 6.44]) box(0, y, 33.4, 24.1, 0.12, 26.5, gold, metal)
  // Stepped Art-Deco penthouse skylight crown atop Prize Pavilion.
  box(0, 7.25, 31.5, 14.6, 1.65, 16.4, 0x2f1521, 11)
  for (const a of [-1, 1]) {
    box(a * 7.38, 7.25, 31.5, 0.14, 1.0, 12.2, 0x854438, 29)
    box(0, 7.25, 31.5 + a * 8.26, 10.4, 1.0, 0.14, 0x854438, 29)
  }
  box(0, 8.14, 31.5, 15.0, 0.16, 16.8, gold, metal)
  box(0, 8.76, 31.5, 8.4, 1.12, 9.8, slate, 11)
  box(0, 9.38, 31.5, 8.7, 0.14, 10.1, gold, metal)
  tube(0, 10.75, 31.5, 0.09, 2.7, brass, metal, 8, 0.03)
  oval(0, 12.15, 31.5, 0.16, 0.16, 0.16, 0xff5568, lamp, 7, 4)

  // 2. Symmetric terrace perimeter roofs, corridor caps, corner piers & under-parapet skirts.
  for (const a of [-1, 1]) {
    frame(0, U, 0)
    // Roof over Prize Pavilion connecting corridor + inner courtyard (strictly |x| <= 23.5, z >= 20.3).
    box(a * 17.5, 6.22, 27.8, 12.2, 0.44, 15.2, slate, 11)
    box(a * 17.5, 6.04, 27.8, 12.35, 0.12, 15.35, gold, metal)
    // Exterior cornice fascia along the corridor south wall (local y = -0.04..6.42, above Floor 0).
    box(a * 19.1, 3.15, 35.24, 15.2, 6.35, 0.26, 0x3c1621, 8)
    for (const y of [0.08, 5.96, 6.36]) box(a * 19.1, y, 35.34, 15.4, 0.14, 0.28, gold, metal)

    // Finished Art-Deco corner pier where the corridor diagonal wall meets the south railing at (a*28.5, 37).
    box(a * 28.5, 3.12, 37.0, 0.62, 6.28, 0.62, ivory, 11)
    for (const y of [0.16, 1.16, 5.48, 6.12]) box(a * 28.5, y, 37.0, 0.76, 0.22, 0.76, gold, metal)
    oval(a * 28.5, 6.44, 37.0, 0.22, 0.26, 0.22, cream, lamp, 8, 5)
    halo(a * 28.5, 6.44, 37.0, 2.4, 2.4, '#ffad4a')
    // Top gold cornice along the diagonal wall (a*28.5, 37) -> (a*26.5, 35).
    frame(a * 27.5, U, 36.0, (-a * Math.PI) / 4)
    box(0, 6.18, 0, 3.1, 0.32, 0.48, gold, metal)
    box(0, 3.15, 0.22, 2.9, 6.2, 0.2, 0x3c1621, 8)

    // Roof cap behind the north terrace walls (strictly |x|<=41.5 and z<=14.9 — zero overhang!).
    frame(0, U, 0)
    box(a * 32.5, 6.22, 6.2, 18.0, 0.44, 17.4, slate, 11)
    box(a * 32.5, 6.04, 14.88, 18.1, 0.14, 0.32, gold, metal)
    // Inner diagonal wall cornice (a*23.5, 20) -> (a*28.5, 15).
    frame(a * 26.0, U, 17.5, (a * Math.PI) / 4)
    box(0, 6.16, 0, 7.2, 0.3, 0.46, gold, metal)

    // Exterior side-wing cladding enclosing the Mirror Maze / Dressing Room breach windows at (a*47, -6).
    // Hollow wrap outside |x| = 47..53.5, z = -10.5..2.0, local y = -0.25..6.35 (above Floor 0's (a*48.5, 5) recess).
    frame(0, U, 0)
    box(a * 53.6, 3.05, -4.2, 0.36, 6.6, 12.8, 0x35141e, 8)
    box(a * 50.4, 3.05, 2.1, 6.6, 6.6, 0.36, 0x35141e, 8)
    box(a * 50.4, 3.05, -10.5, 6.6, 6.6, 0.36, 0x35141e, 8)
    box(a * 50.4, 6.22, -4.2, 6.8, 0.42, 12.8, slate, 11)
    for (const y of [-0.1, 5.96, 6.36]) {
      box(a * 53.72, y, -4.2, 0.28, 0.16, 13.0, gold, metal)
      box(a * 50.4, y, 2.22, 6.8, 0.16, 0.28, gold, metal)
    }
    // Decorative Art-Deco pilasters & warm bay window on the south-facing side-wing facade.
    for (const px of [48.2, 52.6]) box(a * px, 3.05, 2.26, 0.32, 6.1, 0.22, ivory, 11)
    box(a * 50.4, 3.15, 2.28, 2.1, 3.1, 0.08, 0x6a2430, 29)
    box(a * 50.4, 3.15, 2.3, 2.24, 3.26, 0.06, gold, metal)

    // Under-parapet stone fascia belt + stepped lower roof deck sitting strictly OUTSIDE
    // all Floor 0 & Floor B rooms/art and ABOVE Floor 0 window recesses (max y = 3.35 -> local -2.65).
    const edges: [number, number, number, number, boolean][] = [
      [a * 41.5, 15, a * 46.5, 20, true],
      [a * 46.5, 20, a * 46.5, 32, false],
      [a * 46.5, 32, a * 41.5, 37, false],
      [a * 41.5, 37, a * 28.5, 37, false],
    ]
    for (const [x0, z0, x1, z1, shallow] of edges) {
      const dx = x1 - x0,
        dz = z1 - z0,
        len = Math.hypot(dx, dz)
      // Compute outward normal away from terrace center (a*35, 26).
      let nx = -dz / len,
        nz = dx / len
      if (nx * ((x0 + x1) / 2 - a * 35) + nz * ((z0 + z1) / 2 - 26) < 0) {
        nx = -nx
        nz = -nz
      }
      frame((x0 + x1) / 2 + nx * 0.22, U, (z0 + z1) / 2 + nz * 0.22, Math.atan2(dx, dz))
      const drop = shallow ? 0.52 : 1.52
      box(0, -drop / 2 + 0.04, 0, 0.38, drop, len + 0.34, 0x2e1722, 11)
      for (const y of [-0.04, -drop + 0.1]) box(0, y, 0, 0.46, 0.12, len + 0.42, gold, metal)
    }

    // Stepped lower casino podium roof & deep exterior tower drop (batched into sky cell).
    // Strictly outside Floor 0 (|x|<=45.5 for z>=16, |x|<=48.5 for z<16) and Floor B (|x|<=46.5).
    frame(0, U, 0, 0, false, true)
    // South lower roof apron behind south railing (z: 37.25..46.3, |x|: 11.7..47.4).
    box(a * 29.5, -1.85, 41.8, 35.8, 0.75, 9.1, slate, 11)
    box(a * 29.5, -1.45, 46.25, 36.0, 0.24, 0.34, gold, metal)
    box(a * 29.5, -13.0, 46.3, 36.0, 22.0, 0.42, 0x231724, 24)
    // West/East lower podium skirt along terraces (|x|: 46.85..54.8, z: 16.5..46.3).
    box(a * 50.85, -1.85, 31.4, 7.95, 0.75, 29.8, slate, 11)
    // North-flank podium shelf strictly outside Floor 0's |x| = 48.5 wall (|x|: 48.8..54.8, z: -12..16.6).
    box(a * 51.8, -1.85, 2.3, 6.0, 0.75, 28.6, slate, 11)
    box(a * 54.7, -1.45, 17.2, 0.34, 0.24, 58.7, gold, metal)
    box(a * 54.8, -13.0, 17.2, 0.42, 22.0, 58.6, 0x231724, 24)
  }
}

// Multi-layer Art-Deco illuminated city skyline, all merged into 1 single sky batch
// so there are zero culling gaps from either terrace and minimal draw calls.
function citySkyline(k: Kit) {
  const { frame, box, tube, text, halo, rand } = k
  const accents = [0xffbe6b, 0xff82a8, 0x64dfff, 0xffd78c, 0xf29cb8]
  const signs = [
    ['TETRA PLAZA', 0xffd888, 0x241022],
    ['777 HOTEL', 0xff92be, 0x211022],
    ['GRAND ROYAL', 0xffd27a, 0x1d1226],
    ['STARLIGHT', 0x7aeaff, 0x141d30],
    ['VELVET CLUB', 0xff8ec2, 0x271022],
    ['GOLD CROWN', 0xffe094, 0x24161e],
  ] as const

  // Continuous deep urban night-city base layer beneath the towers (eliminates horizon void).
  frame(0, U, 0, 0, false, true)
  box(0, -22.5, 58, 250, 1.2, 175, 0x140d1d, 11)
  // Warm illuminated street avenues glowing far below the skyline canyon.
  for (const z of [50, 74, 98]) box(0, -21.7, z, 210, 0.12, 1.8, 0x422436, 11)
  for (const x of [-66, -44, 44, 66]) box(x, -21.7, 54, 1.8, 0.12, 130, 0x422436, 11)

  // Helper to construct a stepped Art-Deco skyscraper with base podium,
  // mid shaft, setback upper tier, illuminated crown, spire & optional neon sign.
  function tower(
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    accent: number,
    tier: number,
    signIdx?: number,
    signYaw?: number,
  ) {
    frame(x, U, z, 0, false, true)
    const baseY = -22
    const totalH = h - baseY
    // Lower broad podium + main curtain-wall shaft.
    box(0, baseY + totalH * 0.5, 0, w, totalH, d, accent, 24)
    // Architectural mid setback crown.
    const h2 = tier >= 1 ? 3.2 + rand() * 4.5 : 0
    if (h2 > 0) {
      const w2 = w * 0.72,
        d2 = d * 0.72
      box(0, h + h2 / 2, 0, w2, h2, d2, accent, 24)
      box(0, h + 0.12, 0, w + 0.22, 0.22, d + 0.22, 0x32243a, 11)
      // Illuminated crown trim band around the setback parapet.
      box(0, h + 0.28, 0, w2 + 0.18, 0.14, d2 + 0.18, accent, lamp)
      // Upper penthouse crown tier on hero skyscrapers.
      if (tier >= 2) {
        const h3 = 2.4 + rand() * 3.2,
          w3 = w2 * 0.62,
          d3 = d2 * 0.62
        box(0, h + h2 + h3 / 2, 0, w3, h3, d3, accent, 24)
        box(0, h + h2 + 0.18, 0, w2 + 0.16, 0.16, d2 + 0.16, accent, lamp)
        // Art-Deco spire + red aviation beacon.
        const sp = 3.4 + rand() * 4.2
        tube(0, h + h2 + h3 + sp / 2, 0, 0.22, sp, steel, metal, 8, 0.04)
        box(0, h + h2 + h3 + sp + 0.12, 0, 0.22, 0.22, 0.22, 0xff3048, lamp)
      } else {
        box(0, h + h2 + 0.14, 0, w2 + 0.14, 0.18, d2 + 0.14, 0x2a1f34, 11)
        if (rand() < 0.55) {
          tube(0, h + h2 + 1.6, 0, 0.11, 3.2, steel, metal, 6, 0.04)
          box(0, h + h2 + 3.28, 0, 0.18, 0.18, 0.18, 0xff3048, lamp)
        }
      }
    } else {
      box(0, h + 0.12, 0, w + 0.18, 0.22, d + 0.18, 0x2a1f34, 11)
    }
    // Optional illuminated rooftop hotel/casino neon sign facing the terrace.
    if (signIdx !== undefined && signYaw !== undefined) {
      const [label, tint, bg] = signs[signIdx % signs.length]
      const sy = h + h2 + 1.15
      const sw = Math.min(w * 0.88, 7.4),
        sh = sw * 0.21
      frame(x, U, z, signYaw, false, true)
      const sz = Math.max(w, d) * 0.34 + 0.2
      box(0, sy, sz - 0.14, sw + 0.32, sh + 0.32, 0.22, black, 11)
      box(0, sy + sh / 2 + 0.14, sz - 0.06, sw + 0.38, 0.09, 0.18, tint, lamp)
      box(0, sy - sh / 2 - 0.14, sz - 0.06, sw + 0.38, 0.09, 0.18, tint, lamp)
      text(label, 0, sy, sz, sw, sh, tint, bg)
      halo(0, sy, sz + 0.25, sw * 1.2, sh * 2.4, '#' + tint.toString(16).padStart(6, '0'))
    }
  }

  // Layer 1: Near & mid-range landmark skyline framing West, South, East & North-flanks.
  // Keep an intentional skyline valley in the East-Southeast moon corridor (dx>0, dz≈0.31*dx)
  // so the bright moon stays dramatically framed from Pool Terrace & Roof Garden.
  const near: [number, number, number, number, number, number, number?, number?][] = [
    // West skyline (seen from Roof Garden looking W/SW/NW)
    [-66, 2, 9, 8, 14, 1],
    [-64, 12, 8.5, 8.5, 18, 2, 0, Math.PI / 2],
    [-65, 24, 9.5, 9, 13, 1],
    [-63, 34, 8.5, 8.5, 16.5, 2, 1, Math.PI / 2],
    [-62, 46, 10, 9, 15, 2],
    [-54, 54, 9, 8.5, 17, 2, 4, Math.PI],
    // South skyline (continuous across Roof Garden, Prize Pavilion & Pool Terrace)
    [-42, 56, 9.5, 8.5, 13, 1],
    [-31, 55, 9, 8.5, 20, 2, 2, Math.PI],
    [-19, 58, 10, 9, 16, 1],
    [-7, 59, 10.5, 9.5, 22, 2],
    [6, 58, 10, 9, 17, 1],
    [19, 57, 9.5, 8.5, 21, 2, 5, Math.PI],
    [31, 56, 9, 8.5, 14, 1],
    [43, 54, 9.5, 9, 19, 2, 3, Math.PI],
    [55, 51, 9, 8.5, 15, 1],
    // East skyline (seen from Pool Terrace looking E/SE/NE — moon notch around z=34..42!)
    [64, 43, 8.5, 8.5, 9, 0],
    [66, 33, 8.5, 8, 8.5, 0],
    [65, 21, 9.5, 9, 20, 2, 0, -Math.PI / 2],
    [66, 10, 9, 8.5, 15, 1],
    [67, -2, 9.5, 8.5, 17, 2],
  ]
  near.forEach(([x, z, w, d, h, tier, signIdx, signYaw], i) => {
    tower(x, z, w, d, h, accents[i % accents.length], tier, signIdx, signYaw)
  })

  // Layer 2: Distant tall skyline ring (depth & horizon closure behind Layer 1).
  const far: [number, number, number, number, number, number][] = [
    // Far West
    [-86, -6, 13, 12, 26, 2],
    [-88, 10, 14, 12, 31, 2],
    [-85, 26, 13, 12, 24, 1],
    [-86, 42, 14, 13, 33, 2],
    [-80, 58, 15, 13, 27, 2],
    [-68, 72, 14, 13, 29, 2],
    // Far South
    [-52, 78, 15, 13, 26, 1],
    [-36, 80, 14, 13, 34, 2],
    [-18, 82, 16, 14, 29, 2],
    [0, 84, 16, 14, 36, 2],
    [18, 81, 15, 13, 28, 1],
    [36, 79, 15, 13, 33, 2],
    [54, 75, 14, 13, 26, 2],
    [72, 66, 14, 13, 24, 1],
    // Far East (low valley near z=38..48 to keep moon clear, tall hero towers flanking!)
    [84, 54, 13, 12, 18, 1],
    [88, 40, 14, 12, 15, 0],
    [88, 26, 13, 12, 27, 2],
    [85, 10, 14, 13, 32, 2],
    [86, -8, 14, 12, 26, 1],
  ]
  far.forEach(([x, z, w, d, h, tier], i) => {
    tower(x, z, w, d, h, accents[(i + 2) % accents.length], tier)
  })

  // Layer 3: Low foreground infill roofs between Layer 1 and the casino podium so no gaps appear below railings.
  const low: [number, number, number, number, number][] = [
    [-58, 18, 7, 8, 2],
    [-58, 40, 8, 8, 3],
    [-48, 49, 8, 7, 2],
    [-25, 49, 9, 7, 1],
    [25, 49, 9, 7, 2],
    [48, 48, 8, 7, 3],
    [59, 27, 7, 8, 2],
    [59, 15, 7, 8, 3],
  ]
  low.forEach(([x, z, w, d, h], i) => {
    tower(x, z, w, d, h, accents[(i + 1) % accents.length], 0)
  })
}

// Terrace promenade paving inlays, integrated festoon lighting network & subtle outbreak wear.
function terraceFinishing(k: Kit) {
  const { frame, box, tube, stamp, rand } = k
  for (const a of [-1, 1]) {
    frame(0, U, 0)
    // Seamless T-shaped promenade paving inlay with unbroken outer gold border (no crossing seams!).
    // North-south leg: |x| = 30.05..32.95, z = 15.2..30.4
    box(a * 31.5, 0.011, 22.8, 2.9, 0.016, 15.2, 0x49353c, 11)
    for (const s of [-1, 1]) box(a * 31.5 + s * 1.48, 0.016, 22.8, 0.055, 0.012, 15.2, gold, metal)
    box(a * 31.5, 0.016, 15.2, 0.9 * 3.3, 0.012, 0.055, gold, metal)
    // Cross plaza band: |x| = 22.7..36.9, z = 30.4..33.2
    box(a * 29.8, 0.011, 31.8, 14.2, 0.016, 2.8, 0x49353c, 11)
    box(a * 29.8, 0.016, 33.22, 14.2, 0.012, 0.055, gold, metal)
    // Split north border of cross band cleanly around the north-south promenade mouth (|x| = 30.05..32.95).
    box(a * 26.38, 0.016, 30.38, 7.35, 0.012, 0.055, gold, metal)
    box(a * 34.92, 0.016, 30.38, 3.95, 0.012, 0.055, gold, metal)
    box(a * 36.92, 0.016, 31.8, 0.055, 0.012, 2.88, gold, metal)

    // Integrated festoon lamp standards — ONLY on masonry coping corners and perimeter railings (zero path poles!).
    const pPlanterInner: XYZ = [a * 29.32, 4.05, 22.24]
    const pPoolInner: XYZ = [a * 33.68, 4.05, 22.24]
    const pRailNorth: XYZ = [a * 46.35, 4.1, 20.25]
    const pRailSouth: XYZ = [a * 46.35, 4.1, 31.85]
    const pRailEdge: XYZ = [a * 35.0, 4.1, 36.88]
    const pWallNorth: XYZ = [a * 23.62, 4.15, 21.2]
    const pWallSouth: XYZ = [a * 23.62, 4.15, 28.8]
    const pWallCorner: XYZ = [a * 28.45, 4.15, 36.85]

    // Posts integrated cleanly onto the planter/pool stone coping (starts at y = 0.92).
    lampStandard(k, pPlanterInner[0], 0.92, pPlanterInner[2], pPlanterInner[1])
    lampStandard(k, pPoolInner[0], 0.92, pPoolInner[2], pPoolInner[1])
    // Posts bolted directly onto the balustrade railing line (starts at y = 0.96).
    lampStandard(k, pRailNorth[0], 0.96, pRailNorth[2], pRailNorth[1])
    lampStandard(k, pRailSouth[0], 0.96, pRailSouth[2], pRailSouth[1])
    lampStandard(k, pRailEdge[0], 0.96, pRailEdge[2], pRailEdge[1])
    // Brass wall brackets for wall-mounted string anchors.
    for (const p of [pWallNorth, pWallSouth, pWallCorner]) {
      box(p[0], p[1], p[2], 0.26, 0.16, 0.26, brass, metal)
    }

    // Criss-crossing festoon strands with real drop cords & sockets.
    stringLight(k, pWallNorth, pPlanterInner, 0.32, 7)
    stringLight(k, pPlanterInner, pPoolInner, 0.26, 6)
    stringLight(k, pPoolInner, pRailNorth, 0.72, 14)
    stringLight(k, pWallSouth, pPoolInner, 0.68, 12)
    stringLight(k, pPoolInner, pRailSouth, 0.82, 15)
    stringLight(k, pWallSouth, pRailEdge, 0.76, 14)
    stringLight(k, pWallCorner, pRailEdge, 0.42, 8)
    stringLight(k, pRailEdge, pRailSouth, 0.74, 13)

    // Localized outbreak wear: broken wooden splinters & scuff near the breach window at (a*23.5, 27).
    frame(a * 23.5, U, 27, a > 0 ? Math.PI / 2 : -Math.PI / 2)
    for (let j = 0; j < 7; j++) {
      const u = (rand() - 0.5) * 2.1,
        v = 0.35 + rand() * 1.35,
        len = 0.26 + rand() * 0.34
      box(u, 0.018, v, len, 0.022, 0.055, j % 2 ? 0x9e643a : 0x6e4429, 6, rand() * tau)
    }
    stamp(Ink.Warning, a * 0.95, 0.015, 1.25, 0.42, 0.52, rand() * 0.7 - 0.35, true)
    // Scattered playing cards & admission tickets along the terrace walkway.
    frame(a * 31.5, U, 28.2)
    for (let j = 0; j < 6; j++) {
      stamp(
        j % 3 === 0 ? Ink.Admit : j % 2 ? Ink.Ace : Ink.Queen,
        (rand() - 0.5) * 4.2,
        0.018 + j * 0.0006,
        (rand() - 0.5) * 3.4,
        j % 3 === 0 ? 0.24 : 0.13,
        j % 3 === 0 ? 0.14 : 0.18,
        rand() * tau,
        true,
      )
    }
  }
}

export function terraces(k: Kit) {
  for (const f of fittings) {
    if (f.deck !== U) continue
    if (f.style === 'hedge') gardenBed(k, f)
    if (f.style === 'pool') poolBasin(k, f)
    if (f.style === 'terrace') terraceSeating(k, f)
    if (f.style === 'terraceBench') terraceBench(k, f)
  }
  terraceExterior(k)
  terraceFinishing(k)
  citySkyline(k)
}
