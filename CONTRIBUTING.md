# Development

Read AGENTS.md and the architecture notes. Reproduce defects in focused tests
and run `npm run verify` before delivery.

## Adding content

Run `npm run generate -- weapon arc-rifle` for a typed draft, a validation
test and registration notes under packages/content/weapon/arc-rifle. The
generator also accepts character, ability, enemy, item, mode and map. It
refuses to overwrite an existing folder. Drafts are discovered by npm test.
Registration is explicit so experimental content stays out of live matches.

- Add the weapon profile in packages/simulation/weapons.ts. This defines the
  Weapon type, firing model, motion, sound and muzzle flash. Update the ladder,
  loadouts, artwork and economy as appropriate. The feedback suite fires every
  registered weapon on both supported maps.
- Edit shot rendering in packages/rendering/lighting.ts and impacts.ts. Tile
  keys come from the map builders. Audio synthesis lives in packages/audio/gunfire.ts.
- For maps, read docs/skills/map-making-guide.md. Capture and agree on geometry
  before changing it. Register a permanent ID, scene, collision, navigation
  and test views. Keep plans, decisions and review notes under docs/maps.
- Put wire events in packages/simulation/types.ts. Test the local event and
  its serialized frame. Apply rewards only through their owning service.

## Solo practice

Run `npm run dev`, open `/?debug` and start a solo match. The panel tracks
frame time, draw calls, triangles, geometry and texture counts, simulation
ticks, actors, projectiles and marks. Practice skips match rewards.

| Key | Action |
| --- | --- |
| F2 | Toggle the panel |
| F3 | Toggle static wall outlines |
| F4 | Cycle through pause, quarter speed, fourfold speed and normal |
| F6 | Pause and step one simulation tick |
| F7 | Cycle weapons |
| F8 | Add 5,000 points |
| F9 | Fill burst and reset skill cooldown |
