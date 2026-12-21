import { type Fixture, U } from '../../simulation/coin'
import { Ink, inkUV } from './ink'
import { black, brass, cloth, cream, gold, ivory, type Kit, lamp, metal, red, tau, wine } from './kit'

const oak = 0x673126,
  leather = 0x983e29,
  ink = 0x211526
function stool(k: Kit, x: number, z: number, velvet = wine) {
  const { tube } = k
  tube(x, 0.048, z, 0.276, 0.088, brass, metal, 8, 0.187)
  tube(x, 0.393, z, 0.046, 0.648, gold, metal, 6)
  tube(x, 0.641, z, 0.282, 0.069, gold, metal, 10)
  tube(x, 0.735, z, 0.31, 0.129, velvet, cloth, 10, 0.274)
}
function chair(k: Kit, u: number, v: number, angle: number, tone: number) {
  const { box, oval, tube } = k
  const s = Math.sin(angle),
    c = Math.cos(angle)
  const x = u + s * 0.308,
    z = v + c * 0.308
  for (const i of [-1, 1])
    for (const j of [-1, 1]) {
      box(
        u + i * c * 0.235 + j * s * 0.198,
        0.248,
        v - i * s * 0.235 + j * c * 0.198,
        0.055,
        0.492,
        0.055,
        oak,
        6,
        angle,
        0.065 * i,
      )
    }
  tube(u, 0.452, v, 0.328, 0.074, brass, metal, 8)
  tube(u, 0.514, v, 0.336, 0.095, tone, cloth, 8, 0.32)
  for (const a of [-1, 1])
    box(x + a * c * 0.215, 0.753, z - a * s * 0.215, 0.049, 0.49, 0.05, oak, 6, angle)
  oval(x, 1.021, z, 0.348, 0.347, 0.077, gold, metal, 8, 4, angle)
  oval(x, 1.023, z, 0.303, 0.301, 0.103, tone, cloth, 8, 4, angle)
}
function bouquet(k: Kit, x: number, z: number, y: number) {
  const { tube, box, oval } = k
  tube(x, y + 0.103, z, 0.089, 0.206, ivory, 11, 8, 0.14)
  tube(x, y + 0.2, z, 0.141, 0.026, brass, metal, 8)
  for (let j = 0; j < 5; j++) {
    const a = (tau * j) / 5,
      u = x + 0.085 * Math.cos(a),
      v = z + 0.085 * Math.sin(a)
    box(u, y + 0.267, v, 0.059, 0.184, 0.043, 0x458344, 6, a, -0.4)
    oval(
      u,
      y + 0.344 + (j % 2) * 0.044,
      v,
      0.074,
      0.071,
      0.074,
      j % 2 ? 0xf49335 : 0xd33c35,
      cloth,
      5,
      3,
    )
  }
}
function table(k: Kit, q: Fixture) {
  const { box, tube, ring, stamp, rand } = k
  const coffee = q.style === 'cafe',
    r = coffee ? 0.798 : 0.924
  tube(0, 0.094, 0, r * 0.55, 0.169, oak, 6, 10, 0.232)
  tube(0, 0.463, 0, 0.172, 0.684, brass, metal, 10, 0.091)
  tube(0, 0.798, 0, 0.211, 0.155, oak, 6, 10, r * 0.829)
  tube(0, 0.89, 0, r, 0.148, gold, metal, 16, r * 1.04)
  tube(0, 0.913, 0, r * 1.045, 0.079, oak, 6, 16)
  tube(0, 0.972, 0, r * 0.892, 0.032, coffee ? 0xf1ca92 : 0xb2192b, coffee ? 1 : cloth, 20)
  ring(0, 0.994, 0, r * 0.832, 0.019, coffee ? brass : gold, metal, 24)
  if (coffee) {
    bouquet(k, 0, 0, 0.988)
    if ((q.x < 0 && q.z < 0) || q.z > 7) stamp(Ink.Spill, 0.1, 1, -0.13, 0.98, 0.68, rand() * tau, true)
    if (q.x > 0) stamp(Ink.Admit, -0.38, 1.005, 0.09, 0.203, 0.13, -0.31, true)
    else {
      tube(0.38, 1.072, 0.171, 0.089, 0.164, ivory, 11, 9)
      tube(0.38, 1.159, 0.171, 0.074, 0.008, 0x371519, 6, 9)
    }
  } else {
    ring(0, 0.997, 0, 0.55, 0.021, gold, metal, 28)
    for (let j = 0; j < 12; j++) {
      const a = (tau * j) / 12
      box(
        0.483 * Math.sin(a),
        0.996,
        0.483 * Math.cos(a),
        0.094,
        0.019,
        0.062,
        j % 2 ? gold : ivory,
        metal,
        a,
      )
    }
    stamp(Ink.Reels, 0, 1.01, 0, 0.495, 0.263, 0, true)
    for (let i = 0; i < 4; i++) {
      const a = rand() * tau
      stamp(
        i % 2 ? Ink.Queen : Ink.Ace,
        0.617 * Math.cos(a),
        1.012 + i * 0.001,
        0.617 * Math.sin(a),
        0.127,
        0.172,
        a,
        true,
      )
    }
  }
  const start = rand() * tau
  for (let i = 0; i < 4; i++) {
    if (i === 3 && rand() < 0.51) continue
    const a = start + (i * Math.PI) / 2,
      d = coffee ? 1.069 : 1.119
    chair(k, d * Math.sin(a), d * Math.cos(a), a, coffee ? 0x965035 : 0x902539)
  }
}
function booth(k: Kit, q: Fixture) {
  const { box, oval, tube } = k
  const side = Math.sign(q.x),
    short = q.style === 'bench',
    angle = q.angle ?? (-side * Math.PI) / 2
  k.frame(
    q.x - Math.sin(angle) * (short ? 0 : 0.437),
    0,
    q.z - Math.cos(angle) * (short ? 0 : 0.437),
    angle,
  )
  const width = short ? 3.68 : 3.912
  box(0, 0.183, 0, width, 0.32, 0.738, black, 6)
  box(0, 0.414, 0, width, 0.261, 0.782, leather, cloth)
  box(0, 0.748, -0.31, width, 0.73, 0.248, leather, cloth)
  for (const a of [-1, 1]) {
    box(a * (width / 2 - 0.066), 0.471, 0, 0.128, 0.729, 0.836, oak, 6)
    box(a * (width / 2 - 0.066), 0.815, 0, 0.139, 0.061, 0.879, gold, metal)
  }
  for (let j = 0; j < 10; j++)
    for (let i = 0; i < 2; i++) {
      const x = 0.355 * (j - 4.5) + 0.12 * (i - 0.5)
      oval(x, 0.678 + i * 0.279, -0.196, 0.246, 0.184, 0.109, leather, cloth, 6, 3)
      box(x - 0.128, 0.812 + i * 0.263, -0.117, 0.041, 0.043, 0.029, brass, metal, 0, 0.785)
    }
  if (short) return
  box(0, 1.227, -0.513, width, 1.176, 0.161, oak, 6)
  for (const y of [1.141, 1.749, 1.841]) box(0, y, -0.513, width, 0.061, 0.222, gold, metal)
  for (const a of [-1, 1]) {
    box(a * 1.928, 0.944, 0.31, 0.172, 1.894, 1.8, black, 6)
    box(a * 1.928, 1.923, 0.31, 0.198, 0.105, 1.917, gold, metal)
    box(a * 1.928, 1.04, 1.22, 0.216, 2.04, 0.213, brass, metal)
    tube(a * 1.928, 2.15, 1.22, 0.109, 0.271, cream, lamp, 8)
  }
  box(0, 0.416, 1.152, 0.187, 0.808, 0.149, oak, 6)
  box(0, 0.798, 1.152, 1.58, 0.093, 0.673, brass, metal)
  box(0, 0.859, 1.152, 1.485, 0.047, 0.609, 0x411d20, 6)
  for (const a of [-1, 1]) tube(a * 0.45, 0.992, 1.187, 0.065, 0.212, 0x87a284, 11, 7)
  k.stamp(Ink.Ace, 0.23, 0.899, 1.15, 0.118, 0.165, 0.44, true)
}

function bottle(k: Kit, x: number, y: number, z: number, j: number) {
  const { tube } = k
  const tone = [0x29916b, 0xedab46, 0x944647, 0x69acc9][j % 4]
  const h = 0.172 + (j % 3) * 0.044
  tube(x, y + h / 2, z, 0.062, h, tone, 11, 6, 0.055)
  tube(x, y + h + 0.054, z, 0.024, 0.122, tone, 11, 6)
  tube(x, y + h * 0.46, z, 0.064, 0.08, ivory, 1, 6)
}
function drinks(k: Kit, x: number, y: number, z: number) {
  bottle(k, x, y, z, 1)
  bottle(k, x + 0.18, y, z + 0.08, 0)
  k.tube(x - 0.19, y + 0.094, z, 0.055, 0.188, 0x9ccbcc, 11, 8, 0.081)
}
function backBar(k: Kit, q: Fixture) {
  const { box, halo, text, art, stamp } = k
  box(0, 1.693, -0.05, q.w, 3.39, 0.894, oak, 6)
  box(0, 1.891, 0.402, 5.256, 2.633, 0.04, 0x361426, 11)
  for (const u of [-2.686, -0.942, 0.942, 2.686]) box(u, 1.91, 0.541, 0.094, 2.921, 0.281, brass, metal)
  for (let j = 0; j < 4; j++) {
    const y = 0.906 + 0.628 * j
    box(0, y, 0.508, q.w, 0.092, 0.4, oak, 6)
    box(0, y, 0.725, q.w, 0.034, 0.043, gold, metal)
    box(0, y + 0.558, 0.547, 5.329, 0.025, 0.14, cream, lamp)
    for (let i = 0; i < 20; i++) {
      if ((j > 1 && i > 6 && i < 13) || k.rand() < 0.22) continue
      bottle(k, (i - 9.5) * 0.245, y + 0.054, 0.551, i + j)
    }
  }
  for (const a of [-1, 1]) {
    halo(a * 1.64, 2.79, 0.89, 3, 3.1, '#f88b33')
    for (const y of [3.3, 3.52]) box(0, y, 0, 5.77, 0.092, 1.24, gold, metal)
  }
  box(0, 2.809, 0.719, 1.752, 1.227, 0.044, black, 11)
  art(9, 0, 2.818, 0.746, 1.538, 1.023)
  box(0, 3.984, 0, 5.46, 0.881, 0.22, black, 11)
  text('Bunny Bar', 0, 3.988, 0.139, 4.18, 0.749, cream, 0x57152d)
  stamp(Ink.Print, 1.992, 1.124, 0.74, 0.57, 0.655, 0.14)
}
function bar(k: Kit, q: Fixture) {
  const { box, tube, stamp } = k
  const end = q.style === 'return',
    w = end ? q.d : q.w,
    d = end ? q.w : q.d
  if (end) k.frame(q.x, U, q.z, Math.PI / 2)
  box(0, 0.525, 0, w, 1.05, d, oak, 6)
  for (let j = 0; j < w * 3; j++)
    box(0.33 * (j + 0.48) - w / 2, 0.52, d * 0.5, 0.267, 0.76, 0.065, wine, 8)
  for (const y of [0.129, 0.86, 1.012]) box(0, y, 0, w + 0.017, 0.066, d + 0.11, gold, metal)
  box(0, 1.065, 0, w + 0.07, 0.104, d + 0.199, 0xf7d494, 11)
  for (let j = -1; j <= 1; j++) drinks(k, j * w * 0.346, 1.119, j * 0.117)
  if (!end) {
    for (let j = -2; j <= 2; j++) if (j !== 1) stool(k, j * 1.159, 1.014, red)
    stamp(Ink.Spill, 0.99, 1.124, 0.128, 1.432, 0.907, 0.31, true)
    box(-1.526, 1.379, 0.28, 0.474, 0.554, 0.045, black, 11, 0, -0.104)
    k.text('TETRA', -1.526, 1.473, 0.307, 0.404, 0.145)
    for (let j = 0; j < 5; j++)
      box(-1.515, 1.189 + j * 0.044, 0.31, 0.26 + 0.03 * (j % 2), 0.014, 0.012, cream, 1)
  } else {
    stool(k, 0, 1.033)
    tube(0.871, 1.347, 0.128, 0.108, 0.478, gold, metal, 8)
    k.oval(0.871, 1.61, 0.128, 0.109, 0.109, 0.109, cream, lamp)
  }
}
function island(k: Kit) {
  const { tube, ring, halo, box } = k
  for (const a of [4.786, 4.568, 4.321])
    box(0, 0.026 + (4.8 - a) * 0.056, 0, a, 0.05, a, a === 4.568 ? brass : 0x6b2830, cloth)
  tube(0, 0.536, 0, 1.402, 0.944, 0x942428, 8, 28)
  for (const h of [0.157, 0.913, 1.049]) tube(0, h, 0, 1.495, 0.069, gold, metal, 28)
  tube(0, 1.088, 0, 1.53, 0.067, 0x59141b, 11, 28)
  ring(0, 1.125, 0, 1.423, 0.562, wine, cloth, 36)
  tube(0, 1.186, 0, 0.73, 0.148, 0x361621, 6, 18)
  tube(0, 1.242, 0, 0.755, 0.061, gold, metal, 18)
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8 + 0.15,
      u = Math.sin(a),
      v = Math.cos(a)
    if (i !== 4) stool(k, u * 1.936, v * 1.936, i % 3 ? wine : 0x532235)
    if (i % 2) tube(1.409 * u, 1.817, 1.409 * v, 0.035, 1.496, gold, metal, 7)
    if (i !== 3) drinks(k, u * 1.211, 1.129, v * 1.211)
    bottle(k, u * 0.548, 1.277, v * 0.548, i)
  }
  for (const y of [2.466, 2.531, 2.604])
    ring(0, y, 0, 1.551, 0.177, y === 2.531 ? cream : gold, y === 2.531 ? lamp : metal, 36)
  for (let i = 0; i < 32; i++) {
    const a = (tau * i) / 32,
      b = a + tau / 32
    k.quad(
      [1.544 * Math.cos(a), 2.456, 1.544 * Math.sin(a)],
      [1.544 * Math.cos(b), 2.456, 1.544 * Math.sin(b)],
      [1.544 * Math.cos(b), 2.608, 1.544 * Math.sin(b)],
      [1.544 * Math.cos(a), 2.608, 1.544 * Math.sin(a)],
      i % 4 ? brass : cream,
      i % 4 ? metal : lamp,
    )
  }
  halo(0, 2.483, 0, 4.2, 2.43)
}
function cocktail(k: Kit) {
  const { box, tube, ring, halo } = k
  for (const a of [-1, 1]) {
    tube(a * 0.495, 0.41, 0, 0.229, 0.824, oak, 6, 8, 0.125)
    tube(a * 0.495, 0.86, 0, 0.61, 0.151, brass, metal, 16)
    tube(a * 0.495, 0.95, 0, 0.566, 0.057, 0xf1c983, 1, 16)
    for (const z of [-0.87, 0.87]) chair(k, a * 0.51, z, z < 0 ? Math.PI : 0, wine)
  }
  box(0, 0.86, 0, 1, 0.137, 1.221, brass, metal)
  box(0, 0.942, 0, 1, 0.057, 1.132, 0xefc387, 1)
  tube(0, 1.123, 0, 0.043, 0.333, brass, metal)
  tube(0, 1.363, 0, 0.193, 0.213, cream, lamp, 12, 0.12)
  halo(0, 1.363, 0, 1.362, 1.427)
  drinks(k, 0.693, 0.987, -0.188)
}
function blackjack(k: Kit) {
  const { tube, ring, box, rand } = k
  tube(0, 0.483, 0, 1.1, 0.94, oak, 6, 18, 1.324)
  tube(0, 0.969, 0, 1.451, 0.128, gold, metal, 20)
  tube(0, 1.021, 0, 1.38, 0.063, wine, cloth, 20)
  ring(0, 1.057, 0, 1.209, 0.022, gold, metal, 32)
  box(0, 1.059, 0, 2.9, 0.115, 0.51, 0x512224, 6)
  box(0, 1.126, 0, 2.87, 0.016, 0.361, gold, metal)
  for (let j = 0; j < 8; j++) {
    const a = ((j + 0.5) * Math.PI) / 4
    if (j !== 4 && j !== 7) stool(k, Math.sin(a) * 1.694, Math.cos(a) * 1.694, 0x602848)
    k.stamp(
      j % 2 ? Ink.Ace : Ink.Queen,
      0.86 * Math.sin(a),
      1.064,
      0.86 * Math.cos(a),
      0.124,
      0.195,
      rand() - 0.42,
      true,
    )
    tube(0.642 * Math.sin(a), 1.103, 0.641 * Math.cos(a), 0.049, 0.096, j % 2 ? gold : ivory, metal, 6)
  }
}
function cabinets(k: Kit, q: Fixture) {
  const { box, tube, halo, panel, stamp } = k
  const n = Math.round(q.w / 1.31)
  for (let j = 0; j < n; j++) {
    const x = (j - (n - 1) * 0.5) * 1.31,
      id = (j + Math.floor(q.x)) % 4
    const dead = j === 0 && q.z > -14
    box(x, 0.996, -0.144, 1.246, 1.982, 0.958, 0x76332a, 6)
    box(x, 0.512, 0.336, 1.074, 0.812, 0.186, 0x431827, 11)
    box(x, 0.561, 0.45, 0.508, 0.496, 0.08, black, 11)
    box(x, 0.708, 0.51, 0.244, 0.048, 0.038, gold, metal)
    box(x, 1.494, 0.375, 1.175, 0.967, 0.147, ink, 11)
    box(x, 2.055, -0.053, 1.245, 0.216, 1.169, 0x9a4728, 6)
    for (const u of [-1, 1]) {
      box(x + u * 0.588, 1.183, 0.462, 0.083, 1.925, 0.115, 0xc9612a, 6)
      box(x + u * 0.567, 1.523, 0.529, 0.042, 0.821, 0.026, gold, metal)
      for (let i = 0; i < 5; i++)
        box(
          x + u * 0.584,
          1.272 + 0.147 * i,
          0.553,
          0.041,
          0.041,
          0.024,
          dead ? brass : cream,
          dead ? metal : 20,
        )
      box(x + u * 0.609, 1.045, -0.052, 0.044, 2.109, 1.065, 0xb54625, 6)
      box(x + u * 0.312, 2.236, 0.368, 0.687, 0.139, 0.28, gold, metal, 0, -u * 0.344)
    }
    box(x, 2.179, 0.457, 0.989, 0.278, 0.219, 0xab3424, 6)
    k.text('777', x, 2.18, 0.572, 0.657, 0.239, cream, 0x812133)
    for (const y of [0.132, 1.077, 2.009]) box(x, y, 0.398, 1.24, 0.068, 0.242, gold, metal)
    if (dead) {
      box(x, 1.548, 0.466, 1.045, 0.729, 0.026, 0x21182a, 23)
      stamp(Ink.Split, x - 0.07, 1.533, 0.489, 0.839, 0.749)
    } else panel(x, 1.542, 0.465, 1.034, 0.754, inkUV(Ink.Screen + id), 26)
    // Sloped control deck with a stick and two staggered banks of buttons.
    box(x, 0.981, 0.681, 1.191, 0.182, 0.571, 0xaf4323, 6)
    box(x, 1.087, 0.687, 1.041, 0.047, 0.477, black, 11)
    tube(x - 0.315, 1.197, 0.751, 0.023, 0.161, gold, metal, 6)
    k.oval(x - 0.315, 1.278, 0.751, 0.06, 0.07, 0.06, red, metal, 7, 4)
    for (let i = 0; i < 6; i++)
      tube(
        x + 0.058 + 0.106 * (i % 3),
        1.126,
        0.674 + (i > 2 ? 0.106 : 0),
        0.043,
        0.037,
        i % 2 ? cream : red,
        dead ? metal : 20,
        6,
      )
    if (!dead) {
      halo(x, 1.54, 0.646, 1.853, 1.507, id % 2 ? '#9246fb' : '#ff4426')
      stool(k, x, 1.215, 0x672f5a)
    }
  }
}
function lockers(k: Kit) {
  const { box, stamp } = k
  for (let j = -3; j <= 3; j++) {
    const u = j * 0.747
    box(u, 1.169, 0, 0.728, 2.338, 0.785, 0x4b4250, 11)
    box(u, 1.164, 0.4, 0.661, 2.162, 0.042, j === 1 ? black : 0x615769, 11)
    for (const y of [0.199, 1.941])
      for (let i = 0; i < 3; i++) box(u, y + i * 0.074, 0.436, 0.367, 0.027, 0.024, black, 11)
    if (j === 1) {
      box(u - 0.587, 1.164, 0.642, 0.661, 2.162, 0.056, 0x615769, 11, 0.762)
      for (const a of [-1, 1])
        k.oval(
          u + a * 0.083,
          1.436,
          0.479,
          0.063,
          0.23,
          0.054,
          a < 0 ? cream : ink,
          cloth,
          7,
          4,
          0,
          -a * 0.162,
        )
    } else box(u + 0.224, 1.254, 0.462, 0.043, 0.227, 0.064, brass, metal)
    if (j === -2) stamp(Ink.Warning, u, 1.462, 0.461, 0.431, 0.569, 0.178)
  }
}
export function salon(k: Kit, q: Fixture) {
  switch (q.style) {
    case 'cafe':
      return table(k, q)
    case 'table':
      if (q.deck === U && q.z > -17.5 && q.z < 3 && q.x < 27) {
        table(k, q)
        return true
      }
      break
    case 'booth':
    case 'bench':
      return booth(k, q)
    case 'counter':
    case 'return':
      return bar(k, q)
    case 'backbar':
      return backBar(k, q)
    case 'island':
      return island(k)
    case 'cocktail':
      return cocktail(k)
    case 'blackjack':
      return blackjack(k)
    case 'arcade':
      return cabinets(k, q)
    case 'lockers':
      return lockers(k)
  }
}
