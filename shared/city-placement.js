import { CITY_ASSETS } from "./city-assets.js";

const buildings = CITY_ASSETS.filter((a) => a.category === "Buildings");
const cover = CITY_ASSETS.filter((a) => a.category === "Cover");
const debris = CITY_ASSETS.filter((a) => a.id.includes("garbage"));
const tanks = CITY_ASSETS.filter((a) => a.id.includes("gastanks"));
const signs = CITY_ASSETS.filter((a) => a.id.includes("sign_"));

// Fit uniformly inside existing lots. The exact resulting bounds are also used by
// server movement, navigation, bullets and rockets; visuals never stretch to fit.
function lotAxis(center, size, roads, half) {
	const edges = [-half, ...roads, half];
	const upper = edges.find((edge) => edge >= center) ?? half;
	const lower = edges.filter((edge) => edge < center).at(-1) ?? -half;
	return { lower, upper, width: Math.min(size * 1.3, upper - lower - 13) };
}

export function bindCityAssets(obstacles, ROAD_X, ROAD_Z, half) {
	const counts = new Map();
	for (const o of obstacles) {
		let choices;
		if (["ruin", "block", "bunker", "relay"].includes(o.kind))
			choices = buildings;
		else if (o.kind === "sandbag") choices = cover;
		else if (o.kind === "rubble") choices = debris;
		else if (o.kind === "supply") choices = tanks;
		else continue;
		const key = choices;
		const index = counts.get(key) ?? 0;
		counts.set(key, index + 1);
		// Occasional signs occupy a supply prop position, away from driving lanes.
		const asset =
			o.kind === "supply" && index % 5 === 4
				? signs[0]
				: choices[index % choices.length];
		const { x, y, z } = asset.size;
		const quarter = index % 4;
		const turn = quarter % 2;
		const nativeW = turn ? z : x,
			nativeD = turn ? x : z;
		const isBuilding = choices === buildings;
		// Fit inside the surrounding road block, then move lots away from verges.
		const axisX = lotAxis(o.x, o.w, ROAD_X, half);
		const axisZ = lotAxis(o.z, o.d, ROAD_Z, half);
		const lotW = isBuilding ? axisX.width : o.w;
		const lotD = isBuilding ? axisZ.width : o.d;
		const scale = Math.min(
			lotW / nativeW,
			lotD / nativeD,
			(choices === buildings ? Math.max(o.h * 2.8, 24) : Math.max(o.h, 3)) / y,
			isBuilding ? 5 : 3,
		);
		o.assetId = asset.id;
		o.assetScale = scale;
		o.assetYaw = (quarter * Math.PI) / 2;
		o.w = nativeW * scale;
		o.d = nativeD * scale;
		if (isBuilding) {
			o.x = Math.max(
				axisX.lower + 6.5 + o.w / 2,
				Math.min(axisX.upper - 6.5 - o.w / 2, o.x),
			);
			o.z = Math.max(
				axisZ.lower + 6.5 + o.d / 2,
				Math.min(axisZ.upper - 6.5 - o.d / 2, o.z),
			);
		}
		// These source meshes lean into their foundations. Bury the broken
		// base, and lower the shared collision top by the same amount.
		o.assetY =
			asset.id.endsWith("building_06") && asset.id.includes("cityforest_002")
				? -y * scale * 0.22
				: asset.id.endsWith("building_28") &&
						asset.id.includes("cityforest_002")
					? -y * scale * 0.1
					: 0;
		o.h = y * scale + o.assetY;
	}
}
