import { open } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { pipeline } from "node:stream/promises";

const root =
	process.env.MODEL_DIR ||
	fileURLToPath(new URL("../../assets/nkas-chibi/", import.meta.url));

export async function serveAsset(pathname, response) {
	const match = /^\/models\/(c\d{3,4}_\d{2})\.sdp$/.exec(pathname);
	if (!match) return false;
	const id = match[1];
	let file;
	try {
		file = await open(join(root, id, id + ".sdp"));
	} catch (error) {
		if (error.code !== "ENOENT") throw error;
		response.writeHead(404).end();
		return true;
	}
	try {
		const { size } = await file.stat();
		response.writeHead(200, {
			"Content-Type": "application/octet-stream",
			"Content-Length": size,
			"Cache-Control": "public, max-age=86400",
		});
		await pipeline(file.createReadStream({ autoClose: false }), response);
	} catch (error) {
		if (!response.destroyed) throw error;
	} finally {
		await file.close();
	}
	return true;
}
