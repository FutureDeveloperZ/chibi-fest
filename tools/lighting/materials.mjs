// Rebuild the GPU textures from CC0 Poly Haven scans. Only the export step needs the originals.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import sharp from 'sharp'
import { FloatType, Vector3 } from 'three'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'

const cache = '.cache/overpass-src/'
const out = 'public/environment/'
mkdirSync(cache, { recursive: true })

function source(local, url) {
  const path = cache + local
  if (!existsSync(path)) {
    execFileSync('curl', [
      '-fsSL',
      '--retry',
      '3',
      'https://dl.polyhaven.org/file/ph-assets/' + url,
      '-o',
      path + '.tmp',
    ])
    renameSync(path + '.tmp', path)
  }
  return path
}

async function pavement() {
  const size = 1024
  const width = size * 2
  const color = Buffer.alloc(width * width * 3)
  const relief = Buffer.alloc(color.length)
  const tiles = ['cracked_concrete', 'aerial_asphalt_01', 'concrete_layers', 'damaged_concrete_floor_02']
  for (const [id, tile] of tiles.entries()) {
    const [diff, normal, arm] = await Promise.all(
      ['diff', 'nor_gl', 'arm'].map((map) => {
        const file = source(
          tile + (map === 'diff' ? '' : '_' + map) + '.jpg',
          'Textures/jpg/1k/' + tile + '/' + tile + '_' + map + '_1k.jpg',
        )
        return sharp(file).resize(size, size).removeAlpha().toColourspace('srgb').raw().toBuffer()
      }),
    )
    for (let i = 0; i < size * size; i++) {
      const j = i * 3
      const target =
        3 * ((Math.floor(i / size) + (id >> 1) * size) * width + (i % size) + (id & 1) * size)
      for (let channel = 0; channel < 3; channel++) {
        color[target + channel] = diff[j + channel] * (0.58 + (0.42 * arm[j]) / 255)
      }
      // Two tangent-space components and perceptual roughness. Reconstruct Z in GLSL.
      relief[target] = normal[j]
      relief[target + 1] = normal[j + 1]
      relief[target + 2] = arm[j + 1]
    }
  }
  for (const [file, data, quality] of [
    ['overpass-stone', color, 86],
    ['overpass-relief', relief, 85],
  ]) {
    await sharp(data, { raw: { width, height: width, channels: 3 } })
      .webp({ quality, smartSubsample: true, effort: 6 })
      .toFile(out + file + '.webp')
  }
}

// Linear equirectangular radiance, compressed with a logarithmic transfer function.
// The first two bands of the cosine-convolved irradiance are enough for the diffuse term.
// Specular fetches read the original spatial distribution (including highlights over 1).
async function probe(name, size, output, width) {
  const path = source(
    name + (size === '4k' ? '_4k' : '') + '.hdr',
    'HDRIs/hdr/' + size + '/' + name + '_' + size + '.hdr',
  )
  const file = readFileSync(path)
  const hdr = new HDRLoader()
    .setDataType(FloatType)
    .parse(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength))
  const { data, width: w, height: h } = hdr
  const raw = Buffer.alloc(w * h * 3)
  const rows = Array.from({ length: 4 }, () => new Vector3())
  const color = new Vector3()
  let total = 0
  for (let y = 0; y < h; y++) {
    const polar = (Math.PI * (y + 0.5)) / h
    const weight = Math.sin(polar)
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      color.fromArray(data, i * 4).clampScalar(0, 31.875)
      for (let k = 0; k < 3; k++) {
        raw[i * 3 + k] = Math.round((255 * Math.log2(1 + 8 * color.getComponent(k))) / 8)
      }
      const angle = 2 * Math.PI * ((x + 0.5) / w - 0.5)
      total += weight
      rows[0].addScaledVector(color, weight)
      rows[1].addScaledVector(color, 2 * weight * weight * Math.cos(angle))
      rows[2].addScaledVector(color, 2 * weight * Math.cos(polar))
      rows[3].addScaledVector(color, 2 * weight * weight * Math.sin(angle))
    }
  }
  await sharp(raw, { raw: { width: w, height: h, channels: 3 } })
    .resize(width)
    .webp({ quality: 95, smartSubsample: true, effort: 6 })
    .toFile(out + output + '.webp')
  return rows.map((v) =>
    v
      .divideScalar(total)
      .toArray()
      .map((c) => +c.toFixed(6)),
  )
}

if (process.argv.includes('--overpass-probes')) {
  // Raw linear-light estimates are square-root encoded in Blender, with the sky masked out.
  await sharp(readFileSync(cache + 'court.rgba'), { raw: { width: 1024, height: 512, channels: 4 } })
    .webp({ quality: 91, effort: 6, smartSubsample: true })
    .toFile(out + 'overpass-probes.webp')
} else {
  await pavement()
  const sky = await probe('industrial_sunset_puresky', '4k', 'dusk-radiance', 3072)
  const room = await probe('hotel_room', '1k', 'hall-radiance', 512)
  writeFileSync('packages/rendering/irradiance.json', JSON.stringify({ sky, room }, null, 2) + '\n')
}
