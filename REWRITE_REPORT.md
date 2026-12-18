# First migration milestone

On Node 26.15.0, npm run test:all passed in 57.91 seconds. All 102 Node
tests passed with zero skips. The original 91 included map-specific tests
that were replaced or retired. Type checking, scoped formatting, dependency
checks, map snapshots, browser tests, production bundling and cache generation
also passed. Coverage instrumentation passed separately. CI has not run remotely.

Chromium loaded a profile with retired map ID 0 and 777 XP. It selected
Nino Theater, fired through the game controls, observed the ammunition count
drop, paused, returned to the lobby and loaded Coin Rush. XP stayed at 777.
Four-player simulation and isolated WebSocket tests ran locally.

| Fixed view | Before shot | Flash | After 0.5 s | Remaining marks |
| --- | ---: | ---: | ---: | ---: |
| [Nino Theater](docs/maps/nino-theater/specification.md) | 35.57 | 76.65 | 35.76 | 1 |
| [Coin Rush](docs/maps/coin-rush/specification.md) | 39.93 | 79.18 | 40.13 | 1 |

Values are average image luma on a 0–255 scale. Views use a 960 × 540 world
render without HUD or foreground weapon. The isolated stress test placed
5,000 marks against a test panel, retained 128 and confirmed eventual expiry.
The measured views do not establish whole-map visibility or mobile frame rates.

The current branch retains its prior development-only play controls and
untracked video. No live account or production database was used.
See REWRITE_PROGRESS.md for outstanding work.

## Second migration milestone

The global runner now covers 108 Node tests. A separate temporary workspace
also generated and tested a sample weapon through the command line. The
practice test froze a solo match, stepped one tick, changed weapons and
verified cleanup. The lobby test ran through a wipe, checked persisted XP
against the results screen and verified a single match record after Replay.

The two maps passed 244 spawn-to-station checks and 168 enemy chase checks
with doors open. [Nino Theater](docs/maps/nino-theater/specification.md) uses
its stage teleporter for two of the 24 destinations per player. [Coin Rush](docs/maps/coin-rush/specification.md)
has 37 destinations per player. See [testing](TESTING.md) for timing assumptions.

The reduced flash view had mean luma 41.98 in Nino Theater and 45.87 in
Coin Rush. The rise over the wall view was about 16% and 15% respectively
of the regular increase. Both retained two marks after the second shot.
The four reference views per map passed the decoded-image comparison.

Loading the HUD editor on demand split out editor and simulation modules.
The main minified JavaScript chunk fell from 1,340.43 to 1,329.36 kB.
Vite still flags large chunks and two dependency-level use-client directives.

The expanded lobby journey also opened Settings, loaded the HUD editor and
dismissed it. The separate Node coverage run reported 87.13% lines, 89.83%
branches and 87.62% functions for instrumented files. Browser code is outside
that measurement.

## Impact and muzzle placement

All 111 Node tests passed with zero skips. The full verification run passed
route checks, plan snapshots, formatting, types, lobby and practice journeys,
fixed views, bundling, production isolation and cache generation. Three new
regressions cover rotated stamps at panel corners, competing surfaces and
expiry, and close-range flash placement. No map geometry changed.

## Room sweep and impact visibility

The extended tour passed in 65.23 seconds. I inspected the six-view sheets
for all 10 [Nino Theater](docs/maps/nino-theater/tour.md) and 33
[Coin Rush](docs/maps/coin-rush/tour.md) rooms. The 258 views exposed an
eye-plane projection artifact in Sports Book. The diagonal camera regression
now passes with the same position and angle that reproduced the failure.

Both fixed gate shots had one cached mark and zero visible pixels before
the exposed-face correction. The final browser run measured 288 changed
pixels on the Nino power door and 400 on the Coin gate when toggling marks.
The production floor shader passed all eight crossing probes. Full local
verification passed 123 Node tests with no skips, both game journeys, the
visual suite, type and format checks, route and plan tests and production
build checks. The separate room sweep does not measure phone hardware.
