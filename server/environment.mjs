import { open } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { pipeline } from "node:stream/promises";
import { CITY_ASSETS, ENV_TEXTURES } from "../shared/city-assets.js";

const root = resolve(
	process.env.MAP_ASSET_DIR ||
		fileURLToPath(new URL("../../map-lab/br-map/", import.meta.url)),
);
const files = new Map(
	CITY_ASSETS.map((a) => [
		`/environment/${a.id}.glb`,
		{ path: `models/${a.id}.glb`, mime: "model/gltf-binary" },
	]),
);

for (const texture of ENV_TEXTURES)
	files.set(`/environment/textures/${texture.name}`, {
		path: `textures/${texture.name}`,
		mime: texture.mime,
	});

// Explicit allowlist; this route cannot expose arbitrary files from the extraction workspace.
export async function serveEnvironment(path, response, method) {
	if (!path.startsWith("/environment/")) return false;
	const entry = files.get(path);
	if (!entry) {
		response.writeHead(404).end();
		return true;
	}
	let file;
	try {
		file = await open(resolve(root, entry.path));
		const { size } = await file.stat();
		response.writeHead(200, {
			"Content-Type": entry.mime,
			"Content-Length": size,
			"Cache-Control": "public, max-age=3600",
			"X-Content-Type-Options": "nosniff",
		});
		if (method === "HEAD") response.end();
		else await pipeline(file.createReadStream({ autoClose: false }), response);
	} catch (error) {
		if (response.headersSent) {
			if (!response.destroyed) response.destroy();
		} else if (error.code === "ENOENT" || error.code === "ENOTDIR")
			response.writeHead(404).end();
		else throw error;
	} finally {
		await file?.close();
	}
	return true;
}
