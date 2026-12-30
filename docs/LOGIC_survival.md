# Rapture Survival Rules

1–4 player mode (solo or online co-op). Steer your survivor through the Ruined Mega-City while weapons fire on their own. Registered as `survival` in `rules` (`packages/simulation/types.ts`).

## Boundaries
- `createSurvival`, `stepSurvival` and `chooseUpgrade` (`packages/simulation/survival.ts`) own the whole run at a fixed 60 Hz for 1–4 `heroes`. Tuning lives in `packages/simulation/survival-data.ts`. `createMatch` rejects this mode.
- Online rooms (`Party` in `apps/server/room.ts`) support 2–4 player Survival co-op via `survival_start`, `survival_frame`, `survival_pick` and `survival_end` (`packages/networking/survival-protocol.ts`).
- `Survival` (`apps/client/features/survival/Survival.tsx`) runs the loop (or samples server frames online) and the HUD. `createSurvivalView` (`packages/engine/survival/view.ts`) only reads state.
- `createGaits` (`packages/engine/survival/horde.ts`) keeps one clip clock per rapture. Walks advance by elapsed time and pace, attacks and dashes start on their first frame, and clips crossfade. Bodies and shadows follow the same wall rule as the simulation (`slide`).
- Online, `SurvivalPlayback` (`packages/networking/survival-protocol.ts`) draws survivors and raptures 67 to 100 ms behind the newest frame, with rapture velocity taken from the two frames around that moment. A move of more than 2 m between frames snaps. Health, attacks, events and the HUD use the newest frame.

## Run
- `survivalRules` sets the standard clock: ten minutes, Black Smith at 5:00 (`midBossAt`), Chatterbox at 8:00 (`bossAt`), an elite at 2:00, 3:30, 5:00, 6:30, 7:30 and 9:00, and a horde every 45 seconds.
- In standard mode (`Ruined Mega-City`, `endless: false`), the run is won at ten minutes once neither boss stands. After that the clock shows a prompt to finish whoever is left.
- In Endless mode (`Ruined Mega-City · Endless`, `endless: true`, solo or co-op), the clock counts up with no 10-minute extraction cutoff: elites return every `endlessEliteEvery` (`75 s`) past 10:00 and a boss arrives at every multiple of `endlessBossEvery` (`240 s`, so first at 4:00) if none is alive. Endless bosses alternate, starting with Black Smith, and gain HP after 8:00.
- In solo, zero HP loses the run and level-ups hold the clock. In co-op (2–4 players), zero HP downs a survivor until a living teammate stands within `reviveRadius` (`2.4 m`) for `reviveSeconds` (`2.5 s`) to revive them at 50% HP; the run is lost only when every survivor is downed. Squad XP is shared and co-op level-ups queue per-player 3-card choices without pausing teammates.
- Each run records one result when it ends. Leaving early records nothing.
- Career XP is 40, plus one per ten kills up to 120, plus 80 for a win (or up to 120 time bonus in Endless) (`survivalResult`).

## Raptures
| Kind | Model | HP | Speed (m/s) | Behaviour |
| --- | --- | ---: | ---: | --- |
| Strider | `mmg001` | 16 | 2.7 | Chases |
| Biter | `bmg001` | 10 | 3.9 | Chases fast, from 0:45 |
| Crawler | `mmg004` | 34 | 2.1 | Chases and shoots, from 1:45 |
| Flyer | `mma001` | 22 | 3.3 | Hovers and flies around buildings, from 3:00 |
| Elite | `mcg001` | 460 | 2.1 | Fires rings, drops 30 XP and a repair kit |
| Black Smith | `bbg003` | 4,800 | 2.35 | Mid-run boss with the same moves as Chatterbox |
| Chatterbox | `bbg002` | 7,000 | 2.5 | Final boss. Marks a dash lane or slam circle about a second ahead, and fires rings |

- HP grows with time (`addEnemy`) and scales with difficulty (`difficultyScale`). Bosses ignore the time factor in standard mode. `isBoss` and `bossName` (`packages/simulation/survival-data.ts`) own the boss kinds and their names.
- Raptures appear 25 to 31 m away, outside the camera, on ground that connects to the survivor. All of them, flyers included, move straight in the open and follow a shared travel field (`updateFlow`, `flowHeading`) around buildings. Anyone left 42 m behind moves to a new spawn point.

> STUBBORN_FACT: `maxEnemies` is 140 because a full horde of the heaviest small rapture must stay inside the phone triangle budget.

## Weapons
- The primary follows the character's weapon class through `fireOf`. Blade characters (`c222`, `c225`, `c472`) swing an arc and throw a wave every third swing. The class table was written by hand from NIKKE knowledge, not extracted. Characters missing from it use an assault rifle.
- Secondaries are Glass Slippers, EMP Shockwave, Thunder Call, Homing Missiles and Barrier Aura. Passives are Core Damage, Reload Speed, Max HP, Move Speed, Core Magnet and Self Repair.
- A run holds four weapons and four passives. A level offers three different cards from `upgradePool`, padded with a repair kit once little is left. Cards show the real change because `describe` (`apps/client/features/survival/upgrades.ts`) calls the same stat functions.
- Bullets, rockets, waves and enemy shots stop at solid walls. Missiles, lightning, slippers, the shockwave and the aura reach over them.

## Controls
Touch anywhere to place a movement stick, or use the configured movement keys, the arrow keys, or a gamepad stick or D-pad. Zoom the camera in or out (`survivalZoom`) with the mouse wheel, `+`/`-` (`0` resets), two-finger pinch, the right gamepad stick, or the HUD zoom buttons. Cards accept a tap, a click, keys 1 to 3 or gamepad focus. A 320 ms guard stops a moving thumb from choosing a card.
