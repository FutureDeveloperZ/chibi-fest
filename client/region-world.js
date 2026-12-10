import {
	Color3,
	Color4,
	DirectionalLight,
	DynamicTexture,
	Effect,
	EngineStore,
	HemisphericLight,
	MeshBuilder,
	PBRMaterial,
	PointsCloudSystem,
	RenderTargetTexture,
	Scene,
	ShaderMaterial,
	ShadowGenerator,
	Texture,
	TransformNode,
	Vector3,
	VertexBuffer,
	VertexData,
} from "@babylonjs/core";
import { getMapEdits } from "../shared/map-edit-state.js";
import { getMapRoads, isWater, regionAt } from "../shared/region-map.js";
import { OBSTACLES, SCENERY_HALF, terrainHeight } from "../shared/world.js";
import { loadCityAssets } from "./city-assets.js";
import { addForestCanopies } from "./forest-canopies.js";

const splatTextures = new Map();
function splatTexture(kind) {
	if (splatTextures.has(kind)) return splatTextures.get(kind);
	const canvas = document.createElement("canvas");
	canvas.width = canvas.height = 128;
	const context = canvas.getContext("2d");
	const pixels = context.createImageData(128, 128);
	const base = {
		grass: [113, 134, 85],
		sand: [185, 168, 124],
		rock: [124, 129, 137],
		snow: [216, 229, 234],
	}[kind];
	for (let y = 0; y < 128; y++) {
		for (let x = 0; x < 128; x++) {
			const i = (y * 128 + x) * 4;
			const n = Math.sin(x * 73.13 + y * 19.73) * 43758.5453;
			const noise = (n - Math.floor(n) - 0.5) * (kind === "rock" ? 45 : 25);
			for (let c = 0; c < 3; c++) {
				pixels.data[i + c] =
					base[c] +
					noise +
					(kind === "grass" ? Math.sin(x * 0.4 + y * 2) * 9 : 0);
			}
			const radius = Math.hypot(x - 64, y - 64) / 64;
			pixels.data[i + 3] = Math.max(0, 1 - radius * radius) * 240;
		}
	}
	context.putImageData(pixels, 0, 0);
	splatTextures.set(kind, canvas);
	return canvas;
}

function renderBaseCanvas(target) {
	const size = 512;
	const low = target ?? document.createElement("canvas");
	if (low.width !== size) low.width = low.height = size;
	const ctx = low.getContext("2d");
	const colors = {
		forest: [99, 111, 77],
		harbor: [139, 139, 126],
		crystal: [76, 93, 108],
		ark: [140, 137, 125],
	};
	const pixels = ctx.createImageData(size, size);
	for (let z = 0; z < size; z++) {
		for (let x = 0; x < size; x++) {
			const wx = ((x / size) * 2 - 1) * SCENERY_HALF;
			const wz = ((z / size) * 2 - 1) * SCENERY_HALF;
			const c = isWater(wx, wz) ? [43, 66, 68] : colors[regionAt(wx, wz).id];
			const noise =
				4 * Math.sin(wx * 0.27) * Math.cos(wz * 0.21) +
				3 * Math.sin(wx * 0.8 + wz * 0.72);
			const i = (z * size + x) * 4;
			for (let k = 0; k < 3; k++) pixels.data[i + k] = c[k] + noise;
			pixels.data[i + 3] = 255;
		}
	}
	ctx.putImageData(pixels, 0, 0);
	return low;
}

function damagedRoadEnd(points, width, start) {
	const ordered = start ? points : points.slice().reverse();
	const [x, z] = ordered[0];
	const inward = ordered.find(([px, pz]) => Math.hypot(px - x, pz - z) >= 0.25);
	if (!inward) return null;
	const dx = x - inward[0], dz = z - inward[1];
	const length = Math.hypot(dx, dz);
	const forwardX = dx / length, forwardZ = dz / length;
	const across = width / 2 + 2;
	const scale = Math.min(1.4, width / 10);
	function at(side, distance) {
		return [
			x + forwardX * distance * scale - forwardZ * side * across,
			z + forwardZ * distance * scale + forwardX * side * across,
		];
	}
	function trace(path, coordinates, closed = false) {
		for (const [i, point] of coordinates.entries()) {
			if (i === 0) path.moveTo(...at(...point));
			else path.lineTo(...at(...point));
		}
		if (closed) path.closePath();
	}

	const clip = new Path2D();
	clip.rect(-SCENERY_HALF, -SCENERY_HALF, SCENERY_HALF * 2, SCENERY_HALF * 2);
	const outside = 2 + width / scale;
	trace(clip, [
		[-1.4, -3], [-0.77, -3], [-0.58, 0.3], [-0.33, -1.5], [-0.12, 0.6],
		[0.12, -2.7], [0.33, -1.1], [0.57, -3.8], [0.76, -2.5], [1.4, -2.5],
		[1.4, outside], [-1.4, outside],
	], true);

	const cracks = new Path2D();
	trace(cracks, [[-0.61, -0.3], [-0.38, -2.8], [-0.52, -4.6], [-0.36, -7.6]]);
	trace(cracks, [[0.14, -2.3], [-0.01, -4.1], [0.21, -6.4], [0.19, -9]]);
	trace(cracks, [[0.21, -6.4], [0.42, -7.1], [0.52, -9.3]]);

	const rubble = new Path2D();
	for (const [side, distance] of [[-0.66, 1.8], [-0.28, 3.5], [0.16, 2], [0.55, 1.8], [0.34, 5.4], [-0.43, 6.5]]) {
		if (isWater(...at(side, distance))) continue;
		trace(rubble, [
			[side - 0.075, distance - 0.45], [side + 0.07, distance - 0.65],
			[side + 0.13, distance + 0.21], [side + 0.01, distance + 0.65],
		], true);
	}
	return { clip, cracks, rubble };
}

function clipRoadEnds(ctx, ends) {
	for (const { clip } of ends) ctx.clip(clip, "evenodd");
}

function strokeRoad(ctx, road, width) {
	ctx.lineWidth = width;
	if (!road.ends.length) {
		ctx.stroke(road.path);
		return;
	}
	ctx.save();
	clipRoadEnds(ctx, road.ends);
	ctx.stroke(road.path);
	ctx.restore();
}

function drawSurfaceOnto(ctx, width, height, soil, base) {
	const scale = width / (SCENERY_HALF * 2);
	ctx.setTransform(1, 0, 0, 1, 0, 0);
	ctx.drawImage(base, 0, 0, width, height);
	ctx.scale(scale, scale);
	ctx.translate(SCENERY_HALF, SCENERY_HALF);
	if (soil) {
		const pattern = ctx.createPattern(soil, "repeat");
		if (pattern) {
			pattern.setTransform(new DOMMatrix().scale(0.04));
			ctx.globalAlpha = 0.055;
			ctx.fillStyle = pattern;
			ctx.fillRect(
				-SCENERY_HALF,
				-SCENERY_HALF,
				SCENERY_HALF * 2,
				SCENERY_HALF * 2,
			);
			ctx.globalAlpha = 1;
		}
	}
	for (const paint of getMapEdits().paint ?? []) {
		ctx.drawImage(
			splatTexture(paint.texture),
			paint.x - paint.radius,
			paint.z - paint.radius,
			paint.radius * 2,
			paint.radius * 2,
		);
	}

	const roads = getMapRoads().map(({ points, width, damagedStart, damagedEnd }) => {
		const path = new Path2D();
		points.forEach(([x, z], i) =>
			i ? path.lineTo(x, z) : path.moveTo(x, z),
		);
		const ends = [
			damagedStart && damagedRoadEnd(points, width, true),
			damagedEnd && damagedRoadEnd(points, width, false),
		].filter(Boolean);
		return { path, width, ends };
	});
	ctx.lineJoin = ctx.lineCap = "round";
	// Lay the pavement over every shoulder so interior edges vanish at junctions.
	ctx.strokeStyle = "#b4b2a1";
	for (const road of roads) strokeRoad(ctx, road, road.width + 2);
	ctx.strokeStyle = "#626b6c";
	for (const road of roads) strokeRoad(ctx, road, road.width);
	ctx.strokeStyle = "#d7c68d";
	ctx.setLineDash([3, 4]);
	for (const road of roads) strokeRoad(ctx, road, 0.16);
	ctx.setLineDash([]);
	ctx.strokeStyle = "#303637";
	ctx.fillStyle = "#505553";
	ctx.lineWidth = 0.38;
	for (const { ends } of roads) {
		for (const { clip, cracks, rubble } of ends) {
			ctx.save();
			ctx.clip(clip, "evenodd");
			ctx.stroke(cracks);
			ctx.restore();
			ctx.fill(rubble);
		}
	}
	for (const o of OBSTACLES) {
		if (!o.blocking) continue;
		ctx.fillStyle = "#222a242d";
		ctx.fillRect(o.x - o.w / 2 + 0.5, o.z - o.d / 2 + 0.7, o.w, o.d);
	}
	ctx.setTransform(1, 0, 0, 1, 0, 0);
}

export function mapSurfaceTexture(
	soil,
	base = renderBaseCanvas(),
	scene = EngineStore.LastCreatedScene,
) {
	const texture = new DynamicTexture(
		"regionSurfaceTexture",
		{ width: 2048, height: 2048 },
		scene,
		true,
	);
	const ctx = texture.getContext();
	drawSurfaceOnto(ctx, 2048, 2048, soil, base);
	texture.anisotropicFilteringLevel = 4;
	texture.wrapU = Texture.CLAMP_ADDRESSMODE;
	texture.wrapV = Texture.CLAMP_ADDRESSMODE;
	texture.update(true);
	return texture;
}

function registerOceanShaders() {
	if (Effect.ShadersStore.regionOceanVertexShader) return;
	Effect.ShadersStore.regionOceanVertexShader = `
		precision highp float;
		attribute vec3 position;
		uniform mat4 world;
		uniform mat4 viewProjection;
		uniform float time;
		varying vec3 vWorldPos;
		void main(void) {
			vec4 w = world * vec4(position, 1.0);
			w.y += sin(w.x * 0.11 + time * 0.8) * 0.07 + sin(w.z * 0.16 - time * 1.1) * 0.045;
			vWorldPos = w.xyz;
			gl_Position = viewProjection * w;
		}
	`;
	Effect.ShadersStore.regionOceanFragmentShader = `
		precision highp float;
		uniform float time;
		uniform vec3 cameraPosition;
		uniform vec3 fogColor;
		uniform float fogDensity;
		uniform float exposure;
		varying vec3 vWorldPos;

		vec3 acesToneMap(vec3 x) {
			const float a = 2.51;
			const float b = 0.03;
			const float c = 2.43;
			const float d = 0.59;
			const float e = 0.14;
			return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
		}

		void main(void) {
			vec3 world = vWorldPos;
			float wave = sin(world.x * 0.047 + world.z * 0.031 + time * 0.5) * 0.5
				+ sin(world.z * 0.071 - world.x * 0.019 - time * 0.7) * 0.25;
			vec3 normal = normalize(vec3(
				cos(world.x * 0.039 + world.z * 0.012 + time * 0.8) * 0.025,
				1.0,
				sin(world.z * 0.053 - world.x * 0.017 - time) * 0.02
			));
			vec3 view = normalize(cameraPosition - world);
			float fresnel = pow(1.0 - max(dot(view, normal), 0.0), 3.0);
			vec3 color = mix(vec3(0.12, 0.28, 0.32), vec3(0.52, 0.67, 0.72), fresnel * 0.75) + wave * 0.009;
			float shore = abs(world.x - (174.0 + 12.0 * sin(world.z * 0.021)));
			float foam = (1.0 - smoothstep(0.0, 3.0, shore)) * step(world.z, -105.0);
			for (int i = 0; i < 3; i++) {
				float z = -180.0 - float(i) * 75.0;
				float pier = (1.0 - smoothstep(7.0, 10.0, abs(world.z - z)))
					* step(170.0, world.x) * step(world.x, 316.0);
				foam = max(foam, pier);
			}
			color = mix(color, vec3(0.73, 0.82, 0.79), foam * (0.25 + 0.15 * sin(world.z * 1.8 + time * 2.0)));

			// Exponential-squared fog to blend with the region horizon.
			float dist = length(cameraPosition - world);
			float fogFactor = 1.0 - exp(-pow(dist * fogDensity, 2.0));
			vec3 linearFog = pow(fogColor, vec3(2.2));
			color = mix(color, linearFog, clamp(fogFactor, 0.0, 1.0));

			// Explicit ACES filmic tonemapping + linear-to-sRGB output.
			color = acesToneMap(color * exposure);
			color = pow(color, vec3(1.0 / 2.2));
			gl_FragColor = vec4(color, 1.0);
		}
	`;
}

function createOcean(scene, world, env) {
	registerOceanShaders();
	const material = new ShaderMaterial(
		"regionOceanMat",
		scene,
		{ vertex: "regionOcean", fragment: "regionOcean" },
		{
			attributes: ["position"],
			uniforms: [
				"world",
				"viewProjection",
				"time",
				"cameraPosition",
				"fogColor",
				"fogDensity",
				"exposure",
			],
		},
	);
	material.backFaceCulling = false;

	const sea = MeshBuilder.CreateGround(
		"Harbor water",
		{ width: 3000, height: 3000, subdivisions: 120 },
		scene,
	);
	sea.material = material;
	sea.position.y = env?.waterLevel ?? -1.65;
	sea.parent = world;
	sea.isPickable = false;

	const observer = scene.onBeforeRenderObservable.add(() => {
		material.setFloat("time", performance.now() / 1000);
		const cam = scene.activeCamera;
		if (cam) {
			material.setVector3("cameraPosition", cam.globalPosition ?? cam.position);
		}
		material.setColor3("fogColor", scene.fogColor ?? Color3.FromHexString("#acc0c4"));
		material.setFloat("fogDensity", scene.fogDensity ?? 0.0028);
		material.setFloat(
			"exposure",
			scene.imageProcessingConfiguration?.exposure ?? 1.05,
		);
	});

	return {
		sea,
		dispose() {
			scene.onBeforeRenderObservable.remove(observer);
		},
	};
}

function createWeatherPoints(kind, scene, world) {
	const count = 2400;
	const baseX = new Float32Array(count);
	const baseZ = new Float32Array(count);
	for (let i = 0; i < count; i++) {
		baseX[i] = (Math.random() - 0.5) * 140;
		baseZ[i] = (Math.random() - 0.5) * 140;
	}

	const pcs = new PointsCloudSystem(
		`regionWeather_${kind}`,
		kind === "snow" ? 3.2 : 1.8,
		scene,
		{ updatable: true },
	);
	const tint = Color3.FromHexString(kind === "snow" ? "#ffffff" : "#9abacf");
	const color4 = new Color4(tint.r, tint.g, tint.b, 0.65);

	pcs.addPoints(count, (particle, i) => {
		particle.position.set(baseX[i], Math.random() * 60, baseZ[i]);
		particle.color = color4;
	});

	let mesh = null;
	let disposed = false;

	pcs.updateParticle = (particle) => {
		const time = (performance.now() / 1000) * (kind === "snow" ? 2 : 15);
		const i = particle.idx;
		particle.position.x = baseX[i];
		particle.position.y = (((i * 0.413 - time) % 60) + 60) % 60;
		particle.position.z = baseZ[i];
		return particle;
	};

	const observer = scene.onBeforeRenderObservable.add(() => {
		if (disposed || !mesh) return;
		const cam = scene.activeCamera;
		if (cam) {
			const pos = cam.globalPosition ?? cam.position;
			mesh.position.set(pos.x, 0, pos.z);
		}
		pcs.setParticles();
	});

	pcs.buildMeshAsync().then((built) => {
		if (disposed) {
			built?.dispose();
			pcs.dispose();
			return;
		}
		mesh = built;
		mesh.parent = world;
		mesh.alwaysSelectAsActiveMesh = true;
		mesh.isPickable = false;
		if (mesh.material) {
			mesh.material.alpha = 0.65;
			mesh.material.disableLighting = true;
			mesh.material.emissiveColor = tint;
			mesh.material.disableDepthWrite = true;
		}
	});

	return {
		kind,
		dispose() {
			if (disposed) return;
			disposed = true;
			scene.onBeforeRenderObservable.remove(observer);
			if (mesh) {
				mesh.dispose();
				mesh = null;
			}
			pcs.dispose();
		},
	};
}

function loadImageAsync(url) {
	return new Promise((resolve, reject) => {
		const img = new Image();
		img.crossOrigin = "anonymous";
		img.onload = () => resolve(img);
		img.onerror = (err) => reject(err);
		img.src = url;
	});
}

function applySunTransform(sun, env) {
	const angle = (((env?.time ?? 12) - 6) / 24) * Math.PI * 2;
	const sx = Math.cos(angle) * 260;
	const sy = Math.sin(angle) * 260;
	const sz = -180;
	sun.position.set(sx, sy, sz);
	sun.direction.set(-sx, -sy, -sz).normalize();
}

function updateChunkVertices(chunk, cx, cz, updateUVs) {
	const positions = chunk.getVerticesData(VertexBuffer.PositionKind);
	const indices = chunk.getIndices();
	const uvs = updateUVs ? chunk.getVerticesData(VertexBuffer.UVKind) : null;
	const span = SCENERY_HALF * 2;
	const vertexCount = positions.length / 3;

	for (let i = 0; i < vertexCount; i++) {
		const p = i * 3;
		const wx = positions[p] + cx;
		const wz = positions[p + 2] + cz;
		positions[p + 1] = terrainHeight(wx, wz);
		if (uvs) {
			// Canvas Y=0 maps to wz=-SCENERY_HALF; with DynamicTexture invertY=true,
			// v=1 samples canvas Y=0 and v=0 samples canvas Y=height.
			uvs[i * 2] = (wx + SCENERY_HALF) / span;
			uvs[i * 2 + 1] = 1 - (wz + SCENERY_HALF) / span;
		}
	}

	const normals = new Float32Array(positions.length);
	// CreateGround winding yields upward (+Y) normals with default ComputeNormals.
	VertexData.ComputeNormals(positions, indices, normals);

	chunk.updateVerticesData(VertexBuffer.PositionKind, positions);
	chunk.updateVerticesData(VertexBuffer.NormalKind, normals);
	if (uvs) {
		chunk.updateVerticesData(VertexBuffer.UVKind, uvs);
	}
	chunk.refreshBoundingInfo();
}

export function createRegionWorld(scene) {
	const env = getMapEdits().editor?.environment;
	const skyColor = Color3.FromHexString(env?.skyColor ?? "#acc0c4");
	scene.clearColor = new Color4(skyColor.r, skyColor.g, skyColor.b, 1);
	scene.fogMode = Scene.FOGMODE_EXP2;
	scene.fogColor = skyColor.clone();
	scene.fogDensity = 0.0028 * (env?.fog ?? 1);

	scene.metadata = scene.metadata ?? {};
	scene.userData = scene.metadata;
	if (scene.metadata.shadowGenerator) {
		scene.metadata.shadowGenerator.dispose();
		scene.metadata.shadowGenerator = null;
	}
	for (const light of scene.metadata.regionLights ?? []) {
		light.dispose();
	}

	const skyLight = new HemisphericLight(
		"regionSkyLight",
		new Vector3(0, 1, 0),
		scene,
	);
	skyLight.diffuse = Color3.FromHexString("#e2f3ff");
	skyLight.groundColor = Color3.FromHexString("#766c50");
	skyLight.intensity = (env?.ambient ?? 1) * 1.8;

	const sun = new DirectionalLight(
		"regionSun",
		new Vector3(-1, -1, 1).normalize(),
		scene,
	);
	applySunTransform(sun, env);
	sun.diffuse = Color3.FromHexString("#ffe8c7");
	sun.specular = Color3.FromHexString("#ffe8c7");
	sun.intensity = (env?.sun ?? 1) * 2.1;
	sun.autoCalcShadowZBounds = false;
	sun.autoUpdateExtends = false;
	sun.orthoLeft = -380;
	sun.orthoRight = 380;
	sun.orthoTop = 380;
	sun.orthoBottom = -380;
	sun.shadowMinZ = 1;
	sun.shadowMaxZ = 700;

	const shadowGenerator = new ShadowGenerator(2048, sun);
	shadowGenerator.bias = 0.0005;
	shadowGenerator.normalBias = 0.12;
	shadowGenerator.usePercentageCloserFiltering = true;
	const shadowMap = shadowGenerator.getShadowMap();
	if (shadowMap) {
		shadowMap.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
	}

	scene.metadata.regionLights = [skyLight, sun];
	scene.metadata.shadowGenerator = shadowGenerator;

	const world = new TransformNode("Four regions", scene);
	world.metadata = {};
	world.userData = world.metadata;

	const oceanHandle = createOcean(scene, world, env);

	let weatherHandle = null;
	function syncWeather(kind) {
		const next = kind && kind !== "clear" ? kind : null;
		if (weatherHandle && weatherHandle.kind === next) return;
		if (weatherHandle) {
			weatherHandle.dispose();
			weatherHandle = null;
		}
		if (next) {
			weatherHandle = createWeatherPoints(next, scene, world);
		}
	}
	syncWeather(env?.weather);

	const baseCanvas = renderBaseCanvas();
	const surfaceTexture = mapSurfaceTexture(undefined, baseCanvas, scene);

	const material = new PBRMaterial("regionTerrainMat", scene);
	material.albedoTexture = surfaceTexture;
	material.roughness = 0.96;
	material.metallic = 0;
	material.specularIntensity = 0.1;

	const terrainChunks = [];
	let currentSceneryHalf = SCENERY_HALF;

	function buildTerrainChunks() {
		for (const chunk of terrainChunks) {
			chunk.dispose(false, false);
		}
		terrainChunks.length = 0;
		currentSceneryHalf = SCENERY_HALF;
		const removed = new Set(getMapEdits().removedChunks ?? []);
		const width = (SCENERY_HALF * 2) / 9;

		for (let iz = 0; iz < 9; iz++) {
			for (let ix = 0; ix < 9; ix++) {
				const cx = -SCENERY_HALF + (ix + 0.5) * width;
				const cz = -SCENERY_HALF + (iz + 0.5) * width;
				const chunkKey = `${ix},${iz}`;
				const chunk = MeshBuilder.CreateGround(
					`terrainChunk_${chunkKey}`,
					{ width, height: width, subdivisions: 30, updatable: true },
					scene,
				);
				updateChunkVertices(chunk, cx, cz, true);
				chunk.position.set(cx, 0, cz);
				chunk.material = material;
				chunk.receiveShadows = true;
				chunk.isVisible = !removed.has(chunkKey);
				chunk.parent = world;
				chunk.metadata = {
					terrainChunk: true,
					ix,
					iz,
					chunkKey,
					width,
					cx,
					cz,
				};
				chunk.userData = chunk.metadata;
				terrainChunks.push(chunk);
			}
		}
	}
	buildTerrainChunks();

	let soilImage = null;
	world.metadata.terrainChunks = terrainChunks;
	world.metadata.refreshSurface = ({ rebuildBase = false } = {}) => {
		if (world.metadata.disposed || world.isDisposed()) return;
		if (rebuildBase) renderBaseCanvas(baseCanvas);
		const ctx = surfaceTexture.getContext();
		const { width, height } = surfaceTexture.getSize();
		drawSurfaceOnto(ctx, width, height, soilImage, baseCanvas);
		surfaceTexture.update(true);
	};
	world.metadata.stampPaintLive = (x, z, radius, textureKind) => {
		if (world.metadata.disposed || world.isDisposed()) return;
		const ctx = surfaceTexture.getContext();
		const { width } = surfaceTexture.getSize();
		const scale = width / (SCENERY_HALF * 2);
		ctx.save();
		ctx.setTransform(
			scale,
			0,
			0,
			scale,
			SCENERY_HALF * scale,
			SCENERY_HALF * scale,
		);
		ctx.drawImage(
			splatTexture(textureKind),
			x - radius,
			z - radius,
			radius * 2,
			radius * 2,
		);
		ctx.restore();
		surfaceTexture.update(true);
	};
	world.metadata.updateTerrainChunks = (bounds = null) => {
		if (world.metadata.disposed || world.isDisposed()) return;
		if (currentSceneryHalf !== SCENERY_HALF) {
			buildTerrainChunks();
			world.metadata.refreshSurface({ rebuildBase: true });
			return;
		}
		const removed = new Set(getMapEdits().removedChunks ?? []);
		for (const chunk of terrainChunks) {
			chunk.isVisible = !removed.has(chunk.metadata.chunkKey);
			if (bounds) {
				const half = chunk.metadata.width / 2;
				if (
					Math.abs(chunk.position.x - bounds.x) > half + bounds.radius ||
					Math.abs(chunk.position.z - bounds.z) > half + bounds.radius
				) {
					continue;
				}
			}
			updateChunkVertices(chunk, chunk.position.x, chunk.position.z, false);
		}
	};
	world.metadata.syncRemovedChunks = () => {
		if (world.metadata.disposed || world.isDisposed()) return;
		const removed = new Set(getMapEdits().removedChunks ?? []);
		for (const chunk of terrainChunks) {
			chunk.isVisible = !removed.has(chunk.metadata.chunkKey);
		}
	};
	world.metadata.updateEnvironment = () => {
		if (world.metadata.disposed || world.isDisposed()) return;
		const nextEnv = getMapEdits().editor?.environment;
		if (!nextEnv) return;
		const sky = Color3.FromHexString(nextEnv.skyColor ?? "#acc0c4");
		scene.clearColor = new Color4(sky.r, sky.g, sky.b, 1);
		scene.fogColor = sky.clone();
		scene.fogDensity = 0.0028 * (nextEnv.fog ?? 1);
		skyLight.intensity = (nextEnv.ambient ?? 1) * 1.8;
		sun.intensity = (nextEnv.sun ?? 1) * 2.1;
		applySunTransform(sun, nextEnv);
		if (shadowMap) shadowMap.resetRefreshCounter();
		oceanHandle.sea.position.y = nextEnv.waterLevel ?? -1.65;
		syncWeather(nextEnv.weather);
	};

	world.onDisposeObservable.addOnce(() => {
		world.metadata.disposed = true;
		oceanHandle.dispose();
		if (weatherHandle) {
			weatherHandle.dispose();
			weatherHandle = null;
		}
		surfaceTexture.dispose();
		material.dispose();
	});

	const soilReady = loadImageAsync("/environment/textures/city-soil.png")
		.then((image) => {
			soilImage = image;
			world.metadata.refreshSurface();
		})
		.catch(() => {});

	world.metadata.assetsReady = Promise.all([
		loadCityAssets(world, scene),
		soilReady,
		addForestCanopies(world, scene).catch(() => {
			/* Keep the base map usable without the optional canopy image. */
		}),
	]).then((results) => {
		if (shadowMap) shadowMap.resetRefreshCounter();
		return results;
	});

	return world;
}
