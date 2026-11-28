import * as THREE from "three";
import { OBSTACLES, ROAD_X, ROAD_Z, SCENERY_HALF } from "../shared/world.js";

export function seeded(seed) {
	return () => {
		seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
		return seed / 4294967296;
	};
}

// Painted at one scale for sharp lane markings, fine cracks and patches of scrub.
export function groundTexture(soil) {
	const canvas = document.createElement("canvas");
	canvas.width = canvas.height = 4096;
	const g = canvas.getContext("2d");
	const rand = seeded(476);
	const extent = SCENERY_HALF;
	const span = extent * 2;
	const scale = canvas.width / span;
	g.scale(scale, scale);
	g.translate(extent, extent);
	const rect = (x, z, w, d, color) => {
		g.fillStyle = color;
		g.fillRect(x, z, w, d);
	};
	function line(x, z, ex, ez, color, width) {
		g.strokeStyle = color;
		g.lineWidth = width;
		g.beginPath();
		g.moveTo(x, z);
		g.lineTo(ex, ez);
		g.stroke();
	}
	function label(str, x, z, size, color) {
		g.fillStyle = color;
		g.textAlign = "center";
		g.font = `bold ${size}px monospace`;
		g.fillText(str, x, z);
	}
	rect(-extent, -extent, span, span, "#8a9078");
	if (soil) {
		const pattern = g.createPattern(soil, "repeat");
		pattern.setTransform(new DOMMatrix().scale(0.035));
		g.globalAlpha = 0.65;
		rect(-extent, -extent, span, span, pattern);
		g.globalAlpha = 1;
	}
	for (let i = 0; i < 440; i++) {
		const x = rand() * span - extent,
			z = rand() * span - extent,
			r = 2 + rand() * 9;
		const patch = g.createRadialGradient(x, z, 0, x, z, r);
		patch.addColorStop(0, rand() < 0.5 ? "#c2b697aa" : "#64765baa");
		patch.addColorStop(1, "#83946c00");
		rect(x - r, z - r, r * 2, r * 2, patch);
	}
	// Gravel, faded concrete aprons and the raised curbs around both city blocks.
	rect(-87, -84, 78, 73, "#a2a29466");
	rect(8, -83, 78, 74, "#bbc0b7");
	rect(9, 10, 38, 38, "#b4bab0");
	for (const o of OBSTACLES.filter(
		(o) =>
			o.kind === "ruin" ||
			o.kind === "block" ||
			o.kind === "bunker" ||
			o.kind === "relay",
	)) {
		const sx = o.x - o.w * 0.5 - 1.47,
			sz = o.z - o.d * 0.5 - 1.47,
			w = o.w + 2.94,
			d = o.d + 2.94;
		rect(sx, sz, w, d, "#a6a79b");
		for (let j = 0; j < w; j += 1.5)
			line(sx + j, sz, sx + j, sz + d, "#6f756b66", 0.09);
		for (let j = 0; j < d; j += 1.5)
			line(sx, sz + j, sx + w, sz + j, "#6f756b66", 0.09);
	}
	for (let x = 10; x < 87; x += 6) line(x, -83, x, -9, "#7d867f55", 0.1);
	for (let z = -82; z < -9; z += 6) line(8, z, 86, z, "#7d867f55", 0.1);
	for (let i = 0; i < 5; i++) {
		rect(9 + i * 3.1, -23, 2.8, 0.14, "#e4cc79");
		rect(9 + i * 3.1, -23, 0.14, 5, "#e4cc79");
	}
	// Three north/south axes and three east/west axes connect all four landing districts.
	const axes = ROAD_X,
		crossings = ROAD_Z;
	function road(pos, vertical) {
		g.save();
		if (vertical) g.rotate(Math.PI / 2);
		const c = vertical ? -pos : pos;
		rect(-extent, c - 5.6, span, 11.2, "#c3c1ae");
		rect(-extent, c - 5.15, span, 10.3, "#6b7072");
		rect(-extent, c - 4.55, span, 0.09, "#d2cdc0");
		rect(-extent, c + 4.48, span, 0.09, "#c3beb3");
		for (let t = -extent; t < extent; t += 6)
			rect(t, c - 0.09, 2.8, 0.18, "#d3c392");
		g.restore();
	}
	for (const x of axes) road(x, true);
	for (const z of crossings) road(z, false);
	for (const x of axes)
		for (const z of crossings) {
			rect(x - 5.2, z - 5.2, 10.4, 10.4, "#6b7072");
			for (let i = -3.5; i <= 3.5; i += 1.4) {
				rect(x + i, z - 6.8, 0.65, 1.3, "#c4c3b7");
				rect(x + 5.7, z + i, 1.3, 0.65, "#c4c3b7");
			}
		}
	// Subsidence, asphalt repairs and branching fissures interrupt the abandoned avenues.
	for (let i = 0; i < 180; i++) {
		const vertical = i % 2 === 0,
			p = (vertical ? axes : crossings)[i % axes.length] + (rand() - 0.5) * 7.5,
			along = rand() * span - extent;
		const x = vertical ? p : along,
			z = vertical ? along : p;
		g.save();
		g.translate(x, z);
		g.rotate(rand() * 0.29);
		if (i % 3 === 0)
			rect(-0.55, -0.28, 1 + rand() * 2.7, 0.4 + rand() * 1.3, "#52595655");
		const size = 0.6 + rand() * 2.8;
		g.fillStyle = i % 4 === 0 ? "#56634f88" : "#4e555466";
		g.beginPath();
		for (let j = 0; j < 9; j++) {
			const a = (j * Math.PI * 2) / 9,
				r = size * (0.28 + rand() * 0.55);
			const px = Math.cos(a) * r,
				py = Math.sin(a) * r * 0.63;
			if (j === 0) g.moveTo(px, py);
			else g.lineTo(px, py);
		}
		g.closePath();
		g.fill();
		for (let k = 0; k < 3; k++) {
			let px = 0,
				py = 0,
				angle = rand() * Math.PI * 2;
			for (let j = 0; j < 5; j++) {
				const qx = px + Math.cos(angle) * 0.55 * size,
					qy = py + Math.sin(angle) * 0.55 * size;
				line(px, py, qx, qy, "#373e3b88", 0.06 + rand() * 0.06);
				px = qx;
				py = qy;
				angle += (rand() - 0.5) * 1.4;
			}
		}
		g.restore();
	}
	for (let i = 0; i < 280; i++) {
		let x = rand() * span - extent,
			z = rand() * span - extent;
		for (let j = 0; j < 3; j++) {
			const nx = x + rand() * 1.5 - 0.6,
				nz = z + rand() * 1.3 - 0.4;
			line(x, z, nx, nz, "#464c4933", 0.046 + rand() * 0.06);
			x = nx;
			z = nz;
		}
	}
	for (let i = 0; i < 26000; i++) {
		const x = rand() * span - extent,
			z = rand() * span - extent;
		rect(
			x,
			z,
			rand() * 0.5 + 0.06,
			rand() * 0.23 + 0.04,
			rand() < 0.5 ? "#26382718" : "#eeebce1d",
		);
	}
	g.save();
	g.translate(24, 25);
	g.strokeStyle = "#f3e8b6";
	g.lineWidth = 0.27;
	g.beginPath();
	g.arc(0, 0, 5.5, 0, 2 * Math.PI);
	g.stroke();
	rect(-1.9, -2.3, 0.55, 4.6, "#e8dab0");
	rect(1.35, -2.3, 0.55, 4.6, "#e8dab0");
	rect(-1.7, -0.29, 3.2, 0.58, "#e8dab0");
	g.restore();
	label("FREIGHT  48", 32, -56.6, 1.15, "#5b635a");
	label("LZ  01", 24, 33, 1.08, "#636960");
	// Contact shadows keep small props anchored without shadow-map cost.
	for (const o of OBSTACLES) {
		const sx = o.x - o.w / 2,
			sz = o.z - o.d / 2;
		rect(sx + 0.4, sz + 0.45, o.w + 0.4, o.d + 0.5, "#383c3422");
		rect(sx + 0.65, sz + 0.7, o.w + 0.2, o.d + 0.3, "#383c341b");
	}
	const tex = new THREE.CanvasTexture(canvas);
	tex.colorSpace = THREE.SRGBColorSpace;
	tex.anisotropy = 4;
	return tex;
}
