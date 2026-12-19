# Client and match boundaries
React owns menus. A persistent WebGL2 renderer owns the canvas. Selective loading keeps the roster off the startup path. Three's WebGPU renderer offers WebGL2 fallback, but shader compatibility and hardware coverage require a separate validation pass before changing the default. See [Three](https://threejs.org/docs/pages/WebGPURenderer.html) and [Vite](https://vite.dev/guide/). Versions are locked from stable npm tags.
The simulation consumes normalized input at 60 Hz, free of DOM, Three and transport. Planar arcade movement uses explicit colliders to keep headless games deterministic. Never send local records to the server as results.
## Vertical slice
Race to the Harmony Cube, dash between cover and use teammates to protect the carrier. A second of possession earns a point. Defeat drops possession and creates a new race. Follow the marker, contest the central lanes and change route after respawn. First to 100 or highest when time expires wins. Return to results for XP and retry. Multiplayer and other rule sets are separate verification gates.

## Zombies boundaries
The map catalog lives in packages/simulation/maps.ts. Iterate zombieMaps,
not numeric positions. The legacy name lookup is sparse so the old wire ID
zero stays unavailable. Nino Theater uses ID 1 and Coin Rush uses ID 2.
Old local preferences migrate to Nino. Explicit invalid match requests fail.
Coin owns lift destinations. The simulation and the renderer share liftPose.

Conventional Zombies weapons sweep their range in the firing tick. Theater
contacts use short substeps for stairs. Coin queries oriented solid bins.
The server transmits the weapon and incident direction as event data.
Field owns per-match lights and instanced marks. The renderer resolves a
nearby mesh face for cosmetic placement without changing game outcomes.

## Extension points

The keys of packages/simulation/weapons.ts define the weapon union. The
roster exposes the same table for existing callers. Gameplay reads firing
and movement data, while audio and rendering consume the corresponding
presentation values. Typed content drafts are isolated until registered.

Zombies uses the same acceleration, braking and reversal logic for prediction
and authority. Melee has a 12-tick windup and checks reach and cover before
damage. The client smooths camera and actor poses independently. Audio owns
the lifetime of machine loops and filters remote shots through cover.

The offline practice module is imported only in development. Its tick control,
overlay and reward bypass belong to the solo match lifecycle. The global
runner checks the production JavaScript for the practice panel marker.

## Shot contact and light placement

The impact pool shares its visible shader mesh list with local muzzle placement.
For a shot, the renderer probes 58 cm either side of the simulated contact
and picks the closest visible face to that contact. It scales the rotated stamp
to fit the local mesh bounds and stores a mesh-relative transform. Expiry
releases the slot's mesh reference even when the object is hidden.

While a local flash is active, a short ray checks the camera-to-muzzle segment.
The source stops 2.5 cm before an obstruction, clamped at the eye. Both the
point light and baked-surface shader use this position. Remote shots use the
listener's floor when testing theater cover. These checks affect presentation
only and leave damage and hit detection in the simulation.

The renderer resolves the nearest hit assembly first and selects its exposed
face along the incoming ray so raised signs and trim can receive decals.
The radial lighting check uses the firing event's height above the shooter's
deck. Horizontal reach is compared with horizontal distance. A 512 × 512
two-channel texture stores the solid portions of the intermediate floors
at 25 cm intervals. The architecture shader intersects the surface-to-light
segment with each floor and samples the corresponding channel. The field
releases this texture on disposal. This approximation covers static slabs,
excludes the lift opening and does not model moving lift-car shadows.

## Shared barricades

On the final two metres of a breach lane, two attackers can reserve opposite
sides of the opening. Their positions encode the side without extra network
state. Each tears a board every 1.55 seconds in reach. A death frees its side
and vaulting clears any unfinished swing. The horde regression sends four
attackers down one lane on each map and checks both damage sources and exit.

## Zombies round scaling

Both maps use the [shared classic reference](https://share.gemini.google/YZyGySZJUgiD).
Standard HP is 50 + 100 × round through round 9, then 950 × 1.1^(round − 9),
rounded once to the nearest integer at spawn. Squad size does not affect HP.
Purge marks gun shots at launch so direct and splash damage can kill even
after the pickup expires. Traps already use remaining health and shield.

Each zombie walks in round one. Later spawns score round × (6 + difficulty)
plus a seeded integer from 0 through 35. Scores through 35 walk at 1.4 m/s,
36–70 run at 3 m/s and higher scores sprint at 4.6 m/s. Normal difficulty
uses ×8, so all zombies sprint from round nine. Squad size has no effect.
The server keeps the tier for that life. Slows reduce pace by 35%.
Entry routes retain their length-based
speed adjustment and vault animations retain their own timing. Scoring remains unchanged.

## Wave pacing and gun bash

Both maps use 24 active zombies plus six per extra survivor slot. The wave
pool is 20% of that limit per round through round four, the full limit for
rounds five through nine, then 15% of the limit times the round. Round down
once. Active enemies count toward the pool. A full map keeps the remainder
in reserve until a slot opens. The first enemy can spawn immediately, then
the delay is 1.5 seconds times 0.9 raised to the round minus one, rounded
to the nearest simulation tick with a six-tick floor.

Gun bash uses V by default, D-pad down or the movable BASH touch button.
The server resolves the closest visible enemy inside a 1.8 m forward cone
with a minimum aim dot product of 0.8 and a deck difference up to 0.75 m.
A swing deals 150 damage, consumes no ammunition and takes 0.65 seconds
to recover, including on a miss. Purge makes a bash lethal. The separate
frame field carries recovery ticks without changing the player tuple.

## Zombies weapon balance

The weapon registry holds Zombies damage separately from competitive damage.
These are Chibi Fest tuning targets for the classic health curve. The values
stay fixed as rounds progress. Pack-a-Punch scales them by 2.2, 3.6 and 5.5.

| Weapon | Body | Head | Round 10 body shots at base / tier 3 |
| --- | ---: | ---: | ---: |
| AR | 100 | 300 | 11 / 2 |
| SMG | 65 | 195 | 17 / 3 |
| MG | 85 | 255 | 13 / 3 |
| SG, six pellets | 540 | 1080 | 2 / 1 |
| SR | 550 | 2200 | 2 / 1 |
| RL, direct | 1100 | 1100 | 1 / 1 |

Each shotgun pellet resolves independently. The table assumes all six connect.
The upper hit zone begins at 1.25 m above the actor's feet, or 0.86 m while
crouched. The simulation subtracts deck and jump elevation. Rocket splash
uses distance falloff and excludes directly struck targets. Ability charge
and healing use the original weapon scale, including boosts and upgrades.

## Character skeletons and lobby emotes

Each loaded character binds its own cloned rig nodes to shared humanoid joint
names. `Character.sharedSkeleton` holds those bindings and their local rest
rotations from before the mixer starts. Existing skins and animation tracks
continue to use their pack-specific names. Bindings are partial because some
rigs lack joints. Future emotes can check for their required joints and select
a fallback for characters with a partial rig.

The lobby and Locker share the emote registry in
`packages/characters/emotes.ts`. The lobby stage restores idle at the end
of playback. Emotes play locally.

## Dance import pipeline

`tools/dance-import.mjs` turns a rigged GLB animation into
`public/dances/<id>.json`. Run it with
`npm run dances:import -- dance.glb --id <id> --label "<Label>"`.
The converter parses the GLB directly, maps node names onto the shared joint
names (accepting `Bip001`, `B1_`, `mixamorig:` and plain forms), keeps
animated ancestors so parent chains stay intact, and resamples rotation
tracks at a fixed fps. Only rotation is imported; lobby emotes play in place.
The output stores source local rest rotations and per-frame local rotations.

`packages/characters/dance.ts` validates the spec and retargets it once per
character at load time. Rotation deltas are measured in world space and
reapplied to the character's own rest rotations, so different rest poses and
bone-axis conventions survive the transfer. Joints a character lacks are
skipped. Register an entry in `emotes.ts` with `src: '/dances/<id>.json'` and
the lobby and Locker pick it up automatically; the stage cancels stale loads
when the page changes or a newer emote starts.

Unmapped source nodes are reported by the converter and ignored at runtime.
Add aliases in `tools/dance-import.mjs` when importing a new rig family.

For private Unity dance packs, the optional runtime exporter in
`tools/unity-dance/Bake.cs` samples humanoid clips at 30 fps with a synthetic
avatar with Unity's left/right convention. Exported rotations are reflected
into the character rig's coordinate system. Unity imports calibrate the source
T-pose to the chibi's arm bind pose, and the retargeter accounts for the fixed
ancestors above the animated joints. Compile the exporter as a BepInEx 5 plugin
against a separate copy of the Unity
player. Put only the animation bundles in `../bundles`, create `../out`, and
launch that copy in batch mode. The exporter quits after writing the samples.
Run `node tools/unity-dance/import.mjs /path/to/out` from Chibi Fest to convert
the samples to the same dance spec. Restart `npm run dev` to load the local
catalog in the lobby and Locker. The checked-in `assets/dances` catalog is
served by the dev server and copied to `dist/local-dances` in production
builds.

After importing the local animation catalog, run
`python tools/unity-dance/import-audio.py <GlizzyEmotes.zip> <BadAssCompany.zip>`
with UnityPy and FFmpeg installed. The importer pairs audio by normalized clip
name and known aliases. The dev server streams the resulting Ogg files from
the same checked-in catalog. Dance audio follows music and master volume, and
stops when the emote ends, is replaced, or the stage changes.

The lobby and match share an eight-slot emote wheel configured in the Locker.
Slots are saved as emote IDs in the existing profile. The in-match button is
a configurable touch HUD item. Desktop uses B. The wheel clears gameplay
inputs while open. Match emotes are cosmetic server state outside simulation.
The server validates the sender and emote ID, expires it by match tick, and
cancels it on movement, combat input, damage, or disconnect. Clients render
the active animation and attenuate peer music with distance.

Both the API and the production server load emote durations from the
checked-in catalog so match emote sync works without extra configuration.

## Zombies co-op revives

Lethal damage puts a co-op survivor into a 30-second last stand at 1 HP.
The survivor loses perks, crawls at 20% movement speed, and can fire their
equipped weapon. The horde targets standing survivors. A standing teammate
within 1.5 m can hold Interact for 240 ticks, or 120 ticks with Quick Revive.
Releasing Interact, losing the target, or going down clears the hold. The
reviver cannot fire during the hold. Completion restores 100 HP and grants
two seconds of protection. Bleed-out counts as a death and the survivor
returns at the next round break. A squad wipe occurs as soon as every human
is downed or dead. Solo Quick Revive still consumes the perk and self-revives
the player.

Bleed-out and hold progress are authoritative. Co-op snapshots carry them in
the optional `rescue` field, preserving the actor tuple for cached clients.
Playback uses the host's positions for the local survivor while downed.
