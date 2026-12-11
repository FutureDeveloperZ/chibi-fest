# Arena rules and simulation

## Brief

Cube Chase is a fast escort game. Grab the central Harmony Cube, weave between cover, and protect the carrier while a rival trio tries to take it. Players decide between sprinting to a loose cube, screening a teammate and detouring for a shield. Health regeneration rewards possession. The scoring clock stops when the carrier falls and starts over on pickup. A better team coordinates different burst stages to secure eight seconds of Full Burst. Death costs four seconds of play and releases the cube. First to 100 seconds wins, otherwise compare totals at five minutes. A tie stays a draw.

## Encounter plan

Spawn at opposite ends of a 68 by 44 arena. The first race crosses 27 units to the center. Relay Yard 07 has a horizontal route between logistics blocks, Lost Sector X has offset interior lanes, and Tetra Dome has a broad central court. Medkits flank both approaches. Shield pickups invite detours north and south. Each delivery of damage charges an operator burst, making combat intensify as the first team builds up its specials. The same maps support 3v3, individual play, Instagib and a six-stage ladder.

## Contract

Call createMatch once, then step(state, inputs) at 60 Hz. Match is mutable, JSON serializable and independent of rendering, networking, clocks and persistent storage. Index inputs by player ID. Coordinates use x and z. Cover positions are centers. Time values are seconds except explicitly named ticks. Collect events after every step, before stepping again. Set humans to zero to run a bot benchmark. A match ends when over is true. Winner is a team index, or -1 on ties. In individual modes the team index is the player index.

## Additional rules and integration

- The six arena roles follow the supplied character IDs for Rapi, Neon, Anis, Marian, Delta and Signal, including their alternate outfits. Other models have Rapi's default role. In Gun Game, the ladder supersedes every role's primary attack. Settings select five bot difficulty levels. Cover uses fixed rectangles, sliding, nearest visible corner navigation and swept projectile contacts. Hits, deaths, pickups, score changes and transitions emit per-tick gameplay events.
- Strike alternates human seat assignments between teams. Team 0 defends, team 1 escorts the core to either site. The carrier rotates by round. The five-second supply period accepts a purchase through the buy field, interact for armor, or swap for the next affordable equipment class. Hold interact to channel at the objective. Releasing interrupts the channel. The core changes hands on elimination. A supply break follows each round. First to seven rounds wins.
- Zombies is a solo, endless survival challenge. Doors replace the cover array when opened, invalidating the route cache. Up to 20 concurrent enemies reuse slots between waves. The first wave starts after four seconds. The game awards points for hits, eliminations and up to six repairs per wave. Approach a wall station and use interact. Hold to rebuild, use swap to toggle slots. A purchased upgrade stays with the item. Every fifth kill yields the next of four bonuses.
- Royale uses twenty five-person squads. Humans occupy adjacent slots. Interact or dash to leave the carrier, steer while descending and interact near dropped supplies on the ground. The circle shrinks toward the center. Each team's score counts living players. Only the last surviving squad wins. Sprint in Royale and Zombies by holding dash while moving without firing or reloading. Stamina must recover to 25 after exhaustion.
- Modes run from the same entry point for local play, bots and server play. The simulation retains no shared mutable match state. A weak cache keyed by cover arrays holds derived navigation data. Game state, including RNG and bot intents, survives a JSON round trip. Event arrays have one tick of lifetime. Assets and render graphs stay outside the simulation.

## Known fidelity limits

Arena geometry was redrawn around the same lanes and dimensions. Knockback, range, spread and bot decisions are retuned. Character banter, multi-kill callouts and detailed damage logs remain open. Strike, Royale and Zombies use the shared planar arena movement, hit tests and condensed equipment classes. Original first-person aim, multiple floors, per-mesh collision, terrain and water, crouch, jump, optics, inspection, secondary equipment, full economy and spectator controls require more work. Strike supply is limited to the initial five seconds. Zombies uses remapped single-storey rooms and compressed window approaches. Royale uses a flat 720-unit grid with 392 collision blocks and seeded loot in place of the authored four-region map. These are playable adaptations with outstanding parity work.

## Headless measurement

On a 12th Gen Intel Core i5-12400F under Node v26.14.0, one default-seed match per row was timed with performance.now around each step. Results include runtime warmup. The simulation ran continuously at a fixed virtual 60 Hz with zero humans except an idle survivor in Zombies. Times exclude initialization, rendering, network I/O and serialization. This sample does not establish frame rates on client devices.

|Mode|Ticks|Mean ms per tick|99th percentile ms|
|---|---:|---:|---:|
|Cube Chase|10643|0.0118|0.1242|
|Skirmish|3194|0.0124|0.1070|
|FFA|3649|0.0062|0.0378|
|Gun Game|6841|0.0056|0.0265|
|Instagib|4279|0.0078|0.0515|
|Strike|9695|0.0059|0.0532|
|Zombies|1315|0.0060|0.0360|
|Royale|14850|0.0413|0.2399|
