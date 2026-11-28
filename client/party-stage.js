import { createLobbyFeatures } from "./editor/lobby-features.js";
import { getLobbyLayout } from "../shared/lobby-layout.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { CITY_ASSETS } from "../shared/city-assets.js";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { loadCharacter } from "./models.js";
import {
	createLobbyEnvironment,
	PARTY_POSITIONS,
} from "./lobby-environment.js";

export function createPartyStage(canvas, onError) {
	const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
	renderer.toneMapping = THREE.ACESFilmicToneMapping;
	renderer.toneMappingExposure = 1.05;
	renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = THREE.PCFSoftShadowMap;
	const scene = new THREE.Scene();
	const environment = createLobbyEnvironment(scene);
	const pads = environment.pads;
	const room = new RoomEnvironment();
	const pmrem = new THREE.PMREMGenerator(renderer);
	const lighting = pmrem.fromScene(room, 0.04);
	scene.environment = lighting.texture;
	scene.environmentIntensity = 0.18;
	room.dispose();
	pmrem.dispose();
	const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 400);
	const lobbyFeatures = createLobbyFeatures(scene, camera, canvas);
	const slots = new Map(),
		projected = new THREE.Vector3();
	const props = new Map(),
		loader = new GLTFLoader(),
		propCache = new Map();
	let appliedLayout = null;
	let frame = 0,
		last = 0,
		entries = [];

	function draw(now) {
		const layout = getLobbyLayout();
		environment.applyLayout(layout);
		lobbyFeatures.update(layout, entries);
		renderer.toneMappingExposure = layout.lighting.exposure;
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
			if (
				canvas.width !== Math.floor(w * renderer.getPixelRatio()) ||
				canvas.height !== Math.floor(h * renderer.getPixelRatio())
			)
				renderer.setSize(w, h, false);
			camera.aspect = w / h;
			const narrow = w / h < 1.2;
			if (!camera.userData.editorOverride) {
				camera.position.set(
					layout.camera.x,
					layout.camera.y + (narrow ? 0.55 : 0),
					layout.camera.z * (narrow ? 1.34 : 1),
				);
				camera.lookAt(0, layout.camera.targetY, 0);
				camera.fov = layout.camera.fov + (narrow ? 8 : 0);
			}
			camera.updateProjectionMatrix();
			camera.updateMatrixWorld();
			for (const entry of entries) {
				entry.element.dataset.occupied = String(Boolean(entry.modelId));
				const cfg = layout.slots[entry.index],
					pos = [cfg.x, cfg.y, cfg.z];
				pads[entry.index].group.position.set(
					pos[0] * (narrow ? 0.68 : 1),
					pos[1] - 0.075,
					pos[2],
				);
				projected
					.set(pos[0] * (narrow ? 0.68 : 1), pos[1], pos[2])
					.project(camera);
				entry.element.style.left = ((projected.x + 1) * w) / 2 + "px";
				entry.element.style.top = ((1 - projected.y) * h) / 2 + "px";
				entry.element.style.width =
					(narrow ? (entry.local ? 96 : 72) : entry.local ? 150 : 126) + "px";
			}
			for (const slot of slots.values()) {
				if (!slot.model) continue;
				slot.model.update(dt);
				slot.model.object.position.set(
					layout.slots[slot.index].x * (narrow ? 0.68 : 1),
					layout.slots[slot.index].y,
					layout.slots[slot.index].z,
				);
				slot.model.object.scale.setScalar(layout.slots[slot.index].scale);
				// All faces point to the camera's horizontal bearing, including side positions.
				slot.model.object.rotation.y =
					Math.atan2(
						camera.position.x - slot.model.object.position.x,
						camera.position.z - slot.model.object.position.z,
					) + THREE.MathUtils.degToRad(layout.slots[slot.index].yaw);
			}
			renderer.render(scene, camera);
		}
		frame = requestAnimationFrame(draw);
	}

	async function syncProps(layout) {
		for (const [id, model] of props)
			if (!layout.props.some((p) => p.id === id)) {
				scene.remove(model);
				props.delete(id);
			}
		for (const item of layout.props) {
			let model = props.get(item.id);
			if (model && model.userData.lobbyAssetId !== item.assetId) {
				scene.remove(model);
				props.delete(item.id);
				model = null;
			}
			if (!model) {
				const a = CITY_ASSETS.find((a) => a.id === item.assetId);
				const url = `/environment/${a.id}.glb?v=${a.packSha256?.slice(0, 12) ?? a.sha256.slice(0, 12)}`;
				if (!propCache.has(url)) propCache.set(url, loader.loadAsync(url));
				try {
					const gltf = await propCache.get(url);
					if (
						!getLobbyLayout().props.some(
							(p) => p.id === item.id && p.assetId === item.assetId,
						)
					)
						continue;
					model = props.get(item.id);
					if (model) continue;
					model = gltf.scene.clone(true);
					model.userData.lobbyAssetId = item.assetId;
					model.traverse((o) => {
						if (o.material)
							for (const m of [].concat(o.material)) {
								m.vertexColors = false;
							}
					});
					props.set(item.id, model);
					scene.add(model);
				} catch (error) {
					onError(error.message);
					continue;
				}
			}
			const live = getLobbyLayout().props.find((p) => p.id === item.id);
			if (live) {
				const record = getLobbyLayout().editor?.objects.find(
					(o) => o.id === item.id,
				);
				model.visible =
					!record ||
					!getLobbyLayout().editor.layers.some(
						(l) => l.id === record.layer && !l.visible,
					);
				model.position.set(live.x, live.y, live.z);
				model.scale.setScalar(live.scale);
				model.rotation.y = THREE.MathUtils.degToRad(live.yaw);
			}
		}
	}
	const update = (next) => {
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
			pad.top.material.opacity = entry.local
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
			loadCharacter(entry.modelId, { faceCamera: true })
				.then((model) => {
					if (slots.get(entry.playerId) !== slot) {
						model.dispose();
						return;
					}
					slot.model = model;
					model.object.position.fromArray(PARTY_POSITIONS[slot.index]);
					model.object.position.y = 0.075;
					model.object.scale.setScalar(slot.local ? 1.18 : 1.05);
					scene.add(model.object);
				})
				.catch((error) => {
					if (slots.get(entry.playerId) === slot) onError(error.message);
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
	update.inspect = { scene, camera, renderer, slots, props };
	update.dispose = () => {
		cancelAnimationFrame(frame);
		lobbyFeatures.dispose();
		for (const slot of slots.values()) slot.model?.dispose();
		lighting.dispose();
		renderer.dispose();
	};
	return update;
}
