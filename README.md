# Wings of Victory

A first-person Three.js battle royale for Enikk's Discord Activity. Up to five commanders share a room. The host selects Solo or Squads. A match starts when everyone in the party readies up. Simulated opponents fill the remaining slots up to six. In Squads the party fights together against the training units.

## Play locally

Use Node 22.9 or later and pnpm. From the `battle-royale` directory run:

```sh
pnpm install
pnpm dev
```

Open the local address printed by Vite. Open **Locker**, preview and equip a Nikke, then choose **Ready Up**. An empty party slot copies the practice room URL. Open it in another tab or browser to play together on the same machine. Local practice uses the whole installed roster and requires no credentials.

| Control | Action |
| --- | --- |
| Space or **Drop now** | Jump from Wings of Victory. The carrier drops remaining players at the end of its flight. |
| WASD or arrow keys | Move relative to the camera, including while descending. |
| Pointer and primary button | Aim and hold to fire on the ground. |
| E | Equip the nearest ground weapon, or swap with your current weapon. |
| R | Reload from your reserve. Pick up ammo boxes with E. |
| Right mouse button | Hold to scope in with a sniper rifle. |
| M | Open or close the full field map. Escape also closes it. |
| Touch | Drag left to move and right to look. Use the Fire, Equip, Reload and Map buttons. |

Every round starts unarmed. The city gets 48 randomized weapon pickups drawn from 208 distinct textured gun models. Ground loot and first-person weapons use the same detached GLBs. Equipped weapons drop when their carrier is eliminated. Click the field to capture the mouse. Press Escape to release it.

The blue ring marks the safe zone. Buildings, barricades and other solid cover stop shots. The zone closes until there is a winner or no survivors.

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
