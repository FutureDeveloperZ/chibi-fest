import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { coinDecks, fittings, outline, walls, rooms as zones } from '../../packages/simulation/coin.ts'
import { createMatch } from '../../packages/simulation/index.ts'
import { gallery, galleryView, kinoFloor, rooms } from '../../packages/simulation/kino.ts'
import { zombieMaps } from '../../packages/simulation/maps.ts'

const write = process.argv.includes('--write')
for (const { name, id } of zombieMaps) {
  const s = createMatch({ mode: 'zombies', map: id, humans: 4 })
  const coin = id === 2
  const folder = 'docs/maps/' + name.toLowerCase().replaceAll(' ', '-')
  if (write) mkdirSync(folder, { recursive: true })
  const files = new Map<string, string>()
  for (const y of coin ? coinDecks : [0, gallery]) {
    const parts = [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-54 -46 108 92" width="1080" height="920">`,
      '<rect x="-54" y="-46" width="108" height="92" fill="#101b2e"/>',
      `<text x="-51" y="-41" font-family="sans-serif" font-size="2.3" fill="white">${name} · ${y} m</text>`,
    ]
    if (coin) {
      parts.push(
        `<path fill-rule="evenodd" fill="#354866" d="${outline(y)
          .map((r) => 'M' + r.map((v) => v.join(' ')).join('L') + 'Z')
          .join('')}"/>`,
      )
      for (const w of walls.filter((w) => w.deck === y))
        parts.push(`<path d="M${w.x} ${w.z}L${w.X} ${w.Z}" stroke="#ccdff9" stroke-width=".28"/>`)
      for (const f of fittings.filter((f) => f.deck === y))
        parts.push(
          `<rect x="${-f.w / 2}" y="${-f.d / 2}" width="${f.w}" height="${f.d}" transform="translate(${f.x} ${f.z}) rotate(${(-(f.angle ?? 0) * 180) / Math.PI})" fill="#657ea4"/>`,
        )
    } else {
      for (const room of rooms) {
        for (let z = room.z - room.d / 2; z < room.z + room.d / 2; z += 0.25) {
          let path = '',
            start: number | undefined
          for (let x = room.x - room.w / 2; x < room.x + room.w / 2; x += 0.25) {
            const h = kinoFloor(x + 0.125, z + 0.125, y)
            if (h === y || (h > 0 && h < gallery)) start ??= x
            else if (start !== undefined) {
              path += `M${start} ${z}H${x}v.25H${start}Z`
              start = undefined
            }
          }
          if (start !== undefined) path += `M${start} ${z}H${room.x + room.w / 2}v.25H${start}Z`
          if (path) parts.push(`<path fill="#354866" d="${path}"/>`)
        }
      }
      for (const c of galleryView(s, y).cover.filter((c) => (c.h ?? 1.73) > y))
        parts.push(
          `<rect x="${c.x - c.w / 2}" y="${c.z - c.d / 2}" width="${c.w}" height="${c.d}" fill="#94afcf"/>`,
        )
    }
    const labels = coin
      ? zones.filter((row) => row[1] === y).map(([name, , x, z]) => ({ name, x, z }))
      : rooms.filter((r) => kinoFloor(r.x, r.z, y) === y)
    for (const r of labels)
      parts.push(
        `<text x="${r.x}" y="${r.z}" fill="white" text-anchor="middle" font-size="1.25" font-family="sans-serif">${r.name}</text>`,
      )
    for (const q of s.stations)
      if ((q.deck ?? 0) === y)
        parts.push(
          `<circle cx="${q.x}" cy="${q.z}" r=".42" fill="${q.kind === 'window' ? '#fa776f' : '#ffc363'}"/>`,
        )
    for (const p of s.players)
      if (p.deck === y) parts.push(`<circle cx="${p.x}" cy="${p.z}" r=".48" fill="#51e8db"/>`)
    parts.push('</svg>')
    files.set('floor-' + y + '.svg', parts.join('\n') + '\n')
  }
  files.set(
    'locations.json',
    JSON.stringify(
      {
        rooms: coin ? zones : rooms,
        spawns: s.players.map(({ x, z, deck }) => ({ x, z, deck })),
        stations: s.stations,
      },
      null,
      2,
    ) + '\n',
  )
  for (const [file, content] of files) {
    const path = folder + '/' + file
    if (write) writeFileSync(path, content)
    else if (readFileSync(path, 'utf8') !== content)
      throw Error(path + ' differs from current map. Review the change before regenerating.')
  }
}
