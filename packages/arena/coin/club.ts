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
  tau,
  wine,
  type XYZ,
} from './kit'
import { skyClubSuites } from './suites'
import { terraces } from './terrace'

// Segmented Art-Deco arched mirror glass (view-responsive kind 23) with
// curved gold arch molding, diamond keystone crest and sunburst spandrels.
function archedMirror(
  k: Kit,
  u: number,
  baseY: number,
  archY: number,
  rx: number,
  ry: number,
  gz: number,
  vanity: boolean,
  crack: boolean,
  b: number,
) {
  const { box, quad, oval, tube, stamp } = k
  const h = archY - baseY
  // Lower rectangular mirror pane + upper curved arch fan (kind 23 reflective glass).
  quad([u - rx, archY, gz], [u + rx, archY, gz], [u + rx, baseY, gz], [u - rx, baseY, gz], 0xd6e2e8, 23)
  const segs = 12
  for (let j = 0; j < segs; j++) {
    const a0 = (Math.PI * j) / segs,
      a1 = (Math.PI * (j + 1)) / segs
    const p0: XYZ = [u + Math.cos(a0) * rx, archY + Math.sin(a0) * ry, gz]
    const p1: XYZ = [u + Math.cos(a1) * rx, archY + Math.sin(a1) * ry, gz]
    quad([u, archY, gz], p0, p1, p1, 0xd6e2e8, 23)
    // Curved gold outer arch molding + inner brass fillet.
    const mx = (p0[0] + p1[0]) / 2,
      my = (p0[1] + p1[1]) / 2
    const dx = p1[0] - p0[0],
      dy = p1[1] - p0[1],
      len = Math.hypot(dx, dy)
    const tilt = Math.atan2(dy, dx)
    const nx = Math.cos((a0 + a1) / 2),
      ny = Math.sin((a0 + a1) / 2)
    box(mx + nx * 0.055, my + ny * 0.055, gz + 0.018, len + 0.04, 0.095, 0.075, gold, metal, 0, tilt)
    box(mx + nx * 0.012, my + ny * 0.012, gz + 0.026, len + 0.03, 0.032, 0.042, brass, metal, 0, tilt)
  }
  // Vertical side frames & sill molding.
  for (const s of [-1, 1]) {
    box(u + s * (rx + 0.052), baseY + h / 2, gz + 0.016, 0.105, h + 0.04, 0.075, gold, metal)
    box(u + s * (rx + 0.012), baseY + h / 2, gz + 0.024, 0.034, h + 0.02, 0.044, brass, metal)
  }
  box(u, baseY - 0.032, gz + 0.02, rx * 2 + 0.2, 0.072, 0.085, gold, metal)
  // Art-Deco diamond keystone & miniature sunburst fan at the arch apex.
  box(u, archY + ry + 0.065, gz + 0.035, 0.18, 0.18, 0.075, gold, metal, 0, Math.PI / 4)
  box(u, archY + ry + 0.065, gz + 0.055, 0.1, 0.1, 0.045, cream, lamp, 0, Math.PI / 4)
  for (const ang of [-0.55, -0.28, 0.28, 0.55]) {
    box(
      u + Math.sin(ang) * 0.16,
      archY + ry + 0.11 + Math.cos(ang) * 0.04,
      gz + 0.02,
      0.024,
      0.18,
      0.032,
      brass,
      metal,
      0,
      -ang,
    )
  }
  // Optional spiderweb crack + glinting glass shards on ledge below.
  if (crack) {
    stamp(Ink.Split, u + b * 0.14, baseY + h * 0.58, gz + 0.018, rx * 1.65, h * 1.05, 0.16 * b)
    for (let j = 0; j < 5; j++) {
      box(
        u + b * 0.14 + (j - 2) * 0.18,
        baseY - 0.02,
        gz + 0.12 + (j % 2) * 0.05,
        0.09,
        0.012,
        0.06,
        0xd6e2e8,
        23,
        0.5 * j,
      )
    }
  }
  // Hollywood rounded vanity bulbs hugging both sides and curving around the arch.
  if (vanity) {
    for (let j = 0; j < 5; j++) {
      const by = baseY + 0.16 + (j * (h - 0.24)) / 4
      for (const s of [-1, 1]) {
        const dead = j === 2 && s < 0 && b < 0
        tube(u + s * (rx + 0.052), by, gz + 0.055, 0.038, 0.035, brass, metal, 6)
        oval(
          u + s * (rx + 0.052),
          by,
          gz + 0.088,
          0.044,
          0.044,
          0.044,
          dead ? 0x4c423a : cream,
          dead ? metal : lamp,
          7,
          4,
        )
      }
    }
    for (let j = 1; j <= 5; j++) {
      const ang = (Math.PI * j) / 6
      const bx = u + Math.cos(ang) * (rx + 0.055),
        by = archY + Math.sin(ang) * (ry + 0.055)
      const dead = j === 3 && b > 0 && crack
      oval(bx, by, gz + 0.088, 0.044, 0.044, 0.044, dead ? 0x4c423a : cream, dead ? metal : lamp, 7, 4)
    }
  }
}

// Detailed attached makeup vanity props sitting on the marble counter (within ±0.54 depth).
function vanityProps(k: Kit, u: number, counterY: number, z0: number, b: number) {
  const { box, tube, oval, rand } = k
  // Faceted perfume atomizers with gold necks & tiny squeeze bulbs.
  for (let i = 0; i < 2; i++) {
    const px = u + b * (0.34 + i * 0.22),
      pz = z0 + 0.04 - (i % 2) * 0.03
    const tone = i === 0 ? 0xb82448 : 0xde9c42
    box(px, counterY + 0.08, pz, 0.095, 0.15, 0.075, tone, 11, 0.2 * i)
    tube(px, counterY + 0.185, pz, 0.024, 0.06, gold, metal, 6)
    oval(px + 0.045, counterY + 0.18, pz, 0.035, 0.028, 0.028, wine, cloth, 6, 3)
  }
  // Gold powder compact (open hinged lid) + crimson lipstick tubes.
  const cx = u - b * 0.42
  tube(cx, counterY + 0.018, z0 + 0.06, 0.075, 0.032, gold, metal, 10)
  box(cx, counterY + 0.068, z0 + 0.01, 0.11, 0.095, 0.018, gold, metal, 0, -0.22)
  for (let i = 0; i < 2; i++) {
    const lx = u - b * (0.18 - i * 0.08)
    tube(lx, counterY + 0.042, z0 + 0.08, 0.018, 0.084, black, 11, 6)
    tube(lx, counterY + 0.096, z0 + 0.08, 0.014, 0.034, i ? 0xc81f3b : 0xe85a72, 11, 6)
  }
  // Brass jewelry tray & ivory tissue box or single-rose bud vase.
  if (b > 0) {
    box(u + 0.08, counterY + 0.012, z0 + 0.03, 0.28, 0.02, 0.16, gold, metal)
    box(u + 0.08, counterY + 0.024, z0 + 0.03, 0.24, 0.012, 0.12, wine, cloth)
    // Miniature rose bud vase.
    tube(u - 0.68, counterY + 0.095, z0 + 0.01, 0.038, 0.19, ivory, 11, 8, 0.024)
    oval(u - 0.68, counterY + 0.22, z0 + 0.01, 0.045, 0.045, 0.045, 0xc81d45, cloth, 6, 3)
  } else {
    // Ivory tissue box + knocked-over perfume bottle for subtle outbreak realism.
    box(u + 0.1, counterY + 0.055, z0 + 0.02, 0.24, 0.1, 0.13, ivory, 11, 0.08)
    box(u + 0.1, counterY + 0.12, z0 + 0.02, 0.08, 0.05, 0.04, 0xfaf0df, cloth, 0.2)
    if (rand() < 0.65) {
      box(u - 0.62, counterY + 0.032, z0 + 0.06, 0.14, 0.055, 0.055, 0xb82448, 11, 0.45)
    }
  }
}

// Ornate Art-Deco Mirror Maze partition or VIP Dressing Room vanity island.
// Fits strictly within the collision footprint (w = 1.1m, d = 5.0m, h = 3.0m).
function mirrorPavilion(k: Kit, f: Fixture, idx: number) {
  const { frame, box, tube, oval, halo, stamp } = k
  const vanity = f.style === 'vanity'
  const bodyTone = vanity ? 0x3a1420 : 0x221319
  const dadoTone = vanity ? 0x581928 : 0x4a1420
  const counterTone = vanity ? ivory : 0x5e232c

  // Unified structural core & sculpted illuminated endcaps at both ±Z ends.
  frame(f.x, U, f.z)
  // Stepped ebony/burgundy core & top cornice crown.
  box(0, 1.52, 0, 0.64, 3.04, 4.82, bodyTone, 11)
  box(0, 0.42, 0, 0.78, 0.84, 4.88, bodyTone, 11)
  for (const y of [0.1, 0.78, 2.98, 3.1]) box(0, y, 0, y > 2.5 ? 0.84 : 0.82, 0.075, 4.94, gold, metal)
  box(0, 3.04, 0, 0.78, 0.14, 4.88, bodyTone, 11)
  // Sculpted Art-Deco illuminated endcaps on both ±Z ends (replaces flat dark box ends!).
  for (const s of [-1, 1]) {
    const ez = s * 2.42
    box(0, 1.54, ez, 0.74, 3.06, 0.16, bodyTone, 11)
    for (const a of [-1, 1]) box(a * 0.34, 1.54, ez + s * 0.04, 0.09, 3.02, 0.1, brass, metal)
    // Vertical Art-Deco frosted glass light column in brass rings.
    tube(0, 1.76, ez + s * 0.09, 0.085, 1.58, vanity ? 0xffcc88 : cream, lamp, 10)
    for (let j = 0; j < 5; j++) tube(0, 1.02 + j * 0.37, ez + s * 0.09, 0.115, 0.048, gold, metal, 10)
    box(0, 0.56, ez + s * 0.08, 0.36, 0.36, 0.05, gold, metal, 0, Math.PI / 4)
    box(0, 0.56, ez + s * 0.1, 0.22, 0.22, 0.04, dadoTone, 8, 0, Math.PI / 4)
    // Stepped gold finial crown on top of each endcap.
    box(0, 3.18, ez, 0.52, 0.12, 0.22, gold, metal)
    oval(0, 3.3, ez, 0.1, 0.1, 0.1, cream, lamp, 7, 4)
    halo(0, 1.82, ez + s * 0.28, 1.8, 2.2, vanity ? '#ffaa66' : '#ffd07a')
  }
  // Subtle outbreak storytelling on one lower plinth flank (clear of the endcap diamond).
  if (idx === 1) {
    frame(f.x, U, f.z, Math.PI / 2)
    stamp(vanity ? Ink.Warning : Ink.Escape, 0, 0.46, 0.425, 0.38, 0.44, 0.11)
  }

  // Both reflective faces (facing East and West aisles).
  for (const a of [-1, 1]) {
    frame(f.x, U, f.z, (a * Math.PI) / 2)
    // Recessed crimson/burgundy dado panels with gold frames on lower cabinet.
    for (const b of [-1, 1]) {
      const u = b * 1.12
      box(u, 0.45, 0.4, 1.88, 0.54, 0.035, dadoTone, 8)
      for (const s of [-1, 1]) {
        box(u + s * 0.95, 0.45, 0.42, 0.04, 0.58, 0.04, gold, metal)
        box(u, 0.45 + s * 0.28, 0.42, 1.94, 0.04, 0.04, gold, metal)
      }
      if (vanity) {
        // Brass drawer pulls on vanity cabinetry.
        for (const dx of [-0.44, 0.44]) tube(u + dx, 0.58, 0.44, 0.042, 0.028, gold, metal, 8)
      }
    }
    // Ledge / polished ivory-marble vanity counter (stays inside ±0.54 half-width).
    box(0, 0.845, 0.43, 4.88, 0.09, 0.24, counterTone, vanity ? 11 : 6)
    box(0, 0.892, 0.43, 4.9, 0.025, 0.25, gold, metal)

    // Fluted brass pilasters between and flanking the two arches + Art-Deco sconces.
    for (const px of [-2.22, 0, 2.22]) {
      box(px, 1.92, 0.37, 0.17, 2.08, 0.12, brass, metal)
      for (const d of [-0.045, 0.045]) box(px + d, 1.92, 0.435, 0.024, 1.96, 0.03, gold, metal)
      if (!vanity) {
        // Sleek Art-Deco glass tube sconce on the mirror pilasters.
        tube(px, 2.08, 0.48, 0.055, 0.62, cream, lamp, 8)
        for (const hy of [1.74, 2.42]) tube(px, hy, 0.48, 0.082, 0.058, gold, metal, 8)
        if (px === 0) halo(px, 2.08, 0.62, 2.4, 2.2, '#ffba62')
      }
    }

    // Twin tall arched gold mirrors.
    for (const b of [-1, 1]) {
      const u = b * 1.12
      const crack = (idx + b + (a > 0 ? 1 : 0)) % 3 === 0
      archedMirror(k, u, 0.93, 2.3, 0.84, 0.54, 0.36, vanity, crack, b)
      if (vanity) {
        stamp(b > 0 ? Ink.Blanc : Ink.Noir, u + b * 0.52, 1.58, 0.386, 0.38, 0.68, b * 0.18)
        halo(u, 2.52, 0.66, 2.2, 1.3, '#ffa96d')
        vanityProps(k, u, 0.905, 0.4, b)
      }
    }
  }
}

// Themed floor runners & localized outbreak wear for Mirror Maze and Dressing Room.
function wingsDecor(k: Kit) {
  const { frame, box, stamp, rand } = k
  for (const a of [-1, 1]) {
    const vanity = a > 0
    frame(a * 39, U, -5)
    // Woven Art-Deco aisle runners along the main passages (flat y = 0.012, clean mitered edges).
    const runnerTone = vanity ? 0x5e1934 : 0x761727
    for (const u of [-2.0, 2.0]) {
      box(u, 0.012, 0.35, 1.45, 0.014, 12.3, runnerTone, cloth)
      for (const s of [-1, 1]) box(u + s * 0.75, 0.016, 0.35, 0.045, 0.01, 12.3, gold, metal)
    }
    for (const u of [-5.8, 5.8]) {
      box(u, 0.012, 0.8, 1.3, 0.014, 9.8, runnerTone, cloth)
      for (const s of [-1, 1]) box(u + s * 0.67, 0.016, 0.8, 0.045, 0.01, 9.8, gold, metal)
      for (const s of [-1, 1]) box(u, 0.016, 0.8 + s * 4.92, 1.38, 0.01, 0.045, gold, metal)
    }
    // Cross runners connecting north & south passages (edge-aligned cleanly with center aisle runners).
    for (const [z, w] of [
      [-6.5, 8.0],
      [7.2, 10.0],
    ]) {
      box(0, 0.012, z, w, 0.014, 1.35, runnerTone, cloth)
      const outer = z < 0 ? -1 : 1
      box(0, 0.016, z + outer * 0.7, w, 0.01, 0.045, gold, metal)
      for (const s of [-1, 1]) box(s * (w / 2 + 0.02), 0.016, z, 0.045, 0.01, 1.42, gold, metal)
    }
    // Scattered playing cards & admission tickets in the aisles.
    for (let j = 0; j < 8; j++) {
      const u = (j % 2 ? -2.0 : 2.0) + (rand() - 0.5) * 1.6,
        v = (rand() - 0.5) * 12.2
      stamp(
        j % 3 === 0 ? Ink.Admit : j % 2 ? Ink.Ace : Ink.Queen,
        u,
        0.02 + j * 0.0006,
        v,
        j % 3 === 0 ? 0.24 : 0.13,
        j % 3 === 0 ? 0.14 : 0.18,
        rand() * tau,
        true,
      )
    }
    // Fallen glass slivers on the floor beneath cracked mirror bays.
    for (const [gx, gz] of [
      [-4.1, -2.2],
      [0.1, -7.8],
      [4.1, -1.8],
    ]) {
      for (let j = 0; j < 5; j++) {
        box(
          gx + a * (0.68 + rand() * 0.32),
          0.015,
          gz + (rand() - 0.5) * 1.4,
          0.11,
          0.01,
          0.07,
          0xd6e2e8,
          23,
          rand() * tau,
        )
      }
    }
    // Broken wood splinters & faint scuff directly below the outer breach window at (a*47, -6).
    frame(a * 47, U, -6, (-a * Math.PI) / 2)
    for (let j = 0; j < 7; j++) {
      const u = (rand() - 0.5) * 2.0,
        v = 0.35 + rand() * 1.35,
        len = 0.26 + rand() * 0.34
      box(u, 0.018, v, len, 0.022, 0.055, j % 2 ? 0x9e643a : 0x6e4429, 6, rand() * tau)
    }
  }
}

export function skyClub(k: Kit) {
  const { frame, box, tube, ring, halo, text, poster } = k
  let mirrorIdx = 0,
    vanityIdx = 0
  for (const f of fittings) {
    if (f.deck !== U) continue
    if (f.style === 'mirror') mirrorPavilion(k, f, mirrorIdx++)
    if (f.style === 'vanity') mirrorPavilion(k, f, vanityIdx++)
  }
  wingsDecor(k)
  // Moon Stage has a fan of gilded organ pipes and two velvet wings. The
  // centre aisle remains clear all the way to the lift behind the console.
  frame(0, U, -31)
  tube(0, 0.064, 0, 5.96, 0.117, 0x4e183c, cloth, 64)
  for (const r of [2.62, 4.5, 5.61, 5.82]) ring(0, 0.134, 0, r, 0.061, gold, metal, 64)
  for (let j = 0; j < 36; j++)
    ring(
      0,
      0.134,
      0,
      4.418,
      1.68,
      j % 2 ? wine : 0x4b1432,
      cloth,
      3,
      (j * tau) / 36 + 0.005,
      ((j + 1) * tau) / 36 - 0.005,
    )
  for (const f of [-1, 1]) {
    frame(f * 12.436, U, -36.91, -f * 0.42)
    for (let i = -5; i <= 5; i++) {
      const h = 5.538 - 0.36 * Math.abs(i)
      tube(i * 0.628, h / 2, 0, 0.309, h, i % 2 ? brass : 0x7b294a, i % 2 ? metal : cloth, 10)
      tube(i * 0.628, h - 0.11, 0, 0.326, 0.135, gold, metal, 10)
    }
    poster(f < 0 ? 6 : 7, 0, 3.14, 0.445, 3.89)
    frame(f * 6.89, U, -21.84, Math.PI)
    box(0, 3.53, -0.1, 3.94, 2.79, 0.17, black, 11)
    box(0, 4.92, 0, 4.01, 0.116, 0.22, gold, metal)
    k.art(9, 0, 3.53, 0, 3.78, 2.58)
  }
  frame(0, U, -31)
  box(0, 4.513, 0, 10.9, 0.993, 0.314, black, 11)
  text('Moon Stage', 0, 4.531, 0.174, 7.146, 1.126, 0xffbcdd)
  for (const a of [-1, 1]) {
    k.art(9, a * 4.548, 4.513, 0.176, 1.418, 0.946)
    for (const x of [2, 5.36]) tube(x * a, 5.175, 0, 0.071, 1.359, brass, metal, 8)
  }
  frame(0, U, 23)
  for (const a of [-1, 1]) {
    poster(a < 0 ? 0 : 1, a * 4.73, 2.97, -2.04, 3.82)
    halo(a * 4.73, 5.151, -1.965, 3, 1.15)
  }
  for (const r of [2.08, 2.31]) ring(0, 0.036, 0, r, 0.073, gold, metal)
  // Roof Garden, Pool Terrace, exterior enclosure & multi-layer night skyline.
  terraces(k)
  skyClubSuites(k)
}
