export type RosterEntry = {
  id: string
  name: string
  rarity: string
  portrait: string
}

export type CharacterStyle = RosterEntry & {
  styleLabel: string
  isBase: boolean
}

export type CharacterGroup = {
  unitKey: string
  unitCode: string
  baseName: string
  rarity: string
  base: CharacterStyle
  styles: CharacterStyle[]
}

export type EmoteInput = {
  id: string
  label: string
  duration: number
  src?: string
  audio?: string
}

export type EmoteCategory = 'action' | 'dance'

export type EmoteMotif =
  | 'wave'
  | 'cheer'
  | 'sprint'
  | 'rest'
  | 'guitar'
  | 'heart'
  | 'star'
  | 'flame'
  | 'crown'
  | 'spark'
  | 'bounce'
  | 'spin'
  | 'groove'
  | 'vibe'

export type EmotePalette = {
  id: string
  bgStart: string
  bgEnd: string
  accent: string
  glow: string
}

export type EmoteVisual = {
  category: EmoteCategory
  motif: EmoteMotif
  palette: EmotePalette
  durationText: string
  hasAudio: boolean
}

export function rosterUnitKey(id: string) {
  const m = /^c(\d+)_/.exec(id)
  return m ? 'c' + m[1] : id
}

export function rosterUnitCode(id: string) {
  const m = /^c(\d+)_/.exec(id)
  return m ? String(parseInt(m[1], 10)) : ''
}

export function extractStyleLabel(baseName: string, fullName: string, isBase: boolean) {
  if (isBase || fullName === baseName) return 'Default'
  const dashPrefix = baseName + ' - '
  if (fullName.startsWith(dashPrefix)) return fullName.slice(dashPrefix.length).trim() || 'Default'
  const dotPrefix = baseName + ' · '
  if (fullName.startsWith(dotPrefix)) return fullName.slice(dotPrefix.length).trim() || 'Default'
  return fullName
}

export function groupRoster(entries: readonly RosterEntry[]): CharacterGroup[] {
  const buckets = new Map<string, RosterEntry[]>()
  for (const entry of entries) {
    const key = rosterUnitKey(entry.id)
    const bucket = buckets.get(key)
    if (bucket) bucket.push(entry)
    else buckets.set(key, [entry])
  }
  const groups: CharacterGroup[] = []
  for (const [unitKey, list] of buckets) {
    const baseEntry = list.find((item) => item.id.endsWith('_00')) ?? list[0]
    const ordered = [baseEntry, ...list.filter((item) => item !== baseEntry)]
    const styles: CharacterStyle[] = ordered.map((item) => {
      const isBase = item.id === baseEntry.id
      return {
        ...item,
        isBase,
        styleLabel: extractStyleLabel(baseEntry.name, item.name, isBase),
      }
    })
    groups.push({
      unitKey,
      unitCode: rosterUnitCode(baseEntry.id),
      baseName: baseEntry.name,
      rarity: baseEntry.rarity,
      base: styles[0],
      styles,
    })
  }
  return groups
}

export function findCharacterGroup(groups: readonly CharacterGroup[], characterId: string) {
  return groups.find((group) => group.styles.some((style) => style.id === characterId)) ?? groups[0]
}

export function activeStyleForGroup(group: CharacterGroup, equippedId: string) {
  return group.styles.find((style) => style.id === equippedId) ?? group.base
}

export function isGroupFavorited(group: CharacterGroup, stars: readonly string[]) {
  return group.styles.some((style) => stars.includes(style.id))
}

export function toggleGroupFavorite(
  group: CharacterGroup,
  stars: readonly string[],
  activeStyleId: string,
) {
  if (isGroupFavorited(group, stars)) {
    const ids = new Set(group.styles.map((style) => style.id))
    return stars.filter((id) => !ids.has(id))
  }
  return [...stars, activeStyleId]
}

export function filterAndSortGroups(
  groups: readonly CharacterGroup[],
  query: string,
  sort: string,
  stars: readonly string[],
) {
  const needle = query.trim().toLowerCase()
  const filtered = groups.filter((group) => {
    if (sort === 'Favorites' && !isGroupFavorited(group, stars)) return false
    if (!needle) return true
    if (group.baseName.toLowerCase().includes(needle)) return true
    return group.styles.some(
      (style) =>
        style.name.toLowerCase().includes(needle) || style.styleLabel.toLowerCase().includes(needle),
    )
  })
  if (sort === 'A–Z') {
    filtered.sort((a, b) => a.baseName.localeCompare(b.baseName))
  } else {
    filtered.sort((a, b) => Number(/^C\d+$/.test(a.baseName)) - Number(/^C\d+$/.test(b.baseName)))
  }
  return filtered
}

export function emoteStarKey(emoteId: string) {
  return 'emote:' + emoteId
}

export function isEmoteFavorited(emoteId: string, stars: readonly string[]) {
  return stars.includes(emoteStarKey(emoteId))
}

export function toggleEmoteFavorite(emoteId: string, stars: readonly string[]) {
  const key = emoteStarKey(emoteId)
  return stars.includes(key) ? stars.filter((item) => item !== key) : [...stars, key]
}

const palettes: readonly EmotePalette[] = [
  { id: 'cyan', bgStart: '#10497d', bgEnd: '#091f42', accent: '#6beeff', glow: '#6beeff55' },
  { id: 'violet', bgStart: '#49248a', bgEnd: '#191042', accent: '#c997ff', glow: '#c997ff55' },
  { id: 'magenta', bgStart: '#7d1c60', bgEnd: '#280b2d', accent: '#ff7ed1', glow: '#ff7ed155' },
  { id: 'gold', bgStart: '#7c5310', bgEnd: '#2b1b08', accent: '#ffe169', glow: '#ffe16955' },
  { id: 'emerald', bgStart: '#12655d', bgEnd: '#09242d', accent: '#64ffd3', glow: '#64ffd355' },
  { id: 'coral', bgStart: '#812936', bgEnd: '#2a0f1d', accent: '#ff8d7a', glow: '#ff8d7a55' },
  { id: 'sky', bgStart: '#165a96', bgEnd: '#0b2244', accent: '#80d0ff', glow: '#80d0ff55' },
  { id: 'indigo', bgStart: '#29378a', bgEnd: '#10153c', accent: '#99b4ff', glow: '#99b4ff55' },
]

const fallbackDanceMotifs: readonly EmoteMotif[] = ['groove', 'bounce', 'spin', 'vibe', 'spark', 'star']

function hashString(text: string) {
  let hash = 2166136261
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

export function formatEmoteDuration(seconds: number) {
  const safe = Math.max(1, Math.round(seconds))
  if (safe < 60) return `${safe}s`
  const mins = Math.floor(safe / 60)
  const rem = safe % 60
  return `${mins}:${String(rem).padStart(2, '0')}`
}

function matchMotif(emote: EmoteInput, hash: number): { motif: EmoteMotif; paletteIndex?: number } {
  if (emote.id === 'talk_1') return { motif: 'wave', paletteIndex: 0 }
  if (emote.id === 'talk_2') return { motif: 'cheer', paletteIndex: 3 }
  if (emote.id === 'run') return { motif: 'sprint', paletteIndex: 4 }
  if (emote.id === 'idle') return { motif: 'rest', paletteIndex: 6 }

  const name = emote.label.toLowerCase()
  if (/\b(hi|hello|bye|wave|salute|hey)\b/.test(name)) return { motif: 'wave', paletteIndex: 0 }
  if (/\b(cheer|celebrat|hype|victory|fresh|primo|party|yay)/.test(name))
    return { motif: 'cheer', paletteIndex: 3 }
  if (/\b(run|sprint|walk|strut|tilt|jog|march|rush|conga)/.test(name))
    return { motif: 'sprint', paletteIndex: 4 }
  if (/\b(rest|idle|peace|tranquil|sad|droop|sit|float|chill)/.test(name))
    return { motif: 'rest', paletteIndex: 6 }
  if (/\b(shred|guitar|rock|metal|bass|punk|band)/.test(name))
    return { motif: 'guitar', paletteIndex: 5 }
  if (/\b(love|heart|cupid|hug|sweet|sugar|kiss|cute|chika|tinh)/.test(name))
    return { motif: 'heart', paletteIndex: 2 }
  if (/\b(star|galaxy|lunar|idol|miku|diamond|light|shine|blinding|gloss|super)/.test(name))
    return { motif: 'star', paletteIndex: 1 }
  if (/\b(fire|dynamite|bomb|overdrive|savage|devil|rage|hot|burn)/.test(name))
    return { motif: 'flame', paletteIndex: 5 }
  if (/\b(throne|king|queen|boss|royal|crown|rich|rain|gangnam)/.test(name))
    return { motif: 'crown', paletteIndex: 3 }
  if (/\b(electro|robot|cyber|neon|pop|lock|alien|extra|ska|techno|disco|break)/.test(name))
    return { motif: 'spark', paletteIndex: 0 }
  if (/\b(bounce|hop|jump|spring|bunny|griddy|floss|shuffl|cartwheel|crab|kick|feet)/.test(name))
    return { motif: 'bounce', paletteIndex: 4 }
  if (/\b(spin|sway|twist|roll|flamenco|tango|waltz|macarena|dab|whip)/.test(name))
    return { motif: 'spin', paletteIndex: 7 }

  return { motif: fallbackDanceMotifs[hash % fallbackDanceMotifs.length] }
}

export function getEmoteVisual(emote: EmoteInput): EmoteVisual {
  const hash = hashString(emote.id + ':' + emote.label)
  const { motif, paletteIndex } = matchMotif(emote, hash)
  const palette = palettes[paletteIndex ?? hash % palettes.length]
  return {
    category: emote.src ? 'dance' : 'action',
    motif,
    palette,
    durationText: formatEmoteDuration(emote.duration),
    hasAudio: Boolean(emote.audio),
  }
}
