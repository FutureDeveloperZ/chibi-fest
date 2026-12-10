import {
	FreeCamera,
	Matrix,
	Quaternion,
	SceneLoader,
	Tools,
	TransformNode,
	Vector3,
} from "@babylonjs/core";
import "@babylonjs/loaders/glTF/index.js";
import { CITY_ASSETS } from "../shared/city-assets.js";
import { getLobbyLayout } from "../shared/lobby-layout.js";
import { createBabylonEngine } from "./babylon-engine.js";
import { createLobbyFeatures } from "./editor/lobby-features.js";
import {
	createLobbyEnvironment,
	PARTY_POSITIONS,
} from "./lobby-environment.js";
import { loadCharacter } from "./models.js";

export function createPartyStage(canvas, onError) {
	const { engine, scene } = createBabylonEngine(canvas, { antialias: true });
	const environment = createLobbyEnvironment(scene);
	const pads = environment.pads;

	const camera = new FreeCamera("partyCamera", new Vector3(0, 1.8, 8), scene);
	camera.fov = Tools.ToRadians(36);
	camera.minZ = 0.1;
	camera.maxZ = 400;
	camera.metadata = {};
	camera.userData = camera.metadata;
	scene.activeCamera = camera;

	const lobbyFeatures = createLobbyFeatures(scene, camera, canvas);
	const slots = new Map();
	const props = new Map();
	const propCache = new Map();

	const targetVec = new Vector3();
	const worldPos = new Vector3();
	const projected = new Vector3();

	let appliedLayout = null;
	let frame = 0;
	let last = 0;
	let lastWidth = 0;
	let lastHeight = 0;
	let disposed = false;
	let entries = [];

	function draw(now) {
		if (disposed) return;
		const layout = getLobbyLayout();
		environment.applyLayout(layout);
		lobbyFeatures.update(layout, entries);
		scene.imageProcessingConfiguration.exposure = layout.lighting.exposure;
		if (appliedLayout !== layout) {
			appliedLayout = layout;
			syncProps(layout);
		}
		const dt = Math.min((now - last) / 1000, 0.05);
		last = now;
		environment.update(now / 1000);
		if (document.hidden || document.querySelector("dialog[open]")) {
			frame = requestAnimationFrame(draw);
			return;
		}
		const w = canvas.clientWidth,
			h = canvas.clientHeight;
		if (w && h) {
			if (w !== lastWidth || h !== lastHeight) {
				lastWidth = w;
				lastHeight = h;
				engine.resize();
			}
			const narrow = w / h < 1.2;
			if (!(camera.metadata?.editorOverride || camera.userData?.editorOverride)) {
				camera.position.set(
					layout.camera.x,
					layout.camera.y + (narrow ? 0.55 : 0),
					layout.camera.z * (narrow ? 1.34 : 1),
				);
				targetVec.set(0, layout.camera.targetY, 0);
				camera.setTarget(targetVec);
				camera.fov = Tools.ToRadians(layout.camera.fov + (narrow ? 8 : 0));
			}
			camera.getViewMatrix(true);
			camera.getProjectionMatrix(true);
			scene.updateTransformMatrix(true);
			const transformMatrix = scene.getTransformMatrix();
			const viewport = camera.viewport.toGlobal(w, h);

			for (const entry of entries) {
				entry.element.dataset.occupied = String(Boolean(entry.modelId));
				const cfg = layout.slots[entry.index];
				const px = cfg.x * (narrow ? 0.68 : 1);
				pads[entry.index].group.position.set(px, cfg.y - 0.075, cfg.z);
				worldPos.set(px, cfg.y, cfg.z);
				Vector3.ProjectToRef(
					worldPos,
					Matrix.IdentityReadOnly,
					transformMatrix,
					viewport,
					projected,
				);
				entry.element.style.left = `${projected.x}px`;
				entry.element.style.top = `${projected.y}px`;
				entry.element.style.width = `${narrow ? (entry.local ? 96 : 72) : entry.local ? 150 : 126}px`;
			}
			for (const slot of slots.values()) {
				if (!slot.model) continue;
				slot.model.update(dt);
				const cfg = layout.slots[slot.index];
				slot.model.object.position.set(
					cfg.x * (narrow ? 0.68 : 1),
					cfg.y,
					cfg.z,
				);
				slot.model.object.scaling.setAll(cfg.scale);
				// All faces point to the camera's horizontal bearing, including side positions.
				slot.model.object.rotation.y =
					Math.atan2(
						camera.position.x - slot.model.object.position.x,
						camera.position.z - slot.model.object.position.z,
					) + Tools.ToRadians(cfg.yaw);
			}
			scene.render();
		}
		frame = requestAnimationFrame(draw);
	}

	function disposeProp(id, model) {
		model.metadata?.instantiated?.dispose();
		model.dispose();
		props.delete(id);
	}

	async function syncProps(layout) {
		if (disposed) return;
		for (const [id, model] of props) {
			if (!layout.props.some((p) => p.id === id)) {
				disposeProp(id, model);
			}
		}
		for (const item of layout.props) {
			let model = props.get(item.id);
			if (model && model.metadata?.lobbyAssetId !== item.assetId) {
				disposeProp(item.id, model);
				model = null;
			}
			if (!model) {
				const a = CITY_ASSETS.find((entry) => entry.id === item.assetId);
				if (!a) continue;
				const url = `/environment/${a.id}.glb?v=${a.packSha256?.slice(0, 12) ?? a.sha256.slice(0, 12)}`;
				if (!propCache.has(url)) {
					propCache.set(
						url,
						SceneLoader.LoadAssetContainerAsync(
							"",
							url,
							scene,
							undefined,
							".glb",
						).catch((error) => {
							propCache.delete(url);
							throw error;
						}),
					);
				}
				try {
					const container = await propCache.get(url);
					if (disposed) return;
					if (
						!getLobbyLayout().props.some(
							(p) => p.id === item.id && p.assetId === item.assetId,
						)
					)
						continue;
					model = props.get(item.id);
					if (model) continue;

					const instantiated = container.instantiateModelsToScene(
						(name) => name,
						false,
						{ doNotInstantiate: false },
					);
					model = new TransformNode(`lobbyProp_${item.id}`, scene);
					for (const root of instantiated.rootNodes) {
						root.parent = model;
					}
					const meta = {
						lobbyAssetId: item.assetId,
						editorObject: item.id,
						instantiated,
					};
					model.metadata = meta;
					model.userData = meta;
					for (const mesh of model.getChildMeshes(false)) {
						mesh.useVertexColors = false;
						mesh.receiveShadows = true;
						mesh.metadata = {
							...(mesh.metadata || {}),
							lobbyAssetId: item.assetId,
							editorObject: item.id,
						};
						mesh.userData = mesh.metadata;
					}
					props.set(item.id, model);
				} catch (error) {
					if (!disposed) onError(error.message);
					continue;
				}
			}
			const live = getLobbyLayout().props.find((p) => p.id === item.id);
			if (live && model && !model.isDisposed()) {
				const record = getLobbyLayout().editor?.objects.find(
					(o) => o.id === item.id,
				);
				const visible =
					!record ||
					!getLobbyLayout().editor.layers.some(
						(l) => l.id === record.layer && !l.visible,
					);
				model.setEnabled(visible);
				model.position.set(live.x, live.y, live.z);
				model.scaling.setAll(live.scale);
				model.rotationQuaternion = Quaternion.RotationYawPitchRoll(
					Tools.ToRadians(live.yaw ?? 0),
					Tools.ToRadians(live.pitch ?? 0),
					Tools.ToRadians(live.roll ?? 0),
				);
			}
		}
	}

	const update = (next) => {
		if (disposed) return;
		entries = next;
		const occupied = new Set(
			next.filter((e) => e.modelId).map((e) => e.playerId),
		);
		for (const [id, slot] of slots) {
			if (
				occupied.has(id) &&
				next.some((e) => e.playerId === id && e.modelId === slot.modelId)
			)
				continue;
			slot.model?.dispose();
			slots.delete(id);
		}
		for (const entry of next) {
			const pad = pads[entry.index];
			pad.top.material.alpha = entry.local
				? 0.28
				: entry.modelId
					? 0.12
					: 0.035;
			if (!entry.modelId) continue;
			const existing = slots.get(entry.playerId);
			if (existing) {
				Object.assign(existing, entry);
				continue;
			}
			const slot = { ...entry, model: null };
			slots.set(entry.playerId, slot);
			loadCharacter(entry.modelId, { faceCamera: true, scene })
				.then((model) => {
					if (disposed || slots.get(entry.playerId) !== slot) {
						model.dispose();
						return;
					}
					slot.model = model;
					const [x, , z] = PARTY_POSITIONS[slot.index];
					model.object.position.set(x, 0.075, z);
					model.object.scaling.setAll(slot.local ? 1.18 : 1.05);
				})
				.catch((error) => {
					if (!disposed && slots.get(entry.playerId) === slot)
						onError(error.message);
				});
		}
		if (next.length && !frame) {
			last = performance.now();
			frame = requestAnimationFrame(draw);
		} else if (!next.length && frame) {
			cancelAnimationFrame(frame);
			frame = 0;
		}
	};

	update.inspect = {
		engine,
		scene,
		camera,
		renderer: { domElement: canvas },
		slots,
		props,
	};
	update.dispose = () => {
		if (disposed) return;
		disposed = true;
		cancelAnimationFrame(frame);
		frame = 0;
		lobbyFeatures.dispose();
		for (const slot of slots.values()) slot.model?.dispose();
		slots.clear();
		for (const [id, model] of [...props]) disposeProp(id, model);
		for (const promise of propCache.values()) {
			promise.then((container) => container.dispose()).catch(() => {});
		}
		propCache.clear();
		scene.dispose();
		engine.dispose();
	};
	return update;
}
