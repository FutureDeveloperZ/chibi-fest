import { CITY_ASSETS } from "./city-assets.js";
import MODEL_COLLIDERS from "./model-colliders.json" with { type: "json" };
import { setMapEdits } from "./map-edit-state.js";
import {
	MAP_HALF,
	setMapHalf,
	REGIONS,
	MAP_HILLS,
	createRegionObstacles,
	groundHeight,
	isWater,
} from "./region-map.js";
export let WORLD_HALF = MAP_HALF;
export let SCENERY_HALF = WORLD_HALF + 180;
export const MAX_PLAYERS = 100;
export const SQUAD_SIZE = 5;
export const ROAD_X = [];
export const ROAD_Z = [];
export const DISTRICTS = REGIONS;
const modelsById = new Map(CITY_ASSETS.map((a) => [a.id, a]));
export const BASE_OBSTACLES = createRegionObstacles();
export const OBSTACLES = BASE_OBSTACLES.map((o) => ({
	...o,
	collisionBoxes: MODEL_COLLIDERS[o.assetId] ?? null,
}));

function buildObstacleRecord(o, edits) {
	const a = modelsById.get(o.assetId);
	const patch = { ...o, ...edits.props?.[o.id] };
	const scale = patch.scale ?? o.assetScale ?? 1,
		pitch = patch.pitch ?? o.assetPitch ?? 0,
		yaw = patch.yaw ?? o.assetYaw ?? 0,
		roll = patch.roll ?? o.assetRoll ?? 0;
	const c = Math.abs(Math.cos(yaw)),
		s = Math.abs(Math.sin(yaw));
	const base = groundHeight(patch.x ?? o.x, patch.z ?? o.z);
	const originalSink = (o.assetY ?? o.baseY ?? 0) - (o.baseY ?? 0);
	const y =
		patch.y ??
		(o.blocking === false && !o.canopy ? (o.assetY ?? base) : base + originalSink);
	return {
		...o,
		...patch,
		assetScale: scale,
		assetPitch: pitch,
		assetYaw: yaw,
		assetRoll: roll,
		assetY: y,
		baseY: base,
		visualW: (a.size.x * c + a.size.z * s) * scale,
		visualD: (a.size.x * s + a.size.z * c) * scale,
		w: o.canopy
			? 0.65 * scale
			: Math.max(0.1, (a.size.x * c + a.size.z * s) * scale),
		d: o.canopy
			? 0.65 * scale
			: Math.max(0.1, (a.size.x * s + a.size.z * c) * scale),
		h: y + a.size.y * scale,
		collisionBoxes: MODEL_COLLIDERS[o.assetId] ?? null,
	};
}

const cell = 18;
const buckets = new Map();
function indexObstacles() {
	buckets.clear();
	for (const o of OBSTACLES) {
		if (o.blocking === false) continue;
		for (
			let x = Math.floor((o.x - o.w / 2) / cell);
			x <= Math.floor((o.x + o.w / 2) / cell);
			x++
		)
			for (
				let z = Math.floor((o.z - o.d / 2) / cell);
				z <= Math.floor((o.z + o.d / 2) / cell);
				z++
			) {
				const key = x + "," + z;
				if (!buckets.has(key)) buckets.set(key, []);
				buckets.get(key).push(o);
			}
	}
}
indexObstacles();
export function updateSingleObstacle(edits, id) {
	setMapEdits(edits);
	const idx = OBSTACLES.findIndex((o) => o.id === id);
	if (idx < 0) return null;
	const base =
		BASE_OBSTACLES.find((o) => o.id === id) ??
		edits.added?.find((o) => o.id === id) ??
		OBSTACLES[idx];
	const next = buildObstacleRecord(
		base.kind
			? base
			: {
					...base,
					kind: "prop",
					region: "custom",
					blocking: (edits.props?.[id]?.blocking ?? base.blocking) !== false,
					baseY: 0,
					canopy: false,
				},
		edits,
	);
	OBSTACLES[idx] = next;
	indexObstacles();
	return next;
}
export function applyWorldEdits(edits) {
	setMapHalf(edits.editor?.environment.mapHalfSize ?? 360);
	WORLD_HALF = MAP_HALF;
	SCENERY_HALF = WORLD_HALF + 180;
	setMapEdits(edits);
	const hidden = new Set(
		(edits.editor?.objects ?? [])
			.filter((o) =>
				edits.editor.layers.some((l) => l.id === o.layer && !l.visible),
			)
			.map((o) => o.id),
	);
	const records = BASE_OBSTACLES.map((o) => ({
		...o,
		...edits.props?.[o.id],
	})).filter((o) => !o.removed && !hidden.has(o.id));
	for (const added of edits.added ?? [])
		if (!hidden.has(added.id) && !edits.props?.[added.id]?.removed)
			records.push({
				...added,
				...edits.props?.[added.id],
				kind: "prop",
				region: "custom",
				blocking:
					(edits.props?.[added.id]?.blocking ?? added.blocking) !== false,
				baseY: 0,
				canopy: false,
			});
	OBSTACLES.splice(
		0,
		OBSTACLES.length,
		...records.map((o) => buildObstacleRecord(o, edits)),
	);
	indexObstacles();
}
export function obstacleContains(
	o,
	x,
	z,
	radius = 0,
	footY = groundHeight(x, z),
) {
	if (o.blocking === false) return false;
	if (
		Math.abs(x - o.x) > o.w / 2 + radius ||
		Math.abs(z - o.z) > o.d / 2 + radius
	)
		return false;
	if (!o.collisionBoxes) return true;
	const yaw = o.assetYaw ?? 0,
		c = Math.cos(yaw),
		s = Math.sin(yaw);
	const localX = ((x - o.x) * c - (z - o.z) * s) / o.assetScale;
	const localZ = ((x - o.x) * s + (z - o.z) * c) / o.assetScale;
	const localY = (footY - (o.assetY ?? 0)) / o.assetScale;
	const r = radius / o.assetScale;
	return o.collisionBoxes.some(
		([bx, by, bz, bw, bh, bd]) =>
			localY <= by + bh / 2 &&
			localY + 2.4 / o.assetScale >= by - bh / 2 &&
			Math.abs(localX - bx) < bw / 2 + r &&
			Math.abs(localZ - bz) < bd / 2 + r,
	);
}
export function nearbyObstacles(x, z, radius = 1) {
	const found = new Set();
	for (
		let cx = Math.floor((x - radius) / cell);
		cx <= Math.floor((x + radius) / cell);
		cx++
	)
		for (
			let cz = Math.floor((z - radius) / cell);
			cz <= Math.floor((z + radius) / cell);
			cz++
		)
			for (const o of buckets.get(cx + "," + cz) ?? []) found.add(o);
	return found;
}

export function isBlocked(x, z, radius = 0.6, footY = groundHeight(x, z)) {
	if (Math.max(Math.abs(x), Math.abs(z)) + radius > WORLD_HALF || isWater(x, z))
		return true;
	return [...nearbyObstacles(x, z, radius)].some((o) =>
		obstacleContains(o, x, z, radius, footY),
	);
}

export function carrierPosition(progress, route) {
	const t = Math.min(1, Math.max(0, progress));
	if (route.start && route.end) {
		return {
			x: route.start.x + (route.end.x - route.start.x) * t,
			z: route.start.z + (route.end.z - route.start.z) * t,
			y: route.height ?? 96,
			yaw: Math.atan2(route.end.x - route.start.x, route.end.z - route.start.z),
		};
	}
	const along = (t * 2 - 1) * (WORLD_HALF - 12);
	const lateral = Math.sin(t * Math.PI) * route.bend;
	const dx = Math.sin(route.heading);
	const dz = Math.cos(route.heading);
	const slope =
		(Math.cos(t * Math.PI) * route.bend * Math.PI) / (2 * (WORLD_HALF - 12));
	return {
		x: along * dx + lateral * dz,
		y: 96,
		z: along * dz - lateral * dx,
		yaw: Math.atan2(dx + slope * dz, dz - slope * dx),
	};
}

// Broad reclaimed-earth rises in the gaps between districts; roads and foundations stay level.
export const HILLS = MAP_HILLS;
export function terrainHeight(x, z) {
	let height = groundHeight(x, z);
	if (isWater(x, z)) return height;
	for (const o of nearbyObstacles(x, z, 5)) {
		const dx = Math.max(0, Math.abs(x - o.x) - o.w / 2),
			dz = Math.max(0, Math.abs(z - o.z) - o.d / 2);
		const distance = Math.hypot(dx, dz);
		if (distance < 4) {
			const blend = 1 - distance / 4;
			height = height * (1 - blend) + o.baseY * blend;
		}
	}
	return height;
}

export const eyeHeight = (p) => (p.crouching ? 0.95 : 1.55);
export const bodyHeight = (p) => (p.crouching ? 1.45 : 2.4);

function terrainDistance(p, dx, dz, dy, limit) {
	// The same sampled height field is used by the renderer and authoritative collisions.
	if (p.y > 46 && p.y + dy * limit > 46) return limit;
	let previous = 0;
	for (let distance = 0; distance <= limit + 1.99; distance += 2) {
		const at = Math.min(distance, limit);
		if (p.y + dy * at <= terrainHeight(p.x + dx * at, p.z + dz * at)) {
			let low = previous,
				high = at;
			for (let i = 0; i < 8; i++) {
				const mid = (low + high) / 2;
				if (p.y + dy * mid <= terrainHeight(p.x + dx * mid, p.z + dz * mid))
					high = mid;
				else low = mid;
			}
			return high;
		}
		if (at === limit) break;
		previous = at;
	}
	return limit;
}

export function coverDistance(p, dx, dz, dy, limit) {
	for (const box of OBSTACLES) {
		if (box.blocking === false) continue;
		if (box.collisionBoxes) {
			if (
				Math.abs(p.x - box.x) > box.w / 2 + limit * Math.abs(dx) ||
				Math.abs(p.z - box.z) > box.d / 2 + limit * Math.abs(dz)
			)
				continue;
			const yaw = box.assetYaw ?? 0,
				c = Math.cos(yaw),
				s = Math.sin(yaw),
				scale = box.assetScale;
			const origin = {
				x: ((p.x - box.x) * c - (p.z - box.z) * s) / scale,
				z: ((p.x - box.x) * s + (p.z - box.z) * c) / scale,
				y: (p.y - (box.assetY ?? 0)) / scale,
			};
			const direction = {
				x: (dx * c - dz * s) / scale,
				z: (dx * s + dz * c) / scale,
				y: dy / scale,
			};
			for (const [x, y, z, w, h, d] of box.collisionBoxes) {
				let near = 0,
					far = limit;
				for (const [axis, center, half] of [
					["x", x, w / 2],
					["y", y, h / 2],
					["z", z, d / 2],
				]) {
					const delta = direction[axis],
						distance = center - origin[axis];
					if (Math.abs(delta) < 1e-9) {
						if (Math.abs(distance) > half) {
							far = -1;
							break;
						}
						continue;
					}
					near = Math.max(
						near,
						Math.min((distance - half) / delta, (distance + half) / delta),
					);
					far = Math.min(
						far,
						Math.max((distance - half) / delta, (distance + half) / delta),
					);
				}
				if (near <= far) limit = Math.min(limit, near);
			}
			continue;
		}
		const nearX = box.x - box.w / 2 - p.x,
			farX = nearX + box.w;
		const nearZ = box.z - box.d / 2 - p.z,
			farZ = nearZ + box.d;
		if ((!dx && (nearX > 0 || farX < 0)) || (!dz && (nearZ > 0 || farZ < 0)))
			continue;
		const fromX = dx ? Math.min(nearX / dx, farX / dx) : -Infinity;
		const toX = dx ? Math.max(nearX / dx, farX / dx) : Infinity;
		const fromZ = dz ? Math.min(nearZ / dz, farZ / dz) : -Infinity;
		const toZ = dz ? Math.max(nearZ / dz, farZ / dz) : Infinity;
		const bottom = -p.y,
			top = bottom + box.h;
		if (!dy && (top < 0 || bottom > 0)) continue;
		const fromY = dy ? Math.min(bottom / dy, top / dy) : -Infinity;
		const toY = dy ? Math.max(bottom / dy, top / dy) : Infinity;
		const near = Math.max(0, fromX, fromZ, fromY);
		if (near <= Math.min(toX, toZ, toY)) limit = Math.min(limit, near);
	}
	return terrainDistance(p, dx, dz, dy, limit);
}
