import * as THREE from "three";
import { loadCharacter } from "./models.js";

export function createPartyStage(canvas, onError) {
	const renderer = new THREE.WebGLRenderer({
		canvas,
		alpha: true,
		antialias: true,
	});
	renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
	const scene = new THREE.Scene();
	scene.add(new THREE.HemisphereLight(0xe3f6ff, 0x788694, 2.2));
	const key = new THREE.DirectionalLight(0xffedd5, 1.5);
	key.position.set(-3, 4, 5);
	scene.add(key);
	const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 30);
	const slots = new Map();
	let frame = 0,
		last = 0;

	function draw(now) {
		const dt = Math.min((now - last) / 1000, 0.05);
		last = now;
		const rect = canvas.getBoundingClientRect();
		if (rect.width && rect.height) {
			renderer.setSize(rect.width, rect.height, false);
			renderer.setScissorTest(false);
			renderer.clear();
			renderer.setScissorTest(true);
			for (const { model, element, local } of slots.values()) {
				if (!model) continue;
				const area = element.getBoundingClientRect();
				const height = area.height * 0.86;
				if (!area.width || !height) continue;
				const x = area.left - rect.left,
					y = rect.bottom - area.top - height;
				renderer.setViewport(x, y, area.width, height);
				renderer.setScissor(x, y, area.width, height);
				camera.aspect = area.width / height;
				camera.fov = Math.max(
					32,
					THREE.MathUtils.radToDeg(2 * Math.atan(0.92 / (5.3 * camera.aspect))),
				);
				camera.position.set(0, 1.39, local ? 5.3 : 5.8);
				camera.lookAt(0, 1.27, 0);
				camera.updateProjectionMatrix();
				
				model.update(dt);
				scene.add(model.object);
				renderer.render(scene, camera);
				scene.remove(model.object);
			}
		}
		frame = requestAnimationFrame(draw);
	}

	return (entries) => {
		const keys = new Set(entries.map(({ playerId }) => playerId));
		for (const [id, slot] of slots) {
			if (
				keys.has(id) &&
				entries.some(
					(entry) => entry.playerId === id && entry.modelId === slot.modelId,
				)
			)
				continue;
			slot.model?.dispose();
			slots.delete(id);
		}
		for (const entry of entries) {
			const slot = slots.get(entry.playerId);
			if (slot) {
				Object.assign(slot, entry);
				continue;
			}
			const loading = { ...entry, model: null };
			slots.set(entry.playerId, loading);
			loadCharacter(entry.modelId, { faceCamera: true })
				.then((model) => {
					if (slots.get(entry.playerId) !== loading) {
						model.dispose();
						return;
					}
					loading.model = model;
				})
				.catch((error) => {
					if (slots.get(entry.playerId) === loading) onError(error.message);
				});
		}
		if (entries.length && !frame) {
			last = performance.now();
			frame = requestAnimationFrame(draw);
		} else if (!entries.length && frame) {
			cancelAnimationFrame(frame);
			frame = 0;
			renderer.setScissorTest(false);
			renderer.clear();
		}
	};
}
