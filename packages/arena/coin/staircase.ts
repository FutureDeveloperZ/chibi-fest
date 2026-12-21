import { U } from '../../simulation/coin'
import { black, brass, cloth, cream, gold, ivory, type Kit, lamp, metal, wine, type XYZ } from './kit'
import { planter } from './sun'

// Gilt newels and red runners are continuous through the half landing. The
// front and return stair pitches match the surfaces sampled in coin-path.
function newel(k: Kit, x: number, y: number, z: number) {
  const { tube, oval, halo } = k
  tube(x, y + 0.55, z, 0.149, 1.1, ivory, 11, 8, 0.123)
  for (const h of [0.11, 0.24, 0.93, 1.02])
    tube(x, y + h, z, h === 0.11 ? 0.225 : 0.178, 0.097, gold, metal, 8)
  oval(x, y + 1.19, z, 0.145, 0.166, 0.145, cream, lamp, 8, 4)
  halo(x, y + 1.18, z, 1.39, 1.44, '#ffb342')
}
function flight(k: Kit, width: number, rise: number, openFront = false) {
  const { box, quad } = k
  const n = 16,
    h = 3 / n,
    d = 5 / n,
    w = width / 2
  for (let j = 0; j < n; j++) {
    const y = rise + j * h,
      z = -(j + 0.5) * d
    box(0, y + h * 0.5, z, width, h + 0.005, d + 0.006, ivory, 11)
    box(0, y + h * 0.5 + 0.012, z + 0.009, width - 0.82, h + 0.024, d + 0.009, wine, cloth)
    box(0, y + h + 0.012, z + d * 0.5, width - 0.78, 0.018, 0.043, brass, metal)
    for (const a of [-1, 1]) box(a * (w - 0.57), y + h + 0.027, z, 0.047, 0.012, d + 0.006, gold, metal)
  }
  for (const a of [-1, 1]) {
    const u = a * (w - 0.149),
      rail = a * (w - (openFront ? 0.19 : 0.378)),
      ground = rise > 0 ? -0.25 : -0.1
    quad([u, ground, 0], [u, ground, -5], [u, rise + 3, -5], [u, rise, 0], 0x4b151d, 8)
    for (const [offset, breadth, depth, col] of [
      [0.03, 0.27, 0.4, ivory],
      [0.19, 0.077, 0.415, gold],
      [0.82, 0.057, 0.082, brass],
      [1, 0.087, 0.137, gold],
    ]) {
      // Terminate the front balustrade at the solid cheek of the landing.
      const end = openFront && offset > 0.5 ? 1.75 : 5,
        top = rise + offset + end * 0.6
      const mid = offset > 0.5 ? rail : u
      for (const s of [-1, 1]) {
        const x = mid + (s * depth) / 2,
          y = rise + offset
        quad([x, y, 0], [x, y + breadth, 0], [x, top + breadth, -end], [x, top, -end], col, metal)
      }
      const y = rise + offset + breadth
      quad(
        [mid - depth / 2, y, 0],
        [mid + depth / 2, y, 0],
        [mid + depth / 2, top + breadth, -end],
        [mid - depth / 2, top + breadth, -end],
        col,
        metal,
      )
    }
    for (let j = 1; j < 8; j++) {
      const v = j / 8
      if (!openFront || 5 * v < 1.75)
        box(rail, rise + 3 * v + 0.58, -5 * v, 0.064, 0.87, 0.064, gold, metal)
    }
    newel(k, rail, rise, 0)
    if (!openFront) newel(k, rail, rise + 3, -5)
  }
}
export function grandStair(k: Kit) {
  const { frame, box, tube, text, art, halo, poster } = k
  frame(0, 0, -6.5)
  flight(k, 7, 0, true)
  frame(0, 0, -14.5)
  box(0, 1.49, 0, 7, 3, 6, wine, cloth)
  for (const a of [-1, 1]) {
    box(a * 3.23, 3, 0.1, 0.06, 0.025, 5.8, gold, metal)
    // The balcony fascia runs along both legs of the corner. Seal the
    // return all the way to its slab, including the wedge above the treads.
    box(a * 6, 2.979, 3, 5.042, 6.044, 0.29, 0x511525, 8)
    for (const y of [5.042, 5.181]) box(a * 6, y, 2.839, 5.036, 0.054, 0.059, gold, metal)
    for (let j = 0; j < 4; j++) {
      const x = a * (3.613 + j * 0.92),
        h = 1.994 - j * 0.552
      box(x, 5.042 - h / 2, 2.826, 0.088, h, 0.071, brass, metal)
    }
    // Fill the full height beneath the two overhanging gallery corners.
    box(a * 3.5, 2.984, 4.617, 0.29, 6.017, 3.326, 0x541525, 8)
    frame(a * 3.5, 0, -9.875, (-a * Math.PI) / 2)
    for (const u of [-1.525, 1.525]) {
      box(u, 3, 0.166, 0.143, 5.827, 0.156, brass, metal)
      for (const y of [2.61, 5.214]) box(u, y, 0.196, 0.222, 0.125, 0.221, gold, metal)
    }
    for (const y of [2.539, 5.227]) box(0, y, 0.163, 3.137, 0.093, 0.06, gold, metal)
    box(0, 3.924, 0.19, 1.827, 1.319, 0.061, brass, metal)
    box(0, 3.924, 0.239, 1.731, 1.229, 0.066, black, 11)
    art(9, 0, 3.924, 0.281, 1.705, 1.137)
    frame(3.5 * a, 0, -14.5, (-a * Math.PI) / 2)
    flight(k, 6, 3)
    frame(0, 0, -14.5)
  }
  // The backstage descent lies below the north end of the Sky Club.
  frame(0, 0, -22.5, Math.PI)
  flight(k, 6.4, 0)
  frame(0, 0, -17.5)
  box(0, 6.41, -1.87, 6.98, 0.22, 3.84, black, 11)
  for (const a of [-1, 1]) {
    box(a * 3.25, 6.07, -1.87, 0.31, 0.7, 3.84, black, 11)
    box(a * 5.93, 6, 0, 5.57, 11.85, 0.33, 0x671c25, 8)
    for (const x of [3.24, 8.49]) {
      box(a * x, 6, 0.13, 0.38, 11.74, 0.37, 0x331519, 6)
      for (const y of [3.19, 5.89, 9.66, 11.49]) box(a * x, y, 0.17, 0.55, 0.18, 0.52, gold, metal)
      for (const off of [-0.112, 0.112]) box(a * x + off, 8.5, 0.338, 0.052, 5.26, 0.076, gold, metal)
    }
    for (let i = 0; i < 10; i++) {
      tube(a * (3.72 + i * 0.457), 8.88, 0.17, 0.273, 5.97, i % 2 ? wine : 0x791930, cloth, 8)
    }
    poster(a < 0 ? 0 : 1, a * 5.902, 8.61, 0.51, 4.44)
    for (const h of [6.15, 11.14]) box(a * 5.85, h, 0.32, 4.83, 0.192, 0.57, gold, metal)
    halo(a * 5.9, 10.95, 0.89, 3.2, 1.57)
  }
  box(0, 9.14, 0, 6.44, 5.55, 0.35, 0x301221, 8)
  for (const y of [6.43, 7.54, 11.42]) box(0, y, 0.12, 6.3, 0.136, 0.44, gold, metal)
  text('Tetra Hall', 0, 6.98, 0.258, 4.58, 0.883)
  for (let j = -8; j <= 8; j++) {
    const h = 2.81 - Math.abs(j) * 0.19
    box(0.29 * j, 7.67 + h / 2, 0.259, 0.116, h, 0.15, j % 2 ? brass : gold, metal)
  }
  box(0, 9.12, 0.399, 2.434, 2.434, 0.15, gold, metal, 0, 0.785)
  box(0, 9.12, 0.489, 2.27, 2.27, 0.15, black, 11, 0, 0.785)
  art(9, 0, 9.136, 0.58, 2.34, 1.56)
  for (const a of [-1, 1]) {
    frame(9.15 * a, U, -14.5, (-a * Math.PI) / 2)
    for (const u of [-2.81, 2.81]) {
      tube(u, 5.319, 0, 0.046, 1.24, gold, metal, 6)
    }
    box(0, 4.331, 0, 5.95, 1.025, 0.228, black, 11)
    for (const h of [3.802, 4.863]) box(0, h, 0, 6, 0.088, 0.31, gold, metal)
    for (const u of [-2.88, 2.88]) box(u, 4.33, 0, 0.12, 1.046, 0.335, gold, metal)
    for (const f of [-1, 1]) {
      frame(9.15 * a, U, -14.5, (f * Math.PI) / 2)
      text(a < 0 ? 'Bunny Bar' : 'Arcade', 0, 4.373, 0.123, 4.74, 0.719)
      for (let j = -8; j <= 8; j++) box(j * 0.323, 3.943, 0.166, 0.065, 0.065, 0.061, cream, lamp)
    }
  }
}

// Curved runner with a plaster spandrel and a matching curved outer wall.
// The clear width at the top lines up with the openings in the balcony.
export function curvedStairs(k: Kit, a: number) {
  const { box, quad, frame, halo, tube, text } = k
  const point = (j: number, r: number, y: number): XYZ => [
    a * (14.5 + Math.sin((j * Math.PI) / 60) * r),
    y,
    3 + Math.cos((j * Math.PI) / 60) * r,
  ]
  frame(0, 0, 0)
  for (let i = 0; i < 30; i++) {
    const h = (i + 1) * 0.2
    function tread(inner: number, outer: number, height: number, col: number, kind: number) {
      quad(
        point(i, inner, height),
        point(i, outer, height),
        point(i + 1, outer, height),
        point(i + 1, inner, height),
        col,
        kind,
      )
      quad(
        point(i, inner, height - 0.201),
        point(i, outer, height - 0.201),
        point(i, outer, height),
        point(i, inner, height),
        col,
        kind,
      )
    }
    tread(5, 5.38, h, ivory, 11)
    tread(8.42, 8.8, h, ivory, 11)
    tread(5.38, 8.42, h, wine, cloth)
    for (const r of [5.49, 8.28])
      quad(
        point(i, r, h + 0.014),
        point(i, r + 0.048, h + 0.014),
        point(i + 1, r + 0.048, h + 0.014),
        point(i + 1, r, h + 0.014),
        gold,
        metal,
      )
    quad(
      point(i, 5.37, h + 0.021),
      point(i, 8.43, h + 0.021),
      point(i + 0.1, 8.43, h + 0.021),
      point(i + 0.1, 5.37, h + 0.021),
      brass,
      metal,
    )
    for (const r of [5, 8.8]) {
      quad(point(i, r, -0.36), point(i + 1, r, -0.36), point(i + 1, r, h), point(i, r, h), 0x441621, 8)
      const rail = r === 5 ? 5.133 : 8.774
      const [x, y, z] = point(i, rail, h + 0.409)
      box(x, y, z, 0.072, 1.04, 0.072, gold, metal)
      for (const offset of [0.068, 0.76, 0.91, -0.199]) {
        const b = h + offset
        quad(
          point(i, rail, b),
          point(i + 1, rail, b + 0.2),
          point(i + 1, rail, b + 0.285),
          point(i, rail, b + 0.085),
          gold,
          metal,
        )
        quad(
          point(i, rail - 0.076, b + 0.086),
          point(i + 1, rail - 0.076, b + 0.286),
          point(i + 1, rail + 0.076, b + 0.286),
          point(i, rail + 0.076, b + 0.086),
          gold,
          metal,
        )
      }
    }
    // Curved, floor-to-ceiling window bays. Gilt mullions track the run of
    // the stair and leave the skyline visible through the outside railing.
    quad(
      point(i, 9.12, -0.6),
      point(i + 1, 9.12, -0.6),
      point(i + 1, 9.12, h + 0.67),
      point(i, 9.12, h + 0.47),
      0x45141c,
      8,
    )
    quad(
      point(i, 9.12, h + 0.47),
      point(i + 1, 9.12, h + 0.67),
      point(i + 1, 9.12, 11.94),
      point(i, 9.12, 11.94),
      0x311831,
      27,
      [i / 30, 0, (i + 1) / 30, 1],
    )
    const arch = (j: number) => 9.53 + Math.sin(((j % 6) * Math.PI) / 6) * 1.42
    for (const offset of [0.12, 0.26]) {
      const y = arch(i) + offset,
        z = arch(i + 1) + offset
      quad(
        point(i, 9.035, y),
        point(i + 1, 9.035, z),
        point(i + 1, 9.035, z + 0.062),
        point(i, 9.035, y + 0.062),
        gold,
        metal,
      )
    }
    if (i % 6 === 0) {
      const [x, , z] = point(i, 9.063, h)
      tube(x, (11.93 + h) / 2, z, 0.156, 11.93 - h, 0x361723, 6, 8)
      for (const y of [h + 0.578, 9.48, 9.672, 11.35]) tube(x, y, z, 0.205, 0.097, gold, metal, 8)
    }
    for (const y of [h + 0.22, h + 0.46])
      quad(
        point(i, 9.035, y),
        point(i + 1, 9.035, y + 0.2),
        point(i + 1, 9.035, y + 0.27),
        point(i, 9.035, y + 0.07),
        brass,
        metal,
      )
    if (i % 6 === 3) {
      const [x, , z] = point(i, 8.967, h)
      tube(x, h + 2.1, z, 0.102, 0.72, 0xffb04b, lamp, 8)
      tube(x, h + 2.11, z, 0.027, 2.948, brass, metal, 6)
      for (const y of [h + 1.72, h + 2.48]) tube(x, y, z, 0.18, 0.103, gold, metal, 8)
      halo(x, h + 2.1, z, 2.6, 3.1)
    }
  }
  // Close the ends of the glazed wall. The last bay overlaps the short
  // return wall at the head of the flight, including below the upper slab.
  frame(a * 23.562, 0, 3)
  box(0, 5.933, 0, 0.319, 12.058, 0.361, 0x321622, 6)
  for (const h of [6.137, 6.717, 9.524, 9.76, 11.49, 11.69])
    box(0, h, 0, 0.398, 0.117, 0.436, gold, metal)
  for (const x of [-0.097, 0.097]) box(x, 9.138, -0.183, 0.038, 5.031, 0.051, gold, metal)
  box(0.371 * a, 2.866, 0, 0.862, 6.288, 0.287, 0x521523, 8)
  frame(0, 0, 0)
  for (const j of [0, 30]) for (const r of [5.172, 8.768]) newel(k, ...point(j, r, j * 0.2))
  // Close the little bay inside the arc and run a matching gold fascia around it.
  for (let j = 0; j < 15; j++) {
    const c: XYZ = [a * 14.5, 5.947, 3]
    quad(c, point(j * 2, 5.006, 5.947), point(j * 2 + 2, 5.006, 5.947), c, 0x321820, 6)
    for (const r of [4.72, 4.95]) {
      quad(
        point(j * 2, r, 5.968),
        point(j * 2 + 2, r, 5.968),
        point(j * 2 + 2, r + 0.069, 5.968),
        point(j * 2, r + 0.069, 5.968),
        gold,
        metal,
      )
    }
    quad(
      point(j * 2, 4.97, -0.1),
      point(j * 2 + 2, 4.97, -0.1),
      point(j * 2 + 2, 4.97, 6),
      point(j * 2, 4.97, 6),
      0x44121f,
      8,
    )
    for (const y of [5.46, 5.863])
      quad(
        point(j * 2, 4.978, y),
        point(j * 2 + 2, 4.978, y),
        point(j * 2 + 2, 4.978, y + 0.083),
        point(j * 2, 4.978, y + 0.083),
        brass,
        metal,
      )
  }
  // A planted inset behind the balustrade covers the unused inside radius.
  frame(a * 14.5, U, 3)
  for (const [u, z, r] of [
    [1, 1, 1.72],
    [2.4, 1.1, 1.28],
    [1.17, 2.5, 1.09],
    [3.69, 0.856, 0.879],
    [0.896, 3.72, 0.85],
  ]) {
    planter(k, a * u, -0.059, z, r)
  }
  frame(a * 21.4, U, 2.73)
  for (const x of [-1.7, 1.7]) tube(x, 4.42, 0, 0.035, 3.08, gold, metal, 6)
  box(0, 3.1, 0, 3.8, 0.74, 0.16, black, 11)
  for (const h of [2.718, 3.482]) box(0, h, 0, 3.855, 0.043, 0.199, gold, metal)
  for (const rot of [0, Math.PI]) {
    frame(a * 21.4, U, 2.73, rot)
    text(a < 0 ? 'A  •  Bunny Bar' : 'B  •  Arcade', 0, 3.1, 0.089, 3.76, 0.697)
  }
}
