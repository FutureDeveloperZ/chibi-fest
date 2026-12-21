import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { sanitizeProfile } from '../../packages/progression/index.ts'
import { avatarUrl, type DiscordIdentity, type PlayerStore } from './db.ts'

export type AuthConfig = {
  clientId?: string
  clientSecret?: string
  redirectUri?: string
  sessionSecret: string
  secureCookies?: boolean
  clientOrigin?: string
}

const SESSION_COOKIE = 'cf_session'
const STATE_COOKIE = 'cf_oauth_state'
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30 // 30 days
const MAX_BODY_BYTES = 256 * 1024

export function readAuthConfig(env = process.env): AuthConfig {
  return {
    clientId: env.DISCORD_CLIENT_ID?.trim() || undefined,
    clientSecret: env.DISCORD_CLIENT_SECRET?.trim() || undefined,
    redirectUri: env.DISCORD_REDIRECT_URI?.trim() || undefined,
    sessionSecret: env.SESSION_SECRET?.trim() || randomBytes(32).toString('hex'),
    secureCookies:
      env.NODE_ENV === 'production' || (env.DISCORD_REDIRECT_URI ?? '').startsWith('https://'),
    clientOrigin: env.CLIENT_ORIGIN?.trim() || undefined,
  }
}

export function isDiscordConfigured(config: AuthConfig) {
  return Boolean(config.clientId && config.clientSecret)
}

export function signSession(payload: { discordId: string; exp: number }, secret: string) {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url')
  const sig = createHmac('sha256', secret).update(data).digest('base64url')
  return `${data}.${sig}`
}

export function verifySession(
  token: string | undefined,
  secret: string,
): { discordId: string; exp: number } | null {
  if (!token) return null
  const dot = token.indexOf('.')
  if (dot <= 0) return null
  const data = token.slice(0, dot)
  const sig = token.slice(dot + 1)
  const expected = createHmac('sha256', secret).update(data).digest('base64url')
  const a = Buffer.from(sig)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as {
      discordId?: unknown
      exp?: unknown
    }
    if (typeof parsed.discordId !== 'string' || typeof parsed.exp !== 'number') return null
    if (parsed.exp < Date.now()) return null
    return { discordId: parsed.discordId, exp: parsed.exp }
  } catch {
    return null
  }
}

function parseCookies(header?: string) {
  const map: Record<string, string> = {}
  if (!header) return map
  for (const part of header.split(';')) {
    const eq = part.indexOf('=')
    if (eq <= 0) continue
    map[part.slice(0, eq).trim()] = decodeURIComponent(part.slice(eq + 1).trim())
  }
  return map
}

function formatCookie(name: string, value: string, maxAgeSeconds: number, secure: boolean) {
  const attrs = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    secure ? 'SameSite=None' : 'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`,
  ]
  if (secure) attrs.push('Secure')
  return attrs.join('; ')
}

function json(
  res: ServerResponse,
  status: number,
  body: unknown,
  extraHeaders?: Record<string, string | string[]>,
) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  })
  res.end(JSON.stringify(body))
}

function readJsonBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let total = 0
    req.on('data', (chunk: Buffer) => {
      total += chunk.length
      if (total > MAX_BODY_BYTES) {
        reject(new Error('Payload too large'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8')
        resolve(raw ? JSON.parse(raw) : {})
      } catch {
        reject(new Error('Invalid JSON'))
      }
    })
    req.on('error', reject)
  })
}

function resolveRedirectUri(req: IncomingMessage, config: AuthConfig) {
  if (config.redirectUri) return config.redirectUri
  const proto = req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http'
  const host = req.headers.host ?? '127.0.0.1:8787'
  return `${proto}://${host}/api/auth/discord/callback`
}

export function createApiHandler(options: { store: PlayerStore | null; config: AuthConfig }) {
  const { store, config } = options
  const configured = Boolean(store && isDiscordConfigured(config))
  const secure = Boolean(config.secureCookies)

  return async function handleApi(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
    const url = new URL(req.url ?? '/', 'http://localhost')
    if (!url.pathname.startsWith('/api/')) return false

    const cookies = parseCookies(req.headers.cookie)
    const authHeader = req.headers.authorization
    const bearer =
      typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : undefined
    const session = verifySession(bearer || cookies[SESSION_COOKIE], config.sessionSecret)

    if (req.method === 'GET' && url.pathname === '/api/auth/discord') {
      if (!configured) {
        json(res, 503, { error: 'Discord OAuth or MongoDB is not configured on this server.' })
        return true
      }
      const state = randomBytes(16).toString('hex')
      const params = new URLSearchParams({
        client_id: config.clientId!,
        redirect_uri: resolveRedirectUri(req, config),
        response_type: 'code',
        scope: 'identify',
        state,
      })
      res.writeHead(302, {
        Location: `https://discord.com/api/oauth2/authorize?${params.toString()}`,
        'Set-Cookie': formatCookie(STATE_COOKIE, state, 600, secure),
      })
      res.end()
      return true
    }

    if (req.method === 'GET' && url.pathname === '/api/auth/discord/callback') {
      if (!configured || !store) {
        json(res, 503, { error: 'Discord OAuth or MongoDB is not configured on this server.' })
        return true
      }
      const code = url.searchParams.get('code')
      const state = url.searchParams.get('state')
      if (!code || !state || state !== cookies[STATE_COOKIE]) {
        json(res, 400, { error: 'Invalid OAuth state or missing code.' })
        return true
      }
      try {
        const tokenRes = await fetch('https://discord.com/api/oauth2/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            client_id: config.clientId!,
            client_secret: config.clientSecret!,
            grant_type: 'authorization_code',
            code,
            redirect_uri: resolveRedirectUri(req, config),
          }),
        })
        if (!tokenRes.ok) {
          json(res, 502, { error: 'Discord token exchange failed.' })
          return true
        }
        const tokenData = (await tokenRes.json()) as { access_token?: string }
        if (!tokenData.access_token) {
          json(res, 502, { error: 'Discord did not return an access token.' })
          return true
        }
        const userRes = await fetch('https://discord.com/api/users/@me', {
          headers: { Authorization: `Bearer ${tokenData.access_token}` },
        })
        if (!userRes.ok) {
          json(res, 502, { error: 'Failed to fetch Discord user profile.' })
          return true
        }
        const rawUser = (await userRes.json()) as {
          id?: string
          username?: string
          global_name?: string | null
          avatar?: string | null
        }
        if (!rawUser.id || !rawUser.username) {
          json(res, 502, { error: 'Incomplete Discord user payload.' })
          return true
        }
        const identity: DiscordIdentity = {
          discordId: rawUser.id,
          username: rawUser.username,
          globalName: rawUser.global_name ?? null,
          avatar: rawUser.avatar ?? null,
        }
        await store.upsertDiscordUser(identity)
        const token = signSession(
          { discordId: identity.discordId, exp: Date.now() + SESSION_TTL_MS },
          config.sessionSecret,
        )
        const target = config.clientOrigin ? `${config.clientOrigin.replace(/\/+$/, '')}/` : '/'
        res.writeHead(302, {
          Location: target,
          'Set-Cookie': [
            formatCookie(SESSION_COOKIE, token, Math.floor(SESSION_TTL_MS / 1000), secure),
            formatCookie(STATE_COOKIE, '', 0, secure),
          ],
        })
        res.end()
      } catch (err) {
        console.error('Discord OAuth callback error:', err)
        json(res, 500, { error: 'OAuth login failed.' })
      }
      return true
    }

    if (req.method === 'POST' && url.pathname === '/api/auth/discord/token') {
      if (!configured || !store) {
        json(res, 503, { error: 'Discord OAuth or MongoDB is not configured on this server.' })
        return true
      }
      try {
        const body = (await readJsonBody(req)) as { code?: unknown }
        if (typeof body?.code !== 'string' || !body.code.trim()) {
          json(res, 400, { error: 'Missing OAuth code.' })
          return true
        }
        const form = new URLSearchParams({
          client_id: config.clientId!,
          client_secret: config.clientSecret!,
          grant_type: 'authorization_code',
          code: body.code.trim(),
        })
        if (config.redirectUri) form.set('redirect_uri', config.redirectUri)
        const tokenRes = await fetch('https://discord.com/api/oauth2/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: form,
        })
        if (!tokenRes.ok) {
          json(res, 502, { error: 'Discord token exchange failed.' })
          return true
        }
        const tokenData = (await tokenRes.json()) as { access_token?: string }
        if (!tokenData.access_token) {
          json(res, 502, { error: 'Discord did not return an access token.' })
          return true
        }
        const userRes = await fetch('https://discord.com/api/users/@me', {
          headers: { Authorization: `Bearer ${tokenData.access_token}` },
        })
        if (!userRes.ok) {
          json(res, 502, { error: 'Failed to fetch Discord user profile.' })
          return true
        }
        const rawUser = (await userRes.json()) as {
          id?: string
          username?: string
          global_name?: string | null
          avatar?: string | null
        }
        if (!rawUser.id || !rawUser.username) {
          json(res, 502, { error: 'Incomplete Discord user payload.' })
          return true
        }
        const identity: DiscordIdentity = {
          discordId: rawUser.id,
          username: rawUser.username,
          globalName: rawUser.global_name ?? null,
          avatar: rawUser.avatar ?? null,
        }
        const record = await store.upsertDiscordUser(identity)
        const token = signSession(
          { discordId: identity.discordId, exp: Date.now() + SESSION_TTL_MS },
          config.sessionSecret,
        )
        json(
          res,
          200,
          {
            access_token: tokenData.access_token,
            sessionToken: token,
            user: {
              discordId: record.discordId,
              username: record.username,
              globalName: record.globalName,
              avatarUrl: avatarUrl(record),
            },
            profile: record.profile,
            inventory: record.inventory,
            updatedAt: record.updatedAt,
          },
          {
            'Set-Cookie': formatCookie(SESSION_COOKIE, token, Math.floor(SESSION_TTL_MS / 1000), secure),
          },
        )
      } catch (err) {
        console.error('Discord Activity token exchange error:', err)
        json(res, 500, { error: 'Activity OAuth failed.' })
      }
      return true
    }

    if (req.method === 'GET' && url.pathname === '/api/auth/me') {
      const clientId = configured ? (config.clientId ?? null) : null
      if (!session || !store) {
        json(res, 200, { configured, clientId, authenticated: false, user: null, profile: null })
        return true
      }
      const record = await store.getPlayer(session.discordId)
      if (!record) {
        json(res, 200, { configured, clientId, authenticated: false, user: null, profile: null })
        return true
      }
      json(res, 200, {
        configured,
        clientId,
        authenticated: true,
        user: {
          discordId: record.discordId,
          username: record.username,
          globalName: record.globalName,
          avatarUrl: avatarUrl(record),
        },
        profile: record.profile,
        inventory: record.inventory,
        updatedAt: record.updatedAt,
      })
      return true
    }

    if (req.method === 'POST' && url.pathname === '/api/auth/logout') {
      json(res, 200, { ok: true }, { 'Set-Cookie': formatCookie(SESSION_COOKIE, '', 0, secure) })
      return true
    }

    if (req.method === 'GET' && url.pathname === '/api/profile') {
      if (!session || !store) {
        json(res, 401, { error: 'Authentication required.' })
        return true
      }
      const record = await store.getPlayer(session.discordId)
      if (!record) {
        json(res, 404, { error: 'Player record not found.' })
        return true
      }
      json(res, 200, {
        profile: record.profile,
        inventory: record.inventory,
        updatedAt: record.updatedAt,
      })
      return true
    }

    if (req.method === 'PUT' && url.pathname === '/api/profile') {
      if (!session || !store) {
        json(res, 401, { error: 'Authentication required.' })
        return true
      }
      try {
        const body = (await readJsonBody(req)) as { profile?: unknown }
        const clean = sanitizeProfile(body?.profile ?? body)
        const updated = await store.savePlayerProfile(session.discordId, clean)
        if (!updated) {
          json(res, 404, { error: 'Player record not found.' })
          return true
        }
        json(res, 200, {
          profile: updated.profile,
          inventory: updated.inventory,
          updatedAt: updated.updatedAt,
        })
      } catch (err) {
        json(res, 400, { error: err instanceof Error ? err.message : 'Invalid profile payload.' })
      }
      return true
    }

    json(res, 404, { error: 'Unknown API endpoint.' })
    return true
  }
}
