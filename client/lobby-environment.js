import {
	Color3,
	Color4,
	DirectionalLight,
	DynamicTexture,
	HemisphericLight,
	Matrix,
	Mesh,
	MeshBuilder,
	PBRMaterial,
	Quaternion,
	Scene,
	ShadowGenerator,
	StandardMaterial,
	TransformNode,
	Vector3,
} from "@babylonjs/core";
import { urbanMaterials } from "./city-materials.js";
import { seeded } from "./field-surface.js";
import { createFloodedBuilding } from "./flooded-building.js";
import { createHarborWater } from "./harbor-water.js";
import { createCarrier } from "./world.js";

export const PARTY_POSITIONS = [
	[-3.9, 0, -1.8],
	[-2.05, 0, -0.65],
	[0, 0, 1.15],
	[2.05, 0, -0.65],
	[3.9, 0, -1.8],
];

function hexToLinearRGBA(hex) {
	const linear = Color3.FromHexString(hex).toLinearSpace();
	return [linear.r, linear.g, linear.b, 1];
}

export function createLobbyEnvironment(scene) {
	const bgColor = Color3.FromHexString("#8aa9b8");
	scene.clearColor = new Color4(bgColor.r, bgColor.g, bgColor.b, 1);
	scene.fogMode = Scene.FOGMODE_LINEAR;
	scene.fogColor = Color3.FromHexString("#c5d6d4");
	scene.fogStart = 38;
	scene.fogEnd = 140;

	const random = seeded(712);
	const surface = urbanMaterials(scene);

	const skyTexture = new DynamicTexture(
		"lobbySkyTex",
		{ width: 1536, height: 768 },
		scene,
		false,
	);
	const skyPaint = skyTexture.getContext();
	const gradient = skyPaint.createLinearGradient(0, 0, 0, 768);
	gradient.addColorStop(0, "#23669b");
	gradient.addColorStop(0.46, "#7cb1c8");
	gradient.addColorStop(0.56, "#d5dcd1");
	gradient.addColorStop(1, "#bad2d5");
	skyPaint.fillStyle = gradient;
	skyPaint.fillRect(0, 0, 1536, 768);
	for (let i = 0; i < 110; i++) {
		const x = random() * 1536,
			y = 170 + random() * 200,
			r = 20 + random() * 65;
		const cloud = skyPaint.createRadialGradient(0, 0, 0, 0, 0, r);
		cloud.addColorStop(0, "#fff9e96b");
		cloud.addColorStop(1, "#fff9e900");
		skyPaint.fillStyle = cloud;
		skyPaint.save();
		skyPaint.translate(x, y);
		skyPaint.scale(2.9, 0.55);
		skyPaint.fillRect(-r, -r, r * 2, r * 2);
		skyPaint.restore();
	}
	skyTexture.update(true);

	const skyMat = new StandardMaterial("lobbySkyMat", scene);
	skyMat.emissiveTexture = skyTexture;
	skyMat.disableLighting = true;
	skyMat.fogEnabled = false;
	const sky = MeshBuilder.CreateSphere(
		"lobbySky",
		{ diameter: 300, segments: 24, sideOrientation: Mesh.BACKSIDE },
		scene,
	);
	sky.material = skyMat;
	sky.isPickable = false;

	const ambient = new HemisphericLight(
		"lobbyAmbient",
		new Vector3(0, 1, 0),
		scene,
	);
	ambient.diffuse = Color3.FromHexString("#d8edff");
	ambient.groundColor = Color3.FromHexString("#7d8a87");
	ambient.intensity = 2.5;

	const sun = new DirectionalLight(
		"lobbySun",
		new Vector3(12, -20, -12).normalize(),
		scene,
	);
	sun.position.set(-12, 20, 12);
	sun.diffuse = Color3.FromHexString("#fff1cc");
	sun.specular = Color3.FromHexString("#fff1cc");
	sun.intensity = 2.7;
	sun.autoCalcShadowZBounds = false;
	sun.autoUpdateExtends = false;
	sun.orthoLeft = -12;
	sun.orthoRight = 12;
	sun.orthoTop = 10;
	sun.orthoBottom = -10;
	sun.shadowMinZ = 1;
	sun.shadowMaxZ = 55;

	const shadowGenerator = new ShadowGenerator(2048, sun);
	shadowGenerator.normalBias = 0.035;
	shadowGenerator.usePercentageCloserFiltering = true;
	scene.metadata = scene.metadata ?? {};
	scene.userData = scene.metadata;
	scene.metadata.shadowGenerator = shadowGenerator;

	// Lightweight box nodes are baked into thin-instance batches per layer after composition.
	const stagedBoxes = [];
	let cityPhase = false;
	function box(x, y, z, w, h, d, color) {
		const node = new TransformNode("lobbyBoxTmp", scene);
		node.position.set(x, y, z);
		node.scaling.set(w, h, d);
		node.metadata = {
			color,
			lobbyLayer: cityPhase ? "city" : "stage",
			bakedMatrix: null,
		};
		stagedBoxes.push(node);
		return node;
	}
	function bakeGroup(group) {
		group.computeWorldMatrix(true);
		for (const child of [...group.getChildren(undefined, true)]) {
			child.computeWorldMatrix(true);
			if (child.metadata) {
				child.metadata.bakedMatrix = child.getWorldMatrix().clone();
			}
			child.parent = null;
		}
		group.dispose();
	}

	// The terrace extends under the camera, while the city and harbor fill the horizon.
	const terrace = MeshBuilder.CreateBox(
		"lobbyTerrace",
		{ width: 32, height: 0.8, depth: 30 },
		scene,
	);
	terrace.position.set(0, -0.46, 4);
	const terraceMat = new PBRMaterial("lobbyTerraceMat", scene);
	terraceMat.albedoColor = Color3.FromHexString("#6e808b");
	const terraceMap = surface.concreteTexture;
	terraceMap.uScale = 12;
	terraceMap.vScale = 12;
	terraceMat.albedoTexture = terraceMap;
	terraceMat.roughness = 0.56;
	terraceMat.metallic = 0.15;
	terrace.material = terraceMat;
	terrace.receiveShadows = true;
	shadowGenerator.addShadowCaster(terrace);

	for (let x = -16; x <= 16; x += 3)
		box(x, -0.049, 3, 0.014, 0.012, 30, "#859c9e");
	for (let z = -10; z <= 18; z += 3)
		box(0, -0.047, z, 32, 0.012, 0.014, "#859c9e");
	for (const x of [-10, 10]) {
		box(x, 0.38, -5, 10, 0.75, 0.8, "#b8c1bc");
		box(x, 0.8, -5, 10, 0.1, 0.94, "#d9d9c8");
	}

	const bushMatrices = [];
	const tmpPos = new Vector3();
	const tmpScale = new Vector3(1, 1, 1);
	const identityQuat = Quaternion.Identity();
	for (const x of [-7.3, 7.3]) {
		box(x, 0.35, -3.7, 1.4, 0.7, 3.4, "#929f99");
		box(x, 0.73, -3.7, 1.3, 0.08, 3.25, "#405650");
		for (let i = 0; i < 12; i++) {
			tmpPos.set(x + Math.sin(i * 8) * 0.3, 0.93, -5 + i * 0.25);
			bushMatrices.push(Matrix.Compose(tmpScale, identityQuat, tmpPos));
		}
	}
	const bushMesh = MeshBuilder.CreateIcoSphere(
		"lobbyPlanterBushes",
		{ radius: 0.44, subdivisions: 1 },
		scene,
	);
	bushMesh.convertToFlatShadedMesh();
	const bushMat = new PBRMaterial("lobbyPlanterBushMat", scene);
	bushMat.albedoColor = Color3.FromHexString("#65826b");
	bushMat.roughness = 0.85;
	bushMat.metallic = 0;
	bushMesh.material = bushMat;
	bushMesh.receiveShadows = true;
	const bushBuf = new Float32Array(bushMatrices.length * 16);
	for (let i = 0; i < bushMatrices.length; i++) {
		bushMatrices[i].copyToArray(bushBuf, i * 16);
	}
	bushMesh.thinInstanceSetBuffer("matrix", bushBuf, 16, true);
	bushMesh.thinInstanceRefreshBoundingInfo(true);
	shadowGenerator.addShadowCaster(bushMesh);

	const ruins = [
		{ x: -13, z: -24, w: 3.6, d: 4.8, h: 9, lean: -0.18, sink: 1.9 },
		{ x: -6, z: -38, w: 4.4, d: 5, h: 11, lean: 0.24, sink: 3.2 },
		{ x: 6, z: -30, w: 3.8, d: 4.5, h: 8, lean: -0.3, sink: 2.4 },
		{ x: 15, z: -43, w: 4.2, d: 5.2, h: 13, lean: 0.12, sink: 3.5 },
		{ x: -21, z: -45, w: 5, d: 5, h: 7, lean: -0.38, sink: 2.6 },
	];
	const footprints = ruins.map(({ x, z, w, d }) => ({
		x,
		z,
		w: w + 1,
		d: d + 1,
	}));
	for (const x of [23, 34, 45]) footprints.push({ x, z: -16, w: 8, d: 12 });
	const water = createHarborWater(scene, footprints);
	const sea = water.mesh;

	cityPhase = true;
	for (const [index, ruin] of ruins.entries()) {
		const group = createFloodedBuilding(box, ruin, index, scene);
		bakeGroup(group);
	}

	// Uneven city blocks recede into the haze instead of forming a flat skyline row.
	const cityClusters = [
		{ x: -46, z: -88, count: 5 },
		{ x: -24, z: -103, count: 4 },
		{ x: -3, z: -86, count: 6 },
		{ x: 22, z: -108, count: 5 },
		{ x: 44, z: -84, count: 5 },
	];
	for (const cluster of cityClusters) {
		for (let n = 0; n < cluster.count; n++) {
			const w = 2.7 + random() * 3.4,
				d = 3.5 + random() * 4,
				h = 4 + random() * 16;
			const block = new TransformNode("lobbyCityBlockTmp", scene);
			function cityPart(x, y, z, width, height, depth, color) {
				const part = box(x, y, z, width, height, depth, color);
				part.parent = block;
			}
			cityPart(0, h / 2 - 1, 0, w, h, d, n % 3 ? "#a4b1af" : "#748b96");
			const columns = Math.max(2, Math.floor(w / 0.9));
			for (let f = 1; f < h - 0.2; f += 1.3) {
				for (let col = 0; col < columns; col++) {
					if (random() < 0.18) continue;
					cityPart(
						(col - (columns - 1) / 2) * (w / columns),
						f - 1,
						d / 2 + 0.025,
						0.52,
						0.67,
						0.04,
						"#506c7b",
					);
				}
				cityPart(0, f + 0.12, d / 2 + 0.07, w, 0.12, 0.12, "#afbab3");
			}
			cityPart(w * 0.2, h - 1, d * 0.25, w * 0.35, 0.7, d * 0.3, "#778b91");
			if (random() > 0.5)
				cityPart(-w * 0.25, h - 0.5, 0, 0.18, 1.6, 0.18, "#85999d");
			block.position.set(
				cluster.x + (random() - 0.5) * 18,
				0,
				cluster.z + (random() - 0.5) * 24,
			);
			block.rotation.y = (random() - 0.5) * 0.6;
			bakeGroup(block);
		}
	}

	// Warehouse district on the left, weathered apartment blocks further inland.
	for (let i = 0; i < 17; i++) {
		const x = -21 - i * 2.7,
			z = -30 - (i % 4) * 5,
			h = 4 + ((i * 7) % 11);
		box(x, h / 2 - 1, z, 2.8, h, 3.5, i % 3 ? "#71858c" : "#9eaaa7");
		for (let floor = 1; floor < h; floor += 1.4)
			for (let col = -1; col <= 1; col++)
				box(
					x + col * 0.74,
					floor - 0.1,
					z + 1.77,
					0.48,
					0.65,
					0.045,
					"#435b68",
				);
		box(x - 0.8, h + 0.15 - 1, z, 0.16, 0.9, 0.17, "#777f7a");
	}
	for (const x of [23, 34, 45]) {
		box(x, -0.1, -16, 8, 1.4, 12, "#768887");
		for (const side of [-1, 1]) {
			box(x + side * 2.6, 5, -17, 0.32, 10, 0.32, "#b39a64");
			box(x + side * 2.6, 10, -22, 0.35, 0.35, 15, "#c3b078");
		}
		box(x, 10, -17, 6, 0.4, 0.4, "#d1b776");
		box(x, 7.3, -22, 0.08, 5, 0.08, "#536774");
		box(x, 4.4, -22, 0.65, 0.4, 0.6, "#586567");
	}
	cityPhase = false;

	const carrier = createCarrier(scene);
	carrier.scaling.setAll(0.9);
	carrier.position.set(15, 7, -58);
	carrier.rotation.y = 0.2;

	// Low foreground planting and utility details frame the squad.
	const leafMatrices = [];
	for (const side of [-1, 1]) {
		box(side * 11, 0.18, 3, 3, 0.4, 13, "#718a85");
		for (let i = 0; i < 85; i++) {
			tmpPos.set(
				side * (9.5 + random() * 3),
				0.3 + random() * 0.6,
				-4 + random() * 15,
			);
			tmpScale.set(1, 0.6 + random(), 1);
			leafMatrices.push(Matrix.Compose(tmpScale, identityQuat, tmpPos));
		}
		for (const z of [-3, 6]) {
			box(side * 8, 0.6, z, 0.2, 1.2, 0.2, "#45626c");
			box(side * 8, 1.22, z, 0.26, 0.08, 0.26, "#d3c394");
			box(side * 8, 0.7, z - 0.11, 0.08, 0.13, 0.05, "#c5d9be");
		}
	}
	const leafMesh = MeshBuilder.CreateIcoSphere(
		"lobbyFoliageLeaves",
		{ radius: 0.44, subdivisions: 1 },
		scene,
	);
	const leafMat = new PBRMaterial("lobbyLeafMat", scene);
	leafMat.albedoColor = Color3.FromHexString("#496c52");
	leafMat.roughness = 1;
	leafMat.metallic = 0;
	leafMesh.material = leafMat;
	const leafBuf = new Float32Array(leafMatrices.length * 16);
	for (let i = 0; i < leafMatrices.length; i++) {
		leafMatrices[i].copyToArray(leafBuf, i * 16);
	}
	leafMesh.thinInstanceSetBuffer("matrix", leafBuf, 16, true);
	leafMesh.thinInstanceRefreshBoundingInfo(true);
	shadowGenerator.addShadowCaster(leafMesh);

	for (const side of [-1, 1]) {
		box(side * 7.5, -0.015, 1.8, 0.08, 0.025, 12, "#c5b683");
		for (let i = 0; i < 8; i++)
			box(
				side * (7.7 + i * 0.12),
				-0.01,
				-1.4,
				0.07,
				0.035,
				0.45,
				i % 2 ? "#6d7370" : "#d1b765",
			);
	}

	const pads = PARTY_POSITIONS.map((pos, index) => {
		const group = new TransformNode(`lobbyPad_${index}`, scene);
		group.position.set(pos[0], pos[1], pos[2]);

		const base = MeshBuilder.CreateCylinder(
			`lobbyPadBase_${index}`,
			{
				diameterTop: 0.92 * 2,
				diameterBottom: 1.04 * 2,
				height: 0.12,
				tessellation: 64,
			},
			scene,
		);
		const baseMat = new PBRMaterial(`lobbyPadBaseMat_${index}`, scene);
		baseMat.albedoColor = Color3.FromHexString("#344f61");
		baseMat.metallic = 0.6;
		baseMat.roughness = 0.35;
		base.material = baseMat;
		base.receiveShadows = true;
		base.parent = group;

		const ring = MeshBuilder.CreateTorus(
			`lobbyPadRing_${index}`,
			{ diameter: 0.89 * 2, thickness: 0.024 * 2, tessellation: 72 },
			scene,
		);
		const ringMat = new StandardMaterial(`lobbyPadRingMat_${index}`, scene);
		ringMat.emissiveColor = Color3.FromHexString(
			index === 2 ? "#91eeff" : "#a9c5ce",
		);
		ringMat.disableLighting = true;
		ring.material = ringMat;
		ring.position.y = 0.071;
		ring.parent = group;

		const top = MeshBuilder.CreateDisc(
			`lobbyPadTop_${index}`,
			{ radius: 0.85, tessellation: 64, sideOrientation: Mesh.DOUBLESIDE },
			scene,
		);
		const topMat = new StandardMaterial(`lobbyPadTopMat_${index}`, scene);
		topMat.emissiveColor = Color3.FromHexString("#77d9ed");
		topMat.disableLighting = true;
		topMat.alpha = index === 2 ? 0.22 : 0.055;
		topMat.disableDepthWrite = true;
		topMat.backFaceCulling = false;
		top.material = topMat;
		top.rotation.x = Math.PI / 2;
		top.position.y = 0.063;
		top.parent = group;

		return { group, ring, top };
	});

	// Bake all staged boxes into two thin-instanced meshes (stage & city) with per-instance colors.
	const cityRoot = new TransformNode("Lobby background city", scene);
	const boxMat = new PBRMaterial("lobbyBoxBatchMat", scene);
	boxMat.albedoColor = Color3.White();
	boxMat.roughness = 0.82;
	boxMat.metallic = 0;

	const buckets = { stage: [], city: [] };
	for (const node of stagedBoxes) {
		const mat = node.metadata.bakedMatrix ?? node.computeWorldMatrix(true).clone();
		buckets[node.metadata.lobbyLayer].push([
			mat,
			hexToLinearRGBA(node.metadata.color),
		]);
		node.dispose();
	}
	for (const [layer, entries] of Object.entries(buckets)) {
		if (!entries.length) continue;
		const batch = MeshBuilder.CreateBox(
			`lobbyBoxes_${layer}`,
			{ size: 1 },
			scene,
		);
		batch.material = boxMat;
		batch.receiveShadows = true;
		batch.metadata = { lobbyLayer: layer };
		batch.userData = batch.metadata;
		if (layer === "city") {
			batch.parent = cityRoot;
		} else {
			shadowGenerator.addShadowCaster(batch);
		}
		const matrices = new Float32Array(entries.length * 16);
		const colors = new Float32Array(entries.length * 4);
		for (let i = 0; i < entries.length; i++) {
			const [matrix, rgba] = entries[i];
			matrix.copyToArray(matrices, i * 16);
			colors[i * 4] = rgba[0];
			colors[i * 4 + 1] = rgba[1];
			colors[i * 4 + 2] = rgba[2];
			colors[i * 4 + 3] = rgba[3];
		}
		batch.thinInstanceSetBuffer("matrix", matrices, 16, true);
		batch.thinInstanceSetBuffer("color", colors, 4, true);
		batch.thinInstanceRefreshBoundingInfo(true);
	}

	const structuresFlat = new Array(64);
	return {
		pads,
		applyLayout(layout) {
			cityRoot.setEnabled(Boolean(layout.scene.cityVisible));
			cityRoot.position.set(
				layout.scene.cityX,
				layout.scene.cityY,
				layout.scene.cityZ,
			);
			cityRoot.scaling.setAll(layout.scene.cityScale);

			for (let i = 0; i < 16; i++) {
				const b = footprints[i];
				const o = i * 4;
				if (b && layout.scene.cityVisible) {
					structuresFlat[o] = b.x * layout.scene.cityScale + layout.scene.cityX;
					structuresFlat[o + 1] =
						b.z * layout.scene.cityScale + layout.scene.cityZ;
					structuresFlat[o + 2] = (b.w * layout.scene.cityScale) / 2;
					structuresFlat[o + 3] = (b.d * layout.scene.cityScale) / 2;
				} else {
					structuresFlat[o] = 1000;
					structuresFlat[o + 1] = 1000;
					structuresFlat[o + 2] = 0;
					structuresFlat[o + 3] = 0;
				}
			}
			water.setStructures(structuresFlat);

			ambient.intensity = layout.lighting.ambient;
			sun.intensity = layout.lighting.sun;
			sea.isVisible = Boolean(layout.scene.waterVisible);
			sea.position.y = layout.scene.waterY;
			carrier.setEnabled(Boolean(layout.scene.carrierVisible));
			carrier.position.set(
				layout.scene.carrierX,
				layout.scene.carrierY,
				layout.scene.carrierZ,
			);
			carrier.scaling.setAll(layout.scene.carrierScale);
		},
		update(time) {
			water.update(time);
		},
	};
}
