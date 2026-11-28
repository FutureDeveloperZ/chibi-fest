import { readFile, writeFile, mkdir, rename } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { emptyMapEdits } from "../shared/map-edit-state.js";
import { validateMapEdits } from "../shared/map-edit-validation.js";
const root = resolve(
	process.env.MAP_EDITOR_DIR ||
		fileURLToPath(new URL("../../map-lab/editor/", import.meta.url)),
);
let applied = emptyMapEdits();
async function read(name, fallback) {
	try {
		return validateMapEdits(
			JSON.parse(await readFile(resolve(root, name), "utf8")),
		);
	} catch (error) {
		if (error.code !== "ENOENT")
			console.warn("[map editor] Could not read saved layout", error.message);
		return fallback;
	}
}
export async function loadAppliedMap() {
	applied = await read("applied.json", emptyMapEdits());
	return applied;
}
export function localEditorRequest(req) {
	if (
		process.env.NODE_ENV === "production" &&
		process.env.ALLOW_MAP_EDITOR !== "true"
	)
		return false;
	const peer = req.socket.remoteAddress;
	if (!["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(peer)) return false;
	const origin = req.headers.origin;
	if (!origin) return req.method === "GET";
	try {
		const url = new URL(origin);
		return (
			["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) &&
			url.host === req.headers.host
		);
	} catch {
		return false;
	}
}
function json(res, status, data) {
	res.writeHead(status, {
		"Content-Type": "application/json",
		"Cache-Control": "no-store",
	});
	res.end(JSON.stringify(data));
}
async function save(name, edits) {
	await mkdir(root, { recursive: true });
	const path = resolve(root, name);
	await writeFile(path + ".tmp", JSON.stringify(edits, null, 2) + "\n");
	await rename(path + ".tmp", path);
}
async function body(req) {
	let text = "";
	for await (const chunk of req) {
		text += chunk;
		if (Buffer.byteLength(text) > 3 * 1024 * 1024)
			throw Error("Map draft exceeds 3 MB");
	}
	return validateMapEdits(JSON.parse(text));
}
export async function serveMapEditor(req, res, path, onApply) {
	if (path === "/api/map-layout" && req.method === "GET") {
		json(res, 200, applied);
		return true;
	}
	if (!["/api/map-draft", "/api/map-apply"].includes(path)) return false;
	if (!localEditorRequest(req)) {
		json(res, 403, {
			error: "Map draft saving is available only from the local editor.",
		});
		return true;
	}
	try {
		if (path === "/api/map-draft" && req.method === "GET") {
			json(res, 200, await read("draft.json", null));
			return true;
		}
		if (req.method !== "POST") {
			json(res, 405, { error: "Method unavailable" });
			return true;
		}
		if (path === "/api/map-draft") {
			const edits = await body(req);
			await save("draft.json", edits);
			json(res, 200, { saved: true });
		} else {
			const edits = await read("draft.json", null);
			if (!edits) throw Error("Save a draft first");
			onApply(edits);
			await save("applied.json", edits);
			applied = edits;
			json(res, 200, { applied: true });
		}
	} catch (error) {
		json(res, 400, { error: error.message });
	}
	return true;
}
