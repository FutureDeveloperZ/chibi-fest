import * as bunker from "./bunker.js";

const TILE = 4;
const directions = [
	[0, -1],
	[1, 0],
	[0, 1],
	[-1, 0],
];
const ids = ["start", "second", "third"];
const symbols = "ABC";
export const mapCatalog = [
	{
		id: "airfield",
		name: "Nacht der Untoten",
		environment: "Moonlit airfield",
		brief: "Defend the ground-floor windows and clear the stairs to reach the upgrade bench.",
	},
	{
		id: "sump",
		name: "Sump Nine",
		environment: "Emergency lamps",
		brief: "Follow the amber lamps through the valve gallery to the flooded turbine hall.",
		plan: [" AAA BB ", " AAAABB ", " AAAABB ", " AA BBB ", " CC CBB ", " CCCCCC ", "  CCCC  "],
		names: ["Intake", "Valve gallery", "Turbine hall"],
		gates: [
			[4, 2, 1],
			[5, 4, 2],
		],
		windows: [
			[2, 0, 0],
			[1, 2, 3],
			[6, 1, 1],
			[3, 6, 2],
		],
		spawn: [2, 1],
		yaw: 0.68,
		bench: [4, 6],
		objects: [
			[2, 2],
			[3, 1],
			[6, 2],
			[5, 3],
			[2, 5],
			[4, 5],
		],
		tint: "#7a9a85",
		fog: "#14231e",
		lamp: "#ffbc62",
		ambient: 0.28,
	},
	{
		id: "freight",
		name: "First Light Freight",
		environment: "Sunrise / shaded loading bays",
		brief: "Cross the exposed sorting apron and enter the shuttered dispatch shed.",
		plan: [" AAAABBBB ", " AAAABBBB ", "  AA B BB ", " AAACCCBB ", " AAA CCC  ", "    CCCC  "],
		names: ["Sorting apron", "Cold storage", "Dispatch"],
		gates: [
			[4, 0, 1],
			[7, 3, 3],
		],
		windows: [
			[2, 0, 0],
			[1, 3, 3],
			[8, 1, 1],
			[6, 5, 2],
		],
		spawn: [2, 1],
		yaw: 1.88,
		bench: [5, 3],
		objects: [
			[3, 0],
			[2, 3],
			[5, 1],
			[7, 1],
			[5, 4],
			[4, 5],
		],
		tint: "#ffce94",
		fog: "#9b7562",
		lamp: "#ffd199",
		ambient: 0.56,
	},
	{
		id: "ward",
		name: "Isolation Ward",
		environment: "Storm light / cyan examination lamps",
		brief:
			"Cut through the admissions corridor to the isolation wing and its decontamination bay.",
		plan: [" AAA BBB ", " AAAABBB ", " A A B B ", " AAACBBB ", " CCCCC C ", " CCC CCC "],
		names: ["Admissions", "Isolation", "Decontamination"],
		gates: [
			[4, 1, 1],
			[5, 3, 2],
		],
		windows: [
			[1, 0, 0],
			[1, 2, 3],
			[7, 1, 1],
			[2, 5, 2],
		],
		spawn: [2, 1],
		yaw: -2.64,
		bench: [5, 5],
		objects: [
			[2, 0],
			[3, 1],
			[6, 0],
			[6, 3],
			[3, 4],
			[6, 5],
		],
		tint: "#a2c5ee",
		fog: "#203447",
		lamp: "#78e4da",
		ambient: 0.43,
	},
];
export const findMap = (id) => mapCatalog.find((map) => map.id === id) ?? mapCatalog[0];

export function loadMap(id) {
	const spec = findMap(id);
	if (!spec.plan) return { ...bunker, ...spec };
	const { plan } = spec;
	const width = Math.max(...plan.map((row) => row.length)) * TILE;
	const depth = plan.length * TILE;
	const room = (x, z) => ids[symbols.indexOf(plan[z]?.[x] ?? " ")];
	const roomAt = (x, z) => room(Math.floor(x / TILE), Math.floor(z / TILE));
	const rooms = ids.map((id, i) => ({ id, name: spec.names[i] }));
	const walls = [],
		doors = [],
		breaches = [],
		tiles = [],
		racks = [];
	const edgeAt = (cx, cz, side) => {
		const [dx, dz] = directions[side];
		return {
			x: (cx + 0.5 + dx / 2) * TILE,
			z: (cz + 0.5 + dz / 2) * TILE,
			y: 0,
			axis: dx ? "z" : "x",
			nx: -dx,
			nz: -dz,
		};
	};
	const edgeKey = (edge) => edge.x + "/" + edge.z + "/" + edge.axis;
	const openings = new Map();
	for (const [cx, cz, side] of spec.gates) {
		const edge = edgeAt(cx, cz, side),
			[dx, dz] = directions[side];
		const dest = room(cx + dx, cz + dz);
		const door = {
			...edge,
			id: dest,
			kind: "door",
			name: "Open " + spec.names[ids.indexOf(dest)],
			cost: dest === "second" ? 750 : 1250,
			unlocks: [dest],
		};
		doors.push(door);
		openings.set(edgeKey(edge), "gate");
	}
	for (const [cx, cz, side] of spec.windows) {
		const edge = edgeAt(cx, cz, side);
		breaches.push({ ...edge, room: room(cx, cz), id: "breach-" + breaches.length });
		openings.set(edgeKey(edge), "window");
	}
	const used = new Set();
	for (let cz = 0; cz < plan.length; cz++)
		for (let cx = 0; cx < plan[cz].length; cx++) {
			const current = room(cx, cz);
			if (!current) continue;
			tiles.push({ x: (cx + 0.5) * TILE, z: (cz + 0.5) * TILE, room: current });
			for (let side = 0; side < 4; side++) {
				const [dx, dz] = directions[side];
				if (room(cx + dx, cz + dz) === current) continue;
				const edge = edgeAt(cx, cz, side),
					key = edgeKey(edge);
				if (used.has(key)) continue;
				used.add(key);
				const segment = (offset, length, top, bottom = 0) =>
					walls.push(
						bunker.box(
							edge.x + (dz ? offset : 0),
							edge.z + (dx ? offset : 0),
							dz ? length : 0.48,
							dx ? length : 0.48,
							top,
							bottom,
						),
					);
				const cut = openings.get(key);
				if (!cut) segment(0, TILE, 3.8);
				else {
					for (const sign of [-1, 1]) segment(sign * 1.57, 0.86, 3.8);
					segment(0, 2.28, 3.8, cut === "gate" ? 2.95 : 2.66);
					if (cut === "window") segment(0, 2.28, 0.78);
				}
				if (!cut && !room(cx + dx, cz + dz)) {
					const guns =
						current === "start"
							? ["c022_00", "c010_00"]
							: current === "second"
								? ["c011_00", "c072_00"]
								: ["c020_00"];
					const weapon = guns.find((id) => !racks.some((r) => r.weapon === id));
					if (weapon)
						racks.push({
							...edge,
							x: edge.x + edge.nx * 0.28,
							z: edge.z + edge.nz * 0.28,
							yaw: Math.atan2(edge.nx, edge.nz),
							weapon,
							cost: current === "start" ? 500 : current === "second" ? 900 : 1500,
						});
				}
			}
		}
	const props = spec.objects.map(([x, z], i) =>
		bunker.box(
			(x + 0.5) * TILE,
			(z + 0.5) * TILE,
			i % 2 ? 2.5 : 1.6,
			i % 2 ? 1.3 : 2.2,
			spec.id === "ward" ? 0.86 : 1.8,
			0,
			"equipment",
		),
	);
	const bx = (spec.bench[0] + 0.5) * TILE,
		bz = (spec.bench[1] + 0.5) * TILE;
	props.push(bunker.box(bx, bz, 2.6, 1, 1.35, 0, "metal"));
	const START = {
		x: (spec.spawn[0] + 0.5) * TILE,
		z: (spec.spawn[1] + 0.5) * TILE,
		y: 0,
		yaw: spec.yaw,
	};
	const moveOnFloor = (actor, dx, dz, blockers, radius) => {
		const free = (x, z) =>
			roomAt(x, z) && !blockers.some((p) => bunker.crossesFloor(x, z, p, radius));
		if (free(actor.x + dx, actor.z)) actor.x += dx;
		if (free(actor.x, actor.z + dz)) actor.z += dz;
	};
	return {
		...spec,
		START,
		WIDTH: width,
		DEPTH: depth,
		stairs: [],
		rooms,
		roomAt,
		tiles,
		walls,
		props,
		racks,
		doors,
		breaches,
		moveOnFloor,
		floorHeightAt: () => 0,
		upgradeBench: { x: bx, z: bz + 0.6, y: 0, cost: 3200 },
	};
}
