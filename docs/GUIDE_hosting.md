# Hosting, Caching and Release Guide

## Local setup
Use Node 26 and `npm ci`. Asset copies live in this repository; no external asset download is required for local runs.

- `npm run dev -- --host 127.0.0.1` — hot-reload client
- `npm run server` — optional local WebSocket room server (port `8787`; see [ARCH_networking.md](ARCH_networking.md))
- `npm run build` — typecheck, Vite bundle into `dist/` and generate `dist/sw.js` via `tools/cache.mjs`
- `npm run preview -- --host 127.0.0.1 --port 5188` — serve built client at `http://127.0.0.1:5188`
- `node tools/check.mjs local` — desktop/mobile layout, offline warming, gameplay and reload checks against preview

## Static host and CDN contract
`Dockerfile` serves `dist/` through `apps/server/index.ts` on port `3101`. Deploy the entire build together at the HTTPS origin root. Build commit metadata comes from `BUILD_COMMIT` or `SOURCE_COMMIT` (with runtime fallback from `apps/server/index.ts` when serving `/version.json`).

- Send `Cache-Control: no-cache, must-revalidate` (plus CDN no-store headers) on `/`, `/index.html`, `/version.json`, `/sw`, `/sw.js` and public files. Serve both `/sw` and `/sw.js` as JavaScript.
- Send `Cache-Control: public, max-age=31536000, immutable` on Vite content-hashed files under `/assets/`. Public assets use `?v=<buildId>` (`packages/assets/version.ts`).
- On Cloudflare (`br.wolfies.org`), ensure Cache Rules set **Bypass cache** and **Respect existing headers** for HTML, `/version.json`, `/sw` and `/sw.js`, and include the query string in public asset cache keys.
- Preserve filename case, serve `.sdp` as binary and return 404 for missing asset paths.

## Service worker (`tools/cache.mjs`)
- Maintains two caches: a versioned **shell** cache (`fest-shell-<version>` for `/index.html`, core `/assets/*`, `/plaza/*`, `/modes.webp`, `/viewmodel/*`) and an on-demand **asset** cache (`fest-assets-<version>` for diagnostics, `/environment/*`, `/characters/*`, `/dances/*`) keyed by per-file content revisions (`?rev=<sha256>`).
- Never precaches map or character assets on install. On activate, unchanged warmed assets carry forward across releases while older caches are removed. Bypasses `/api/*`.
- Prefers network for navigations with cached shell offline fallback, and activates without forcefully reloading open match tabs.

## Check a deployment
1. Set `origin=https://your-game-host` and check headers on `/`, `/index.html`, `/version.json`, `/sw` and `/sw.js` (`Cache-Control: no-cache, must-revalidate`).
2. Fetch `/version.json` and extract hashed `/assets/*.js` and `/assets/*.css` from HTML; verify both return `Cache-Control: public, max-age=31536000, immutable` and the live build ID matches the released build.
3. Mobile smoke test (caching enabled): open build A, change a preference, start a solo match and background the tab. Deploy build B, foreground the tab, confirm the match continues, return to the lobby, tap **Refresh site**, and confirm the prompt clears and the preference survives. Repeat on a backgrounded title screen and verify **Game updated** appears once when launching fresh on build B.
