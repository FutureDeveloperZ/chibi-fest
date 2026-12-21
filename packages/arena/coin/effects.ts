import { goldTrain, spinAngle, trapLane } from '../../simulation/coin-actions'
import type { Match } from '../../simulation/types'
import { brass, cloth, cream, gold, type Kit, lamp, metal, mint, red, tau, wine } from './kit'

// Each mechanism gets one reusable mesh, driven by the authoritative tick.
// There are no per-frame particles or timers to drift between party members.
export function trapEffects(k: Kit, s: Match) {
  const { frame, part, box, ring, tube, rand } = k
  const update: ((match: Match) => void)[] = []
  for (const [i, q] of s.stations.entries()) {
    if (q.device !== 'trap') continue
    frame(0, 0, 0, 0, true)
    let x = q.x,
      z = q.z
    switch (q.name) {
      case 'Solar Spin':
        z = 3
        for (const a of [-1, 1]) {
          box(0, 0.112, a * 6, 1.28, 0.042, 4, 0xe16016, 25)
          box(0, 0.536, a * 3.77, 1.28, 0.042, 3.18, 0xe16016, 25)
          for (const d of [-1, 1]) {
            box(0.61 * d, 0.18, a * 6, 0.038, 0.143, 4, cream, lamp)
            box(0.61 * d, 0.577, a * 3.77, 0.038, 0.143, 3.18, cream, lamp)
          }
          for (let j = 0; j < 15; j++)
            box(
              rand() - 0.5,
              0.38 + rand() * 0.48,
              a * (4 + rand() * 3.78),
              0.047,
              0.46,
              0.046,
              cream,
              25,
            )
        }
        break
      case 'Coin Stamp':
        x = z = 0
        ring(0, 0.093, 0, 16, 5.8, 0xff9632, 25, 16, Math.PI / 2 - 0.4, Math.PI / 2 + 0.4)
        for (let j = 0; j < 20; j++) {
          const a = rand() * 0.79 - 0.4,
            r = 10.7 + rand() * 4.87
          tube(r * Math.sin(a), 0.27 + rand() * 1.39, r * Math.cos(a), 0.398, 0.121, gold, metal, 10)
        }
        break
      case 'Gold Rush':
        for (let j = 0; j < 58; j++) {
          const u = rand() * tau,
            r = Math.sqrt(rand()) * 3.07
          tube(
            Math.cos(u) * r,
            0.2 + (3.2 - r) * rand(),
            Math.sin(u) * r,
            0.485,
            0.122,
            j % 3 ? gold : cream,
            j % 3 ? metal : lamp,
            10,
          )
        }
        ring(0, 0.09, 0, 3.8, 0.14, cream, lamp)
        break
      case 'Curtain Call':
        z = -23.75
        for (let j = 0; j < 22; j++) {
          tube(0.134 * (j % 2), 2.9, j * 0.5 - 5.25, 0.347, 5.73, j % 2 ? wine : 0x591632, cloth, 10)
          tube(0.134 * (j % 2), 0.37, j * 0.5 - 5.25, 0.351, 0.093, gold, metal, 10)
        }
        for (const f of [-1, 1]) box(f * 1.49, 0.077, 0, 0.038, 0.054, 10.9, cream, lamp)
        break
      case 'Glass Encore':
        ring(0, 0.08, 0, 8, 0.064, mint, lamp)
        for (let j = 0; j < 65; j++) {
          const a = rand() * tau,
            r = rand() * 3
          box(
            r * Math.sin(a),
            rand() * 0.43,
            r * Math.cos(a),
            0.064,
            0.736,
            0.138,
            j % 3 ? mint : cream,
            25,
            a,
            a,
          )
        }
        for (const r of [1.6, 2.2, 2.99]) ring(0, 0.133, 0, r, 0.09, brass, metal)
        break
      case 'Wild Reels':
        x = 19
        for (const f of [-1, 1]) box(0, 0.051, f * 1.94, 18, 0.05, 0.078, red, lamp)
        for (let j = -8; j <= 8; j++) box(j, 0.071, 0, 0.146, 0.077, 3.7, 0xff7363, 25, 0.24)
        break
      case 'Cold Snap':
        x = -35
        z = -6
        for (let j = 0; j < 130; j++)
          box(
            rand() * 21 - 10.5,
            rand() * 0.61,
            rand() * 27 - 13.5,
            0.186,
            0.81,
            0.079,
            0x60d8fd,
            25,
            rand() * tau,
            rand() - 0.5,
          )
        break
      case 'Cash Back':
      case 'Tidal Wave': {
        const blue = q.name === 'Tidal Wave'
        x = 35
        z = blue ? 24 : -2
        for (let j = -4; j <= 4; j++)
          for (const a of [-1, 1]) {
            for (const b of [-1, 1])
              box(
                j * 2 + a * 0.47,
                0.067,
                b * 2,
                1.29,
                0.072,
                0.173,
                blue ? mint : gold,
                25,
                a * (blue ? 0.63 : -0.63),
              )
          }
        break
      }
      case 'All In':
        for (let j = 0; j < 105; j++) {
          const a = rand() * tau,
            r = rand() * 8.4
          tube(r * Math.cos(a), rand() * 1.92, r * Math.sin(a), 0.112, 0.052, j % 2 ? cream : red, 25, 8)
        }
        break
      default:
        for (const r of [1, 2, 3.4, 5.5, 8, 11, 15]) ring(0, 0.087, 0, r, 0.069, mint, 25)
        for (let j = 0; j < 6; j++) ring(0, 1.6 + j * 0.23, 0, 0.567 + j * 0.116, 0.044, mint, lamp)
    }
    const obj = part()
    obj.position.set(x, q.deck!, z)
    if (q.name === 'Curtain Call') obj.rotation.y = Math.PI / 2
    update.push((match) => {
      const now = match.stations[i],
        tick = match.tick
      obj.visible = (now.until ?? 0) > tick
      if (!obj.visible) return
      const a = spinAngle(now, tick)
      switch (now.name) {
        case 'Solar Spin':
        case 'Coin Stamp':
          obj.rotation.y = a
          break
        case 'Gold Rush': {
          const { x, z } = goldTrain(now, tick)
          obj.position.set(x, q.deck!, z)
          obj.rotation.y = a
          break
        }
        case 'Wild Reels':
          obj.position.z = -12 + trapLane(now, tick) * 4
          break
        case 'Cash Back':
          obj.position.z = z - ((tick % 165) / 165 - 0.5) * 15
          break
        case 'Tidal Wave':
          obj.position.z = z + ((tick % 145) / 145 - 0.5) * 12
          break
        case 'All In':
          obj.position.y = 0.4 + 0.5 * (1 + Math.sin(4 * a))
          obj.rotation.y = a
          break
      }
    })
  }
  return (match: Match) => {
    for (const apply of update) apply(match)
  }
}
