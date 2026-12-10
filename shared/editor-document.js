export const OBJECT_TYPES = [
	"spawn",
	"drop-route",
	"loot",
	"chest",
	"ammo",
	"supply",
	"vehicle",
	"poi",
	"storm",
	"kill-volume",
	"protection",
	"no-build",
	"respawn",
	"spectator",
	"npc",
	"portal",
	"queue",
	"leaderboard",
	"hologram",
	"shop",
	"target",
	"emote",
	"vip",
	"light",
	"sound",
];
export function defaultEditorDocument() {
	return {
		version: 1,
		metadata: {
			thumbnail: "",
			name: "Surface",
			author: "",
			description: "",
			maxPlayers: 100,
			modes: ["solo", "squads"],
		},
		layers: [
			{
				id: "default",
				name: "Default",
				visible: true,
				locked: false,
				color: "#70c7ff",
			},
		],
		objects: [],
		environment: {
			exposure: 1.05,
			bloom: false,
			skyColor: "#acc0c4",
			sun: 1,
			ambient: 1,
			fog: 1,
			time: 12,
			weather: "clear",
			waterLevel: -1.65,
			mapHalfSize: 360,
		},
		rules: { noDamage: true, noBuild: true, fallReset: -20, movement: true },
	};
}
export function validateEditorDocument(value) {
	const out = defaultEditorDocument();
	if (value === undefined) return out;
	if (!value || value.version !== 1) throw Error("Unsupported editor document");
	const text = (v, max = 200) => {
		if (typeof v !== "string" || v.length > max) throw Error("Invalid text");
		return v;
	};
	const number = (v, min, max) => {
		if (!Number.isFinite(v) || v < min || v > max)
			throw Error("Invalid editor number");
		return v;
	};
	const clean = (v) =>
		JSON.parse(JSON.stringify(v), (k, x) => {
			if (["__proto__", "prototype", "constructor"].includes(k))
				throw Error("Unsafe property");
			return x;
		});
	if (value.metadata) {
		out.metadata = {
			thumbnail:
				typeof value.metadata.thumbnail === "string" &&
				value.metadata.thumbnail.length <= 100000 &&
				(!value.metadata.thumbnail ||
					/^data:image\/(jpeg|png);base64,/.test(value.metadata.thumbnail))
					? value.metadata.thumbnail
					: "",
			name: text(value.metadata.name),
			author: text(value.metadata.author),
			description: text(value.metadata.description, 2000),
			maxPlayers: number(value.metadata.maxPlayers, 1, 100),
			modes: value.metadata.modes.filter((v) => ["solo", "squads"].includes(v)),
		};
		if (!out.metadata.modes.length)
			throw Error("Select at least one supported mode");
	}
	if (
		!Array.isArray(value.layers) ||
		value.layers.length > 100 ||
		!Array.isArray(value.objects) ||
		value.objects.length > 6000
	)
		throw Error("Invalid editor objects");
	out.layers = value.layers.map((l) => ({
		id: text(l.id),
		name: text(l.name),
		visible: l.visible !== false,
		locked: l.locked === true,
		color: /^#[0-9a-f]{6}$/i.test(l.color) ? l.color : "#70c7ff",
	}));
	out.objects = value.objects.map((o) => {
		if (
			!OBJECT_TYPES.includes(o.type) &&
			o.type !== "prop" &&
			o.type !== "group"
		)
			throw Error("Invalid object type");
		return {
			id: text(o.id),
			name: text(o.name),
			type: o.type,
			layer: text(o.layer),
			parent: o.parent ? text(o.parent) : null,
			tags: (o.tags ?? []).map((v) => text(v)),
			x: number(o.x, -1200, 1200),
			y: number(o.y, -1200, 1200),
			z: number(o.z, -1200, 1200),
			scale: number(o.scale ?? 1, 0.05, 12),
			pitch: number(o.pitch ?? 0, -10000, 10000),
			yaw: number(o.yaw ?? 0, -10000, 10000),
			roll: number(o.roll ?? 0, -10000, 10000),
			properties: clean(o.properties ?? {}),
		};
	});
	if (new Set(out.layers.map((l) => l.id)).size !== out.layers.length)
		throw Error("Duplicate layer IDs");
	const byId = new Map(out.objects.map((o) => [o.id, o]));
	for (const o of out.objects) {
		const seen = new Set([o.id]);
		let parent = o.parent;
		while (parent) {
			if (seen.has(parent)) throw Error("Scene parenting cycle");
			seen.add(parent);
			parent = byId.get(parent)?.parent;
		}
	}
	if (new Set(out.objects.map((o) => o.id)).size !== out.objects.length)
		throw Error("Duplicate object IDs");
	out.environment = {
		exposure: number(value.environment.exposure ?? 1.05, 0.2, 3),
		bloom: value.environment.bloom === true,
		skyColor: /^#[0-9a-f]{6}$/i.test(value.environment.skyColor ?? "#acc0c4")
			? (value.environment.skyColor ?? "#acc0c4")
			: "#acc0c4",
		waterLevel: number(value.environment.waterLevel ?? -1.65, -3, 2),
		mapHalfSize: number(value.environment.mapHalfSize ?? 360, 150, 600),
		sun: number(value.environment.sun, 0, 8),
		ambient: number(value.environment.ambient, 0, 8),
		fog: number(value.environment.fog, 0, 3),
		time: number(value.environment.time, 0, 24),
		weather: ["clear", "rain", "snow"].includes(value.environment.weather)
			? value.environment.weather
			: "clear",
	};
	out.rules = {
		noDamage: value.rules.noDamage !== false,
		noBuild: value.rules.noBuild !== false,
		fallReset: number(value.rules.fallReset, -1200, 0),
		movement: value.rules.movement !== false,
	};
	return out;
}

export function defaultObjectProperties(type) {
	const common = { radius: 10 };
	return structuredClone(
		{
			storm: { radius: 200, wait: 10, shrink: 30, damage: 2 },
			"drop-route": { endX: 300, endZ: 300, height: 96 },
			loot: { tier: "common", density: 1, weapon: "" },
			ammo: { amount: 30 },
			poi: { radius: 50, color: "#70c7ff" },
			hologram: {
				text: "Welcome {player_name}",
				color: "#70c7ff",
				fontSize: 30,
				font: "sans-serif",
				outline: true,
				animation: "none",
			},
			light: { color: "#70c7ff", intensity: 3, range: 20 },
			sound: { source: "", volume: 0.5, loop: true },
			portal: { action: "maps", mode: "solo" },
			queue: { action: "ready", mode: "squads" },
			npc: { action: "roster" },
			"kill-volume": { radius: 10, damage: 100 },
			protection: { radius: 10 },
			spawn: { radius: 10 },
			"no-build": common,
		}[type] ?? {},
	);
}
