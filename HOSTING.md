# Private local setup
Use Node 26.14 and npm. Change directory to the chibi-fest-reborn worktree and run `npm ci`. The asset copies are part of this branch. No connection to the supplied source is needed.

- `npm run dev -- --host 127.0.0.1` runs the hot-reload client.
- `npm test` exercises the simulation and temporary loopback rooms.
- `npm run build` type-checks, bundles the app into dist and generates the production service worker.
- `npm run preview -- --host 127.0.0.1 --port 5188` serves the built client at http://127.0.0.1:5188. Keep this origin for the same local saves. No backend is necessary.
- With preview running and Chromium installed, `node tools/check.mjs local` captures desktop and mobile layouts, warms the selected map, disconnects the browser, runs gameplay and tests replay and reload. `node --import tsx tools/party-check.ts` starts its own temporary service on port 8787 and opens two isolated browser contexts. Leave that port free.
- For manual party testing run `npm run server` separately, open two browser contexts and create and join a private room through Social. The default service is loopback only. See [multiplayer](MULTIPLAYER.md).

## Static host contract
The Docker image serves `dist` through the Node server on port 3101. Deploy
the entire build together at the HTTPS origin root. The build reads
`BUILD_COMMIT` or the host's commit variable, including Coolify's
`SOURCE_COMMIT`. If the Docker builder omits it, the Node server can fill it
from the deployment environment when it serves `version.json`. The profiler
accepts that runtime commit only when the response matches the running build ID.

The server sends `no-cache, must-revalidate` for HTML, `version.json`, the
canonical `/sw` worker, the compatibility route `/sw.js`, and public files.
Serve both worker URLs as JavaScript on a static host. Vite's content-hashed files under `/assets/` receive
`public, max-age=31536000, immutable`. Public assets use `?v=<buildId>`.
On a static host, configure the same headers and serve missing asset paths as
404s. Keep SDP files binary and preserve filename case.

The origin sends CDN no-store headers on HTML, `/version.json`, `/sw` and
`/sw.js`. The extensionless worker URL also avoids Cloudflare's default
extension-based cache eligibility. If the zone has an overriding Cache Rule,
set Cache eligibility to **Bypass cache** and Browser TTL to **Respect existing
headers** for those routes on `br.wolfies.org`. Purge previously cached HTML,
version, and worker responses once after changing the rule. Include the query
string in public asset cache keys.
Keep previous hashed bundles available during rolling deployments if the host
supports this, so open tabs can finish lazy imports.

The worker preloads the menu shell and caches large map and character assets
as they are used. It prefers the network for navigation and falls back to the
cached shell offline. A replacement worker activates without reloading open
tabs, copies warmed assets with unchanged content, and removes older game
caches. Visit a map online with the intended roster before using it offline.

### Check a deployment

1. Set `origin=https://your-game-host`. Run
   `curl -fsSI "$origin/"`, `curl -fsSI "$origin/index.html"`,
   `curl -fsSI "$origin/version.json"`, `curl -fsSI "$origin/sw"` and
   `curl -fsSI "$origin/sw.js"`. Each should report `Cache-Control: no-cache, must-revalidate`.
2. Run `curl -fsS "$origin/version.json"` and
   `curl -fsS "$origin/" | grep -oE '/assets/[^"]+\.(js|css)'`.
   Run `curl -fsSI "$origin/assets/<filename>"` with a JS or CSS filename
   from the HTML. Expect `Cache-Control: public, max-age=31536000, immutable`.
3. On a phone, open build A and change a preference. Start a solo match and
   background the tab. Deploy build B and confirm its version differs using
   curl. Bring the tab back. The match should still be open. Return to the
   lobby, tap **Refresh site**, and confirm the preference survived and the prompt
   cleared. Repeat with a backgrounded title screen to check that the prompt
   appears there on return. Then reopen with an installation that has seen
   build A and verify **Game updated** appears once if the first page already
   runs build B. Keep browser caching enabled throughout.
4. For the first deployment from the legacy cache-first worker, an existing
   installation can show the old shell on its first navigation while the
   replacement installs. Reopen the game once the new worker is active.
   Subsequent online navigations use the latest HTML.
