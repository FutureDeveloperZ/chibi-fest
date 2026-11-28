import { getMapEdits } from "./map-edit-state.js";
let cachedDocument = null,
	cachedObjects = [],
	cachedTypes = new Map();
export function gameplayObjects(type) {
	const d = getMapEdits().editor;
	if (d !== cachedDocument) {
		cachedDocument = d;
		cachedObjects = (d?.objects ?? []).filter(
			(o) => !d.layers.some((l) => l.id === o.layer && !l.visible),
		);
		cachedTypes = new Map();
		for (const o of cachedObjects) {
			if (!cachedTypes.has(o.type)) cachedTypes.set(o.type, []);
			cachedTypes.get(o.type).push(o);
		}
	}
	return type ? (cachedTypes.get(type) ?? []) : cachedObjects;
}
export function editorStorm(elapsed) {
	const phases = gameplayObjects("storm");
	if (!phases.length) return null;
	let start = {
		x: 0,
		z: 0,
		radius: (getMapEdits().editor?.environment.mapHalfSize ?? 360) * Math.SQRT2,
	};
	for (const phase of phases) {
		const wait = Math.max(0, Number(phase.properties.wait) || 0),
			shrink = Math.max(0.1, Number(phase.properties.shrink) || 30);
		const end = {
			x: phase.x,
			z: phase.z,
			radius: Math.max(0, Number(phase.properties.radius) || 0),
		};
		if (elapsed < wait)
			return { ...start, damage: Number(phase.properties.damage) || 2 };
		elapsed -= wait;
		if (elapsed < shrink) {
			const t = elapsed / shrink;
			return {
				x: start.x + (end.x - start.x) * t,
				z: start.z + (end.z - start.z) * t,
				radius: start.radius + (end.radius - start.radius) * t,
				damage: Number(phase.properties.damage) || 2,
			};
		}
		elapsed -= shrink;
		start = end;
	}
	return { ...start, damage: Number(phases.at(-1).properties.damage) || 2 };
}
