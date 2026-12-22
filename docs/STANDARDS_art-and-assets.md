# Art Direction and Asset Standards

## Lantern Circuit UI direction
The lobby uses a central character silhouette, featured map art at upper left, a bold start/queue cluster below it and social controls at lower right around a lantern-lit dusk midway. Cyan stage lights separate the silhouette from coral lanterns; yellow signals commitment, pink indicates favorites, ink navy carries text. Display typography uses italic heavy Kanit; compact labels use Barlow (`@fontsource/kanit`, `@fontsource/barlow`, `@fontsource/barlow-condensed`).

## Source inventory
The machine-readable asset ledger lives in [inventory.jsonl](inventory.jsonl) and character structural audit lives in [characters.json](characters.json). Rebuild the ledger with `python tools/audit.py`. Keep Blender/editor intermediates outside `public/` and `dist/`.

## Zombies maps and artwork
- **Nino Theater** uses `public/environment/kino.glb`, baked lighting (`public/environment/kino-light.webp`), `public/environment/kino.json` and the shared surface atlas (`public/environment/kino-surfaces.webp`). Blender build scripts live in `tools/kino/`.
- **Coin Rush** generates its venue architecture procedurally under `packages/arena/coin/` and shares `public/environment/kino-surfaces.webp` and `public/environment/patina.webp` plus casino poster art (`coin-*.webp` / `coin-*.png`).
- **Zombies key art**: `apps/client/art/zombies.webp` (scene without title) and `apps/client/art/zombies-title.webp` (trimmed transparent title) are positioned independently in the lobby.

## Weapon models and audio samples
- First-person viewmodels live under `public/viewmodel/` (`packages/viewmodel/index.ts` `artwork`) and third-person held props attach to `Bip001 R Hand` (`packages/characters/equipment.ts` `createEquippedItem`).
- Zombies survivors start with Soline's pistol (`c071_00`, `HG`), using a right-wrist attachment with a lowered left support-arm pose while alive and standing or moving.
- Each weapon has three mono 44.1 kHz Vorbis takes in `packages/audio/clips/`. The first take uses the approved Source pairing. All three preserve the natural decay of the mid-distance recording and layer the near microphone for the attack. The launcher adds motor audio and retains its separate detonation.
- On audio unlock, `Gunfire.loadBank` in `packages/audio/gunfire.ts` loads 21 takes and the detonation. If no take decodes for a weapon, it requests the original 24 kHz PCM fallback. Filtered noise covers unavailable samples.
- `Gunfire.play` avoids consecutive repeats, varies pitch by up to 3% and fades the same shooter's previous shot over 30 ms. Close shots retain full bandwidth. Distance reduces high frequencies and cover lowers the cutoff to 950 Hz. A soft limiter bounds the weapon bus.

For a rebuild, extract the [CC0 prepared library](https://opengameart.org/content/the-free-firearm-sound-library) under `.cache/guns/sfx/` and run `python tools/audio/guns.py` with NumPy, SciPy, SoundFile and FFmpeg. The `profiles` table selects individual shots. The `build` function verifies the decoded peak and waveform correlation against each source mix. Keep the source list in `public/audio-credits.txt` current.
