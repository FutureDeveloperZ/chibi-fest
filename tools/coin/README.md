# Coin Rush • Last show at Tetra

## Design brief
The house is still running long after the guests turned. Follow the gilded signs, keep space around the roulette wheel and spend the next wave's points on an escape route or a shorter fight. The red carpet points to the show floor, ice blue leads to machinery and mint lights mark working devices. The posters advertise what the club looked like before the evacuation.

## Core loop
Repel the Marquee breaches, repair boards and spend points between waves. The crew shares doors, power and collectible chips. Opening another circuit creates a route around the horde and adds local breaches. Spend on perks or save for the next shortcut. A wipe restarts the run. Surviving the encore opens the Prize Pavilion and keeps endless waves running.

## Encounter plan
01 starts south. Take the silver chip on Grand Stage or buy through either flank to stairs C or D. Restore B1 power and enter the counting ring from Substation. The vault opens from the north. Stairs A and B curl above the Golden Sun to the balcony. Take the red chip in Suite 777, stake all three chips on Moon Stage and survive one full encore. The powered lift links the northern landings. The tactical map and interaction labels track the current objective.

The layout uses metres, east +X, south +Z. Rebuild the shared polygon data with `uv run tools/coin/plan.py` from the repository root. The simulation runs at 60 Hz. The renderer and collision code consume the same floor contours, wall segments, gates and fixtures.
