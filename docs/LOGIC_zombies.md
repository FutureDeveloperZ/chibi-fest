# Zombies Gameplay Rules

Zombies is a 1–4 player wave-survival mode playable on Nino Theater (ID `1`) and Coin Rush (ID `2`). Core rules live in `packages/simulation/zombies.ts`, `packages/simulation/combat.ts`, `packages/simulation/horde.ts` and `packages/simulation/revive.ts`.

## Maps and identity
- The map catalog lives in `packages/simulation/maps.ts` (`zombieMaps`).
- Legacy map ID `0` (Airfield) is permanently retired: `createMatch` throws `RangeError` on invalid IDs, and `sanitizeProfile` in `packages/progression/index.ts` migrates saved ID `0` (or `5`) to Nino Theater (`1`).
- Coin Rush owns the lift transport (`packages/simulation/lift.ts` `liftPose`, shared with the renderer).
- Every unlockable door zone has a wall-buy costing ≤ 600 points within 10 m walking distance, enforced by `tests/maps-ammo.test.ts`.

## Round scaling and wave pacing
- **Zombie HP** (`zombieHealth` in `packages/simulation/zombies.ts`): `50 + 100 × round` through round 9, then `950 × 1.1^(round - 9)`, rounded once to the nearest integer at spawn. Squad size does not change HP.
- **Zombie pace**: Round 1 zombies always walk. Later spawns score `round × (6 + difficulty)` plus a seeded integer `0..35`: `≤ 35` walk (`1.4 m/s`), `36–70` run (`3.0 m/s`), `> 70` sprint (`4.6 m/s`). Normal difficulty (`2`) uses `×8`, so all zombies sprint from round 9. Slows reduce pace by 35%.
- **Wave pool & cap** (`activeLimit`, `waveSize`, `spawnTicks` in `packages/simulation/zombies.ts`): Active cap is `24 + 6 × (humans - 1)`. Wave pool is `floor(0.20 × cap × round)` for rounds 1–4, `cap` for rounds 5–9, and `floor(0.15 × cap × round)` from round 10+.
- **Spawn cadence**: First enemy spawns immediately; subsequent delays are `1.5 × 0.9^(round - 1)` seconds, rounded to the nearest 60 Hz tick with a 6-tick floor.
- **Horde behavior** (`packages/simulation/horde.ts`): Zombies target the standing survivor with the least pressure, queue at window approaches, and recycle if left > 32 m away for 48 ticks.

> STUBBORN_FACT: Keep the round spawn rhythm fixed and predictable (no adaptive AI director), and keep the horde omniscient — players plan loops and holds around classic CoD Zombies pacing.

## Shared barricades
On the final 2 m of a breach lane, two attackers can reserve opposite sides of the opening. Each tears a board every `1.55 s` in reach. Death frees its side and vaulting clears any unfinished swing. Survivors earn points for up to 6 repairs per round.

## Weapons, Pack-a-Punch and headshots
Conventional Zombies firearms sweep their range in the firing tick (`flight: 'instant'` in `packages/simulation/weapons.ts`); rockets and skill pulses retain projectile flight. Survivors start with Soline's handgun (`HG`, 12/36 ammo).

Pack-a-Punch (`packages/simulation/roster.ts` `damageMultiplier`) scales weapon damage by `2.2×`, `3.6×` and `5.5×` across tiers 1–3 (`5,000` / `15,000` / `30,000` points).

| Weapon | Body | Head | Round 10 body shots (base / tier 3) |
| --- | ---: | ---: | ---: |
| `HG` | 75 | 225 | 14 / 3 |
| `AR` | 100 | 300 | 11 / 2 |
| `SMG` | 65 | 195 | 17 / 3 |
| `MG` | 85 | 255 | 13 / 3 |
| `SG` (6 pellets) | 540 | 1080 | 2 / 1 |
| `SR` | 550 | 2200 | 2 / 1 |
| `RL` (direct) | 1100 | 1100 | 1 / 1 |

- The upper head zone begins at `1.25 m` above the actor's feet (`0.86 m` crouched), subtracting deck and jump elevation (`projectileDamage` in `packages/simulation/combat.ts`). Splash and melee do not trigger headshots. Headshots award `10` points on hit and `100` points on kill (vs `5`/`60` for body shots), tag the `hit` event with `head: true`, and trigger a distinct headshot reticle and confirmation chime.
- Purge marks gun shots at launch so direct and splash damage remain lethal even if the pickup expires mid-flight.
- Ability charge and support healing use the original base weapon scale (`weapons.ts` `damage`), not the Zombies damage multiplier.
- Every 16th kill drops the next bonus in the deterministic cycle (`ammo`, `double`, `purge`, `repair` in `packages/simulation/drops.ts`).

## Gun bash
Gun bash (`V` on desktop, D-pad down, or the movable `BASH` touch button) resolves in `bash` (`packages/simulation/combat.ts`) using `gunBash` from `packages/simulation/weapons.ts`:
- `1.8 m` forward cone (`minDot: 0.8`), deck tolerance `0.75 m`, requires line of sight (`sight`).
- Cancels any active reload, deals `150` damage (lethal during Purge), consumes no ammo and takes `0.65 s` recovery even on miss.
- Surviving targets are shoved back through `slide` (~1.6 m when off breach lanes) and staggered (`slow`, attack reset). Awards `10` points on hit and `130` points on kill (doubled during Double Points).

## Movement, melee and co-op revives
- Survivors share the same exponential acceleration, braking and reversal curves (`packages/simulation/mobility.ts` `movement`) across solo, authority and client prediction.
- Rocket launchers (`RL`) use heavy carry speed (`weapons.RL.move` = `0.78`), reduced sprint (`heavyBrace.sprintScale` in `packages/simulation/weapons.ts`), and brace on fire (`heavyBrace.speedScale` = `0.25` while `cooldown > heavyBrace.minCooldown`, cancelling sprint during recoil recovery in `packages/simulation/mobility.ts`).
- Zombies telegraph melee strikes with a 12-tick windup and check reach and cover before dealing damage.
- **Co-op downed & revive** (`packages/simulation/revive.ts`): Lethal damage with `humans > 1` puts a survivor into a 30-second last stand at `1 HP` (perks cleared, 20% crawl speed, equipped weapon still fires). A standing teammate within `1.5 m` holds Interact for `240` ticks (`120` ticks with Quick Revive), unable to fire during the hold. Completion restores `100 HP` and 2 s protection. Bleed-out counts as a death and respawns the survivor at the next round break. Squad wipe occurs as soon as every human is downed or dead. Solo Quick Revive self-revives once as before.

> STUBBORN_FACT: The horde ignores downed survivors (`available` in `packages/simulation/horde.ts`) so zombies move on to whoever is still standing.
