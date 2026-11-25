import { access, open } from "node:fs/promises";
import { constants, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { pipeline } from "node:stream/promises";

const bundledRoot = fileURLToPath(new URL("../assets/nkas-chibi/", import.meta.url));
const root = resolve(process.env.MODEL_DIR ||
	(existsSync(bundledRoot) ? bundledRoot : fileURLToPath(new URL("../../assets/nkas-chibi/", import.meta.url))));

const packPath = id => join(root, id, id + ".sdp");
const loggedFailures = new Set();
function logFailure(id, error) {
	const code = error.code ?? error.name;
	const key = id + ":" + code;
	if (loggedFailures.has(key)) return;
	loggedFailures.add(key);
	console.warn("[models] Pack unavailable", { id, path: packPath(id), code });
}

export async function checkModelStorage() {
	console.info("[models] Model directory", { path: root });
	try {
		await access(packPath("c010_00"), constants.R_OK);
		console.info("[models] Rapi pack is readable");
	} catch (error) {
		logFailure("c010_00", error);
	}
}

export async function serveAsset(pathname, response, method) {
	const match = /^\/models\/(c\d{3,4}_\d{2})\.sdp$/.exec(pathname);
	if (!match) return false;
	const id = match[1];
	let file;
	try {
		file = await open(packPath(id));
	} catch (error) {
		logFailure(id, error);
		if (error.code !== "ENOENT" && error.code !== "ENOTDIR") throw error;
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
		if (method === "HEAD") response.end();
		else await pipeline(file.createReadStream({ autoClose: false }), response);
	} catch (error) {
		if (!response.destroyed) {
			logFailure(id, error);
			throw error;
		}
	} finally {
		await file.close();
	}
	return true;
}
