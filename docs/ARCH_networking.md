# Online Rooms and Networking

Solo sessions never call `connect` (`packages/networking/index.ts`). The optional room server (`apps/server/index.ts`, `apps/server/service.ts`, `apps/server/room.ts`) runs as a separate Node process (`npm run server`). Public search pairs waiting players by map; private rooms use 6-character codes. Zombies and Rapture Survival support 1 local survivor or 2–4 online survivors.

## Server configuration

| Setting | Default | Purpose |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Interface bound by the room server |
| `PORT` | `8787` | WebSocket listener |
| `MAX_ROOMS` | `64` | Process cap including waiting rooms |
| `ROOM_PLAYERS` | `6` | Human cap per room (clamped by Zombies' 4-slot limit) |
| `VITE_WS_URL` | Local port `8787` in dev, else same-origin `/ws` | Client WebSocket endpoint override |

Rooms live in memory in a single process; restarts clear active rooms. Practice history remains local (or synced via the optional cloud profile endpoints in `apps/client/features/party/cloud.ts` and `apps/server/auth.ts`).

## Match lifecycle and authority
- When everyone is ready, `Party.ready` in `apps/server/room.ts` announces the match and schedules the first tick. The default five-second window in `serve` (`apps/server/service.ts`) and the client intro share `matchIntroMs` in `packages/networking/protocol.ts`. Loading clients catch up on the first live snapshot.
- The room creator leads; if the leader leaves, the first remaining connected player takes over. Leaving during play cancels the match for the party.
- On unexpected disconnect, the server halts movement and reserves the seat for 15 seconds (`grace`). The same tab retries with an in-memory reconnect ticket; all sockets dropping stops simulation immediately.
- The server runs `step` from `packages/simulation/index.ts` at 60 Hz against a fixed clock and broadcasts a delta frame every two ticks (30 Hz), coalescing catch-up ticks while preserving one-shot events. Inputs expire after 300 ms. Clients never submit scores, kills or rewards.

## Snapshots, prediction and playback
- `packages/networking/protocol.ts` (`encoder`, `applyFrame`) encodes fixed-order player delta tuples, changed stations, newly spawned enemy actors, cover array swaps on door purchases, plus optional `bashes` and co-op `rescue` fields. Periodic keyframes (every 120 ticks) and reconnects restore a full baseline.
- `packages/networking/playback.ts` (`Playback`) interpolates remote actors on a continuous playback clock (~67–127 ms history adjusted for jitter).
- Local movement replays acknowledged and pending commands using the exact same `move` and `slide` functions as the server, then eases small corrections. Local prediction pauses while downed, dead, or riding a lift.
- Online local shot feedback (`LocalShotClock` in `packages/networking/shot-clock.ts`) fires cosmetic viewmodel flash/kick and gunfire audio immediately at the weapon's cadence while re-syncing to server ammo, reload and weapon swaps on every frame; server-delayed `fire` audio for the local slot is suppressed so shots never double-play.

> STUBBORN_FACT: Local prediction affects presentation only and never feeds visual correction residuals back into command replay.

## Match emotes and social scope
- Match emotes are cosmetic server state validated in `Party.emote` (`apps/server/room.ts`) using durations from the checked-in emote catalog. Movement, combat input, damage or disconnect cancels the active emote.
- Each seat owns its own friend requests, friends, mute, block and privacy preferences (`apps/server/relationships.ts`). They survive reconnect grace periods, expire on departure and are never inherited by a new occupant of the slot.

## Map compatibility
Zombies rooms accept only map IDs `1` (Nino Theater) and `2` (Coin Rush). Retired ID `0` is rejected by room creation and map selection.
