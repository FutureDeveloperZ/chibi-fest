import type { Profile } from '../../../../packages/progression'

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
  resourceIds?: string[]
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
let sessionToken: string | null = null

export function setCloudSessionToken(token: string | null) {
  sessionToken = token
}

function authHeaders(extra?: Record<string, string>) {
  return {
    ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
    ...extra,
  }
}

export function discordLoginUrl() {
  return `${API_BASE}/api/auth/discord`
}

export async function fetchCloudSession(): Promise<CloudSession> {
  try {
    const res = await fetch(`${API_BASE}/api/auth/me`, {
      credentials: 'include',
      headers: authHeaders(),
    })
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
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ profile }),
    })
    if (!res.ok) return null
    return (await res.json()) as { profile: Profile; inventory?: SyncedInventory; updatedAt: number }
  } catch {
    return null
  }
}

export async function logoutCloudSession(): Promise<void> {
  sessionToken = null
  try {
    await fetch(`${API_BASE}/api/auth/logout`, {
      method: 'POST',
      credentials: 'include',
      headers: authHeaders(),
    })
  } catch {
    // Ignore offline logout errors
  }
}
