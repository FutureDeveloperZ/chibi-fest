# Private local setup
Use Node 26.14 and npm. Change directory to the chibi-fest-reborn worktree and run `npm ci`. The asset copies are part of this branch. No connection to the supplied source is needed.

- `npm run dev -- --host 127.0.0.1` runs the hot-reload client.
- `npm test` exercises the simulation and temporary loopback rooms.
- `npm run build` type-checks, bundles the app into dist and generates the production service worker.
- `npm run preview -- --host 127.0.0.1 --port 5188` serves the built client at http://127.0.0.1:5188. Keep this origin for the same local saves. No backend is necessary.
- With preview running and Chromium installed, `node tools/check.mjs local` captures desktop and mobile layouts, disconnects the browser, runs gameplay and tests replay and reload. `node --import tsx tools/party-check.ts` starts its own temporary service on port 8787 and opens two isolated browser contexts. Leave that port free.
- For manual party testing run `npm run server` separately, open two browser contexts and create and join a private room through Social. The default service is loopback only. See [multiplayer](MULTIPLAYER.md).

## Static host contract
Use an isolated origin with HTTPS or localhost. Serve dist at the origin root. Return the real files for /assets, /environment, /characters and /plaza. Serve sw.js as JavaScript with revalidation, and allow immutable caching for hashed bundles only. Serve SDP as binary. Retain the filenames and case. Do not use a blanket HTML fallback for asset paths. Rebuild the worker after changing any bundled files.

On first production visit let the service worker finish installing. It stores the app, default team packs and common scenery. Other outfits download when selected, then work offline within browser storage quotas. Site-data deletion clears saves and cache. Preview is for local validation only. No publication is configured or authorized.
