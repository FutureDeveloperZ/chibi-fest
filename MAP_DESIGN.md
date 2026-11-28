# Four-region surface map

The player's route follows the user's sketch: overgrown City Forest northwest, industrial Harbor northeast, Crystal City southwest and dense Ark City southeast. Curving cross-map roads meet near the central evacuation junction. Urban lanes, forest clearings, crystal streets and harbor piers offer different cover and sightlines. Reclaimed hills sit in the western districts. Cargo ships and a damaged carrier mark the harbor; Arkbuster marks the Ark City plaza.

The 720m play area supports the existing 100-player BR loop: land unarmed, find randomly placed weapons and ammunition, cross exposed routes between cover, and survive the shrinking zone. All library models appear in the world; buildings, foliage and cover repeat where useful. Complete extracted terrain sections form distant scenery, not mismatched walkable collision surfaces. Terrain heights, roads, water boundaries and solid obstacle placement are shared by server and renderer. Decorative foliage does not stop movement or shots. The harbor water is outside walkable routes, while piers stay accessible.

The local dev view is a separate map inspection and editing session without a match, bots, zone pressure or authority over other players. Spectator mode flies freely. Walking mode uses the shared collision/height functions. Region bookmarks, a full map, optional collider bounds and click-to-inspect identify placement problems. The existing cursor-capture fallback remains available when the embedded browser blocks capture.

Review region identity from above and at eye level, waterfront placement, all-direction materials, walkable connections, shot blocking, 100-player simulation and asset-loading failures before publishing. No minimap is added to the BR HUD.


The initial scene has 1,386 placements from 334 unique source models, including repeated leafy trees built from extracted trunks and source atlas foliage. Distant terrain tiles are partially submerged. The private pack shares 34 texture files to avoid duplicate atlas downloads and GPU uploads.

Editor changes are versioned JSON patches over stable base placement IDs. Props, custom additions, terrain brush strokes, road paths/removals and water/land polygons share one layout state. Undo/redo and JSON import/export operate on that state. Draft saving is separate from applying. Apply rebuilds server collision and navigation and reloads connected local match clients. Normal players do not get editor authority.
