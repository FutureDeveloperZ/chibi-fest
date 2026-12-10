export const WIDTH = 24;
export const DEPTH = 16;
export const FLOOR_HEIGHT = 3.8;
export const CEILING = 7.4;
export const BOARDS = 4;
export const START = { x: 6.5, y: 0, z: 6.2, yaw: 2.28 };
export const PLAYER_RADIUS = 0.34;
export const ENEMY_RADIUS = 0.37;

export const stairs = [
	{
		id: "west_stairs",
		x0: 2.5,
		x1: 9.5,
		z0: 13.1,
		z1: 15.7,
		riseDir: 1, // rises as x increases
	},
	{
		id: "east_stairs",
		x0: 14.5,
		x1: 21.5,
		z0: 13.1,
		z1: 15.7,
		riseDir: -1, // rises as x decreases
	},
];

export const rooms = [
	{ id: "start", name: "Starting Room", x: 0, z: 0, width: 13, depth: 16, floor: 0 },
	{ id: "help", name: "Help Room", x: 13, z: 0, width: 11, depth: 16, floor: 0 },
	{ id: "upstairs", name: "Upstairs", x: 0, z: 0, width: 24, depth: 16, floor: 1 },
];

export const doors = [
	{
		id: "help",
		name: 'Open "HELP" Door',
		x: 13,
		y: 0,
		z: 7.5,
		axis: "z",
		cost: 1000,
		unlocks: ["help"],
		kind: "door",
	},
	{
		id: "west_stairs",
		name: "Clear Stair Debris",
		x: 4.3,
		y: 1.0,
		z: 14.4,
		axis: "z",
		cost: 1000,
		unlocks: ["upstairs"],
		kind: "debris",
	},
	{
		id: "east_stairs",
		name: "Clear Help Stairs",
		x: 19.7,
		y: 1.0,
		z: 14.4,
		axis: "z",
		cost: 1000,
		unlocks: ["upstairs", "help"],
		kind: "debris",
	},
];

export const breaches = [
	{ id: "start_north_w", room: "start", x: 4.2, y: 0, z: 0, axis: "x", nx: 0, nz: 1 },
	{ id: "start_north_e", room: "start", x: 9.2, y: 0, z: 0, axis: "x", nx: 0, nz: 1 },
	{ id: "start_west", room: "start", x: 0, y: 0, z: 6.5, axis: "z", nx: 1, nz: 0 },
	{ id: "help_north", room: "help", x: 18.5, y: 0, z: 0, axis: "x", nx: 0, nz: 1 },
	{ id: "help_east", room: "help", x: 24, y: 0, z: 6.5, axis: "z", nx: -1, nz: 0 },
	{
		id: "upstairs_north",
		room: "upstairs",
		x: 12,
		y: FLOOR_HEIGHT,
		z: 0,
		axis: "x",
		nx: 0,
		nz: 1,
	},
	{
		id: "upstairs_east",
		room: "upstairs",
		x: 24,
		y: FLOOR_HEIGHT,
		z: 6.5,
		axis: "z",
		nx: -1,
		nz: 0,
	},
];

export const racks = [
	// Starting Room wall buys (iconic Kar98k / M1A1 spots)
	{ weapon: "c010_00", x: 0.27, y: 0, z: 10.6, yaw: Math.PI / 2, cost: 500 },
	{ weapon: "c022_00", x: 12.73, y: 0, z: 3.6, yaw: -Math.PI / 2, cost: 600 },
	// Help Room wall buys (Shotgun & AR)
	{ weapon: "c011_00", x: 15.2, y: 0, z: 0.27, yaw: 0, cost: 850 },
	{ weapon: "c072_00", x: 23.73, y: 0, z: 10.6, yaw: -Math.PI / 2, cost: 1400 },
	// Upstairs Sniper Cabinet
	{ weapon: "c020_00", x: 5.5, y: FLOOR_HEIGHT, z: 0.27, yaw: 0, cost: 1500 },
];

export const upgradeBench = { x: 18.5, y: FLOOR_HEIGHT, z: 1.5, cost: 3200 };

export function floorHeightAt(x, z, currentY = 0) {
	for (const stair of stairs) {
		if (x >= stair.x0 && x <= stair.x1 && z >= stair.z0 && z <= stair.z1) {
			const t =
				stair.riseDir > 0
					? (x - stair.x0) / (stair.x1 - stair.x0)
					: (stair.x1 - x) / (stair.x1 - stair.x0);
			return Math.max(0, Math.min(FLOOR_HEIGHT, t * FLOOR_HEIGHT));
		}
	}
	return currentY >= FLOOR_HEIGHT * 0.5 ? FLOOR_HEIGHT : 0;
}

export const roomAt = (x, z, y = 0) => {
	if (y >= FLOOR_HEIGHT * 0.5) return "upstairs";
	return x < 13 ? "start" : "help";
};

export const withinBunker = (x, z) => x > 0.2 && x < WIDTH - 0.2 && z > 0.2 && z < DEPTH - 0.2;

export function box(x, z, width, depth, top, bottom = 0, kind = "concrete") {
	return { x, z, width, depth, bottom, top, kind };
}

function wallBox(axis, at, start, end, top, bottom = 0) {
	const center = (start + end) / 2;
	return axis === "x"
		? box(center, at, end - start, 0.48, top, bottom)
		: box(at, center, 0.48, end - start, top, bottom);
}

const halfOpening = 1.14;
function wall(axis, at, end, openings, floorY = 0, wallTop = FLOOR_HEIGHT) {
	const parts = [];
	let start = 0;
	for (const { at: center, window } of openings) {
		if (center - halfOpening > start)
			parts.push(wallBox(axis, at, start, center - halfOpening, wallTop, floorY));
		if (window)
			parts.push(
				wallBox(axis, at, center - halfOpening, center + halfOpening, floorY + 0.78, floorY),
				wallBox(axis, at, center - halfOpening, center + halfOpening, wallTop, floorY + 2.66),
			);
		else
			parts.push(
				wallBox(axis, at, center - halfOpening, center + halfOpening, wallTop, floorY + 2.95),
			);
		start = center + halfOpening;
	}
	if (end > start) parts.push(wallBox(axis, at, start, end, wallTop, floorY));
	return parts;
}

export const walls = [
	// Ground floor perimeter (y: 0 -> 3.8)
	...wall("x", 0, WIDTH, [
		{ at: 4.2, window: true },
		{ at: 9.2, window: true },
		{ at: 18.5, window: true },
	]),
	...wall("x", DEPTH, WIDTH, []),
	...wall("z", 0, DEPTH, [{ at: 6.5, window: true }]),
	...wall("z", WIDTH, DEPTH, [{ at: 6.5, window: true }]),

	// Ground floor dividing wall with iconic "HELP" Door
	...wall("z", 13, DEPTH, [{ at: 7.5 }]),

	// Ground floor stairwell walls (prevents walking under stairs)
	box(6.2, 13.0, 7.4, 0.34, FLOOR_HEIGHT, 0, "concrete"),
	box(9.8, 14.4, 0.34, 2.8, FLOOR_HEIGHT - 0.15, 0, "concrete"),
	box(17.8, 13.0, 7.4, 0.34, FLOOR_HEIGHT, 0, "concrete"),
	box(14.2, 14.4, 0.34, 2.8, FLOOR_HEIGHT - 0.15, 0, "concrete"),

	// Upstairs perimeter (y: 3.8 -> 7.4)
	...wall("x", 0, WIDTH, [{ at: 12, window: true }], FLOOR_HEIGHT, CEILING),
	...wall("x", DEPTH, WIDTH, [], FLOOR_HEIGHT, CEILING),
	...wall("z", 0, DEPTH, [], FLOOR_HEIGHT, CEILING),
	...wall("z", WIDTH, DEPTH, [{ at: 6.5, window: true }], FLOOR_HEIGHT, CEILING),

	// Upstairs stairwell guardrails (prevents falling off into stairwells)
	box(5.85, 13.0, 7.3, 0.24, FLOOR_HEIGHT + 1.15, FLOOR_HEIGHT, "wood"),
	box(2.2, 14.4, 0.24, 2.8, FLOOR_HEIGHT + 1.15, FLOOR_HEIGHT, "wood"),
	box(18.15, 13.0, 7.3, 0.24, FLOOR_HEIGHT + 1.15, FLOOR_HEIGHT, "wood"),
	box(21.8, 14.4, 0.24, 2.8, FLOOR_HEIGHT + 1.15, FLOOR_HEIGHT, "wood"),
];

export const props = [
	// Starting Room pillar, sandbags & crates
	box(6.5, 9.2, 0.72, 0.72, FLOOR_HEIGHT, 0, "concrete"),
	box(3.2, 9.8, 1.8, 0.95, 0.92, 0, "crate"),
	box(9.8, 10.2, 1.5, 1.1, 0.88, 0, "crate"),

	// Help Room radio console, ammo crates & pillar
	box(18.5, 4.5, 0.72, 0.72, FLOOR_HEIGHT, 0, "concrete"),
	box(16.2, 10.2, 2.1, 1.0, 1.02, 0, "metal"),
	box(21.4, 3.2, 1.4, 1.4, 0.95, 0, "crate"),

	// Upstairs Pack-a-Punch base, sniper sandbags & support beams
	box(18.5, 1.0, 2.6, 1.0, FLOOR_HEIGHT + 1.35, FLOOR_HEIGHT, "metal"),
	box(7.8, 6.8, 0.72, 0.72, CEILING, FLOOR_HEIGHT, "concrete"),
	box(16.2, 6.8, 0.72, 0.72, CEILING, FLOOR_HEIGHT, "concrete"),
	box(2.8, 3.4, 1.9, 1.1, FLOOR_HEIGHT + 0.96, FLOOR_HEIGHT, "crate"),
	box(12.0, 9.6, 2.2, 1.05, FLOOR_HEIGHT + 0.92, FLOOR_HEIGHT, "crate"),
];

export function doorBox(door) {
	if (door.kind === "debris") {
		return {
			...box(door.x, door.z, 1.05, 2.45, door.y + 2.3, door.y - 0.8, "crate"),
			doorId: door.id,
		};
	}
	return {
		...wallBox(
			door.axis,
			door.axis === "x" ? door.z : door.x,
			(door.axis === "x" ? door.x : door.z) - halfOpening,
			(door.axis === "x" ? door.x : door.z) + halfOpening,
			door.y + 2.95,
			door.y,
		),
		doorId: door.id,
	};
}

export function boardBox(breach, index) {
	const y = breach.y + [0.98, 1.24, 1.84, 2.12][index];
	return box(
		breach.x,
		breach.z,
		breach.axis === "x" ? 2.46 : 0.15,
		breach.axis === "z" ? 2.46 : 0.15,
		y + 0.08,
		y - 0.08,
		"wood",
	);
}

export function insideBox(x, z, part, margin = 0) {
	return (
		Math.abs(x - part.x) < part.width / 2 + margin &&
		Math.abs(z - part.z) < part.depth / 2 + margin
	);
}

export function crossesFloor(x, z, part, radius, y = 0) {
	return part.bottom < y + 1.85 && part.top > y + 0.18 && insideBox(x, z, part, radius);
}

export function moveOnFloor(actor, dx, dz, blockers, radius) {
	const curY = actor.y ?? 0;
	const tryAxis = (nx, nz) => {
		if (!withinBunker(nx, nz)) return null;
		const ny = floorHeightAt(nx, nz, curY);
		if (Math.abs(ny - curY) > 0.65) return null;
		if (blockers.some((part) => crossesFloor(nx, nz, part, radius, ny))) return null;
		return ny;
	};
	const nyX = tryAxis(actor.x + dx, actor.z);
	if (nyX !== null) {
		actor.x += dx;
		actor.y = nyX;
	}
	const nyZ = tryAxis(actor.x, actor.z + dz);
	if (nyZ !== null) {
		actor.z += dz;
		actor.y = nyZ;
	}
}

// Slab intersection. The direction may be a unit ray or a segment delta.
export function rayBox(origin, direction, part, maxDistance, margin = 0) {
	let near = 0;
	let far = maxDistance;
	for (const [axis, min, max] of [
		["x", part.x - part.width / 2 - margin, part.x + part.width / 2 + margin],
		["y", part.bottom, part.top],
		["z", part.z - part.depth / 2 - margin, part.z + part.depth / 2 + margin],
	]) {
		const start = origin[axis];
		const delta = direction[axis];
		if (Math.abs(delta) < 1e-8) {
			if (start < min || start > max) return Infinity;
			continue;
		}
		const a = (min - start) / delta;
		const b = (max - start) / delta;
		near = Math.max(near, Math.min(a, b));
		far = Math.min(far, Math.max(a, b));
		if (near > far) return Infinity;
	}
	return near;
}
