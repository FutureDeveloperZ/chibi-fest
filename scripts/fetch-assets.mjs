#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const OUT_DIR = path.join(ROOT, "public", "assets");
const MANIFEST_PATH = path.join(OUT_DIR, "manifest.json");
const API = "https://api.polyhaven.com";
const HEADERS = {
	"User-Agent": "NikkeZombiesAssetFetcher/1.0 (+https://polyhaven.com)",
	Accept: "application/json",
};

async function fetchJson(url) {
	const res = await fetch(url, { headers: HEADERS });
	if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
	return res.json();
}

async function fileExists(filePath) {
	try {
		const st = await fs.stat(filePath);
		return st.size > 0;
	} catch {
		return false;
	}
}

async function downloadFile(url, destPath) {
	if (await fileExists(destPath)) return "skipped";
	await fs.mkdir(path.dirname(destPath), { recursive: true });
	const res = await fetch(url, { headers: { "User-Agent": HEADERS["User-Agent"] } });
	if (!res.ok) throw new Error(`HTTP ${res.status} downloading ${url}`);
	const buf = Buffer.from(await res.arrayBuffer());
	await fs.writeFile(destPath, buf);
	return "downloaded";
}

async function runPool(items, concurrency, worker) {
	const results = [];
	let cursor = 0;
	async function next() {
		while (cursor < items.length) {
			const idx = cursor++;
			results[idx] = await worker(items[idx], idx);
		}
	}
	await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, next));
	return results;
}

function scoreAsset(id, info, groups) {
	const hay = `${id} ${info.name ?? ""} ${(info.tags ?? []).join(" ")} ${(info.categories ?? []).join(" ")}`.toLowerCase();
	for (const [category, patterns] of groups) {
		for (const p of patterns) {
			if (hay.includes(p)) return category;
		}
	}
	return null;
}

function pickModels(catalog, targetCount = 25) {
	const buckets = {
		structural: ["wall", "concrete", "brick", "barrier", "pillar", "column", "fence", "gate", "door", "ruin", "arch"],
		barrels_crates: ["barrel", "crate", "pallet", "cardboard", "jerrycan", "drum", "chest", "ammo"],
		furniture_prop: ["table", "chair", "cabinet", "shelf", "bench", "desk", "radio", "television", "generator"],
		lighting: ["lamp", "lantern", "street_light", "floodlight", "industrial_light", "sconce"],
		nature_debris: ["rock", "boulder", "stone", "tree", "stump", "log", "rubble", "debris", "tire", "trash", "garbage"],
		vehicles: ["car", "truck", "cart", "wheelbarrow", "wreck"],
	};
	const groups = Object.entries(buckets);
	const grouped = Object.fromEntries(groups.map(([k]) => [k, []]));

	for (const [id, info] of Object.entries(catalog)) {
		const cat = scoreAsset(id, info, groups);
		if (cat) grouped[cat].push({ id, name: info.name ?? id, category: cat, tags: info.tags ?? [] });
	}
	// Deterministic sort by download_count desc so we get high-quality popular CC0 assets
	for (const list of Object.values(grouped)) {
		list.sort((a, b) => (catalog[b.id].download_count ?? 0) - (catalog[a.id].download_count ?? 0));
	}

	const quotas = {
		structural: 5,
		barrels_crates: 5,
		furniture_prop: 4,
		lighting: 3,
		nature_debris: 6,
		vehicles: 2,
	};
	const picked = [];
	const seen = new Set();
	for (const [cat, limit] of Object.entries(quotas)) {
		for (const item of grouped[cat]) {
			if (picked.length >= targetCount || seen.has(item.id)) continue;
			if (picked.filter((p) => p.category === cat).length >= limit) break;
			seen.add(item.id);
			picked.push(item);
		}
	}
	// Fill any remainder from all matched models
	for (const list of Object.values(grouped)) {
		for (const item of list) {
			if (picked.length >= targetCount) break;
			if (!seen.has(item.id)) {
				seen.add(item.id);
				picked.push(item);
			}
		}
	}
	return picked;
}

function pickTextures(catalog) {
	const wanted = [
		["dirt", ["mud", "dirt", "soil", "ground"]],
		["gravel", ["gravel", "pebble", "rubble"]],
		["concrete", ["concrete", "plaster", "cement"]],
		["grass", ["grass", "moss", "forest_floor"]],
		["brick", ["brick", "stone_wall"]],
		["rust", ["rust", "corrugated", "metal_plate"]],
		["wood", ["wood_plank", "planks", "weathered_wood", "timber"]],
		["asphalt", ["asphalt", "cobble", "pavement"]],
	];
	const picked = [];
	const seen = new Set();
	const entries = Object.entries(catalog).sort(
		(a, b) => (b[1].download_count ?? 0) - (a[1].download_count ?? 0),
	);
	for (const [role, keywords] of wanted) {
		for (const [id, info] of entries) {
			if (seen.has(id)) continue;
			const hay = `${id} ${info.name ?? ""} ${(info.tags ?? []).join(" ")}`.toLowerCase();
			if (keywords.some((kw) => hay.includes(kw))) {
				seen.add(id);
				picked.push({ id, role, name: info.name ?? id });
				break;
			}
		}
	}
	return picked;
}

async function fetchModelAsset(item) {
	const files = await fetchJson(`${API}/files/${item.id}`);
	const gltfTree = files.gltf?.["1k"]?.gltf ?? files.gltf?.["2k"]?.gltf;
	if (!gltfTree?.url) {
		console.warn(`  [skip model] ${item.id}: no 1k/2k gltf entry`);
		return null;
	}
	const modelDir = path.join(OUT_DIR, "models", item.id);
	const mainFileName = path.basename(new URL(gltfTree.url).pathname);
	const downloads = [{ url: gltfTree.url, dest: path.join(modelDir, mainFileName) }];
	for (const [relPath, meta] of Object.entries(gltfTree.include ?? {})) {
		if (!meta?.url) continue;
		downloads.push({ url: meta.url, dest: path.join(modelDir, relPath) });
	}
	let count = 0;
	for (const dl of downloads) {
		const status = await downloadFile(dl.url, dl.dest);
		if (status === "downloaded") count++;
	}
	console.log(`  [model] ${item.id} (${item.category}) -> ${downloads.length} files (${count} new)`);
	return {
		id: item.id,
		name: item.name,
		category: item.category,
		path: `models/${item.id}/${mainFileName}`,
		files: downloads.map((d) => path.relative(OUT_DIR, d.dest).replaceAll("\\", "/")),
	};
}

async function fetchTextureAsset(item) {
	const files = await fetchJson(`${API}/files/${item.id}`);
	const mapKeys = {
		diffuse: ["Diffuse", "diff", "albedo"],
		normal: ["nor_gl", "nor_dx"],
		roughness: ["Rough", "rough"],
		ao: ["AO", "ao"],
	};
	const texDir = path.join(OUT_DIR, "textures", item.id);
	const maps = {};
	const downloadedFiles = [];

	for (const [slot, candidates] of Object.entries(mapKeys)) {
		let entry = null;
		for (const key of candidates) {
			const resNode = files[key]?.["2k"] ?? files[key]?.["1k"];
			if (resNode) {
				entry = resNode.jpg ?? resNode.png ?? Object.values(resNode)[0];
				if (entry?.url) break;
			}
		}
		if (!entry?.url) continue;
		const fileName = path.basename(new URL(entry.url).pathname);
		const dest = path.join(texDir, fileName);
		await downloadFile(entry.url, dest);
		const rel = path.relative(OUT_DIR, dest).replaceAll("\\", "/");
		maps[slot] = rel;
		downloadedFiles.push(rel);
	}
	if (!maps.diffuse) {
		console.warn(`  [skip texture] ${item.id}: missing diffuse`);
		return null;
	}
	console.log(`  [texture] ${item.id} (${item.role}) -> ${Object.keys(maps).join(", ")}`);
	return {
		id: item.id,
		role: item.role,
		name: item.name,
		maps,
		files: downloadedFiles,
	};
}

async function main() {
	console.log("Fetching Poly Haven catalogs...");
	const [modelsCatalog, texturesCatalog] = await Promise.all([
		fetchJson(`${API}/assets?t=models`),
		fetchJson(`${API}/assets?t=textures`),
	]);

	const selectedModels = pickModels(modelsCatalog, 25);
	const selectedTextures = pickTextures(texturesCatalog);
	console.log(
		`Selected ${selectedModels.length} models and ${selectedTextures.length} PBR texture sets.`,
	);

	const models = (await runPool(selectedModels, 4, fetchModelAsset)).filter(Boolean);
	const textures = (await runPool(selectedTextures, 4, fetchTextureAsset)).filter(Boolean);

	const manifest = {
		source: "Poly Haven CC0 (https://polyhaven.com)",
		generatedAt: new Date().toISOString(),
		models,
		textures,
	};
	await fs.mkdir(OUT_DIR, { recursive: true });
	await fs.writeFile(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + "\n");
	console.log(
		`Done! Wrote ${models.length} models and ${textures.length} textures to ${MANIFEST_PATH}`,
	);
}

main().catch((err) => {
	console.error("Asset fetch failed:", err.message);
	process.exit(1);
});
