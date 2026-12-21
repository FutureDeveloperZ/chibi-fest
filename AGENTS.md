# Chibi Fest — agent rules

Chibi NIKKE fan game: React menus + Three.js (WebGL2) client, optional Node room server. Made for phones first.

## Current focus

- **Zombies** (Nino Theater and Coin Rush). Do not start work on other modes unless the user asks in this session.

## Read first

- [docs/README.md](docs/README.md): which doc owns which topic. Read the owning doc before changing an area.
- Read and follow [docs/skills/map-making-guide.md](docs/skills/map-making-guide.md) before creating, editing, reviewing or debugging maps. Keep per-map plans, specs, evidence and decisions under `docs/maps/`. Get approval for layout changes and ask before skipping any guide step.
- Code is the truth for behaviour; docs are the truth for intent and rules.

## Commands

- `npm run dev` — client. `npm run server` — optional room server.
- `npm test` — Node simulation and room tests.
- `npm run lint` — simulation/engine import boundaries, doc integrity and Biome lint/format check.
- `npm run lint:fix` — auto-fix formatting, import order and safe lint issues with Biome (`biome.json`).
- `npm run check:docs` — verify `docs/` registry, links, backticked paths and living-doc rules.
- `npm run build` — typecheck, Vite bundle and production service worker.
- `npm run verify` — full Node, plan, format, boundary, doc, type, browser and production build verification.

## Hard rules

- Keep `packages/simulation/` deterministic and free of DOM, Three.js, timers and network transport. Fixed 60 Hz `step` only.
- Keep outcomes server-authoritative. Clients never send scores, rewards or kills.
- Extend shared registries and centralized tuning. Preserve save compatibility and unrelated edits.
- Every map stays inside the budgets in [docs/STANDARDS_performance.md](docs/STANDARDS_performance.md).
- For zombie windows, follow Nino Theater's approach design: hide the spawn behind a sharp corner or exterior space, check unboarded sightlines from the playable side and verify the actual zombie route matches the scene.
- Add regression tests before fixes, check resource cleanup, inspect screenshots before making visual claims and report actual results.
- Large assets (`.glb`, textures) go through the export pipeline (`tools/kino/build.sh`). Never hand-edit exported binaries.
- Living docs: update the owning doc in the same change; cite code by file + symbol (never line numbers); keep `docs/TODO.md` open-only and delete lines when done.
- Do not commit or push unless asked. Ask when unsure on gameplay feel, balance or player-visible changes.

## Release verification

Before releasing a web update, run `npm run build` and `npm run verify`. Confirm `dist/index.html` references hashed JS and CSS and `dist/version.json` exists. Record the live build ID before deploying.

After deploying, run these checks against the public production HTTPS `origin`:

```sh
for path in / /index.html /version.json /sw /sw.js; do
  curl -fsSI "$origin$path"
done
curl -fsS "$origin/version.json"
curl -fsS "$origin/" | grep -oE '/assets/[^"]+\.(js|css)'
curl -fsSI "$origin/assets/<hashed-js-filename>"
curl -fsSI "$origin/assets/<hashed-css-filename>"
```

Confirm the live version matches the released build and differs from the previous live version. Expect `Cache-Control: no-cache, must-revalidate` on the first five routes and `Cache-Control: public, max-age=31536000, immutable` on both hashed assets. Smoke-test on a mobile browser profile with caching enabled (background a solo match before deploy, foreground after deploy, confirm the match continues, return to the lobby, tap **Refresh site**, verify the prompt clears and preferences survive). See [docs/GUIDE_hosting.md](docs/GUIDE_hosting.md#check-a-deployment).
