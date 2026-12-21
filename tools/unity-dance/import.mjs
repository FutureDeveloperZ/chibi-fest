import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { sharedJointFor } from '../dance-import.mjs'

const source = process.argv[2]
if (!source) throw Error('Usage: node tools/unity-dance/import.mjs <bake-output>')
const output = 'assets/dances'
const files = (await readdir(source)).filter((file) => /^[a-z0-9]+-\d+\.tsv$/.test(file)).sort()
const parents = { hips: null, spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck' }
for (const side of ['left', 'right']) {
  parents[side + 'Shoulder'] = 'chest'
  parents[side + 'UpperArm'] = side + 'Shoulder'
  parents[side + 'Forearm'] = side + 'UpperArm'
  parents[side + 'Hand'] = side + 'Forearm'
  parents[side + 'Thigh'] = 'hips'
  parents[side + 'Calf'] = side + 'Thigh'
  parents[side + 'Foot'] = side + 'Calf'
  parents[side + 'Toes'] = side + 'Foot'
}

await mkdir(output, { recursive: true })
const previous = await readFile(join(output, 'index.json'), 'utf8')
  .then(JSON.parse)
  .catch((error) => {
    if (error.code !== 'ENOENT') throw error
    return []
  })
const previousById = new Map(previous.map((entry) => [entry.id, entry]))
const entries = []
for (const file of files) {
  const [name, length, header, ...samples] = (await readFile(join(source, file), 'utf8'))
    .trim()
    .split(/\r?\n/)
  const duration = Number(length)
  const names = header.split('\t').map(sharedJointFor)
  if (
    !name ||
    !Number.isFinite(duration) ||
    duration <= 0 ||
    samples.length < 2 ||
    names.length !== Object.keys(parents).length ||
    new Set(names).size !== names.length ||
    names.some((joint) => !Object.hasOwn(parents, joint))
  )
    throw Error('Invalid clip: ' + file)
  const joints = Object.fromEntries(
    names.map((joint) => [
      joint,
      {
        parent: parents[joint],
        rest: [0, 0, 0, 1],
        frames: [],
      },
    ]),
  )
  for (const sample of samples) {
    const rotations = sample.split('\t')
    if (rotations.length !== names.length) throw Error('Invalid frame in ' + file)
    for (const [index, rotation] of rotations.entries()) {
      const values = rotation.split(',').map(Number)
      if (
        values.length !== 4 ||
        Math.abs(Math.hypot(...values) - 1) > 0.001 ||
        values.some((value) => !Number.isFinite(value))
      )
        throw Error('Invalid rotation in ' + file)
      joints[names[index]].frames.push(...values.map((value) => Math.round(value * 100000) / 100000))
    }
  }
  const moves = Object.values(joints).some(({ frames }) => {
    for (let i = 4; i < frames.length; i += 4) {
      const dot =
        frames[i] * frames[0] +
        frames[i + 1] * frames[1] +
        frames[i + 2] * frames[2] +
        frames[i + 3] * frames[3]
      if (Math.abs(dot) < 0.9999) return true
    }
    return false
  })
  if (!moves) {
    console.warn('Skipped static clip ' + name)
    continue
  }

  const pack = file.startsWith('glizzyemote-') ? 'GlizzyEmotes' : 'BadAssCompany'
  const label = name.replace(/([a-z0-9])([A-Z])/g, '$1 $2') + ' · ' + pack
  const id = 'local-' + file.slice(0, -4)
  const fps = (samples.length - 1) / duration
  await writeFile(
    join(output, id + '.json'),
    JSON.stringify({ version: 1, sourceRig: 'unity-humanoid', id, label, fps, duration, joints }),
  )
  const previousEntry = previousById.get(id)
  const audio = previousEntry?.label === label ? previousEntry.audio : undefined
  entries.push({ id, label, duration, clip: id, src: '/local-dances/' + id + '.json', audio })
}
if (!entries.length) throw Error('No dance clips were imported')
entries.sort((a, b) => a.label.localeCompare(b.label))
await writeFile(join(output, 'index.json'), JSON.stringify(entries))
console.log('Imported ' + entries.length + ' local dance clips')
