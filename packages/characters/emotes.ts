export type Emote = {
  id: string
  label: string
  clip: string
  duration: number
  /** When set, the emote plays a retargeted dance from this JSON URL. */
  src?: string
  audio?: string
}

declare const __LOCAL_DANCES__: readonly Emote[]

export const emotes: readonly Emote[] = [
  { id: 'talk_1', label: 'Hello', clip: 'talk_1', duration: 3 },
  { id: 'talk_2', label: 'Cheer', clip: 'talk_2', duration: 3 },
  { id: 'run', label: 'Sprint', clip: 'run', duration: 3 },
  { id: 'idle', label: 'Rest', clip: 'idle', duration: 3 },
  ...(typeof __LOCAL_DANCES__ === 'undefined'
    ? []
    : __LOCAL_DANCES__.map((emote) => ({
        ...emote,
        label: emote.label.replace(/ · (?:BadAssCompany|GlizzyEmotes)$/, ''),
      }))),
]

export function findEmote(id: string) {
  return emotes.find((emote) => emote.id === id)
}
