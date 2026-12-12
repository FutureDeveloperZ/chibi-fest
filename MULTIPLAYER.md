# Online rooms

Solo sessions never call `connect`. The optional service is a separate Node process. Run `npm run server` and open the game in two browsers. Select a multiplayer mode, open Social, create a private room and use its code or invitation in the other browser. Public search pairs waiting players by mode and map. Each person must ready up. Two or more ready people start a three-second countdown when everyone in the room is ready. Bots fill remaining slots. Zombies runs locally.

## Configuration

| Setting | Default | Purpose |
|---|---|---|
| HOST | 127.0.0.1 | Interface used by the optional service |
| PORT | 8787 | WebSocket listener |
| MAX_ROOMS | 64 | Process cap, including waiting rooms |
| ROOM_PLAYERS | 6 | Human cap per room, limited to the mode's slots |
| VITE_WS_URL | Current page's host on port 8787 | Client build override, including scheme and optional path |

Keep the default binding for local use. Remote use requires a reachable endpoint, TLS termination with WebSocket upgrades on secure pages, and a matching client build. There is no public deployment. A single process owns its rooms in memory. Restarts discard them.

## Match lifecycle

Room codes are six characters. The creator leads. The first remaining connected player takes over if the leader leaves. A leader can cancel the match. Leaving during play cancels the round for everyone. On unexpected disconnect the server stops the affected player's movement and reserves their seat for 15 seconds. The same tab retries with an in-memory reconnect ticket. A refresh loses the ticket. If all sockets are gone, simulation stops immediately. Explicit final departure removes the room immediately. Unexpected departures expire after the grace period. Waiting parties have no simulation timer.

The shared simulation runs at 60 fixed ticks per second on the server. It validates movement, collisions and scoring. The transport accepts controls for the sender's own slot. Inputs expire after 300 ms. Clients never submit results or rewards. State is sent at 20 Hz using player deltas and ordered loot changes. The initial message includes the map and full match. Periodic keyframes and reconnects repair baselines. Remote positions interpolate between updates. Own movement predicts up to 60 ms with wall collision and reconciles on every server snapshot. Prediction is approximate and does not replay a full unacknowledged input queue.

Practice history is local even when a match used the online service. No verified ranking, identity, valuable rewards or persistent social graph exists. Peer hosting would let the host decide outcomes and require signaling and host migration. With competitive play and a solo-only survival mode, a shared authority is the simpler choice. Revisit peer hosting for noncompetitive co-op without verified rewards.

## Tests and measurements

Run `node --import tsx --test tests/rooms.test.ts` for private/public joining, capacity, authority, cancellation, reconnect, result delivery, roster validation and cleanup. Run `node --import tsx apps/server/simulator.ts cube_chase` or substitute `royale`. The simulator starts a temporary loopback service with a shortened countdown and drives two independent clients for five seconds.

On an Intel Core i5-12400F with Node 26.14.0, a Cube Chase run delivered 99 frames per client at about 25 kB/s of snapshot JSON. A Wings of Victory run delivered 98 frames at about 57 kB/s per client during initial flight. Both runs ended with zero rooms. These exclude initial room and map data, transport headers and upstream traffic. They do not establish production capacity or performance under internet latency, congestion or late-match load.

## Social scope
Each seat owns its own friend requests, friends, mute, block and request preferences. These survive the reconnection grace period, expire on departure, and cannot be inherited by a new occupant of the same slot. Five recent quick phrases are kept per recipient with a send cooldown. No free text, contact list upload or account database is required. These are room relationships only. Cross-party identities and global presence remain open.

## Airfield
The match authority owns gate payments, repairs, occupied floors, rider selection, cabin departure and the 7,200-tick cooldown. Frames include the trip origin, destination, starting tick and rider positions. The client uses the same eased travel function for the cabin and landing doors as the server uses for passengers. Local movement prediction is suspended during a ride. Update clients and server together because the player tuple now includes deck and breach state.
