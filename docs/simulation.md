# Arena rules and simulation

## Brief

Cube Chase is a fast escort game. Grab the central Harmony Cube, weave between cover, and protect the carrier while a rival trio tries to take it. Players decide between sprinting to a loose cube, screening a teammate and detouring for a shield. Health regeneration rewards possession. The scoring clock stops when the carrier falls and starts over on pickup. A better team coordinates different burst stages to secure eight seconds of Full Burst. Death costs four seconds of play and releases the cube. First to 100 seconds wins, otherwise compare totals at five minutes. A tie stays a draw.

## Encounter plan

Spawn at opposite ends of a 68 by 44 arena. The first race crosses 27 units to the center. Relay Yard 07 has a horizontal route between logistics blocks, Lost Sector X has offset interior lanes, and Tetra Dome has a broad central court. Medkits flank both approaches. Shield pickups invite detours north and south. Each delivery of damage charges an operator burst, making combat intensify as the first team builds up its specials. The same maps support 3v3, individual play, Instagib and a six-stage ladder.

## Contract

Call createMatch once, then step(state, inputs) at 60 Hz. Match is mutable, JSON serializable and independent of rendering, networking, clocks and persistent storage. Index inputs by player ID. Coordinates use x and z. Cover positions are centers. Time values are seconds except explicitly named ticks. Collect events after every step, before stepping again. Set humans to zero to run a bot benchmark. A match ends when over is true. Winner is a team index, or -1 on ties. In individual modes the team index is the player index.
