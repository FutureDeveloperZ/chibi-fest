import { createFloodedBuilding } from "./flooded-building.js";
import { createHarborWater } from "./harbor-water.js";
import * as THREE from "three";
import { urbanMaterials } from "./city-materials.js";
import { seeded } from "./field-surface.js";
import { createCarrier } from "./world.js";

export const PARTY_POSITIONS = [
	[-3.9, 0, -1.8],
	[-2.05, 0, -0.65],
	[0, 0, 1.15],
	[2.05, 0, -0.65],
	[3.9, 0, -1.8],
];

export function createLobbyEnvironment(scene) {
	scene.background = new THREE.Color("#8aa9b8");
	scene.fog = new THREE.Fog("#c5d6d4", 38, 140);
	const random = seeded(712);
	const surface = urbanMaterials();
	const skyCanvas = document.createElement("canvas");
	skyCanvas.width = 1536;
	skyCanvas.height = 768;
	const skyPaint = skyCanvas.getContext("2d");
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
	const skyTexture = new THREE.CanvasTexture(skyCanvas);
	skyTexture.colorSpace = THREE.SRGBColorSpace;
	const sky = new THREE.Mesh(
		new THREE.SphereGeometry(150, 48, 24),
		new THREE.MeshBasicMaterial({
			map: skyTexture,
			side: THREE.BackSide,
			fog: false,
		}),
	);
	scene.add(sky);
	const ambient = new THREE.HemisphereLight("#d8edff", "#7d8a87", 2.5);
	scene.add(ambient);
	const sun = new THREE.DirectionalLight("#fff1cc", 2.7);
	sun.position.set(-12, 20, 12);
	sun.castShadow = true;
	Object.assign(sun.shadow.camera, {
		left: -12,
		right: 12,
		top: 10,
		bottom: -10,
		near: 1,
		far: 55,
	});
	sun.shadow.mapSize.set(2048, 2048);
	sun.shadow.normalBias = 0.035;
	scene.add(sun);
	const geometry = new THREE.BoxGeometry();
	const materials = new Map();
	let cityPhase = false;
	function box(x, y, z, w, h, d, color) {
		if (!materials.has(color))
			materials.set(
				color,
				new THREE.MeshStandardMaterial({ color, roughness: 0.82 }),
			);
		const mesh = new THREE.Mesh(geometry, materials.get(color));
		mesh.position.set(x, y, z);
		mesh.scale.set(w, h, d);
		mesh.userData.lobbyLayer = cityPhase ? "city" : "stage";
		mesh.castShadow = true;
		mesh.receiveShadow = true;
		scene.add(mesh);
		return mesh;
	}
	// The terrace extends under the camera, while the city and harbor fill the horizon.
	const terrace = box(0, -0.46, 4, 32, 0.8, 30, "#6e808b");
	const terraceMap = surface.concrete.map.clone();
	terraceMap.repeat.set(12, 12);
	terrace.material = terrace.material.clone();
	terrace.material.map = terraceMap;
	terrace.material.roughness = 0.56;
	terrace.material.metalness = 0.15;
	for (let x = -16; x <= 16; x += 3)
		box(x, -0.049, 3, 0.014, 0.012, 30, "#859c9e");
	for (let z = -10; z <= 18; z += 3)
		box(0, -0.047, z, 32, 0.012, 0.014, "#859c9e");
	for (const x of [-10, 10]) {
		box(x, 0.38, -5, 10, 0.75, 0.8, "#b8c1bc");
		box(x, 0.8, -5, 10, 0.1, 0.94, "#d9d9c8");
	}
	for (const x of [-7.3, 7.3]) {
		box(x, 0.35, -3.7, 1.4, 0.7, 3.4, "#929f99");
		box(x, 0.73, -3.7, 1.3, 0.08, 3.25, "#405650");
		for (let i = 0; i < 12; i++) {
			const bush = new THREE.Mesh(
				new THREE.IcosahedronGeometry(0.44, 1),
				materials.get("#65826b") ??
					(() => {
						const m = new THREE.MeshStandardMaterial({
							color: "#65826b",
							flatShading: true,
						});
						materials.set("#65826b", m);
						return m;
					})(),
			);
			bush.position.set(x + Math.sin(i * 8) * 0.3, 0.93, -5 + i * 0.25);
			scene.add(bush);
		}
	}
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
		const group = createFloodedBuilding(box, ruin, index);
		scene.add(group);
		group.updateMatrixWorld(true);
		for (const mesh of [...group.children]) scene.attach(mesh);
		scene.remove(group);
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
			const block = new THREE.Group();
			function cityPart(x, y, z, width, height, depth, color) {
				block.add(box(x, y, z, width, height, depth, color));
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
			scene.add(block);
			block.updateMatrixWorld(true);
			for (const mesh of [...block.children]) scene.attach(mesh);
			scene.remove(block);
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
	const carrier = createCarrier();
	carrier.scale.setScalar(0.9);
	carrier.position.set(15, 7, -58);
	carrier.rotation.y = 0.2;
	scene.add(carrier);
	// Low foreground planting and utility details frame the squad.
	const leafMaterial = new THREE.MeshStandardMaterial({
		color: "#496c52",
		roughness: 1,
	});
	const leafGeometry = new THREE.IcosahedronGeometry(0.44, 1);
	for (const side of [-1, 1]) {
		box(side * 11, 0.18, 3, 3, 0.4, 13, "#718a85");
		for (let i = 0; i < 85; i++) {
			const leaf = new THREE.Mesh(leafGeometry, leafMaterial);
			leaf.position.set(
				side * (9.5 + random() * 3),
				0.3 + random() * 0.6,
				-4 + random() * 15,
			);
			leaf.scale.set(1, 0.6 + random(), 1);
			leaf.castShadow = true;
			scene.add(leaf);
		}
		for (const z of [-3, 6]) {
			box(side * 8, 0.6, z, 0.2, 1.2, 0.2, "#45626c");
			box(side * 8, 1.22, z, 0.26, 0.08, 0.26, "#d3c394");
			box(side * 8, 0.7, z - 0.11, 0.08, 0.13, 0.05, "#c5d9be");
		}
	}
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
		const group = new THREE.Group();
		group.position.fromArray(pos);
		const base = new THREE.Mesh(
			new THREE.CylinderGeometry(0.92, 1.04, 0.12, 64),
			new THREE.MeshStandardMaterial({
				color: "#344f61",
				metalness: 0.6,
				roughness: 0.35,
			}),
		);
		base.receiveShadow = true;
		group.add(base);
		const ring = new THREE.Mesh(
			new THREE.TorusGeometry(0.89, 0.024, 8, 72),
			new THREE.MeshBasicMaterial({
				color: index === 2 ? "#91eeff" : "#a9c5ce",
			}),
		);
		ring.rotation.x = Math.PI / 2;
		ring.position.y = 0.071;
		group.add(ring);
		const top = new THREE.Mesh(
			new THREE.CircleGeometry(0.85, 64),
			new THREE.MeshBasicMaterial({
				color: "#77d9ed",
				transparent: true,
				opacity: index === 2 ? 0.22 : 0.055,
				depthWrite: false,
			}),
		);
		top.rotation.x = -Math.PI / 2;
		top.position.y = 0.063;
		group.add(top);
		scene.add(group);
		return { group, ring, top };
	});
	// Batch repeated static geometry after composing the environment.
	const groups = new Map();
	for (const mesh of [...scene.children]) {
		if (!mesh.isMesh || mesh === sky || mesh === sea) continue;
		const key =
			mesh.geometry.uuid + mesh.material.uuid + mesh.userData.lobbyLayer;
		if (!groups.has(key)) groups.set(key, []);
		groups.get(key).push(mesh);
	}
	for (const meshes of groups.values()) {
		if (meshes.length < 2) continue;
		const batch = new THREE.InstancedMesh(
			meshes[0].geometry,
			meshes[0].material,
			meshes.length,
		);
		batch.userData.lobbyLayer = meshes[0].userData.lobbyLayer;
		batch.castShadow = meshes[0].castShadow;
		batch.receiveShadow = meshes[0].receiveShadow;
		meshes.forEach((mesh, i) => {
			mesh.updateMatrix();
			batch.setMatrixAt(i, mesh.matrix);
			scene.remove(mesh);
		});
		batch.computeBoundingSphere();
		scene.add(batch);
	}
	const cityRoot = new THREE.Group();
	cityRoot.name = "Lobby background city";
	scene.add(cityRoot);
	for (const node of [...scene.children])
		if (node.userData.lobbyLayer === "city") cityRoot.attach(node);
	return {
		pads,
		applyLayout(layout) {
			cityRoot.visible = layout.scene.cityVisible;
			cityRoot.position.set(
				layout.scene.cityX,
				layout.scene.cityY,
				layout.scene.cityZ,
			);
			cityRoot.scale.setScalar(layout.scene.cityScale);
			const shapes = sea.material.uniforms.structures.value;
			for (let i = 0; i < shapes.length; i++) {
				const b = footprints[i];
				if (b && layout.scene.cityVisible)
					shapes[i].set(
						b.x * layout.scene.cityScale + layout.scene.cityX,
						b.z * layout.scene.cityScale + layout.scene.cityZ,
						(b.w * layout.scene.cityScale) / 2,
						(b.d * layout.scene.cityScale) / 2,
					);
				else shapes[i].set(1000, 1000, 0, 0);
			}

			ambient.intensity = layout.lighting.ambient;
			sun.intensity = layout.lighting.sun;
			sea.visible = layout.scene.waterVisible;
			sea.position.y = layout.scene.waterY;
			carrier.visible = layout.scene.carrierVisible;
			carrier.position.set(
				layout.scene.carrierX,
				layout.scene.carrierY,
				layout.scene.carrierZ,
			);
			carrier.scale.setScalar(layout.scene.carrierScale);
		},
		update(time) {
			water.update(time);
		},
	};
}
