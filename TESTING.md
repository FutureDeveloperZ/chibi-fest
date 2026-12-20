# Verification

Use Node 26, npm ci and a Chromium executable. The runner defaults to
`/usr/bin/chromium`. Override it with `CHROMIUM_PATH` if necessary.

| Command | Coverage |
| --- | --- |
| npm test | Discover Node tests in tests and packages/content |
| npm run test:quick | Profiles, client controls, map IDs and weapon feedback |
| npm run test:maps | Compare plans, run station walks, breach routes, map and horde tests |
| npm run test:multiplayer | Loopback rooms, co-op revives and playback |
| node --import tsx tools/party-check.ts | With a build preview at port 5188, two real browser clients join a loopback room, down and revive a teammate, then verify room cleanup |
| npm run test:textures | Check full and half environment requests and map texture estimates using desktop and touch Chromium profiles |
| npm run test:visual | Fixed camera spawn, wall, flash and recovery in Chromium |
| npm run test:e2e | Lobby, solo practice and the visual suite |
| node tools/check.mjs --budget | Low phone-size draw-call and triangle limits at map spawns and stations |
| npm run test:stress | Deterministic four-player simulations and 5,000 decal contacts |
| npm run test:coverage | Node test coverage in the suite log |
| npm run lint | Simulation import policy, required assets and formatting of migrated modules |
| node tools/testing/cache.mjs | After a build, test a fresh Fast 4G menu, Coin Rush and graphics warnings, a foreground refresh dialog and one-texture cache migration in an isolated copy of dist |
| npm run test:all or npm run verify | Full Node, plan, format, boundary, type, browser and production build checks |

Run `npm run` to list focused commands. Filters in tools/test-all.mjs select
overlapping files. Full runs execute each Node file once. Individual test names
and failures appear in the TAP log under .cache/rewrite/reports. Each run writes
a JSON summary there. The Node counts exclude external subprocess checks.
The visual suite writes PNG captures to .cache/rewrite/views and saves a trace
on failure. A missing browser fails full verification. The runner uses temporary
browser profiles, starts loopback services and strips database credentials.
No live MongoDB or Discord account is involved.

Each subprocess has a 180 second timeout, configurable with TEST_TIMEOUT_MS.
SIM_BUDGET_MS controls the headless 900-tick budget. Stress results do not
measure mobile GPU performance. Visual checks measure luminance and decal counts.
They do not approve image baselines or verify every room.

After an approved map change, compare actual plans with the intended layout.
Run `node --import tsx tools/testing/plans.ts --write` to refresh the measured
snapshots and inspect the diff. Normal test runs never rewrite these files.

The character visual tests load Rapi's Red Flavor outfit and check that
custom emotes preserve lobby idle mesh visibility, including hidden props.

## Route and presentation checks

The runner discovers tests under tests and packages/content. The map suite
writes per-floor breach density SVGs and timing JSON under .cache/rewrite/routes.
With doors open it runs the enemy chase routine from each window to each spawn.
For survivors it checks reversible half-metre grid edges in six collision steps
each way and verifies station selection. Walking estimates use the starting
weapon and constant run speed. They exclude acceleration, combat, purchases and
time spent linking the teleporter. Booth distances start at teleporter arrival.

The browser suite compares decoded fixed views with the saved PNGs using a
mean absolute RGB error below 7. It measures reduced flash intensity and checks
that a second impact remains visible to the renderer. The lobby journey uses
a test-only time advance during idle play, then verifies the wipe, XP, history
and replay briefing, then opens and closes the HUD editor. The practice journey freezes, steps, cycles weapons and
returns to the lobby. Failure traces go under .cache/rewrite in the corresponding
views, lobby or practice folder. The full suite checks the production bundle
for accidental inclusion of the practice panel.

The weapon suite includes panel-corner bounds, competing faces at different
depths, expiry after a clock reset, and the camera-side flash position for
a wall 12 cm away. It also hides the wall to verify normal flash placement
resumes. Run these checks with `npm run test:weapons`.

Weapon tests inspect the PCM clips and replay a rocket launch and detonation
through the network encoder. The practice browser test decodes all seven
clips and renders the blast in a stereo OfflineAudioContext to check its
channel placement, peak and tail. For listening, open solo practice, cycle
weapons with F7 and fire down an open lane to separate launch from impact.

## Room tour and lighting

Run `npm run test:tour` for the extended 43-room sweep. The runner allows
ten minutes by default. Each map has a cameras.json under docs/maps with
four corner positions and a fifth overhead anchor per room. The map tests
check the names, distinct positions and floor collision. The tour renders
six 384 × 216 views per room, including a flash at the first position. It
writes PNGs and partial.json to .cache/rewrite/tour, replacing partial.json
with report.json on success. Confirm the final report before using a run.
Reviewed copies are indexed in [Nino Theater](docs/maps/nino-theater/tour.md)
and [Coin Rush](docs/maps/coin-rush/tour.md).

The regular visual suite checks floor intersections in the production shader,
the Sports Book diagonal camera and the visible contribution of a settled
bullet mark. It renders the identical frame with marks enabled and disabled
and counts pixels in a 160 × 160 centre crop whose absolute RGB differences
sum to more than 15. At least eight must change on each map.

## Character updates

Run `npm run characters:update -- --check` to list new IDs directly from
NKAS, or omit `--check` to download missing packs, convert portraits to WebP
and update the roster. The source is `https://nkas.einkk.moe/chibi/`, which
reads NKAS's manifest, names, packs and medium portraits (`mi_<id>_s.png`).
The importer crops those portraits to 256 × 256 WebP tiles. Python 3 with
Pillow is required. To use a trusted HTTPS root serving the older catalog
layout instead, run `npm run characters:update -- https://example.org/my-packs --check`
and remove `--check` to download.

The older catalog root must serve `battle-royale/data/catalog.json` as an
array of entries with id, name, rarity and portraitUrl (such as
/portraits/10.webp). Each entry needs `assets/nkas-chibi/<id>/<id>.sdp` in
SDP1 format and `battle-royale/public/portraits/<filename>.webp`. Existing
roster IDs are skipped even if their files have changed. Run
`node --test tests/character-update.test.mjs` to exercise isolated catalog and
NKAS imports against a local test server.

In the local development server, open `/?debug` and start a solo Zombies
match. Press **F10** while facing open floor to spawn a friendly survivor bot
with the Soline pistol. The practice panel shows its ammo. One practice bot
can be active at a time. The shortcut is available only in offline development
practice.
