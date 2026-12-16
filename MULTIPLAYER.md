# Online rooms

Solo sessions never call `connect`. The optional service is a separate Node process. Run `npm run server` and open the game in two browsers. Select Zombies and a map, open Social, create a private room and use its code or invitation in the other browser. Public search pairs waiting players by mode and map. Each person must ready up. Two or more ready people start a three-second countdown when everyone in the room is ready. Zombies supports one local survivor or two to four online survivors. The server simulates the horde.

## Configuration

| Setting | Default | Purpose |
|---|---|---|
| HOST | 127.0.0.1 | Interface used by the optional service |
| PORT | 8787 | WebSocket listener |
| MAX_ROOMS | 64 | Process cap, including waiting rooms |
| ROOM_PLAYERS | 6 | Human cap per room, limited to the mode's slots |
| VITE_WS_URL | Local port 8787 in dev, otherwise same origin at /ws | Client build override, including scheme and optional path |

Keep the default binding for local use. Remote use requires a reachable endpoint, TLS termination with WebSocket upgrades on secure pages, and a matching client build. There is no public deployment. A single process owns its rooms in memory. Restarts discard them.

## Match lifecycle

Room codes are six characters. The creator leads. The first remaining connected player takes over if the leader leaves. A leader can cancel the match. Leaving during play cancels the round for everyone. On unexpected disconnect the server stops the affected player's movement and reserves their seat for 15 seconds. The same tab retries with an in-memory reconnect ticket. A refresh loses the ticket. If all sockets are gone, simulation stops immediately. Explicit final departure removes the room immediately. Unexpected departures expire after the grace period. Waiting parties have no simulation timer.

The shared simulation runs at 60 fixed ticks per second on the server. It validates movement, collisions and scoring. The transport accepts controls for the sender's own slot. Inputs expire after 300 ms. Clients never submit results or rewards. The server schedules ticks against a fixed clock and normally sends a frame every two ticks (30 Hz). Catch-up updates share a single frame and preserve one-shot events. The first message carries the map and full match. Frames send player deltas, changed stations and ordered loot changes. Periodic keyframes and reconnects repair the baseline. Reused enemy slots carry their replacement character.

Remote motion runs on a continuous playback clock with about 67–127 ms of history, adjusted for arrival jitter. Scores, damage, purchases and round transitions use the newest authoritative frame. Each input has a sequence number. The server returns the latest sequence and its first simulation tick for each seat. The client replays pending movement against the shared collision and movement rules, then eases small corrections. It stops predicting through deaths, travel, large discontinuities or expired input. Publish the client and service together.

Practice history stays local, including for online matches. A server restart clears room membership and match state.

## Tests and measurements

- `node --import tsx --test tests/rooms.test.ts tests/playback.test.ts` covers room lifecycle, authority, reconnect, burst handling, prediction, station updates and actor replacement.
- `node --import tsx tools/network/motion.ts --assert` drives two survivors at 60 and 120 render frames per second with 42 ms of delay each way and ordered delivery bursts of up to 44 ms. In the 120 Hz Nino run, the old remote motion stopped for 18 samples and peaked at 38.4 m/s during a 9.6 m/s sprint. The updated run had zero stopped samples and peaked at 9.67 m/s. Simulated downstream JSON dropped from about 196 to 21 kB/s over the same run.
- After `npm run build`, run `MAP=1 node --import tsx tools/network/party.ts --gpu` for Nino or set `MAP=2` for Coin Rush. This drives a production browser and an independent WebSocket guest through the first wave on loopback. It records frame times, server ticks, messages, bytes and page errors. The GPU option targets Linux Chromium with Vulkan. Omit it for software rendering.

The synthetic motion test measures network playback only. The loopback test also depends on the host's render load. Neither measures latency on a public connection or late-wave server capacity.

## Social scope
Each seat owns its own friend requests, friends, mute, block and request preferences. These survive the reconnection grace period, expire on departure, and cannot be inherited by a new occupant of the same slot. Five recent quick phrases are kept per recipient with a send cooldown. No free text, contact list upload or account database is required. These are room relationships only. Cross-party identities and global presence remain open.

## Airfield
The match authority owns gate payments, repairs, occupied floors, rider selection, cabin departure and the 7,200-tick cooldown. Frames include the trip origin, destination, starting tick and rider positions. The client uses the same eased travel function for the cabin and landing doors as the server uses for passengers. Local movement prediction is suspended during a ride. Update clients and server together because the player tuple now includes deck and breach state.
