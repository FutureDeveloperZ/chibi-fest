import { defaultEditorDocument } from "./editor-document.js";
export const emptyMapEdits = () => ({
	version: 1,
	editor: defaultEditorDocument(),
	props: {},
	added: [],
	terrain: [],
	paint: [],
	roads: [],
	removedRoads: [],
	water: [],
	removedChunks: [],
});
let current = emptyMapEdits();
export const getMapEdits = () => current;
export function setMapEdits(value) {
	current = { ...emptyMapEdits(), ...value };
}
export function inPolygon(x, z, points) {
	let inside = false;
	for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
		const a = points[i],
			b = points[j];
		if (
			a[1] > z !== b[1] > z &&
			x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]
		)
			inside = !inside;
	}
	return inside;
}
