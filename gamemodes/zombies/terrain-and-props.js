import {
	Color3,
	Matrix,
	MeshBuilder,
	Quaternion,
	RawTexture,
	SceneLoader,
	ShaderMaterial,
	Texture,
	TransformNode,
	Vector3,
	VertexBuffer,
	VertexData,
} from "@babylonjs/core";
import "@babylonjs/loaders/glTF/index.js";

function valueNoise2D(x, z) {
	const s1 = Math.sin(x * 0.14 + z * 0.09) * Math.cos(z * 0.13 - x * 0.07);
	const s2 = Math.sin(x * 0.31 - z * 0.27) * 0.45;
	const s3 = Math.cos(x * 0.62 + z * 0.54) * 0.18;
	return s1 + s2 + s3;
}

export async function loadAssetManifest() {
	const res = await fetch("/assets/manifest.json");
	if (!res.ok) throw new Error(`Could not load /assets/manifest.json (HTTP ${res.status})`);
	return res.json();
}

export function buildSplatTerrain(scene, map, manifest, random) {
	const width = map.WIDTH ?? map.width ?? 24;
	const depth = map.DEPTH ?? map.depth ?? 16;
	const ground = MeshBuilder.CreateGround(
		"splat_displaced_terrain",
		{ width: 120, height: 120, subdivisions: 64, updatable: true },
		scene,
	);
	ground.position.set(width / 2, -0.09, depth / 2);

	const positions = ground.getVerticesData(VertexBuffer.PositionKind);
	for (let i = 0; i < positions.length; i += 3) {
		const wx = positions[i] + width / 2;
		const wz = positions[i + 2] + depth / 2;
		const dx = Math.max(0, Math.max(-wx, wx - width));
		const dz = Math.max(0, Math.max(-wz, wz - depth));
		const distFromArena = Math.hypot(dx, dz);
		// Keep terrain cleanly below the interior floor slab; displace rolling hills outside
		const outerBlend = Math.max(0, Math.min(1, (distFromArena - 5.5) / 9.5));
		const outerHill = outerBlend * outerBlend * (valueNoise2D(wx, wz) * 1.65 + 0.55);
		positions[i + 1] = outerHill;
	}
	ground.updateVerticesData(VertexBuffer.PositionKind, positions);
	const normals = [];
	VertexData.ComputeNormals(positions, ground.getIndices(), normals);
	ground.setVerticesData(VertexBuffer.NormalKind, normals);

	// Procedural RGBA splat map via RawTexture (no premultiplied-alpha loss!):
	// R = concrete, G = gravel, B = dirt, A = grass
	const splatSize = 256;
	const splatData = new Uint8Array(splatSize * splatSize * 4);
	for (let py = 0; py < splatSize; py++) {
		for (let px = 0; px < splatSize; px++) {
			const wx = (px / (splatSize - 1) - 0.5) * 120 + width / 2;
			const wz = (1 - py / (splatSize - 1) - 0.5) * 120 + depth / 2;
			const dx = Math.max(0, Math.max(-wx, wx - width));
			const dz = Math.max(0, Math.max(-wz, wz - depth));
			const dist = Math.hypot(dx, dz);
			const n = valueNoise2D(wx * 0.45, wz * 0.45) * 0.5 + 0.5;

			let r = 0,
				g = 0,
				b = 0,
				a = 0;
			if (dist < 1.2) {
				r = 0.72 + n * 0.25;
				g = 0.28 - n * 0.15;
				b = 0.08 * (1 - n);
			} else if (dist < 7.5) {
				const t = (dist - 1.2) / 6.3;
				r = (1 - t) * 0.35;
				g = 0.55 * (1 - t * 0.5);
				b = 0.35 + t * 0.45;
				a = t * 0.25 * n;
			} else {
				b = 0.35 + (1 - n) * 0.4;
				a = 0.35 + n * 0.65;
				g = 0.12 * (1 - n);
			}
			const sum = Math.max(0.001, r + g + b + a);
			const o = (py * splatSize + px) * 4;
			splatData[o] = Math.round((r / sum) * 255);
			splatData[o + 1] = Math.round((g / sum) * 255);
			splatData[o + 2] = Math.round((b / sum) * 255);
			splatData[o + 3] = Math.round((a / sum) * 255);
		}
	}
	const splatTex = RawTexture.CreateRGBATexture(
		splatData,
		splatSize,
		splatSize,
		scene,
		false,
		false,
		Texture.BILINEAR_SAMPLINGMODE,
	);
	splatTex.name = "terrain_splat_map";

	const maxAniso = Math.min(16, scene.getEngine().getCaps().maxAnisotropy || 4);
	const findTex = (role) => manifest.textures.find((t) => t.role === role) ?? manifest.textures[0];
	const loadPbrTex = (role) => {
		const entry = findTex(role);
		const tex = new Texture(`/assets/${entry.maps.diffuse}`, scene, false, true);
		tex.wrapU = tex.wrapV = Texture.WRAP_ADDRESSMODE;
		tex.anisotropicFilteringLevel = maxAniso;
		return tex;
	};

	const texConcrete = loadPbrTex("concrete");
	const texGravel = loadPbrTex("gravel");
	const texDirt = loadPbrTex("dirt");
	const texGrass = loadPbrTex("grass");

	const shader = new ShaderMaterial(
		"splat_terrain_shader",
		scene,
		{
			vertexSource: `
				precision highp float;
				attribute vec3 position;
				attribute vec3 normal;
				attribute vec2 uv;
				uniform mat4 world;
				uniform mat4 worldViewProjection;
				varying vec2 vUV;
				varying vec3 vWorldPos;
				varying vec3 vWorldNormal;
				void main() {
					vUV = uv;
					vec4 wp = world * vec4(position, 1.0);
					vWorldPos = wp.xyz;
					vWorldNormal = normalize(mat3(world) * normal);
					gl_Position = worldViewProjection * vec4(position, 1.0);
				}
			`,
			fragmentSource: `
				precision highp float;
				varying vec2 vUV;
				varying vec3 vWorldPos;
				varying vec3 vWorldNormal;
				uniform sampler2D splatMap;
				uniform sampler2D texConcrete;
				uniform sampler2D texGravel;
				uniform sampler2D texDirt;
				uniform sampler2D texGrass;
				uniform vec3 cameraPosition;
				uniform vec3 fogColor;
				uniform float fogDensity;
				uniform vec3 lightDir;
				uniform vec3 lightColor;
				uniform vec3 ambientColor;
				void main() {
					vec4 s = texture2D(splatMap, vUV);
					float total = max(0.001, s.r + s.g + s.b + s.a);
					s /= total;
					vec2 tiled = vUV * 26.0;
					vec3 c0 = texture2D(texConcrete, tiled).rgb;
					vec3 c1 = texture2D(texGravel, tiled * 1.15).rgb;
					vec3 c2 = texture2D(texDirt, tiled * 0.95).rgb;
					vec3 c3 = texture2D(texGrass, tiled * 1.1).rgb;
					vec3 albedo = c0 * s.r + c1 * s.g + c2 * s.b + c3 * s.a;

					vec3 N = normalize(vWorldNormal);
					float ndl = max(dot(N, normalize(-lightDir)), 0.0);
					vec3 lit = albedo * (ambientColor + lightColor * ndl * 0.95);

					float dist = length(cameraPosition - vWorldPos);
					float fogFactor = exp(-pow(dist * fogDensity, 2.0));
					vec3 finalColor = mix(fogColor, lit, clamp(fogFactor, 0.0, 1.0));
					gl_FragColor = vec4(finalColor, 1.0);
				}
			`,
		},
		{
			attributes: ["position", "normal", "uv"],
			uniforms: [
				"world",
				"worldViewProjection",
				"cameraPosition",
				"fogColor",
				"fogDensity",
				"lightDir",
				"lightColor",
				"ambientColor",
			],
			samplers: ["splatMap", "texConcrete", "texGravel", "texDirt", "texGrass"],
		},
	);

	shader.setTexture("splatMap", splatTex);
	shader.setTexture("texConcrete", texConcrete);
	shader.setTexture("texGravel", texGravel);
	shader.setTexture("texDirt", texDirt);
	shader.setTexture("texGrass", texGrass);
	shader.setColor3("fogColor", scene.fogColor ?? Color3.FromHexString("#141d27"));
	shader.setFloat("fogDensity", scene.fogDensity ?? 0.032);
	shader.setVector3(
		"lightDir",
		map.id === "freight" ? new Vector3(-0.65, -0.45, 0.6) : new Vector3(-0.45, -0.82, 0.36),
	);
	shader.setColor3(
		"lightColor",
		Color3.FromHexString(map.id === "freight" ? "#ffbe82" : map.id === "ward" ? "#7ec2ca" : "#89aecf"),
	);
	shader.setColor3(
		"ambientColor",
		Color3.FromHexString(map.id === "sump" ? "#1e201e" : map.id === "freight" ? "#5a463c" : "#2b333b"),
	);

	ground.material = shader;
	ground.receiveShadows = true;
	ground.isPickable = false;
	ground.freezeWorldMatrix();
	return ground;
}

async function createModelLibrary(scene, manifest) {
	const byId = new Map(manifest.models.map((m) => [m.id, m]));
	const cache = new Map();

	async function load(id) {
		const entry = byId.get(id);
		if (!entry) return null;
		if (!cache.has(id)) {
			const slash = entry.path.lastIndexOf("/");
			const rootUrl = `/assets/${entry.path.slice(0, slash + 1)}`;
			const fileName = entry.path.slice(slash + 1);
			cache.set(
				id,
				SceneLoader.LoadAssetContainerAsync(rootUrl, fileName, scene)
					.then((container) => {
						let minX = Infinity,
							minY = Infinity,
							minZ = Infinity;
						let maxX = -Infinity,
							maxY = -Infinity,
							maxZ = -Infinity;
						for (const root of container.rootNodes) {
							root.computeWorldMatrix(true);
							for (const mesh of root.getChildMeshes()) {
								mesh.computeWorldMatrix(true);
								const bb = mesh.getBoundingInfo().boundingBox;
								minX = Math.min(minX, bb.minimumWorld.x);
								minY = Math.min(minY, bb.minimumWorld.y);
								minZ = Math.min(minZ, bb.minimumWorld.z);
								maxX = Math.max(maxX, bb.maximumWorld.x);
								maxY = Math.max(maxY, bb.maximumWorld.y);
								maxZ = Math.max(maxZ, bb.maximumWorld.z);
							}
						}
						return {
							id,
							container,
							liftY: Number.isFinite(minY) ? -minY : 0,
							size: new Vector3(
								Math.max(0.1, maxX - minX),
								Math.max(0.1, maxY - minY),
								Math.max(0.1, maxZ - minZ),
							),
						};
					})
					.catch(() => null),
			);
		}
		return cache.get(id);
	}

	async function place(id, parent, opts, shadowGenerator = null) {
		const tpl = await load(id);
		if (!tpl || scene.isDisposed) return null;
		const inst = tpl.container.instantiateModelsToScene((n) => `${id}_${n}`, false, {
			doNotInstantiate: false,
		});
		const holder = new TransformNode(`gltf_${id}`, scene);
		holder.parent = parent;
		const sx = opts.scaleX ?? opts.scale ?? 1;
		const sy = opts.scaleY ?? opts.scale ?? 1;
		const sz = opts.scaleZ ?? opts.scale ?? 1;
		holder.position.set(opts.x, (opts.y ?? 0) + tpl.liftY * sy, opts.z);
		holder.rotation.set(opts.pitch ?? 0, opts.yaw ?? 0, opts.roll ?? 0);
		holder.scaling.set(sx, sy, sz);
		for (const root of inst.rootNodes) {
			root.parent = holder;
			for (const mesh of root.getChildMeshes()) {
				mesh.isPickable = false;
				mesh.receiveShadows = true;
				if (opts.castShadow && shadowGenerator) {
					shadowGenerator.addShadowCaster(mesh, false);
				}
			}
		}
		if (opts.freeze !== false) holder.freezeWorldMatrix();
		return holder;
	}

	async function scatterInstanced(id, placements, shadowGenerator = null) {
		if (!placements.length) return;
		const tpl = await load(id);
		if (!tpl || scene.isDisposed) return;
		const inst = tpl.container.instantiateModelsToScene((n) => `inst_${id}_${n}`, false, {
			doNotInstantiate: true,
		});
		const meshes = [];
		for (const root of inst.rootNodes) {
			root.computeWorldMatrix(true);
			for (const mesh of root.getChildMeshes()) {
				if (mesh.getTotalVertices() > 0) meshes.push(mesh);
			}
		}
		if (!meshes.length) return;

		const pos = new Vector3();
		const scale = new Vector3();
		const quat = new Quaternion();

		for (const mesh of meshes) {
			mesh.parent = null;
			mesh.position.setAll(0);
			mesh.rotationQuaternion = null;
			mesh.rotation.setAll(0);
			mesh.scaling.setAll(1);
			mesh.isPickable = false;
			mesh.receiveShadows = true;
			const buf = new Float32Array(placements.length * 16);
			for (let i = 0; i < placements.length; i++) {
				const p = placements[i];
				const sx = p.scaleX ?? p.scale ?? 1;
				const sy = p.scaleY ?? p.scale ?? 1;
				const sz = p.scaleZ ?? p.scale ?? 1;
				pos.set(p.x, (p.y ?? 0) + tpl.liftY * sy, p.z);
				scale.set(sx, sy, sz);
				Quaternion.RotationYawPitchRollToRef(p.yaw ?? 0, p.pitch ?? 0, p.roll ?? 0, quat);
				Matrix.Compose(scale, quat, pos).copyToArray(buf, i * 16);
			}
			mesh.thinInstanceSetBuffer("matrix", buf, 16, true);
			mesh.thinInstanceRefreshBoundingInfo(true);
			mesh.freezeWorldMatrix();
			if (shadowGenerator && placements[0]?.castShadow) {
				shadowGenerator.addShadowCaster(mesh, false);
			}
		}
	}

	return { load, place, scatterInstanced };
}

export async function buildGlTFPropsFromManifest(
	scene,
	map,
	manifest,
	random,
	shadowGenerator,
	{ doorMeshes, lampPoints },
) {
	const lib = await createModelLibrary(scene, manifest);
	const root = new TransformNode("manifest_gltf_props", scene);
	const width = map.WIDTH ?? map.width ?? 24;
	const depth = map.DEPTH ?? map.depth ?? 16;

	const jitterScale = (base = 1) => base * (0.9 + random() * 0.2);

	// 1. Clustered exterior grass, boulders, barrels & wall-base debris (real Poly Haven glTF models!)
	const grassClumps = [];
	const extRocks = [];
	const extBarrels = [];

	const clusters = [];
	for (let c = 0; c < 8; c++) {
		const angle = (c / 8) * Math.PI * 2 + (random() - 0.5) * 0.35;
		const dist = Math.max(width, depth) * 0.62 + 4 + random() * 11;
		clusters.push({
			x: width / 2 + Math.cos(angle) * dist,
			z: depth / 2 + Math.sin(angle) * dist,
		});
	}
	for (const [ci, cl] of clusters.entries()) {
		for (let g = 0; g < 6; g++) {
			grassClumps.push({
				x: cl.x + (random() - 0.5) * 7,
				y: -0.04,
				z: cl.z + (random() - 0.5) * 7,
				yaw: random() * Math.PI * 2,
				scale: 1.4 + random() * 1.1,
			});
		}
		if (ci < 4) {
			extRocks.push({
				x: cl.x + (random() - 0.5) * 4,
				y: -0.05,
				z: cl.z + (random() - 0.5) * 4,
				yaw: random() * Math.PI * 2,
				scale: 1.1 + random() * 0.8,
			});
		}
		extBarrels.push({
			x: cl.x + (random() - 0.5) * 4,
			y: 0,
			z: cl.z + (random() - 0.5) * 4,
			yaw: random() * Math.PI * 2,
			scale: jitterScale(1.0),
		});
	}

	for (const site of map.breaches) {
		if ((site.y ?? 0) > 0.5) continue;
		for (let k = 0; k < 4; k++) {
			const spread = (random() - 0.5) * 4.5;
			const back = 2.6 + random() * 5.2;
			grassClumps.push({
				x: site.x - site.nx * back + site.nz * spread,
				y: 0,
				z: site.z - site.nz * back - site.nx * spread,
				yaw: random() * Math.PI * 2,
				scale: 1.2 + random() * 0.9,
			});
		}
		extBarrels.push({
			x: site.x - site.nx * 4.2 + site.nz * 2.1,
			y: 0,
			z: site.z - site.nz * 4.2 - site.nx * 2.1,
			yaw: random() * Math.PI * 2,
			scale: jitterScale(1.0),
		});
	}

	// 2. Interior cover props (real glTF models — crates, barrels, tables, couches, TVs)
	const propCycle = [
		"wooden_crate_01",
		"Barrel_01",
		"wooden_table_02",
		"sofa_02",
		"Television_01",
		"cardboard_box_01",
	];
	const propPromises = map.props.map((part, idx) =>
		lib.place(
			propCycle[idx % propCycle.length],
			root,
			{
				x: part.x,
				y: part.bottom,
				z: part.z,
				yaw: (idx * 1.1) % (Math.PI * 2),
				scale: jitterScale(1.05),
				castShadow: true,
			},
			shadowGenerator,
		),
	);

	// 3. Exterior abandoned covered cars visible through windows
	const carPromises = [0, 1, 2].map((i) => {
		const site = map.breaches[i % map.breaches.length];
		return lib.place(
			"covered_car",
			root,
			{
				x: site.x - site.nx * (8.5 + i * 2.5) + site.nz * ((i - 1) * 3.8),
				y: 0,
				z: site.z - site.nz * (8.5 + i * 2.5) - site.nx * ((i - 1) * 3.8),
				yaw: random() * Math.PI * 2,
				scale: jitterScale(1.05),
				castShadow: true,
			},
			shadowGenerator,
		);
	});

	// 4. Real glTF Hanging Lamps & Lightbulbs
	const lampPromises = lampPoints.map((pt, idx) =>
		lib.place(idx % 2 === 0 ? "modern_ceiling_lamp_01" : "lightbulb_01", root, {
			x: pt.x,
			y: pt.y - 0.3,
			z: pt.z,
			yaw: random() * Math.PI * 2,
			scale: idx % 2 === 0 ? 0.95 : 1.4,
		}),
	);

	// 5. Pack-a-Punch glTF shrine (wooden_table_02 + Television_01 + lightbulb_01)
	const bx = map.upgradeBench.x;
	const bz = map.upgradeBench.z - (!map.tiles ? 0.5 : 0.6);
	const by = map.upgradeBench.y ?? 0;
	const papPromises = [
		lib.place("wooden_table_02", root, { x: bx, y: by, z: bz, yaw: 0, scale: 1.45 }),
		lib.place("Television_01", root, { x: bx, y: by + 0.92, z: bz, yaw: 0.15, scale: 1.05 }),
		lib.place("lightbulb_01", root, { x: bx + 0.75, y: by + 0.95, z: bz, yaw: -0.2, scale: 1.6 }),
	];

	// 6. Stair Debris built from real stacked glTF couch, barrel & crate (classic Nacht couch-on-stairs!)
	const debrisPromises = map.doors
		.filter((site) => site.kind === "debris")
		.map(async (site) => {
			const nodes = (
				await Promise.all([
					lib.place("sofa_02", root, {
						x: site.x,
						y: site.y ?? 0,
						z: site.z,
						yaw: (site.axis === "z" ? Math.PI / 2 : 0) + 0.14,
						scale: 1.05,
						freeze: false,
					}),
					lib.place("Barrel_01", root, {
						x: site.x,
						y: (site.y ?? 0) + 0.05,
						z: site.z + 0.65,
						yaw: 0.4,
						scale: 1.0,
						freeze: false,
					}),
					lib.place("wooden_crate_01", root, {
						x: site.x,
						y: (site.y ?? 0) + 0.72,
						z: site.z - 0.55,
						yaw: -0.35,
						scale: 0.95,
						freeze: false,
					}),
				])
			).filter(Boolean);
			doorMeshes.set(site.id, nodes);
		});

	await Promise.all([
		lib.scatterInstanced("Barrel_01", extBarrels, shadowGenerator),
		lib.scatterInstanced("boulder_01", extRocks, shadowGenerator),
		lib.scatterInstanced("grass_bermuda_01", grassClumps),
		...propPromises,
		...carPromises,
		...lampPromises,
		...papPromises,
		...debrisPromises,
	]);
}
