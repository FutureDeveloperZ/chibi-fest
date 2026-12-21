import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { type Content, validateContent } from '../packages/content/definition.ts'
import { weapons } from '../packages/simulation/weapons.ts'

const templates = {
  weapon: { spec: weapons.AR },
  character: { outfit: 'c010_00', weapon: 'AR', ability: 0 },
  ability: { charge: 100, duration: 6, effect: 'shield' },
  enemy: { health: 100, speed: 2, reach: 1.55, damage: 17 },
  map: { name: 'Practice', floors: [0], spawn: [0, 0, 0] },
  mode: { players: 6, seconds: 300, target: 20 },
  item: { effect: 'double', duration: 20 },
}
const destinations = {
  weapon: 'simulation/weapons.ts and the loadout, artwork and economy tables',
  character: 'simulation/roster.ts and the character asset manifest',
  ability: 'simulation/combat.ts and the roster role table',
  enemy: 'simulation/zombies.ts and the horde director',
  map: 'simulation/maps.ts, map initialization, scene, navigation and visual tests',
  mode: 'simulation/types.ts, step dispatch and results UI',
  item: 'simulation/drops.ts and pickup resolution in simulation/objectives.ts',
}
export function generate(root: string, kind: string, id: string) {
  if (!Object.hasOwn(templates, kind) || !/^[a-z][a-z0-9-]{0,47}$/.test(id))
    throw Error('Expected a content type and a lowercase slug')
  const key = kind as keyof typeof templates
  const content = { ...templates[key], id, kind: key, ...(key === 'map' ? { name: id } : {}) } as Content
  validateContent(content)
  const parent = join(root, 'packages/content', key)
  mkdirSync(parent, { recursive: true })
  const folder = join(parent, id)
  mkdirSync(folder)
  const write = (file: string, data: string) => writeFileSync(join(folder, file), data, { flag: 'wx' })
  write(
    'index.ts',
    `import type {Content} from '../../definition.ts'\nexport const definition = ${JSON.stringify(content, null, 2)} satisfies Content\n`,
  )
  write(
    'definition.test.ts',
    `import test from 'node:test'\nimport {validateContent} from '../../definition.ts'\nimport {definition} from './index.ts'\ntest('${kind} / ${id}',()=>validateContent(definition))\n`,
  )
  write(
    'README.md',
    `# ${id}\n\nThis draft is discovered by npm test. Review its values, then integrate it with ${destinations[key]}. Add behavior and asset tests before exposing it to players.\n`,
  )
  if (key === 'map') {
    copyFileSync('docs/skills/map-making-guide.md', join(folder, 'map-making-guide.md'))
    write(
      'specification.md',
      '# ' +
        id +
        '\n\n## Engine measurements\n## Layout source and per-floor plans\n## Numeric rooms, curves and stairs\n## Spawns, objectives and items\n## Look references\n## Decisions and open questions\n## Fun score and approval\n## Checks and captures\n',
    )
  }
  return folder
}
if (process.argv[1]?.endsWith('/generate.ts'))
  console.log(generate(process.cwd(), process.argv[2] ?? '', process.argv[3] ?? ''))
