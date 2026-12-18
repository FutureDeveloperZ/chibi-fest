# Rewrite progress

## Implemented
- Retired Zombies map zero and migrated saves. Preserved both remaining
  map IDs, the shared Blender helper and Coin Rush transport.
- Added darker lighting, circuit flicker, brightness and reduced flashes,
  warm shot lighting, bounded surface marks and spatial sound.
- Centralized weapon definitions. Added typed starter content for seven kinds.
- Updated movement and prediction, camera easing, animation transitions,
  zombie strikes, stale network frame handling and machine ambience.
- Added solo practice controls, a performance overlay and a lazy HUD editor.
- Added project-wide verification, scoped suites, a CI workflow, match and
  practice browser journeys, fixed-image comparisons, maps and route checks.
- Added recorded weapon samples, separate rocket detonation audio and
  seeded two-axis shotgun pellet scatter.
- Fitted marks to exposed surfaces and clipped architectural flash lighting
  against walls and static intermediate floors. The probe uses shot height.
- Reviewed 258 fixed views across [Nino Theater](docs/maps/nino-theater/tour.md)
  and [Coin Rush](docs/maps/coin-rush/tour.md). Corrected a projection
  artifact affecting diagonal views without changing either layout.

## Validation limits
- Station walks cover paths with doors open. The projector booth uses the
  stage pad. Multi-match heat maps, all ledges, exhaustive fixture and mesh
  checks, and physical phone budgets still need validation.
- The generator creates isolated drafts. New content still requires explicit
  gameplay, presentation and asset registration.
- Decal edges are sampled at eight points. Narrow gaps between samples
  may still be missed. Static floor masks use 25 cm cells and the wall
  check uses 32 directions. These approximations apply to architecture.
  Moving lift cars and character lighting do not cast these shadows.
- The room sweep checks four eye-level views, a downward view and one flash.
  Settled bullet-hole visibility is checked at two fixed gates.
- No live service validation, remote CI run or human map sign-off was performed.

See [evidence](REWRITE_REPORT.md) and [migration plan](REWRITE_PLAN.md).
