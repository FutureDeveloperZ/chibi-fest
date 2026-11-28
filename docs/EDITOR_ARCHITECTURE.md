# Wings of Victory editor

## Run locally

Use `pnpm install`, then `pnpm dev`. The production build is `pnpm build`; the local server runs with `PORT=3101 HOST=0.0.0.0 ALLOW_PRACTICE=true pnpm start`.

- Map workspace: `/dev`.
- Lobby workspace: `/dev/lobby`.
- F2 in a local game opens the matching workspace and pauses player input.
- Map playtest starts an isolated browser simulation. It uses the draft, not live server matches. Stop returns to the editor and restores the inspection camera.

Server editing routes require a loopback connection and matching local Origin. Production additionally requires `ALLOW_MAP_EDITOR=true`. Live Discord players cannot mutate layouts. Draft saving and applying remain separate actions. Applying a map resets local matches; applying a lobby updates lobby views.

## Architecture and files

The Vite/ES-module game retains its authoritative shared world, server match simulation, instanced model renderer, lobby renderer and existing local apply endpoints. Three.js is pinned to 0.187.0.

- `client/editor/core.js`: adapter, event bus, class/function tool registry, Closed/Editing/Playtest states, snapshot commands, unlimited command history and five IndexedDB backups per profile.
- `client/editor/shell.js`, `workspace.js`, `panels.js`, `shell.css`: menus, command palette, history, notifications, floating/resizable panels, saved dock/theme/scale preferences, import/export/share codes and presets.
- `client/editor/objects.js`: typed objects, hierarchy/filtering, multi-edit inspector, layers, tags, parenting, copy/paste, grouping, mirrors and arrays.
- `client/editor/viewport.js`, `markers.js`: shared picking, Alt box selection, TransformControls, snapping, focus, grid, ruler, view controls, asset ghost bounds and storm preview.
- `client/editor/assets.js`: searchable categories, lazy GLTF thumbnails, favorites, recents and drag placement.
- `client/editor/validation-worker.js`, `import.js`: worker parsing and schema validation.
- `client/editor/validate.js`: map warnings and coarse connectivity checks.
- `client/editor/playtest.js`: isolated combat preview using the same match simulation and first-person field renderer.
- `client/editor/live-entry.js`: F2 overlay in the local live game.
- `client/editor/lobby-features.js`, `variants.js`: actual lobby signage/lights/audio/actions and server variants/schedules.
- `client/editor/environment-render.js`: optional bloom pipeline.
- `client/map-editor.js`: legacy and shared commands, terrain sculpt/scatter/paint, prop tools, road/water shapes and map adapter.
- `client/lobby-editor.js`: actual lobby scene/UI controls and shared adapter/gizmos.
- `shared/editor-document.js`: versioned metadata/layers/objects, validation and object defaults.
- `shared/editor-gameplay.js`: authored objects and storm interpolation.
- `server/lobby-variants.mjs`: persisted lobby variants and date activation.

## Save format

The existing version-1 map and lobby formats gain an optional version-1 `editor` document. Old files migrate by receiving default metadata, layers and typed objects. The original map terrain/road/water and prop placement fields remain authoritative. Adapter exports expose actual map/lobby props as scene records with stable IDs and write changes back to the original formats.

`window.editorAdapter.exportMap()` returns a detached document. `await window.editorAdapter.loadMap(json)` validates before applying. Profile validators reject cross-profile imports, invalid model IDs/ranges and unsafe custom keys. Parenting cycles and duplicate IDs are rejected. JSON schema and complete minimal examples are in `docs/editor/`.

Autosave stores the latest five backups per profile in IndexedDB every 30 seconds. Manual drafts use the existing local server files. Share codes are gzip-compressed JSON prefixed with `WV1:`. Browser presets are local to the browser; lobby variants/schedules persist on the server. Variant start/end use ISO dates. The first active scheduled variant overrides the base lobby until its end.

## Object behavior

- Map props use the actual extracted models, shared collision and instancing. Their transforms are editable through the hierarchy or existing prop controls.
- Spawn zones guide bot landing targets. Drop routes specify `endX`, `endZ`, `height` from their object position.
- Loot/chest/supply points spawn weapons. `weapon` selects an ID, `density` controls copies, and optional `tierTables` maps tier names to weapon-ID arrays.
- Ammo points specify `amount`.
- Storm objects are ordered phases with `radius`, `wait`, `shrink`, `damage`. Centers are interpolated from object positions. Preview runs at five times speed.
- Protection and kill volumes use `radius`; kill volumes also specify `damage` per second.
- POIs and other gameplay points are persisted, labeled and included in authoring overlays. Vehicle, respawn, target, leaderboard and no-build markers provide placement metadata; this game currently has no vehicle-driving, respawning, target-score, leaderboard-source or building system to consume them.
- Lobby holograms accept text, color, font size and placeholders `{online_players}`, `{player_name}`, `{rank}`. Stations accept actions `maps`, `roster`, `settings`, `ready`.
- Lobby lights accept color/intensity/range. Sound emitters accept a local absolute `source` URL, volume and looping; playback starts after user interaction.

Terrain is rendered in 81 culled chunks. Sculpting supports raise/lower/flatten/smooth/noise. Painting blends grass/sand/rock/snow colors over the shared terrain texture. Water/land polygons and water height are editable. Map half-size is bounded to 150–600 m and rebuilds authoritative collision/navigation when applied. Environment controls include sunlight, ambient light, time, fog, sky color, weather, exposure and bloom.

## Shortcuts

- F2: toggle workspace; Ctrl K: command palette.
- Ctrl Z / Ctrl Shift Z / Ctrl Y: undo/redo.
- 1/2/3: move/rotate/scale; F: focus selection.
- Alt drag: box selection; Shift/Ctrl click hierarchy: multi-selection.
- WASD/Space/Q: fly, Shift: faster, V: walk/fly, M: editor map.
- Menu/command palette: local/world gizmos, grid/surface snap, ruler, storm preview, cameras and playtest.
- Customize hotkey in the palette saves mappings such as `Ctrl+KeyG`.
- Panel arrow toggles floating/docked state. Drag floating panel summaries or workbench header; resize from a corner.

## Practical limits and future extensions

This is a local editor, without collaborative editing. The validator uses coarse connectivity sampling and conservative overlap warnings; it does not prove every route reachable. Terrain paint composites procedural grass, sand, rock and snow texture splats into the terrain atlas. Group translation, rotation and scale are propagated through parent groups, with command undo/redo. Lobby labels support font, outline and float/pulse animation through canvas sprites. Frame rate depends on assets and hardware; no universal 60 FPS guarantee is made. Full vehicle/respawn/build systems and richer NPC/leaderboard integrations are future gameplay features.
