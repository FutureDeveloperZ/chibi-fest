import { EngineStore, TransformNode } from "@babylonjs/core";

// Every floor, wall and window uses the same structural grid before the ruin is tilted.
export function createFloodedBuilding(
	box,
	ruin,
	index,
	scene = EngineStore.LastCreatedScene,
) {
	const group = new TransformNode(`floodedBuilding_${index}`, scene);
	const { w, d, h } = ruin;
	const floors = Math.max(3, Math.round(h / 1.9));
	const story = h / floors;
	const slab = 0.18,
		column = 0.22,
		wall = 0.2;
	const exterior = index % 2 ? "#9b9e8c" : "#8f9c98";
	const concrete = "#b0b5ab",
		inset = "#3b535b",
		frame = "#657b7d";
	function part(x, y, z, width, height, depth, color) {
		const mesh = box(x, y, z, width, height, depth, color);
		mesh.parent = group;
		return mesh;
	}
	part(0, 0.15, 0, w, 0.3, d, "#747f76");
	// Four connected sides enclose each intact storey. Only the upper front corner is lost.
	for (let floor = 0; floor < floors; floor++) {
		const base = floor * story;
		part(0, base, 0, w + 0.08, slab, d + 0.08, concrete);
		for (const endWall of [false, true]) {
			const span = endWall ? d : w,
				depth = endWall ? w : d;
			const bays = Math.max(2, Math.round(span / 1.65)),
				bay = span / bays;
			for (const side of [-1, 1]) {
				function panel(u, y, width, height, thickness, color, recess = 0) {
					const edge = side * (depth / 2 - thickness / 2 - recess);
					return part(
						endWall ? edge : u,
						y,
						endWall ? u : edge,
						endWall ? thickness : width,
						height,
						endWall ? width : thickness,
						color,
					);
				}
				for (let b = 0; b < bays; b++) {
					const center = -span / 2 + (b + 0.5) * bay;
					const missing = floor === floors - 1 && side === 1 && b === bays - 1;
					if (missing) continue;
					const sill = base + 0.68,
						head = base + story - 0.32;
					panel(center, base + 0.34, bay, 0.68, wall, exterior);
					panel(
						center,
						(head + base + story) / 2,
						bay,
						story - (head - base),
						wall,
						exterior,
					);
					// The jamb edges, sill and lintel define the aperture exactly.
					for (const edge of [-1, 1])
						panel(
							center + edge * (bay / 2 - column / 2),
							base + story / 2,
							column,
							story,
							wall + 0.06,
							concrete,
							-0.025,
						);
					const opening = bay - column * 2,
						glassHeight = head - sill;
					if ((floor + b + side + index) % 4 !== 0) {
						panel(
							center,
							(sill + head) / 2,
							opening,
							glassHeight,
							0.035,
							inset,
							0.15,
						);
						panel(
							center,
							(sill + head) / 2,
							0.045,
							glassHeight,
							0.05,
							frame,
							0.11,
						);
					}
					panel(center, sill + 0.025, opening, 0.05, 0.12, frame, 0.075);
					panel(center, head - 0.025, opening, 0.05, 0.12, frame, 0.075);
					for (const edge of [-1, 1])
						panel(
							center + edge * (opening / 2 - 0.025),
							(sill + head) / 2,
							0.05,
							glassHeight,
							0.12,
							frame,
							0.075,
						);
				}
			}
		}
		// Interior wall remains attached to the floor and helps broken windows read as recesses.
		part(0, base + story / 2, -d * 0.17, 0.14, story, d * 0.64, "#64736e");
	}
	// A roof opening follows the same bay grid as the missing upper corner.
	const cutW = w / Math.max(2, Math.round(w / 1.65));
	const cutD = d / Math.max(2, Math.round(d / 1.65));
	part(-cutW / 2, h, 0, w - cutW, 0.22, d + 0.08, concrete);
	part(w / 2 - cutW / 2, h, -cutD / 2, cutW, 0.22, d - cutD, concrete);
	part(0, h + 0.22, -d / 2 + 0.08, w, 0.44, 0.16, exterior);
	part(-w / 2 + 0.08, h + 0.22, 0, 0.16, 0.44, d, exterior);
	for (let i = 0; i < 4; i++) {
		const bar = part(
			w / 2 - cutW + 0.1 + i * cutW * 0.2,
			h + 0.15,
			d / 2 - cutD,
			0.035,
			0.45,
			0.035,
			"#6b5d50",
		);
		bar.rotation.z = 0.2 + i * 0.12;
	}
	// Broken concrete hangs from the roof edge, with its root still connected to the slab.
	const broken = part(
		w / 2 - cutW * 0.4,
		h - 0.18,
		d / 2 - cutD * 0.85,
		cutW * 0.7,
		0.16,
		cutD * 0.34,
		"#929f98",
	);
	broken.rotation.x = 0.28;
	group.position.set(ruin.x, -ruin.sink, ruin.z);
	group.rotation.set(index % 2 ? 0.025 : -0.035, index * 0.09, ruin.lean);
	return group;
}
