import * as THREE from "three";
import { OBSTACLES } from "../shared/world.js";

// Add textured leaf volumes to the original extracted trunks. Leaves are visual;
// only the narrow trunk proxy blocks movement and shots.
export async function addForestCanopies(parent) {
	const map = await new THREE.TextureLoader().loadAsync(
		"/environment/textures/forest-canopy.png",
	);
	map.colorSpace = THREE.SRGBColorSpace;
	map.anisotropy = 4;
	const material = new THREE.MeshStandardMaterial({
		map,
		roughness: 0.95,
		color: 0x718c58,
	});
	const geometry = new THREE.IcosahedronGeometry(1, 1),
		pose = new THREE.Object3D(),
		chunks = new Map();
	for (const o of OBSTACLES.filter((o) => o.canopy)) {
		const key = Math.floor(o.x / 72) + "," + Math.floor(o.z / 72);
		if (!chunks.has(key)) chunks.set(key, []);
		chunks.get(key).push(o);
	}
	for (const batch of chunks.values()) {
		const mesh = new THREE.InstancedMesh(geometry, material, batch.length * 3);
		mesh.name = "Forest leaf canopy";
		batch.forEach((o, i) => {
			const s = o.assetScale;
			for (let j = 0; j < 3; j++) {
				pose.position.set(
					o.x + (j - 1) * 2 * s,
					o.assetY + (5.7 + (j === 1 ? 1 : 0)) * s,
					o.z + (j % 2 ? -0.4 : 1) * s,
				);
				pose.scale.set(
					(j === 1 ? 3.2 : 2.6) * s,
					(j === 1 ? 2.2 : 1.7) * s,
					2.8 * s,
				);
				pose.rotation.set(0, j * 0.9 + i * 0.2, 0.1 * (j - 1));
				pose.updateMatrix();
				mesh.setMatrixAt(i * 3 + j, pose.matrix);
			}
		});
		mesh.computeBoundingSphere();
		mesh.castShadow = true;
		mesh.receiveShadow = true;
		parent.add(mesh);
	}
}
