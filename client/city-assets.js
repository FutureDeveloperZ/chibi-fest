import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { CITY_ASSETS } from "../shared/city-assets.js";
import { OBSTACLES } from "../shared/world.js";

const modelPromises = new Map();
const sharedTextures = new Map();

// Load once per asset type; 72m batches keep frustum culling useful across the city.
// Each type keeps a solid fallback until its complete textured model has loaded.
export async function loadCityAssets(parent) {
	const placements = new Map();
	for (const o of OBSTACLES) {
		if (!o.assetId) continue;
		if (!placements.has(o.assetId)) placements.set(o.assetId, []);
		placements.get(o.assetId).push(o);
	}
	THREE.Cache.enabled = true;
	const loader = new GLTFLoader();
	const textureCache = sharedTextures;
	const status = { loaded: 0, total: placements.size, failed: [] };
	parent.userData.cityAssets = status;
	const fallbackMaterial = new THREE.MeshStandardMaterial({
		color: 0x7e8379,
		roughness: 1,
	});
	const fallbackGeometry = new THREE.BoxGeometry(1, 1, 1);
	const pose = new THREE.Object3D();
	const groups = [...placements].map(([id, items]) => {
		const group = new THREE.Group();
		group.name = id;
		const fallback = new THREE.InstancedMesh(
			fallbackGeometry,
			fallbackMaterial,
			items.length,
		);
		items.forEach((o, i) => {
			pose.position.set(o.x, o.h / 2, o.z);
			pose.rotation.set(0, 0, 0);
			pose.scale.set(o.w, o.h, o.d);
			pose.updateMatrix();
			fallback.setMatrixAt(i, pose.matrix);
		});
		fallback.computeBoundingSphere();
		group.add(fallback);
		parent.add(group);
		return { id, items, group, fallback };
	});
	// Limit concurrent GLB decoding / embedded atlas uploads.
	let next = 0;
	async function worker() {
		while (next < groups.length) {
			const { id, items, group, fallback } = groups[next++];
			try {
				const asset = CITY_ASSETS.find((a) => a.id === id);
				const url = `/environment/${id}.glb?v=${asset.packSha256?.slice(0, 12) ?? asset.sha256.slice(0, 12)}`;
				if (!modelPromises.has(url))
					modelPromises.set(
						url,
						loader.loadAsync(url).catch((error) => {
							modelPromises.delete(url);
							throw error;
						}),
					);
				const gltf = await modelPromises.get(url);
				if (parent.userData.disposed) return;
				const { scene } = gltf;
				scene.updateMatrixWorld(true);
				const bounds = new THREE.Box3().setFromObject(scene);
				const size = bounds.getSize(new THREE.Vector3());
				const expected = CITY_ASSETS.find((a) => a.id === id).size;
				if (
					["x", "y", "z"].some(
						(axis) => Math.abs(size[axis] - expected[axis]) > 0.01,
					) ||
					Math.abs(bounds.min.y) > 0.01
				) {
					throw new Error(
						"Model bounds do not match shared collision manifest",
					);
				}
				const chunks = new Map();
				for (const o of items) {
					const key = `${Math.floor(o.x / 72)},${Math.floor(o.z / 72)}`;
					if (!chunks.has(key)) chunks.set(key, []);
					chunks.get(key).push(o);
				}
				scene.traverse((source) => {
					if (!source.isMesh) return;
					// NIKKE uses vertex colors as shader masks. Multiplying those masks
					// as glTF albedo makes entire reverse-facing walls pure black.
					for (const material of Array.isArray(source.material)
						? source.material
						: [source.material]) {
						material.vertexColors = false;
						if (material.map) {
							material.map.anisotropy = 4;
							const association = gltf.parser.associations.get(material.map);
							const index = association?.textures;
							const source = gltf.parser.json.textures?.[index]?.source;
							const uri = gltf.parser.json.images?.[source]?.uri;
							if (uri) {
								const key = [
									uri,
									material.map.colorSpace,
									material.map.wrapS,
									material.map.wrapT,
									material.map.flipY,
								].join(":");
								const cached = textureCache.get(key);
								if (cached && cached !== material.map) {
									material.map.dispose();
									material.map = cached;
								} else textureCache.set(key, material.map);
							}
						}
						if (/crystal/.test(id) && !/building|bg_/.test(id)) {
							material.emissive.setHex(0x365f82);
							material.emissiveIntensity = 0.28;
						}
					}
					for (const batch of chunks.values()) {
						const mesh = new THREE.InstancedMesh(
							source.geometry,
							source.material,
							batch.length,
						);
						batch.forEach((o, i) => {
							const transform = new THREE.Matrix4()
								.compose(
									new THREE.Vector3(o.x, o.assetY ?? 0, o.z),
									new THREE.Quaternion().setFromAxisAngle(
										new THREE.Vector3(0, 1, 0),
										o.assetYaw,
									),
									new THREE.Vector3().setScalar(o.assetScale),
								)
								.multiply(source.matrixWorld);
							mesh.setMatrixAt(i, transform);
						});
						mesh.userData.placements = batch;
						mesh.userData.sharedEnvironment = true;
						mesh.castShadow = true;
						mesh.receiveShadow = true;
						mesh.computeBoundingSphere();
						group.add(mesh);
					}
				});
				group.remove(fallback);
				fallback.dispose();
				status.loaded++;
			} catch (error) {
				status.failed.push(id);
				console.warn(
					`[environment] Could not load ${id}; retaining solid fallback`,
					error,
				);
			}
		}
	}
	await Promise.all([worker(), worker(), worker()]);
	if (!status.failed.length) {
		fallbackGeometry.dispose();
		fallbackMaterial.dispose();
	}
	return status;
}
