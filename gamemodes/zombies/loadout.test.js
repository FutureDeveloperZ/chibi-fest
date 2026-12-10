import assert from "node:assert/strict";
import test from "node:test";
import { loadMap, mapCatalog } from "./maps.js";
import { createSurvival } from "./survival.js";
import { doorBox, ENEMY_RADIUS } from "./bunker.js";
import { createNavigation } from "./navigation.js";

for (const spec of mapCatalog.slice(1)) {
	test(spec.name + " has a connected route from each breach to the upgrade bench", () => {
		const map = loadMap(spec.id);
		const target = { x: map.upgradeBench.x, y: 0, z: map.upgradeBench.z + 0.6 };
		const navigation = createNavigation(map);
		const blockers = [...map.walls, ...map.props];
		navigation.rebuild(target, blockers);
		for (const b of map.breaches) {
			const e = { x: b.x + b.nx, y: 0, z: b.z + b.nz };
			for (let i = 0; i < 2500 && Math.hypot(e.x - target.x, e.z - target.z) > 0.25; i++) {
				const next = navigation.target(e, target, blockers);
				assert.ok(next, b.id);
				const dx = next.x - e.x,
					dz = next.z - e.z,
					scale = Math.min(1, 0.06 / Math.max(0.001, Math.hypot(dx, dz)));
				map.moveOnFloor(e, dx * scale, dz * scale, blockers, ENEMY_RADIUS);
			}
			assert.ok(Math.hypot(e.x - target.x, e.z - target.z) <= 0.25, b.id);
		}
		for (const d of map.doors)
			assert.ok(doorBox(d).doorId && map.rooms.some((r) => r.id === d.id));
	});
}
test("swapping keeps each magazine and finish, and a third purchase replaces the active gun", () => {
	const map = loadMap("sump"),
		game = createSurvival({ map }),
		p = game.state.player;
	p.points = 20000;
	function buy(site, nx, nz) {
		Object.assign(p, { x: site.x + nx * 1.1, z: site.z + nz * 1.1, y: 0 });
		game.tick({ dx: 0, dz: 0, yaw: Math.atan2(-nx, -nz), pitch: 0, interact: true });
	}
	const rack = map.racks.find((r) => r.weapon === "c022_00");
	p.ammo = 7;
	buy(rack, rack.nx, rack.nz);
	assert.equal(p.weapon, rack.weapon);
	assert.equal(p.holstered.ammo, 7);
	buy(map.upgradeBench, 0, 1);
	assert.equal(p.upgraded, true);
	p.ammo = 8;
	game.swap();
	assert.equal(p.ammo, 7);
	assert.equal(p.upgraded, false);
	game.swap();
	assert.equal(p.ammo, 8);
	assert.equal(p.upgraded, true);
	const third = map.racks.find((r) => r.weapon === "c011_00");
	buy(third, third.nx, third.nz);
	assert.equal(p.weapon, third.weapon);
	assert.equal(p.upgraded, false);
	game.swap();
	assert.equal(p.weapon, "c010_00");
	assert.equal(p.ammo, 7);
});
