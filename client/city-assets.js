import {
	Color3,
	Matrix,
	Mesh,
	MeshBuilder,
	PBRMaterial,
	Quaternion,
	RenderTargetTexture,
	SceneLoader,
	TransformNode,
	Vector3,
	VertexBuffer,
} from "@babylonjs/core";
import "@babylonjs/loaders/glTF/index.js";
import { CITY_ASSETS } from "../shared/city-assets.js";
import { OBSTACLES } from "../shared/world.js";

const templatesByScene = new WeakMap();
const assetById = new Map(CITY_ASSETS.map((a) => [a.id, a]));

const _pos = new Vector3();
const _quat = new Quaternion();
const _scale = new Vector3();
const _placementMat = new Matrix();
const _tmpVec = new Vector3();

function getSceneTemplates(scene) {
	let cache = templatesByScene.get(scene);
	if (!cache) {
		cache = new Map();
		templatesByScene.set(scene, cache);
		scene.onDisposeObservable.addOnce(() => {
			for (const promise of cache.values()) {
				promise
					.then((entry) => entry.container?.dispose())
					.catch(() => {});
			}
			cache.clear();
			templatesByScene.delete(scene);
		});
	}
	return cache;
}

function composePlacementMatrix(o, sourceMatrixWorld) {
	_pos.set(o.x, o.assetY ?? 0, o.z);
	Quaternion.RotationYawPitchRollToRef(
		o.assetYaw ?? 0,
		o.assetPitch ?? 0,
		o.assetRoll ?? 0,
		_quat,
	);
	const s = o.assetScale ?? 1;
	_scale.set(s, s, s);
	Matrix.ComposeToRef(_scale, _quat, _pos, _placementMat);
	// Babylon row-vector matrix multiply order: sourceWorld.multiply(placementMatrix)
	return sourceMatrixWorld.multiply(_placementMat);
}

function refreshShadowMapOnce(scene) {
	const shadowMap = scene?.metadata?.shadowGenerator?.getShadowMap?.();
	if (
		shadowMap &&
		shadowMap.refreshRate === RenderTargetTexture.REFRESHRATE_RENDER_ONCE
	) {
		shadowMap.resetRefreshCounter();
	}
}

async function loadAssetTemplate(scene, id) {
	const asset = assetById.get(id);
	if (!asset) throw new Error(`Unknown city asset: ${id}`);
	const url = `/environment/${id}.glb?v=${asset.packSha256?.slice(0, 12) ?? asset.sha256.slice(0, 12)}`;
	const modelPromises = getSceneTemplates(scene);

	if (!modelPromises.has(url)) {
		modelPromises.set(
			url,
			SceneLoader.LoadAssetContainerAsync("", url, scene, undefined, ".glb")
				.then((container) => {
					for (const root of container.rootNodes) {
						root.computeWorldMatrix(true);
						for (const node of root.getDescendants(false)) {
							node.computeWorldMatrix(true);
						}
					}

					let minX = Infinity;
					let minY = Infinity;
					let minZ = Infinity;
					let maxX = -Infinity;
					let maxY = -Infinity;
					let maxZ = -Infinity;

					const sourceMeshes = [];
					for (const source of container.meshes) {
						// NIKKE uses vertex colors as shader masks. Multiplying those masks
						// as glTF albedo makes entire reverse-facing walls pure black.
						source.useVertexColors = false;
						if (source.getTotalVertices() === 0) continue;
						source.computeWorldMatrix(true);
						const positions = source.getVerticesData(VertexBuffer.PositionKind);
						if (!positions?.length) continue;
						const wm = source.getWorldMatrix();
						for (let i = 0; i < positions.length; i += 3) {
							Vector3.TransformCoordinatesFromFloatsToRef(
								positions[i],
								positions[i + 1],
								positions[i + 2],
								wm,
								_tmpVec,
							);
							if (_tmpVec.x < minX) minX = _tmpVec.x;
							if (_tmpVec.y < minY) minY = _tmpVec.y;
							if (_tmpVec.z < minZ) minZ = _tmpVec.z;
							if (_tmpVec.x > maxX) maxX = _tmpVec.x;
							if (_tmpVec.y > maxY) maxY = _tmpVec.y;
							if (_tmpVec.z > maxZ) maxZ = _tmpVec.z;
						}
						sourceMeshes.push(source);
					}

					const size = {
						x: maxX - minX,
						y: maxY - minY,
						z: maxZ - minZ,
					};
					const expected = asset.size;
					if (
						!sourceMeshes.length ||
						["x", "y", "z"].some(
							(axis) => Math.abs(size[axis] - expected[axis]) > 0.01,
						) ||
						Math.abs(minY) > 0.01
					) {
						container.dispose();
						throw new Error(
							"Model bounds do not match shared collision manifest",
						);
					}

					const isCrystal = /crystal/.test(id) && !/building|bg_/.test(id);
					const parts = [];
					for (const source of sourceMeshes) {
						const material = source.material;
						if (material) {
							if (!scene.materials.includes(material)) {
								scene.addMaterial(material);
							}
							const tex = material.albedoTexture ?? material.diffuseTexture;
							if (tex) {
								tex.anisotropicFilteringLevel = 4;
							}
							if (isCrystal) {
								material.emissiveColor = Color3.FromHexString("#365f82");
								if ("emissiveIntensity" in material) {
									material.emissiveIntensity = 0.28;
								}
							}
						}
						parts.push({
							sourceMesh: source,
							material,
							matrixWorld: source.getWorldMatrix().clone(),
						});
					}

					return { container, parts };
				})
				.catch((error) => {
					modelPromises.delete(url);
					throw error;
				}),
		);
	}
	return modelPromises.get(url);
}

function clearGroupMeshes(group, scene) {
	const shadowGenerator = scene?.metadata?.shadowGenerator ?? null;
	for (const mesh of group.getChildMeshes(true)) {
		if (shadowGenerator) {
			shadowGenerator.removeShadowCaster(mesh);
		}
		// Keep shared template geometry & material alive; only dispose the batch mesh.
		mesh.dispose(false, false);
	}
}

function populateGroupFromParts(group, id, parts, items, scene) {
	const chunks = new Map();
	for (const o of items) {
		const key = `${Math.floor(o.x / 72)},${Math.floor(o.z / 72)}`;
		if (!chunks.has(key)) chunks.set(key, []);
		chunks.get(key).push(o);
	}
	const shadowGenerator = scene?.metadata?.shadowGenerator ?? null;

	for (const part of parts) {
		for (const batch of chunks.values()) {
			const mesh = new Mesh(`${id}_batch`, scene);
			part.sourceMesh.geometry.applyToMesh(mesh);
			mesh.material = part.material;
			mesh.useVertexColors = false;
			mesh.overrideMaterialSideOrientation =
				part.sourceMesh.overrideMaterialSideOrientation;
			mesh.receiveShadows = true;
			mesh.parent = group;

			const matrices = new Float32Array(batch.length * 16);
			for (let i = 0; i < batch.length; i++) {
				composePlacementMatrix(batch[i], part.matrixWorld).copyToArray(
					matrices,
					i * 16,
				);
			}
			mesh.thinInstanceSetBuffer("matrix", matrices, 16, false);
			mesh.thinInstanceRefreshBoundingInfo(true);

			mesh.metadata = {
				placements: batch,
				sourceMatrixWorld: part.matrixWorld,
				sharedEnvironment: true,
			};
			mesh.userData = mesh.metadata;

			if (shadowGenerator) {
				shadowGenerator.addShadowCaster(mesh);
			}
		}
	}
}

// Load once per asset type; 72m batches keep frustum culling useful across the city.
// Exposes an incremental cityAssetManager on parent.metadata (and parent.userData alias)
// so single prop transforms and asset-type additions/deletions update in-place.
export async function loadCityAssets(parent, scene) {
	const targetScene = scene ?? parent?.getScene?.();
	if (!targetScene) {
		throw new Error("loadCityAssets requires a Babylon Scene.");
	}
	parent.metadata = parent.metadata ?? {};
	parent.userData = parent.metadata;

	const groupsByAsset = new Map();
	const loadedParts = new Map();

	const placements = new Map();
	for (const o of OBSTACLES) {
		if (!o.assetId) continue;
		if (!placements.has(o.assetId)) placements.set(o.assetId, []);
		placements.get(o.assetId).push(o);
	}
	const status = { loaded: 0, total: placements.size, failed: [] };
	parent.metadata.cityAssets = status;

	const manager = {
		groupsByAsset,
		updatePropTransform(obstacle) {
			if (!obstacle?.assetId) return false;
			const group = groupsByAsset.get(obstacle.assetId);
			if (!group) return false;
			let updated = false;
			for (const mesh of group.getChildMeshes(true)) {
				const placementsList = mesh.metadata?.placements;
				if (!placementsList) continue;
				const idx = placementsList.findIndex((p) => p.id === obstacle.id);
				if (idx < 0) continue;
				placementsList[idx] = obstacle;
				const sourceMat =
					mesh.metadata.sourceMatrixWorld ?? Matrix.IdentityReadOnly;
				mesh.thinInstanceSetMatrixAt(
					idx,
					composePlacementMatrix(obstacle, sourceMat),
					true,
				);
				mesh.thinInstanceRefreshBoundingInfo(true);
				updated = true;
			}
			if (updated) refreshShadowMapOnce(targetScene);
			return updated;
		},
		async syncAssetTypes(assetIds) {
			if (parent.metadata.disposed || parent.isDisposed?.()) return;
			const unique = [...new Set(assetIds)].filter(Boolean);
			await Promise.all(
				unique.map(async (id) => {
					const items = OBSTACLES.filter((o) => o.assetId === id);
					let group = groupsByAsset.get(id);
					if (!items.length) {
						if (group) {
							clearGroupMeshes(group, targetScene);
							group.dispose();
							groupsByAsset.delete(id);
						}
						return;
					}
					if (!group) {
						group = new TransformNode(id, targetScene);
						group.parent = parent;
						groupsByAsset.set(id, group);
					}
					try {
						let parts = loadedParts.get(id);
						if (!parts) {
							const loaded = await loadAssetTemplate(targetScene, id);
							if (parent.metadata.disposed || parent.isDisposed?.()) return;
							parts = loaded.parts;
							loadedParts.set(id, parts);
						}
						clearGroupMeshes(group, targetScene);
						populateGroupFromParts(group, id, parts, items, targetScene);
					} catch (error) {
						console.warn(`[environment] Could not sync ${id}`, error);
					}
				}),
			);
			status.total = groupsByAsset.size;
			status.loaded = groupsByAsset.size;
			refreshShadowMapOnce(targetScene);
		},
		async syncAll() {
			const needed = new Set(OBSTACLES.map((o) => o.assetId).filter(Boolean));
			const all = new Set([...groupsByAsset.keys(), ...needed]);
			await manager.syncAssetTypes(all);
		},
	};
	parent.metadata.cityAssetManager = manager;

	const fallbackMaterial = new PBRMaterial(
		"cityFallbackMat",
		targetScene,
	);
	fallbackMaterial.albedoColor = Color3.FromHexString("#7e8379");
	fallbackMaterial.roughness = 1;
	fallbackMaterial.metallic = 0;

	const identityQuat = Quaternion.Identity();
	const groups = [...placements].map(([id, items]) => {
		const group = new TransformNode(id, targetScene);
		group.parent = parent;
		groupsByAsset.set(id, group);

		const fallback = MeshBuilder.CreateBox(
			`${id}_fallback`,
			{ size: 1 },
			targetScene,
		);
		fallback.material = fallbackMaterial;
		fallback.parent = group;
		const matrices = new Float32Array(items.length * 16);
		for (let i = 0; i < items.length; i++) {
			const o = items[i];
			_pos.set(o.x, o.h / 2, o.z);
			_scale.set(o.w, o.h, o.d);
			Matrix.ComposeToRef(_scale, identityQuat, _pos, _placementMat);
			_placementMat.copyToArray(matrices, i * 16);
		}
		fallback.thinInstanceSetBuffer("matrix", matrices, 16, true);
		fallback.thinInstanceRefreshBoundingInfo(true);
		return { id, group, fallback };
	});

	let next = 0;
	async function worker() {
		while (next < groups.length) {
			const { id, group, fallback } = groups[next++];
			try {
				const { parts } = await loadAssetTemplate(targetScene, id);
				if (parent.metadata.disposed || parent.isDisposed?.()) return;
				loadedParts.set(id, parts);
				const currentItems = OBSTACLES.filter((o) => o.assetId === id);
				clearGroupMeshes(group, targetScene);
				if (currentItems.length) {
					populateGroupFromParts(group, id, parts, currentItems, targetScene);
				} else {
					group.dispose();
					groupsByAsset.delete(id);
				}
				status.loaded++;
			} catch (error) {
				status.failed.push(id);
				console.warn(
					`[environment] Could not load ${id}; retaining solid fallback`,
					error,
				);
				void fallback;
			}
		}
	}
	await Promise.all([worker(), worker(), worker()]);
	if (!status.failed.length) {
		fallbackMaterial.dispose();
	}
	refreshShadowMapOnce(targetScene);
	return status;
}
