import { getMapEdits } from "../../shared/map-edit-state.js";
import {
	applyEnvironmentPipeline,
	disposeEnvironmentPipeline,
} from "../babylon-engine.js";

export function renderEnvironment(engineOrRenderer, scene, camera) {
	if (!scene) return;
	const env = getMapEdits().editor?.environment;

	if (typeof scene.render === "function") {
		if (camera && scene.activeCamera !== camera) {
			scene.activeCamera = camera;
		}
		applyEnvironmentPipeline(scene, env, camera ?? scene.activeCamera);
		scene.render();
		return;
	}

	// Transition fallback if a legacy renderer is still passed before full cutover.
	if (engineOrRenderer && typeof engineOrRenderer.render === "function") {
		if ("toneMappingExposure" in engineOrRenderer) {
			engineOrRenderer.toneMappingExposure = env?.exposure ?? 1.05;
		}
		engineOrRenderer.render(scene, camera);
	}
}

export function disposeEnvironmentRenderer(sceneOrEngine) {
	if (!sceneOrEngine) return;
	if (Array.isArray(sceneOrEngine.scenes)) {
		for (const scene of sceneOrEngine.scenes) {
			disposeEnvironmentPipeline(scene);
		}
		return;
	}
	disposeEnvironmentPipeline(sceneOrEngine);
}
