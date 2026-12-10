# Wings of Victory

A first-person Three.js battle royale for Enikk's Discord Activity, with 100 player slots and training bots filling unused slots. Squads have up to five commanders. Matches start when the connected party readies up.

## Play locally

Use Node 22.9 or later and pnpm. From the `battle-royale` directory run:

```sh
pnpm install
pnpm dev
```

Open the local address printed by Vite. Open **Locker**, preview and equip a Nikke, then choose **Ready Up**. An empty party slot copies the practice room URL. Open it in another tab or browser to play together on the same machine. Local practice uses the whole installed roster and requires no credentials.

| Control | Action |
| --- | --- |
| Space | Jump from Wings of Victory. The carrier drops remaining players at the end of its flight. |
| WASD or arrow keys | Move relative to the camera, including while descending. |
| Pointer and primary button | Aim and hold to fire on the ground. |
| E | Equip the nearest ground weapon, or swap with your current weapon. |
| R | Reload from your reserve. Pick up ammo boxes with E. |
| Right mouse button | Hold to scope in with a sniper rifle. |
| M | Open or close the full field map. Escape also closes it. |
| Touch | Drag left to move and right to look. Use the Fire, Equip, Reload and Map buttons. |

Every round starts unarmed. The city gets 420 randomized weapon pickups drawn from 208 distinct textured gun models. Ground loot and first-person weapons use the same detached GLBs. Equipped weapons drop when their carrier is eliminated. Click the field to capture the mouse. Press Escape to release it. If capture is blocked, free-cursor aiming remains available; hold Alt to recenter without turning.

The blue ring marks the safe zone. Buildings, barricades and other solid cover stop shots. The zone closes until there is a winner or no survivors.

## Zombies

Choose a map in the lobby and select **Play Zombies**, or open `/gamemodes/zombies`. Battle Royale is currently locked for development. Nacht der Untoten is a two-storey airfield bunker. Sump Nine, First Light Freight, and Isolation Ward each have a separate layout, window approaches, and lighting.

Corrupted Nikkes tear planks from boarded windows and climb inside. Multiple attackers can strip a barrier faster. Aim at a nearby window and hold **E** to rebuild one plank at a time. Spend points to open doors and reach new wall guns and the Pack-a-Punch bench.

Press **E** at a wall gun to buy it or refill a gun you own. Your first new gun goes into the second slot. Switch guns with **Q** or the reserve weapon button. When both slots are full, buying a different gun replaces the equipped weapon. Pack-a-Punch improves the equipped gun and gives it a pulsing purple finish that stays with it when holstered.

Waves increase enemy count, health, and movement speed. Collect drops by walking over them. The drops cycle through Max Ammo, Double Points, Overcharge for one-shot kills, and Emergency Rebuild. Use **Esc** to pause. On touchscreens, drag left to move and right to aim, then use the on-screen controls.

Each run is local to the tab. `gamemodes/zombies/` owns the bunker, navigation, wave rules, and economy. The mode reuses the Battle Royale combat HUD, gun and character loaders, combat audio, weapon profiles, reload and spread logic, and stamina.

## Run as a Discord Activity

1. Use the application that owns Enikk, enable Activities in the Developer Portal, and configure the OAuth2 redirect URI as described in [Discord's Activity guide](https://docs.discord.com/developers/activities/building-an-activity). Enikk preserves the Activity's global entry point when registering its slash commands.
2. Copy `.env.example` to `.env` or set the server environment directly. Supply the application ID, OAuth client secret and Enikk MongoDB connection. The game reads `wishInventories` and `bans` in the configured database. An account with read access is sufficient. Set `OWNER_IDS` to match the bot's ban exceptions.
3. Run `pnpm build`, then `NODE_ENV=production pnpm start`. Serve the Node process through HTTPS with WebSocket upgrades at `/socket`. Point Discord's root URL mapping at that origin. The same process serves the frontend, portraits, model packs, API and sockets. Use one instance for this version. Restarting it ends active rooms.
4. Launch the Activity from Discord's App Launcher. Invite other players into the same Activity instance. The server verifies Discord identity before reading the commander's inventory. Set the optional bot token to also verify Activity instance membership with Discord.

Discord players can browse every installed model. Recruiting a Nikke through `/wish-simulation` unlocks that character and its modeled outfits for the next session. Separately recruitable versions have their own wish IDs. Models without a wish-pool match can be previewed and used in practice. Inventory access is read-only.

## Assets

The checked-in roster lists 397 model variants. The server streams their existing SDP files from `assets/nkas-chibi/<id>/<id>.sdp` in a repository checkout. The embedded GLB carries the mesh and textures. The browser reads idle, movement, firing and defeat animation tracks from the same pack on demand. The Docker image bundles the SDP packs and detached gun meshes. Leave `MODEL_DIR` unset in Coolify to use the image default.

For a fresh asset checkout, the parent project's `tools/extract_chibis.py` downloads the packs. To rebuild the roster after adding models, pass an NKAS `nikke_list.json` to `python tools/prepare-roster.py`. The tool reads installed variants and resolves wish IDs by character resource ID. See its `--help` for portrait options. Portrait generation uses Pillow.

The carrier illustration comes from the supplied reference. Character models and portraits originate from the existing NKAS and Enikk assets.


## Four-region map and local editor

The 720m play area follows the supplied map sketch: City Forest northwest, Harbor northeast, Crystal City southwest, and Ark City southeast. It uses the complete 334-model local library, curved connecting roads, harbor piers, forest hills, crystal formations and the Arkbuster/carrier landmarks. Extracted environment art remains in the private parent `map-lab` directory; it is not part of the frontend build.

From the parent workspace, prepare the shared-atlas pack:

```sh
tools/.map-venv/bin/python tools/prepare_full_br_map.py
```

Set `MAP_ASSET_DIR` to the resulting `map-lab/br-map` folder when running elsewhere. The pack contains geometry and 34 shared texture files. Missing models retain visible fallback boxes.

Open `/dev`, or use **Maps → Open map dev** in a local practice lobby. Spectator flight and walking use the same map/height/collision data as the game. WASD moves, right-drag looks without requiring mouse capture, Shift speeds up movement, Space/Q fly vertically, V changes mode, and M opens the full map. Click props to inspect them; enable collision bounds to review solid proxies.

Expand **Map editor** to edit:

- **Select** props; move, rotate or uniformly scale with the gizmo or numeric fields. Keys 1/2/3 change gizmo mode. Shift-click selects several for deletion. Toggle a prop's solid collision if appropriate.
- **Place** a searched model by clicking the ground. Duplicate, delete, or create a row with count, spacing and direction controls.
- **Raise / Lower / Flatten / Smooth** terrain by dragging a brush. Radius, strength and flatten height are adjustable.
- **Road / Water / Land** draws points on the surface. Enter or **Finish** commits the drawing; Escape cancels it. Road width is adjustable. Existing roads and drawn areas can be removed.
- **Undo / Redo** restores edits. Ctrl/Cmd+Z undoes; Shift+Ctrl/Cmd+Z redoes.
- **Save draft / Load draft** stores a layout on this machine. **Export / Import JSON** transfers a layout. Geometry and images stay in the asset pack; JSON stores placements and terrain/road/water edits.
- **Apply to local game** saves the draft, rebuilds shared collision and bot navigation, and resets local matches. Connected game clients reload the updated layout. Applying requires enough walkable land for a match.

Draft and applied layouts default to `map-lab/editor/draft.json` and `applied.json`; override with `MAP_EDITOR_DIR`. Startup restores the last applied layout. Browser storage also keeps a working draft. Saving/applying is restricted to loopback requests and local origins. Production additionally requires `ALLOW_MAP_EDITOR=true`; this does not enable public editing. Use a local port forward for a remote server.

Building and prop collision is generated from the extracted model triangles as 0.75 m surface cells. The server uses the fitted cells for movement and projectile cover, leaving visible gaps passable. Select a prop and enable collision bounds to inspect its fitted shapes. Terrain sections use the editable shared height field.
After restaging the private map library, run `python tools/build_map_colliders.py` from the parent `Nikke Shooter` directory to regenerate `shared/model-colliders.json`.

## Lobby editor

Open `/dev/lobby`, or follow **Lobby editor** from the map dev header. It previews the actual lobby UI and real chibi models without joining a match. Adjust camera/FOV, exposure and lights, background city transform/visibility, carrier transform/visibility, water height, each of the five character slots, title/subtitle/accent, and menu/Ready-panel placement. Alt-drag the menu, title or Ready panel to position them. Added environment props have position, scale and yaw controls. Preview party size and the local character can be changed independently of the saved layout.

Undo/redo, JSON export/import and draft save/load are available. **Apply to lobby** persists the layout; existing lobby views update automatically within a few seconds without resetting active matches. Layouts are stored alongside map drafts as `lobby-draft.json` and `lobby-applied.json`. Local editor access restrictions also apply here.

## Sprinting and stamina

Hold **Shift** while moving on the ground to sprint, or hold **Sprint** on touch controls. Normal movement is 10 units/s; sprinting is 16. Stamina starts at 100, drains at 22/s while actually sprinting, and regenerates at 16/s after 1.25 seconds of rest. Exhaustion requires recovery to 25 before sprinting resumes. Crouching, scoping, shooting, reloading and airborne movement prevent sprinting. Speed, drain and recovery are authoritative on the server. The HUD shows stamina and exhaustion; sprinting also increases footstep cadence and character run-animation speed. Reduced-motion settings suppress the sprint FOV effect.

### Shared editor workspace

The map and lobby workspaces now share a hierarchy, inspector, layers, command history, asset thumbnails, backups, menus, camera/gizmo tools and import/export. Press F2 in a local game to open the workspace. The map editor includes an isolated combat playtest; lobby variants can be saved and scheduled. See `docs/EDITOR_ARCHITECTURE.md` for controls, formats, setup and current limits.
