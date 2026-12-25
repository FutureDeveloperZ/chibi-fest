# Art Direction and Asset Standards

## Lantern Circuit UI direction
The lobby uses a central character silhouette, featured map art at upper left, a bold start/queue cluster below it and social controls at lower right around a lantern-lit dusk midway. Cyan stage lights separate the silhouette from coral lanterns; yellow signals commitment, pink indicates favorites, ink navy carries text. Display typography uses italic heavy Kanit; compact labels use Barlow (`@fontsource/kanit`, `@fontsource/barlow`, `@fontsource/barlow-condensed`).

## Source inventory
The machine-readable asset ledger lives in [inventory.jsonl](inventory.jsonl) and character structural audit lives in [characters.json](characters.json). Rebuild the ledger with `python tools/audit.py`. Keep Blender/editor intermediates outside `public/` and `dist/`.

## Zombies maps and artwork
- **Nino Theater** uses `public/environment/kino.glb`, baked lighting (`public/environment/kino-light.webp`), `public/environment/kino.json` and the shared surface atlas (`public/environment/kino-surfaces.webp`). Blender build scripts live in `tools/kino/`.
- **Coin Rush** generates its venue architecture procedurally under `packages/arena/coin/` and shares `public/environment/kino-surfaces.webp` and `public/environment/patina.webp` plus casino poster art (`coin-*.webp` / `coin-*.png`).
- **Reclamation Overpass (1v1 Duel)** uses Blender-built `public/environment/overpass.glb` (authored via `tools/duel/kit.py`, `tools/duel/build.py`, `tools/duel/skyline.py` and `tools/duel/occlusion.py`; packed by `tools/duel/build.sh` with editable `.blend` under `artifacts/overpass/` outside `public/`). `duelScene` (`packages/arena/duel/index.ts`) shades it with `buildOverpassFinish` (`packages/arena/duel/finish.ts`), combining Poly Haven scans (`public/environment/overpass-stone.webp`, `public/environment/overpass-relief.webp`), baked court reflection probes (`public/environment/overpass-probes.webp`), shared `public/environment/kino-surfaces.webp` and `patina.webp`, and wind-swaying `public/environment/missilis.webp` banners.
- **Global HDRI lighting assets** are rebuilt by `tools/lighting/materials.mjs` (`bash tools/kino/build.sh --materials-only` / `--overpass-probes`), writing `public/environment/dusk-radiance.webp`, `public/environment/hall-radiance.webp`, `public/environment/overpass-stone.webp`, `public/environment/overpass-relief.webp`, `public/environment/overpass-probes.webp` and `packages/rendering/irradiance.json`.
- **Zombies key art**: `apps/client/art/zombies.webp` (scene without title) and `apps/client/art/zombies-title.webp` (trimmed transparent title) are positioned independently in the lobby.

## Weapon models and audio samples
- First-person viewmodels live under `public/viewmodel/` (`packages/viewmodel/index.ts` `artwork`) and third-person held props attach to `Bip001 R Hand` (`packages/characters/equipment.ts` `createEquippedItem`).
- Zombies survivors start with Soline's pistol (`c071_00`, `HG`), using a right-wrist attachment with a lowered left support-arm pose while alive and standing or moving.
- Each weapon has three mono 44.1 kHz Vorbis takes in `packages/audio/clips/`. The AR uses rifle mix 01 (AR-15 body, AK-47 attack) and the MG uses mix 03 (AK-47 body, AR-15 attack). The other weapons keep their original near and mid-distance pairings. The launcher adds motor audio and retains its separate detonation.
- On audio unlock, `Gunfire.loadBank` in `packages/audio/gunfire.ts` loads 21 takes, two reflection clips and the detonation. If no take decodes for a weapon, it requests the original 24 kHz PCM fallback. Filtered noise covers unavailable samples.
- `Gunfire.play` avoids consecutive repeats, varies pitch by up to 3% and fades the same shooter's previous shot over 30 ms. Close shots retain full bandwidth. Distance reduces high frequencies and cover lowers the cutoff to 950 Hz. A soft limiter bounds the weapon bus.

For a rebuild, extract the [CC0 prepared library](https://opengameart.org/content/the-free-firearm-sound-library) under `.cache/guns/sfx/` and run `python tools/audio/guns.py` with NumPy, SciPy, SoundFile and FFmpeg. The `profiles` table selects individual shots. The `build` function verifies the decoded peak and waveform correlation against each source mix. Keep the source list in `public/audio-credits.txt` current.

### Gunshot acoustics
- `packages/audio/acoustics.ts` (`gunRoom`, `roomTypes`, `acoustics`) classifies the firing position and deck. `Sound.localShot` and `Sound.event` in `packages/audio/index.ts` use the same classification for predicted, solo and remote shots.
- Outdoors the recorded tail falls to 22% with no extra reflections. Small rooms retain 60% and add a short reflection. Ordinary rooms, wide halls and enclosed passages retain the full tail. Wide halls return sound later, while tunnels return it sooner and more strongly.
- `tools/audio/guns.py` (`rifles`, `reflections`) isolates two AK-47 tails from mix 02 without its muzzle attack. Each indoor shot shares its pan, cover filter, volume and 30 ms retrigger fade with its reflection. Impacts and detonations remain separate.
