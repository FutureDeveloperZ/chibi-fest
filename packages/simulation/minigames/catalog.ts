export type OfficialMinigameId = 'mecha-patrol-drift'
export interface OfficialMinigameEntry {
  id: OfficialMinigameId
  name: string
  event: string
  tagline: string
  description: string
  controls: string
  players: 1
  artwork: string
  logo: string
  badge: string
}
export const officialMinigames: readonly OfficialMinigameEntry[] = [
  {
    id: 'mecha-patrol-drift',
    name: 'Mecha Patrol Drift',
    event: 'A.C.P.U.! HO HO HOLD IT!',
    tagline: 'Isometric holiday sleigh drift arcade',
    description:
      'Hold to drift up-right and release to drift up-left across winding icy roads, snowdrifts, and snowstorms. Collect coins, fuel cans, and Fever gifts across three A.C.P.U. sleighs.',
    controls: 'Hold Space, mouse button, or touch anywhere to drift right; release to drift left.',
    players: 1,
    artwork: '/minigames/mecha-patrol-drift/album/09.webp',
    logo: '/minigames/mecha-patrol-drift/ui/main_title.png',
    badge: 'NPP',
  },
]
export function getOfficialMinigame(id: OfficialMinigameId): OfficialMinigameEntry {
  const entry = officialMinigames.find((game) => game.id === id)
  if (!entry) throw new Error(`Unknown minigame: ${id}`)
  return entry
}
