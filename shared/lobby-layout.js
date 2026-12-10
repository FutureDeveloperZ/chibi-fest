import {
	defaultEditorDocument,
	validateEditorDocument,
} from "./editor-document.js";
import { CITY_ASSETS } from "./city-assets.js";
export function defaultLobbyLayout() {
	return {
		version: 1,
		editor: defaultEditorDocument(),
		camera: { x: 0, y: 3.65, z: 12.7, targetY: 1.15, fov: 36 },
		lighting: { exposure: 1.05, sun: 2.7, ambient: 2.5 },
		scene: {
			waterY: -0.82,
			cityVisible: true,
			cityX: 0,
			cityY: 0,
			cityZ: 0,
			cityScale: 1,
			waterVisible: true,
			carrierVisible: true,
			carrierX: 15,
			carrierY: 7,
			carrierZ: -58,
			carrierScale: 0.9,
		},
		slots: [
			[-3.9, 0, -1.8],
			[-2.05, 0, -0.65],
			[0, 0, 1.15],
			[2.05, 0, -0.65],
			[3.9, 0, -1.8],
		].map(([x, y, z], i) => ({
			x,
			y: y + 0.075,
			z,
			scale: i === 2 ? 1.18 : 1.05,
			yaw: 0,
		})),
		ui: {
			navX: 50,
			navY: 2.2,
			intelX: 3,
			intelY: 16,
			readyX: 77,
			readyY: 47,
			readyWidth: 276,
			intelVisible: true,
			footerVisible: true,
			title: "Surface\noperations.",
			subtitle: "Wings of Victory",
			accent: "#ff5c28",
		},
		props: [],
	};
}
let current = defaultLobbyLayout();
export const getLobbyLayout = () => current;
export function setLobbyLayout(value) {
	current = validateLobbyLayout(value);
	return current;
}
export function validateLobbyLayout(value) {
	const d = defaultLobbyLayout(),
		out = structuredClone(d),
		assets = new Set(CITY_ASSETS.map((a) => a.id));
	if (!value || value.version !== 1) throw Error("Unsupported lobby layout");
	out.editor = validateEditorDocument(value.editor);
	const num = (n, min, max) => {
		if (typeof n !== "number" || !Number.isFinite(n) || n < min || n > max)
			throw Error("Lobby value outside supported range");
		return n;
	};
	const ranges = {
		camera: {
			x: [-30, 30],
			y: [1, 20],
			z: [5, 45],
			targetY: [-3, 10],
			fov: [20, 75],
		},
		lighting: { exposure: [0.2, 3], sun: [0, 8], ambient: [0, 8] },
		scene: {
			waterY: [-5, 1],
			cityX: [-40, 40],
			cityY: [-20, 20],
			cityZ: [-60, 30],
			cityScale: [0.3, 2],
			carrierX: [-100, 100],
			carrierY: [-20, 60],
			carrierZ: [-140, 20],
			carrierScale: [0.1, 4],
		},
		ui: {
			navX: [0, 100],
			navY: [0, 90],
			intelX: [0, 90],
			intelY: [0, 90],
			readyX: [0, 95],
			readyY: [0, 90],
			readyWidth: [150, 450],
		},
	};
	for (const [group, fields] of Object.entries(ranges))
		for (const [key, [min, max]] of Object.entries(fields))
			out[group][key] = num(value[group]?.[key] ?? d[group][key], min, max);
	for (const [group, keys] of [
		["scene", ["waterVisible", "carrierVisible", "cityVisible"]],
		["ui", ["intelVisible", "footerVisible"]],
	])
		for (const key of keys) out[group][key] = value[group]?.[key] !== false;
	for (const key of ["title", "subtitle"]) {
		const text = value.ui?.[key] ?? d.ui[key];
		if (typeof text !== "string" || text.length > 100)
			throw Error("Lobby text must be under 100 characters");
		out.ui[key] = text;
	}
	out.ui.accent = value.ui?.accent ?? d.ui.accent;
	if (!/^#[\da-f]{6}$/i.test(out.ui.accent))
		throw Error("Invalid accent color");
	if (!Array.isArray(value.slots) || value.slots.length !== 5)
		throw Error("A lobby needs five character slots");
	out.slots = value.slots.map((s) => ({
		x: num(s.x, -12, 12),
		y: num(s.y, -1, 6),
		z: num(s.z, -10, 10),
		scale: num(s.scale, 0.3, 2.5),
		yaw: num(s.yaw, -360, 360),
	}));
	if (!Array.isArray(value.props) || value.props.length > 100)
		throw Error("A lobby supports up to 100 added props");
	const ids = new Set();
	out.props = value.props.map((p) => {
		if (
			typeof p.id !== "string" ||
			!/^[-\w]+$/.test(p.id) ||
			ids.has(p.id) ||
			!assets.has(p.assetId)
		)
			throw Error("Invalid lobby prop");
		ids.add(p.id);
		return {
			id: p.id,
			assetId: p.assetId,
			x: num(p.x, -100, 100),
			y: num(p.y, -10, 60),
			z: num(p.z, -140, 30),
			scale: num(p.scale, 0.05, 10),
			pitch: num(p.pitch ?? 0, -360, 360),
			yaw: num(p.yaw, -360, 360),
			roll: num(p.roll ?? 0, -360, 360),
		};
	});
	return out;
}
