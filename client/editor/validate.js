import { terrainHeight, isBlocked, WORLD_HALF } from "../../shared/world.js";
export async function validateScene(document, profile = "map") {
	const warnings = [],
		objects = document.objects,
		props = objects.filter((o) => o.type === "prop");
	if (!objects.some((o) => o.type === "spawn"))
		warnings.push(
			"No authored spawn zone; the game will use generated positions.",
		);
	const loot = objects.filter((o) =>
		["loot", "chest", "supply"].includes(o.type),
	);
	if (!loot.length)
		warnings.push(
			"No authored loot; the game will use its generated loot distribution.",
		);
	const cells = new Map();
	for (const o of objects) {
		if (Math.abs(o.x) > WORLD_HALF || Math.abs(o.z) > WORLD_HALF)
			warnings.push(`${o.name}: outside map bounds`);
		if (o.type === "prop" && o.y > terrainHeight(o.x, o.z) + 3)
			warnings.push(`${o.name}: floating above terrain`);
		if (
			o.type === "storm" &&
			Math.max(Math.abs(o.x), Math.abs(o.z)) + Number(o.properties.radius) >
				WORLD_HALF
		)
			warnings.push(`${o.name}: storm exceeds map bounds`);
		if (
			o.type === "poi" &&
			!loot.some(
				(l) =>
					Math.hypot(l.x - o.x, l.z - o.z) <
					(Number(o.properties.radius) || 50),
			)
		)
			warnings.push(`${o.name}: no nearby authored loot`);
		if (o.type === "spawn" && isBlocked(o.x, o.z, 0.7))
			warnings.push(`${o.name}: spawn center is blocked`);
		if (o.type === "prop") {
			const key = Math.floor(o.x / 2) + "," + Math.floor(o.z / 2),
				other = cells.get(key);
			if (
				other &&
				Math.hypot(other.x - o.x, other.z - o.z) < 0.7 &&
				Math.abs(other.y - o.y) < 1
			)
				warnings.push(`${o.name}: overlaps ${other.name}`);
			cells.set(key, o);
		}
	}
	if (profile === "lobby") return [...new Set(warnings)].slice(0, 200);
	const size = Math.ceil((WORLD_HALF * 2) / 16),
		open = new Uint8Array(size * size),
		seen = new Uint8Array(size * size);
	for (let z = 0; z < size; z++) {
		for (let x = 0; x < size; x++)
			open[z * size + x] = Number(
				!isBlocked(
					-WORLD_HALF + (x + 0.5) * 16,
					-WORLD_HALF + (z + 0.5) * 16,
					0.7,
				),
			);
		if (z % 12 === 0) await new Promise((resolve) => setTimeout(resolve, 0));
	}
	let largest = 0,
		components = 0;
	for (let i = 0; i < open.length; i++) {
		if (!open[i] || seen[i]) continue;
		const queue = [i];
		seen[i] = 1;
		for (let at = 0; at < queue.length; at++) {
			const n = queue[at],
				x = n % size;
			for (const next of [
				x ? n - 1 : -1,
				x < size - 1 ? n + 1 : -1,
				n - size,
				n + size,
			])
				if (next >= 0 && next < open.length && open[next] && !seen[next]) {
					seen[next] = 1;
					queue.push(next);
				}
		}
		if (queue.length > 2) components++;
		largest = Math.max(largest, queue.length);
	}
	if (components > 1)
		warnings.push(
			`${components} coarse walkable regions detected; inspect disconnected areas. Largest region: ${largest} samples.`,
		);
	return [...new Set(warnings)].slice(0, 200);
}
