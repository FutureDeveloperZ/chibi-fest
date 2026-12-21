import { casino } from '../../simulation/ammo'
import {
  B,
  coinDecks,
  devices,
  fittings,
  gates,
  rooms,
  U,
  type Wall,
  walls,
  windows,
} from '../../simulation/coin'
import { windowApproach } from './exterior'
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
} from './kit'
import { curvedStairs, grandStair } from './staircase'
import { goldenSun, planter } from './sun'

// White and black rabbits mark the main entrances, with a shorter, damaged
// pair on the far side of the central vault.
export function bunnies(k: Kit, x: number, y: number, z: number, angle = 0) {
  const { frame, tube, box, halo, oval } = k
  frame(x, y, z, angle)
  tube(0, 0.104, 0, 0.5, 0.208, gold, metal, 12, 0.45)
  tube(0, 0.601, 0, 0.364, 0.86, ivory, 11, 12, 0.307)
  for (let i = 0; i < 10; i++) {
    const a = (tau * i) / 10
    box(0.341 * Math.sin(a), 0.574, 0.341 * Math.cos(a), 0.055, 0.67, 0.04, brass, metal, a)
  }
  tube(0, 1.06, 0, 0.466, 0.143, gold, metal, 12, 0.518)
  tube(0, 1.139, 0, 0.45, 0.086, wine, cloth, 12)
  for (const side of [-1, 1]) {
    const white = side < 0,
      u = side * 0.21,
      fur = white ? 0xffead2 : 0x251b29,
      inner = white ? 0xfb9984 : 0x6c3045
    const ribbon = white ? 0x25202a : 0xe63561
    oval(u, 1.431, 0, 0.156, 0.24, 0.128, fur, 11)
    oval(u, 1.738, 0, 0.22, 0.209, 0.196, fur, 11, 10, 6)
    for (const e of [-1, 1]) {
      oval(u + e * 0.094, 2.067, 0, 0.061, 0.238, 0.065, fur, 11, 7, 5, 0, -e * 0.207)
      oval(u + e * 0.096, 2.081, 0.049, 0.03, 0.162, 0.023, inner, cloth, 6, 4, 0, -e * 0.207)
      oval(
        u + 0.087 * e,
        1.752,
        0.175,
        0.026,
        0.042,
        0.021,
        white ? 0x4c1912 : gold,
        white ? 11 : lamp,
        5,
        3,
      )
      oval(u + e * 0.076, 1.249, 0.063, 0.062, 0.104, 0.083, fur, 11, 6, 3)
      oval(u + e * 0.167, 1.461, 0.043, 0.059, 0.144, 0.053, fur, 11, 6, 4, 0, e * 0.446)
      box(u + e * 0.057, 1.535, 0.142, 0.081, 0.081, 0.041, ribbon, cloth, 0, 0.785)
    }
    oval(u, 1.705, 0.191, 0.022, 0.019, 0.024, inner, 11, 5, 3)
    oval(u, 1.531, 0.173, 0.031, 0.031, 0.029, gold, metal, 6, 3)
  }
  halo(0, 1.63, -0.11, 1.91, 2.35, '#ffcf70')
}

function salonWall(k: Kit, w: number) {
  const { box, tube, quad, halo } = k
  const panels = Math.ceil(w / 5),
    pitch = w / panels
  for (let i = 0; i < panels; i++) {
    const u = (i + 0.5) * pitch - w * 0.5,
      left = u - pitch * 0.5 + 0.057,
      r = pitch * 0.5 - 0.066
    quad(
      [u - r, 5.473, 0.166],
      [u + r, 5.473, 0.166],
      [u + r, 0.346, 0.166],
      [u - r, 0.346, 0.166],
      0x54151f,
      29,
    )
    box(u, 0.266, 0.2, pitch, 0.527, 0.099, 0x31141c, 6)
    for (const h of [0.188, 0.522, 5.18]) box(u, h, 0.252, pitch, 0.064, 0.122, brass, metal)
    box(left, 0.699, 0.276, 0.718, 1.395, 0.548, ivory, 11)
    box(left, 0.74, 0.562, 0.532, 0.904, 0.03, brass, metal)
    box(left, 0.74, 0.583, 0.428, 0.807, 0.031, ivory, 11)
    tube(left, 3.316, 0.261, 0.255, 3.884, ivory, 11, 10, 0.23)
    for (const d of [-0.13, 0, 0.13]) box(left + d, 3.331, 0.482, 0.037, 3.815, 0.07, 0x9f7139, metal)
    for (const y of [0.158, 1.353, 1.571, 5.018, 5.21])
      box(left, y, 0.258, 0.771, 0.157, 0.71, gold, metal)
    // Three narrow glass chambers sit in a turned brass wall bracket.
    box(u, 2.946, 0.252, 0.197, 1.58, 0.161, brass, metal)
    for (const h of [2.486, 2.929, 3.382]) {
      tube(u, h, 0.47, 0.134, 0.325, 0xffb740, lamp, 10)
      for (const f of [-1, 1]) {
        tube(u, h + f * 0.182, 0.47, 0.172, 0.072, gold, metal, 10)
        box(u + f * 0.097, h, 0.588, 0.022, 0.366, 0.022, gold, metal)
      }
    }
    for (const h of [2.254, 3.607]) tube(u, h, 0.47, 0.194, 0.104, gold, metal, 10)
    halo(u, 2.951, 0.621, 3.147, 3.785, '#ff901a')
    if (i === 0 && w > 4.5) k.stamp(Ink.Split, u + 1.17, 1.69, 0.187, 1.36, 1.758, 0.09)
  }
}

function tetraLanding(k: Kit, side: number) {
  const { frame, box, tube, halo, poster } = k
  const bay = (z: number) => frame(side * 3.2, 0, z, (-side * Math.PI) / 2)
  bay(-20.12)
  for (const h of [5.314, 5.648]) box(0, h, 0.183, 5.31, 0.092, 0.135, gold, metal)
  for (const z of [-22.64, -20.28, -17.81]) {
    bay(z)
    const floor = 0.6 * (z + 22.5),
      h = 5.71 - floor
    box(0, floor + h / 2, 0.17, 0.179, h, 0.111, brass, metal)
    for (const x of [-0.065, 0.065]) box(x, floor + h / 2, 0.236, 0.033, h, 0.048, gold, metal)
    for (const y of [floor + 0.388, 5.242, 5.56]) box(0, y, 0.201, 0.238, 0.148, 0.183, gold, metal)
  }
  bay(-21.445)
  poster(side < 0 ? 1 : 0, 0, 3.645, 0.194, 2.942)
  bay(-19.054)
  box(0, 4.077, 0.168, 1.036, 1.036, 0.046, gold, metal, 0, 0.785)
  box(0, 4.077, 0.198, 0.935, 0.935, 0.035, black, 11, 0, 0.785)
  tube(0, 4.077, 0.295, 0.098, 0.796, cream, lamp, 8)
  for (const h of [3.638, 4.516]) tube(0, h, 0.287, 0.159, 0.102, gold, metal, 8)
  halo(0, 4.068, 0.33, 2.27, 2.36)
}

// A bay at the end of a wall can turn into another pilaster, a gate or
// the back of a machine. Check the occupied space of the whole picture.
function roomForArt(w: Wall, x: number, z: number, r: number) {
  const { deck } = w
  if (Math.abs(x) < 4.2 && z < -34) return false
  if (deck === U && Math.abs(x) < 10 && Math.abs(z + 21) < 1.5) return false
  for (const other of walls) {
    if (other === w || other.deck !== deck || other.rail) continue
    const dx = other.X - other.x,
      dz = other.Z - other.z
    const t = Math.min(1, Math.max(0, ((x - other.x) * dx + (z - other.z) * dz) / (dx * dx + dz * dz)))
    if (Math.hypot(x - other.x - t * dx, z - other.z - t * dz) < r + 0.759) return false
  }
  for (const q of gates)
    if (q.deck === deck && Math.hypot(q.x - x, q.z - z) < r + q.span! / 2 + 0.54) return false
  for (const q of devices) if (q.deck === deck && Math.hypot(q.x - x, q.z - z) < r + 1.5) return false
  for (const f of fittings) {
    if (f.deck !== deck || f.h! < 1.44) continue
    const dx = Math.max(0, Math.abs(x - f.x) - f.w / 2),
      dz = Math.max(0, Math.abs(z - f.z) - f.d / 2)
    if (Math.hypot(dx, dz) < r + 0.438) return false
  }
  return true
}

// Closed front doors. The structural wall behind them remains the collision plane.
function marqueeDoors({ box, text, halo }: Kit) {
  const wood = 0x462226,
    dark = 0x1c1016,
    pane = 0x365263
  box(0, 2.92, 0.16, 5.4, 5.84, 0.045, dark, 6)
  for (const a of [-1, 1]) {
    const x = a * 1.1
    box(x, 1.96, 0.2, 2.17, 3.88, 0.068, wood, 6)
    // Recessed kick panels and divided, opaque night glass.
    for (const h of [0.79, 2.62]) {
      const height = h < 1 ? 0.99 : 1.86
      box(x, h, 0.242, 1.75, height, 0.028, h < 1 ? dark : pane, h < 1 ? 6 : 11)
      for (const b of [-1, 1]) {
        box(x + b * 0.887, h, 0.271, 0.046, height + 0.06, 0.04, brass, metal)
        box(x, h + (b * height) / 2, 0.272, 1.75, 0.046, 0.04, brass, metal)
      }
    }
    for (const d of [-0.43, 0, 0.43]) box(x + d, 2.62, 0.275, 0.041, 1.83, 0.052, brass, metal)
    for (const h of [2.24, 3.02]) box(x, h, 0.277, 1.72, 0.045, 0.055, brass, metal)
    box(x, 0.81, 0.269, 1.52, 0.78, 0.046, wood, 6)
    box(x, 0.14, 0.265, 2.09, 0.22, 0.038, brass, metal)
    box(x, 1.48, 0.274, 2.04, 0.073, 0.052, gold, metal)
    box(a * 0.214, 1.45, 0.304, 0.21, 0.83, 0.066, dark, metal)
    for (const h of [1.17, 1.73]) box(a * 0.214, h, 0.378, 0.084, 0.085, 0.16, brass, metal)
    box(a * 0.214, 1.45, 0.454, 0.089, 0.64, 0.087, gold, metal)
    box(a * 2.41, 2.66, 0.225, 0.36, 5.32, 0.17, wood, 6)
    for (const dx of [-0.12, 0, 0.12]) box(a * 2.41 + dx, 2.66, 0.329, 0.046, 5.31, 0.057, brass, metal)
    for (const y of [0.26, 3.95, 5.24]) box(a * 2.41, y, 0.305, 0.5, 0.14, 0.2, gold, metal)
  }
  box(0, 4.57, 0.207, 4.43, 1.02, 0.05, pane, 11)
  for (let i = -5; i <= 5; i++) box(i * 0.39, 4.57, 0.26, 0.048, 1, 0.065, brass, metal)
  for (const h of [3.97, 5.12, 5.38]) box(0, h, 0.27, 4.52, 0.11, 0.16, gold, metal)
  box(0, 4.53, 0.316, 2.98, 0.67, 0.128, wood, 6)
  text('COIN RUSH', 0, 4.53, 0.39, 2.84, 0.56, cream, 0x401521)
  for (const a of [-1, 1])
    for (let i = 0; i < 4; i++) {
      box(a * (1.7 + i * 0.29), 4.53, 0.32, 0.096, 0.1, 0.095, cream, lamp)
    }
  halo(0, 4.53, 0.43, 4.4, 1.28, '#ffb761')
}

export function architecture(k: Kit) {
  const { frame, box, text, poster, quad, ring, tube, rand, halo } = k
  for (const y of coinDecks) {
    k.slab(y, false)
    k.slab(y, true)
  }
  for (const w of walls) {
    const { x, z, X, Z, deck, rail } = w,
      dx = X - x,
      dz = Z - z,
      len = Math.hypot(dx, dz)
    if (len < 0.02) continue
    const mid = (x + X) / 2,
      back = (z + Z) / 2
    const reverse = deck === 0 && x > 0 && x === X && x === 14.5 && dz > 0
    frame(mid, deck, back, Math.atan2(dz, -dx) + (reverse ? Math.PI : 0))
    if (rail) {
      box(0, -0.16, 0, len + 0.05, 0.36, 0.35, 0x3b161b, 6)
      balustrade(k, len)
      box(0, -0.48, 0, len + 0.07, 0.5, 0.48, 0x5a1822, cloth)
      for (const h of [-0.26, -0.72]) box(0, h, 0, len + 0.11, 0.075, 0.52, gold, metal)
      const count = Math.ceil(len / 2.76)
      for (let j = 0; j < count; j++) {
        k.panel(
          ((j + 0.5) * len) / count - len / 2,
          -0.48,
          -0.246,
          len / count,
          0.41,
          k.label('acanthus'),
        )
      }
      continue
    }
    const basement = deck === B
    const valetWall = deck === 0 && Math.max(x, X) <= -19.9 && Math.min(z, Z) >= 20.5
    const valetShutterWall = valetWall && Math.abs(z - 37) < 0.05 && Math.abs(Z - 37) < 0.05
    const loadingShutterWall =
      basement &&
      Math.abs(x + 46.5) < 0.05 &&
      Math.abs(X + 46.5) < 0.05 &&
      Math.min(z, Z) >= 19.5 &&
      Math.max(z, Z) <= 34.5
    const armoredShutterWall =
      basement &&
      Math.abs(x - 46.5) < 0.05 &&
      Math.abs(X - 46.5) < 0.05 &&
      Math.min(z, Z) >= 19.5 &&
      Math.max(z, Z) <= 34.5
    const liftShaftWall = Math.max(z, Z) < -35.8 && Math.max(Math.abs(x), Math.abs(X)) <= 3.6
    const stairShaftSide =
      basement &&
      (Math.abs(x) === 28 || Math.abs(x) === 32) &&
      x === X &&
      Math.min(z, Z) >= 12 &&
      Math.max(z, Z) <= 21
    const tone = liftShaftWall
      ? 0x1f252e
      : basement
        ? 0x415263
        : valetWall
          ? 0x3a414c
          : deck === U
            ? 0x5c1924
            : 0x6b1b24
    if (stairShaftSide) {
      // Keep stair shaft walls & trim strictly on the room side so nothing pokes inside x = ±28..±32.
      box(0, 2.978, 0.11, len + 0.04, 6.018, 0.22, tone, 11)
      box(0, 0.56, 0.14, len + 0.02, 1.12, 0.16, black, 11)
      for (const y of [0.13, 1.14, 5.46, 5.78]) box(0, y, 0.17, len + 0.02, 0.095, 0.18, steel, metal)
    } else if (liftShaftWall) {
      // Flush elevator shaft lining with zero pilasters, trim, or sconces encroaching into cabin travel volume.
      box(0, 2.978, -0.08, len + 0.06, 6.04, 0.22, tone, 11)
      continue
    } else {
      box(0, 2.978, 0, len + 0.04, 6.018, 0.29, tone, basement || valetWall ? 11 : 8)
    }
    if (deck === 0 && z === 39 && Z === 39 && x < 0 && X > 0) {
      marqueeDoors(k)
      // Preserve the two old bays' decal draws so other walls keep their seeded dressing.
      for (let bay = 0; bay < 2; bay++)
        if (rand() < 0.28) {
          rand()
          rand()
          rand()
          if (rand() < 0.43) rand()
        }
      continue
    }
    // The Tetra Hall transom crosses these walls. Trim just the landing
    // and the rising stair here, leaving the bays behind the jambs empty.
    if (deck === 0 && Math.abs(x) === 3.2 && x === X && Math.max(z, Z) === -17.5) {
      tetraLanding(k, Math.sign(x))
      continue
    }
    if (
      deck === 0 &&
      Math.abs(mid) < 14.6 &&
      Math.abs(mid) > 3.4 &&
      back > -8.3 &&
      back < 8 &&
      len > 1.9
    ) {
      salonWall(k, len)
      continue
    }
    if (!stairShaftSide) {
      box(0, 0.56, 0, len + 0.03, 1.12, 0.36, basement || valetWall ? black : 0x321417, 11)
      for (const y of [0.13, 1.14, 5.46, 5.78])
        box(0, y, 0, len + 0.035, 0.095, 0.44, basement ? steel : valetWall ? brass : gold, metal)
    }
    if (valetWall && !valetShutterWall) {
      // Industrial-luxury concrete bumper rails with brushed brass trim.
      box(0, 0.78, 0.2, len - 0.06, 0.14, 0.09, 0x22262e, 11)
      box(0, 0.78, 0.25, len - 0.08, 0.045, 0.03, 0xd89f36, metal)
    }
    if (len < 1.9 || valetShutterWall || loadingShutterWall || armoredShutterWall) continue
    const count = Math.ceil(len / 4.6),
      span = len / count
    for (let i = 0; i < count; i++) {
      const u = (i + 0.5) * span - len / 2
      box(
        u,
        3.32,
        0.161,
        span - 0.24,
        3.93,
        0.03,
        basement ? 0x374155 : valetWall ? 0x2e3540 : 0x4b131b,
        basement || valetWall ? 10 : 8,
      )
      for (const a of [-1, 1]) {
        box(u + a * (span / 2 - 0.13), 3.31, 0.185, 0.038, 3.97, 0.052, valetWall ? steel : gold, metal)
        box(u, 3.31 + a * 1.98, 0.185, span - 0.22, 0.05, 0.052, valetWall ? steel : gold, metal)
      }
      const t = u - span / 2,
        px = mid - (u * dx) / len,
        pz = back - (u * dz) / len
      const tx = mid - (t * dx) / len,
        tz = back - (t * dz) / len
      const chalk =
        casino.some(([y, x, z]) => deck === y && Math.hypot(px - x, pz - z) < 1.65) ||
        devices.some((q) => q.chalkHeight && q.deck === deck && Math.hypot(px - q.x, pz - q.z) < 1.65)
      const nearSill = windows.some((q) => q.deck === deck && Math.hypot(q.x - tx, q.z - tz) < 1.88)
      const nearStairMouth = Math.abs(Math.abs(tx) - 30) < 2.65 && tz >= 11.4 && tz <= 21.6
      const blockedBay =
        (deck === 0 &&
          ((Math.abs(px - 32) < 0.8 && Math.abs(pz + 18.6) < 2.4) ||
            (Math.abs(px - 31.5) < 0.8 && pz > 3.2 && pz < 12.2))) ||
        (basement &&
          ((Math.abs(pz - 39) < 0.8 && Math.abs(px) < 3.5) ||
            (Math.abs(pz - 19) < 0.8 && px > 2.2 && px < 6.8) ||
            (px < -25 && pz < -24 && pz > -34)))
      const blockedPilaster =
        deck === 0 &&
        ((Math.abs(tx - 31.5) < 0.8 && tz > 3.6 && tz < 11.8) ||
          (Math.abs(tx - 32) < 0.8 && Math.abs(tz + 18.6) < 1.6))
      if (valetWall) {
        if (!nearStairMouth) {
          box(t, 2.9, 0.22, 0.32, 5.76, 0.38, 0x4c5460, 11)
          for (const h of [0.38, 0.66, 0.94])
            box(t, h, 0.42, 0.36, 0.09, 0.05, h === 0.66 ? black : 0xd89f36, metal)
          for (const h of [1.14, 5.42]) box(t, h, 0.25, 0.4, 0.14, 0.44, steel, metal)
        }
        for (const y of [4.62, 5.02])
          box(u, y, 0.27, span - 0.16, 0.14, 0.18, y > 4.8 ? steel : 0x664935, 11)
      } else if (!basement) {
        // Warm cream/ivory classical fluted columns with gleaming gold bases & capitals (NIKKE Coin Rush signature).
        if (!nearStairMouth && !blockedPilaster) {
          box(t, 2.9, 0.22, 0.31, 5.76, 0.39, ivory, 11)
          for (const d of [-0.1, 0, 0.1]) box(t + d, 2.94, 0.431, 0.034, 4.67, 0.045, gold, metal)
          for (const h of [0.39, 1.14, 5.36, 5.66]) box(t, h, 0.25, 0.48, 0.22, 0.5, gold, metal)
        }
        if (
          !blockedBay &&
          span > 2.24 &&
          i % 3 === 1 &&
          rand() > 0.35 &&
          !(Math.abs(mid) < 8 && back < -25 && back > -35) &&
          !(deck === 0 && back > 19 && Math.abs(mid) < 10.1) &&
          !(deck === U && Math.abs(mid) < 17 && back < -30)
        ) {
          const premium = deck === U || back < -25
          const id = (premium ? 4 : 0) + Math.floor(rand() * 4),
            aspect = premium ? 0.75 : 0.5
          const h = Math.min(3.35, (span - 0.79) / aspect)
          // Consume the same random draws so other rooms retain their artwork.
          if (!chalk) {
            if (roomForArt(w, px, pz, (h * aspect) / 2)) poster(id, u, 3.25, 0.236, h)
            else
              for (const side of [-1, 1])
                box(u, 3.24 + side * 0.32, 0.201, 0.394, 0.394, 0.025, brass, metal, 0, 0.785)
          }
        } else if (!blockedBay && !chalk) {
          for (const a of [-1, 1])
            for (const b of [-1, 1])
              box(u + a * 0.39, 3.3 + b * 0.74, 0.203, 0.047, 1.7, 0.046, gold, metal, 0, a * b * 0.48)
        }
      } else {
        if (!nearStairMouth) box(t, 2.88, 0.22, 0.32, 5.79, 0.41, steel, 11)
        for (const y of [4.54, 4.85, 5.19])
          box(u, y, 0.31, span, 0.21, 0.24, y > 4.6 ? steel : 0x924833, 11)
        if (!blockedBay && rand() > 0.54 && span > 2.6) {
          const title = rand() > 0.42 ? 'TETRA  •  B1' : 'STAFF ONLY'
          if (roomForArt(w, px, pz, 1.06)) text(title, u, 2.35, 0.22, 2.12, 0.53, cream, 0x203344)
        }
      }
      if (!blockedBay && span > 2.35 && rand() < 0.28) {
        const x = u + rand() - 0.5
        const mark = rand() < 0.45 ? Ink.Print : Ink.Split,
          rotation = rand() - 0.5
        if (!chalk) k.stamp(mark, x, 1.75, 0.19, 1.13, 1.1, rotation)
        if (rand() < 0.43) k.stamp(Ink.Warning, u, 0.72, 0.194, 0.55, 0.69, rand() * 0.54 - 0.27)
      }
      if (i % 2 === 0) {
        const on = rand() > 0.12
        if (nearSill || nearStairMouth || blockedPilaster) continue
        box(t, 3.2, 0.52, 0.34, 1.08, 0.28, basement || valetWall ? black : brass, metal)
        for (const a of [-0.08, 0, 0.08])
          box(
            t + a,
            3.2,
            0.67,
            0.065,
            0.84,
            0.055,
            on ? (basement ? mint : valetWall ? 0xffe8c2 : cream) : brass,
            on ? lamp : metal,
          )
        if (on) halo(t, 3.24, 0.77, 2.4, 2.8, basement ? '#56ceff' : valetWall ? '#ffd498' : '#ffa240')
      }
    }
  }
  // The open atrium has its own high canopy above both landings.
  frame(0, 0, 0)
  box(0, 11.95, 0.53, 52, 0.24, 37.34, 0x3b1a1c, 11)
  // The south wall follows the footprint above the booths all the way up.
  // A rectangular cap here used to cross the curved stair windows.
  frame(0, 0, 19, Math.PI)
  box(0, 8.833, 0, 12.29, 6.099, 0.32, 0x43161c, 8)
  for (const h of [5.974, 6.264, 11.42, 11.66]) box(0, h, 0, 12.46, 0.11, 0.51, gold, metal)
  box(0, 8.843, 0.224, 8.1, 1.981, 0.218, black, 11)
  k.art(8, 0, 8.843, 0.341, 7.911, 1.775)
  for (const a of [-1, 1]) {
    frame(a * 14.5, 0, 11.964)
    box(0, 5.94, 0, 0.55, 11.95, 0.65, 0x381624, 8)
    frame(10.25 * a, 0, 15.4, -a * (Math.PI - Math.atan2(7.2, 8.5)))
    const width = Math.hypot(8.5, 7.2)
    box(0, 8.823, 0, width + 0.21, 6.149, 0.314, 0x41131d, 8)
    for (const y of [5.984, 6.218, 11.42, 11.671])
      box(0, y, 0.034, width + 0.22, 0.109, 0.462, gold, metal)
    for (let j = -2; j <= 2; j++) {
      box(j * 2.631, 8.821, 0.201, 0.128, 5.428, 0.162, brass, metal)
      if (j < 2) {
        const u = j * 2.631 + 1.316
        box(u, 8.83, 0.201, 2.245, 4.611, 0.075, black, 11)
        if (j === -2 || j === 1) k.art(9, u, 8.91, 0.242, 2.036, 1.357)
        else poster(j === -1 ? 0 : 1, u, 8.83, 0.284, 3.808)
      }
    }
  }
  frame(0, 0, 0)
  for (const r of [5, 8, 10, 12]) ring(0, 11.7, 2, r, 0.14, gold)
  for (let i = 0; i < 24; i++) box(0, 11.73, 2, 0.09, 0.1, 24, brass, metal, (i * tau) / 24)
  // Recesses for the breach boards. The side reveals hide spawning actors.
  for (const q of windows) {
    const n = q.normal!
    frame(q.x, q.deck!, q.z, Math.atan2(n.x, n.z))
    box(0, 0.21, 0, 2.7, 0.42, 0.48, black, 11)
    box(0, 4.25, 0, 2.66, 3.36, 0.39, black, 11)
    for (const a of [-1, 1]) {
      box(a * 1.35, 1.51, 0, 0.19, 2.95, 0.52, brass, 3)
    }
    windowApproach(k, q)
    box(0, 2.56, 0.22, 2.95, 0.17, 0.34, gold, metal)
    if (rand() < 0.4) k.stamp(Ink.Warning, rand() - 0.5, 3.94, 0.223, 0.68, 0.85, rand() * 0.4 - 0.2)
    if (rand() < 0.63) k.stamp(Ink.Spill, 0, 0.013, 0.97, 2.6, 1.45, rand() - 0.5, true)
    text('QUARANTINE', 0, 3.22, 0.254, 2.036, 0.43, 0xfbbb83, 0x521524)
  }
  for (const [name, y, x, z] of rooms) {
    if (
      [
        'Golden Sun',
        'Grand Stair',
        'Red Carpet',
        'Counting Ring',
        'Marquee',
        'Tetra Hall',
        'Bunny Bar',
        'Arcade',
      ].includes(name)
    )
      continue
    if (y === U && z > 15 && Math.abs(x) > 23) continue
    frame(x, y, z)
    if (name === 'Mirror Maze' || name === 'Dressing Room') {
      // Closed Art-Deco coffered ceiling frame proportioned to the gallery with mitered corners & rosettes.
      const hw = 5.3,
        hd = 6.4
      for (const a of [-1, 1]) {
        box(0, 5.68, a * hd, hw * 2 + 0.24, 0.27, 0.26, black, 11)
        box(0, 5.52, a * hd, hw * 2 + 0.16, 0.045, 0.14, gold, metal)
        box(a * hw, 5.68, 0, 0.26, 0.27, hd * 2 + 0.24, black, 11)
        box(a * hw, 5.52, 0, 0.14, 0.045, hd * 2 + 0.16, gold, metal)
        // Interior cross-ties dividing the ceiling into three finished bays above the mirrors.
        box(0, 5.68, a * 2.6, hw * 2 - 0.16, 0.24, 0.22, black, 11)
        box(0, 5.54, a * 2.6, hw * 2 - 0.22, 0.04, 0.11, brass, metal)
        for (const b of [-1, 1]) {
          box(a * hw, 5.62, b * hd, 0.42, 0.34, 0.42, gold, metal)
          box(a * hw, 5.62, b * 2.6, 0.34, 0.3, 0.34, brass, metal)
        }
      }
      for (const r of [2.1, 2.45]) ring(0, 5.79, 0, r, 0.06, gold, metal, 36)
    } else {
      // Mitered closed coffer frame with corner brass bosses (no overhanging stub ends).
      for (const a of [-1, 1]) {
        box(0, 5.68, a * 3.8, 11.64, 0.27, 0.24, black, 11)
        box(0, 5.52, a * 3.8, 11.56, 0.04, 0.12, brass, metal)
        box(a * 5.7, 5.68, 0, 0.24, 0.27, 7.84, black, 11)
        box(a * 5.7, 5.52, 0, 0.12, 0.04, 7.76, brass, metal)
        for (const b of [-1, 1]) box(a * 5.7, 5.62, b * 3.8, 0.36, 0.32, 0.36, brass, metal)
      }
    }
    if (name === 'Valet Garage') {
      // Industrial-luxury garage steel ceiling grid, HVAC ducting & warm linear LED bay lights (no casino chandelier!).
      for (const zOff of [-3.4, 0, 3.4]) {
        box(0, 5.68, zOff, 12.4, 0.28, 0.26, 0x2a313a, 11)
        box(0, 5.52, zOff, 12.3, 0.04, 0.12, steel, metal)
      }
      for (const xOff of [-4.8, 0, 4.8]) {
        box(xOff, 5.68, 0, 0.26, 0.28, 9.2, 0x2a313a, 11)
      }
      // Overhead galvanized HVAC exhaust duct along the north-center drive lane.
      box(0, 5.32, -2.2, 11.6, 0.44, 0.64, steel, 11)
      for (let j = -2; j <= 2; j++) box(j * 2.4, 5.32, -2.2, 0.09, 0.5, 0.72, 0x262d36, metal)
      // Twin rows of luxury linear garage LED light bays.
      for (const u of [-3.6, 3.6])
        for (const v of [-1.8, 2.2]) {
          box(u, 5.34, v, 3.4, 0.18, 0.68, 0x1e242c, 11)
          box(u, 5.23, v, 3.1, 0.05, 0.46, 0xfff0d4, lamp)
          box(u, 5.29, v, 3.46, 0.04, 0.74, brass, metal)
          halo(u, 5.12, v, 3.8, 1.9, '#ffe1ad')
        }
    } else if (name === 'Sports Book') {
      // Bespoke 4-sided suspended Art-Deco Sportsbook Odds Ring & Jumbotron canopy.
      for (const a of [-1, 1]) {
        box(0, 5.68, a * 5.2, 10.8, 0.27, 0.24, black, 11)
        box(0, 5.52, a * 5.2, 10.7, 0.04, 0.12, gold, metal)
        box(a * 5.3, 5.68, 0, 0.24, 0.27, 10.6, black, 11)
        box(a * 5.3, 5.52, 0, 0.12, 0.04, 10.5, gold, metal)
      }
      for (const a of [-1, 1])
        for (const b of [-1, 1]) tube(a * 1.95, 5.22, b * 1.95, 0.055, 1.25, brass, metal, 8)
      box(0, 4.28, 0, 4.36, 0.96, 4.36, black, 11)
      for (const hy of [3.78, 4.78]) box(0, hy, 0, 4.48, 0.09, 4.48, gold, metal)
      box(0, 3.72, 0, 3.4, 0.06, 3.4, cream, lamp)
      halo(0, 3.62, 0, 6.2, 3.4, '#ffcb72')
      const faces: [number, string][] = [
        [0, 'LIVE ODDS  •  TETRA'],
        [Math.PI / 2, 'DERBY  7:3  •  CUP 2:1'],
        [Math.PI, 'SPORTS BOOK  •  777'],
        [-Math.PI / 2, 'PARLAY  •  POST TIME'],
      ]
      for (const [rot, label] of faces) {
        frame(x, y, z, rot)
        text(label, 0, 4.28, 2.21, 3.96, 0.68, mint, 0x122624)
        box(0, 3.84, 2.22, 4.1, 0.05, 0.04, 0x42e8a8, 20)
      }
      frame(x, y, z)
    } else if (name === 'High Roller') {
      // Ornate VIP coffered dome ring & gilded crystal chandelier centered over the roulette pit.
      for (const a of [-1, 1]) {
        box(0, 5.68, a * 4.8, 10.8, 0.27, 0.24, black, 11)
        box(0, 5.52, a * 4.8, 10.7, 0.05, 0.14, gold, metal)
        box(a * 5.3, 5.68, 0, 0.24, 0.27, 9.8, black, 11)
        box(a * 5.3, 5.52, 0, 0.14, 0.05, 9.7, gold, metal)
        for (const b of [-1, 1]) box(a * 5.3, 5.62, b * 4.8, 0.42, 0.34, 0.42, gold, metal)
      }
      for (const r of [2.4, 2.85]) ring(0, 5.78, -1.4, r, 0.07, gold, metal, 40)
      chandelier(k, 0, 5.8, -1.4, 1.85)
    } else if (name === 'Loading Bay') {
      // Overhead industrial steel bridge crane I-beam, trolley hoist & warm high-bay fixtures.
      for (const a of [-1, 1]) {
        box(a * 6.8, 5.62, 0, 0.32, 0.36, 13.6, 0x27313c, 11)
        box(a * 6.8, 5.42, 0, 0.18, 0.08, 13.6, 0xdc9a2e, metal)
      }
      // Yellow traveling crane bridge spanning east-west across the bay.
      box(0, 5.26, -1.2, 13.8, 0.46, 0.42, 0xdc9a2e, metal)
      for (const f of [-1, 1]) box(0, 5.26, -1.2 + f * 0.22, 13.6, 0.09, 0.06, black, 11)
      // Chain hoist trolley carriage suspended on the girder (bottom stays above y = 4.45).
      box(-2.4, 4.88, -1.2, 1.18, 0.44, 0.86, 0x262d36, 11)
      tube(-2.4, 4.58, -1.2, 0.18, 0.26, brass, metal, 10)
      for (const u of [-4.2, 3.4])
        for (const v of [-3.4, 3.4]) {
          tube(u, 5.52, v, 0.05, 0.62, steel, metal, 8)
          tube(u, 5.16, v, 0.52, 0.22, 0x252f3a, 11, 12, 0.22)
          tube(u, 5.02, v, 0.36, 0.08, 0xffdca0, lamp, 12)
          halo(u, 4.85, v, 4.6, 2.4, '#ffc57a')
        }
    } else if (name === 'Armored Dock') {
      // Heavy armored security ceiling trusses, armored light cages & reactive security beacons.
      for (const zOff of [-4.2, 0, 4.2]) {
        box(0, 5.64, zOff, 14.2, 0.32, 0.28, 0x222c36, 11)
        box(0, 5.46, zOff, 14.0, 0.05, 0.12, steel, metal)
      }
      for (const u of [-4.2, 4.2]) {
        box(u, 5.32, 0, 1.12, 0.28, 6.4, 0x1d252e, 11)
        for (const j of [-0.3, 0, 0.3]) box(u + j, 5.14, 0, 0.09, 0.06, 5.8, 0xb8ebff, lamp)
        box(u, 5.18, 3.3, 0.28, 0.22, 0.28, mint, 20)
        box(u, 5.18, -3.3, 0.28, 0.22, 0.28, mint, 20)
        halo(u, 5.02, 0, 4.6, 2.2, '#8ad4ff')
      }
    } else if (name === 'Substation') {
      // High-voltage overhead busbar gantry & power-reactive lighting strips.
      for (const a of [-1, 1]) {
        box(a * 5.8, 5.62, 0, 0.32, 0.34, 11.6, 0x242e38, 11)
        box(0, 5.62, a * 4.6, 12.2, 0.32, 0.34, 0x242e38, 11)
      }
      // Twin heavy copper/steel overhead feeder busbars bridging East & West generators.
      for (const bz of [-2.4, 0, 2.4]) {
        box(0, 5.16, bz, 13.6, 0.12, 0.14, 0xb86838, metal)
        for (const bx of [-4.2, -1.4, 1.4, 4.2]) tube(bx, 5.38, bz, 0.09, 0.36, ivory, 11, 8)
      }
      for (const u of [-2.8, 2.8]) {
        box(u, 5.32, 0, 0.96, 0.24, 5.4, black, 11)
        for (const j of [-0.24, 0, 0.24]) box(u + j, 5.16, 0, 0.09, 0.06, 4.8, mint, 20)
        halo(u, 5.05, 0, 4.2, 2.0, '#52e6ff')
      }
    } else if (y !== B) chandelier(k, 0, 5.8, 0, 1.55)
    else
      for (const u of [-3, 3]) {
        box(u, 5.3, 0, 1, 0.28, 5, black, 11)
        for (const j of [-0.26, 0, 0.26]) box(u + j, 5.12, 0, 0.09, 0.06, 4.5, mint, lamp)
        halo(u, 5.05, 0, 4, 1.8, '#6fd8ff')
      }
  }
  for (const side of [-1, 1]) {
    frame(side * 20, U, -6.68)
    chandelier(k, 0, 5.81, 0, 1.14)
    for (const u of [-3.6, 3.6]) {
      chandelier(k, u, 5.81, -6.19, 0.684)
      chandelier(k, u, 5.81, 4.02, 0.691)
    }
    for (const [x, z] of [
      [15.21, 1.872],
      [25.85, -13.666],
      [8.172, -8.477],
      [25.47, 0.765],
    ]) {
      frame(side * x, U, z)
      planter(k, 0, 0, 0, 1.142)
    }
    frame(3.936 * side, 0, -6.446)
    planter(k, 0, 0, 0)
  }
  grandStair(k)
  stairs(k)
  indoorShell(k)
}
// Cheap single-mesh indoor backing so distance-culled interior rooms stay
// fog-colored rather than leaking sky, without enclosing the outdoor terraces.
function indoorShell(k: Kit) {
  const { frame, quad, box } = k
  for (const w of walls) {
    if (w.rail) continue
    const { x, z, X, Z, deck } = w,
      dx = X - x,
      dz = Z - z,
      len = Math.hypot(dx, dz)
    if (len < 0.02) continue
    const col = deck === B ? 0x222c38 : 0x32141a
    frame((x + X) / 2, deck, (z + Z) / 2, Math.atan2(dz, -dx), false, 'shell')
    quad(
      [-len / 2 - 0.06, 5.94, 0],
      [len / 2 + 0.06, 5.94, 0],
      [len / 2 + 0.06, -0.06, 0],
      [-len / 2 - 0.06, -0.06, 0],
      col,
      11,
    )
  }
  for (const q of windows) {
    const n = q.normal!
    frame(q.x, q.deck!, q.z, Math.atan2(n.x, n.z), false, 'shell')
    const col = q.deck === B ? 0x1a222b : 0x1b1218
    // Inset transom above the breach window opening (y = 2.72..5.94) so culled window cells never leak sky.
    quad([-1.36, 5.94, 0], [1.36, 5.94, 0], [1.36, 2.72, 0], [-1.36, 2.72, 0], col, 11)
    quad([-1.62, 2.86, -6.2], [1.62, 2.86, -6.2], [1.62, -0.06, -6.2], [-1.62, -0.06, -6.2], col, 11)
    for (const a of [-1, 1])
      quad(
        [a * 1.62, 2.86, -6.2],
        [a * 1.62, 2.86, -0.15],
        [a * 1.62, -0.06, -0.15],
        [a * 1.62, -0.06, -6.2],
        col,
        11,
      )
    quad([-1.62, 2.86, -6.2], [1.62, 2.86, -6.2], [1.62, 2.86, -0.15], [-1.62, 2.86, -0.15], col, 11)
    quad([-1.62, -0.06, -6.2], [1.62, -0.06, -6.2], [1.62, -0.06, -0.15], [-1.62, -0.06, -0.15], col, 11)
  }
  // Inset permanent transoms above every doorway gate (y = height..5.94, strictly above the playable opening).
  for (const q of gates) {
    const n = q.normal!,
      hw = q.span! / 2 + 0.1,
      h = q.name === 'Black Vault' ? 3.84 : 3.21
    const col = q.deck === B ? 0x222c38 : 0x32141a
    frame(q.x, q.deck!, q.z, Math.atan2(n.x, n.z), false, 'shell')
    quad([-hw, 5.94, 0], [hw, 5.94, 0], [hw, h, 0], [-hw, h, 0], col, 11)
  }
  // Atrium high canopy roof, upper south atrium walls, lift shaft cap and deep ground basin.
  frame(0, 0, 0, 0, false, 'shell')
  quad(
    [-26.2, 12.08, -18.2],
    [26.2, 12.08, -18.2],
    [26.2, 12.08, 19.3],
    [-26.2, 12.08, 19.3],
    0x2a1418,
    11,
  )
  quad([-50, -6.22, -42], [50, -6.22, -42], [50, -6.22, 42], [-50, -6.22, 42], 0x161c24, 11)
  quad([-2.5, 12.05, -40.2], [2.5, 12.05, -40.2], [2.5, -6.2, -40.2], [-2.5, -6.2, -40.2], 0x181c24, 11)
  for (const a of [-1, 1]) {
    quad(
      [a * 2.5, 12.05, -40.2],
      [a * 2.5, 12.05, -36],
      [a * 2.5, -6.2, -36],
      [a * 2.5, -6.2, -40.2],
      0x181c24,
      11,
    )
  }
  for (const a of [-1, 1]) {
    frame(10.25 * a, 0, 15.4, -a * (Math.PI - Math.atan2(7.2, 8.5)), false, 'shell')
    const width = Math.hypot(8.5, 7.2) + 0.3
    quad(
      [-width / 2, 12.05, 0],
      [width / 2, 12.05, 0],
      [width / 2, 5.8, 0],
      [-width / 2, 5.8, 0],
      0x2e1218,
      11,
    )
  }
  frame(0, 0, 19, Math.PI, false, 'shell')
  quad([-6.3, 12.05, 0], [6.3, 12.05, 0], [6.3, 5.8, 0], [-6.3, 5.8, 0], 0x2e1218, 11)
  // Outer backing around both service stair shafts C and D.
  for (const a of [-1, 1]) {
    frame(a * 30, 0, 21, 0, false, 'shell')
    quad(
      [-2.06, -0.16, -9.08],
      [2.06, -0.16, -9.08],
      [2.06, -0.16, -7.28],
      [-2.06, -0.16, -7.28],
      0x1c232c,
      11,
    )
    quad(
      [-2.06, -0.16, -7.3],
      [2.06, -0.16, -7.3],
      [2.06, 5.86, 0.06],
      [-2.06, 5.86, 0.06],
      0x1c232c,
      11,
    )
    for (const u of [-2.05, 2.05]) {
      quad([u, -6.2, -9.08], [u, -6.2, -7.28], [u, -0.14, -7.28], [u, -0.14, -9.08], 0x1c232c, 11)
      quad([u, -6.2, -7.3], [u, -0.2, 0.06], [u, 5.86, 0.06], [u, -0.14, -7.3], 0x1c232c, 11)
    }
  }
}
function balustrade(k: Kit, w: number) {
  const { box } = k
  for (const y of [0.09, 0.96]) box(0, y, 0, w + 0.02, 0.08, 0.14, gold, metal)
  box(0, 0.84, 0, w + 0.02, 0.04, 0.09, brass, metal)
  const n = Math.max(1, Math.ceil(w / 0.92)),
    step = w / n
  for (let i = 0; i <= n; i++) {
    const x = i * step - w / 2
    box(x, 0.53, 0, 0.072, 0.92, 0.072, gold, metal)
    if (i < n) {
      const mid = x + step / 2,
        diag = Math.hypot(step - 0.08, 0.76),
        ang = Math.atan2(0.76, step - 0.08)
      box(mid, 0.48, 0, diag, 0.038, 0.038, gold, metal, 0, ang)
      box(mid, 0.48, 0, diag, 0.038, 0.038, gold, metal, 0, -ang)
    }
  }
}
function stairs(k: Kit) {
  const { box, frame, quad, text } = k
  for (const a of [-1, 1]) {
    curvedStairs(k, a)
    const id = a < 0 ? 'C' : 'D'
    const upName = a < 0 ? 'VALET GARAGE' : 'NIGHT MARKET'
    const downName = a < 0 ? 'LOADING BAY' : 'ARMORED DOCK'
    frame(a * 30, 0, 21)
    for (let j = 0; j < 30; j++) {
      box(0, -0.2 * j - 0.21, -0.3 * j - 0.15, 4, 0.41, 0.31, steel, 10)
      box(0, -0.2 * j, -0.3 * j - 0.275, 4, 0.028, 0.054, j % 3 ? brass : cream, j % 3 ? metal : lamp)
    }
    // Continuous stairwell side liners matching the flat-then-sloped ceiling profile (zero 0.15m sky gap).
    for (const u of [-1.99, 1.99]) {
      quad([u, -6.3, -9.06], [u, -6.3, -7.28], [u, -0.15, -7.28], [u, -0.15, -9.06], 0x364758, 11)
      quad([u, -6.3, -7.3], [u, -0.3, 0.06], [u, 5.86, 0.06], [u, -0.15, -7.3], 0x364758, 11)
      // Inset sloped handrails and illuminated strip stopping cleanly inside both portal jambs.
      for (const h of [0.13, 0.97, 3.32]) {
        const z0 = -8.75,
          z1 = -0.25,
          yA = h + (6 * z0) / 9,
          yB = h + (6 * z1) / 9
        quad(
          [u * 0.95, yA, z0],
          [u * 0.95, yB, z1],
          [u * 0.95, yB + 0.09, z1],
          [u * 0.95, yA + 0.09, z0],
          h > 3 ? mint : gold,
          h > 3 ? lamp : metal,
        )
      }
    }
    // Solid flat soffit over the lower stair mouth (y = -0.17..-0.05) seals the 0.15m B1 ceiling gap
    // and hides the overlapping Deck 0 Aquarium/Sports Book corner cleanly above the ceiling.
    box(0, -0.11, -8.18, 4.12, 0.12, 1.84, 0x242c36, 11)
    // Vertical fascia lip at the flat-to-slope transition and sloped soffit up to Deck 0 ceiling (y = 5.85).
    box(0, -0.12, -9.02, 4.12, 0.14, 0.14, steel, metal)
    quad(
      [-2.04, -0.16, -7.3],
      [2.04, -0.16, -7.3],
      [2.04, 5.86, 0.05],
      [-2.04, 5.86, 0.05],
      0x242c36,
      11,
    )
    // Top architectural portal jambs and opaque header cabinet at z = 21 (Deck 0).
    for (const u of [-2.06, 2.06]) {
      box(u, 2.92, 0.02, 0.26, 5.88, 0.48, 0x242c36, 11)
      for (const h of [0.16, 1.14, 4.2, 5.62]) box(u, h, 0.02, 0.32, 0.11, 0.54, brass, metal)
    }
    box(0, 4.98, 0.02, 4.34, 1.76, 0.38, 0x1d232b, 11)
    for (const h of [4.08, 5.84]) box(0, h, 0.02, 4.4, 0.09, 0.44, brass, metal)
    // South-facing top sign (seen approaching stair C/D from Valet Garage / Night Market to go DOWN).
    text(id + '  ▼  ' + downName, 0, 4.82, 0.23, 3.62, 0.7, mint, 0x142636)
    // North-facing top sign (seen climbing UP stairs C/D toward Deck 0).
    frame(a * 30, 0, 21, Math.PI)
    text(id + '  ▲  ' + upName, 0, 4.72, 0.21, 3.62, 0.68, cream, 0x2b121c)

    // Bottom suspended opaque double-sided directional sign at z = 12 (Deck B).
    // Separate front (North) and back (South) faces separated by a solid dark housing: zero mirrored text.
    frame(a * 30, B, 12, Math.PI)
    box(0, 3.96, 0.18, 3.26, 0.78, 0.26, 0x1b222a, 11)
    for (const h of [3.56, 4.36]) box(0, h, 0.18, 3.34, 0.07, 0.31, steel, metal)
    for (const sx of [-1.38, 1.38]) box(sx, 5.1, 0.18, 0.08, 1.56, 0.09, steel, metal)
    // North face (seen in B1 approaching stair C/D to go UP).
    text(id + '  ▲  ' + upName, 0, 3.96, 0.325, 3.08, 0.62, cream, 0x2b121c)
    // South face (seen descending stair C/D from Deck 0 toward B1).
    frame(a * 30, B, 12, 0)
    text(id + '  ▼  ' + downName, 0, 3.96, -0.035, 3.08, 0.62, mint, 0x142636)
  }
}
export function chandelier(k: Kit, x: number, y: number, z: number, r: number) {
  const { tube, ring, box, halo } = k
  tube(x, y - 0.51, z, 0.058, 1.07, brass, metal, 8)
  for (const m of [1, 0.62, 0.3]) {
    const h = y - 2.17 + m * 1.26
    tube(x, h, z, r * m, 0.135, gold, metal, 28)
    ring(x, h - 0.075, z, r * m, 0.083, cream, lamp, 32)
    const n = Math.ceil(m * 22)
    for (let i = 0; i < n; i++) {
      const a = (tau * i) / n,
        u = x + Math.sin(a) * m * r * 0.91,
        v = z + Math.cos(a) * m * r * 0.91
      box(
        u,
        h - 0.2,
        v,
        0.082,
        i % 2 ? 0.42 : 0.62,
        0.082,
        i % 3 ? cream : gold,
        i % 3 ? lamp : metal,
        a,
      )
    }
  }
  halo(x, y - 1.65, z, 5, 3)
}

export function grandHall(k: Kit) {
  const { frame, box, tube, ring, halo, text, poster, rand } = k
  frame(0, 0, 0)
  // The runner starts at the entrance and wraps the wheel.
  box(0, 0.013, 21.25, 3.96, 0.025, 29.3, wine, cloth)
  box(0, 0.013, -5, 6.18, 0.025, 3.06, wine, cloth)
  for (const a of [-1, 1])
    for (const x of [1.68, 1.88]) {
      box(x * a, 0.032, 21.25, 0.056, 0.012, 29.3, gold, metal)
      box(a * (x + 1.094), 0.032, -5, 0.056, 0.012, 3.06, gold, metal)
    }
  for (let i = 0; i < 24; i++) {
    const z = 22.5 + i * 0.69
    for (const a of [-1, 1]) box(a * 1.79, 0.043, z, 0.1, 0.008, 0.1, brass, metal, 0.78)
  }
  // Layered marquee, illuminated proscenium and brass ticket booths.
  frame(0, 0, 22.4)
  for (const a of [-1, 1]) {
    for (const x of [2.68, 7.24]) {
      tube(a * x, 2.86, 0, 0.38, 5.72, black, 11, 12)
      for (let j = 0; j < 12; j++)
        tube(
          a * x + 0.37 * Math.cos((tau * j) / 12),
          2.9,
          0.37 * Math.sin((tau * j) / 12),
          0.034,
          5.2,
          brass,
          metal,
          6,
        )
      for (const h of [0.22, 0.46, 3.41, 4.95, 5.37, 5.64])
        tube(a * x, h, 0, 0.51, 0.16, gold, metal, 12)
    }
    box(a * 4.96, 2.93, 0, 4.6, 5.85, 0.37, black, 11)
    poster(a < 0 ? 0 : 1, a * 4.96, 3.04, 0.24, 4.23)
    for (const x of [3.52, 6.4]) {
      box(a * x, 2.97, 0.23, 0.07, 4.38, 0.07, gold, metal)
      box(a * x, 2.97, 0.24, 0.265, 0.265, 0.12, gold, metal, 0, 0.785)
    }
    for (const h of [0.46, 5.36]) box(a * 4.96, h, 0.216, 4.55, 0.09, 0.11, gold, metal)
    halo(a * 4.96, 5.23, 0.45, 3.9, 1.45)
    if (a === 1) k.stamp(Ink.Warning, 5.3, 0.67, 0.284, 0.82, 0.83, -0.24)
    for (let j = 0; j < 12; j++)
      box(a * (2.95 + j * 0.35), 5.5, 0.19, 0.24, 0.12 + (j % 4) * 0.14, 0.27, brass, metal)
  }
  box(0, 4.27, 0.02, 6.02, 1.8, 0.84, black, 11)
  k.art(8, 0, 4.29, 0.579, 5.59, 1.253)
  text('TETRA LINE', 0, 5.42, 0.53, 3.38, 0.64, cream)
  for (const a of [-1, 1]) k.art(9, a * 2.12, 5.42, 0.53, 0.87, 0.58)
  for (const y of [3.5, 5.05])
    for (let j = -14; j <= 14; j++) {
      box(j * 0.2, y, 0.486, 0.092, 0.092, 0.09, cream, lamp)
      if (!(j % 5)) halo(j * 0.2, y, 0.58, 1, 1)
    }
  frame(0, 0, 30.5)
  chandelier(k, 0, 5.83, 0, 2.25)
  for (const r of [2.6, 3.1, 3.22]) ring(0, 5.79, 0, r, 0.069, gold)
  for (const a of [-1, 1]) {
    box(a * 5.8, 5.67, 0, 0.26, 0.32, 13.8, black, 11)
    box(a * 5.8, 5.49, 0, 0.11, 0.065, 13.8, brass, metal)
    for (let i = 0; i < 4; i++) {
      box(a * 4.96, 5.53, -5.5 + i * 3.5, 9.92, 0.17, 0.32, black, 11)
      box(a * 4.96, 5.43, -5.5 + i * 3.5, 9.92, 0.045, 0.087, gold, metal)
    }
  }
  goldenSun(k)
  frame(0, 0, 3)
  chandelier(k, 0, 11.81, 0, 3.6)

  for (const a of [-1, 1]) {
    bunnies(k, a * 2.68, 0, 23.35, 0)
    bunnies(k, a * 11.27, 0, -4.64, -a * 0.76)
    bunnies(k, a * 13.89, 0, 7.561, -a * 1.91)
    bunnies(k, a * 3.1, B, -10.2, Math.PI)
    frame(0, 0, -33.54)
    box(5.44 * a, 3.15, 0, 3.68, 4.32, 0.22, black, 11)
    poster(a < 0 ? 4 : 5, 5.44 * a, 3.15, 0.17, 3.7)
    text('Mustang', 5.44 * a, 0.93, 0.263, 2.43, 0.41)
  }
  bunnies(k, 4.2, B, 6.8, -2.4)
}
