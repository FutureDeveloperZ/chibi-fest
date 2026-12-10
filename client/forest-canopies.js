import {
	Color3,
	Matrix,
	MeshBuilder,
	PBRMaterial,
	Quaternion,
	Texture,
	Vector3,
} from "@babylonjs/core";
import { OBSTACLES } from "../shared/world.js";

function loadTextureAsync(url, scene) {
	return new Promise((resolve, reject) => {
		const tex = new Texture(
			url,
			scene,
			false,
			true,
			Texture.TRILINEAR_SAMPLINGMODE,
			() => resolve(tex),
			(message, exception) => {
				tex.dispose();
				reject(exception ?? new Error(message || `Could not load ${url}`));
			},
		);
	});
}

// Add textured leaf volumes to the original extracted trunks. Leaves are visual;
// only the narrow trunk proxy blocks movement and shots.
export async function addForestCanopies(parent, scene) {
	const targetScene = scene ?? parent?.getScene?.();
	if (!targetScene) {
		throw new Error("addForestCanopies requires a Babylon Scene.");
	}
	const map = await loadTextureAsync(
		"/environment/textures/forest-canopy.png",
		targetScene,
	);
	if (parent?.metadata?.disposed || parent?.isDisposed?.()) {
		map.dispose();
		return;
	}
	map.anisotropicFilteringLevel = 4;

	const material = new PBRMaterial("forestCanopyMat", targetScene);
	material.albedoTexture = map;
	material.albedoColor = Color3.FromHexString("#718c58");
	material.roughness = 0.95;
	material.metallic = 0;

	const chunks = new Map();
	for (const o of OBSTACLES) {
		if (!o.canopy) continue;
		const key = `${Math.floor(o.x / 72)},${Math.floor(o.z / 72)}`;
		if (!chunks.has(key)) chunks.set(key, []);
		chunks.get(key).push(o);
	}

	const pos = new Vector3();
	const scale = new Vector3();
	const quat = new Quaternion();
	const mat = new Matrix();
	const shadowGenerator = targetScene.metadata?.shadowGenerator ?? null;

	for (const batch of chunks.values()) {
		const mesh = MeshBuilder.CreateIcoSphere(
			"Forest leaf canopy",
			{ radius: 1, subdivisions: 2 },
			targetScene,
		);
		mesh.material = material;
		mesh.parent = parent;
		mesh.receiveShadows = true;
		mesh.isPickable = false;

		const matrices = new Float32Array(batch.length * 3 * 16);
		batch.forEach((o, i) => {
			const s = o.assetScale;
			for (let j = 0; j < 3; j++) {
				pos.set(
					o.x + (j - 1) * 2 * s,
					o.assetY + (5.7 + (j === 1 ? 1 : 0)) * s,
					o.z + (j % 2 ? -0.4 : 1) * s,
				);
				scale.set(
					(j === 1 ? 3.2 : 2.6) * s,
					(j === 1 ? 2.2 : 1.7) * s,
					2.8 * s,
				);
				Quaternion.RotationYawPitchRollToRef(
					j * 0.9 + i * 0.2,
					0,
					0.1 * (j - 1),
					quat,
				);
				Matrix.ComposeToRef(scale, quat, pos, mat);
				mat.copyToArray(matrices, (i * 3 + j) * 16);
			}
		});
		mesh.thinInstanceSetBuffer("matrix", matrices, 16, true);
		mesh.thinInstanceRefreshBoundingInfo(true);
		if (shadowGenerator) {
			shadowGenerator.addShadowCaster(mesh);
		}
	}
}
