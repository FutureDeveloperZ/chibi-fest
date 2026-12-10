import {
	DynamicTexture,
	EngineStore,
	PBRMaterial,
	Texture,
} from "@babylonjs/core";
import { seeded } from "./field-surface.js";

function lerp(a, b, t) {
	return a + (b - a) * t;
}

function hash(x, y) {
	let v = Math.imul(x ^ 0x6372, 1597334677) ^ Math.imul(y ^ 0x7819, 3812015801);
	v = Math.imul(v ^ (v >>> 16), 0x45d9f3b);
	return ((v ^ (v >>> 16)) >>> 0) / 4294967296;
}

function noise(x, y) {
	const i = Math.floor(x);
	const j = Math.floor(y);
	let u = x - i;
	let v = y - j;
	u = u * u * (3 - 2 * u);
	v = v * v * (3 - 2 * v);
	return lerp(
		lerp(hash(i, j), hash(i + 1, j), u),
		lerp(hash(i, j + 1), hash(i + 1, j + 1), u),
		v,
	);
}

function createSurfaceTexture(name, size, drawPixels, scene) {
	const tex = new DynamicTexture(
		name,
		{ width: size, height: size },
		scene,
		true,
	);
	const ctx = tex.getContext();
	drawPixels(ctx, size);
	tex.wrapU = Texture.WRAP_ADDRESSMODE;
	tex.wrapV = Texture.WRAP_ADDRESSMODE;
	tex.anisotropicFilteringLevel = 4;
	tex.update(true);
	return tex;
}

export function urbanMaterials(scene = EngineStore.LastCreatedScene) {
	const size = 256;
	const concreteTex = createSurfaceTexture(
		"urbanConcreteTex",
		size,
		(ctx, s) => {
			const pixels = ctx.createImageData(s, s);
			const rand = seeded(432);
			for (let y = 0; y < s; y++) {
				for (let x = 0; x < s; x++) {
					const stains = noise(x / 28, y / 49);
					const grime = noise(x / 8, y / 24);
					const p = 4 * (x + y * s);
					let v = 170 + stains * 45 + grime * 24 + (rand() - 0.5) * 47;
					if (y % 127 === 1 || (x + Math.floor(y / 128) * 67) % 128 === 0) {
						v -= 40;
					}
					if (Math.abs((x % 128) - 5) < 1.5 && Math.abs((y % 64) - 5) < 1.5) {
						v -= 75;
					}
					pixels.data[p] = v;
					pixels.data[p + 1] = v + (stains - 0.5) * 8;
					pixels.data[p + 2] = v - 3;
					pixels.data[p + 3] = 255;
				}
			}
			ctx.putImageData(pixels, 0, 0);
			for (let k = 0; k < 6; k++) {
				let x = rand() * s;
				let y = rand() * s;
				ctx.beginPath();
				ctx.moveTo(x, y);
				for (let i = 0; i < 7; i++) {
					x += (rand() - 0.6) * 10;
					y += rand() * 6;
					ctx.lineTo(x, y);
				}
				ctx.strokeStyle = "#3c39373e";
				ctx.lineWidth = 0.65;
				ctx.stroke();
			}
		},
		scene,
	);

	const concrete = new PBRMaterial("urbanConcreteMat", scene);
	concrete.albedoTexture = concreteTex;
	concrete.roughness = 0.97;
	concrete.metallic = 0;

	return {
		concrete,
		concreteTexture: concreteTex,
	};
}
