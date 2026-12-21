# Coin Rush • Last show at Tetra

## Design brief

The house is still running long after the guests turned. Follow the gilded signs, keep space around the roulette wheel and spend the next wave's points on an escape route or a shorter fight. The red carpet points to the show floor, ice blue leads to machinery and mint lights mark working devices. The posters advertise what the club looked like before the evacuation.

## Core loop

Repel the Marquee breaches, repair boards and spend points between waves. The crew shares doors, power and collectible chips. Opening another circuit creates a route around the horde and adds local breaches. Spend on perks or save for the next shortcut. A wipe restarts the run. Surviving the encore opens the Prize Pavilion and keeps endless waves running.

## Encounter plan

01 starts south in Marquee with three paid routes out: push straight north through Red Carpet to Golden Sun and take the Silver chip on the central Grand Stair landing, or buy through the west (Valet Garage) or east (Night Market) flanks to reach stairs C and D. The central Grand Stair splits from the landing up to Bunny Bar (west) and Arcade (east) and also drops north under Moon Stage to Tetra Hall; curved stairs A and B sweep up from Golden Sun around the atrium to the same upper lounges; stairs C and D descend from the flanks to B1 Vault Works. Restore B1 power in Substation, enter the Counting Ring, and breach the Black Vault from the north for the Black chip. Take the Red chip in Suite 777, stake all three chips on Moon Stage and survive one full encore to open Prize Pavilion and Pack-a-Punch. The powered lift links the northern landings across all three decks. The tactical map and interaction labels track the current objective.

The layout uses metres, east +X, south +Z. Rebuild the shared polygon data with `uv run tools/coin/plan.py` from the repository root. The simulation runs at 60 Hz. The renderer and collision code consume the same floor contours, wall segments, gates and fixtures.
