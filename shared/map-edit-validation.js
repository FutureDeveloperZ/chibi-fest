import { validateEditorDocument } from "./editor-document.js";
import { CITY_ASSETS } from "./city-assets.js";
import { emptyMapEdits } from "./map-edit-state.js";
const assets = new Set(CITY_ASSETS.map((a) => a.id));
const object = (v) => v && typeof v === "object" && !Array.isArray(v);
function number(v, min, max) {
	if (typeof v !== "number" || !Number.isFinite(v) || v < min || v > max)
		throw Error("Map value outside supported range");
	return v;
}
function id(v) {
	if (
		typeof v !== "string" ||
		v.length > 180 ||
		!/^[-\w:]+$/.test(v) ||
		["__proto__", "constructor", "prototype"].includes(v)
	)
		throw Error("Invalid placement identifier");
	return v;
}
function points(v, min) {
	if (!Array.isArray(v) || v.length < min || v.length > 100)
		throw Error("Invalid drawing points");
	return v.map((p) => {
		if (!Array.isArray(p) || p.length !== 2)
			throw Error("Invalid drawing point");
		return [number(p[0], -1200, 1200), number(p[1], -1200, 1200)];
	});
}
function patch(v) {
	if (!object(v)) throw Error("Invalid prop transform");
	const out = {};
	for (const k of ["x", "y", "z"])
		if (k in v) out[k] = number(v[k], -1200, 1200);
	if ("scale" in v) out.scale = number(v.scale, 0.05, 12);
	if ("pitch" in v) out.pitch = number(v.pitch, -10000, 10000);
	if ("yaw" in v) out.yaw = number(v.yaw, -10000, 10000);
	if ("roll" in v) out.roll = number(v.roll, -10000, 10000);
	if ("removed" in v) out.removed = v.removed === true;
	if ("blocking" in v) out.blocking = v.blocking !== false;
	return out;
}
export function validateMapEdits(v) {
	if (!object(v) || v.version !== 1)
		throw Error("This is not a version 1 Surface map layout");
	const out = emptyMapEdits();
	out.editor = validateEditorDocument(v.editor);
	if (!object(v.props) || Object.keys(v.props).length > 6000)
		throw Error("Too many prop changes");
	for (const [key, value] of Object.entries(v.props))
		out.props[id(key)] = patch(value);
	for (const [key, max] of [
		["added", 3000],
		["terrain", 2000],
		["roads", 150],
		["removedRoads", 150],
		["water", 150],
	])
		if (!Array.isArray(v[key]) || v[key].length > max)
			throw Error("Invalid " + key + " list");
	out.added = v.added.map((a) => {
		if (
			!object(a) ||
			!assets.has(a.assetId) ||
			!String(a.id).startsWith("custom:")
		)
			throw Error("Unknown added model");
		return {
			id: id(a.id),
			assetId: a.assetId,
			x: number(a.x, -1200, 1200),
			z: number(a.z, -1200, 1200),
			...patch(a),
			blocking: a.blocking !== false,
		};
	});
	if (new Set(out.added.map((a) => a.id)).size !== out.added.length)
		throw Error("Duplicate added placement ID");
	if (v.paint !== undefined) {
		if (!Array.isArray(v.paint) || v.paint.length > 3000)
			throw Error("Invalid terrain paint");
		out.paint = v.paint.map((p) => {
			if (!["grass", "sand", "rock", "snow"].includes(p.texture))
				throw Error("Unknown paint texture");
			return {
				x: number(p.x, -1200, 1200),
				z: number(p.z, -1200, 1200),
				radius: number(p.radius, 2, 120),
				texture: p.texture,
			};
		});
	}
	out.terrain = v.terrain.map((s) => {
		if (!object(s) || !["raise", "flatten", "noise"].includes(s.mode))
			throw Error("Invalid terrain brush");
		return {
			x: number(s.x, -1200, 1200),
			z: number(s.z, -1200, 1200),
			radius: number(s.radius, 2, 120),
			strength: number(s.strength, -12, 12),
			mode: s.mode,
			level: number(s.level ?? 0, -1, 45),
		};
	});
	out.roads = v.roads.map((r) => ({
		id: id(r.id),
		points: points(r.points, 2),
		width: number(r.width, 3, 40),
		...(r.damagedStart === true ? { damagedStart: true } : {}),
		...(r.damagedEnd === true ? { damagedEnd: true } : {}),
	}));
	out.removedRoads = v.removedRoads.map(id);
	out.water = v.water.map((w) => ({
		id: id(w.id),
		points: points(w.points, 3),
		water: w.water !== false,
	}));
	if (v.removedChunks !== undefined) {
		if (!Array.isArray(v.removedChunks) || v.removedChunks.length > 81)
			throw Error("Invalid removedChunks list");
		out.removedChunks = [
			...new Set(
				v.removedChunks.map((key) => {
					if (typeof key !== "string" || !/^[0-8],[0-8]$/.test(key))
						throw Error("Invalid terrain chunk key");
					return key;
				}),
			),
		];
	}
	return out;
}
