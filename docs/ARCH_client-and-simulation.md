# Client, Rendering and Simulation Architecture

## Client and match boundaries
React (`apps/client/features/`) owns menus, settings, social lobbies and the HUD overlay grouped by feature (`lobby`, `party`, `play`, `hud`, `touch`, `dev`). A persistent WebGL2 renderer (`packages/engine/stage.ts` `Stage`) owns the canvas, and `packages/engine/field.ts` (`Field`) composes `FieldActors` (`packages/engine/field-actors.ts`), `FieldMarkers` (`packages/engine/field-markers.ts`), and `FieldEffects` (`packages/engine/field-effects.ts`). Selective loading keeps the character roster off the startup path. Three's WebGPU renderer offers WebGL2 fallback, but shader compatibility and hardware coverage require a separate validation pass before changing the default.

The simulation (`packages/simulation/index.ts` `createMatch`, `step`) consumes normalized input at 60 Hz and stays completely free of DOM, Three.js, wall-clock timers and network transport. Planar movement uses explicit colliders so headless matches stay deterministic and JSON-serializable. Never send local records to the server as results.

The offline practice module (`apps/client/features/dev/practice.ts`) is dynamically imported only in development solo matches. `tools/test-all.mjs` checks the production JavaScript bundle for accidental inclusion of the practice panel marker.

## Extension points
- The keys of `packages/simulation/weapons.ts` define the `Weapon` union. Gameplay reads firing and movement data while audio (`packages/audio/gunfire.ts`) and rendering (`packages/rendering/lighting.ts`, `packages/viewmodel/index.ts`) consume presentation values.
- The map catalog lives in `packages/simulation/maps.ts` (`zombieMaps`) and `packages/simulation/duel.ts` (`duelCover`, `duelScene` in `packages/arena/duel/index.ts` for Reclamation Overpass 1v1 Duel). Always iterate `zombieMaps`, never numeric indices.
- Typed content drafts under `packages/content/` stay isolated until explicitly registered.

## Match entry and pause

`Battle` in `apps/client/features/play/play.tsx` opens Play, Replay and Restart on black and counts map preparation toward the five-second intro. The map fades into focus behind the final three countdown digits. A slow solo load still gets at least three seconds after preparation. Reduced motion skips the blur. Solo play requests mouse capture during the launch gesture and keeps gameplay input inactive until the countdown finishes. An online match can enter play earlier when the first live server tick arrives. The dev gun range and benchmark skip the countdown.

`ZombiesMenu` in `apps/client/features/hud/ZombiesMenu.tsx` shows the player's portrait, objective and match stats. Its Controls view follows the current input device. Escape returns from Controls, Graphics or Layout to the menu. Online matches keep running with neutral local input while the menu is open.

## Tactical map

During play, `Battle` in `apps/client/features/play/play.tsx` displays `TacticalMap` from `apps/client/features/hud/TacticalMap.tsx` when the controls have the map open. Keyboard M, gamepad View/Share/`−` and the radar share `Controls.toggleMap` in `packages/engine/input.ts`. The match continues with neutral local input. Escape and gamepad Back (`B`/`○`/`A`) close the map before pausing, and `LB`/`RB` cycles Coin Rush floors.

## Controller support

- `packages/engine/gamepad.ts` (`detectGamepadFamily`, `gamepadGlyph`, `applyRadialDeadzone`, `readTrigger`, `aimAssistScale`, `triggerHaptic`) provides Xbox, PlayStation and Nintendo glyph detection, circular deadzones with smooth rescaling and response curves, analog trigger detection, gentle look-speed target slowdown (presentation-only, never altering simulation hitboxes) and event haptics.
- `Controls` (`packages/engine/input.ts`) tracks the active input device (`kbm`, `touch`, `gamepad`), handles `L3` sprint toggle, `Default`/`Tactical` crouch and gun-bash swaps, `D-pad ↑` emote wheel opening, `LB`/`RB` spectator cycling and solo auto-pause on controller disconnect. Virtual `TouchControls` automatically hide while a controller is active on touch devices.
- `apps/client/features/gamepad/useGamepad.ts` (`useGamepadStatus`, `useGamepadNav`) provides spatial 2D focus navigation, slider/select editing, `LB`/`RB` tab switching and `Y`/`△` quick-emotes across the Lobby, Settings, Locker, Discover, Pause and Results screens; `EmoteWheel` (`apps/client/features/lobby/EmoteWheel.tsx`) adds radial thumbstick selection (`stickToEmoteSlot`). Controller preferences persist in `Profile` (`packages/progression/index.ts`).

## Shot contact and light placement
`packages/rendering/impacts.ts` (`Impacts`) shares its visible shader mesh list with local muzzle placement in `packages/rendering/lighting.ts` (`MuzzleLights`).
- For a wall impact, the renderer probes 58 cm either side of the simulated contact, selects the nearest exposed visible face along the incoming ray so raised signs and trim can receive decals, fits the rotated stamp to local mesh bounds and stores a mesh-relative transform. Expiry releases the slot's mesh reference even when hidden.
- While a local muzzle flash is active, a short ray checks the camera-to-muzzle segment and stops 2.5 cm before any obstruction (clamped at the eye). Both the point light and baked-surface shader consume this position.
- Remote shots test theater cover on the listener's floor. These checks affect presentation only and never alter damage or hit detection.
- First-person muzzle flashes (`packages/viewmodel/index.ts` `Viewmodel`) hold full brightness for `0.03 s` (`0.025 s` for `SR`) before fading over `0.05 s`, combining a random-rolled star with a forward gas quad scaled per weapon. Third-person flashes for remote survivors render in one shared 32-slot `InstancedMesh` (`FieldActors.updateRemoteFlashes`), and remote tracers align to each held weapon's muzzle (`EquippedItemController.getMuzzleWorldPosition`).
- Impact particles (`FieldEffects` in `packages/engine/field-effects.ts`) separate rebounding wall sparks + dust puffs from directional body/headshot sprays with white contact flashes.
- A 512 × 512 two-channel deck mask texture (`packages/rendering/decks.ts`) stores solid intermediate floor regions at 25 cm intervals so architectural flash lighting clips against walls (32 directions) and static floors without an extra shadow pass. This excludes moving lift-car shadows.

> STUBBORN_FACT: Map materials use custom `ShaderMaterial` without `lights: true` and character packs use `KHR_materials_unlit`. Keep it that way so the 3 `MuzzleLights` point lights stay nearly free on phones.

## Global lighting, materials and post-processing
- `WorldLighting` (`packages/rendering/world-light.ts`) manages the shared directional sun/moon key (`sunsetDirection` outdoors), single shadow map (`512`–`2048` by quality), fog toggle preservation and equirectangular HDR radiance uniforms (`worldUniforms`). Indoor maps retain baked light and cast actor shadows without brightening local lamps.
- `environmentShader` and `surfaceShader` (`packages/rendering/surface.ts`) decode log-compressed HDR radiance (`public/environment/dusk-radiance.webp`, `public/environment/hall-radiance.webp`), diffuse irradiance coefficients (`packages/rendering/irradiance.json`), Fresnel specular terms and shadow-map visibility across all maps.
- `WorldPost` (`packages/rendering/world-post.ts`) runs optional quarter-resolution bloom and velocity-based camera motion blur before the separate viewmodel pass, keeping the same `worldOutput` tone-mapping shoulder on direct renders when post effects are off. `prefers-reduced-motion` disables motion blur and `reducedFlashes` disables bloom.
- `graphicsPreset`, `selectedGraphicsPreset` and `sanitizeGraphics` (`packages/progression/graphics.ts`) back the shared preset selector, toggles and sliders in `GraphicsSettings` and `PauseGraphics` (`apps/client/features/lobby/GraphicsSettings.tsx`).
- Reclamation Overpass shades `Solid`, `Decor` and `Skyline` through `buildOverpassFinish` and `buildOverpassSky` (`packages/arena/duel/finish.ts`), projects aligned pavement cracks and fissure grass via `groundLayout` and `groundGrowth` (`packages/arena/duel/ground.ts`) and renders recessed skyline façades via `skylineGLSL` (`packages/arena/duel/skyline.ts`).

## Character runtime, skeletons and emotes
`packages/characters/index.ts` (`loadCharacter`, `instantiate`) returns a grounded actor scaled by a single uniform body constant (`CHARACTER_SCALE = 0.9`, with `REI_SCALE = 1.15` for `c392_00` alone) instead of per-mesh height normalization so hats, hair, ears, halos and weapons do not shrink the character. Grounding uses the idle pose's lowest visible non-weapon mesh within 10 units of the origin, clamping merged-skin parked props and hovering/seated idles to `y = 0` so feet stay on the floor. Decoded motion tracks, materials and geometries are shared across instances while each actor owns its mixer and skeleton. The structural audit lives in [characters.json](characters.json).

Each loaded character binds cloned rig nodes to shared humanoid joint names (`Character.sharedSkeleton` in `packages/characters/shared-skeleton.ts`), preserving local rest rotations before the mixer starts. The head binding also accepts K's alternate `Bone_Head` name. Bindings are partial on rigs lacking certain joints.

### Third-person survivor shooting

`packages/engine/field-actors.ts` (`FieldActors.animate`, `shotAge`) keeps walking and running at movement speed during fire. Cooldown increases and ammo drops start the same presentation clock for recoil and remote flashes. Standing shots with other weapons, downed survivors, emotes and infected attacks retain their separate animation paths.

`packages/characters/moving-shot.ts` (`movingShot`) samples the outfit's shot above the hips, compensates for differences in clip facing at the spine and leaves the locomotion action running. Its `aimHead` helper keeps armed survivors looking along their aim direction independently of shoulder rotation, including between shots. `packages/characters/pistol-pose.ts` (`pistolPose`) then aligns the right wrist and pistol with aim and recoil, and swings the bent left arm opposite the left leg. `packages/characters/equipment.ts` (`createEquippedItem`) restores the arm transforms before the next mixer step or equipment change. All pose changes are local to the actor.

For an equipped AR, `packages/characters/rifle-pose.ts` (`riflePose`, `rifleElevation`) layers the aligned White Promise grip over idle or locomotion. The spine compensates for the current pelvis rotation. Both hands and the mounted rifle follow one elevation through low carry, aiming and recoil. The field uses the same mounted AR even on base Rapi, so the barrel tip drives flashes consistently. Nonstandard mechanical rigs without the shared chest keep their own arm animation.

### Custom NIKKE weapon variants, 2x ADS and weapon-owned poses

`packages/viewmodel/catalog.ts` (`weaponCatalog`, `resolveWeaponVariant`) registers 15 custom 1:1 NIKKE weapon GLBs under `public/viewmodel/custom/` alongside all 7 preserved original models in `public/viewmodel/`. Per-class selections persist in `Profile.weaponSkins` (`packages/progression/index.ts`, editable under Settings → Weapons in `apps/client/features/lobby/menu.tsx`).

- **First-person 2x ADS & scopes:** `FirstPersonRig.place` (`packages/engine/rigs.ts`) applies true 2x optical magnification (`2 * atan(tan(fov / 2) / 2)`). `Viewmodel` (`packages/viewmodel/index.ts`) aligns iron and holo variants to each model's `sightY`/`adsZ`, and hides the 3D viewmodel when fully scoped so `ScopeOverlay` (`apps/client/features/play/ScopeOverlay.tsx`) draws a CS:GO-style full-screen sniper or ACOG lens.
- **Weapon-owned upper-body animations:** `packages/characters/weapon-pose.ts` (`weaponPose`, `getWeaponMountFrame`) loads forward-aligned (`+Z`) upper-body joint poses and `spine`-local weapon mounts extracted by `tools/extract-weapon-poses.mjs` into `packages/characters/weapon-poses.json`. Any humanoid NIKKE wielding a custom weapon uses that weapon's own hold/firing stance (e.g. Rapi gripping Laplace's top carry handle and front-left lever on `rl_laplace`) while keeping continuous running legs and forward `aimHead` gaze. Mechanical rigs without shared hands fall back cleanly to their native animations.

### Lobby and emotes

The launch tray and operator controls in `apps/client/features/lobby/Lobby.tsx` flank the character stage. Discover, Locker, Career and Settings share the Lobby return action in `apps/client/features/lobby/MenuHeading.tsx` (`MenuHeading`). In `apps/client/features/lobby/menu.tsx`, `Discover` marks only Duel as Experimental and filters Cooperative and Survival to Zombies, and `Settings` separates Graphics, General, Weapons, Controller and Controls. Switching sections resets the scroll position. The right stick scrolls the active section through `useGamepadNav` in `apps/client/features/gamepad/useGamepad.ts`.

The lobby and Locker share the emote registry in `packages/characters/emotes.ts`. The Locker (`apps/client/features/lobby/Locker.tsx`, `apps/client/features/lobby/locker-data.ts`) groups character costume variants by base unit ID (`groupRoster`) behind a per-card overflow menu and Edit Style view, while the Emotes tab (`apps/client/features/lobby/EmoteWheel.tsx`, `apps/client/features/lobby/EmoteGlyph.tsx`) pairs an interactive eight-wedge radial wheel with a visual icon grid. The lobby and match share an eight-slot emote wheel (`B` on desktop or configurable touch button) saved in the profile. Match emotes are cosmetic server state outside simulation (`packages/networking/emotes.ts`).

### Dance import pipeline
- `tools/dance-import.mjs` (`npm run dances:import -- dance.glb --id <id> --label "<Label>"`) converts a rigged GLB animation into `public/dances/<id>.json` by mapping `Bip001`, `B1_`, `mixamorig:` and plain node names onto shared humanoid joints and resampling local rotations at a fixed fps.
- `packages/characters/dance.ts` (`loadDance`, `retargetDance`) validates the spec and retargets world-space rotation deltas onto each character's rest pose once per character, skipping missing joints.
- Optional Unity dance packs use `tools/unity-dance/Bake.cs` (BepInEx 5 batch exporter), `tools/unity-dance/import.mjs`, and `tools/unity-dance/import-audio.py`. The checked-in `assets/dances` catalog is served in dev and copied to `dist/local-dances` in production builds.
