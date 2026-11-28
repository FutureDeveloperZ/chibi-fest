import {
	loadLobbyVariants,
	scheduledLobby,
	serveLobbyVariants,
} from "./lobby-variants.mjs";
import { readFile, writeFile, mkdir, rename } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
	defaultLobbyLayout,
	validateLobbyLayout,
} from "../shared/lobby-layout.js";
import { localEditorRequest } from "./map-editor.mjs";
const root = resolve(
	process.env.MAP_EDITOR_DIR ||
		fileURLToPath(new URL("../../map-lab/editor/", import.meta.url)),
);
let applied = defaultLobbyLayout();
async function read(name, fallback) {
	try {
		return validateLobbyLayout(
			JSON.parse(await readFile(resolve(root, name), "utf8")),
		);
	} catch (error) {
		if (error.code !== "ENOENT") console.warn("[lobby editor]", error.message);
		return fallback;
	}
}
export async function loadAppliedLobby() {
	applied = await read("lobby-applied.json", defaultLobbyLayout());
	await loadLobbyVariants(root);
}
async function save(name, value) {
	await mkdir(root, { recursive: true });
	const path = resolve(root, name);
	await writeFile(path + ".tmp", JSON.stringify(value, null, 2));
	await rename(path + ".tmp", path);
}
function json(res, status, value) {
	res.writeHead(status, {
		"Content-Type": "application/json",
		"Cache-Control": "no-store",
	});
	res.end(JSON.stringify(value));
}
export async function serveLobbyEditor(req, res, path) {
	if (
		await serveLobbyVariants(req, res, path, root, async (layout) => {
			await save("lobby-applied.json", layout);
			applied = layout;
		})
	)
		return true;
	if (path === "/api/lobby-layout" && req.method === "GET") {
		json(res, 200, scheduledLobby(applied));
		return true;
	}
	if (!["/api/lobby-draft", "/api/lobby-apply"].includes(path)) return false;
	if (!localEditorRequest(req)) {
		json(res, 403, {
			error: "Lobby editing is available only from the local editor.",
		});
		return true;
	}
	try {
		if (req.method === "GET" && path === "/api/lobby-draft") {
			json(res, 200, await read("lobby-draft.json", null));
			return true;
		}
		if (req.method !== "POST") {
			json(res, 405, { error: "Method unavailable" });
			return true;
		}
		if (path === "/api/lobby-draft") {
			let text = "";
			for await (const chunk of req) {
				text += chunk;
				if (Buffer.byteLength(text) > 256 * 1024)
					throw Error("Lobby draft exceeds 256 KB");
			}
			const layout = validateLobbyLayout(JSON.parse(text));
			await save("lobby-draft.json", layout);
			json(res, 200, { saved: true });
		} else {
			const layout = await read("lobby-draft.json", null);
			if (!layout) throw Error("Save a lobby draft first");
			await save("lobby-applied.json", layout);
			applied = layout;
			json(res, 200, { applied: true });
		}
	} catch (error) {
		json(res, 400, { error: error.message });
	}
	return true;
}
