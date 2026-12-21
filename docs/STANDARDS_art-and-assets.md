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
- Recorded weapon firing clips and rocket detonation under `packages/audio/clips/` are mono 24 kHz PCM (`packages/audio/gunfire.ts`). Credits and licenses live in `public/audio-credits.txt`. `HG` shares the CZ-52 recording with `SMG`; `AR`/`MG` use separate SKS recordings; `SG` layers shotgun + SKS; `SR` uses Mosin Nagant; `RL` combines slowed shotgun + motor rush plus a separate blast clip. Clips preload on audio unlock with filtered noise fallback.
