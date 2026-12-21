export const phrases = ['Hello!', 'Ready?', 'Great game!', 'One more?', 'On my way', 'Cheer!'] as const
export type Phrase = (typeof phrases)[number]
export type Action = 'request' | 'decline' | 'mute' | 'block' | 'privacy' | 'remove'
export const actions: Action[] = ['request', 'decline', 'mute', 'block', 'privacy', 'remove']
export interface People {
  friends: number[]
  incoming: number[]
  outgoing: number[]
  muted: number[]
  blocked: number[]
  private: boolean
  messages: { from: string; text: Phrase }[]
}
