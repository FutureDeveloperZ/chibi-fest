import {
	Color3,
	Color4,
	ColorCurves,
	DefaultRenderingPipeline,
	DirectionalLight,
	DynamicTexture,
	HemisphericLight,
	ImageProcessingConfiguration,
	Mesh,
	MeshBuilder,
	ParticleSystem,
	PointLight,
	RawCubeTexture,
	RenderTargetTexture,
	Scene,
	ShadowGenerator,
	SSAO2RenderingPipeline,
	StandardMaterial,
	Texture,
	Vector3,
} from "@babylonjs/core";

function createProceduralEnvCube(scene, skyHex, groundHex) {
	const sky = Color3.FromHexString(skyHex);
	const ground = Color3.FromHexString(groundHex);
	const size = 16;
	const faces = [];
	for (let f = 0; f < 6; f++) {
		const data = new Uint8Array(size * size * 4);
		for (let y = 0; y < size; y++) {
			const t = f === 2 ? 0 : f === 3 ? 1 : y / (size - 1);
			const r = Math.round((sky.r * (1 - t) + ground.r * t) * 255);
			const g = Math.round((sky.g * (1 - t) + ground.g * t) * 255);
			const b = Math.round((sky.b * (1 - t) + ground.b * t) * 255);
			for (let x = 0; x < size; x++) {
				const o = (y * size + x) * 4;
				data[o] = r;
				data[o + 1] = g;
				data[o + 2] = b;
				data[o + 3] = 255;
			}
		}
		faces.push(data);
	}
	const cube = new RawCubeTexture(
		scene,
		faces,
		size,
		Texture.TEXTUREFORMAT_RGBA,
		Texture.TEXTURETYPE_UNSIGNED_BYTE,
		false,
		false,
		Texture.BILINEAR_SAMPLINGMODE,
	);
	cube.name = "procedural_hdri_env";
	return cube;
}

function createBeamTexture(scene) {
	const tex = new DynamicTexture("volumetric_beam_tex", 128, scene, true);
	const ctx = tex.getContext();
	ctx.clearRect(0, 0, 128, 128);
	const grad = ctx.createRadialGradient(64, 16, 4, 64, 72, 62);
	grad.addColorStop(0, "rgba(255, 255, 255, 0.36)");
	grad.addColorStop(0.5, "rgba(255, 255, 255, 0.10)");
	grad.addColorStop(1, "rgba(255, 255, 255, 0)");
	ctx.fillStyle = grad;
	ctx.fillRect(0, 0, 128, 128);
	tex.hasAlpha = true;
	tex.update();
	return tex;
}

function createDustParticles(scene, map) {
	const tex = new DynamicTexture("dust_particle_tex", 64, scene, true);
	const ctx = tex.getContext();
	ctx.clearRect(0, 0, 64, 64);
	const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 30);
	grad.addColorStop(0, "rgba(255,255,255,0.95)");
	grad.addColorStop(0.45, "rgba(255,255,255,0.35)");
	grad.addColorStop(1, "rgba(255,255,255,0)");
	ctx.fillStyle = grad;
	ctx.fillRect(0, 0, 64, 64);
	tex.hasAlpha = true;
	tex.update();

	const width = map.WIDTH ?? map.width ?? 24;
	const depth = map.DEPTH ?? map.depth ?? 16;
	const ceiling = map.CEILING ?? map.ceiling ?? 7.4;
	const ps = new ParticleSystem("dust_embers", 180, scene);
	ps.particleTexture = tex;
	ps.emitter = new Vector3(width / 2, 1.8, depth / 2);
	ps.minEmitBox = new Vector3(-width * 0.45, -1.4, -depth * 0.45);
	ps.maxEmitBox = new Vector3(width * 0.45, ceiling * 0.45, depth * 0.45);

	const isWarm = map.id === "freight" || map.id === "sump";
	ps.color1 = isWarm ? new Color4(1.0, 0.68, 0.36, 0.45) : new Color4(0.72, 0.86, 0.96, 0.32);
	ps.color2 = isWarm ? new Color4(1.0, 0.44, 0.2, 0.35) : new Color4(0.55, 0.7, 0.78, 0.22);
	ps.colorDead = new Color4(0, 0, 0, 0);
	ps.minSize = 0.025;
	ps.maxSize = 0.075;
	ps.minLifeTime = 4.0;
	ps.maxLifeTime = 9.0;
	ps.emitRate = 24;
	ps.blendMode = ParticleSystem.BLENDMODE_ADD;
	ps.gravity = new Vector3(0.02, isWarm ? 0.055 : -0.015, 0.01);
	ps.minEmitPower = 0.04;
	ps.maxEmitPower = 0.14;
	ps.direction1 = new Vector3(-0.3, -0.1, -0.3);
	ps.direction2 = new Vector3(0.3, 0.35, 0.3);
	ps.start();
	return ps;
}

export function applyLighting(scene, map) {
	const color = Color3.FromHexString;
	const presets = {
		airfield: {
			clear: new Color4(0.026, 0.04, 0.062, 1),
			fog: "#141d27",
			fogDensity: 0.034,
			envSky: "#2a4158",
			envGround: "#171412",
			hemiSky: "#7d9db8",
			hemiGround: "#3b322c",
			hemiInt: 0.42,
			dirColor: "#9cc2e6",
			dirInt: 0.78,
			dirVec: new Vector3(-0.45, -0.82, 0.36),
		},
		sump: {
			clear: new Color4(0.014, 0.018, 0.02, 1),
			fog: "#0c1012",
			fogDensity: 0.044,
			envSky: "#212829",
			envGround: "#100d0a",
			hemiSky: "#57625c",
			hemiGround: "#261d17",
			hemiInt: 0.24,
			dirColor: "#ffb878",
			dirInt: 0.35,
			dirVec: new Vector3(-0.3, -0.9, 0.3),
		},
		freight: {
			clear: new Color4(0.16, 0.12, 0.11, 1),
			fog: "#3f332e",
			fogDensity: 0.024,
			envSky: "#b88264",
			envGround: "#2c2420",
			hemiSky: "#f0b88a",
			hemiGround: "#473b34",
			hemiInt: 0.56,
			dirColor: "#ffbe82",
			dirInt: 1.25,
			dirVec: new Vector3(-0.65, -0.45, 0.6),
		},
		ward: {
			clear: new Color4(0.018, 0.036, 0.042, 1),
			fog: "#0e1d20",
			fogDensity: 0.038,
			envSky: "#234a4c",
			envGround: "#0e1516",
			hemiSky: "#6ba3a4",
			hemiGround: "#222e2d",
			hemiInt: 0.36,
			dirColor: "#8ed6dc",
			dirInt: 0.52,
			dirVec: new Vector3(0.4, -0.85, 0.35),
		},
	};
	const cfg = presets[map.id] ?? presets.airfield;

	scene.clearColor = cfg.clear;
	scene.fogMode = Scene.FOGMODE_EXP2;
	scene.fogDensity = cfg.fogDensity;
	scene.fogColor = color(cfg.fog);

	// Low-intensity procedural HDRI reflection environment
	scene.environmentTexture = createProceduralEnvCube(scene, cfg.envSky, cfg.envGround);
	scene.environmentIntensity = 0.45;

	// Soft ambient hemisphere
	const hemi = new HemisphericLight("ambient_fill", new Vector3(0.15, 1, -0.2), scene);
	hemi.diffuse = color(cfg.hemiSky);
	hemi.groundColor = color(cfg.hemiGround);
	hemi.intensity = cfg.hemiInt;

	const width = map.WIDTH ?? map.width ?? 24;
	const depth = map.DEPTH ?? map.depth ?? 16;
	// Moonlight / Sunrise key DirectionalLight with PCF Soft Shadows
	const keyLight = new DirectionalLight("moon_or_sun_key", cfg.dirVec.normalize(), scene);
	keyLight.position = new Vector3(width * 0.5 + 14, 24, depth * 0.5 - 12);
	keyLight.diffuse = color(cfg.dirColor);
	keyLight.specular = color(cfg.dirColor);
	keyLight.intensity = cfg.dirInt;

	const shadowGenerator = new ShadowGenerator(1024, keyLight);
	shadowGenerator.usePercentageCloserFiltering = true;
	shadowGenerator.filteringQuality = ShadowGenerator.QUALITY_LOW;
	shadowGenerator.bias = 0.0012;
	shadowGenerator.normalBias = 0.02;
	const shadowMap = shadowGenerator.getShadowMap();
	if (shadowMap) {
		shadowMap.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
	}

	const beamTex = createBeamTexture(scene);
	const flickeringLamps = [];
	const beamMats = new Map();

	function addLamp({ x, y, z, hex, intensity = 1.0, range = 12, flicker = false, beam = true }) {
		const lamp = new PointLight("local_lamp", new Vector3(x, y - 0.36, z), scene);
		lamp.diffuse = color(hex);
		lamp.specular = color(hex);
		lamp.intensity = intensity;
		lamp.range = range;
		if (flicker) {
			flickeringLamps.push({
				lamp,
				base: intensity,
				phase: x * 1.7 + z * 2.3,
			});
		}

		if (beam) {
			let bMat = beamMats.get(hex);
			if (!bMat) {
				bMat = new StandardMaterial("volumetric_cone_" + hex, scene);
				bMat.diffuseTexture = beamTex;
				bMat.emissiveColor = color(hex).scale(0.65);
				bMat.alpha = 0.24;
				bMat.useAlphaFromDiffuseTexture = true;
				bMat.disableLighting = true;
				bMat.backFaceCulling = false;
				bMat.depthFunction = 0;
				bMat.alphaMode = 2; // ALPHA_ADD
				beamMats.set(hex, bMat);
			}
			const cone = MeshBuilder.CreatePlane(
				"volumetric_beam",
				{ width: Math.min(3.2, range * 0.24), height: Math.min(2.8, y - 0.3) },
				scene,
			);
			cone.position.set(x, y - Math.min(2.8, y - 0.3) * 0.52, z);
			cone.billboardMode = Mesh.BILLBOARDMODE_Y;
			cone.material = bMat;
			cone.isPickable = false;
		}
		return lamp;
	}

	createDustParticles(scene, map);

	let elapsed = 0;
	function updateLighting(dt = 0) {
		if (!dt || !flickeringLamps.length) return;
		elapsed += dt;
		for (const item of flickeringLamps) {
			const wave =
				Math.sin(elapsed * 13.7 + item.phase) *
				Math.sin(elapsed * 29.3 + item.phase * 1.9);
			const dip = wave > 0.78 ? 0.58 : 0.94 + wave * 0.06;
			item.lamp.intensity = item.base * dip;
		}
	}

	return { shadowGenerator, addLamp, updateLighting };
}

export function setupPostFX(scene, map) {
	const camera = scene.activeCamera;
	if (!camera) return null;

	const pipeline = new DefaultRenderingPipeline("zombies_postfx", true, scene, [camera]);
	pipeline.samples = 2;
	pipeline.fxaaEnabled = true;

	// ACES Filmic Tone Mapping + Moody Color Grading
	pipeline.imageProcessingEnabled = true;
	const ip = pipeline.imageProcessing;
	ip.toneMappingEnabled = true;
	ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
	ip.exposure = map.id === "sump" ? 1.12 : map.id === "freight" ? 1.06 : 1.08;
	ip.contrast = 1.16;

	// Moody vignette
	ip.vignetteEnabled = true;
	ip.vignetteWeight = 1.85;
	ip.vignetteStretch = 0.4;
	ip.vignetteColor = new Color4(0.015, 0.02, 0.03, 1);

	// Per-map color grading (desaturated teal/orange or sickly green-cyan)
	ip.colorCurvesEnabled = true;
	const curves = new ColorCurves();
	curves.globalSaturation = map.id === "freight" ? -12 : -22;
	if (map.id === "ward") {
		curves.shadowsHue = 165;
		curves.shadowsDensity = 32;
		curves.highlightsHue = 185;
		curves.highlightsDensity = 18;
	} else if (map.id === "freight") {
		curves.shadowsHue = 210;
		curves.shadowsDensity = 24;
		curves.highlightsHue = 32;
		curves.highlightsDensity = 28;
	} else {
		curves.shadowsHue = 205;
		curves.shadowsDensity = 28;
		curves.highlightsHue = 38;
		curves.highlightsDensity = 16;
	}
	ip.colorCurves = curves;

	// Subtle bloom for lamps, Pack-a-Punch, and corrupted glowing eyes
	pipeline.bloomEnabled = true;
	pipeline.bloomThreshold = 0.78;
	pipeline.bloomWeight = 0.28;
	pipeline.bloomKernel = 48;
	pipeline.bloomScale = 0.5;

	// Subtle film grain + slight chromatic aberration
	pipeline.grainEnabled = true;
	pipeline.grain.intensity = 9.5;
	pipeline.grain.animated = true;

	pipeline.chromaticAberrationEnabled = true;
	pipeline.chromaticAberration.aberrationAmount = 6;
	pipeline.chromaticAberration.radialIntensity = 0.75;

	// Screen-Space Ambient Occlusion (SSAO2) on hardware WebGL2 GPUs
	try {
		const glInfo = scene.getEngine().getGlInfo?.();
		const isSoftware = /swiftshader|llvmpipe|software/i.test(glInfo?.renderer ?? "");
		if (!isSoftware && SSAO2RenderingPipeline.IsSupported) {
			const ssao = new SSAO2RenderingPipeline(
				"zombies_ssao",
				scene,
				{ ssaoRatio: 0.4, blurRatio: 0.4 },
				[camera],
				false,
			);
			ssao.radius = 1.6;
			ssao.totalStrength = 1.2;
			ssao.samples = 8;
			ssao.maxZ = 55;
		}
	} catch {
		// Fallback gracefully on contexts without MRT support
	}

	return pipeline;
}
