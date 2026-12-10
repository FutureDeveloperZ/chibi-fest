import {
	Color4,
	DefaultRenderingPipeline,
	Engine,
	ImageProcessingConfiguration,
	Scene,
} from "@babylonjs/core";
import "@babylonjs/loaders/glTF/index.js";

const pipelines = new WeakMap();

export function createBabylonEngine(
	canvas,
	{ alpha = false, antialias = true, preserveDrawingBuffer = false } = {},
) {
	const engine = new Engine(canvas, antialias, {
		alpha,
		preserveDrawingBuffer,
		stencil: true,
		powerPreference: "high-performance",
	});
	const dpr = globalThis.devicePixelRatio || 1;
	engine.setHardwareScalingLevel(1 / Math.min(dpr, 1.5));

	const scene = new Scene(engine);
	scene.useRightHandedSystem = true;
	scene.preventDefaultOnPointerDown = false;
	scene.preventDefaultOnPointerUp = false;
	scene.imageProcessingConfiguration.toneMappingEnabled = true;
	scene.imageProcessingConfiguration.toneMappingType =
		ImageProcessingConfiguration.TONEMAPPING_ACES;
	scene.imageProcessingConfiguration.exposure = 1.05;
	if (alpha) {
		scene.clearColor = new Color4(0, 0, 0, 0);
	}
	return { engine, scene };
}

export function disposeEnvironmentPipeline(scene) {
	if (!scene) return;
	const existing = pipelines.get(scene);
	if (existing) {
		existing.pipeline.dispose();
		pipelines.delete(scene);
	}
}

export function applyEnvironmentPipeline(scene, env, camera = null) {
	if (!scene || typeof scene.render !== "function") return null;
	const exposure = env?.exposure ?? 1.05;
	const ipc = scene.imageProcessingConfiguration;
	if (ipc) {
		ipc.toneMappingEnabled = true;
		ipc.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
		ipc.exposure = exposure;
	}

	if (!env?.bloom) {
		disposeEnvironmentPipeline(scene);
		return null;
	}

	const activeCam = camera ?? scene.activeCamera ?? scene.cameras?.[0] ?? null;
	if (!activeCam) return null;

	let entry = pipelines.get(scene);
	if (entry && entry.camera !== activeCam) {
		entry.pipeline.dispose();
		pipelines.delete(scene);
		entry = null;
	}

	if (!entry) {
		const pipeline = new DefaultRenderingPipeline(
			"environmentPipeline",
			true,
			scene,
			[activeCam],
		);
		pipeline.samples = 4;
		pipeline.imageProcessingEnabled = true;
		pipeline.imageProcessing.toneMappingEnabled = true;
		pipeline.imageProcessing.toneMappingType =
			ImageProcessingConfiguration.TONEMAPPING_ACES;
		pipeline.bloomEnabled = true;
		pipeline.bloomThreshold = 0.85;
		pipeline.bloomWeight = 0.3;
		pipeline.bloomKernel = 64;
		pipeline.bloomScale = 0.5;
		entry = { pipeline, camera: activeCam };
		pipelines.set(scene, entry);
		scene.onDisposeObservable.addOnce(() => {
			if (pipelines.get(scene) === entry) {
				pipelines.delete(scene);
			}
		});
	}

	entry.pipeline.bloomEnabled = true;
	entry.pipeline.imageProcessing.exposure = exposure;
	return entry.pipeline;
}
