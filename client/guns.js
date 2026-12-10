import {
	EngineStore,
	SceneLoader,
	TransformNode,
} from "@babylonjs/core";
import "@babylonjs/loaders/glTF/index.js";

const cachesByScene = new WeakMap();

function getSceneCache(scene) {
	let cache = cachesByScene.get(scene);
	if (!cache) {
		cache = new Map();
		cachesByScene.set(scene, cache);
		scene.onDisposeObservable.addOnce(() => {
			for (const entry of cache.values()) {
				entry.asset.then((container) => container.dispose()).catch(() => {});
			}
			cache.clear();
			cachesByScene.delete(scene);
		});
	}
	return cache;
}

export async function loadGun(sourceId, scene = EngineStore.LastCreatedScene, independentMeshes = false) {
	if (!scene) {
		throw new Error("loadGun requires an active Babylon Scene.");
	}
	const cache = getSceneCache(scene);
	let entry = cache.get(sourceId);
	if (!entry) {
		entry = {
			users: 0,
			asset: SceneLoader.LoadAssetContainerAsync(
				"/guns/",
				`${encodeURIComponent(sourceId)}.glb`,
				scene,
			),
		};
		cache.set(sourceId, entry);
	}
	entry.users++;
	let container;
	try {
		container = await entry.asset;
	} catch (error) {
		if (--entry.users === 0) cache.delete(sourceId);
		throw error;
	}

	const object = new TransformNode(`gun_${sourceId}`, scene);
	const instantiated = container.instantiateModelsToScene(
		(name) => name,
		false,
		{ doNotInstantiate: independentMeshes },
	);
	for (const root of instantiated.rootNodes) {
		root.parent = object;
	}

	let disposed = false;
	return {
		object,
		dispose() {
			if (disposed) return;
			disposed = true;
			instantiated.dispose();
			object.dispose();
			if (--entry.users !== 0) return;
			cache.delete(sourceId);
			container.dispose();
		},
	};
}

export function createGunSlot(scene, parent, x, y, z, scale, onError, onReady, independentMeshes = false) {
	const mount = new TransformNode("gunMount", scene);
	mount.position.set(x, y, z);
	mount.scaling.setAll(scale);
	if (parent) mount.parent = parent;
	const barrel = new TransformNode("gunBarrel", scene);
	barrel.position.z = -0.5;
	barrel.parent = mount;
	let equipped, model, request = 0;
	function equip(key) {
		if (key === equipped) return;
		equipped = key;
		const version = ++request;
		model?.dispose();
		model = null;
		if (key)
			loadGun(key, scene, independentMeshes)
				.then((gun) => {
					if (request !== version || mount.isDisposed()) return gun.dispose();
					model = gun;
					gun.object.parent = mount;
					onReady?.(gun.object);
				})
				.catch((error) => {
					if (request === version && !mount.isDisposed()) onError?.(error.message);
				});
	}
	return {
		mount,
		barrel,
		get loaded() {
			return Boolean(model);
		},
		equip,
		dispose() {
			equip(null);
			barrel.dispose();
			mount.dispose();
		},
	};
}
