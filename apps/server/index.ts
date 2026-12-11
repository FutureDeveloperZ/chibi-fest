import { serve } from './service'
function setting(key: string, fallback: number, max: number) {
  const n = Number(process.env[key] ?? fallback)
  if (!Number.isInteger(n) || n < 1 || n > max) throw Error('Invalid ' + key)
  return n
}
const service = serve({
  host: process.env.HOST ?? '127.0.0.1',
  port: setting('PORT', 8787, 65535),
  players: Math.max(2, setting('ROOM_PLAYERS', 6, 100)),
  maxRooms: setting('MAX_ROOMS', 64, 1000),
})
service.wss.on('listening', () => console.info('Party service listening', service.wss.address()))
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => void service.close())
