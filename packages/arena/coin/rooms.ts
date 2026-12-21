import { B, type Fixture } from '../../simulation/coin'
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
import { pottedPalm } from './venues'

const oak = 0x5e2c22,
  slate = 0x2c343e,
  iron = 0x232c35,
  rust = 0x8e3f24,
  amber = 0xe6a132,
  emerald = 0x16523b,
  copper = 0xb86434,
  navy = 0x243142

// Genuinely round 3D wheel oriented along the X-axis (axle along X, rolling along Z).
function wheel(
  k: Kit,
  x: number,
  y: number,
  z: number,
  r: number,
  w: number,
  rimCol = steel,
  hubCol = gold,
  n = 16,
) {
  const { quad } = k
  const hw = w / 2,
    ri = r * 0.6,
    rh = r * 0.24
  for (let j = 0; j < n; j++) {
    const a0 = (tau * j) / n,
      a1 = (tau * (j + 1)) / n
    const c0 = Math.cos(a0),
      s0 = Math.sin(a0),
      c1 = Math.cos(a1),
      s1 = Math.sin(a1)
    // Outer rubber tire tread.
    quad(
      [x - hw, y + r * s0, z + r * c0],
      [x + hw, y + r * s0, z + r * c0],
      [x + hw, y + r * s1, z + r * c1],
      [x - hw, y + r * s1, z + r * c1],
      0x181a20,
      11,
    )
    for (const f of [-1, 1]) {
      const fx = x + f * hw,
        inX = x + f * (hw - 0.045)
      // Tire sidewall ring.
      quad(
        [fx, y + r * s0, z + r * c0],
        [fx, y + r * s1, z + r * c1],
        [fx, y + ri * s1, z + ri * c1],
        [fx, y + ri * s0, z + ri * c0],
        0x22252d,
        11,
      )
      // Recessed alloy rim barrel & metallic dish face.
      quad(
        [fx, y + ri * s0, z + ri * c0],
        [inX, y + ri * s0, z + ri * c0],
        [inX, y + ri * s1, z + ri * c1],
        [fx, y + ri * s1, z + ri * c1],
        rimCol,
        metal,
      )
      quad(
        [inX, y + ri * s0, z + ri * c0],
        [inX, y + ri * s1, z + ri * c1],
        [inX, y + rh * s1, z + rh * c1],
        [inX, y + rh * s0, z + rh * c0],
        j % 2 ? 0x2b323d : rimCol,
        metal,
      )
      // Center hub cap.
      quad(
        [fx - f * 0.015, y, z],
        [fx - f * 0.015, y + rh * s0, z + rh * c0],
        [fx - f * 0.015, y + rh * s1, z + rh * c1],
        [fx - f * 0.015, y, z],
        hubCol,
        metal,
      )
    }
  }
}

function bollard(k: Kit, x: number, y: number, z: number, h = 0.92) {
  const { tube, oval } = k
  tube(x, y + h / 2, z, 0.095, h, amber, metal, 10)
  tube(x, y + h * 0.72, z, 0.1, 0.16, black, 11, 10)
  tube(x, y + 0.05, z, 0.14, 0.1, iron, 11, 10)
  oval(x, y + h, z, 0.095, 0.05, 0.095, amber, metal, 8, 4)
}

function cone(k: Kit, x: number, y: number, z: number, tipped = false) {
  const { box, tube } = k
  if (tipped) {
    box(x, y + 0.15, z, 0.06, 0.34, 0.34, 0x24262c, 11, 0.4)
    box(x + 0.24, y + 0.12, z, 0.46, 0.16, 0.16, 0xe85a20, 11, 0.4)
    box(x + 0.28, y + 0.12, z, 0.11, 0.175, 0.175, ivory, 1, 0.4)
    return
  }
  box(x, y + 0.025, z, 0.36, 0.05, 0.36, 0x24262c, 11)
  tube(x, y + 0.28, z, 0.14, 0.52, 0xe85a20, 11, 10, 0.035)
  tube(x, y + 0.34, z, 0.105, 0.12, ivory, 1, 10, 0.085)
}

function gauge(k: Kit, x: number, y: number, z: number, r = 0.15, reactive = true) {
  const { box, quad } = k
  const n = 12
  for (let j = 0; j < n; j++) {
    const a0 = (tau * j) / n,
      a1 = (tau * (j + 1)) / n
    const r0 = r * 0.82
    quad(
      [x, y, z],
      [x + r0 * Math.cos(a0), y + r0 * Math.sin(a0), z],
      [x + r0 * Math.cos(a1), y + r0 * Math.sin(a1), z],
      [x, y, z],
      0x16222c,
      11,
    )
    quad(
      [x + r0 * Math.cos(a0), y + r0 * Math.sin(a0), z + 0.006],
      [x + r * Math.cos(a0), y + r * Math.sin(a0), z + 0.006],
      [x + r * Math.cos(a1), y + r * Math.sin(a1), z + 0.006],
      [x + r0 * Math.cos(a1), y + r0 * Math.sin(a1), z + 0.006],
      brass,
      metal,
    )
  }
  // Illuminated dial arc + needle.
  box(x, y + r * 0.36, z + 0.012, r * 0.92, r * 0.18, 0.012, mint, reactive ? 20 : lamp)
  box(x + r * 0.18, y + r * 0.06, z + 0.018, r * 0.58, r * 0.09, 0.012, red, lamp, 0, 0.42)
}

function drum(k: Kit, x: number, y: number, z: number, tone = 0x28567e) {
  const { tube } = k
  tube(x, y + 0.46, z, 0.29, 0.92, tone, 11, 14)
  for (const h of [0.06, 0.32, 0.6, 0.88]) tube(x, y + h, z, 0.305, 0.045, iron, metal, 14)
  tube(x + 0.12, y + 0.94, z, 0.035, 0.04, brass, metal, 6)
  tube(x - 0.11, y + 0.94, z + 0.02, 0.025, 0.04, steel, metal, 6)
}

function crate(
  k: Kit,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  tone = 0x765e45,
  rot = 0,
) {
  const { box } = k
  box(x, y + h / 2, z, w, h, d, tone, 6, rot)
  const cr = Math.cos(rot),
    sr = Math.sin(rot)
  for (const f of [-1, 1]) {
    box(x, y + h / 2 + f * (h / 2 - 0.06), z, w + 0.03, 0.11, d + 0.03, iron, 11, rot)
    box(
      x + f * w * 0.34 * cr,
      y + h / 2,
      z - f * w * 0.34 * sr,
      0.08,
      h + 0.02,
      d + 0.035,
      brass,
      metal,
      rot,
    )
  }
}

function shutterBay(
  k: Kit,
  w: number,
  h: number,
  label: string,
  accent: number,
  armored = false,
  reactive = false,
) {
  const { box, tube, text, halo } = k
  // Heavy recessed shutter frame & hazard jambs.
  box(0, h / 2, -0.08, w + 0.66, h + 0.22, 0.28, iron, 11)
  for (const s of [-1, 1]) {
    box(s * (w / 2 + 0.26), h / 2, 0.1, 0.46, h + 0.16, 0.38, armored ? 0x26313d : 0x2d3540, 11)
    for (let j = 0; j < 6; j++)
      box(s * (w / 2 + 0.26), 0.35 + j * 0.56, 0.3, 0.38, 0.18, 0.04, j % 2 ? amber : black, metal)
    // Rubber dock bumper pads at vehicle bumper height.
    box(s * (w / 2 + 0.28), 1.05, 0.38, 0.28, 0.88, 0.18, 0x191c22, 11)
  }
  // Horizontal corrugated rolling shutter slats (or heavy riveted armor plates).
  const slats = armored ? 9 : 14,
    sh = h / slats
  for (let j = 0; j < slats; j++) {
    const sy = (j + 0.5) * sh
    const col = armored ? (j % 2 ? 0x2d3947 : 0x242f3b) : j % 2 ? 0x49535f : 0x3c4550
    box(0, sy, 0.03, w - 0.06, sh - 0.025, 0.12, col, armored ? metal : 11)
    if (armored && (j === 2 || j === 6)) {
      box(0, sy, 0.12, w - 0.24, 0.1, 0.09, steel, metal)
      for (let b = -3; b <= 3; b++) box(b * w * 0.12, sy, 0.18, 0.08, 0.12, 0.06, brass, metal)
    }
  }
  // Overhead coiled shutter drum housing & heavy header beam.
  box(0, h + 0.34, 0.18, w + 0.72, 0.68, 0.54, iron, 11)
  box(0, h + 0.34, 0.44, w + 0.42, 0.44, 0.12, steel, metal)
  // Illuminated header sign mounted cleanly above the drum.
  const sy = h + 1.06
  box(0, sy, 0.14, w + 0.54, 0.76, 0.26, black, 11)
  for (const dy of [-0.38, 0.38])
    box(0, sy + dy, 0.16, w + 0.6, 0.06, 0.3, armored ? gold : amber, metal)
  text(label, 0, sy, 0.29, w + 0.12, 0.58, accent, armored ? 0x182330 : 0x1b232c)
  // Twin traffic/dock status beacons flanking the header.
  for (const s of [-1, 1]) {
    box(s * (w / 2 + 0.16), h + 0.36, 0.48, 0.24, 0.44, 0.14, black, 11)
    box(s * (w / 2 + 0.16), h + 0.46, 0.56, 0.14, 0.14, 0.05, accent, reactive ? 20 : lamp)
    box(s * (w / 2 + 0.16), h + 0.26, 0.56, 0.14, 0.14, 0.05, red, reactive ? 20 : metal)
  }
  halo(0, sy, 0.55, w * 1.1, 2.2, '#' + accent.toString(16).padStart(6, '0'))
}

// ============================================================================
// 1. VALET GARAGE — Real luxury industrial valet bay, shuttered ENTRY/EXIT lanes,
//    clearance bars, floor traffic markings, valet desk & round-wheeled cars.
// ============================================================================
export function luxuryCar(k: Kit, q: Fixture) {
  const { box, quad, stamp, halo } = k
  const crimson = q.x < -30
  const paint = crimson ? 0x7d1c29 : 0x232938
  const trim = crimson ? gold : steel
  // Four genuinely round 16-segment cylindrical tires with alloy rims.
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      wheel(k, a * 1.04, 0.37, b * 1.44, 0.37, 0.27, crimson ? 0xc9b48a : 0x8e9bab, trim)
      // Dark wheel-well inner liner & fender flare arch.
      box(a * 0.96, 0.48, b * 1.44, 0.32, 0.52, 0.88, 0x14161c, 11)
      box(a * 1.16, 0.79, b * 1.44, 0.1, 0.1, 0.92, paint, metal)
    }
  // Lower chassis, sculpted sills & chrome rocker molding.
  box(0, 0.54, 0, 2.26, 0.44, 4.34, paint, metal)
  box(0, 0.88, 0, 2.22, 0.28, 4.28, paint, 11)
  for (const a of [-1, 1]) box(a * 1.15, 0.4, 0, 0.05, 0.09, 2.14, trim, metal)
  // Hood power bulge & rear deck trunk.
  box(0, 1.05, 1.38, 1.72, 0.08, 1.35, paint, metal)
  box(0, 1.04, -1.56, 1.88, 0.09, 1.02, paint, metal)
  // Sculpted fastback roofline & sloped cabin greenhouse with reflective tinted glass (kind 23).
  box(0, 1.52, -0.22, 1.82, 0.09, 1.46, paint, metal)
  box(0, 1.56, -0.22, 1.44, 0.04, 1.1, 0x181f29, 23)
  // Sleek angled windshield + fastback rear window + tapered side glass.
  quad([-1.02, 1.04, 0.82], [1.02, 1.04, 0.82], [0.86, 1.5, 0.48], [-0.86, 1.5, 0.48], 0x223042, 23)
  quad([1.02, 1.04, -1.32], [-1.02, 1.04, -1.32], [-0.86, 1.5, -0.94], [0.86, 1.5, -0.94], 0x223042, 23)
  for (const a of [-1, 1]) {
    quad(
      [a * 1.06, 1.04, -1.28],
      [a * 1.06, 1.04, 0.78],
      [a * 0.88, 1.5, 0.46],
      [a * 0.88, 1.5, -0.92],
      0x1c2838,
      23,
    )
    // Sloped A, B, C pillars & side mirrors.
    quad(
      [a * 1.05, 1.04, 0.82],
      [a * 1.05, 1.04, 0.72],
      [a * 0.87, 1.5, 0.42],
      [a * 0.87, 1.5, 0.5],
      paint,
      metal,
    )
    quad(
      [a * 1.05, 1.04, -0.24],
      [a * 1.05, 1.04, -0.15],
      [a * 0.88, 1.5, -0.15],
      [a * 0.88, 1.5, -0.24],
      0x181c24,
      11,
    )
    quad(
      [a * 1.05, 1.04, -1.32],
      [a * 1.05, 1.04, -1.14],
      [a * 0.87, 1.5, -0.84],
      [a * 0.87, 1.5, -0.96],
      paint,
      metal,
    )
    box(a * 1.2, 1.08, 0.68, 0.19, 0.09, 0.13, paint, metal)
    // Door seam & chrome handles.
    box(a * 1.12, 0.92, 0.02, 0.04, 0.04, 0.22, trim, metal)
    // Dual chrome exhaust tips at rear.
    box(a * 0.62, 0.36, -2.22, 0.14, 0.1, 0.18, steel, metal)
  }
  // Front & rear bumpers, Art-Deco vertical grille & bright headlights/taillights.
  for (const b of [-1, 1]) {
    box(0, 0.44, b * 2.22, 2.3, 0.22, 0.18, 0x1f242c, 11)
    box(0, 0.54, b * 2.25, 2.24, 0.05, 0.16, trim, metal)
  }
  for (let j = -5; j <= 5; j++) box(j * 0.11, 0.74, 2.2, 0.045, 0.3, 0.08, trim, metal)
  // Glowing twin front headlights + crisp crimson rear taillight bar.
  for (const a of [-1, 1]) {
    box(a * 0.84, 0.78, 2.2, 0.44, 0.15, 0.07, cream, lamp)
    box(a * 0.84, 0.78, -2.2, 0.5, 0.14, 0.07, red, crimson ? lamp : metal)
  }
  box(0, 0.78, -2.2, 1.18, 0.06, 0.06, red, lamp)
  // License plate & outbreak hood scuff/cracked windshield.
  box(0, 0.56, 2.32, 0.46, 0.14, 0.03, ivory, 1)
  box(0, 0.56, -2.32, 0.46, 0.14, 0.03, ivory, 1)
  if (crimson) {
    halo(0, 0.82, 2.55, 2.6, 1.5, '#ffe0a6')
    stamp(Ink.Spill, 0.25, 1.1, 1.45, 1.05, 0.62, 0.3, true)
  } else {
    halo(0, 0.82, -2.55, 2.4, 1.3, '#ff3838')
    stamp(Ink.Split, -0.35, 1.3, 0.72, 0.68, 0.46, 0.15)
  }
}

export function valetDesk(k: Kit) {
  const { box, tube, text, stamp, halo } = k
  // Sleek walnut & brushed-steel valet key-drop podium + brass hotel luggage trolley inside 2.2 x 1.1 footprint.
  box(-0.38, 0.56, 0, 1.24, 1.12, 0.76, 0x2a2f38, 11)
  box(-0.38, 1.14, 0, 1.32, 0.07, 0.84, oak, 6)
  for (const y of [0.12, 1.04]) box(-0.38, y, 0, 1.28, 0.05, 0.8, gold, metal)
  box(-0.38, 0.72, 0.4, 1.12, 0.42, 0.04, black, 11)
  text('VALET DESK', -0.38, 0.72, 0.43, 1.02, 0.32, cream, 0x1d2530)
  // Brass key-hook display stand & valet claim tags on top.
  box(-0.38, 1.34, -0.24, 0.74, 0.34, 0.06, oak, 6)
  for (let j = -2; j <= 2; j++) box(-0.38 + j * 0.13, 1.36, -0.2, 0.04, 0.07, 0.04, gold, metal)
  stamp(Ink.Admit, -0.12, 1.185, 0.12, 0.22, 0.14, 0.28, true)
  stamp(Ink.Admit, -0.58, 1.185, 0.18, 0.22, 0.14, -0.42, true)
  // Small brass bellman luggage trolley parked neatly on the east end.
  box(0.62, 0.14, 0, 0.64, 0.09, 0.82, wine, cloth)
  box(0.62, 0.09, 0, 0.68, 0.06, 0.86, gold, metal)
  for (const s of [-1, 1]) {
    tube(0.62 + s * 0.28, 0.66, 0, 0.028, 1.04, gold, metal, 8)
    tube(0.62 + s * 0.28, 1.18, 0, 0.04, 0.08, gold, metal, 8)
  }
  box(0.62, 1.18, 0, 0.58, 0.045, 0.045, gold, metal)
  // Stacked leather suitcase on the trolley.
  box(0.62, 0.34, 0.02, 0.46, 0.3, 0.54, 0x643025, 6, 0.08)
  box(0.62, 0.58, -0.04, 0.38, 0.2, 0.44, 0x313c4b, 11, -0.12)
  halo(-0.38, 1.5, 0.25, 1.8, 1.4, '#ffd08a')
}

function valetBay(k: Kit) {
  const { frame, box, quad, tube, text, stamp, halo } = k
  // Seamless epoxy-concrete garage floor pad strictly inside the Valet Garage octagon (x:-40..-20, z:21..37).
  frame(-30, 0, 29)
  const pts: [number, number][] = [
    [-5.8, -7.7],
    [5.8, -7.7],
    [9.7, -3.8],
    [9.7, 3.8],
    [5.8, 7.7],
    [-5.8, 7.7],
    [-9.7, 3.8],
    [-9.7, -3.8],
  ]
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i],
      b = pts[(i + 1) % pts.length]
    quad([0, 0.014, 0], [a[0], 0.014, a[1]], [b[0], 0.014, b[1]], [0, 0.014, 0], 0x272d36, 11)
  }
  // Double-yellow centerline dividing West ENTRY lane and East EXIT lane + north turnaround sweep.
  for (const dx of [-0.14, 0.14]) box(dx, 0.02, 3.2, 0.09, 0.008, 8.4, amber, metal)
  // Sweeping turnaround lane arc across the north drive aisle (z = 23..28 -> local z = -6..-1).
  for (let j = 0; j < 14; j++) {
    const a0 = (Math.PI * j) / 14,
      a1 = (Math.PI * (j + 1)) / 14
    const r = 4.15,
      w = 0.11
    quad(
      [Math.cos(a0) * r, 0.02, -1.0 - Math.sin(a0) * r * 0.82],
      [Math.cos(a1) * r, 0.02, -1.0 - Math.sin(a1) * r * 0.82],
      [Math.cos(a1) * (r - w), 0.02, -1.0 - Math.sin(a1) * (r - w) * 0.82],
      [Math.cos(a0) * (r - w), 0.02, -1.0 - Math.sin(a0) * (r - w) * 0.82],
      amber,
      metal,
    )
  }
  // Painted directional lane arrows: West ENTRY (pointing North/IN) & East EXIT (pointing South/OUT).
  for (const [lx, dir] of [
    [-3.65, -1],
    [3.65, 1],
  ] as const) {
    box(lx, 0.021, 4.8, 0.28, 0.008, 1.5, ivory, 1)
    quad(
      [lx, 0.022, 4.8 + dir * 1.35],
      [lx - 0.62, 0.022, 4.8 + dir * 0.55],
      [lx + 0.62, 0.022, 4.8 + dir * 0.55],
      [lx, 0.022, 4.8 + dir * 1.35],
      ivory,
      1,
    )
    // Painted white stall edge stripes.
    for (const s of [-1, 1]) box(lx + s * 1.85, 0.02, 4.5, 0.1, 0.008, 5.8, 0xc4ccd4, 1)
  }
  // Pedestrian crosswalk stripes leading from the Marquee Valet Door (local x = 9.4, z = 0.5).
  for (let j = -2; j <= 2; j++) box(8.1, 0.021, 0.5 + j * 0.52, 1.65, 0.008, 0.24, ivory, 1)
  // Subtle tire scuff & outbreak spill.
  stamp(Ink.Spill, -1.4, 0.024, 5.6, 1.35, 0.88, 0.4, true)
  // Orange safety cones (one knocked over near the Exit shutter).
  cone(k, -1.4, 0.014, 6.4, false)
  cone(k, 1.6, 0.014, 6.1, true)
  // Protective yellow steel bollards flanking the south shutter piers.
  for (const bx of [-5.8, -1.5, 1.5, 5.8]) bollard(k, bx, 0.014, 7.35, 0.86)

  // TWO CONVINCING CAR-WIDTH EXTERIOR SHUTTERED LANES ON THE SOUTH WALL (z = 36.82):
  // West Lane = ENTRY (x = -33.65), East Lane = EXIT (x = -26.35), flanking the central breach window (-30, 37).
  frame(-33.65, 0, 36.82, Math.PI)
  shutterBay(k, 3.62, 3.42, '▼  VALET ENTRY', mint, false, true)
  // Hanging yellow/black MAX CLEARANCE 2.8M bar suspended ahead of the Entry shutter.
  for (const sx of [-1.55, 1.55]) tube(sx, 4.35, 1.05, 0.022, 2.6, steel, metal, 6)
  box(0, 3.12, 1.05, 3.45, 0.26, 0.14, amber, metal)
  for (let j = -4; j <= 4; j++) box(j * 0.38, 3.12, 1.125, 0.14, 0.27, 0.02, black, 11, 0, 0.38)
  text('MAX CLEARANCE  2.8M', 0, 3.12, 1.14, 2.6, 0.21, cream, 0x1d2026)

  frame(-26.35, 0, 36.82, Math.PI)
  shutterBay(k, 3.62, 3.42, '▲  STREET EXIT', 0xffc864, false, false)
  for (const sx of [-1.55, 1.55]) tube(sx, 4.35, 1.05, 0.022, 2.6, steel, metal, 6)
  box(0, 3.12, 1.05, 3.45, 0.26, 0.14, amber, metal)
  text('EXIT ONLY  •  2.8M', 0, 3.12, 1.14, 2.6, 0.21, cream, 0x2a1414)

  // Central Valet Security header plaque cleanly above the south breach window (-30, 37).
  frame(-30, 0, 36.74, Math.PI)
  box(0, 4.55, 0.06, 2.62, 0.58, 0.14, black, 11)
  text('VALET SECURITY', 0, 4.55, 0.14, 2.42, 0.44, cream, 0x1e2630)

  // Overhead hanging directional wayfinding bar in the center of the garage ceiling.
  // Facing South (seen looking NORTH from the shutters): West/Left = ENTRY, East/Right = EXIT.
  frame(-30, 0, 28.5, 0)
  for (const sx of [-1.6, 1.6]) tube(sx, 5.15, 0, 0.03, 1.3, steel, metal, 6)
  box(0, 4.28, 0, 3.8, 0.62, 0.2, black, 11)
  text('◀ ENTRY   •   EXIT ▶', 0, 4.28, 0.12, 3.5, 0.48, cream, 0x1b242e)
  // Facing North (seen looking SOUTH toward the shutters): Left = EXIT (East), Right = ENTRY (West).
  frame(-30, 0, 28.5, Math.PI)
  text('◀ EXIT   •   ENTRY ▶', 0, 4.28, 0.12, 3.5, 0.48, cream, 0x1b242e)
  halo(-30, 4.2, 28.5, 4.2, 1.4, '#ffcf88')
}

// ============================================================================
// 2. HIGH ROLLER — Unique VIP roulette table centerpiece, plush velvet booths,
//    champagne vitrine, custom crimson carpet & outbreak high-stakes storytelling.
// ============================================================================
export function vipRoulette(k: Kit) {
  const { box, tube, ring, text, stamp, halo } = k
  // Twin carved mahogany & brass pedestals supporting a grand 4.1 x 2.05 roulette table.
  for (const px of [-1.18, 1.18]) {
    box(px, 0.44, 0, 0.78, 0.86, 1.18, oak, 6)
    for (const y of [0.1, 0.82]) box(px, y, 0, 0.88, 0.08, 1.28, gold, metal)
  }
  // Main table body with plush padded burgundy leather bolster & gold trim.
  box(0, 0.91, 0, 3.85, 0.18, 1.88, oak, 6)
  box(0, 0.99, 0, 4.08, 0.12, 2.08, wine, cloth)
  box(0, 0.92, 0, 4.14, 0.05, 2.14, gold, metal)
  // Deep emerald roulette felt layout surface + gold grid & bet boxes.
  box(0, 1.03, 0, 3.62, 0.05, 1.64, emerald, cloth)
  box(0.52, 1.06, 0, 2.24, 0.014, 1.26, gold, metal)
  box(0.52, 1.064, 0, 2.16, 0.014, 1.18, emerald, cloth)
  for (let j = 0; j < 6; j++) {
    const bx = -0.42 + j * 0.37
    box(bx, 1.068, 0, 0.025, 0.012, 1.18, gold, metal)
    for (let r = -1; r <= 1; r++) {
      box(bx + 0.18, 1.072, r * 0.36, 0.24, 0.01, 0.26, (j + r) % 2 === 0 ? 0x941a26 : 0x1b1a22, cloth)
    }
  }
  // HERO GILDED ROULETTE WHEEL on the west end of the table (x = -1.16).
  const wx = -1.16
  tube(wx, 1.11, 0, 0.58, 0.14, oak, 6, 28, 0.54)
  ring(wx, 1.19, 0, 0.56, 0.07, gold, metal, 28)
  tube(wx, 1.15, 0, 0.44, 0.07, 0x22181c, 11, 24)
  // 24 alternating red/black/emerald roulette wheel pockets + brass fret dividers.
  for (let j = 0; j < 24; j++) {
    const a = (tau * j) / 24,
      r0 = 0.37
    const col = j === 0 ? 0x1f8e4a : j % 2 ? 0xa41c2a : 0x18171e
    box(wx + Math.cos(a) * r0, 1.19, Math.sin(a) * r0, 0.085, 0.028, 0.085, col, 11, a)
    box(
      wx + Math.cos(a + 0.13) * 0.44,
      1.2,
      Math.sin(a + 0.13) * 0.44,
      0.018,
      0.03,
      0.09,
      gold,
      metal,
      a,
    )
  }
  // Central spinning brass turret & 4 cross-handles.
  tube(wx, 1.24, 0, 0.17, 0.14, brass, metal, 14, 0.08)
  tube(wx, 1.35, 0, 0.045, 0.14, gold, metal, 10)
  for (let j = 0; j < 4; j++) box(wx, 1.36, 0, 0.32, 0.024, 0.024, gold, metal, (j * Math.PI) / 4)
  // High-denomination chip stacks & spilled cards on the felt.
  for (const [cx, cz, h, col] of [
    [0.18, 0.28, 0.16, gold],
    [0.34, 0.36, 0.11, 0x9e1f30],
    [0.54, -0.28, 0.19, ivory],
    [0.92, 0.14, 0.14, black],
    [1.32, -0.18, 0.22, gold],
  ] as const) {
    tube(cx, 1.07 + h / 2, cz, 0.055, h, col, metal, 8)
  }
  stamp(Ink.Ace, 1.15, 1.074, 0.32, 0.12, 0.17, 0.4, true)
  stamp(Ink.Queen, 0.76, 1.074, -0.34, 0.12, 0.17, -0.5, true)
  // Illuminated electronic VIP roulette minimum/history totem at the north-west table corner.
  box(-1.72, 1.36, -0.68, 0.12, 0.64, 0.12, brass, metal)
  box(-1.72, 1.82, -0.68, 0.88, 0.54, 0.14, black, 11)
  text('VIP ROULETTE', -1.72, 1.94, -0.595, 0.78, 0.18, gold, 0x2e0f1c)
  text('MIN  10,000', -1.72, 1.7, -0.595, 0.78, 0.18, mint, 0x112224)
  // Five compact brass & crimson velvet stools tucked along the table perimeter.
  for (const [sx, sz] of [
    [-0.95, 0.92],
    [0.05, 0.94],
    [1.05, 0.92],
    [0.15, -0.94],
    [1.12, -0.92],
  ]) {
    tube(sx, 0.32, sz, 0.045, 0.62, gold, metal, 6)
    tube(sx, 0.05, sz, 0.22, 0.07, brass, metal, 8, 0.16)
    tube(sx, 0.66, sz, 0.24, 0.12, wine, cloth, 10)
  }
  halo(wx, 1.85, 0, 3.2, 2.4, '#ffcb6c')
}

export function vipBooth(k: Kit) {
  const { box, tube, oval, halo, stamp } = k
  // Plush tufted crimson velvet VIP sofa backed against the west wall (facing East +X)
  // paired with a low gold-rimmed marble cocktail table & floor lamp inside 1.8 x 4.0 footprint.
  box(-0.36, 0.22, 0, 0.92, 0.44, 3.82, oak, 6)
  box(-0.32, 0.46, 0, 0.96, 0.22, 3.74, 0x8c1b2e, cloth)
  box(-0.72, 0.92, 0, 0.28, 0.96, 3.82, 0x781628, cloth)
  // Deep button-tufted velvet cushion puffs + gold diamond buttons.
  for (let j = -4; j <= 4; j++) {
    const z = j * 0.38
    oval(-0.56, 0.86, z, 0.08, 0.24, 0.18, 0x8a1a2c, cloth, 8, 4)
    box(-0.49, 0.86, z, 0.025, 0.035, 0.035, gold, metal, 0, 0.785)
  }
  // Curved mahogany & brass armrests + velvet throw pillows.
  for (const s of [-1, 1]) {
    box(-0.34, 0.58, s * 1.86, 0.98, 0.54, 0.16, oak, 6)
    box(-0.34, 0.86, s * 1.86, 1.02, 0.05, 0.18, gold, metal)
    box(-0.48, 0.68, s * 1.55, 0.22, 0.28, 0.34, ivory, cloth, s * 0.22, 0.18)
  }
  // Low gold-rimmed black marble cocktail table right in front of the sofa (still inside x <= +0.88).
  box(0.54, 0.24, 0, 0.56, 0.44, 1.86, black, 11)
  box(0.54, 0.49, 0, 0.64, 0.07, 1.98, 0x2c2026, 11)
  box(0.54, 0.46, 0, 0.68, 0.04, 2.02, gold, metal)
  // Silver champagne ice bucket + gold bottle + crystal flutes.
  tube(0.54, 0.68, 0.24, 0.13, 0.3, steel, metal, 10, 0.09)
  tube(0.54, 0.86, 0.24, 0.045, 0.26, 0x276a45, 11, 8)
  tube(0.54, 0.64, -0.38, 0.04, 0.22, 0xbadbe0, 11, 8, 0.06)
  stamp(Ink.Admit, 0.54, 0.532, -0.04, 0.22, 0.14, 0.3, true)
  // Tall Art-Deco brass floor reading lamp at the south end of the booth.
  tube(-0.46, 1.02, 1.62, 0.038, 1.96, brass, metal, 8)
  tube(-0.46, 2.06, 1.62, 0.2, 0.26, cream, lamp, 10, 0.13)
  halo(-0.46, 2.06, 1.62, 2.2, 2.0, '#ffbe6b')
}

function highRollerDecor(k: Kit) {
  const { frame, box, tube, ring, text, stamp, halo } = k
  // Ornate crimson & gold inlaid VIP floor carpet framing the Roulette Pit.
  frame(39.8, 0, -19.6)
  box(0, 0.012, 0, 7.2, 0.014, 5.4, 0x6e1424, cloth)
  for (const a of [-1, 1]) {
    box(0, 0.016, a * 2.72, 7.3, 0.01, 0.09, gold, metal)
    box(a * 3.62, 0.016, 0, 0.09, 0.01, 5.52, gold, metal)
    // Decorative corner brass stanchion posts framing the VIP carpet edge (non-blocking tiny finials).
  }
  // Backlit VIP Champagne & Trophy Vitrine recessed neatly against West wall between the two plush booths.
  frame(32.36, 0, -18.6, Math.PI / 2)
  box(0, 1.72, 0, 2.56, 3.44, 0.42, oak, 6)
  box(0, 1.86, 0.21, 2.24, 2.44, 0.04, 0x64242e, 29)
  for (const y of [0.22, 1.02, 1.82, 2.62, 3.42]) box(0, y, 0.1, 2.64, 0.08, 0.48, gold, metal)
  for (let j = 0; j < 3; j++)
    for (let i = -3; i <= 3; i++) {
      const y = 1.12 + j * 0.8
      tube(i * 0.28, y + 0.16, 0.24, 0.055, 0.3, i % 2 ? 0x26754e : 0xd99b38, 11, 6, 0.035)
    }
  box(0, 3.82, 0.08, 2.66, 0.58, 0.18, black, 11)
  text('HIGH ROLLER  •  VIP', 0, 3.82, 0.18, 2.46, 0.44, gold, 0x360f1d)
  halo(0, 2.2, 0.6, 3.2, 2.8, '#ffbc62')
  // Outbreak wear: spilled chips & cards on the VIP carpet + splinters below East breach window (48, -18).
  frame(39.8, 0, -19.6)
  stamp(Ink.Spill, 2.8, 0.02, 2.1, 1.3, 0.85, 0.4, true)
  for (let j = 0; j < 6; j++) {
    stamp(
      j % 2 ? Ink.Ace : Ink.Queen,
      2.2 + (j - 2.5) * 0.45,
      0.022 + j * 0.0006,
      1.6 + (j % 2) * 0.4,
      0.13,
      0.18,
      j * 0.9,
      true,
    )
  }
  frame(48, 0, -18, -Math.PI / 2)
  for (let j = 0; j < 6; j++)
    box((j - 2.5) * 0.38, 0.018, 0.55 + (j % 2) * 0.4, 0.36, 0.022, 0.055, 0x8e5c36, 6, j * 0.7)
  // Potted Art-Deco palms tucked into unused High Roller corners (clear of all doors & breach!).
  frame(46.8, 0, -24.6)
  pottedPalm(k)
  frame(46.8, 0, -12.2)
  pottedPalm(k)
}

// ============================================================================
// 3. SPORTS BOOK — Multi-tier odds displays, west mega board, wagering teller
//    counter, LED ticker ribbon & emerald betting lounge carrels OFF all doors.
// ============================================================================
export function oddsWall(k: Kit, q: Fixture) {
  const { box, text, stamp, halo } = k
  const w = q.w,
    d = q.d,
    h = 3.26
  box(0, h / 2, 0, w, h, d, black, 11)
  for (const a of [-1, 1]) box(a * (w / 2 - 0.09), h / 2, 0, 0.16, h, d + 0.12, gold, metal)
  for (const y of [0.44, 2.56, h - 0.06]) box(0, y, 0, w + 0.08, 0.09, d + 0.14, brass, metal)
  // Header + 4 crisp odds rows cleanly between the brass moldings (zero overlap!).
  text('MATCH ODDS  •  LIVE', 0, 2.87, 0.53, w - 0.56, 0.44, gold, 0x14261f)
  const rows: [string, number][] = [
    ['01  SOLAR RUN   7:3   4.75', mint],
    ['02  LUCKY 777   2:1   1.05', mint],
    ['03  BLACKOUT   —:—   VOID', red],
    ['04  PARLAY     9:2   6.40', amber],
  ]
  rows.forEach(([line, col], i) => text(line, 0, 2.24 - 0.42 * i, 0.525, w - 0.64, 0.35, col, 0x101d24))
  // Live status indicator dots mounted cleanly atop the upper crown ABOVE the header text (zero overlap!).
  for (let j = -4; j <= 4; j++)
    box(j * 0.48, h + 0.04, 0.46, 0.1, 0.09, 0.06, j % 3 === 0 ? red : mint, 20)
  stamp(Ink.Warning, -1.8, 0.28, 0.54, 0.44, 0.42, 0.08)
  halo(0, 2.2, 0.85, 5.2, 2.6, '#50e6b4')
}

export function betDesk(k: Kit, q: Fixture) {
  const { box, tube, text, stamp, halo } = k
  const w = q.w,
    d = q.d
  // Walnut & emerald wagering counter facing South (+Z) against north wall, safely west of High Roller gate.
  box(0, 0.52, 0, w, 1.04, d, oak, 6)
  for (let i = -2; i <= 2; i++) box(i * 0.86, 0.52, d / 2 + 0.02, 0.72, 0.68, 0.04, emerald, 8)
  for (const y of [0.12, 0.96]) box(0, y, 0, w + 0.08, 0.06, d + 0.08, gold, metal)
  box(0, 1.08, 0, w + 0.16, 0.09, d + 0.18, ivory, 11)
  // Three brass-grilled teller windows.
  for (let j = -1; j <= 1; j++) {
    const u = j * 1.42
    box(u, 2.08, -0.12, 1.26, 1.88, 0.14, 0x192329, 11)
    for (let b = -3; b <= 3; b++) box(u + b * 0.16, 2.08, -0.04, 0.028, 1.76, 0.03, brass, metal)
    text(['BET 01', 'BET 02', 'PAYOUT'][j + 1], u, 2.82, 0.04, 1.12, 0.26, cream, 0x142c24)
    box(u, 1.18, 0.28, 0.44, 0.04, 0.3, brass, metal)
  }
  for (const s of [-2.22, -0.71, 0.71, 2.22]) box(s, 2.1, -0.06, 0.14, 2.04, 0.22, brass, metal)
  // Illuminated header transom.
  box(0, 3.34, -0.04, w + 0.1, 0.68, 0.3, black, 11)
  for (const dy of [-0.34, 0.34]) box(0, 3.34 + dy, -0.02, w + 0.16, 0.06, 0.34, gold, metal)
  text('RACE & SPORTS  •  WAGERING', 0, 3.34, 0.13, w - 0.36, 0.52, mint, 0x122621)
  // Scattered betting slips & brass desk lamp on the marble ledge.
  for (let j = 0; j < 5; j++)
    stamp(Ink.Admit, (j - 2) * 0.78, 1.132, 0.36, 0.24, 0.15, (j % 2 ? 1 : -1) * 0.3, true)
  tube(1.92, 1.36, 0.18, 0.04, 0.46, brass, metal, 8)
  tube(1.92, 1.6, 0.18, 0.14, 0.12, emerald, lamp, 8, 0.08)
  halo(0, 3.1, 0.55, 4.6, 1.8, '#60eab8')
}

export function sportsBooth(k: Kit, q: Fixture) {
  const { box, tube, panel, stamp } = k
  const w = q.w
  // Emerald-leather sportsbook lounge bench paired with personal betting carrel desk inside w x 1.65.
  box(0, 0.22, -0.34, w - 0.1, 0.44, 0.78, oak, 6)
  box(0, 0.48, -0.32, w - 0.16, 0.18, 0.74, emerald, cloth)
  box(0, 0.84, -0.66, w - 0.1, 0.74, 0.2, emerald, cloth)
  for (const s of [-1, 1]) box(s * (w / 2 - 0.08), 0.56, -0.34, 0.14, 0.68, 0.84, oak, 6)
  // Built-in personal betting carrel desk right in front with miniature glowing odds monitors.
  box(0, 0.42, 0.48, w - 0.2, 0.76, 0.56, oak, 6)
  box(0, 0.82, 0.48, w - 0.14, 0.06, 0.62, ivory, 11)
  box(0, 0.78, 0.48, w - 0.1, 0.03, 0.64, gold, metal)
  for (const u of [-0.75, 0.75]) {
    box(u, 1.02, 0.56, 0.54, 0.36, 0.08, black, 11)
    box(u, 1.02, 0.515, 0.46, 0.28, 0.02, 0x0f2026, 11)
    for (let b = 0; b < 3; b++)
      box(u, 0.93 + b * 0.08, 0.5, 0.36 - b * 0.06, 0.032, 0.015, b === 2 ? amber : mint, 20)
  }
  stamp(Ink.Admit, 0, 0.856, 0.38, 0.24, 0.15, 0.22, true)
  tube(0, 0.94, 0.46, 0.045, 0.16, 0x85b4c4, 11, 7)
}

export function sportsTable(k: Kit) {
  const { box, tube, ring, stamp } = k
  // High-top walnut & brass sports lounge table with 4 emerald stools.
  tube(0, 0.5, 0, 0.16, 0.96, brass, metal, 10, 0.11)
  tube(0, 0.07, 0, 0.44, 0.12, oak, 6, 12, 0.22)
  box(0, 1.02, 0, 1.48, 0.1, 1.16, oak, 6)
  box(0, 1.04, 0, 1.52, 0.04, 1.2, gold, metal)
  ring(0, 1.08, 0, 0.34, 0.02, brass, metal, 16)
  tube(0, 1.24, 0, 0.04, 0.3, brass, metal, 8)
  tube(0, 1.42, 0, 0.16, 0.16, 0xffe4a0, lamp, 10, 0.09)
  for (const [sx, sz] of [
    [-0.88, -0.52],
    [0.88, -0.52],
    [-0.88, 0.52],
    [0.88, 0.52],
  ]) {
    tube(sx, 0.34, sz, 0.04, 0.64, brass, metal, 6)
    tube(sx, 0.05, sz, 0.19, 0.07, black, 11, 8)
    tube(sx, 0.7, sz, 0.22, 0.11, emerald, cloth, 10)
  }
  stamp(Ink.Admit, 0.38, 1.078, 0.24, 0.22, 0.14, -0.3, true)
  stamp(Ink.Spill, -0.32, 1.078, -0.16, 0.62, 0.42, 0.5, true)
}

function sportsBookDecor(k: Kit) {
  const { frame, box, panel, text, stamp, halo } = k
  // Emerald & gold inlaid sportsbook carpet (distinct from High Roller crimson!).
  frame(40, 0, 4)
  box(0, 0.012, 0.2, 12.6, 0.014, 17.4, 0x123e30, cloth)
  for (const a of [-1, 1]) {
    box(0, 0.016, 0.2 + a * 8.72, 12.7, 0.01, 0.09, gold, metal)
    box(a * 6.32, 0.016, 0.2, 0.09, 0.01, 17.5, gold, metal)
  }
  // WEST WALL MEGA ODDS DISPLAY & TICKER (x = 31.86, z = 7.75 — unobstructed 8.5m wall, 100% OFF all doors!).
  frame(31.86, 0, 7.75, Math.PI / 2)
  box(0, 2.38, 0, 7.2, 3.18, 0.3, 0x181c22, 11)
  for (const y of [0.82, 3.48, 3.96]) box(0, y, 0.04, 7.32, 0.09, 0.36, gold, metal)
  for (const sx of [-3.56, -1.18, 1.18, 3.56]) box(sx, 2.14, 0.05, 0.14, 2.68, 0.34, brass, metal)
  // Continuous top LED sports ticker ribbon (sits cleanly above the vertical dividers!).
  text('TETRA SPORTS BOOK  •  LIVE TICKER  •  777', 0, 3.72, 0.21, 6.8, 0.36, amber, 0x16120c)
  // Three dedicated Race & Sports Tote Boards with live bar graphs & odds readouts (no arcade screens!).
  const boards: [string, string, string, number][] = [
    ['DERBY  •  R1', '01  BLANC  7:3', '02  NOIR   2:1', mint],
    ['ARENA  •  CUP', '04  TETRA  5:2', '05  CROWN  9:4', amber],
    ['BOUT  •  MAIN', '07  GOLD   3:1', '08  SEVEN  6:5', 0x6ce8ff],
  ]
  for (let j = -1; j <= 1; j++) {
    const u = j * 2.36
    const [head, r1, r2, col] = boards[j + 1]
    box(u, 2.16, 0.16, 2.14, 2.32, 0.04, 0x0f1a22, 11)
    text(head, u, 3.08, 0.195, 2.04, 0.34, gold, 0x1a2824)
    text(r1, u, 2.56, 0.195, 2.04, 0.34, col, 0x101e26)
    text(r2, u, 2.12, 0.195, 2.04, 0.34, cream, 0x101e26)
    // Live betting volume / track progress bars beneath the odds rows.
    for (let b = 0; b < 4; b++) {
      const bw = 0.45 + ((j + 2 + b * 3) % 5) * 0.28
      box(u - 0.92 + bw / 2, 1.68 - b * 0.18, 0.19, bw, 0.08, 0.03, b % 2 ? col : amber, 20)
    }
  }
  halo(0, 2.6, 0.85, 6.8, 3.0, '#4ce6b0')
  // Outbreak wear: scattered bet slips on the carpet & splinters near East breach window (48.5, 5).
  frame(40, 0, 4)
  for (let j = 0; j < 8; j++) {
    stamp(Ink.Admit, (j - 3.5) * 1.2, 0.02 + j * 0.0005, ((j % 3) - 1) * 3.4, 0.22, 0.14, j * 0.8, true)
  }
  frame(48.5, 0, 5, -Math.PI / 2)
  for (let j = 0; j < 6; j++)
    box((j - 2.5) * 0.38, 0.018, 0.55 + (j % 2) * 0.4, 0.36, 0.022, 0.055, 0x8e5c36, 6, j * 0.7)
  // Potted Art-Deco palms in unused NE/SE corners of Sports Book.
  frame(47.4, 0, 11.8)
  pottedPalm(k)
  frame(47.4, 0, -3.6)
  pottedPalm(k)
}

// ============================================================================
// 4. LOADING BAY — Delivery dock shutters, forklift, pallet racking, pallet
//    jack, weigh-scale freight & industrial staging lanes.
// ============================================================================
export function forklift(k: Kit) {
  const { box, tube, oval, halo } = k
  // Safety-yellow counterbalance forklift body (front = +Z where forks & pallet sit).
  box(0, 0.56, -0.62, 1.36, 0.78, 1.88, amber, metal)
  box(0, 0.68, -1.52, 1.38, 0.94, 0.58, 0x272e36, 11)
  for (let j = -2; j <= 2; j++) box(j * 0.22, 0.78, -1.82, 0.09, 0.48, 0.05, black, 11)
  // Four genuinely round industrial tires (larger drive wheels in front, smaller steer wheels rear).
  for (const s of [-1, 1]) {
    wheel(k, s * 0.74, 0.34, 0.18, 0.34, 0.24, 0x3a4048, amber, 14)
    wheel(k, s * 0.68, 0.26, -1.28, 0.26, 0.2, 0x3a4048, amber, 12)
  }
  // Driver seat, steering wheel & 4-post black steel ROPS safety roll cage.
  box(0, 1.08, -0.72, 0.58, 0.14, 0.52, black, 11)
  box(0, 1.36, -0.94, 0.56, 0.48, 0.12, black, 11)
  tube(0, 1.22, -0.18, 0.04, 0.64, iron, 11, 8)
  tube(0, 1.52, -0.26, 0.18, 0.05, black, 11, 12)
  for (const a of [-1, 1])
    for (const b of [-1, 1]) box(a * 0.58, 1.54, -0.62 + b * 0.62, 0.08, 1.26, 0.08, iron, 11)
  box(0, 2.16, -0.62, 1.26, 0.08, 1.36, iron, 11)
  for (let j = -2; j <= 2; j++) box(j * 0.24, 2.16, -0.62, 0.04, 0.08, 1.28, steel, metal)
  // Power-reactive amber roof beacon strobe.
  oval(0, 2.28, -0.82, 0.1, 0.12, 0.1, amber, 20, 8, 4)
  halo(0, 2.35, -0.82, 1.8, 1.4, '#ffaa2c')
  // Twin vertical steel lift mast rails & hydraulic cylinder at front (+Z).
  for (const s of [-1, 1]) {
    box(s * 0.42, 1.32, 0.42, 0.12, 2.18, 0.14, iron, 11)
    box(s * 0.42, 1.32, 0.5, 0.06, 2.08, 0.06, steel, metal)
    // Twin steel forks carrying a loaded wooden shipping pallet!
    box(s * 0.36, 0.16, 1.12, 0.14, 0.06, 1.32, steel, metal)
  }
  tube(0, 1.12, 0.42, 0.08, 1.76, steel, metal, 10)
  // Loaded wooden pallet + strapped Tetra crates riding on the forks.
  box(0, 0.25, 1.18, 1.34, 0.12, 1.24, 0x87643e, 6)
  crate(k, -0.3, 0.31, 1.18, 0.62, 0.68, 0.88, 0x765a3c)
  crate(k, 0.34, 0.31, 1.18, 0.58, 0.52, 0.84, 0x6a533a, 0.08)
  box(0.34, 0.96, 1.18, 0.48, 0.26, 0.54, 0x4c5a68, 11, -0.1)
}

export function palletRack(k: Kit) {
  const { box } = k
  // Heavy 3.1m tall blue-and-orange industrial pallet racking with 2 tiers of crates & 55-gal drums.
  for (const sx of [-1.42, 0, 1.42])
    for (const sz of [-1.42, 1.42]) {
      box(sx, 1.55, sz, 0.12, 3.1, 0.12, 0x244c72, metal)
    }
  for (const hy of [0.24, 1.52, 2.78]) {
    for (const sz of [-1.42, 1.42]) box(0, hy, sz, 2.98, 0.11, 0.1, 0xdc6a24, metal)
    for (const sx of [-1.42, 0, 1.42]) box(sx, hy, 0, 0.1, 0.09, 2.86, 0xdc6a24, metal)
  }
  // Lower tier: yellow spill-containment pallet with 3 steel industrial drums + large crate.
  box(-0.72, 0.34, 0, 1.24, 0.12, 2.42, amber, 11)
  drum(k, -0.72, 0.4, -0.72, 0x22567e)
  drum(k, -0.72, 0.4, 0, 0x8e2c26)
  drum(k, -0.72, 0.4, 0.72, 0x22567e)
  crate(k, 0.72, 0.3, -0.52, 1.18, 1.08, 1.16, 0x745d44)
  crate(k, 0.72, 0.3, 0.72, 1.12, 0.92, 1.08, 0x66523e, 0.06)
  // Upper tier: shrink-wrapped boxes & banded crates.
  crate(k, -0.72, 1.58, -0.54, 1.16, 0.96, 1.18, 0x7b6346)
  crate(k, -0.72, 1.58, 0.68, 1.12, 0.84, 1.06, 0x455362)
  crate(k, 0.72, 1.58, 0, 1.22, 1.02, 1.38, 0x705941)
}

export function palletJack(k: Kit) {
  const { box, tube, stamp } = k
  // Wooden staging pallet with mixed crates + safety-yellow manual pallet jack slid underneath!
  box(0, 0.1, -0.42, 2.44, 0.14, 1.76, 0x87643e, 6)
  crate(k, -0.58, 0.17, -0.46, 1.04, 0.94, 1.16, 0x785f44)
  crate(k, -0.58, 1.11, -0.46, 0.88, 0.62, 0.96, 0x624d38, 0.1)
  drum(k, 0.62, 0.17, -0.72, 0x29597c)
  crate(k, 0.62, 0.17, 0.08, 0.96, 0.72, 0.88, 0x525e6c, -0.08)
  // Yellow manual pallet jack engaged from the south (+Z) side.
  for (const s of [-1, 1]) box(s * 0.28, 0.08, 0.48, 0.16, 0.07, 1.42, amber, metal)
  box(0, 0.28, 1.12, 0.54, 0.36, 0.28, amber, metal)
  tube(0, 0.78, 1.16, 0.035, 0.82, iron, metal, 8)
  box(0, 1.18, 1.16, 0.38, 0.05, 0.05, black, 11)
  cone(k, 1.22, 0, 0.92, false)
  stamp(Ink.Warning, -0.58, 0.64, 0.14, 0.42, 0.48, 0.06)
}

export function freightScale(k: Kit) {
  const { box, tube, text, stamp } = k
  // Heavy recessed diamond-plate floor weigh-scale platform + digital readout column + cable spool & crates.
  box(0, 0.06, 0, 2.88, 0.12, 2.88, iron, 11)
  box(0, 0.12, 0, 2.62, 0.025, 2.62, 0x3a4654, 10)
  for (const s of [-1, 1]) box(0, 0.08, s * 1.42, 2.92, 0.06, 0.12, amber, metal)
  // Digital scale readout stand at the NE corner.
  tube(1.24, 0.78, -1.24, 0.045, 1.44, steel, metal, 8)
  box(1.24, 1.54, -1.24, 0.56, 0.34, 0.14, black, 11)
  text('1,420 KG', 1.24, 1.54, -1.155, 0.48, 0.22, mint, 0x102226)
  // Mixed crates + large wooden copper-wire cable reel.
  crate(k, -0.52, 0.13, -0.48, 1.32, 1.12, 1.28, 0x765d44)
  crate(k, -0.52, 1.25, -0.48, 1.02, 0.76, 1.02, 0x66523d, 0.12)
  // Wooden industrial cable spool sitting upright.
  tube(0.64, 0.58, 0.54, 0.48, 0.86, copper, metal, 14)
  for (const dy of [-0.42, 0.42]) tube(0.64, 0.58 + dy, 0.54, 0.64, 0.08, 0x85603c, 6, 16)
  stamp(Ink.Warning, -0.52, 0.72, 0.18, 0.44, 0.5, -0.08)
}

function loadingBayDecor(k: Kit) {
  const { frame, box, stamp } = k
  // TWO MASSIVE DELIVERY LOADING DOCK SHUTTER BAYS ON WEST EXTERIOR WALL (x = -46.22).
  for (const [z, label] of [
    [23.6, 'DOCK 01  •  FREIGHT'],
    [30.4, 'DOCK 02  •  DELIVERY'],
  ] as const) {
    frame(-46.22, B, z, Math.PI / 2)
    shutterBay(k, 4.6, 3.72, label, amber, false, true)
    // Steel diamond-plate dock leveler ramp plate flush on the floor ahead of each shutter.
    box(0, 0.02, 1.08, 3.6, 0.03, 1.86, 0x374352, 10)
    for (const s of [-1, 1]) {
      box(s * 1.86, 0.024, 1.08, 0.12, 0.02, 1.92, amber, metal)
      bollard(k, s * 2.62, 0, 0.78, 0.92)
    }
  }
  // Floor freight staging lanes, arrows & hazard stripes leading east toward Substation.
  frame(-33, B, 27)
  for (const s of [-1, 1]) box(0, 0.016, s * 2.4, 19.6, 0.01, 0.12, amber, metal)
  for (let j = -2; j <= 2; j++) box(j * 3.6, 0.018, 0, 1.6, 0.01, 0.26, amber, 1)
  // Outbreak details: oil spill, knocked-over cone & broken pallet slats near south breach window (-35, 39).
  stamp(Ink.Spill, -5.2, 0.022, 1.4, 1.8, 1.2, 0.3, true)
  cone(k, -8.4, 0, -4.6, true)
  frame(-35, B, 39, Math.PI)
  for (let j = 0; j < 6; j++)
    box((j - 2.5) * 0.4, 0.018, 0.6 + (j % 2) * 0.4, 0.38, 0.024, 0.06, 0x8a6139, 6, j * 0.8)
  // Wall-mounted red fire extinguisher & mop bucket near NW Loading Bay pier.
  frame(-38.2, B, 15.18, 0)
  box(0, 1.25, 0.05, 0.24, 0.68, 0.06, iron, 11)
  k.tube(0, 1.22, 0.16, 0.095, 0.54, 0xc41e26, metal, 10)
  box(0, 1.58, 0.16, 0.06, 0.08, 0.06, brass, metal)
}

// ============================================================================
// 5. ARMORED DOCK — Armored valuables transport truck, Sally-Port blast bay,
//    bullion roll-cages, vault lockboxes & security inspection checkpoint.
// ============================================================================
export function armoredTruck(k: Kit) {
  const { box, quad, text, halo } = k
  // HERO ARMORED BULLION TRANSPORT VAN ("TETRA ARMORED")
  // Local +Z = front armored cab (points EAST toward Sally Port when angle = Math.PI/2);
  // Local -Z = rear double vault doors facing WEST into the bay with gleaming gold inside!
  // Four heavy round armored tires with deep-dish steel rims.
  for (const s of [-1, 1])
    for (const z of [-1.72, 1.76]) {
      wheel(k, s * 1.12, 0.48, z, 0.48, 0.34, 0x495666, steel, 16)
      box(s * 1.04, 0.58, z, 0.38, 0.64, 1.08, 0x14181f, 11)
    }
  // Heavy chassis frame & front bull-bar ram bumper.
  box(0, 0.52, 0, 2.38, 0.36, 5.42, iron, 11)
  box(0, 0.62, 2.78, 2.52, 0.34, 0.24, 0x1c222b, 11)
  for (const s of [-0.85, -0.35, 0.35, 0.85]) box(s, 0.92, 2.84, 0.1, 0.58, 0.1, steel, metal)
  box(0, 1.18, 2.84, 1.86, 0.09, 0.1, steel, metal)
  // Armored front cab & sloped steel engine hood.
  box(0, 1.08, 2.14, 2.24, 0.78, 1.18, navy, 11)
  box(0, 1.62, 1.06, 2.32, 1.46, 1.24, navy, 11)
  // Gun-slit armored windshield + protective steel visor grille.
  box(0, 1.86, 1.69, 1.98, 0.48, 0.06, 0x213244, 23)
  box(0, 2.14, 1.74, 2.12, 0.1, 0.18, iron, 11)
  for (const s of [-0.65, 0, 0.65]) box(s, 1.86, 1.74, 0.08, 0.5, 0.07, steel, metal)
  // Front radiator grille & twin glowing headlights.
  for (let j = -3; j <= 3; j++) box(j * 0.18, 0.98, 2.75, 0.07, 0.44, 0.06, steel, metal)
  for (const s of [-1, 1]) {
    box(s * 0.88, 1.04, 2.74, 0.32, 0.18, 0.07, cream, lamp)
    // Cab side armor step rails & mirrors.
    box(s * 1.26, 0.46, 1.08, 0.18, 0.08, 1.18, steel, metal)
    box(s * 1.28, 1.76, 1.52, 0.16, 0.34, 0.12, iron, 11)
  }
  // Roof security lightbar (power-reactive amber/cyan beacons!).
  box(0, 2.4, 1.12, 1.48, 0.14, 0.28, black, 11)
  box(-0.48, 2.42, 1.12, 0.42, 0.14, 0.3, 0x48c8ff, 20)
  box(0.48, 2.42, 1.12, 0.42, 0.14, 0.3, amber, 20)
  halo(0, 2.62, 1.12, 2.8, 1.4, '#52c8ff')
  // Heavy riveted armored bullion cargo vault box (hollow rear so open right door reveals gold!).
  box(0, 2.34, -0.98, 2.42, 0.14, 3.16, navy, 11)
  box(0, 0.78, -0.98, 2.36, 0.14, 3.12, iron, 11)
  box(0, 1.56, 0.54, 2.38, 1.56, 0.14, navy, 11)
  for (const s of [-1, 1]) {
    box(s * 1.16, 1.56, -0.98, 0.14, 1.56, 3.16, navy, 11)
    // Horizontal steel armor ribs (placed cleanly above & below flank signage!) & gun-port slit.
    for (const y of [0.96, 1.72, 2.16]) box(s * 1.24, y, -0.98, 0.06, 0.1, 3.1, steel, metal)
    box(s * 1.25, 1.94, -0.98, 0.05, 0.2, 0.64, 0x19232d, 11)
    // Bold "TETRA ARMORED" flank sign on BOTH sides cleanly between ribs (y = 1.12..1.54).
    const uv = k.label('TETRA ARMORED', gold, 0x182230)
    const z0 = -1.92,
      z1 = -0.04,
      y0 = 1.12,
      y1 = 1.54,
      fx = s * 1.255
    if (s > 0) quad([fx, y1, z1], [fx, y1, z0], [fx, y0, z0], [fx, y0, z1], 0xffffff, 17, uv)
    else quad([fx, y1, z0], [fx, y1, z1], [fx, y0, z1], [fx, y0, z0], 0xffffff, 17, uv)
  }
  // REAR DOUBLE ARMORED VAULT DOORS (facing -Z into Armored Dock!):
  // Left door closed with heavy steel locking bars; right door swung ajar revealing gleaming gold bullion!
  box(0.56, 1.56, -2.54, 1.12, 1.48, 0.12, navy, 11)
  for (const sx of [0.24, 0.88]) box(sx, 1.56, -2.62, 0.06, 1.38, 0.06, steel, metal)
  // Ajar right door swung open outward.
  box(-1.26, 1.56, -2.92, 1.08, 1.48, 0.12, navy, 11, 0.95)
  // Interior lit vault cargo: gleaming stacked gold bullion bars & crimson cash sacks!
  box(0, 2.22, -1.6, 1.4, 0.05, 0.32, cream, lamp)
  for (let j = 0; j < 3; j++)
    for (let u = -1; u <= 1; u++) {
      box(u * 0.42, 0.95 + j * 0.19, -1.75, 0.34, 0.17, 0.52, gold, metal)
    }
  box(-0.48, 1.06, -2.28, 0.46, 0.32, 0.36, wine, cloth, 0.2)
  box(0.22, 1.02, -2.24, 0.42, 0.26, 0.34, 0x2c3642, metal, -0.15)
  halo(0, 1.55, -2.55, 2.6, 2.0, '#ffcb68')
}

export function bullionCart(k: Kit) {
  const { box, tube } = k
  // Twin heavy steel-mesh armored bullion roll-cages on casters, loaded with gold bars & vault cases.
  for (const sx of [-0.78, 0.78]) {
    box(sx, 0.18, 0, 1.24, 0.1, 1.98, iron, 11)
    for (const a of [-0.48, 0.48])
      for (const b of [-0.82, 0.82]) tube(sx + a, 0.08, b, 0.07, 0.14, black, 11, 8)
    for (const a of [-0.58, 0.58])
      for (const b of [-0.94, 0.94]) box(sx + a, 0.92, b, 0.07, 1.48, 0.07, steel, metal)
    for (const hy of [0.78, 1.62]) box(sx, hy, 0, 1.24, 0.06, 1.98, steel, metal)
    // Vertical security mesh bars along sides.
    for (let j = -2; j <= 2; j++)
      for (const a of [-0.58, 0.58]) box(sx + a, 0.92, j * 0.36, 0.03, 1.42, 0.03, steel, metal)
    // Stacked gleaming gold bullion bars & sealed titanium cash trunks inside each cage!
    for (let j = 0; j < 3; j++)
      for (let u = -1; u <= 1; u++) {
        box(sx + u * 0.32, 0.32 + j * 0.18, -0.42, 0.26, 0.16, 0.44, gold, metal)
      }
    box(sx, 0.44, 0.46, 0.88, 0.44, 0.64, 0x27323e, 11)
    box(sx, 0.44, 0.79, 0.22, 0.16, 0.05, gold, metal)
    box(sx, 1.04, -0.24, 0.94, 0.38, 0.78, 0x344252, 11, 0.08)
    for (const u of [-0.28, 0.28]) box(sx + u, 0.94, 0.46, 0.3, 0.18, 0.44, gold, metal)
  }
}

export function securityDesk(k: Kit) {
  const { box, panel, text, halo, stamp } = k
  // Armored Dock security checkpoint desk with dual CCTV monitors & popped-open bullion briefcase.
  box(0, 0.52, 0, 2.84, 1.04, 1.16, 0x26313e, 11)
  for (const y of [0.12, 0.96]) box(0, y, 0, 2.9, 0.06, 1.22, steel, metal)
  box(0, 1.07, 0, 2.94, 0.08, 1.26, iron, 11)
  // Protective steel upper checkpoint frame & signage.
  for (const sx of [-1.36, 1.36]) box(sx, 1.62, -0.44, 0.12, 1.12, 0.14, steel, metal)
  box(0, 2.14, -0.44, 2.86, 0.44, 0.18, black, 11)
  text('ARMORED  •  CHECKPOINT', 0, 2.14, -0.34, 2.62, 0.34, cream, 0x162432)
  // Dual glowing CCTV security monitors (geometric security feed grid + status bars, no arcade screens!).
  for (const u of [-0.68, 0.08]) {
    box(u, 1.36, -0.26, 0.58, 0.4, 0.12, black, 11)
    box(u, 1.36, -0.19, 0.5, 0.32, 0.02, 0x0e1d26, 11)
    for (let r = -1; r <= 1; r++) box(u, 1.36 + r * 0.09, -0.175, 0.42, 0.018, 0.015, mint, 20)
    box(u + 0.14, 1.44, -0.172, 0.08, 0.06, 0.015, red, lamp)
  }
  // Popped-open titanium bullion briefcase revealing gleaming gold ingots!
  box(0.88, 1.18, 0.18, 0.68, 0.14, 0.48, steel, metal, -0.15)
  box(0.88, 1.42, -0.06, 0.68, 0.44, 0.06, steel, metal, -0.15, -0.22)
  for (const dx of [-0.16, 0.16]) box(0.88 + dx, 1.26, 0.18, 0.22, 0.11, 0.32, gold, metal, -0.15)
  stamp(Ink.Warning, -0.85, 0.54, 0.6, 0.44, 0.48, 0.05)
  bollard(k, -1.48, 0, 1.02, 0.88)
  bollard(k, 1.48, 0, 1.02, 0.88)
  halo(0, 1.8, 0.25, 3.2, 1.8, '#76c8ff')
}

export function bullionPallet(k: Kit) {
  const { box } = k
  // Steel transport skid loaded with bolted vault trunks, gold-stamped crates & spilled gold bars.
  box(0, 0.09, 0, 2.76, 0.18, 2.24, iron, 11)
  for (const s of [-1, 1]) box(0, 0.09, s * 1.12, 2.8, 0.07, 0.08, amber, metal)
  // Four heavy bolted gunmetal vault trunks with brass corners & red security bands.
  for (const [tx, tz, h] of [
    [-0.68, -0.48, 0.92],
    [0.68, -0.48, 0.78],
    [-0.68, 0.52, 0.82],
  ] as const) {
    box(tx, 0.18 + h / 2, tz, 1.16, h, 0.86, 0x2a3542, 11)
    for (const dy of [-h / 2 + 0.08, h / 2 - 0.08])
      box(tx, 0.18 + h / 2 + dy, tz, 1.2, 0.08, 0.9, brass, metal)
    box(tx, 0.18 + h / 2, tz, 0.14, h + 0.02, 0.89, wine, cloth)
  }
  box(-0.68, 1.22, -0.48, 0.92, 0.46, 0.68, gold, metal, 0.1)
  // Open / tipped bullion crate spilling gleaming gold ingots onto the pallet corner.
  box(0.68, 0.48, 0.52, 0.98, 0.56, 0.78, 0x33404e, 11, 0.22)
  for (const [gx, gz, r] of [
    [0.52, 0.98, 0.3],
    [0.88, 0.84, -0.4],
    [0.74, 0.52, 0.1],
  ] as const) {
    box(gx, 0.26, gz, 0.34, 0.15, 0.18, gold, metal, r)
  }
}

function armoredDockDecor(k: Kit) {
  const { frame, box, panel, text, stamp, halo } = k
  // HEAVY ARMORED SALLY-PORT BLAST SHUTTER ON EAST EXTERIOR WALL (x = 46.22, aligned with truck at z = 28.2).
  frame(46.22, B, 28.2, -Math.PI / 2)
  shutterBay(k, 5.8, 3.96, 'ARMORED SALLY PORT  •  SEC-01', mint, true, true)
  // Heavy hydraulic floor bollard / blast threshold strip directly in front of the Sally Port.
  box(0, 0.025, 0.82, 5.6, 0.04, 0.74, 0x252e38, 10)
  for (let j = -3; j <= 3; j++) box(j * 0.76, 0.055, 0.82, 0.26, 0.06, 0.34, amber, metal)
  for (const s of [-1, 1]) bollard(k, s * 3.22, 0, 0.78, 0.98)

  // Flanking Armored Security Dispatch Booth Window at (46.22, 21.6).
  frame(46.22, B, 21.6, -Math.PI / 2)
  box(0, 1.72, 0.08, 3.1, 3.44, 0.22, 0x222c38, 11)
  box(0, 1.98, 0.2, 2.56, 1.32, 0.06, 0x1d2e3d, 23)
  for (let j = -4; j <= 4; j++) box(j * 0.28, 1.98, 0.25, 0.04, 1.32, 0.04, steel, metal)
  box(0, 1.28, 0.28, 2.68, 0.1, 0.34, steel, metal)
  box(-0.78, 1.92, 0.18, 0.68, 0.48, 0.04, 0x0f1f2a, 11)
  for (let r = -1; r <= 1; r++) box(-0.78, 1.92 + r * 0.11, 0.205, 0.56, 0.025, 0.02, mint, 20)
  text('TETRA SECURITY', 0, 3.02, 0.22, 2.48, 0.46, gold, 0x18222e)
  halo(0, 2.2, 0.6, 3.2, 2.0, '#72c6ff')

  // Painted armored bay box, center drive lane guide & chevron apron on the floor around Armored Truck.
  frame(40.2, B, 28.2)
  for (const s of [-1, 1]) {
    box(0, 0.018, s * 2.15, 7.4, 0.01, 0.14, amber, metal)
    box(s * 3.65, 0.018, 0, 0.14, 0.01, 4.4, amber, metal)
  }
  frame(31.5, B, 27.5)
  for (const s of [-1, 1]) box(0, 0.016, s * 2.4, 10.2, 0.01, 0.11, amber, metal)
  for (let j = -2; j <= 2; j++) box(j * 2.1, 0.018, 0, 1.0, 0.01, 0.22, amber, 1)
  cone(k, -2.2, 0, -1.8, false)
  // Outbreak storytelling: dropped bullion case, scuff & splinters near South breach window (35, 39).
  frame(35, B, 39, Math.PI)
  stamp(Ink.Spill, 1.2, 0.02, 1.8, 1.3, 0.85, -0.4, true)
  for (let j = 0; j < 6; j++)
    box((j - 2.5) * 0.4, 0.018, 0.6 + (j % 2) * 0.4, 0.38, 0.024, 0.06, 0x8a6139, 6, j * 0.7)
}

// ============================================================================
// 6. SUBSTATION — High-voltage coils, ceramic insulators, analog gauges,
//    overhead busbar conduits, cable trenches & power-reactive lights (kind 20).
// ============================================================================
export function hvGenerator(k: Kit, q: Fixture) {
  const { box, tube, text, halo } = k
  const inward = q.x < 0 ? 1 : -1
  // Heavy concrete anti-vibration plinth with safety yellow/black hazard base.
  box(0, 0.34, 0, 2.98, 0.68, 5.96, iron, 11)
  for (const s of [-1, 1]) box(s * 1.5, 0.18, 0, 0.04, 0.22, 5.92, amber, metal)
  // Finned copper & gunmetal HV transformer core.
  box(0, 1.76, 0, 1.92, 2.16, 5.42, rust, 11)
  box(0, 2.92, 0, 2.24, 0.24, 5.64, 0x27323d, 11)
  // Five vertical ribbed induction coils + reactive (kind 20) glowing energy rings along both flanks.
  for (let j = -2; j <= 2; j++) {
    const z = j * 1.04
    for (const f of [-1, 1]) {
      tube(f * 1.04, 1.86, z, 0.36, 2.02, iron, 11, 12)
      for (let a = 0; a < 5; a++) {
        const hot = a === 1 || a === 3
        tube(f * 1.04, 1.12 + a * 0.36, z, 0.4, 0.085, hot ? mint : copper, hot ? 20 : metal, 12)
      }
    }
    // Tall top-mounted ceramic HV insulator bushings & copper coil rings rising toward overhead busbars!
    if (j % 2 === 0) {
      tube(0, 3.88, z, 0.24, 1.68, copper, metal, 12, 0.18)
      for (let r = 0; r < 4; r++) tube(0, 3.26 + r * 0.36, z, 0.36, 0.09, ivory, 11, 12)
      tube(0, 4.82, z, 0.14, 0.42, mint, 20, 10)
      // Vertical steel riser connecting directly into overhead ceiling busbar gantry (y = 5.16).
      tube(0, 5.08, z, 0.07, 0.58, copper, metal, 8)
      halo(0, 4.55, z, 2.4, 2.2, '#4be2ff')
    }
  }
  // Analog metering & breaker panel on the south-facing end (+Z) + crisp DANGER sign.
  box(0, 1.78, 2.78, 1.92, 1.62, 0.16, 0x1d2630, 11)
  text('DANGER  •  11,000V', 0, 2.3, 2.88, 1.78, 0.38, cream, 0x7e1d14)
  for (const gx of [-0.52, 0, 0.52]) gauge(k, gx, 1.66, 2.88, 0.19, true)
  box(0, 1.18, 2.88, 1.46, 0.08, 0.05, mint, 20)
  // Inward-facing HV status strip & analog dial cluster facing the center walkway.
  box(inward * 0.98, 2.14, 0, 0.08, 0.36, 3.8, black, 11)
  box(inward * 1.02, 2.14, 0, 0.04, 0.14, 3.4, mint, 20)
  // North-facing plaque (rotated π so text reads left-to-right from the Power Switch side!).
  k.frame(q.x, B, q.z, Math.PI)
  box(0, 2.26, 2.75, 1.82, 0.48, 0.08, 0x1d2630, 11)
  text('HV COIL BANK', 0, 2.26, 2.805, 1.68, 0.38, mint, 0x162430)
}

export function hvSwitchgear(k: Kit, q: Fixture) {
  const { box, tube, panel, text, halo } = k
  // Central High-Voltage Switchgear & Grid Monitoring Island at (0, 31.6).
  box(0, 0.54, 0, 3.48, 1.08, 2.04, 0x232d38, 11)
  for (const y of [0.12, 1.04]) box(0, y, 0, 3.56, 0.07, 2.12, steel, metal)
  // South-facing panel (facing South breach windows, local +Z).
  box(0, 1.52, 0.54, 3.26, 1.02, 0.76, 0x25303d, 11)
  text('MAIN GRID  •  SWITCHGEAR', 0, 1.82, 0.94, 2.86, 0.34, mint, 0x14222c)
  for (let j = -2; j <= 2; j++) gauge(k, j * 0.56, 1.34, 0.94, 0.16, true)
  // Twin High-Voltage Capacitor & Insulator Towers rising behind the console to the ceiling busbar!
  for (const sx of [-1.06, 1.06]) {
    tube(sx, 2.85, 0.42, 0.26, 1.82, copper, metal, 12, 0.22)
    for (let r = 0; r < 4; r++) tube(sx, 2.22 + r * 0.36, 0.42, 0.38, 0.08, ivory, 11, 12)
    tube(sx, 3.88, 0.42, 0.18, 0.38, mint, 20, 10)
    tube(sx, 4.66, 0.42, 0.08, 1.32, copper, metal, 8)
  }
  // Horizontal copper cross-busbar linking the twin towers.
  box(0, 3.62, 0.42, 2.24, 0.12, 0.14, copper, metal)
  halo(0, 3.8, 0.42, 3.4, 2.2, '#46e4ff')
  // North-facing monitoring console (rotated π so gauges, oscilloscope & reactive phase lights face Power Switch!).
  k.frame(q.x, B, q.z, Math.PI)
  box(0, 1.38, 0.48, 3.26, 0.72, 0.68, 0x1b232d, 11)
  // Oscilloscope / grid load monitor (power-reactive waveform bars instead of arcade screen!).
  box(1.02, 1.42, 0.83, 0.92, 0.56, 0.03, 0x0d1b24, 11)
  for (let b = -3; b <= 3; b++) {
    const h = 0.12 + Math.abs(Math.sin(b * 1.2)) * 0.3
    box(1.02 + b * 0.11, 1.3 + h / 2, 0.85, 0.065, h, 0.02, b === 0 ? amber : mint, 20)
  }
  for (let j = 0; j < 3; j++) gauge(k, 0.18 - j * 0.56, 1.46, 0.835, 0.18, true)
  for (let j = 0; j < 3; j++)
    box(0.18 - j * 0.56, 1.16, 0.84, 0.36, 0.07, 0.04, j === 1 ? amber : mint, 20)
}

function substationDecor(k: Kit) {
  const { frame, box, tube, text, stamp, halo } = k
  // Recessed grated floor cable trenches with reactive glowing power conduits (kind 20)
  // linking West & East Generators, Central Switchgear & the Main Power Switch at (0, 19.55)!
  frame(0, B, 29)
  // Center north-south trench from Switchgear (z = 31.6 -> local +2.6) to Power Switch (z = 19.55 -> local -9.45).
  box(0, 0.014, -3.4, 0.98, 0.018, 12.2, 0x1c242e, 11)
  for (const dx of [-0.22, 0.22]) box(dx, 0.022, -3.4, 0.09, 0.012, 11.8, mint, 20)
  for (let j = -11; j <= 11; j++) box(0, 0.028, -3.4 + j * 0.52, 0.94, 0.01, 0.06, steel, metal)
  // Cross east-west trench linking West Generator (-7) <-> Center (0) <-> East Generator (+7).
  box(0, 0.014, 0, 12.2, 0.018, 0.96, 0x1c242e, 11)
  for (const dz of [-0.2, 0.2]) box(0, 0.022, dz, 11.6, 0.012, 0.09, mint, 20)
  for (let j = -11; j <= 11; j++) box(j * 0.52, 0.028, 0, 0.06, 0.01, 0.92, steel, metal)

  // Overhead conduit feeder bundle running north from the ceiling busbars straight down to Power Switch (0, 19.55)!
  for (const sx of [-0.42, 0, 0.42]) {
    box(sx, 5.16, -4.6, 0.11, 0.11, 9.6, sx === 0 ? copper : steel, metal)
    tube(sx, 3.62, -9.35, 0.055, 3.15, sx === 0 ? copper : steel, metal, 8)
  }
  box(0, 4.65, -9.35, 1.4, 0.16, 0.18, mint, 20)

  // Wall-mounted HV Breaker Cabinet on South Wall center (0, 38.68, safely between the ±4.9 breach windows!).
  frame(0, B, 38.68, Math.PI)
  box(0, 1.52, 0, 3.2, 2.68, 0.38, 0x25303d, 11)
  for (const y of [0.22, 2.82]) box(0, y, 0.02, 3.28, 0.08, 0.44, steel, metal)
  text('HV BREAKER  •  B1', 0, 2.52, 0.21, 2.68, 0.38, amber, 0x1c222a)
  for (let j = -2; j <= 2; j++) {
    const bx = j * 0.56
    gauge(k, bx, 1.92, 0.21, 0.16, true)
    box(bx, 1.22, 0.22, 0.16, 0.44, 0.08, j % 2 ? red : mint, 20)
    box(bx, 0.68, 0.22, 0.28, 0.12, 0.1, brass, metal)
  }
  for (const sx of [-0.9, 0.9]) tube(sx, 4.35, 0.04, 0.07, 2.95, copper, metal, 8)
  halo(0, 1.8, 0.65, 3.2, 2.2, '#46dcff')

  // Wall-mounted secondary relay panel on North-East wall (4.2, 19.28, east of Power Switch).
  frame(4.2, B, 19.28, 0)
  box(0, 1.62, 0, 2.4, 2.42, 0.34, 0x24303c, 11)
  text('AUX RELAY  •  02', 0, 2.48, 0.19, 2.1, 0.34, mint, 0x14222c)
  for (const gx of [-0.6, 0, 0.6]) gauge(k, gx, 1.82, 0.19, 0.16, true)
  for (const gx of [-0.6, 0, 0.6]) box(gx, 1.12, 0.19, 0.24, 0.36, 0.07, mint, 20)
  // Outbreak wear: knocked-over cable spool & splinters near South breach windows (±4.9, 39).
  frame(0, B, 29)
  stamp(Ink.Spill, -3.4, 0.022, 7.2, 1.5, 1.0, 0.35, true)
  cone(k, 3.2, 0, 6.8, true)
  for (const a of [-1, 1]) {
    frame(a * 4.9, B, 39, Math.PI)
    for (let j = 0; j < 5; j++)
      box((j - 2) * 0.42, 0.018, 0.62 + (j % 2) * 0.38, 0.36, 0.022, 0.055, 0x8a6139, 6, j * 0.9)
  }
}

// Entry points invoked by floor.ts (Deck 0) and works.ts (Deck B).
export function deckZeroRooms(k: Kit) {
  valetBay(k)
  highRollerDecor(k)
  sportsBookDecor(k)
}
export function deckBasementRooms(k: Kit) {
  loadingBayDecor(k)
  armoredDockDecor(k)
  substationDecor(k)
}
