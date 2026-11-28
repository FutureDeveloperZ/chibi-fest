import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { getMapEdits } from "../../shared/map-edit-state.js";
const pipelines = new WeakMap();
export function renderEnvironment(renderer, scene, camera) {
	const env = getMapEdits().editor?.environment;
	renderer.toneMappingExposure = env?.exposure ?? 1.05;
	if (!env?.bloom) {
		renderer.render(scene, camera);
		return;
	}
	let pipeline = pipelines.get(renderer);
	if (!pipeline) {
		const composer = new EffectComposer(renderer),
			pass = new RenderPass(scene, camera),
			bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.3, 0.4, 0.85);
		composer.addPass(pass);
		composer.addPass(bloom);
		composer.addPass(new OutputPass());
		pipeline = { composer, pass, bloom, width: 0, height: 0 };
		pipelines.set(renderer, pipeline);
	}
	const size = renderer.getSize(new THREE.Vector2());
	if (size.x !== pipeline.width || size.y !== pipeline.height) {
		pipeline.composer.setSize(size.x, size.y);
		pipeline.width = size.x;
		pipeline.height = size.y;
	}
	pipeline.pass.scene = scene;
	pipeline.pass.camera = camera;
	pipeline.composer.render();
}
export function disposeEnvironmentRenderer(renderer) {
	const pipeline = pipelines.get(renderer);
	if (pipeline) {
		for (const pass of pipeline.composer.passes) pass.dispose?.();
		pipeline.composer.dispose();
		pipelines.delete(renderer);
	}
}
