# Chibi Fest Reborn

Use Node 26 and run `npm ci`, then `npm run dev`. For multiplayer start
`npm run server` separately. See [hosting](HOSTING.md) and [rooms](MULTIPLAYER.md).

Zombies features Nino Theater and Coin Rush. Settings includes map brightness
and reduced flashes. Conventional Zombies firearms resolve within one 60 Hz
simulation tick. Rockets and special projectiles retain travel time.

Run `npm run test:quick` while editing and `npm run test:all` before delivery.
See [testing](TESTING.md), [architecture](ARCHITECTURE.md), [development](CONTRIBUTING.md)
and [migration status](REWRITE_PROGRESS.md).

For local playtesting, open `/?debug` on the development server and start a
solo match. See [practice controls and content generation](CONTRIBUTING.md).
