import {
	Color3,
	DynamicTexture,
	Mesh,
	MeshBuilder,
	PBRMaterial,
	ShaderMaterial,
	StandardMaterial,
	Texture,
	VertexBuffer,
} from "@babylonjs/core";
import { loadGun } from "../../client/guns.js";
import { WEAPONS } from "../../shared/weapons.js";
import { applyLighting, setupPostFX } from "./atmosphere.js";
import { BOARDS, CEILING, FLOOR_HEIGHT, box, boardBox, doorBox } from "./bunker.js";
import { makeRng } from "./pbr-materials.js";
import {
	buildGlTFPropsFromManifest,
	buildSplatTerrain,
	loadAssetManifest,
} from "./terrain-and-props.js";

function createManifestPbrPalette(scene, manifest) {
	const tileSizes = new Map();
	const maxAniso = Math.min(16, scene.getEngine().getCaps().maxAnisotropy || 4);

	function loadPbrFromRole(name, role, { tileSize = 2.4, tint = "#ffffff", metallic = 0.05, roughness = 0.88 }) {
		const entry = manifest.textures.find((t) => t.role === role) ?? manifest.textures[0];
		const mat = new PBRMaterial(name, scene);
		mat.albedoColor = Color3.FromHexString(tint);
		mat.metallic = metallic;
		mat.roughness = roughness;
		mat.environmentIntensity = 0.45;
		mat.maxSimultaneousLights = 8;

		const prep = (relPath, linear = false) => {
			if (!relPath) return null;
			const tex = new Texture(`/assets/${relPath}`, scene, false, true);
			tex.wrapU = tex.wrapV = Texture.WRAP_ADDRESSMODE;
			tex.anisotropicFilteringLevel = maxAniso;
			if (linear) tex.gammaSpace = false;
			return tex;
		};
		mat.albedoTexture = prep(entry.maps.diffuse, false);
		const norm = prep(entry.maps.normal, true);
		if (norm) {
			mat.bumpTexture = norm;
			mat.bumpTexture.level = 0.95;
		}
		const rough = prep(entry.maps.roughness, true);
		if (rough) {
			mat.microSurfaceTexture = rough;
			mat.useMicroSurfaceFromReflectivityMapAlpha = false;
		}
		const ao = prep(entry.maps.ao, true);
		if (ao) {
			mat.ambientTexture = ao;
			mat.ambientTextureStrength = 0.85;
		}
		tileSizes.set(mat, tileSize);
		return mat;
	}

	function makeEmissive(name, hex, intensity = 1.65) {
		const mat = new StandardMaterial(name, scene);
		mat.diffuseColor = Color3.FromHexString(hex);
		mat.emissiveColor = Color3.FromHexString(hex).scale(intensity);
		mat.disableLighting = true;
		return mat;
	}

	const water = new PBRMaterial("standing_water", scene);
	water.albedoColor = Color3.FromHexString("#162c2b");
	water.roughness = 0.08;
	water.metallic = 0.2;
	water.environmentIntensity = 0.85;
	water.alpha = 0.88;

	return {
		tileSizes,
		concrete: loadPbrFromRole("ph_concrete", "concrete", { tileSize: 2.6, tint: "#b8b4aa", roughness: 0.9 }),
		brick: loadPbrFromRole("ph_brick", "brick", { tileSize: 2.2, tint: "#c8b4a8", roughness: 0.92 }),
		floor: loadPbrFromRole("ph_floor", "asphalt", { tileSize: 2.8, tint: "#9ea29e", roughness: 0.85 }),
		wardFloor: loadPbrFromRole("ph_ward_floor", "concrete", { tileSize: 2.2, tint: "#84a49e", roughness: 0.62 }),
		wood: loadPbrFromRole("ph_wood", "wood", { tileSize: 2.0, tint: "#b0967c", roughness: 0.84 }),
		darkWood: loadPbrFromRole("ph_dark_wood", "wood", { tileSize: 1.8, tint: "#6e5640", roughness: 0.88 }),
		metal: loadPbrFromRole("ph_metal", "rust", { tileSize: 2.0, tint: "#8e969a", metallic: 0.68, roughness: 0.56 }),
		rust: loadPbrFromRole("ph_rust", "rust", { tileSize: 1.8, tint: "#9c6d4e", metallic: 0.48, roughness: 0.78 }),
		ceiling: loadPbrFromRole("ph_ceiling", "concrete", { tileSize: 3.0, tint: "#5d6266", roughness: 0.95 }),
		water,
		teal: makeEmissive("pap_glow", "#52e5f5", 1.7),
		amber: makeEmissive("bulb_amber", "#ffba6b", 1.8),
		moon: makeEmissive("bulb_cold", "#a8d2f0", 1.5),
		red: makeEmissive("bulb_red", "#ff3b4a", 1.65),
	};
}

function createBlockBuilder(scene, tileSizes, masonry, shadowGenerator) {
	return function block(name, part, mat, { castShadow = false, receiveShadow = true } = {}) {
		const mesh = MeshBuilder.CreateBox(
			name,
			{
				width: part.width,
				depth: part.depth,
				height: Math.max(0.01, part.top - part.bottom),
			},
			scene,
		);
		mesh.position.set(part.x, (part.top + part.bottom) / 2, part.z);
		mesh.material = mat;
		const tileSize = tileSizes.get(mat);
		if (tileSize) {
			const positions = mesh.getVerticesData(VertexBuffer.PositionKind);
			const normals = mesh.getVerticesData(VertexBuffer.NormalKind);
			const uvs = mesh.getVerticesData(VertexBuffer.UVKind);
			for (let i = 0, uv = 0; i < positions.length; i += 3, uv += 2) {
				const [x, y, z] = [positions[i], positions[i + 1], positions[i + 2]];
				uvs[uv] = (normals[i] ? z + part.z : x + part.x) / tileSize;
				uvs[uv + 1] = (normals[i + 1] ? z + part.z : y + mesh.position.y) / tileSize;
			}
			mesh.setVerticesData(VertexBuffer.UVKind, uvs);
		}
		mesh.isPickable = false;
		mesh.receiveShadows = receiveShadow;
		if (castShadow && shadowGenerator) shadowGenerator.addShadowCaster(mesh, false);
		mesh.freezeWorldMatrix();
		masonry.push(mesh);
		return mesh;
	};
}

function createSignBuilder(scene) {
	return function sign(name, subtitle, x, y, z, yaw, width = 2.4, accent = "#c24438") {
		const mesh = MeshBuilder.CreatePlane(
			name,
			{ width, height: width * 0.28, sideOrientation: Mesh.DOUBLESIDE },
			scene,
		);
		mesh.position.set(x, y, z);
		mesh.rotation.y = yaw;
		mesh.isPickable = false;
		const tex = new DynamicTexture(
			name + " lettering",
			{ width: 512, height: 144 },
			scene,
			true,
			Texture.TRILINEAR_SAMPLINGMODE,
		);
		const ctx = tex.getContext();
		ctx.fillStyle = "#12161b";
		ctx.fillRect(0, 0, 512, 144);
		ctx.fillStyle = accent;
		ctx.fillRect(0, 0, 10, 144);
		ctx.fillStyle = "#eee3cc";
		ctx.font = "bold 40px monospace";
		ctx.fillText(name, 28, subtitle ? 66 : 88, 462);
		if (subtitle) {
			ctx.fillStyle = "#8bc5cc";
			ctx.font = "bold 23px monospace";
			ctx.fillText(subtitle, 30, 110, 455);
		}
		tex.update();
		const mat = new StandardMaterial(name + " panel", scene);
		mat.diffuseTexture = tex;
		mat.emissiveTexture = tex;
		mat.specularColor.setAll(0.05);
		mesh.material = mat;
		mesh.freezeWorldMatrix();
		return mesh;
	};
}

function makeHelpDoorSign(scene, x, y, z, yaw) {
	const mesh = MeshBuilder.CreatePlane(
		"help-graffiti",
		{ width: 1.9, height: 0.72, sideOrientation: Mesh.DOUBLESIDE },
		scene,
	);
	mesh.position.set(x, y, z);
	mesh.rotation.y = yaw;
	mesh.isPickable = false;
	const tex = new DynamicTexture("help-tex", { width: 512, height: 192 }, scene, true);
	const ctx = tex.getContext();
	ctx.fillStyle = "#181716";
	ctx.fillRect(0, 0, 512, 192);
	ctx.fillStyle = "#b82020";
	ctx.font = "italic bold 132px sans-serif";
	ctx.fillText("HELP", 68, 142);
	tex.update();
	const mat = new StandardMaterial("help-door-mat", scene);
	mat.diffuseTexture = tex;
	mat.emissiveTexture = tex;
	mat.specularColor.setAll(0.04);
	mesh.material = mat;
	mesh.freezeWorldMatrix();
	return mesh;
}

function buildSkyDome(scene, map, random) {
	if (map.id !== "freight") return;
	const width = map.WIDTH ?? map.width ?? 24;
	const depth = map.DEPTH ?? map.depth ?? 16;
	const sky = MeshBuilder.CreateSphere(
		"dawn_sky_dome",
		{ diameter: 112, segments: 24, sideOrientation: Mesh.BACKSIDE },
		scene,
	);
	sky.position.set(width / 2, 0, depth / 2);
	const dawn = new DynamicTexture("dawn sky", { width: 1024, height: 512 }, scene, false);
	const ctx = dawn.getContext();
	const gradient = ctx.createLinearGradient(0, 0, 0, 512);
	for (const [at, tone] of [
		[0, "#243550"],
		[0.32, "#7f8295"],
		[0.47, "#ffc088"],
		[0.53, "#a87058"],
		[1, "#665450"],
	])
		gradient.addColorStop(at, tone);
	ctx.fillStyle = gradient;
	ctx.fillRect(0, 0, 1024, 512);
	for (let i = 0; i < 160; i++) {
		ctx.fillStyle = i % 3 ? "#66597128" : "#f6cfaa38";
		ctx.beginPath();
		ctx.ellipse(
			random() * 1024,
			142 + random() * 101,
			5 + random() * 46,
			0.5 + random() * 2.2,
			-0.025,
			0,
			2 * Math.PI,
		);
		ctx.fill();
	}
	dawn.update();
	const skyMaterial = new ShaderMaterial(
		"dawn",
		scene,
		{
			vertexSource:
				"precision highp float; attribute vec3 position; attribute vec2 uv; uniform mat4 worldViewProjection; varying vec2 skyUV; void main(){skyUV=uv;gl_Position=worldViewProjection*vec4(position,1.0);}",
			fragmentSource:
				"precision mediump float; uniform sampler2D sky; varying vec2 skyUV; void main(){gl_FragColor=texture2D(sky,skyUV);}",
		},
		{ attributes: ["position", "uv"], uniforms: ["worldViewProjection"], samplers: ["sky"] },
	);
	skyMaterial.setTexture("sky", dawn);
	sky.material = skyMaterial;
	sky.isPickable = false;
}

function buildArchitecture(scene, map, palette, block, addLamp, sign) {
	const { WIDTH, DEPTH, stairs, walls, doors, breaches } = map;
	const original = !map.tiles;
	const lampPoints = [];
	const doorMeshes = new Map();
	const barrierMeshes = new Map();

	if (original) {
		// Nacht der Untoten two-story bunker structure with real 2K Poly Haven PBR textures
		block("ground_slab", box(WIDTH / 2, DEPTH / 2, WIDTH, DEPTH, 0, -0.045), palette.floor);
		block("upper_slab_main", box(WIDTH / 2, 6.5, WIDTH, 13.0, FLOOR_HEIGHT, FLOOR_HEIGHT - 0.24), palette.wood, {
			castShadow: true,
		});
		block("upper_slab_sw", box(1.1, 14.5, 2.2, 3.0, FLOOR_HEIGHT, FLOOR_HEIGHT - 0.24), palette.wood);
		block("upper_slab_mid", box(12.0, 14.5, 5.0, 3.0, FLOOR_HEIGHT, FLOOR_HEIGHT - 0.24), palette.wood);
		block("upper_slab_se", box(22.9, 14.5, 2.2, 3.0, FLOOR_HEIGHT, FLOOR_HEIGHT - 0.24), palette.wood);

		// Bombed-out roof with skylight rafters
		block("roof_west", box(4.5, DEPTH / 2, 9.5, DEPTH + 0.6, CEILING + 0.28, CEILING), palette.ceiling, {
			castShadow: true,
		});
		block("roof_east", box(19.5, DEPTH / 2, 9.5, DEPTH + 0.6, CEILING + 0.28, CEILING), palette.ceiling, {
			castShadow: true,
		});
		block("roof_north_mid", box(12, 2.5, 5.5, 5.4, CEILING + 0.28, CEILING), palette.ceiling, {
			castShadow: true,
		});
		block("roof_south_mid", box(12, 13.2, 5.5, 6.0, CEILING + 0.28, CEILING), palette.ceiling, {
			castShadow: true,
		});
		for (let x = 9.8; x <= 14.2; x += 1.45) {
			block("roof_rafter", box(x, 7.6, 0.22, 5.6, CEILING + 0.14, CEILING - 0.18), palette.darkWood, {
				castShadow: true,
			});
		}
		for (let x = 2.5; x < WIDTH; x += 4.5) {
			block("ground_joist", box(x, 6.5, 0.24, 12.6, FLOOR_HEIGHT - 0.24, FLOOR_HEIGHT - 0.44), palette.darkWood);
			block("upper_joist", box(x, DEPTH / 2, 0.24, DEPTH - 0.5, CEILING, CEILING - 0.22), palette.darkWood);
		}
		// Walkable steps for both staircases
		for (const stair of stairs) {
			const steps = 16;
			const span = stair.x1 - stair.x0;
			const stepW = span / steps;
			const stepH = FLOOR_HEIGHT / steps;
			const midZ = (stair.z0 + stair.z1) / 2;
			const widthZ = stair.z1 - stair.z0;
			for (let i = 0; i < steps; i++) {
				const top = (i + 1) * stepH;
				const x =
					stair.riseDir > 0
						? stair.x0 + (i + 0.5) * stepW
						: stair.x1 - (i + 0.5) * stepW;
				block("stair_step", box(x, midZ, stepW + 0.04, widthZ, top, Math.max(0, top - 0.34)), palette.wood);
			}
		}

		const list = [
			[6.5, FLOOR_HEIGHT - 0.25, 4.5, "#ffba70", 1.25, 14, true],
			[5.5, FLOOR_HEIGHT - 0.25, 11.2, "#9ec4de", 0.65, 11, false],
			[18.5, FLOOR_HEIGHT - 0.25, 5.5, "#ff995e", 1.15, 14, true],
			[18.5, FLOOR_HEIGHT - 0.25, 11.2, "#ff685c", 0.7, 11, true],
			[6.2, CEILING - 0.05, 5.2, "#a4c8e8", 0.95, 15, false],
			[12.0, CEILING - 0.05, 7.6, "#8eb8e0", 1.25, 17, false],
			[18.5, CEILING - 0.05, 4.8, "#6ee7f2", 1.15, 15, false],
		];
		for (const [x, y, z, hex, intensity, range, flicker] of list) {
			addLamp({ x, y, z, hex, intensity, range, flicker, beam: true });
			lampPoints.push({ x, y, z });
		}
		sign("NACHT DER UNTOTEN", "AIRFIELD BUNKER · HOLD THE BREACHES", 6.5, 3.1, 0.27, 0, 3.8, "#d93b3b");
	} else {
		const floorMat = map.id === "ward" ? palette.wardFloor : palette.floor;
		for (const tile of map.tiles) {
			const { x, z, room } = tile;
			block("room_floor", box(x, z, 4, 4, 0, -0.045), floorMat);
			if (map.id === "sump" && room === "third") {
				block("water_channel", box(x - 1.46, z, 0.62, 4, 0.012, 0), palette.water);
			}
			if (map.id !== "freight" || room !== "start") {
				block("room_roof", box(x, z, 4.04, 4.04, 4.08, 3.8), palette.ceiling, { castShadow: true });
				block("room_joist", box(x, z, 0.22, 3.9, 3.8, 3.6), palette.darkWood);
			}
		}
		for (const room of map.rooms) {
			const tiles = map.tiles.filter((t) => t.room === room.id);
			const step = Math.max(1, Math.floor(tiles.length / 2));
			for (let i = 0; i < tiles.length; i += step) {
				const { x, z } = tiles[i];
				const daylight = map.id === "freight" && room.id === "start";
				addLamp({
					x,
					y: 3.45,
					z,
					hex: daylight ? "#ffd091" : room.id === "second" ? "#8badbc" : map.lamp,
					intensity: daylight ? 1.85 : 1.25,
					range: daylight ? 18 : 12,
					flicker: !daylight && i % 2 === 0,
					beam: !daylight,
				});
				lampPoints.push({ x, y: 3.45, z });
			}
		}
		const startWindow = map.breaches[0];
		sign(
			map.names[0].toUpperCase(),
			map.name.toUpperCase(),
			startWindow.x + 1.35,
			startWindow.y + 2.98,
			startWindow.z + 0.27,
			0,
			2.1,
		);
	}

	// Solid PBR Walls (Poly Haven 2K brick / concrete) with baseboards, pilasters & service pipes
	const wallMat = map.id === "freight" ? palette.brick : palette.concrete;
	for (const part of walls) {
		const isWood = part.kind === "wood";
		block("wall", part, isWood ? palette.darkWood : wallMat, { castShadow: !isWood });
		if (isWood || part.top - part.bottom < 2.8) continue;
		const wide = part.width > part.depth;
		const y = part.bottom;
		block("plinth", box(part.x, part.z, part.width + 0.03, part.depth + 0.03, y + 0.34, y), palette.metal);
		if (Math.max(part.width, part.depth) >= 2.6) {
			block(
				"pipe",
				box(part.x, part.z, part.width + 0.08, part.depth + 0.08, y + 3.16, y + 3.08),
				palette.rust,
			);
			block(
				"pilaster",
				box(part.x, part.z, wide ? 0.34 : part.width + 0.14, wide ? part.depth + 0.14 : 0.34, part.top, y),
				palette.concrete,
			);
		}
	}

	// Doors & Window Frames + Wooden Barricade Planks
	for (const site of doors) {
		if (site.kind !== "debris") {
			const shape = doorBox(site);
			const panel = block(
				"door_panel",
				{ ...shape, width: shape.width - 0.06, depth: shape.depth - 0.06 },
				palette.darkWood,
			);
			const bar = block(
				"door_bar",
				{ ...shape, bottom: 1.05, top: 1.22, width: shape.width + 0.04, depth: shape.depth + 0.04 },
				palette.rust,
			);
			const badge =
				site.id === "help"
					? makeHelpDoorSign(scene, site.x - 0.28, 1.85, site.z, -Math.PI / 2)
					: sign(
							site.name.replace(/^Open\s+/i, "").toUpperCase(),
							site.cost + " PTS",
							site.x - (site.axis === "z" ? 0.28 : 0),
							(site.y ?? 0) + 1.9,
							site.z - (site.axis === "x" ? 0.28 : 0),
							site.axis === "z" ? -Math.PI / 2 : 0,
							1.8,
						);
			doorMeshes.set(site.id, [panel, bar, badge]);
		}
	}

	for (const site of breaches) {
		const parallelX = site.axis === "x";
		const planks = [];
		for (let i = 0; i < BOARDS; i++) {
			planks.push(block("barricade_plank", boardBox(site, i), palette.wood));
		}
		barrierMeshes.set(site.id, planks);
		for (const side of [-1, 1]) {
			const x = site.x + (parallelX ? side * 1.21 : 0);
			const z = site.z + (parallelX ? 0 : side * 1.21);
			block(
				"window_jamb",
				box(x, z, parallelX ? 0.18 : 0.62, parallelX ? 0.62 : 0.18, site.y + 2.74, site.y + 0.7),
				palette.rust,
			);
		}
		block(
			"window_sill",
			box(site.x, site.z, parallelX ? 2.6 : 0.68, parallelX ? 0.68 : 2.6, site.y + 0.82, site.y + 0.72),
			palette.metal,
		);
		block(
			"window_lintel",
			box(site.x, site.z, parallelX ? 2.62 : 0.66, parallelX ? 0.66 : 2.62, site.y + 2.78, site.y + 2.66),
			palette.metal,
		);
		if ((site.y ?? 0) > 0.5) {
			const cx = site.x - site.nx * 4.5;
			const cz = site.z - site.nz * 4.5;
			block(
				"exterior_catwalk",
				box(cx, cz, parallelX ? 3.4 : 9.0, parallelX ? 9.0 : 3.4, site.y, site.y - 0.28),
				palette.darkWood,
			);
			block(
				"catwalk_support",
				box(
					site.x - site.nx * 3.5,
					site.z - site.nz * 3.5,
					parallelX ? 2.8 : 0.4,
					parallelX ? 0.4 : 2.8,
					site.y - 0.28,
					0,
				),
				palette.concrete,
			);
		}
	}

	return { lampPoints, doorMeshes, barrierMeshes };
}

function mergeStaticGeometry(masonry, movable) {
	const batches = new Map();
	for (const mesh of masonry) {
		if (movable.has(mesh)) continue;
		if (!batches.has(mesh.material)) batches.set(mesh.material, []);
		batches.get(mesh.material).push(mesh);
	}
	for (const [surface, meshes] of batches) {
		if (meshes.length < 2) continue;
		const merged = Mesh.MergeMeshes(meshes, true, true);
		if (merged) {
			merged.name = surface.name;
			merged.isPickable = false;
			merged.receiveShadows = true;
			merged.freezeWorldMatrix();
		}
	}
}

export function createBunkerArt(scene, map) {
	const random = makeRng(19450 + map.id.charCodeAt(0) * 97);
	const { shadowGenerator, addLamp, updateLighting } = applyLighting(scene, map);
	setupPostFX(scene, map);
	buildSkyDome(scene, map, random);

	const sign = createSignBuilder(scene);
	const doorMeshes = new Map();
	const barrierMeshes = new Map();

	const original = !map.tiles;
	for (const rack of map.racks) {
		const nx = Math.sin(rack.yaw);
		const nz = Math.cos(rack.yaw);
		sign(
			WEAPONS[rack.weapon].name.split(" · ")[0].toUpperCase(),
			rack.cost + " POINTS",
			rack.x + nx * 0.08,
			(rack.y ?? 0) + 2.42,
			rack.z + nz * 0.08,
			rack.yaw,
			1.75,
		);
		void loadGun(rack.weapon, scene)
			.then((gun) => {
				gun.object.position.set(rack.x + nx * 0.2, (rack.y ?? 0) + 1.62, rack.z + nz * 0.2);
				gun.object.rotation.y = rack.yaw + Math.PI / 2;
				gun.object.scaling.setAll(1.32);
			})
			.catch(() => {});
	}

	const bx = map.upgradeBench.x;
	const bz = map.upgradeBench.z - (original ? 0.5 : 0.6);
	const by = map.upgradeBench.y ?? 0;
	sign("PACK-A-PUNCH", "WEAPON UPGRADE  /  3200 PTS", bx, by + 2.42, bz + 0.15, 0, 2.5, "#52e5f5");

	void loadAssetManifest()
		.then(async (manifest) => {
			if (scene.isDisposed) return;
			const palette = createManifestPbrPalette(scene, manifest);
			const masonry = [];
			const block = createBlockBuilder(scene, palette.tileSizes, masonry, shadowGenerator);

			buildSplatTerrain(scene, map, manifest, random);
			const arch = buildArchitecture(scene, map, palette, block, addLamp, sign);
			for (const [k, v] of arch.doorMeshes) doorMeshes.set(k, v);
			for (const [k, v] of arch.barrierMeshes) barrierMeshes.set(k, v);

			const movable = new Set([...doorMeshes.values(), ...barrierMeshes.values()].flat());
			mergeStaticGeometry(masonry, movable);

			await buildGlTFPropsFromManifest(scene, map, manifest, random, shadowGenerator, {
				doorMeshes,
				lampPoints: arch.lampPoints,
			});
		})
		.catch((err) => {
			console.error("Failed to build manifest map:", err);
		});

	return function update(state, dt = 0) {
		updateLighting(dt);
		for (const [id, nodes] of doorMeshes)
			for (const node of nodes) node.setEnabled(!state.opened.has(id));
		for (const [id, nodes] of barrierMeshes) {
			const count = state.barriers.get(id).boards;
			nodes.forEach((node, index) => node.setEnabled(index < count));
		}
	};
}
