import {
	Color3,
	EngineStore,
	Matrix,
	Mesh,
	MeshBuilder,
	PBRMaterial,
	Quaternion,
	TransformNode,
	Vector3,
	VertexData,
} from "@babylonjs/core";

export { createRegionWorld as createWorld } from "./region-world.js";

function hexToLinearRGBA(hex) {
	const linear = Color3.FromHexString(hex).toLinearSpace();
	return [linear.r, linear.g, linear.b, 1];
}

// Batch recurring shapes on the carrier with thin instances + per-instance colors.
function carrierBuilder(parent, scene) {
	const entries = new Map();
	const up = new Vector3(0, 1, 0);
	const pos = new Vector3();
	const scale = new Vector3();
	const quat = new Quaternion();

	const mat = new PBRMaterial("carrierDetailMat", scene);
	mat.albedoColor = Color3.White();
	mat.roughness = 0.89;
	mat.metallic = 0;

	function push(kind, matrix, color) {
		if (!entries.has(kind)) entries.set(kind, []);
		entries.get(kind).push([matrix, hexToLinearRGBA(color)]);
	}

	function add(kind, x, y, z, w, h, d, color, rx = 0, ry = 0, rz = 0) {
		pos.set(x, y, z);
		scale.set(w, h, d);
		Quaternion.RotationYawPitchRollToRef(ry, rx, rz, quat);
		push(kind, Matrix.Compose(scale, quat, pos), color);
	}

	function beam(a, b, width, color) {
		const start = new Vector3(a[0], a[1], a[2]);
		const end = new Vector3(b[0], b[1], b[2]);
		const axis = end.subtract(start);
		const len = axis.length();
		if (len < 1e-6) return;
		Vector3.LerpToRef(start, end, 0.5, pos);
		scale.set(width, len, width);
		Quaternion.FromUnitVectorsToRef(up, axis.scaleInPlace(1 / len), quat);
		push("box", Matrix.Compose(scale, quat, pos), color);
	}

	function createShape(kind) {
		if (kind === "post") {
			return MeshBuilder.CreateCylinder(
				"carrierPosts",
				{ diameter: 1, height: 1, tessellation: 8 },
				scene,
			);
		}
		if (kind === "hood") {
			return MeshBuilder.CreateCylinder(
				"carrierHoods",
				{ diameterTop: 0.64, diameterBottom: 1, height: 1, tessellation: 4 },
				scene,
			);
		}
		return MeshBuilder.CreateBox("carrierBoxes", { size: 1 }, scene);
	}

	function finish() {
		for (const [kind, items] of entries) {
			const mesh = createShape(kind);
			mesh.convertToFlatShadedMesh();
			mesh.material = mat;
			mesh.parent = parent;
			const matrices = new Float32Array(items.length * 16);
			const colors = new Float32Array(items.length * 4);
			for (let i = 0; i < items.length; i++) {
				const [matrix, rgba] = items[i];
				matrix.copyToArray(matrices, i * 16);
				colors[i * 4] = rgba[0];
				colors[i * 4 + 1] = rgba[1];
				colors[i * 4 + 2] = rgba[2];
				colors[i * 4 + 3] = rgba[3];
			}
			mesh.thinInstanceSetBuffer("matrix", matrices, 16, true);
			mesh.thinInstanceSetBuffer("color", colors, 4, true);
			mesh.thinInstanceRefreshBoundingInfo(true);
		}
	}

	return {
		add,
		beam,
		finish,
		box: (...a) => add("box", ...a),
		post: (...a) => add("post", ...a),
	};
}

// A tapered armored hull with a flat flight deck, a starboard island and twin lift nacelles.
function hull(parent, scene, outline, yTop, yBottom, taper, deckColor, armorColor) {
	const top = outline.map(([x, z]) => [x, yTop, z]);
	const bottom = outline.map(([x, z]) => [x * taper, yBottom, z * taper]);
	const positions = [];
	const colors = [];
	const deckRGBA = hexToLinearRGBA(deckColor);
	const armorRGBA = hexToLinearRGBA(armorColor);

	function face(a, b, c, rgba) {
		positions.push(...a, ...b, ...c);
		for (let i = 0; i < 3; i++) {
			colors.push(rgba[0], rgba[1], rgba[2], rgba[3]);
		}
	}

	for (let i = 0; i < outline.length; i++) {
		const j = (i + 1) % outline.length;
		face([0, yTop, 0], top[i], top[j], deckRGBA);
		face([0, yBottom, 0], bottom[j], bottom[i], armorRGBA);
		face(top[i], bottom[i], bottom[j], armorRGBA);
		face(top[i], bottom[j], top[j], armorRGBA);
	}

	const vertexCount = positions.length / 3;
	const indices = new Uint32Array(vertexCount);
	for (let i = 0; i < vertexCount; i++) indices[i] = i;

	const normals = new Float32Array(positions.length);
	VertexData.ComputeNormals(positions, indices, normals, {
		useRightHandedSystem: scene.useRightHandedSystem,
	});

	const vertexData = new VertexData();
	vertexData.positions = positions;
	vertexData.indices = indices;
	vertexData.normals = normals;
	vertexData.colors = colors;

	const mesh = new Mesh("carrierHull", scene);
	vertexData.applyToMesh(mesh);
	mesh.useVertexColors = true;

	const mat = new PBRMaterial("carrierHullMat", scene);
	mat.albedoColor = Color3.White();
	mat.roughness = 0.68;
	mat.metallic = 0.25;
	mat.backFaceCulling = false;
	mesh.material = mat;
	mesh.parent = parent;
	return mesh;
}

export function createCarrier(scene = EngineStore.LastCreatedScene) {
	if (!scene) {
		throw new Error("createCarrier requires an active Babylon Scene.");
	}
	const carrier = new TransformNode("Wings of Victory", scene);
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
	hull(carrier, scene, outline, 0.36, -1.04, 0.86, "#454d55", "#68747a");
	const g = carrierBuilder(carrier, scene);
	const { box, post, beam, add } = g;
	const trim = "#d0d5d2";
	const dark = "#36424c";
	const steel = "#6e7a80";
	const amber = "#dba754";
	const blue = "#81d6ed";

	// Broad silver-edged pontoons surround the darker central flight deck.
	for (const side of [-1, 1]) {
		const pod = new TransformNode(`carrierPod_${side > 0 ? "R" : "L"}`, scene);
		hull(
			pod,
			scene,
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
		pod.parent = carrier;
		for (const x of [-4.7, 0.9]) {
			beam([x, -0.58, side * 1.5], [x - 1.5, -1.03, side * 3.9], 0.61, dark);
			post(x - 0.8, -1.57, side * 4.03, 1.14, 0.48, 1.14, dark);
			post(x - 0.8, -1.85, side * 4.03, 0.86, 0.11, 0.86, blue);
		}
		for (let i = 0; i < 4; i++) {
			box(-4.6 + i * 1.3, -0.68, side * 4.05, 0.77, 0.07, 0.58, "#58646b");
		}
		beam([-6.8, 0.41, side * 2.58], [-0.2, 0.41, side * 2.58], 0.13, trim);
		beam([0.1, 0.41, side * 2.45], [6.7, 0.41, side * 1.4], 0.115, trim);
		for (let i = 0; i < 7; i++) {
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
		}
		for (let i = 0; i < 4; i++) {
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
	}

	// Landing stripe, threshold bars and armored elevator.
	box(-1.3, 0.38, 0.36, 9.5, 0.045, 1.72, "#555f66");
	for (const z of [-0.54, 1.26]) box(-1.36, 0.425, z, 9.85, 0.038, 0.09, trim);
	for (let i = 0; i < 7; i++) {
		box(-5.3 + i * 1.31, 0.434, 0.36, 0.65, 0.045, 0.09, trim);
	}
	for (let i = 0; i < 5; i++) {
		box(-6.57, 0.42, -0.15 + i * 0.27, 0.57, 0.038, 0.12, trim);
	}
	box(-4.6, 0.4, -1.66, 1.96, 0.06, 1.16, "#889298");
	box(-4.6, 0.45, -1.66, 1.55, 0.04, 0.85, "#505a63");

	// Layered island, tinted bridge windows, panels and radar mast.
	box(-0.7, 0.79, -1.57, 3.55, 0.86, 1.28, "#69737c");
	box(-1.05, 1.41, -1.58, 2.25, 0.65, 0.98, "#879198");
	box(-0.72, 1.83, -1.58, 1.73, 0.34, 1.15, "#566974");
	for (let i = 0; i < 5; i++) {
		box(-1.38 + i * 0.28, 1.87, -0.99, 0.2, 0.15, 0.05, "#94b7c1");
	}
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
