# Development Guide

Read [AGENTS.md](../AGENTS.md) and [docs/README.md](README.md) before making changes. Reproduce defects in focused tests and run `npm run verify` before delivery.

## Adding content
Run `npm run generate -- weapon arc-rifle` (`tools/generate.ts`) to scaffold a typed draft, validation test and registration notes under `packages/content/<kind>/<name>`. Supported kinds: `weapon`, `character`, `ability`, `enemy`, `item`, `mode`, `map`. Drafts are discovered automatically by `npm test` and remain isolated until explicitly registered.

- **Weapons**: add the profile in `packages/simulation/weapons.ts` (defines `Weapon`, firing model, motion, sound and muzzle flash), then update `packages/simulation/roster.ts`, `packages/viewmodel/index.ts` and `packages/audio/gunfire.ts`.
- **Shot presentation**: edit `packages/rendering/lighting.ts` (`MuzzleLights`) and `packages/rendering/impacts.ts` (`Impacts`).
- **Maps**: follow [skills/map-making-guide.md](skills/map-making-guide.md). Register a permanent ID in `packages/simulation/maps.ts`, wire simulation, arena scene, routes and tour cameras, and keep per-map specs under `docs/maps/`.
- **Wire events**: add typed events in `packages/simulation/types.ts`, verify serialization in `packages/networking/protocol.ts`, and keep rewards server-authoritative.

## Solo offline practice (`/?debug`)
Run `npm run dev`, open `/?debug` and start a solo Zombies match (`apps/client/features/dev/practice.ts`). Practice skips match rewards and is stripped from production bundles.

| Key | Action |
| --- | --- |
| `F2` | Toggle the practice panel |
| `F3` | Toggle static wall outlines |
| `F4` | Cycle time scale (`0×`, `0.25×`, `4×`, `1×`) |
| `F6` | Pause and step one simulation tick |
| `F7` | Cycle weapons |
| `F8` | Add 5,000 points |
| `F9` | Fill burst and reset skill cooldown |
| `F10` | Spawn one friendly survivor bot (Soline pistol) on open floor ahead |

## Character roster updates
Run `npm run characters:update -- --check` (`tools/characters-import.py`) to list missing IDs from NKAS (`https://nkas.einkk.moe/chibi/`), or omit `--check` to download packs, validate SDP1 headers/animations, crop medium portraits (`mi_<id>_s.png`) to 256×256 WebP tiles and update `packages/characters/roster.json` and [characters.json](characters.json). Python 3 with Pillow is required. Existing roster IDs are skipped. Run `node --test tests/character-update.test.mjs` to test imports against a local fixture server, and `node tools/characters-test.mjs --all` with Chromium to validate all variants in WebGL.
