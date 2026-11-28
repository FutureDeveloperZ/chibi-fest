import { readFile, writeFile, mkdir, rename } from "node:fs/promises";
import { resolve } from "node:path";
import { validateLobbyLayout } from "../shared/lobby-layout.js";
import { localEditorRequest } from "./map-editor.mjs";
let variants = [];
export async function loadLobbyVariants(root) {
	try {
		variants = validate(
			JSON.parse(await readFile(resolve(root, "lobby-variants.json"), "utf8")),
		);
	} catch {
		variants = [];
	}
}
function validate(value) {
	if (!Array.isArray(value) || value.length > 20)
		throw Error("At most 20 lobby variants");
	return value.map((v) => {
		if (
			typeof v.id !== "string" ||
			!/^[\w-]{1,100}$/.test(v.id) ||
			typeof v.name !== "string" ||
			v.name.length > 100
		)
			throw Error("Invalid variant");
		const start = v.start ? Date.parse(v.start) : null,
			end = v.end ? Date.parse(v.end) : null;
		if (
			(start !== null && !Number.isFinite(start)) ||
			(end !== null && !Number.isFinite(end)) ||
			(start !== null && end !== null && end <= start)
		)
			throw Error("Invalid variant schedule");
		return {
			id: v.id,
			name: v.name,
			start: v.start || null,
			end: v.end || null,
			layout: validateLobbyLayout(v.layout),
		};
	});
}
export function scheduledLobby(fallback) {
	const now = Date.now();
	return (
		variants.find(
			(v) =>
				v.start &&
				Date.parse(v.start) <= now &&
				(!v.end || Date.parse(v.end) > now),
		)?.layout ?? fallback
	);
}
export async function serveLobbyVariants(req, res, path, root, activate) {
	if (path !== "/api/lobby-variants") return false;
	const reply = (status, value) => {
		res.writeHead(status, {
			"Content-Type": "application/json",
			"Cache-Control": "no-store",
		});
		res.end(JSON.stringify(value));
	};
	if (!localEditorRequest(req)) {
		reply(403, { error: "Local editor only" });
		return true;
	}
	try {
		if (req.method === "GET") {
			reply(200, variants);
			return true;
		}
		if (req.method !== "POST") {
			reply(405, { error: "Method unavailable" });
			return true;
		}
		let text = "";
		for await (const chunk of req) {
			text += chunk;
			if (Buffer.byteLength(text) > 2e6)
				throw Error("Variant collection too large");
		}
		const body = JSON.parse(text);
		if (body.activate) {
			const variant = variants.find((v) => v.id === body.activate);
			if (!variant) throw Error("Unknown variant");
			await activate(variant.layout);
			reply(200, { applied: true });
			return true;
		}
		const next = validate(body);
		await mkdir(root, { recursive: true });
		const file = resolve(root, "lobby-variants.json");
		await writeFile(file + ".tmp", JSON.stringify(next));
		await rename(file + ".tmp", file);
		variants = next;
		reply(200, { saved: true });
	} catch (e) {
		reply(400, { error: e.message });
	}
	return true;
}
