# Chibi Fest Studio

Start the development client with `npm run dev` and open `/tools/studio/` on its local origin. Studio is a separate Vite HTML entry outside the public directory. No production application module links to it, and the normal single-entry build excludes it.

## Inspect a character

Search the supplied roster by name or variant ID. Select a source clip, switch between authored artwork, toon, normals or wireframe, pause playback or advance 1/60 second. Orbit by dragging, zoom with the wheel and pan with the right button. The square PNG export uses the current camera's vertical field of view. Character captures have a transparent background. Inspect the crop before using wide poses.

## Inspect a map

Choose a mode and map. The viewer builds the same environment and shared simulation as the client. Cyan lines mark the simulation's rectangular cover footprints. Colored markers show living actors. Bots fill the simulation except for the stationary player slot in solo Zombies. No match history is written. The overview intentionally removes distance fog. Geometry outside the playable bounds may extend beyond the initial framing.

## Compare graphics

The preset selector mirrors the game's five resolution scales and shadow switches. Compare presets pauses the animation, stores a reference frame, and switches the live renderer to a contrasting quality level. Adjust the divider to view both. Use a stationary camera for aligned comparisons. Advanced arena materials use their default quality during comparisons. Counters report the active render pass and include debug markers. They do not benchmark the normal game.

## Inspect a save

Save reads the current origin's `festival` local storage entry. Export JSON preserves the raw record. Reset requires a second explicit action and removes only this key. Close other game tabs before resetting to avoid stale writes. The tool does not modify online data or import backups.

## Verification

Run `node_modules/.bin/tsc -p tools/studio` and `node tools/studio/check.mjs`. The latter launches an isolated Chromium profile and an ephemeral Vite server. Set CHROMIUM to override the executable. It exercises animation, material previews, the split view, PNG dimensions, map changes, collision toggling, JSON export and both reset choices, then checks the portrait viewport. Screenshots go under .cache.
