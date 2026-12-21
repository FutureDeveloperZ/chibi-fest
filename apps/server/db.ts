import { type Collection, MongoClient } from 'mongodb'
import { defaults, type Profile, sanitizeProfile } from '../../packages/progression/index.ts'

export type DiscordIdentity = {
  discordId: string
  username: string
  globalName: string | null
  avatar: string | null
}

/** Matches Enikk bot's Prisma `Inventory` model (`@@map("wishInventories")`). */
export type WishInventoryDoc = {
  _id: string
  revision: number
  gems: number
  tickets: number
  highQualityMolds: number
  midQualityMolds: number
  dailyClaimAt: number
  voteReminderEnabled: boolean
  totalPulls: number
  totalSSR: number
  totalGemsSpent: number
  totalSR: number
  totalR: number
  units: Record<string, number>
  voteIds: string[]
  gameIds: string[]
}

export type SyncedInventory = {
  gems: number
  tickets: number
  highQualityMolds: number
  midQualityMolds: number
  units: Record<string, number>
  resourceIds: string[]
  revision: number
}

export type PlayerRecord = DiscordIdentity & {
  profile: Profile
  inventory: SyncedInventory
  createdAt: number
  updatedAt: number
}

type StoredPlayerDoc = DiscordIdentity & {
  profile: Profile
  createdAt: number
  updatedAt: number
}

export interface PlayerStore {
  getPlayer(discordId: string): Promise<PlayerRecord | null>
  upsertDiscordUser(user: DiscordIdentity): Promise<PlayerRecord>
  savePlayerProfile(discordId: string, profile: Profile): Promise<PlayerRecord | null>
  close(): Promise<void>
}

export function avatarUrl(user: DiscordIdentity) {
  if (!user.avatar) return null
  const ext = user.avatar.startsWith('a_') ? 'gif' : 'png'
  return `https://cdn.discordapp.com/avatars/${user.discordId}/${user.avatar}.${ext}?size=128`
}

function defaultWishInventory(userId: string): WishInventoryDoc {
  return {
    _id: userId,
    revision: 0,
    gems: 0,
    tickets: 0,
    highQualityMolds: 0,
    midQualityMolds: 0,
    dailyClaimAt: 0,
    voteReminderEnabled: true,
    totalPulls: 0,
    totalSSR: 0,
    totalGemsSpent: 0,
    totalSR: 0,
    totalR: 0,
    units: {},
    voteIds: [],
    gameIds: [],
  }
}

let unitMapCache: { at: number; map: Map<string, string> } | undefined

async function getNameCodeToResourceId(): Promise<Map<string, string>> {
  const now = Date.now()
  if (unitMapCache && now - unitMapCache.at < 3600_000) return unitMapCache.map
  try {
    const res = await fetch('https://nkas.pages.dev/nk_data/blablalink/nikke_list.json')
    if (res.ok) {
      const list = (await res.json()) as { name_code?: number; resource_id?: number }[]
      const map = new Map<string, string>()
      for (const n of list) {
        if (typeof n.name_code === 'number' && typeof n.resource_id === 'number') {
          map.set(String(n.name_code), String(n.resource_id))
        }
      }
      unitMapCache = { at: now, map }
      return map
    }
  } catch {
    // Fall back to cached or empty map if offline
  }
  return unitMapCache?.map ?? new Map()
}

function toSyncedInventory(
  doc: Partial<WishInventoryDoc> | null | undefined,
  codeMap?: Map<string, string>,
): SyncedInventory {
  const rawUnits =
    doc?.units && typeof doc.units === 'object' && !Array.isArray(doc.units) ? doc.units : {}
  const units: Record<string, number> = {}
  const resourceSet = new Set<string>()
  for (const [k, v] of Object.entries(rawUnits)) {
    if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
      units[k] = Math.floor(v)
      const resId = codeMap?.get(k)
      if (resId) resourceSet.add(resId)
      else resourceSet.add(k)
    }
  }
  return {
    gems: typeof doc?.gems === 'number' && Number.isFinite(doc.gems) ? Math.floor(doc.gems) : 0,
    tickets:
      typeof doc?.tickets === 'number' && Number.isFinite(doc.tickets) ? Math.floor(doc.tickets) : 0,
    highQualityMolds:
      typeof doc?.highQualityMolds === 'number' && Number.isFinite(doc.highQualityMolds)
        ? Math.floor(doc.highQualityMolds)
        : 0,
    midQualityMolds:
      typeof doc?.midQualityMolds === 'number' && Number.isFinite(doc.midQualityMolds)
        ? Math.floor(doc.midQualityMolds)
        : 0,
    units,
    resourceIds: [...resourceSet],
    revision:
      typeof doc?.revision === 'number' && Number.isFinite(doc.revision) ? Math.floor(doc.revision) : 0,
  }
}

export function createMongoStore(uri: string, dbName?: string): PlayerStore {
  const client = new MongoClient(uri)
  let ready:
    | Promise<{
        players: Collection<StoredPlayerDoc>
        wishInventories: Collection<WishInventoryDoc>
      }>
    | undefined

  function collections() {
    if (!ready) {
      ready = client.connect().then(async () => {
        // Use the database in MONGODB_URI by default so it matches Enikk's Prisma datasource.
        const db = dbName ? client.db(dbName) : client.db()
        const players = db.collection<StoredPlayerDoc>('chibiFestPlayers')
        const wishInventories = db.collection<WishInventoryDoc>('wishInventories')
        await players.createIndex({ discordId: 1 }, { unique: true })
        return { players, wishInventories }
      })
    }
    return ready
  }

  async function ensureWishInventory(
    wishInventories: Collection<WishInventoryDoc>,
    discordId: string,
  ): Promise<SyncedInventory> {
    const [doc, codeMap] = await Promise.all([
      wishInventories.findOneAndUpdate(
        { _id: discordId },
        { $setOnInsert: defaultWishInventory(discordId) },
        { upsert: true, returnDocument: 'after' },
      ),
      getNameCodeToResourceId(),
    ])
    return toSyncedInventory(doc, codeMap)
  }

  return {
    async getPlayer(discordId) {
      const { players, wishInventories } = await collections()
      const doc = await players.findOne({ discordId }, { projection: { _id: 0 } })
      if (!doc) return null
      const inventory = await ensureWishInventory(wishInventories, discordId)
      const profile = sanitizeProfile({ ...doc.profile, coins: inventory.gems })
      return { ...doc, profile, inventory }
    },
    async upsertDiscordUser(user) {
      const { players, wishInventories } = await collections()
      const now = Date.now()
      const inventory = await ensureWishInventory(wishInventories, user.discordId)
      const existing = await players.findOne({ discordId: user.discordId }, { projection: { _id: 0 } })
      if (existing) {
        await players.updateOne(
          { discordId: user.discordId },
          {
            $set: {
              username: user.username,
              globalName: user.globalName,
              avatar: user.avatar,
              updatedAt: now,
            },
          },
        )
        return {
          ...existing,
          username: user.username,
          globalName: user.globalName,
          avatar: user.avatar,
          profile: sanitizeProfile({ ...existing.profile, coins: inventory.gems }),
          inventory,
          updatedAt: now,
        }
      }
      const record: StoredPlayerDoc = {
        ...user,
        profile: sanitizeProfile({
          ...defaults,
          name: (user.globalName || user.username).slice(0, 24),
          coins: inventory.gems,
        }),
        createdAt: now,
        updatedAt: now,
      }
      await players.insertOne(record)
      return { ...record, inventory }
    },
    async savePlayerProfile(discordId, profile) {
      const { players, wishInventories } = await collections()
      const existing = await players.findOne({ discordId }, { projection: { _id: 0 } })
      if (!existing) return null
      const clean = sanitizeProfile(profile)
      const prevCoins = typeof existing.profile?.coins === 'number' ? existing.profile.coins : 0
      const delta = clean.coins - prevCoins
      // Apply only the delta to Enikk's wishInventories.gems so bot rewards earned concurrently are never overwritten.
      let inventory: SyncedInventory
      if (delta !== 0) {
        await ensureWishInventory(wishInventories, discordId)
        const [updatedInv, codeMap] = await Promise.all([
          wishInventories.findOneAndUpdate(
            { _id: discordId },
            { $inc: { gems: delta, revision: 1 } },
            { returnDocument: 'after' },
          ),
          getNameCodeToResourceId(),
        ])
        inventory = toSyncedInventory(updatedInv, codeMap)
      } else {
        inventory = await ensureWishInventory(wishInventories, discordId)
      }
      const syncedProfile = { ...clean, coins: inventory.gems }
      const now = Date.now()
      await players.updateOne({ discordId }, { $set: { profile: syncedProfile, updatedAt: now } })
      return { ...existing, profile: syncedProfile, inventory, updatedAt: now }
    },
    async close() {
      if (ready) await client.close()
    },
  }
}

export function createMemoryStore(
  initialInventories: Record<string, Partial<WishInventoryDoc>> = {},
): PlayerStore & { inventories: Map<string, WishInventoryDoc> } {
  const rows = new Map<string, StoredPlayerDoc>()
  const inventories = new Map<string, WishInventoryDoc>()
  for (const [id, partial] of Object.entries(initialInventories)) {
    inventories.set(id, { ...defaultWishInventory(id), ...partial, _id: id })
  }

  function getInv(discordId: string): SyncedInventory {
    if (!inventories.has(discordId)) inventories.set(discordId, defaultWishInventory(discordId))
    return toSyncedInventory(inventories.get(discordId))
  }

  return {
    inventories,
    async getPlayer(discordId) {
      const row = rows.get(discordId)
      if (!row) return null
      const inventory = getInv(discordId)
      return { ...row, profile: sanitizeProfile({ ...row.profile, coins: inventory.gems }), inventory }
    },
    async upsertDiscordUser(user) {
      const now = Date.now()
      const inventory = getInv(user.discordId)
      const existing = rows.get(user.discordId)
      if (existing) {
        const next: StoredPlayerDoc = { ...existing, ...user, updatedAt: now }
        rows.set(user.discordId, next)
        return {
          ...next,
          profile: sanitizeProfile({ ...next.profile, coins: inventory.gems }),
          inventory,
        }
      }
      const record: StoredPlayerDoc = {
        ...user,
        profile: sanitizeProfile({
          ...defaults,
          name: (user.globalName || user.username).slice(0, 24),
          coins: inventory.gems,
        }),
        createdAt: now,
        updatedAt: now,
      }
      rows.set(user.discordId, record)
      return { ...record, inventory }
    },
    async savePlayerProfile(discordId, profile) {
      const existing = rows.get(discordId)
      if (!existing) return null
      const clean = sanitizeProfile(profile)
      const prevCoins = typeof existing.profile?.coins === 'number' ? existing.profile.coins : 0
      const delta = clean.coins - prevCoins
      if (!inventories.has(discordId)) inventories.set(discordId, defaultWishInventory(discordId))
      const inv = inventories.get(discordId)!
      if (delta !== 0) {
        inv.gems = Math.max(0, inv.gems + delta)
        inv.revision++
      }
      const inventory = toSyncedInventory(inv)
      const syncedProfile = { ...clean, coins: inventory.gems }
      const next: StoredPlayerDoc = { ...existing, profile: syncedProfile, updatedAt: Date.now() }
      rows.set(discordId, next)
      return { ...next, inventory }
    },
    async close() {
      rows.clear()
      inventories.clear()
    },
  }
}
