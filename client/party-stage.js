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
	const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 180);
	const slots = new Map(),
		projected = new THREE.Vector3();
	let frame = 0,
		last = 0,
		entries = [];

	function draw(now) {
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
			camera.position.set(0, narrow ? 4.2 : 3.65, narrow ? 17 : 12.7);
			camera.lookAt(0, narrow ? 1.1 : 1.15, 0);
			camera.fov = narrow ? 44 : 36;
			camera.updateProjectionMatrix();
			camera.updateMatrixWorld();
			for (const entry of entries) {
				entry.element.dataset.occupied = String(Boolean(entry.modelId));
				const pos = PARTY_POSITIONS[entry.index];
				pads[entry.index].group.position.x = pos[0] * (narrow ? 0.68 : 1);
				projected
					.set(pos[0] * (narrow ? 0.68 : 1), 0.06, pos[2])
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
					PARTY_POSITIONS[slot.index][0] * (narrow ? 0.68 : 1),
					0.075,
					PARTY_POSITIONS[slot.index][2],
				);
				// All faces point to the camera's horizontal bearing, including side positions.
				slot.model.object.rotation.y = Math.atan2(
					camera.position.x - slot.model.object.position.x,
					camera.position.z - slot.model.object.position.z,
				);
			}
			renderer.render(scene, camera);
		}
		frame = requestAnimationFrame(draw);
	}

	return (next) => {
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
}
