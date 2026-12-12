# Arena rules and simulation

## Brief

Cube Chase is a fast escort game. Grab the central Harmony Cube, weave between cover, and protect the carrier while a rival trio tries to take it. Players decide between sprinting to a loose cube, screening a teammate and detouring for a shield. Health regeneration rewards possession. The scoring clock stops when the carrier falls and starts over on pickup. A better team coordinates different burst stages to secure eight seconds of Full Burst. Death costs four seconds of play and releases the cube. First to 100 seconds wins, otherwise compare totals at five minutes. A tie stays a draw.

## Encounter plan

Spawn at opposite ends of a 68 by 44 arena. The first race crosses 27 units to the center. Relay Yard 07 has a horizontal route between logistics blocks, Lost Sector X has offset interior lanes, and Tetra Dome has a broad central court. Medkits flank both approaches. Shield pickups invite detours north and south. Each delivery of damage charges an operator burst, making combat intensify as the first team builds up its specials. The same maps support 3v3, individual play, Instagib and a six-stage ladder.

## Contract

Call createMatch once, then step(state, inputs) at 60 Hz. Match is mutable, JSON serializable and independent of rendering, networking, clocks and persistent storage. Index inputs by player ID. Coordinates use x and z. Cover positions are centers. Time values are seconds except explicitly named ticks. Collect events after every step, before stepping again. Set humans to zero to run a bot benchmark, except in Zombies where this gives one idle survivor. A match ends when over is true. Winner is a team index, or -1 on ties. In individual modes the team index is the player index.

## Additional rules and integration

- The six arena roles follow the supplied character IDs for Rapi, Neon, Anis, Marian, Delta and Signal, including their alternate outfits. Other models have Rapi's default role. In Gun Game, the ladder supersedes every role's primary attack. Settings select five bot difficulty levels. Cover uses fixed rectangles, sliding, nearest visible corner navigation and swept projectile contacts. Hits, deaths, pickups, score changes and transitions emit per-tick gameplay events.
- Strike alternates human seat assignments between teams. Team 0 defends, team 1 escorts the core to either site. The first attacking human carries the core. An all-bot attacking team rotates the carrier. Buy near the home center during the first 20 seconds, including a five-second supply freeze. During the freeze interact buys armor and swap purchases the next affordable class. Swap switches to the stored item during live play. A defender kit halves the recovery channel, and losing teams receive compensation that increases with consecutive losses. Jump uses the dash binding. Walk and crouch reduce maximum speed. Hold interact to channel at the objective. Releasing interrupts the channel. The core changes hands on elimination. A supply break follows each round. First to seven rounds wins.
- Zombies is an endless survival challenge for one to four players. Waves scale with squad size. The session ends on a full wipe. Fallen teammates return after a wave clear. Doors replace the cover array when opened, invalidating the route cache. Up to 20 concurrent enemies reuse slots between waves. The first wave starts after four seconds. The game awards points for hits, eliminations and up to six repairs per wave. Approach a wall station and use interact. Hold to rebuild, use swap to toggle slots. A purchased upgrade stays with the item. Every fifth kill yields the next of four bonuses.
- Royale uses twenty five-person squads. Humans occupy adjacent slots. Interact or dash to leave the carrier, steer while descending and interact near dropped supplies on the ground. Neutral descent takes six seconds. Starter supplies run along the drop line within a 2.5 m pickup radius. The circle shrinks toward the center. Each team's score counts living players. Only the last surviving squad wins. Sprint in Royale and Zombies by holding dash while moving without firing or reloading. Stamina must recover to 25 after exhaustion.
- Modes run from the same entry point for local play, bots and server play. The simulation retains no shared mutable match state. A weak cache keyed by cover arrays holds derived navigation data. Game state, including RNG and bot intents, survives a JSON round trip. Event arrays have one tick of lifetime. Assets and render graphs stay outside the simulation.

## First-person contacts and scoring

The simulation accepts normalized horizontal aim plus pitch in radians, clamped to ±1.4. A first-person camera, flight, crouch and jumping use separate height offsets. A standing eye is 1.42 m above the deck, and crouching lowers it by 0.48 m. Shots use a swept segment against finite upright actor cylinders and cover boxes, choosing the nearest contact within each tick. Arena art and contact tests share coverHeight. Impact events include the contact elevation. Aim-down-sights lowers speed and narrows spread. Sprint is unavailable while looking down sights, firing or crouching.

Each actor records damage, assists within six seconds, uninterrupted and best streaks, and rapid eliminations within a 4.5-second window. Events can include original character lines and round messages. Spectator target selection is local and prefers living teammates. When a door opens, the simulation replaces the collision array and clients receive the new shape. Enemy slots append as needed and are recycled to bound state. Automated tests cover the geometry, pressure, input and network state of two separate loopback clients, with seeded checkpoints for the purchase and defeat cases.

## Known fidelity limits

Arena geometry was redrawn around the same lanes and dimensions. Knockback, range, spread and bot decisions are retuned. The first-person modes share flat-floor movement and condensed equipment classes. Multiple floors, detailed per-mesh world collision, terrain, water, dual zoom, inspection, full equipment catalogs and dedicated free-camera flight remain outside this simulation. Zombies uses remapped single-storey rooms and compressed window approaches. Royale uses a flat 720-unit grid with 392 collision blocks and seeded loot in place of the authored four-region map. These are playable adaptations with outstanding parity work.

## Headless measurement

On a 12th Gen Intel Core i5-12400F under Node v26.14.0, one default-seed match per row was timed with performance.now around each step. Results include runtime warmup. The simulation ran continuously at a fixed virtual 60 Hz with zero humans except an idle survivor in Zombies. Times exclude initialization, rendering, network I/O and serialization. This sample does not establish frame rates on client devices.

|Mode|Ticks|Mean ms per tick|99th percentile ms|
|---|---:|---:|---:|
|Cube Chase|8926|0.0181|0.2033|
|Skirmish|3215|0.0296|0.2626|
|FFA|4776|0.0203|0.1729|
|Gun Game|6169|0.0183|0.1597|
|Instagib|4279|0.0224|0.1855|
|Strike|10216|0.0134|0.1359|
|Zombies|1315|0.0064|0.0362|
|Royale|14190|0.1025|1.2235|

The slowest Royale tick in this sample was 17.213 ms. The 60 Hz budget is 16.667 ms, so that outlier exceeded it. The loop supports multiple catch-up ticks on slower frames.
