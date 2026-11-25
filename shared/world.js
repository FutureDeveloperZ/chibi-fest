// World-space dimensions are shared by the simulation and the renderer. X is east, Z is south.
export const WORLD_HALF = 90;

export const ROAD_X = [-53, 0, 54];
export const ROAD_Z = [-51, 1, 53];

export const DISTRICTS = [
	{ name: "Evacuation quarter", x: -34, z: -37 },
	{ name: "Freight ruins", x: 38, z: -37 },
	{ name: "Old quarter", x: -37, z: 34 },
	{ name: "Relay plaza", x: 31, z: 35 },
	{ name: "South harbor", x: 68, z: 78 },
];

const structures = {
	wreck: [[-61,21,3,8,2.8],[-24,43,3,8,2.8],[57,-28,3,7,2.6],[-61,-38,3,7,2.6]],
	supply: [[-24,-30,3.3,2,2.0],[-30,-68,4,2,1.4],[26,-46,4,2,1.7],[19,-19,3,2,1.9]],
	ruin: [
		[-75,-72,13,10,14],[-61,-74,7,13,18],[-34,-73,14,12,13],[-16,-72,12,12,22],
		[-73,-39,13,10,12],[-34,-35,12,9,19],[-34,-19,10,8,11],
		[-72,-8,11,4,8],[-38,-9,8,4,11],[-14,-11,9,7,16],
		[13,-12,5,6,10],[66,-76,12,9,15],[74,-48,13,6,17],
		[16,12,7,5,9],[37,13,12,6,18],[-35,9,8,5,10],[-15,30,8,6,13],
		[69,35,8,8,16],[20,64,10,7,12],[33,79,13,7,17],[77,80,10,7,10],
	],
	tree: [[-9,18,1,1,5],[-28,26,1,1,5],[-10,45,1,1,6],[46,26,1,1,5],[60,28,1,1,5],
		[-64,11,1,1,5],[-62,57,1,1,6],[-10,-57,1,1,5],[-39,-60,1,1,4],[-82,-27,1,1,5]],
	rubble: [[-24,-12,5,3,1.65],[-13,12,4.5,3,1.4],[44,-38,4,4,2.2],[-62,45,7,3,1.65],
		[-68,65,4,5,1.4],[45,33,4,5,1.8],[30,57,3,5,1.4],[-58,-21,4,5,1.7]],
	coach: [[-10,-24,3,10,3.1],[61,10,3,9,3.1],[-48,33,3,10,3.1]],
	bunker: [[-17,-39,7,9,4],[-76,-16,10,8,4],[34,66,9,8,4],[75,70,10,10,5]],
	sandbag: [
		[-72,-64,15,1.5,1.15],[-42,-63,10,1.5,1.15],[-23,-58,12,1.5,1.15],
		[-44,-31,1.5,12,1.15],[-32,-12,15,1.5,1.15],[-66,-25,1.5,8,1.15],
		[-16,-27,7,1.5,1.15],[44,64,1.5,9,1.15],
	],
	container: [
		[15,-74,11,4,4],[15,-68,11,4,3.6],[35,-73,4,11,4],[41,-73,4,11,3.6],
		[73,-63,11,4,4],[70,-37,4,11,3.6],[78,-35,4,11,4],
		[13,-34,4,11,3.6],[19,-33,4,11,4],[33,-28,11,4,4],[44,-17,4,10,3.6],
		[24,-12,11,4,3.6],[80,-15,7,3,3],
	],
	crane: [[33,-42,5,5,9],[66,-18,5,5,8.5]],
	block: [
		[-75,17,10,12,6],[-69,36,12,9,7],[-39,19,9,11,6],[-19,17,9,8,5],
		[-33,39,15,10,6.5],[-76,69,11,10,7.5],[-64,78,8,7,4],[-40,72,10,13,7],[-17,65,10,9,5],
		[69,17,11,8,5],[15,75,9,10,5],
	],
	relay: [[36,39,9,8,7],[64,68,7,8,5]],
	barrier: [
		[-16,36,6,1.3,1.4],[11,14,1.3,6,1.4],[31,16,6,1.3,1.4],[17,39,6,1.3,1.4],
		[-69,59,8,1.3,1.4],[62,-9,7,1.3,1.4],[-66,-9,7,1.3,1.4],[14,63,6,1.3,1.4],
	],
};

export const OBSTACLES = Object.entries(structures).flatMap(([kind, entries]) =>
	entries.map(([x, z, w, d, h]) => ({ kind, x, z, w, d, h })),
);

export function isBlocked(x, z, radius = 0.6) {
	if (Math.max(Math.abs(x), Math.abs(z)) + radius > WORLD_HALF) return true;
	return OBSTACLES.some(o =>
		Math.abs(x - o.x) < o.w / 2 + radius && Math.abs(z - o.z) < o.d / 2 + radius,
	);
}

export function carrierPosition(progress, route) {
	const t = Math.min(1, Math.max(0, progress));
	const along = (t * 2 - 1) * 82;
	const lateral = Math.sin(t * Math.PI) * route.bend;
	const dx = Math.sin(route.heading);
	const dz = Math.cos(route.heading);
	const slope = Math.cos(t * Math.PI) * route.bend * Math.PI / 164;
	return {
		x: along * dx + lateral * dz,
		y: 22,
		z: along * dz - lateral * dx,
		yaw: Math.atan2(dx + slope * dz, dz - slope * dx),
	};
}

export function coverDistance(p, dx, dz, dy, limit) {
	for (const box of OBSTACLES) {
		const nearX = box.x - box.w / 2 - p.x,
			farX = nearX + box.w;
		const nearZ = box.z - box.d / 2 - p.z,
			farZ = nearZ + box.d;
		if ((!dx && (nearX > 0 || farX < 0)) || (!dz && (nearZ > 0 || farZ < 0)))
			continue;
		const fromX = dx ? Math.min(nearX / dx, farX / dx) : -Infinity;
		const toX = dx ? Math.max(nearX / dx, farX / dx) : Infinity;
		const fromZ = dz ? Math.min(nearZ / dz, farZ / dz) : -Infinity;
		const toZ = dz ? Math.max(nearZ / dz, farZ / dz) : Infinity;
		const bottom = -p.y,
			top = bottom + box.h;
		if (!dy && (top < 0 || bottom > 0)) continue;
		const fromY = dy ? Math.min(bottom / dy, top / dy) : -Infinity;
		const toY = dy ? Math.max(bottom / dy, top / dy) : Infinity;
		const near = Math.max(0, fromX, fromZ, fromY);
		if (near <= Math.min(toX, toZ, toY)) limit = Math.min(limit, near);
	}
	return limit;
}

