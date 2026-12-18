import { DataTexture, RGFormat, Vector2 } from 'three'
import { inside as coinFloorAt } from '../simulation/coin-path'
import { gallery, kinoFloor } from '../simulation/kino'

// Quarter-metre samples cover 128 m on each axis. Red and green describe
// the two possible intervening slabs. The mask is independent of doors.
export const span = 128
const size = span * 4
export function deckOcclusion(map: number) {
  const mask = new Uint8Array(size * size * 2)
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const x = (i + 0.5) / 4 - span / 2,
        z = (j + 0.5) / 4 - span / 2
      const index = (j * size + i) * 2
      if (map === 1) {
        if (kinoFloor(x, z, gallery) === gallery) mask[index] = 255
      } else {
        // Same opening as the lift cutout in the architecture shader.
        if (Math.abs(x) < 2.12 && z < -36.26 && z > -39.8) continue
        if (coinFloorAt(x, z, 0)) mask[index] = 255
        if (coinFloorAt(x, z, 6)) mask[index + 1] = 255
      }
    }
  const texture = new DataTexture(mask, size, size, RGFormat)
  texture.needsUpdate = true
  // Sample the middle of a slab so both visible faces can receive light.
  const planes = map === 1 ? new Vector2(gallery - 0.14, 1000) : new Vector2(-0.075, 5.925)
  return { texture, planes }
}
