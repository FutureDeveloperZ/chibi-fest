import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  activeStyleForGroup,
  filterAndSortGroups,
  findCharacterGroup,
  formatEmoteDuration,
  getEmoteVisual,
  groupRoster,
  isEmoteFavorited,
  isGroupFavorited,
  type RosterEntry,
  rosterUnitCode,
  toggleEmoteFavorite,
  toggleGroupFavorite,
} from '../apps/client/features/lobby/locker-data'

const roster: RosterEntry[] = JSON.parse(readFileSync('packages/characters/roster.json', 'utf8'))

test('groupRoster collapses character skins under one base character and extracts clean style labels', () => {
  const groups = groupRoster(roster)
  assert.ok(groups.length < roster.length, 'grouping should collapse multi-style skins')
  const rapi = findCharacterGroup(groups, 'c010_00')
  assert.equal(rapi.baseName, 'Rapi')
  assert.equal(rapi.unitKey, 'c010')
  assert.equal(rapi.unitCode, '10')
  assert.equal(rapi.styles.length, 3)
  assert.deepEqual(
    rapi.styles.map((s) => [s.id, s.styleLabel, s.isBase]),
    [
      ['c010_00', 'Default', true],
      ['c010_01', 'White Promise', false],
      ['c010_02', 'Classic Vacation', false],
    ],
  )
  // Also handles " · " separator used by Phantom / Cinderella outfits
  const phantom = findCharacterGroup(groups, 'c580_00')
  assert.equal(phantom.baseName, 'Phantom')
  assert.ok(phantom.styles.some((s) => s.styleLabel === 'Outfit 02'))
})

test('activeStyleForGroup reflects equipped variant and falls back to base style', () => {
  const groups = groupRoster(roster)
  const rapi = findCharacterGroup(groups, 'c010_00')
  assert.equal(activeStyleForGroup(rapi, 'c010_02').id, 'c010_02')
  assert.equal(activeStyleForGroup(rapi, 'c011_00').id, 'c010_00')
})

test('filterAndSortGroups searches across both character names and variant style names', () => {
  const groups = groupRoster(roster)
  const byStyle = filterAndSortGroups(groups, 'Classic Vacation', 'Roster', [])
  assert.equal(byStyle.length, 1)
  assert.equal(byStyle[0].baseName, 'Rapi')

  const stars = toggleGroupFavorite(byStyle[0], [], 'c010_02')
  assert.equal(isGroupFavorited(byStyle[0], stars), true)
  const favs = filterAndSortGroups(groups, '', 'Favorites', stars)
  assert.deepEqual(
    favs.map((g) => g.baseName),
    ['Rapi'],
  )
  const cleared = toggleGroupFavorite(byStyle[0], stars, 'c010_00')
  assert.equal(isGroupFavorited(byStyle[0], cleared), false)
  assert.equal(rosterUnitCode('c010_02'), '10')
})

test('getEmoteVisual produces deterministic motifs, palettes, and duration formatting', () => {
  const hello = getEmoteVisual({ id: 'talk_1', label: 'Hello', duration: 3 })
  assert.equal(hello.category, 'action')
  assert.equal(hello.motif, 'wave')
  assert.equal(hello.durationText, '3s')
  assert.equal(hello.hasAudio, false)

  const shred = getEmoteVisual({
    id: 'local-badassupdate10and11-1',
    label: 'Air Shredder',
    duration: 5.36,
    src: '/local-dances/local-badassupdate10and11-1.json',
    audio: '/local-dances/local-badassupdate10and11-1.ogg',
  })
  assert.equal(shred.category, 'dance')
  assert.equal(shred.motif, 'guitar')
  assert.equal(shred.hasAudio, true)
  assert.equal(formatEmoteDuration(92), '1:32')

  const stars = toggleEmoteFavorite(shred.motif, [])
  assert.equal(isEmoteFavorited(shred.motif, stars), true)
  assert.equal(isEmoteFavorited(shred.motif, toggleEmoteFavorite(shred.motif, stars)), false)
})
