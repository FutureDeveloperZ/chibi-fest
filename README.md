# Chibi Fest Reborn

A mobile-first 3D Chibi NIKKE Zombies survival fan game built with **React**, **Three.js (WebGL2)**, a **deterministic 60 Hz TypeScript simulation**, and an optional **authoritative Node WebSocket co-op server**.

## Highlights

- **Round-based Zombies Survival:** Fight escalating waves across **Nino Theater** and **Coin Rush** with repairable window barricades, power switches, doors, wall buys, Mystery Box, Pack-a-Punch weapon upgrades, perk stations, headshots, gun bash, power-up drops, and teammate revives.
- **Character & Emote Locker:**
  - **217 playable characters** with costume variants grouped behind per-card **`•••`** overflow menus and an **Edit Style** picker with live 3D previews.
  - **8-slot radial Emote Wheel** (`B` in lobby/match) with a dedicated Locker emote picker, generated visual icons, favorites, and 230+ dance animations.
- **Solo & Online Co-op:** Play offline solo or host/join 4-player rooms via the authoritative Node WebSocket server with client-side shot prediction and optional Discord Activity / cloud inventory sync.
- **Phone-First Performance & Controls:** Built for mobile browsers first with touch sticks, customizable mobile HUD layout, strict triangle/draw-call budgets, and desktop mouse/keyboard + gamepad support.

## Quick Start

### Prerequisites

- **Node.js 26+** (`npm ci` installs all client, server, and tooling dependencies)
- Optional: **Chromium** (for browser/visual verification scripts) and **MongoDB** (only if enabling cloud accounts/social persistence on the room server)

### Run locally

```bash
# Install dependencies
npm ci

# Start the Vite client dev server (http://127.0.0.1:5173)
npm run dev
```

To enable online co-op rooms locally, start the room server in a second terminal:

```bash
# Dev client connects to ws://127.0.0.1:8787
PORT=8787 npm run server
```

### Offline Practice Mode

Open `http://127.0.0.1:5173/?debug` and launch a solo Zombies match to unlock offline practice shortcuts (`F2`–`F10`) for testing waves, weapons, points, perks, and spawns.

### Production Build & Preview

```bash
npm run build
npm run preview
```

## Controls

| Action                           | Desktop                       | Controller (Xbox / PS / Switch)                                  | Touch / Mobile          |
| -------------------------------- | ----------------------------- | ---------------------------------------------------------------- | ----------------------- |
| Move / Look                      | `W` `A` `S` `D` + Mouse       | Left Stick / Right Stick (radial deadzone + outer boost)         | Left stick / Right drag |
| Aim & Fire                       | Right Click / Left Click      | `LT` / `RT` (`L2` / `R2`, `ZL` / `ZR`)                           | ADS / Fire buttons      |
| Sprint / Crouch                  | `Shift` / `C`                 | `L3` toggle / `R3` toggle (`Default`) or `D-pad ↓` (`Tactical`)  | Sprint / Crouch buttons |
| Reload / Interact / Swap         | `R` / Hold `E` / `Q`          | `X` / `B` / `RB` (`□` / `○` / `R1`, `Y` / `A` / `R`)             | Contextual HUD buttons  |
| Gun Bash / Grenade / Burst Skill | `V` / `G` / `F`               | `D-pad ↓` (or `R3` on `Tactical`) / `LB` / `Y`                   | Action buttons          |
| Emote Wheel                      | `B` (or `1`–`8` while open)   | `D-pad ↑` in match (`Y`/`△` in lobby), stick + `A`/`✕`           | Emote button            |
| Tactical map                     | `M` to toggle, `Esc` to close | `View`/`Share`/`−` to toggle, `B`/`○` to close, `LB`/`RB` floors | Tap radar / Close map   |
| Menus / Pause / Customize HUD    | Mouse / `Esc` / Settings      | D-pad / Stick + `A`/`✕` select, `B`/`○` back, `LB`/`RB` tabs     | Tap / Pause button      |

All keybinds, controller sensitivity/deadzone/layout/prompts/vibration, and mobile HUD layouts can be customized in **Settings**.

## Tech Stack

- **Client UI:** React 19, TypeScript, Vite 8, Lucide Icons
- **3D & Audio:** Three.js (WebGL2), custom unlit/baked shaders, Web Audio gunfire & radio synthesis
- **Simulation:** Pure headless 60 Hz fixed-step TypeScript (`packages/simulation/`) — zero DOM, Three.js, timers, or network dependencies
- **Multiplayer Server:** Node.js + `ws` (`apps/server/`)
- **Code Quality:** Biome (`biome.json`) for linting & formatting, Node test runner, Playwright Chromium E2E & visual checks

## Project Structure

```text
apps/
  client/
    features/
      lobby/      # Lobby shell, Character Locker (Edit Style), Emote Wheel & Picker
      party/      # Co-op room lobby, social feed, cloud/Discord integration
      play/       # Active match shell, briefing, pause & results
      hud/        # Zombies HUD, tactical maps, weapon & perk readouts
      touch/      # Touch controls, mobile guard, HUD layout editor
      dev/        # Offline practice controls & benchmark runner
  server/         # Authoritative WebSocket room server & optional persistence
packages/
  simulation/     # Deterministic 60 Hz game rules, combat, horde, maps, physics
  engine/         # Persistent WebGL2 stage, field actors/markers/effects, tracers
  arena/          # Nino Theater (kino) & Coin Rush procedural/baked map builders
  characters/     # Character packs, shared humanoid skeleton, emotes & dance retargeting
  viewmodel/      # First-person weapon models, recoil, reloads & muzzle flashes
  rendering/      # Muzzle lights, surface decals & deck light masks
  audio/          # Procedural gunfire, chimes, and Zombies radio
  networking/     # Wire protocol, snapshot playback & client shot clock
  progression/    # Local profile save schema, loadouts & HUD layout persistence
  plaza/          # Lobby 3D backdrops
  assets/         # Asset versioning helpers
  content/        # Typed content drafts
tools/            # Test runner, doc checker, render budget profiler, asset importers
tests/            # Node unit, simulation, geometry, locker & networking tests
docs/             # Living architecture, gameplay, standards & operational guides
```

## Common Commands

| Command              | Description                                                             |
| -------------------- | ----------------------------------------------------------------------- |
| `npm run dev`        | Start Vite client dev server                                            |
| `npm run server`     | Start Node WebSocket room server (`PORT=8787` for dev)                  |
| `npm test`           | Run all Node simulation, locker, geometry, and room tests               |
| `npm run test:quick` | Fast edit-loop verification suite                                       |
| `npm run lint`       | Run import boundary checks, doc integrity checks, and Biome             |
| `npm run lint:fix`   | Auto-fix formatting, import sorting, and safe lint issues with Biome    |
| `npm run typecheck`  | Run `tsc --noEmit` across the workspace                                 |
| `npm run check:docs` | Verify `docs/` registry, links, and referenced paths                    |
| `npm run build`      | Typecheck, bundle production client, and generate service worker        |
| `npm run verify`     | Full Node, lint, doc, type, browser, visual, and production build suite |

## Documentation

Documentation follows a living-doc registry in [docs/README.md](docs/README.md):

- [docs/LOGIC_zombies.md](docs/LOGIC_zombies.md) — Zombies rules, waves, weapons, perks, barricades, and maps
- [docs/ARCH_client-and-simulation.md](docs/ARCH_client-and-simulation.md) — Client/rendering/simulation boundaries, lighting, rigs, and emotes
- [docs/ARCH_networking.md](docs/ARCH_networking.md) — WebSocket rooms, protocol snapshots, and prediction
- [docs/STANDARDS_performance.md](docs/STANDARDS_performance.md) — Frame, draw-call, and triangle budgets
- [docs/STANDARDS_art-and-assets.md](docs/STANDARDS_art-and-assets.md) — Visual direction, audio specs, and asset pipelines
- [docs/GUIDE_development.md](docs/GUIDE_development.md) — Content scaffolding, practice mode, and character imports
- [docs/GUIDE_testing.md](docs/GUIDE_testing.md) — Test suites, browser verification, and room tours
- [docs/GUIDE_hosting.md](docs/GUIDE_hosting.md) — Deployment, cache headers, and service worker contract
- [AGENTS.md](AGENTS.md) — Contributor & agent rules
- [CHANGELOG.md](CHANGELOG.md) — Player-facing changes
