import { randomBytes, randomUUID } from 'node:crypto';
import { catalog } from './catalog.mjs';
import { getRoster } from './inventory.mjs';

export const clientId = process.env.DISCORD_CLIENT_ID || process.env.CLIENT_ID;
const secret = process.env.DISCORD_CLIENT_SECRET;
const botToken = process.env.DISCORD_BOT_TOKEN || process.env.DISCORD_TOKEN;
export const practiceEnabled = process.env.ALLOW_PRACTICE === 'true' ||
  (process.env.ALLOW_PRACTICE == null && process.env.NODE_ENV !== 'production');
const discord = 'https://discord.com/api/v10';

export function failure(statusCode, message) {
  return Object.assign(new Error(message), { statusCode });
}

async function discordJSON(endpoint, init) {
  const res = await fetch(discord + endpoint, { ...init, signal: AbortSignal.timeout(8000) });
  if (!res.ok) {
    if (res.status === 429 || res.status >= 500) throw failure(503, 'Discord is busy. Try again in a moment.');
    throw failure(403, 'Discord could not verify this Activity. Reopen it from the App Launcher.');
  }
  return res.json();
}

export async function exchangeCode(code) {
  if (!clientId || !secret) throw failure(503, 'The server needs Discord Activity credentials.');
  if (typeof code !== 'string' || !code || code.length > 1024) throw failure(400, 'Invalid authorization code.');
  const data = await discordJSON('/oauth2/token', { method: 'POST', body: new URLSearchParams({
    client_id: clientId, client_secret: secret, grant_type: 'authorization_code', code,
  }) });
  if (typeof data.access_token !== 'string') throw failure(403, 'Discord authentication failed.');
  return data.access_token;
}

export async function discordSession(token, instance) {
  if (!clientId) throw failure(503, 'The server needs Discord Activity credentials.');
  if (typeof token !== 'string' || !token || token.length > 2048 || typeof instance !== 'string' ||
      !/^[a-zA-Z0-9_-]{1,200}$/.test(instance)) throw failure(400, 'Invalid Discord session.');
  const oauth = await discordJSON('/oauth2/@me', { headers: { Authorization: 'Bearer ' + token } });
  if (oauth.application?.id !== clientId || typeof oauth.user?.id !== 'string') {
    throw failure(403, 'Discord could not verify your sign-in for this application.');
  }
  if (botToken) {
    const activity = await discordJSON('/applications/' + clientId + '/activity-instances/' + instance,
      { headers: { Authorization: 'Bot ' + botToken } });
    if (activity.application_id !== clientId || activity.instance_id !== instance ||
        !Array.isArray(activity.users) || !activity.users.includes(oauth.user.id)) {
      throw failure(403, 'Join this Activity through Discord to enter its lobby.');
    }
  }
  const roster = await getRoster(oauth.user.id);
  return { id: oauth.user.id, name: oauth.user.global_name || oauth.user.username,
    mode: 'discord', room: 'discord/' + instance, roster };
}

const practiceRoster = catalog.map(entry => ({ ...entry, owned: false, copies: 0 }));
export function practiceSession(roomId) {
  if (!practiceEnabled) throw failure(403, 'Launch this Activity in Discord to play.');
  if (typeof roomId !== 'string' || !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(roomId)) {
    throw failure(400, 'Invalid practice room.');
  }
  const id = randomUUID();
  return { id, name: 'Commander ' + id.slice(0, 4).toUpperCase(),
    mode: 'practice', room: 'practice/' + roomId, roster: practiceRoster };
}

export function issueSession(sessions, { id, name, room, mode, roster }) {
  const token = randomBytes(32).toString('base64url');
  const models = new Set(roster.filter(v => mode === 'practice' || v.owned).map(v => v.id));
  sessions.set(token, { id, name, room, mode, models, expires: Date.now() + 2 * 3600_000 });
  return { token, id, name, mode, roster };
}
