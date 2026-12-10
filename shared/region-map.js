import { getMapEdits, inPolygon } from "./map-edit-state.js";
import { CITY_ASSETS } from "./city-assets.js";

export let MAP_HALF = 360;
export function setMapHalf(value) {
	MAP_HALF = value;
}
export const REGIONS = [
	{
		id: "forest",
		name: "City Forest",
		x: -190,
		z: -185,
		color: "#68765a",
		description: "Overgrown evacuation blocks",
	},
	{
		id: "harbor",
		name: "Harbor",
		x: 190,
		z: -185,
		color: "#8b8e83",
		description: "Cargo quay and carrier wreck",
	},
	{
		id: "crystal",
		name: "Crystal City",
		x: -190,
		z: 190,
		color: "#53667a",
		description: "Crystal growths and shattered streets",
	},
	{
		id: "ark",
		name: "Ark City",
		x: 190,
		z: 190,
		color: "#89877e",
		description: "Dense city blocks and Arkbuster plaza",
	},
];
function curve(points, width = 13) {
	const out = [];
	for (let i = 0; i < points.length - 1; i++) {
		const a = points[Math.max(0, i - 1)],
			b = points[i],
			c = points[i + 1],
			d = points[Math.min(points.length - 1, i + 2)];
		for (let k = 0; k < 12; k++) {
			const t = k / 12,
				t2 = t * t,
				t3 = t2 * t;
			out.push(
				[0, 1].map(
					(n) =>
						0.5 *
						(2 * b[n] +
							(-a[n] + c[n]) * t +
							(2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t2 +
							(-a[n] + 3 * b[n] - 3 * c[n] + d[n]) * t3),
				),
			);
		}
	}
	out.push(points.at(-1));
	return { points: out, width };
}
export const MAP_ROADS = [
	curve(
		[
			[-520, -55],
			[-310, -35],
			[-150, -45],
			[-20, 5],
			[140, -25],
			[310, 10],
			[520, 30],
		],
		16,
	),
	curve(
		[
			[-35, 520],
			[-35, 290],
			[-20, 150],
			[-20, 5],
			[25, -150],
			[20, -310],
			[0, -520],
		],
		16,
	),
	curve(
		[
			[-330, -330],
			[-245, -300],
			[-150, -285],
			[-70, -300],
		],
		10,
	),
	curve(
		[
			[-310, -120],
			[-240, -140],
			[-140, -120],
			[-65, -105],
		],
		10,
	),
	curve(
		[
			[-130, -340],
			[-145, -250],
			[-125, -160],
			[-95, -65],
		],
		10,
	),
	curve(
		[
			[-340, 160],
			[-250, 140],
			[-170, 180],
			[-85, 150],
			[-35, 90],
		],
		11,
	),
	curve(
		[
			[-150, 350],
			[-180, 270],
			[-170, 180],
			[-130, 90],
			[-80, 45],
		],
		11,
	),
	curve(
		[
			[65, -65],
			[110, -115],
			[145, -180],
			[145, -280],
			[115, -355],
		],
		13,
	),
	...[75, 155, 235, 315].map((x) =>
		curve(
			[
				[x, 45],
				[x, 360],
			],
			11,
		),
	),
	...[75, 155, 235, 315].map((z) =>
		curve(
			[
				[45, z],
				[360, z],
			],
			11,
		),
	),
	...[-180, -260, -330].map((z) =>
		curve(
			[
				[130, z],
				[310, z],
			],
			13,
		),
	),
];
const roadBuckets = new Map();
for (const [roadIndex, road] of MAP_ROADS.entries())
	for (let i = 1; i < road.points.length; i++) {
		const a = road.points[i - 1],
			b = road.points[i];
		const segment = { a, b, width: road.width, id: "base-road-" + roadIndex };
		for (
			let x = Math.floor((Math.min(a[0], b[0]) - 45) / 32);
			x <= Math.floor((Math.max(a[0], b[0]) + 45) / 32);
			x++
		)
			for (
				let z = Math.floor((Math.min(a[1], b[1]) - 45) / 32);
				z <= Math.floor((Math.max(a[1], b[1]) + 45) / 32);
				z++
			) {
				const key = x + "," + z;
				if (!roadBuckets.has(key)) roadBuckets.set(key, []);
				roadBuckets.get(key).push(segment);
			}
	}
let cachedEdits = null,
	cachedRoads = [];
export function getMapRoads() {
	const edits = getMapEdits();
	if (cachedEdits !== edits) {
		cachedEdits = edits;
		cachedRoads = [
			...MAP_ROADS.map((r, i) => ({ ...r, id: "base-road-" + i })).filter(
				(r) => !edits.removedRoads.includes(r.id),
			),
			...edits.roads.map((r) => ({ ...r, ...curve(r.points, r.width) })),
		];
	}
	return cachedRoads;
}
export function roadDistance(x, z) {
	let best = Infinity;
	const edits = getMapEdits();
	for (const { a, b, width, id } of roadBuckets.get(
		Math.floor(x / 32) + "," + Math.floor(z / 32),
	) ?? []) {
		if (edits.removedRoads.includes(id)) continue;
		const dx = b[0] - a[0],
			dz = b[1] - a[1],
			t = Math.max(
				0,
				Math.min(
					1,
					((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1),
				),
			);
		best = Math.min(
			best,
			Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) - width / 2,
		);
	}
	for (const road of getMapRoads().filter(
		(r) => !r.id.startsWith("base-road-"),
	))
		for (let i = 1; i < road.points.length; i++) {
			const a = road.points[i - 1],
				b = road.points[i],
				dx = b[0] - a[0],
				dz = b[1] - a[1],
				t = Math.max(
					0,
					Math.min(
						1,
						((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1),
					),
				);
			best = Math.min(
				best,
				Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) - road.width / 2,
			);
		}
	return best;
}
export function regionAt(x, z) {
	const north = z < -15 + 22 * Math.sin(x * 0.011);
	const west = x < -15 + 18 * Math.sin(z * 0.008);
	return north
		? west
			? REGIONS[0]
			: REGIONS[1]
		: west
			? REGIONS[2]
			: REGIONS[3];
}
export function chunkKeyAt(x, z) {
	const sceneryHalf = MAP_HALF + 180;
	const width = (sceneryHalf * 2) / 9;
	const ix = Math.floor((x + sceneryHalf) / width);
	const iz = Math.floor((z + sceneryHalf) / width);
	if (ix < 0 || ix > 8 || iz < 0 || iz > 8) return null;
	return `${ix},${iz}`;
}
export function isChunkRemoved(x, z) {
	const removed = getMapEdits().removedChunks;
	if (!removed?.length) return false;
	const key = chunkKeyAt(x, z);
	return key !== null && removed.includes(key);
}
export function isWater(x, z) {
	if (isChunkRemoved(x, z)) return true;
	const areas = getMapEdits().water;
	for (let i = areas.length - 1; i >= 0; i--) {
		const area = areas[i];
		if (inPolygon(x, z, area.points)) return area.water;
	}
	if (
		Math.abs(x) > MAP_HALF + 85 + 25 * Math.sin(z * 0.02) ||
		Math.abs(z) > MAP_HALF + 95 + 30 * Math.sin(x * 0.02)
	)
		return true;
	if (z >= -105 || x <= 174 + 12 * Math.sin(z * 0.021)) return false;
	if (x < 316 && [-180, -260, -330].some((p) => Math.abs(z - p) < 8))
		return false;
	return true;
}
export const MAP_HILLS = [
	{ x: -280, z: -240, radius: 100, height: 9 },
	{ x: -210, z: -300, radius: 85, height: 7 },
	{ x: -290, z: 245, radius: 70, height: 5 },
	{ x: -90, z: 290, radius: 65, height: 4 },
];
function baseGroundHeight(x, z) {
	let y = 0;
	for (const h of MAP_HILLS) {
		const r = ((x - h.x) ** 2 + (z - h.z) ** 2) / h.radius ** 2;
		if (r < 1) y += h.height * (1 - r) ** 2;
	}
	if (y === 0) return 0;
	const blend = Math.max(0, Math.min(1, roadDistance(x, z) / 13));
	return y * blend * blend * (3 - 2 * blend);
}
export function groundHeight(x, z) {
	if (isWater(x, z)) return -3.2;
	let height = baseGroundHeight(x, z);
	for (const stroke of getMapEdits().terrain) {
		const distance = Math.hypot(x - stroke.x, z - stroke.z) / stroke.radius;
		if (distance >= 1) continue;
		const weight = (1 - distance * distance) ** 2;
		height =
			stroke.mode === "flatten"
				? height +
					(stroke.level - height) * weight * Math.min(1, stroke.strength)
				: height +
					stroke.strength *
						weight *
						(stroke.mode === "noise"
							? Math.sin(x * 0.7 + z * 0.31) * Math.cos(z * 0.6 - x * 0.23)
							: 1);
	}
	return Math.max(-1, Math.min(45, height));
}
const hash = (s) => {
	let n = 2166136261;
	for (const c of s) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
	return n >>> 0;
};
const building = (a) => a.category === "Buildings" || a.id.includes("building");
function biome(a) {
	if (
		a.category === "Harbor" ||
		a.id.includes("mothership") ||
		/container|drumcan|box_/.test(a.id)
	)
		return "harbor";
	if (a.sourceMap === "Crystal City Forest") return "crystal";
	if (a.category === "Nature" && !a.id.includes("arkbuster")) return "forest";
	return a.sourceMap === "Ark City" || a.id.includes("arkbuster")
		? "ark"
		: "forest";
}
function scaleFor(a) {
	const span = Math.max(a.size.x, a.size.z);
	if (a.category === "Terrain sections") return 1;
	if (a.id.includes("mothership")) return 2.4;
	if (a.id.includes("arkbuster")) return 2.5;
	if (a.id.includes("ship_")) return 2.2;
	if (building(a)) return Math.min(3.6, 38 / span, 48 / a.size.y);
	if (a.id.includes("crane")) return 1.6;
	if (a.category === "Vehicles") return Math.min(2.7, 25 / span);
	if (a.category === "Nature") return Math.min(2.2, 12 / span, 16 / a.size.y);
	return Math.min(2.5, 13 / span, 12 / a.size.y);
}
export function createRegionObstacles() {
	const obstacles = [];
	const occupancy = [];
	const used = new Set();
	function place(
		a,
		x,
		z,
		scale,
		yaw = 0,
		{ decorative = false, baseY, canopy = false } = {},
	) {
		const turn = Math.round(yaw / (Math.PI / 2)) % 2;
		const w = (turn ? a.size.z : a.size.x) * scale,
			d = (turn ? a.size.x : a.size.z) * scale;
		const foliage = a.category === "Nature" && /grass|leaf|flower/.test(a.id);
		const base = baseY ?? (decorative ? -10 : groundHeight(x, z));
		const sink = /bgstone/.test(a.id)
			? a.size.y * scale * 0.98
			: /cliff/.test(a.id)
				? a.size.y * scale * 0.7
				: /cityforest_002_building_06/.test(a.id)
					? a.size.y * scale * 0.22
					: /cityforest_002_building_28/.test(a.id)
						? a.size.y * scale * 0.1
						: 0;
		const o = {
			kind: building(a) ? "ruin" : "prop",
			region: biome(a),
			assetId: a.id,
			assetScale: scale,
			assetYaw: yaw,
			assetY: base - sink,
			baseY: base,
			x,
			z,
			w: canopy ? 0.65 * scale : Math.max(0.1, w),
			d: canopy ? 0.65 * scale : Math.max(0.1, d),
			visualW: w,
			visualD: d,
			h: base - sink + a.size.y * scale,
			blocking: !foliage && !decorative,
			canopy,
		};
		obstacles.push(o);
		if (o.blocking) occupancy.push(o);
		used.add(a.id);
		return o;
	}
	const byId = new Map(CITY_ASSETS.map((a) => [a.id, a]));
	for (const a of CITY_ASSETS.filter((a) => a.category === "Terrain sections"))
		place(
			a,
			a.id.endsWith("bg_01") ? 470 : -460,
			a.id.endsWith("bg_01") ? -230 : 440,
			1,
			0,
			{ decorative: true, baseY: -a.size.y + 0.4 },
		);
	const mothership = CITY_ASSETS.find((a) => a.id.includes("mothership"));
	if (mothership)
		place(mothership, 285, -310, 2.4, Math.PI / 2, { decorative: true });
	const ship = CITY_ASSETS.find((a) => a.id.includes("ship_01"));
	if (ship) {
		place(ship, 270, -214, 2.2, Math.PI / 2, { decorative: true });
		place(ship, 265, -294, 2.2, Math.PI / 2, { decorative: true });
	}
	const robot = CITY_ASSETS.find((a) => a.id.includes("arkbuster"));
	if (robot) place(robot, 195, 195, 2.1);
	// Large lots first, then put the full prop library in the gaps. A stable hash
	// controls variety, so server, dev view and game always use identical layouts.
	const ordered = [...CITY_ASSETS]
		.filter((a) => !used.has(a.id))
		.sort(
			(a, b) =>
				(building(b) ? 1 : 0) - (building(a) ? 1 : 0) ||
				Math.max(b.size.x, b.size.z) - Math.max(a.size.x, a.size.z),
		);
	function findLot(a, seed, scale) {
		const region = biome(a),
			w = a.size.x * scale,
			d = a.size.z * scale;
		for (let i = 0; i < 2600; i++) {
			const n = hash(a.id + ":" + seed + ":" + i);
			let x, z;
			if (region === "forest") {
				x = -335 + (n % 290);
				z = -335 + ((n >>> 10) % 285);
			} else if (region === "crystal") {
				x = -335 + (n % 285);
				z = 55 + ((n >>> 10) % 280);
			} else if (region === "ark") {
				x = 53 + (n % 280);
				z = 53 + ((n >>> 10) % 280);
			} else {
				x = 55 + (n % 105);
				z = -340 + ((n >>> 10) % 275);
			}
			const radius = Math.hypot(w, d) / 2;
			if (
				isWater(x, z) ||
				roadDistance(x, z) < Math.min(radius, Math.max(w, d) / 2) + 2
			)
				continue;
			if (Math.abs(x) + w / 2 > 352 || Math.abs(z) + d / 2 > 352) continue;
			if (
				occupancy.some(
					(o) =>
						Math.abs(o.x - x) < (o.w + w) / 2 + 1.5 &&
						Math.abs(o.z - z) < (o.d + d) / 2 + 1.5,
				)
			)
				continue;
			return [x, z];
		}
		return null;
	}
	for (const a of ordered) {
		let scale = scaleFor(a),
			point = findLot(a, 0, scale);
		if (!point) {
			scale *= 0.65;
			point = findLot(a, 1, scale);
		}
		if (!point) throw Error("No map lot for " + a.id);
		place(a, ...point, scale);
	}
	// Repeat buildings for urban cover, then fill forest and crystal districts.
	const repeats = CITY_ASSETS.filter(
		(a) =>
			building(a) ||
			a.category === "Nature" ||
			/sandbag|container|garbage/.test(a.id),
	);
	for (let pass = 1; pass <= 4; pass++)
		for (const a of repeats) {
			if (building(a) && pass > 2) continue;
			const scale = scaleFor(a) * (0.82 + (hash(a.id + pass) % 30) / 100),
				point = findLot(a, pass, scale);
			if (point) place(a, ...point, scale);
		}

	const tree = CITY_ASSETS.find(
		(a) => a.id === "fcbg_cityforestcrystal_001_tree_01",
	);
	if (tree) {
		for (let i = 0; i < 250; i++) {
			const scale = 1.05 + (hash("forest" + i) % 65) / 100;
			const temp = { ...tree, sourceMap: "City Forest" };
			const point = findLot(temp, 100 + i, scale);
			if (point) {
				const o = place(tree, ...point, scale, 0, { canopy: true });
				o.region = "forest";
			}
		}
		for (let x = -480; x <= 480; x += 23)
			for (let z = -480; z <= 480; z += 23) {
				if (
					Math.max(Math.abs(x), Math.abs(z)) < 366 ||
					isWater(x, z) ||
					roadDistance(x, z) < 9
				)
					continue;
				if (hash(x + ":" + z) % 3 === 0) continue;
				const scale = 1.2 + (hash("rim" + x + z) % 55) / 100;
				const o = place(tree, x, z, scale, 0, {
					canopy: true,
					decorative: true,
					baseY: groundHeight(x, z),
				});
				o.region = "forest";
			}
	}
	const counts = new Map();
	for (const o of obstacles) {
		const count = counts.get(o.assetId) ?? 0;
		counts.set(o.assetId, count + 1);
		o.id = "base:" + o.assetId + ":" + count;
	}
	return obstacles;
}
