import { DiscordSDK } from '@discord/embedded-app-sdk'
import type { Profile } from '../../../../packages/progression'
import { type CloudUser, type SyncedInventory, setCloudSessionToken } from './cloud'

export type ActivityBootResult = {
  instanceId: string
  channelId: string | null
  user: CloudUser
  profile: Profile
  inventory: SyncedInventory
  updatedAt?: number
}

const API_BASE = ((import.meta.env.VITE_API_URL as string | undefined) ?? '').replace(/\/+$/, '')

export function isDiscordActivity(): boolean {
  if (typeof window === 'undefined') return false
  if (window.location.hostname.endsWith('.discordsays.com')) return true
  const params = new URLSearchParams(window.location.search)
  return Boolean(params.get('frame_id') && params.get('instance_id'))
}

export async function bootDiscordActivity(clientId: string): Promise<ActivityBootResult | null> {
  if (!isDiscordActivity() || !clientId) return null
  const sdk = new DiscordSDK(clientId)
  await sdk.ready()
  const { code } = await sdk.commands.authorize({
    client_id: clientId,
    response_type: 'code',
    state: '',
    prompt: 'none',
    scope: ['identify'],
  })
  const res = await fetch(`${API_BASE}/api/auth/discord/token`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  })
  if (!res.ok) return null
  const data = (await res.json()) as {
    access_token?: string
    sessionToken?: string
    user?: CloudUser
    profile?: Profile
    inventory?: SyncedInventory
    updatedAt?: number
  }
  if (!data.access_token || !data.user || !data.profile || !data.inventory) return null
  if (data.sessionToken) setCloudSessionToken(data.sessionToken)
  await sdk.commands.authenticate({ access_token: data.access_token })
  return {
    instanceId: sdk.instanceId,
    channelId: sdk.channelId ?? null,
    user: data.user,
    profile: data.profile,
    inventory: data.inventory,
    updatedAt: data.updatedAt,
  }
}
