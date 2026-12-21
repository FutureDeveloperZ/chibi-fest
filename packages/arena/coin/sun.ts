import { black, brass, cloth, cream, gold, type Kit, lamp, metal, tau, type XYZ } from './kit'

// Broad folded leaves pick up the warm stage light on one half and sit in
// shadow on the other. Also used on the two balcony landings.
export function planter(k: Kit, x: number, y: number, z: number, size = 1) {
  const { box, quad, tube } = k
  box(x, y + 0.341 * size, z, 0.51 * size, 0.683 * size, 0.51 * size, 0x35303e, 11)
  box(x, y + 0.665 * size, z, 0.556 * size, 0.067 * size, 0.556 * size, brass, metal)
  tube(x, y + 0.699 * size, z, 0.22 * size, 0.021 * size, 0x211614, 6, 9)
  for (let j = 0; j < 8; j++) {
    const a = (tau * j) / 8 + 0.33,
      b = 0.984 + ((j * 41) % 11) * 0.036
    const point = (r: number, h: number, u = 0): XYZ => [
      x + (Math.cos(a) * r + Math.sin(a) * u) * size,
      y + h * size,
      z + (Math.sin(a) * r - Math.cos(a) * u) * size,
    ]
    const root = point(0, 0.673),
      peak = point(0.267, b + 0.117),
      tip = point(0.562, b - 0.173)
    for (const s of [-1, 1])
      quad(root, peak, tip, point(0.294, b, 0.164 * s), s === 1 ? 0x618734 : 0x315632, 6)
  }
}
function crystal(k: Kit) {
  const { quad, halo } = k
  const center = 4.78,
    radius = 2.347,
    lat = 12,
    sides = 24
  function point(i: number, j: number): XYZ {
    const phi = -Math.PI / 2 + (Math.PI * i) / lat,
      turn = (tau * (j + (i % 2) * 0.5)) / sides
    const r = Math.cos(phi) * radius
    return [Math.cos(turn) * r, center + Math.sin(phi) * radius, Math.sin(turn) * r]
  }
  // A small pyramid sits on each triangular patch. Sharing the edge positions
  // gives the crystal a broken, spiky silhouette without gaps at the seam.
  const colors = [0xffd66b, 0xfbb32c, 0xffef97, 0xef9224, 0xffcc47, 0xf7dc63, 0xffa723]
  function facet(a: XYZ, b: XYZ, c: XYZ) {
    const f = (1.042 + k.rand() * 0.109) / 3
    const p: XYZ = [
      (a[0] + b[0] + c[0]) * f,
      center + (a[1] + b[1] + c[1] - 3 * center) * f,
      (a[2] + b[2] + c[2]) * f,
    ]
    const tint = () => colors[Math.floor(k.rand() * colors.length)]
    quad(a, b, p, p, tint(), 21)
    quad(b, c, p, p, tint(), 21)
    quad(c, a, p, p, tint(), 21)
  }
  for (let i = 0; i < lat; i++)
    for (let j = 0; j < sides; j++) {
      const a = point(i, j),
        b = point(i, j + 1),
        c = point(i + 1, j + 1),
        d = point(i + 1, j)
      if (i > 0) facet(a, b, i % 2 ? c : d)
      if (i + 1 < lat) facet(d, c, i % 2 ? a : b)
    }
  halo(0, center, 0, 10.9, 10.9, '#ffb72a')
  for (let i = 0; i < 8; i++) {
    const a = (tau * i) / 8
    halo(
      2.216 * Math.sin(a),
      center + 0.59 * Math.cos(a * 3),
      2.216 * Math.cos(a),
      3.75,
      4.31,
      '#ffb53d',
    )
  }
}
export function goldenSun(k: Kit) {
  const { tube, quad, ring, box, frame, halo } = k
  frame(0, 0, 3)
  // The runner widens to a simple gold-edged circle at the bottom of the stairs.
  tube(0, 0.033, 0, 7.38, 0.039, 0x921222, cloth, 92)
  for (const r of [7.18, 7.094]) ring(0, 0.061, 0, r, 0.043, 0xe99838, metal, 92)
  tube(0, 0.096, 0, 2.25, 0.076, 0xf8a535, 21, 56)
  ring(0, 0.456, 0, 4.88, 2.64, 0xefa94e, 28, 80)
  for (const r of [2.32, 4.79, 4.88]) ring(0, 0.47, 0, r, 0.066, gold, metal, 80)
  for (let j = 0; j < 80; j++) {
    const p = (i: number, r: number, y: number): XYZ => [
      Math.sin((i * tau) / 80) * r,
      y,
      Math.cos((i * tau) / 80) * r,
    ]
    quad(p(j, 4.881, 0.46), p(j + 1, 4.881, 0.46), p(j + 1, 4.84, 0), p(j, 4.84, 0), 0x42333a, 11)
    quad(
      p(j, 2.24, 0.456),
      p(j + 1, 2.24, 0.456),
      p(j + 1, 2.03, 0.129),
      p(j, 2.03, 0.129),
      j % 4 ? gold : cream,
      21,
    )
    if (j % 4 === 0) {
      const [x, y, z] = p(j, 4.838, 0.293)
      box(x, y, z, 0.207, 0.533, 0.159, 0x3e3743, 11, (tau * j) / 80)
      box(x, y + 0.223, z, 0.164, 0.067, 0.174, cream, metal, (tau * j) / 80)
    }
  }
  for (const r of [1.95, 1.77, 1.58, 1.08, 0.96, 0.51]) ring(0, 0.149, 0, r, 0.055, cream, lamp, 56)
  tube(0, 1.567, 0, 0.077, 2.737, black, metal, 12, 0.044)
  tube(0, 0.232, 0, 0.349, 0.178, gold, metal, 18, 0.159)
  crystal(k)
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4,
      sx = Math.cos(a),
      sz = Math.sin(a)
    for (let j = 0; j < 3; j++) {
      const d = 4.868 + j * 0.261,
        h = 0.386 - j * 0.112
      box(sx * d, h / 2, sz * d, 1.694, h, 0.283, 0x473d40, 11, Math.atan2(sx, sz))
      box(sx * d, h + 0.007, sz * d, 1.716, 0.018, 0.061, gold, metal, Math.atan2(sx, sz))
    }
    for (const off of [-0.254, 0.254])
      planter(k, Math.cos(a + off) * 4.612, 0.455, Math.sin(a + off) * 4.612, 0.891)
    const angle = a + 0.3927,
      lx = Math.cos(angle) * 3.996,
      lz = Math.sin(angle) * 3.996
    tube(lx, 1.816, lz, 0.031, 2.693, brass, metal, 8)
    tube(lx, 0.521, lz, 0.196, 0.138, 0x38282a, 11, 10, 0.121)
    tube(lx, 3.195, lz, 0.083, 0.117, cream, lamp, 8)
  }
  for (let j = 0; j < 8; j++) {
    const a = (tau * j) / 8,
      u = Math.sin(a),
      v = Math.cos(a)
    box(u * 2.516, 0.533, v * 2.516, 0.31, 0.148, 0.184, black, 11, a)
    box(u * 2.516, 0.622, v * 2.516, 0.283, 0.034, 0.163, cream, lamp, a)
    halo(u * 2.516, 0.676, v * 2.516, 3.08, 1.227, '#ffa434')
    halo(u * 2.071, 1.376, v * 2.071, 2.248, 4.62, '#ffb234')
  }
}
