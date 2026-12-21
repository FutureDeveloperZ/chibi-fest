import * as T from 'three'
import { footprint } from '../../simulation/coin'
import type { Match, Station } from '../../simulation/types'
import { faces, nearby } from './doors'
import { Ink } from './ink'
import { black, brass, cream, gold, type Kit, lamp, metal, mint, red, steel, tau, wine } from './kit'

const shades: Record<string, number> = {
  'Quick Revive': 0x178ed4,
  Juggernog: 0xb52825,
  'Double Tap': 0xcc6925,
  'Speed Cola': 0x249752,
  'Stamin-Up': 0xd79419,
  'Mule Kick': 0x388562,
}
const tokenColors = [0xe3efff, 0x24192e, 0xd41f34]

function cooler(k: Kit, q: Station) {
  const { box, tube, text, stamp, halo } = k
  const tone = shades[q.name!]
  box(0, 1.126, 0, 1.205, 2.232, 0.838, tone, 11)
  box(0, 1.18, 0.417, 1.059, 1.739, 0.079, black, 11)
  for (const y of [0.146, 0.36, 1.93, 2.26]) box(0, y, 0, 1.286, 0.087, 0.935, brass, metal)
  for (const x of [-0.54, 0.54])
    box(x, 1.17, 0.46, 0.045, 1.49, 0.052, cream, q.name === 'Quick Revive' ? lamp : 20)
  box(-0.114, 1.201, 0.466, 0.651, 1.05, 0.044, tone, 11)
  for (let j = 0; j < 3; j++) {
    box(-0.114, 0.886 + j * 0.339, 0.527, 0.648, 0.038, 0.192, brass, metal)
    for (let f = 0; f < 4; f++) {
      const x = -0.35 + f * 0.157,
        y = 0.932 + j * 0.342
      tube(x, y + 0.079, 0.538, 0.049, 0.197, j === 1 ? mint : 0xfca63b, 11, 6, 0.052)
      tube(x, y + 0.201, 0.538, 0.024, 0.079, cream, metal, 6)
    }
  }
  for (let j = 0; j < 4; j++)
    box(0.329, 1.099 + j * 0.154, 0.488, 0.107, 0.069, 0.051, j === 2 ? red : mint, j === 2 ? lamp : 20)
  box(0, 0.463, 0.484, 0.824, 0.189, 0.063, steel, 11)
  box(0, 0.48, 0.527, 0.738, 0.101, 0.033, black)
  box(0, 2.104, 0.466, 1.295, 0.318, 0.054, brass, metal)
  text(q.name!, 0, 2.104, 0.497, 1.259, 0.287, 0xfff4d2, tone)
  text(q.cost + ' PTS', 0.06, 0.743, 0.492, 0.73, 0.174)
  if (q.name !== 'Quick Revive') stamp(Ink.Split, -0.152, 1.37, 0.644, 0.572, 0.704)
  halo(0, 2.126, 0.574, 2.678, 1.462, '#' + tone.toString(16).padStart(6, '0'))
}

function coin(k: Kit, tone: number) {
  const { tube, box } = k
  tube(0, 0, 0, 0.439, 0.089, tone, 11, 36)
  for (const a of [-1, 1]) {
    tube(0, a * 0.047, 0, 0.354, 0.029, gold, metal, 36)
    tube(0, a * 0.065, 0, 0.302, 0.027, tone, 11, 36)
    for (let j = 0; j < 12; j++) {
      const r = (tau * j) / 12
      box(0.395 * Math.sin(r), 0.048 * a, 0.395 * Math.cos(r), 0.068, 0.022, 0.074, cream, lamp, r)
    }
    const f = a
    k.quad(
      [-0.226, 0.085 * a, f * 0.102],
      [0.226, 0.085 * a, f * 0.102],
      [0.226, 0.085 * a, -f * 0.102],
      [-0.226, 0.085 * a, -f * 0.102],
      0xffffff,
      17,
      k.label('777', cream, black),
    )
  }
}

export function machines(k: Kit, s: Match) {
  const { frame, part, box, tube, art, text, halo, stamp, ring } = k
  const change: ((match: Match, t: number, eye: T.Vector3) => void)[] = []
  const chips = s.stations.flatMap((q, i) => (q.device === 'chip' ? [i] : []))
  for (const [i, q] of s.stations.entries()) {
    const size = footprint(q)
    if (!size || q.kind === 'door' || q.kind === 'window') continue
    const [w, d] = size,
      y = q.deck!,
      a = faces(q)
    frame(q.x, y, q.z, a)
    if (q.device === 'perk') {
      cooler(k, q)
      continue
    }
    if (q.device === 'chip') {
      const tone = tokenColors[chips.indexOf(i)]
      // Each label is smaller than its solid enamel backing. The reverse side
      // cannot bleed through the pedestal when approached from an angle.
      tube(0, 0.136, 0, 0.521, 0.223, brass, metal, 12, 0.474)
      box(0, 0.546, 0, 0.904, 0.629, 0.904, black, 11)
      for (const h of [0.268, 0.817]) box(0, h, 0, 0.966, 0.089, 0.966, gold, metal)
      tube(0, 0.895, 0, 0.437, 0.081, cream, lamp, 24)
      ring(0, 0.054, 0, 1.182, 0.039, gold, metal, 32)
      for (let face = 0; face < 4; face++) {
        frame(q.x, y, q.z, a + (face * Math.PI) / 2)
        box(0, 0.543, 0.458, 0.869, 0.333, 0.054, brass, metal)
        text(q.name!, 0, 0.543, 0.489, 0.827, 0.277)
      }
      frame(q.x, y, q.z, a)
      halo(0, 1.366, 0, 2.58, 2.58, '#ffba54')
      frame(0, 0, 0, 0, true)
      coin(k, tone)
      const disc = part()
      disc.position.set(q.x, y + 1.66, q.z)
      disc.rotation.order = 'YXZ'
      disc.rotation.x = Math.PI / 2
      change.push((match, t, eye) => {
        disc.visible = !match.stations[i].open && nearby(q, eye)
        disc.rotation.y = t * 1.41
        disc.position.y = y + 1.663 + Math.sin(t * 2.17) * 0.095
      })
    } else if (q.device === 'trap') {
      tube(0, 0.52, 0, 0.131, 0.98, black, 11, 8)
      tube(0, 0.131, 0, 0.31, 0.183, brass, metal, 8, 0.203)
      box(0, 1.083, 0, w, 0.405, d, black, 11)
      for (const h of [0.907, 1.24]) box(0, h, 0, w + 0.043, 0.052, d + 0.04, brass, metal)
      tube(0, 1.314, 0, 0.129, 0.111, mint, 20, 10)
      box(0, 1.097, 0.228, 0.833, 0.279, 0.068, brass, metal)
      text(q.name!, 0, 1.097, 0.267, 0.803, 0.228, cream)
      box(0, 0.682, 0, 0.024, 0.32, 0.258, brass, metal)
      frame(0, 0, 0, 0, true)
      tube(0, 0, 0, 0.138, 0.12, red, lamp, 10)
      const cap = part()
      cap.position.set(q.x, y + 1.33, q.z)
      change.push((match, t, eye) => {
        const state = match.stations[i]
        cap.visible = nearby(q, eye, 19) && (state.cooldownUntil ?? 0) > match.tick
      })
    } else if (q.device === 'power') {
      box(0, 1.057, 0, w, 2.108, d, steel, 11)
      box(0, 1.077, 0.389, 1.36, 1.898, 0.103, black, 11)
      text('POWER', 0, 1.823, 0.458, 1.259, 0.292, mint)
      for (const f of [-1, 1]) {
        box(0.55 * f, 1.058, 0.468, 0.125, 1.082, 0.074, mint, 20)
        box(f * 0.32, 1.078, 0.462, 0.076, 1.048, 0.088, brass, metal)
      }
      stamp(Ink.Warning, 0, 0.376, 0.454, 0.45, 0.492, 0.085)
      frame(0, 0, 0, 0, true)
      for (const f of [-1, 1]) box(f * 0.249, 0.256, 0, 0.063, 0.639, 0.075, steel, metal)
      box(0, 0.563, 0, 0.666, 0.146, 0.158, red, metal)
      const lever = part()
      lever.position.set(q.x, y + 1.077, q.z + 0.562)
      change.push((match, t, eye) => {
        const now = match.stations[i]
        lever.visible = nearby(q, eye)
        const fraction = now.open
          ? !t || now.openedAt === undefined
            ? 1
            : T.MathUtils.smoothstep(match.tick - now.openedAt, 0, 19)
          : 0
        lever.rotation.x = 0.349 + fraction * 2.47
      })
    } else if (q.device === 'box') {
      box(0, 0.457, 0, w, 0.731, d, 0x75432b, 6)
      for (const h of [0.173, 0.78]) box(0, h, 0, w + 0.046, 0.114, d + 0.076, brass, metal)
      for (const f of [-1, 1]) box(f * 0.82, 0.516, 0, 0.148, 0.723, d + 0.096, black, 11)
      text('?    ?    ?', 0, 0.5, 0.426, 1.337, 0.34, 0xffe67a)
      box(0, 0.837, 0, w - 0.1, 0.051, d - 0.091, cream, lamp)
      halo(0, 0.841, 0, 3.56, 1.7)
      frame(0, 0, 0, 0, true)
      box(0, 0.085, 0.41, w, 0.21, d, 0x88442b, 6)
      for (const f of [-1, 1]) box(f * 0.819, 0.085, 0.41, 0.144, 0.234, d + 0.041, brass, metal)
      const lid = part()
      lid.rotation.order = 'YXZ'
      lid.rotation.y = a
      lid.position.set(q.x - 0.41 * q.normal!.x, y + 0.869, q.z - 0.41 * q.normal!.z)
      change.push((match, t, eye) => {
        lid.visible = nearby(q, eye)
        const age = match.tick - (match.stations[i].openedAt ?? -600)
        lid.rotation.x =
          -1.41 * T.MathUtils.smoothstep(age, 0, 16) * (1 - T.MathUtils.smoothstep(age, 75, 112))
      })
    } else if (q.device === 'encore' || q.kind === 'bench') {
      const finale = q.device === 'encore',
        accent = finale ? gold : 0xff8dee
      box(0, 1.192, 0, w, 2.318, d, black, 11)
      box(0, 1.216, 0.602, w - 0.28, 1.776, 0.139, wine, 11)
      for (const f of [-1, 1]) {
        box(f * 1.18, 1.164, 0.618, 0.132, 2.291, 0.143, brass, metal)
        for (let j = 0; j < 9; j++)
          box(f * 1.18, 0.261 + 0.218 * j, 0.706, 0.076, 0.081, 0.045, accent, lamp)
      }
      box(0, 0.825, 0.687, 2.206, 0.113, 0.361, gold, metal)
      box(0, 0.417, 0.68, 1.19, 0.314, 0.036, black)
      box(0, 2.161, 0.718, 2.581, 0.478, 0.089, brass, metal)
      text(finale ? 'JACKPOT' : 'PACK-A-PUNCH', 0, 2.16, 0.766, 2.507, 0.424, accent)
      if (finale) {
        for (const [j, index] of chips.entries()) {
          const x = (j - 1) * 0.684
          box(x, 1.363, 0.702, 0.607, 0.745, 0.12, black, 11)
          frame(0, 0, 0, 0, true)
          coin(k, tokenColors[j])
          const token = part()
          token.scale.setScalar(0.635)
          token.position.set(q.x + x, y + 1.363, q.z + 0.82)
          token.rotation.x = Math.PI / 2
          change.push((match, t, eye) => {
            token.visible = match.stations[index].open && nearby(q, eye)
          })
          frame(q.x, y, q.z, a)
        }
        text('3 CHIPS', 0, 0.436, 0.707, 1.09, 0.243)
      } else {
        box(0, 1.352, 0.67, 1.957, 0.764, 0.137, black)
        for (let j = -3; j <= 3; j++) box(j * 0.23, 1.346, 0.748, 0.113, 0.596, 0.093, accent, 20)
        text('5000 PTS', 0, 0.435, 0.713, 1.11, 0.23)
      }
      halo(0, 2.27, 0.774, 3.575, 1.465, finale ? '#ffab45' : '#fd6dbc')
      if (finale) {
        // Ornate Art-Deco rear monument facade (directly greets players exiting the Lift onto Moon Stage!).
        frame(q.x, y, q.z, a + Math.PI)
        box(0, 1.216, 0.61, w - 0.26, 1.86, 0.1, wine, 11)
        for (const f of [-1, 1]) {
          box(f * 1.18, 1.18, 0.63, 0.14, 2.28, 0.12, brass, metal)
          box(f * 1.04, 1.34, 0.68, 0.045, 1.02, 0.04, accent, lamp)
          box(f * 0.72, 0.42, 0.67, 0.34, 0.34, 0.04, gold, metal, 0, Math.PI / 4)
        }
        for (const h of [0.14, 0.76, 1.94, 2.3]) box(0, h, 0.63, w + 0.06, 0.08, 0.12, gold, metal)
        box(0, 1.34, 0.66, 1.62, 1.08, 0.04, black, 11)
        art(9, 0, 1.34, 0.69, 1.5, 1.0)
        text('MOON STAGE  •  ENCORE', 0, 2.14, 0.69, 2.38, 0.36, accent, 0x270c1b)
        halo(0, 1.65, 0.85, 3.2, 2.0, '#ffbe5c')
      }
    }
  }
  return (match: Match, t: number, eye: T.Vector3) => {
    for (const apply of change) apply(match, t, eye)
  }
}
