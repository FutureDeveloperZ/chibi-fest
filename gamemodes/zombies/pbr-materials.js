import {
	Color3,
	DynamicTexture,
	PBRMaterial,
	RawTexture,
	StandardMaterial,
	Texture,
} from "@babylonjs/core";

export function makeRng(seed = 19450) {
	let s = seed >>> 0;
	return () => {
		s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
		return s / 4294967296;
	};
}

function buildNormalAndOrm(scene, name, height, { baseRough, roughVar, metallic, bumpStrength }) {
	const size = Math.round(Math.sqrt(height.length));
	const normalData = new Uint8Array(size * size * 4);
	const ormData = new Uint8Array(size * size * 4);

	const sample = (x, y) => height[((y + size) % size) * size + ((x + size) % size)];

	for (let y = 0; y < size; y++) {
		for (let x = 0; x < size; x++) {
			const idx = y * size + x;
			const hL = sample(x - 1, y);
			const hR = sample(x + 1, y);
			const hU = sample(x, y - 1);
			const hD = sample(x, y + 1);
			const dx = (hL - hR) * bumpStrength;
			const dy = (hU - hD) * bumpStrength;
			const dz = 1.0;
			const inv = 1 / Math.hypot(dx, dy, dz);

			const o = idx * 4;
			normalData[o] = Math.round((dx * inv * 0.5 + 0.5) * 255);
			normalData[o + 1] = Math.round((dy * inv * 0.5 + 0.5) * 255);
			normalData[o + 2] = Math.round((dz * inv * 0.5 + 0.5) * 255);
			normalData[o + 3] = 255;

			const h = height[idx];
			// Ambient occlusion (R), Roughness (G), Metallic (B)
			const ao = Math.max(0.35, Math.min(1.0, 0.58 + h * 0.45));
			const rough = Math.max(0.12, Math.min(0.98, baseRough + (0.5 - h) * roughVar));
			const metal = Math.max(0, Math.min(1, metallic));
			ormData[o] = Math.round(ao * 255);
			ormData[o + 1] = Math.round(rough * 255);
			ormData[o + 2] = Math.round(metal * 255);
			ormData[o + 3] = 255;
		}
	}

	const maxAniso = Math.min(16, scene.getEngine().getCaps().maxAnisotropy || 4);
	const normalTex = RawTexture.CreateRGBATexture(
		normalData,
		size,
		size,
		scene,
		true,
		false,
		Texture.TRILINEAR_SAMPLINGMODE,
	);
	normalTex.name = name + "_normal";
	normalTex.wrapU = normalTex.wrapV = Texture.WRAP_ADDRESSMODE;
	normalTex.anisotropicFilteringLevel = maxAniso;

	const ormTex = RawTexture.CreateRGBATexture(
		ormData,
		size,
		size,
		scene,
		true,
		false,
		Texture.TRILINEAR_SAMPLINGMODE,
	);
	ormTex.name = name + "_orm";
	ormTex.wrapU = ormTex.wrapV = Texture.WRAP_ADDRESSMODE;
	ormTex.anisotropicFilteringLevel = maxAniso;

	return { normalTex, ormTex };
}

export function createPbrPalette(scene, random) {
	const tileSizes = new Map();
	const maxAniso = Math.min(16, scene.getEngine().getCaps().maxAnisotropy || 4);

	function makePbr({
		name,
		hex,
		tileSize = 2,
		roughness = 0.84,
		roughVar = 0.26,
		metallic = 0.04,
		bumpStrength = 2.4,
		pattern = "concrete",
		emissiveHex = null,
		emissiveStrength = 0,
	}) {
		const mat = new PBRMaterial(name, scene);
		mat.albedoColor = Color3.FromHexString(hex);
		mat.roughness = 1;
		mat.metallic = 1;
		mat.useRoughnessFromMetallicTextureAlpha = false;
		mat.useRoughnessFromMetallicTextureGreen = true;
		mat.useMetallnessFromMetallicTextureBlue = true;
		mat.useAmbientOcclusionFromMetallicTextureRed = true;
		mat.ambientOcclusionTextureStrength = 0.85;
		mat.environmentIntensity = 0.42;
		mat.maxSimultaneousLights = 8;

		if (emissiveHex && emissiveStrength > 0) {
			mat.emissiveColor = Color3.FromHexString(emissiveHex).scale(emissiveStrength);
		}

		const size = 256;
		const albedo = new DynamicTexture(name + "_albedo", size, scene, true);
		const ctx = albedo.getContext();
		const img = ctx.createImageData(size, size);
		const height = new Float32Array(size * size);

		for (let y = 0; y < size; y++) {
			for (let x = 0; x < size; x++) {
				const idx = y * size + x;
				const n = random();
				let h = 0.52 + (n - 0.5) * 0.26;
				if (pattern === "wood") {
					const ring = Math.sin(y * 0.32 + Math.sin(x * 0.05) * 2.2) * 0.16;
					const plankSeam = y % 64 < 3 ? -0.35 : 0;
					h = 0.52 + ring + plankSeam + (n - 0.5) * 0.14;
				} else if (pattern === "tile") {
					const gx = x % 64;
					const gy = y % 64;
					const grout = gx < 3 || gy < 3 ? -0.38 : 0;
					h = 0.58 + grout + (n - 0.5) * 0.12;
				} else if (pattern === "metal") {
					const brush = Math.sin(x * 0.45) * 0.06;
					h = 0.5 + brush + (n - 0.5) * 0.16;
				} else if (pattern === "concrete") {
					const seam = y % 128 < 3 || (x % 128 < 2 && y % 256 < 128) ? -0.32 : 0;
					h = 0.54 + seam + (n - 0.5) * 0.28;
				} else if (pattern === "brick") {
					const row = Math.floor(y / 32);
					const offset = (row % 2) * 32;
					const mortar = y % 32 < 3 || (x + offset) % 64 < 3 ? -0.4 : 0;
					h = 0.56 + mortar + (n - 0.5) * 0.22;
				}
				h = Math.max(0, Math.min(1, h));
				height[idx] = h;
				const v = Math.round(165 + h * 85);
				const o = idx * 4;
				img.data[o] = v;
				img.data[o + 1] = v;
				img.data[o + 2] = v;
				img.data[o + 3] = 255;
			}
		}
		ctx.putImageData(img, 0, 0);

		// Add weathering, damp grime patches, rust streaks & hairline cracks
		if (pattern === "concrete" || pattern === "brick") {
			for (let i = 0; i < 18; i++) {
				const px = random() * size;
				const py = random() * size;
				const rad = 12 + random() * 38;
				const grad = ctx.createRadialGradient(px, py, 0, px, py, rad);
				grad.addColorStop(0, "rgba(38, 28, 20, 0.34)");
				grad.addColorStop(1, "rgba(38, 28, 20, 0)");
				ctx.fillStyle = grad;
				ctx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
			}
			// Branching cracks
			ctx.strokeStyle = "rgba(22, 20, 18, 0.58)";
			ctx.lineWidth = 1.1;
			for (let c = 0; c < 5; c++) {
				let cx = random() * size;
				let cy = random() * size;
				ctx.beginPath();
				ctx.moveTo(cx, cy);
				for (let s = 0; s < 10; s++) {
					cx += (random() - 0.5) * 18;
					cy += 4 + random() * 10;
					ctx.lineTo(cx, cy);
				}
				ctx.stroke();
			}
		} else if (pattern === "tile") {
			// Checkerboard stained hospital tile
			for (let ty = 0; ty < 4; ty++) {
				for (let tx = 0; tx < 4; tx++) {
					ctx.fillStyle =
						(tx + ty) % 2 === 0
							? "rgba(22, 34, 34, 0.42)"
							: "rgba(220, 232, 224, 0.14)";
					ctx.fillRect(tx * 64 + 2, ty * 64 + 2, 60, 60);
				}
			}
			for (let i = 0; i < 12; i++) {
				const px = random() * size;
				const py = random() * size;
				const rad = 10 + random() * 24;
				const grad = ctx.createRadialGradient(px, py, 0, px, py, rad);
				grad.addColorStop(0, "rgba(42, 26, 22, 0.28)");
				grad.addColorStop(1, "rgba(42, 26, 22, 0)");
				ctx.fillStyle = grad;
				ctx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
			}
		} else if (pattern === "wood") {
			for (let i = 0; i < 40; i++) {
				ctx.fillStyle = i % 2 ? "rgba(32, 20, 12, 0.22)" : "rgba(220, 195, 160, 0.12)";
				ctx.fillRect(random() * size, random() * size, 35 + random() * 85, 1.5);
			}
		} else if (pattern === "metal") {
			for (let i = 0; i < 24; i++) {
				ctx.fillStyle = "rgba(115, 58, 28, 0.24)";
				ctx.fillRect(random() * size, random() * size, 8 + random() * 26, 12 + random() * 34);
			}
		}

		albedo.update();
		albedo.wrapU = albedo.wrapV = Texture.WRAP_ADDRESSMODE;
		albedo.anisotropicFilteringLevel = maxAniso;
		mat.albedoTexture = albedo;

		const { normalTex, ormTex } = buildNormalAndOrm(scene, name, height, {
			baseRough: roughness,
			roughVar,
			metallic,
			bumpStrength,
		});
		mat.bumpTexture = normalTex;
		mat.bumpTexture.level = 0.85;
		mat.metallicTexture = ormTex;
		tileSizes.set(mat, tileSize);
		return mat;
	}

	function makeEmissive(name, hex, intensity = 1.6) {
		const mat = new StandardMaterial(name, scene);
		mat.diffuseColor = Color3.FromHexString(hex);
		mat.emissiveColor = Color3.FromHexString(hex).scale(intensity);
		mat.disableLighting = true;
		return mat;
	}

	// Decal / grime overlay materials (blood, soot/scorch, corner AO strip)
	function makeDecalMat(name, drawFn) {
		const tex = new DynamicTexture(name + "_tex", 256, scene, true);
		const ctx = tex.getContext();
		ctx.clearRect(0, 0, 256, 256);
		drawFn(ctx);
		tex.hasAlpha = true;
		tex.update();
		const mat = new StandardMaterial(name, scene);
		mat.diffuseTexture = tex;
		mat.useAlphaFromDiffuseTexture = true;
		mat.specularColor.setAll(0.08);
		mat.backFaceCulling = false;
		mat.zOffset = -2;
		return mat;
	}

	const bloodDecal = makeDecalMat("blood splatter decal", (ctx) => {
		for (let i = 0; i < 18; i++) {
			const cx = 128 + (random() - 0.5) * 90;
			const cy = 128 + (random() - 0.5) * 90;
			const r = 8 + random() * 32;
			const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
			grad.addColorStop(0, "rgba(74, 8, 12, 0.86)");
			grad.addColorStop(0.7, "rgba(56, 6, 10, 0.52)");
			grad.addColorStop(1, "rgba(40, 4, 8, 0)");
			ctx.fillStyle = grad;
			ctx.beginPath();
			ctx.arc(cx, cy, r, 0, Math.PI * 2);
			ctx.fill();
		}
	});

	const grimeDecal = makeDecalMat("wall grime decal", (ctx) => {
		const grad = ctx.createLinearGradient(0, 0, 0, 256);
		grad.addColorStop(0, "rgba(12, 11, 10, 0.62)");
		grad.addColorStop(0.55, "rgba(18, 16, 14, 0.24)");
		grad.addColorStop(1, "rgba(18, 16, 14, 0)");
		ctx.fillStyle = grad;
		ctx.fillRect(0, 0, 256, 256);
	});

	const cornerAoMat = makeDecalMat("baked corner ao", (ctx) => {
		const grad = ctx.createLinearGradient(0, 0, 0, 256);
		grad.addColorStop(0, "rgba(4, 6, 9, 0.68)");
		grad.addColorStop(0.4, "rgba(4, 6, 9, 0.22)");
		grad.addColorStop(1, "rgba(4, 6, 9, 0)");
		ctx.fillStyle = grad;
		ctx.fillRect(0, 0, 256, 256);
	});

	const water = new PBRMaterial("standing water", scene);
	water.albedoColor = Color3.FromHexString("#162c2b");
	water.roughness = 0.08;
	water.metallic = 0.18;
	water.environmentIntensity = 0.85;
	water.alpha = 0.88;

	return {
		tileSizes,
		concrete: makePbr({
			name: "poured concrete",
			hex: "#9b968a",
			tileSize: 2.1,
			roughness: 0.88,
			roughVar: 0.24,
			metallic: 0.03,
			bumpStrength: 2.8,
			pattern: "concrete",
		}),
		brick: makePbr({
			name: "ruined brick",
			hex: "#7c5f52",
			tileSize: 1.8,
			roughness: 0.9,
			roughVar: 0.2,
			metallic: 0.02,
			bumpStrength: 3.1,
			pattern: "brick",
		}),
		floor: makePbr({
			name: "worn stone floor",
			hex: "#616460",
			tileSize: 2.4,
			roughness: 0.78,
			roughVar: 0.34,
			metallic: 0.05,
			bumpStrength: 2.2,
			pattern: "concrete",
		}),
		wardTile: makePbr({
			name: "infirmary tile",
			hex: "#8ea8a0",
			tileSize: 2.0,
			roughness: 0.44,
			roughVar: 0.32,
			metallic: 0.06,
			bumpStrength: 1.8,
			pattern: "tile",
		}),
		upperFloor: makePbr({
			name: "weathered timber floor",
			hex: "#6b5542",
			tileSize: 1.6,
			roughness: 0.82,
			roughVar: 0.24,
			metallic: 0.02,
			bumpStrength: 2.4,
			pattern: "wood",
		}),
		ceiling: makePbr({
			name: "bunker roof",
			hex: "#3d4246",
			tileSize: 2.5,
			roughness: 0.92,
			roughVar: 0.16,
			metallic: 0.04,
			bumpStrength: 2.0,
			pattern: "concrete",
		}),
		steel: makePbr({
			name: "aged steel",
			hex: "#3a4348",
			tileSize: 1.6,
			roughness: 0.48,
			roughVar: 0.34,
			metallic: 0.78,
			bumpStrength: 1.6,
			pattern: "metal",
		}),
		rust: makePbr({
			name: "oxidized iron",
			hex: "#754c33",
			tileSize: 1.4,
			roughness: 0.76,
			roughVar: 0.28,
			metallic: 0.56,
			bumpStrength: 2.6,
			pattern: "metal",
		}),
		crate: makePbr({
			name: "military crate",
			hex: "#505946",
			tileSize: 1.1,
			roughness: 0.85,
			roughVar: 0.2,
			metallic: 0.04,
			bumpStrength: 2.2,
			pattern: "wood",
		}),
		rubber: makePbr({
			name: "dark iron trim",
			hex: "#1f242a",
			tileSize: 1.4,
			roughness: 0.62,
			roughVar: 0.22,
			metallic: 0.55,
			bumpStrength: 1.2,
			pattern: "metal",
		}),
		boards: makePbr({
			name: "barricade timber",
			hex: "#8c6745",
			tileSize: 1.15,
			roughness: 0.86,
			roughVar: 0.2,
			metallic: 0.02,
			bumpStrength: 2.5,
			pattern: "wood",
		}),
		darkWood: makePbr({
			name: "roof rafter",
			hex: "#4a3829",
			tileSize: 1.3,
			roughness: 0.88,
			roughVar: 0.18,
			metallic: 0.02,
			bumpStrength: 2.2,
			pattern: "wood",
		}),
		water,
		teal: makeEmissive("pack-a-punch glow", "#52e5f5", 1.7),
		amber: makeEmissive("bunker bulb", "#ffba6b", 1.85),
		moon: makeEmissive("cold fluorescent", "#a8d2f0", 1.45),
		red: makeEmissive("warning beacon", "#ff3b4a", 1.65),
		bloodDecal,
		grimeDecal,
		cornerAoMat,
	};
}
