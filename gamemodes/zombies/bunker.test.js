import assert from "node:assert/strict";
import test from "node:test";
import {
	ENEMY_RADIUS,
	FLOOR_HEIGHT,
	PLAYER_RADIUS,
	doors,
	doorBox,
	moveOnFloor,
	props,
	walls,
} from "./bunker.js";
import { createNavigation } from "./navigation.js";

test('opening the "HELP" door allows walking from Starting Room into Help Room', () => {
	const actor = { x: 12.2, y: 0, z: 7.5 };
	const sealed = [...walls, ...props, ...doors.map(doorBox)];
	for (let step = 0; step < 30; step++)
		moveOnFloor(actor, 0.06, 0, sealed, PLAYER_RADIUS);
	assert.ok(actor.x < 13);

	const opened = [...walls, ...props, ...doors.slice(1).map(doorBox)];
	for (let step = 0; step < 30; step++)
		moveOnFloor(actor, 0.06, 0, opened, PLAYER_RADIUS);
	assert.ok(actor.x > 13.5);
});

test("clearing West Stair debris lets the player climb smoothly to Upstairs", () => {
	const actor = { x: 2.0, y: 0, z: 14.4 };
	const opened = [
		...walls,
		...props,
		...doors.filter((d) => d.id !== "west_stairs").map(doorBox),
	];
	for (let step = 0; step < 160; step++)
		moveOnFloor(actor, 0.06, 0, opened, PLAYER_RADIUS);
	assert.ok(actor.x > 10.0, `expected x > 10, got ${actor.x}`);
	assert.equal(actor.y, FLOOR_HEIGHT);
});

test("corrupted Nikkes climb the stairs from Starting Room to hunt the player Upstairs", () => {
	const navigation = createNavigation();
	const player = { x: 12.0, y: FLOOR_HEIGHT, z: 4.0 };
	const enemy = { x: 5.5, y: 0, z: 4.5 };
	// Only West Stairs cleared; HELP door & East Stairs still sealed
	const blockers = [
		...walls,
		...props,
		...doors.filter((d) => d.id !== "west_stairs").map(doorBox),
	];
	navigation.rebuild(player, blockers);
	for (
		let step = 0;
		step < 1800 &&
		Math.hypot(player.x - enemy.x, player.z - enemy.z, player.y - enemy.y) > 0.35;
		step++
	) {
		const target = navigation.target(enemy, player, blockers);
		assert.ok(target, `enemy lost route at step ${step}: ${JSON.stringify(enemy)}`);
		const dx = target.x - enemy.x;
		const dz = target.z - enemy.z;
		const scale = Math.min(1, 0.045 / Math.max(0.001, Math.hypot(dx, dz)));
		moveOnFloor(enemy, dx * scale, dz * scale, blockers, ENEMY_RADIUS);
	}
	assert.ok(
		Math.hypot(player.x - enemy.x, player.z - enemy.z, player.y - enemy.y) <= 0.35,
		`enemy did not reach upstairs player: ${JSON.stringify(enemy)}`,
	);
});
