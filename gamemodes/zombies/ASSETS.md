# Zombies Mode — 3D Assets, PBR Materials & CC0 Sources

The Zombies renderer (`battle-royale/gamemodes/zombies/`) runs on **Babylon.js 9** (`@babylonjs/core` + `@babylonjs/loaders`) and is organized into four modular rendering layers:

- `pbr-materials.js` — Full procedural PBR texture sets (albedo, tangent-space normal map, packed ORM: ambient occlusion / roughness / metallic), anisotropy, mipmaps, and grime/blood decals.
- `terrain-and-props.js` — Displaced exterior terrain (`buildDisplacedTerrain`), thin-instanced rubble/splinters/weeds (`createInstancedDebris`), floor decals, and local GLB set dressing (`scatterProps`).
- `atmosphere.js` — Moonlight/sunrise key `DirectionalLight` with PCF soft `ShadowGenerator`, procedural HDRI reflection cube, flickering local `PointLight`s, volumetric light-cone cards, floating dust/ember `ParticleSystem`, and `DefaultRenderingPipeline` post-processing (ACES Filmic tone mapping, bloom, vignette, film grain, chromatic aberration, per-map color grading, FXAA).
- `room-art.js` — Modular `buildZone`, `buildInteractables`, and `mergeStaticGeometry` entry point.

## Local GLB Models Loaded at Runtime (`/environment/*.glb`)

These models are loaded via `SceneLoader.LoadAssetContainerAsync` and instantiated with separate simple collision proxies in `bunker.js` / `maps.js`:

| Category | Asset IDs | Usage |
|---|---|---|
| Cover & Barricades | `fcbg_arkcity_001_sandbag_01`, `fcbg_arkcity_001_sandbag_03`, `fcbg_cityforestcrystal_001_barricade_01` | Window defenses, interior cover dressing |
| Crates & Supplies | `fcbg_arkcity_001_box_01`, `fcbg_arkcity_001_box_02`, `fcbg_arkcity_001_tool_box_01` | Stacked supply props on top of interior colliders |
| Vehicles & Containers | `fcbg_arkcity_car_02`, `fcbg_arkcity_car_03`, `fcbg_arkcity_car_05`, `fcbg_crystalcityforest_001_container_01`, `fcbg_crystalcityforest_001_container_02` | Abandoned exterior airfield/freight vehicles & shipping containers |
| Landmarks & Ruins | `fcbg_cityforest_arkbuster_wreck`, `fcbg_arkcity_001_building_24` | Crashed aircraft wreck outside Nacht der Untoten; ruined outer compound buildings |
| Debris & Trash | `fcbg_arkcity_001_garbage_01`, `fcbg_arkcity_001_garbage_04`, `fcbg_arkcity_001_garbage_05` | Clutter near exterior windows & corners |

## Optional CC0 Drop-In Asset Sources

If you want to swap or expand the procedural PBR textures and GLB prop library with external CC0 packs (KTX2/glTF):

- **Poly Haven (CC0 PBR Textures, HDRIs & 3D Models)**:
  - Weathered concrete / plaster / bricks: https://polyhaven.com/textures/concrete
  - Night / overcast HDRIs: https://polyhaven.com/hdris/night
  - Industrial props & barrels: https://polyhaven.com/models
- **ambientCG (CC0 PBR Texture Sets — Albedo/Normal/Roughness/AO)**:
  - Concrete, rust, asphalt, dirty tiles: https://ambientcg.com/
- **Quaternius (CC0 Low-Poly / Mid-Poly Post-Apocalyptic & Zombie Packs)**:
  - Post-Apocalyptic & Survival GLB packs: https://quaternius.com/packs.html
- **Kenney (CC0 Modular Props, Fences, Rubble & Vehicles)**:
  - Graveyard / Survival / City kits: https://kenney.nl/assets
