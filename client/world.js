export { createRegionWorld as createWorld } from "./region-world.js";
import { loadCityAssets } from "./city-assets.js";
import * as THREE from "three";
import {
	OBSTACLES,
	WORLD_HALF,
	SCENERY_HALF,
	ROAD_X,
	ROAD_Z,
	terrainHeight,
	HILLS,
} from "../shared/world.js";
import { groundTexture, seeded } from "./field-surface.js";
import { urbanMaterials, citySky } from "./city-materials.js";
import { ruin, streetscape, storeSigns } from "./ruins.js";

// Batch recurring shapes across the entire scene, including trim and window details.
function builder(group, materials = {}) {
	const shapes = {
		box: new THREE.BoxGeometry(1, 1, 1),
		post: new THREE.CylinderGeometry(0.5, 0.5, 1, 8),
		stone: new THREE.IcosahedronGeometry(0.65, 0),
		crown: new THREE.IcosahedronGeometry(0.57, 1),
		hood: new THREE.CylinderGeometry(0.32, 0.5, 1, 4),
	};
	for (const kind of Object.keys(materials))
		shapes[kind] = new THREE.BoxGeometry(1, 1, 1);
	const entries = new Map();
	const pose = new THREE.Object3D();
	const mat = new THREE.MeshStandardMaterial({
		roughness: 0.89,
		flatShading: true,
	});
	function add(kind, x, y, z, w, h, d, color, rx = 0, ry = 0, rz = 0) {
		pose.position.set(x, y, z);
		pose.rotation.set(rx, ry, rz);
		pose.scale.set(w, h, d);
		pose.updateMatrix();
		if (!entries.has(kind)) entries.set(kind, []);
		entries.get(kind).push([pose.matrix.clone(), color]);
	}
	function beam(a, b, width, color) {
		const start = new THREE.Vector3(...a),
			end = new THREE.Vector3(...b);
		const axis = end.clone().sub(start);
		pose.position.copy(start).lerp(end, 0.5);
		pose.scale.set(width, axis.length(), width);
		pose.quaternion.setFromUnitVectors(
			new THREE.Vector3(0, 1, 0),
			axis.normalize(),
		);
		pose.updateMatrix();
		if (!entries.has("box")) entries.set("box", []);
		entries.get("box").push([pose.matrix.clone(), color]);
	}
	function finish() {
		const tint = new THREE.Color();
		for (const [kind, items] of entries) {
			const chunks = new Map();
			for (const item of items) {
				const e = item[0].elements;
				const key = Math.floor(e[12] / 72) + "," + Math.floor(e[14] / 72);
				if (!chunks.has(key)) chunks.set(key, []);
				chunks.get(key).push(item);
			}
			for (const batch of chunks.values()) {
				const mesh = new THREE.InstancedMesh(
					shapes[kind],
					materials[kind] ?? mat,
					batch.length,
				);
				batch.forEach(([matrix, color], i) => {
					mesh.setMatrixAt(i, matrix);
					mesh.setColorAt(i, tint.set(color));
				});
				mesh.computeBoundingSphere();
				group.add(mesh);
			}
		}
		for (const [kind, shape] of Object.entries(shapes))
			if (!entries.has(kind)) shape.dispose();
	}
	return {
		add,
		beam,
		finish,
		box: (...a) => add("box", ...a),
		post: (...a) => add("post", ...a),
	};
}

function populate(g, signboards) {
	const { add, box, post, beam } = g;
	const rand = seeded(904);
	const pick = (values) => values[Math.floor(rand() * values.length)];
	const concrete = ["#aaa99a", "#a4aaa0", "#b5b2a1", "#a4a69b"];
	const steel = "#5f6562",
		shadow = "#424d4d";
	const leg = (x, z, y, h, width, c) =>
		box(x, y + h / 2, z, width, h, width, c);
	for (const [i, o] of OBSTACLES.entries()) {
		const { x, z, w, d, h } = o;
		if (o.assetId) continue;
		switch (o.kind) {
			case "block":
			case "ruin":
				ruin(g, o, i, rand, signboards);
				break;
			case "tree": {
				const bark = "#6c6c58";
				beam([x, 0, z], [x + 0.25, h * 0.65, z + 0.16], 0.45, bark);
				for (let j = 0; j < 6; j++) {
					const angle = j * 2.4,
						reach = 1 + rand();
					const tx = x + Math.cos(angle) * reach,
						tz = z + Math.sin(angle) * reach,
						ty = h * (0.67 + rand() * 0.32);
					beam(
						[x + 0.16, h * (0.36 + rand() * 0.16), z],
						[tx, ty, tz],
						0.17,
						bark,
					);
					add(
						"crown",
						tx,
						ty,
						tz,
						2 + rand(),
						1.5 + rand(),
						2 + rand(),
						pick(["#596e50", "#738362", "#687f58"]),
						0,
						rand() * 3,
					);
				}
				break;
			}
			case "rubble": {
				for (let j = 0; j < 20; j++) {
					const dx = (rand() - 0.5) * w * 0.78,
						dz = (rand() - 0.5) * d * 0.72;
					const scale = 1 - (Math.abs(dx) / w + Math.abs(dz) / d);
					const sy = rand() * h * scale;
					const size = 0.38 + rand() * 1.26;
					add(
						j % 3 ? "concrete" : "stone",
						x + dx,
						sy * 0.6,
						z + dz,
						size,
						0.35 + rand() * 0.48,
						size * 0.78,
						pick(concrete),
						rand() * 0.6,
						rand() * 4,
						rand() * 0.36,
					);
				}
				add(
					"concrete",
					x,
					0.6,
					z,
					w * 0.64,
					0.34,
					d * 0.55,
					pick(concrete),
					0.45,
					-0.25,
					0.15,
				);
				beam([x - 0.66, 1, z], [x + 0.73, h, z + 0.55], 0.08, "#746554");
				break;
			}
			case "coach": {
				const paint = pick(["#908c65", "#85918a", "#92937e"]);
				add("metal", x, 1.06, z, w, 1.16, d, paint);
				add("metal", x, h - 0.17, z, w + 0.08, 0.34, d + 0.08, "#9b9e90");
				for (const side of [-1, 1]) {
					box(x + side * w * 0.5, 1.17, z, 0.07, 0.27, d, "#a78862");
					for (let j = 0; j < 8; j++) {
						const wz = z - d / 2 + ((j + 0.5) * d) / 8;
						add(
							"metal",
							x + side * (w * 0.5 - 0.04),
							h * 0.67,
							wz - d / 16,
							0.11,
							h * 0.46,
							0.12,
							"#7a7f73",
						);
						if ((j + i) % 3 !== 0)
							add(
								"metal",
								x + side * (w * 0.5 - 0.06),
								h * 0.7,
								wz,
								0.12,
								1.02,
								d / 8 - 0.1,
								"#526760",
							);
						else box(x, h * 0.48, wz, w * 0.62, 0.42, 0.4, "#706f59");
					}
					for (const axle of [-1, 1]) {
						add(
							"post",
							x + side * w * 0.46,
							0.52,
							z + axle * d * 0.33,
							1.13,
							0.29,
							1.13,
							"#454842",
							0,
							0,
							Math.PI / 2,
						);
						add(
							"post",
							x + side * w * 0.515,
							0.52,
							z + axle * d * 0.33,
							0.56,
							0.13,
							0.56,
							"#858579",
							0,
							0,
							Math.PI / 2,
						);
					}
				}
				for (const end of [-1, 1]) {
					add(
						"metal",
						x,
						2.04,
						z + end * d * 0.49,
						w - 0.2,
						0.95,
						0.14,
						"#58665d",
					);
					for (let j = -1; j <= 1; j++)
						box(
							x + j * w * 0.3,
							2.05,
							z + end * d * 0.505,
							0.09,
							0.97,
							0.1,
							"#8b907f",
						);
					box(x, 0.68, z + end * d * 0.5, w * 0.92, 0.22, 0.16, "#70756b");
				}
				break;
			}
			case "bunker":
			case "relay": {
				const color = pick(concrete);
				box(x, 0.27, z, w + 0.12, 0.54, d + 0.12, shadow);
				add("concrete", x, h * 0.5, z, w - 0.18, h, d - 0.18, color);
				box(x, h - 0.13, z, w + 0.1, 0.38, d + 0.1, "#c1c2b1");
				box(x, h + 0.05, z, w - 0.65, 0.13, d - 0.65, "#767e78");
				for (const dx of [-1, 1])
					box(x + dx * (w / 2 - 0.1), h + 0.28, z, 0.2, 0.52, d, "#a7aa9e");
				for (const dz of [-1, 1])
					box(x, h + 0.28, z + dz * (d / 2 - 0.1), w, 0.52, 0.2, "#bbbdad");
				const floors = 1;
				for (let f = 0; f < floors; f++) {
					const y = 1.5 + ((h - 1.8) * f) / floors;
					for (let k = 1; k < Math.floor(w / 1.9); k++) {
						const wx = x - w / 2 + k * 1.9;
						box(wx, y, z + d / 2 - 0.04, 1.12, 0.73, 0.12, "#465352");
						box(
							wx - 0.11,
							y + 0.21,
							z + d / 2 + 0.03,
							0.76,
							0.18,
							0.05,
							"#819590",
						);
						box(wx, y, z - d / 2 + 0.04, 1.1, 0.73, 0.12, shadow);
					}
					for (let k = 1; k < Math.floor(d / 1.9); k++) {
						const wz = z - d / 2 + k * 1.9;
						for (const side of [-1, 1])
							box(x + side * (w / 2 - 0.04), y, wz, 0.12, 0.85, 1.05, shadow);
					}
				}
				box(x + w * 0.25, 1.05, z + d * 0.5, 0.95, 2.1, 0.16, "#686958");
				// Rooftop air handlers and exhaust stacks.
				box(
					x - w * 0.2,
					h + 0.53,
					z - d * 0.19,
					w * 0.34,
					0.9,
					d * 0.29,
					"#b9bcad",
				);
				for (let k = -1; k <= 1; k++)
					box(
						x - w * 0.2 + k * 0.47,
						h + 1,
						z - d * 0.19,
						0.14,
						0.05,
						d * 0.22,
						steel,
					);
				post(x + w * 0.22, h + 0.58, z - d * 0.2, 1, 1.12, 1, "#847e71");
				post(x + w * 0.22, h + 1.17, z - d * 0.2, 1.18, 0.12, 1.18, shadow);
				if (o.kind === "relay") {
					leg(x, z, h, 3, 0.22, steel);
					beam([x - 1, h, z], [x, h + 2.4, z], 0.11, steel);
					add("post", x, h + 3, z, 2.4, 0.38, 2.4, "#d2d2c4", 0.9, 0, 0.6);
				}
				break;
			}
			case "wreck": {
				const faded = pick(["#807760", "#777e61", "#896f60"]);
				for (const side of [-1, 1])
					for (const axle of [-1, 1]) {
						add(
							"post",
							x + side * w * 0.43,
							0.55,
							z + axle * d * 0.31,
							1.14,
							0.38,
							1.14,
							"#3d4340",
							0,
							0,
							Math.PI / 2,
						);
					}
				add("metal", x, 1.03, z, w, 0.68, d, faded);
				box(x, 1.86, z + d * 0.28, w * 0.96, 1.16, d * 0.33, faded);
				box(x, 2.05, z + d * 0.45, w * 0.82, 0.62, 0.08, "#657a7a");
				for (const side of [-1, 1]) {
					box(
						x + side * w * 0.49,
						2.05,
						z + d * 0.28,
						0.08,
						0.56,
						d * 0.23,
						"#5c7271",
					);
					box(
						x + side * w * 0.32,
						1.07,
						z + d * 0.505,
						0.36,
						0.22,
						0.1,
						"#d7bc80",
					);
					box(
						x + side * w * 0.47,
						1.63,
						z - d * 0.15,
						0.17,
						0.58,
						d * 0.55,
						faded,
					);
				}
				box(x, 1.41, z - d * 0.15, w * 0.84, 0.12, d * 0.55, "#6c6053");
				box(x - 0.32, 1.76, z - d * 0.22, w * 0.46, 0.64, d * 0.27, "#8b795f");
				box(x + 0.32, 1.63, z - d * 0.06, w * 0.42, 0.42, d * 0.19, "#908b6f");
				break;
			}
			case "supply": {
				box(x, 0.13, z, w, 0.26, d, "#77654f");
				const n = 3;
				for (let j = 0; j < n; j++) {
					const cx = x - w * 0.5 + (w * (j + 0.5)) / n,
						ch = h * (j === 1 ? 0.88 : 0.58);
					box(cx, 0.23 + ch / 2, z, w / n - 0.08, ch, d - 0.18, "#a08e6b");
					for (const side of [-1, 1]) {
						box(
							cx + ((side * w) / n) * 0.26,
							0.23 + ch / 2,
							z,
							0.11,
							ch + 0.04,
							d - 0.12,
							"#5d6355",
						);
					}
				}
				break;
			}
			case "container": {
				const c = pick(["#73899c", "#967667", "#7a8b78", "#a4a295", "#78879a"]);
				const along = w > d;
				add("metal", x, h / 2, z, w - 0.14, h - 0.1, d - 0.14, c);
				const count = Math.floor(Math.max(w, d) / 0.68);
				for (let j = 1; j < count; j++) {
					const t = (j / count - 0.5) * Math.max(w, d);
					for (const side of [-1, 1]) {
						if (along)
							box(
								x + t,
								h / 2,
								z + side * (d / 2 - 0.06),
								0.11,
								h - 0.3,
								0.15,
								c,
							);
						else
							box(
								x + side * (w / 2 - 0.06),
								h / 2,
								z + t,
								0.15,
								h - 0.3,
								0.11,
								c,
							);
					}
					if (j % 2 === 0)
						box(
							x + (along ? t : 0),
							h - 0.02,
							z + (along ? 0 : t),
							along ? 0.09 : w - 0.4,
							0.1,
							along ? d - 0.4 : 0.09,
							c,
						);
				}
				for (const dx of [-1, 1])
					for (const dz of [-1, 1]) {
						box(
							x + dx * (w / 2 - 0.1),
							h / 2,
							z + dz * (d / 2 - 0.1),
							0.2,
							h,
							0.2,
							"#5f6b68",
						);
					}
				for (const dx of [-0.2, 0.2]) {
					if (along)
						box(x + w / 2, h / 2, z + dx * d, 0.12, h - 0.45, 0.11, "#b3b6a6");
					else
						box(x + dx * w, h / 2, z + d / 2, 0.11, h - 0.45, 0.12, "#b3b6a6");
				}
				break;
			}
			case "sandbag": {
				const along = w > d,
					length = Math.max(w, d),
					count = Math.ceil(length / 1.45);
				for (let layer = 0; layer < 3; layer++)
					for (let j = 0; j < count; j++) {
						const t =
							((j + 0.5) / count - 0.5) * length + (layer === 1 ? 0.24 : 0);
						add(
							"stone",
							x + (along ? t : 0),
							0.22 + layer * 0.33,
							z + (along ? 0 : t),
							along ? 1.65 : 1.04,
							0.58,
							along ? 1.04 : 1.65,
							pick(["#958969", "#a29573", "#8c8266"]),
							0,
							rand() * 0.16,
						);
					}
				break;
			}
			case "barrier": {
				add("concrete", x, h * 0.5, z, w, h, d, "#b7b4a4");
				const along = w > d;
				for (let j = -2; j <= 2; j++)
					box(
						x + (along ? j * 0.91 : 0),
						h * 0.66,
						z + (along ? 0 : j * 0.91),
						along ? 0.54 : w + 0.02,
						0.33,
						along ? d + 0.02 : 0.54,
						j % 2 ? "#e5b357" : "#565a51",
					);
				break;
			}
			case "crane": {
				const ochre = "#ac884c",
					light = "#d5b576";
				box(x, 0.32, z, w, 0.64, d, "#8b8b7b");
				for (const dx of [-1, 1])
					for (const dz of [-1, 1])
						leg(x + dx * 1.05, z + dz * 1.05, 0.6, h - 0.6, 0.24, ochre);
				for (let k = 1; k < h - 2; k += 2.1)
					for (const side of [-1, 1]) {
						beam(
							[x - 1.05, k, z + side * 1.05],
							[x + 1.05, k + 2.1, z + side * 1.05],
							0.15,
							light,
						);
						beam(
							[x + side * 1.05, k, z - 1.05],
							[x + side * 1.05, k + 2.1, z + 1.05],
							0.15,
							light,
						);
					}
				const sign = i % 2 ? 1 : -1;
				box(x, h, z, 3.2, 1.5, 2.8, ochre);
				box(x, h + 0.13, z + 1.42, 2.8, 0.76, 0.12, "#536367");
				beam([x, h + 0.3, z], [x + sign * 6.5, h + 3, z], 0.46, ochre);
				beam(
					[x - sign * 2.7, h + 1.1, z],
					[x + sign * 0.1, h + 3.3, z],
					0.16,
					shadow,
				);
				beam(
					[x + sign * 0.1, h + 3.3, z],
					[x + sign * 6.5, h + 3, z],
					0.14,
					shadow,
				);
				beam(
					[x + sign * 5.8, h + 2.8, z],
					[x + sign * 5.8, h - 1.1, z],
					0.065,
					shadow,
				);
				break;
			}
		}
	}
	// Walkable verge details are deliberately low, with trees beyond the patrol boundary.
	const rocks = ["#aba993", "#8b9483", "#788573"];
	for (let i = 0; i < 280; i++) {
		const x = rand() * (WORLD_HALF * 2 - 2) - WORLD_HALF + 1,
			z = rand() * (WORLD_HALF * 2 - 2) - WORLD_HALF + 1;
		if (
			ROAD_X.some((p) => Math.abs(x - p) < 6) ||
			ROAD_Z.some((p) => Math.abs(z - p) < 6) ||
			(x > 5 && z < -5)
		)
			continue;
		const size = 0.16 + rand() * 0.55;
		add(
			"stone",
			x,
			0.07,
			z,
			size,
			0.25 + size * 0.2,
			size * 0.82,
			pick(rocks),
			0,
			rand() * 3,
		);
	}
	// Patchy scrub along verges leaves the road intersections visible from above.
	for (let i = 0; i < 180; i++) {
		const x = rand() * (WORLD_HALF * 2 - 4) - WORLD_HALF + 2,
			z = rand() * (WORLD_HALF * 2 - 4) - WORLD_HALF + 2;
		if (
			(x > 5 && z < -5) ||
			ROAD_X.some((p) => Math.abs(x - p) < 7) ||
			ROAD_Z.some((p) => Math.abs(z - p) < 7)
		)
			continue;
		for (let j = 0; j < 4; j++) {
			const size = 0.38 + rand() * 0.86;
			add(
				"crown",
				x + (rand() - 0.5) * 1.9,
				0.12,
				z + (rand() - 0.5) * 1.9,
				size,
				0.32,
				size,
				pick(["#788456", "#6b8054", "#8c945d"]),
				0,
				rand() * 3,
			);
		}
	}
	for (let i = 0; i < 95; i++) {
		const side = i % 4,
			t = rand() * (WORLD_HALF * 2 + 18) - WORLD_HALF - 9,
			s = WORLD_HALF + 5 + rand() * 8;
		const x = side === 0 ? s : side === 2 ? -s : t,
			z = side === 1 ? s : side === 3 ? -s : t;
		const h = 1.8 + rand() * 2.8;
		post(x, h * 0.5, z, 0.35, h, 0.35, "#6f6a54");
		for (let j = 0; j < 3; j++)
			add(
				"crown",
				x + (rand() - 0.5) * 1.7,
				h + j * 0.3,
				z + (rand() - 0.5) * 1.7,
				2.8,
				h * 0.74,
				2.8,
				pick(["#536e53", "#657c58", "#788c62"]),
				0,
				rand() * 3,
			);
	}
	// Crushed asphalt and exposed concrete tie the reclaimed-earth banks to the ruined city.
	for (const hill of HILLS)
		for (let i = 0; i < 36; i++) {
			const angle = rand() * Math.PI * 2,
				radius = Math.sqrt(rand()) * hill.radius * 0.9;
			const x = hill.x + Math.sin(angle) * radius,
				z = hill.z + Math.cos(angle) * radius;
			const y = terrainHeight(x, z);
			if (y < 0.5) continue;
			const width = 0.3 + rand() * 1.1;
			const slopeX = terrainHeight(x + 0.5, z) - terrainHeight(x - 0.5, z);
			const slopeZ = terrainHeight(x, z + 0.5) - terrainHeight(x, z - 0.5);
			add(
				i % 3 ? "stone" : "concrete",
				x,
				y + 0.015,
				z,
				width,
				i % 3 ? 0.18 : 0.08,
				width * 0.7,
				i % 3 ? pick(["#858571", "#7a7d6e", "#626b62"]) : "#858b82",
				Math.atan(slopeZ),
				rand() * 3,
				-Math.atan(slopeX),
			);
		}
}

function addHarbor(field, g, rand) {
	const source = g;
	g = {
		add: (kind, x, y, z, ...rest) =>
			source.add(kind, x + 180, y, z + 180, ...rest),
		post: (x, y, z, ...rest) => source.post(x + 180, y, z + 180, ...rest),
		beam: (a, b, ...rest) =>
			source.beam(
				[a[0] + 180, a[1], a[2] + 180],
				[b[0] + 180, b[1], b[2] + 180],
				...rest,
			),
	};
	const waterMap = document.createElement("canvas");
	waterMap.width = waterMap.height = 256;
	const ctx = waterMap.getContext("2d");
	ctx.fillStyle = "#365964";
	ctx.fillRect(0, 0, 256, 256);
	for (let i = 0; i < 1000; i++) {
		ctx.fillStyle = i % 3 ? "#a1c3c116" : "#152e4638";
		ctx.fillRect(rand() * 256, rand() * 256, 2 + rand() * 32, 0.5 + rand());
	}
	const map = new THREE.CanvasTexture(waterMap);
	map.colorSpace = THREE.SRGBColorSpace;
	map.wrapS = map.wrapT = THREE.RepeatWrapping;
	map.repeat.set(30, 30);
	const sea = new THREE.Mesh(
		new THREE.PlaneGeometry(1800, 1800),
		new THREE.MeshStandardMaterial({ map, roughness: 0.48 }),
	);
	sea.name = "Harbor water";
	sea.rotation.x = -Math.PI / 2;
	sea.position.y = -1.8;
	field.add(sea);
	for (const x of [54, 79]) {
		g.add("concrete", x, -0.55, 104, 10, 1.1, 29, "#929387");
		for (const side of [-1, 1]) {
			for (let z = 93; z < 118; z += 5)
				g.post(x + side * 4.6, 0.25, z, 0.52, 0.6, 0.52, "#595b53");
		}
		for (const side of [-1, 1]) {
			g.beam(
				[x + side * 2.5, 0, 101],
				[x + side * 2.5, 13, 101],
				0.55,
				"#a77d47",
			);
			g.beam(
				[x + side * 2.5, 13, 94],
				[x + side * 2.5, 13, 118],
				0.55,
				"#ab864e",
			);
		}
		g.beam([x - 2.5, 13, 112], [x + 2.5, 13, 112], 0.55, "#9d7745");
		g.beam([x, 13, 112], [x, 6, 112], 0.09, "#3a4140");
	}
	g.add("metal", 67, -0.75, 120, 9, 2, 28, "#566267");
	g.add("metal", 67, 1.25, 130, 7, 2.4, 5, "#a8aaa0");
	for (const x of [63, 67, 71])
		g.add("metal", x, 0.9, 117, 3.4, 1.4, 9, "#835f51");
}

function createLegacyWorld(scene) {
	scene.background = new THREE.Color(0xb9c7c4);
	scene.fog = new THREE.FogExp2(0xb5bfba, 0.009);
	const sky = citySky();
	sky.scale.setScalar(4.5);
	sky.renderOrder = -10;
	scene.add(sky);
	scene.add(new THREE.HemisphereLight(0xe2f3ff, 0xbbad8c, 1.38));
	const sun = new THREE.DirectionalLight(0xffe8c6, 2.25);
	sun.position.set(-70, 115, -48);
	scene.add(sun);
	sun.castShadow = true;
	Object.assign(sun.shadow.camera, {
		left: -134,
		right: 134,
		top: 134,
		bottom: -134,
		near: 1,
		far: 270,
	});
	sun.shadow.camera.updateProjectionMatrix();
	sun.shadow.mapSize.set(2048, 2048);
	sun.shadow.normalBias = 0.08;
	sun.shadow.bias = -0.00018;
	const field = new THREE.Group();
	field.name = "Surface";
	const materials = urbanMaterials();
	const groundMaterial = new THREE.MeshStandardMaterial({
		map: groundTexture(),
		roughness: 1,
	});
	groundMaterial.onBeforeCompile = (shader) => {
		shader.uniforms.aggregate = { value: materials.asphalt.map };
		shader.fragmentShader =
			"uniform sampler2D aggregate;\n" + shader.fragmentShader;
		shader.fragmentShader = shader.fragmentShader.replace(
			"#include <map_fragment>",
			`
			#include <map_fragment>
			diffuseColor.rgb *= 0.73 + texture2D(aggregate, vMapUv * 305.78).rgb * 0.55;
		`,
		);
	};
	const geometry = new THREE.PlaneGeometry(
		SCENERY_HALF * 2,
		SCENERY_HALF * 2,
		430,
		430,
	);
	const vertices = geometry.attributes.position;
	for (let i = 0; i < vertices.count; i++) {
		const x = vertices.getX(i),
			z = -vertices.getY(i);
		vertices.setZ(i, terrainHeight(x, z));
	}
	const indices = geometry.index.array,
		kept = [];
	for (let i = 0; i < indices.length; i += 3) {
		const x =
			(vertices.getX(indices[i]) +
				vertices.getX(indices[i + 1]) +
				vertices.getX(indices[i + 2])) /
			3;
		const z =
			-(
				vertices.getY(indices[i]) +
				vertices.getY(indices[i + 1]) +
				vertices.getY(indices[i + 2])
			) / 3;
		if (x > WORLD_HALF - 45 && z > WORLD_HALF) continue;
		kept.push(indices[i], indices[i + 1], indices[i + 2]);
	}
	geometry.setIndex(kept);
	geometry.computeVertexNormals();
	const ground = new THREE.Mesh(geometry, groundMaterial);
	ground.rotation.x = -Math.PI / 2;
	field.add(ground);
	const g = builder(field, materials);
	const signboards = storeSigns();
	const rand = seeded(410);
	// Streets and sidewalks continue past the playable boundary into fog-covered city blocks.
	for (const side of [-1, 1]) {
		for (let along = -WORLD_HALF - 25; along <= WORLD_HALF + 25; along += 23) {
			for (const axis of [0, 1]) {
				const edge = side * (WORLD_HALF + 24 + rand() * 30);
				const x = axis ? along : edge;
				const z = axis ? edge : along;
				if (x > WORLD_HALF - 45 && z > WORLD_HALF) continue;
				if (
					ROAD_X.some((r) => Math.abs(x - r) < 12) ||
					ROAD_Z.some((r) => Math.abs(z - r) < 12)
				)
					continue;
				ruin(
					g,
					{ x, z, w: 10 + rand() * 7, d: 10 + rand() * 7, h: 9 + rand() * 14 },
					Math.floor(rand() * 24),
					rand,
					signboards,
				);
			}
		}
	}
	addHarbor(field, g, rand);
	populate(g, signboards);
	streetscape(g, rand, signboards);
	g.finish();
	field.add(signboards.mesh());
	field.traverse((node) => {
		if (node.isMesh) {
			node.receiveShadow = true;
			node.castShadow = node !== ground && node.name !== "Harbor water";
		}
	});
	scene.add(field);
	const soilReady = new THREE.ImageLoader()
		.loadAsync("/environment/textures/city-soil.png")
		.then((image) => {
			const previous = groundMaterial.map;
			groundMaterial.map = groundTexture(image);
			previous.dispose();
		})
		.catch(() => {
			/* Retain the procedural surface if the private pack is absent. */
		});
	field.userData.assetsReady = Promise.all([loadCityAssets(field), soilReady]);
	return field;
}

// A tapered armored hull with a flat flight deck, a starboard island and twin lift nacelles.
function hull(group, outline, yTop, yBottom, taper, deckColor, armorColor) {
	const top = outline.map(([x, z]) => [x, yTop, z]);
	const bottom = outline.map(([x, z]) => [x * taper, yBottom, z * taper]);
	const triangles = [],
		colors = [];
	function face(a, b, c, color) {
		const tint = new THREE.Color(color);
		triangles.push(...a, ...b, ...c);
		for (let i = 0; i < 3; i++) colors.push(tint.r, tint.g, tint.b);
	}
	for (let i = 0; i < outline.length; i++) {
		const j = (i + 1) % outline.length;
		face([0, yTop, 0], top[i], top[j], deckColor);
		face([0, yBottom, 0], bottom[j], bottom[i], armorColor);
		face(top[i], bottom[i], bottom[j], armorColor);
		face(top[i], bottom[j], top[j], armorColor);
	}
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute(
		"position",
		new THREE.Float32BufferAttribute(triangles, 3),
	);
	geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
	geometry.computeVertexNormals();
	const mesh = new THREE.Mesh(
		geometry,
		new THREE.MeshStandardMaterial({
			vertexColors: true,
			roughness: 0.68,
			metalness: 0.25,
			side: THREE.DoubleSide,
		}),
	);
	group.add(mesh);
}

export function createCarrier() {
	const carrier = new THREE.Group();
	carrier.name = "Wings of Victory";
	const outline = [
		[9, 0],
		[7.6, -1.65],
		[3, -2.35],
		[0.8, -3.15],
		[-5.8, -3.15],
		[-7.8, -2],
		[-7.8, 1.9],
		[-6.1, 2.95],
		[3.5, 2.55],
		[7.6, 1.4],
	];
	hull(carrier, outline, 0.36, -1.04, 0.86, "#454d55", "#68747a");
	const g = builder(carrier);
	const { box, post, beam, add } = g;
	const trim = "#d0d5d2",
		dark = "#36424c",
		steel = "#6e7a80",
		amber = "#dba754",
		blue = "#81d6ed";
	// Broad silver-edged pontoons surround the darker central flight deck.
	for (const side of [-1, 1]) {
		const pod = new THREE.Group();
		hull(
			pod,
			[
				[6.2, 0],
				[4, -0.72],
				[-3.05, -0.84],
				[-4.55, -0.5],
				[-4.55, 0.58],
				[-3.05, 0.84],
				[3.9, 0.72],
			],
			0.19,
			-0.69,
			0.88,
			"#a0acb1",
			"#626e79",
		);
		pod.position.set(-1, -0.9, side * 4.05);
		carrier.add(pod);
		for (const x of [-4.7, 0.9]) {
			beam([x, -0.58, side * 1.5], [x - 1.5, -1.03, side * 3.9], 0.61, dark);
			post(x - 0.8, -1.57, side * 4.03, 1.14, 0.48, 1.14, dark);
			post(x - 0.8, -1.85, side * 4.03, 0.86, 0.11, 0.86, blue);
		}
		for (let i = 0; i < 4; i++)
			box(-4.6 + i * 1.3, -0.68, side * 4.05, 0.77, 0.07, 0.58, "#58646b");
		beam([-6.8, 0.41, side * 2.58], [-0.2, 0.41, side * 2.58], 0.13, trim);
		beam([0.1, 0.41, side * 2.45], [6.7, 0.41, side * 1.4], 0.115, trim);
		for (let i = 0; i < 7; i++)
			box(
				-5.85 + i * 0.38,
				0.435,
				side * 2.45,
				0.14,
				0.05,
				0.3,
				amber,
				0,
				0.48,
			);
		for (let i = 0; i < 4; i++)
			box(
				2.4 + i * 0.56,
				-0.15,
				side * (2.47 - i * 0.14),
				0.33,
				0.14,
				0.15,
				blue,
				0,
				side * 0.2,
			);
	}
	// Landing stripe, threshold bars and armored elevator.
	box(-1.3, 0.38, 0.36, 9.5, 0.045, 1.72, "#555f66");
	for (const z of [-0.54, 1.26]) box(-1.36, 0.425, z, 9.85, 0.038, 0.09, trim);
	for (let i = 0; i < 7; i++)
		box(-5.3 + i * 1.31, 0.434, 0.36, 0.65, 0.045, 0.09, trim);
	for (let i = 0; i < 5; i++)
		box(-6.57, 0.42, -0.15 + i * 0.27, 0.57, 0.038, 0.12, trim);
	box(-4.6, 0.4, -1.66, 1.96, 0.06, 1.16, "#889298");
	box(-4.6, 0.45, -1.66, 1.55, 0.04, 0.85, "#505a63");
	// Layered island, tinted bridge windows, panels and radar mast.
	box(-0.7, 0.79, -1.57, 3.55, 0.86, 1.28, "#69737c");
	box(-1.05, 1.41, -1.58, 2.25, 0.65, 0.98, "#879198");
	box(-0.72, 1.83, -1.58, 1.73, 0.34, 1.15, "#566974");
	for (let i = 0; i < 5; i++)
		box(-1.38 + i * 0.28, 1.87, -0.99, 0.2, 0.15, 0.05, "#94b7c1");
	box(-0.72, 2.05, -1.58, 2, 0.13, 1.3, "#b2bac0");
	post(-1.47, 2.54, -1.59, 0.1, 1.6, 0.1, steel);
	box(-1.47, 3.19, -1.59, 1.38, 0.13, 0.18, trim);
	box(-1.47, 2.86, -1.59, 0.92, 0.08, 0.14, steel);
	for (const x of [3.52, -5.6]) {
		add("hood", x, 0.64, -1.45, 1.2, 0.51, 0.9, steel, 0, Math.PI / 4);
		beam([x + 0.2, 0.82, -1.45], [x + 1, 0.91, -1.45], 0.11, steel);
	}
	g.finish();
	return carrier;
}
