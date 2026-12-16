import type { Profile } from '../../packages/progression'

export type CloudUser = {
  discordId: string
  username: string
  globalName: string | null
  avatarUrl: string | null
}

export type SyncedInventory = {
  gems: number
  tickets: number
  highQualityMolds: number
  midQualityMolds: number
  units: Record<string, number>
  revision: number
}

export type CloudSession = {
  configured: boolean
  clientId?: string | null
  authenticated: boolean
  user: CloudUser | null
  profile: Profile | null
  inventory?: SyncedInventory | null
  updatedAt?: number
}

const API_BASE = ((import.meta.env.VITE_API_URL as string | undefined) ?? '').replace(/\/+$/, '')

export function discordLoginUrl() {
  return `${API_BASE}/api/auth/discord`
}

export async function fetchCloudSession(): Promise<CloudSession> {
  try {
    const res = await fetch(`${API_BASE}/api/auth/me`, { credentials: 'include' })
    if (!res.ok) return { configured: false, authenticated: false, user: null, profile: null }
    return (await res.json()) as CloudSession
  } catch {
    return { configured: false, authenticated: false, user: null, profile: null }
  }
}

export async function pushCloudProfile(
  profile: Profile,
): Promise<{ profile: Profile; inventory?: SyncedInventory; updatedAt: number } | null> {
  try {
    const res = await fetch(`${API_BASE}/api/profile`, {
      method: 'PUT',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profile }),
    })
    if (!res.ok) return null
    return (await res.json()) as { profile: Profile; inventory?: SyncedInventory; updatedAt: number }
  } catch {
    return null
  }
}

export async function logoutCloudSession(): Promise<void> {
  try {
    await fetch(`${API_BASE}/api/auth/logout`, {
      method: 'POST',
      credentials: 'include',
    })
  } catch {
    // Ignore offline logout errors
  }
}
