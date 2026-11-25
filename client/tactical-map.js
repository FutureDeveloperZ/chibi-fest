import {
	DISTRICTS,
	OBSTACLES,
	WORLD_HALF,
	ROAD_X,
	ROAD_Z,
	carrierPosition,
} from "../shared/world.js";

const SIZE = 768;
const toMap = (position) => ((position + WORLD_HALF) * SIZE) / (2 * WORLD_HALF);

function baseMap() {
	const map = document.createElement("canvas");
	map.width = map.height = SIZE;
	const ctx = map.getContext("2d");
	ctx.fillStyle = "#34433f";
	ctx.fillRect(0, 0, SIZE, SIZE);
	ctx.save();
	ctx.scale(SIZE / (2 * WORLD_HALF), SIZE / (2 * WORLD_HALF));
	ctx.translate(WORLD_HALF, WORLD_HALF);
	ctx.fillStyle = "#4a5858";
	for (const x of ROAD_X)
		ctx.fillRect(x - 5.15, -WORLD_HALF, 10.3, 2 * WORLD_HALF);
	for (const z of ROAD_Z)
		ctx.fillRect(-WORLD_HALF, z - 5.15, 2 * WORLD_HALF, 10.3);
	ctx.fillStyle = "#7a8985";
	for (const { x, z, w, d } of OBSTACLES)
		ctx.fillRect(x - w / 2, z - d / 2, w, d);
	ctx.restore();
	ctx.strokeStyle = "#b2d7d22a";
	ctx.lineWidth = 1;
	ctx.beginPath();
	for (let i = 1; i < 8; i++) {
		const pos = (i * SIZE) / 8;
		ctx.moveTo(0, pos);
		ctx.lineTo(SIZE, pos);
		ctx.moveTo(pos, 0);
		ctx.lineTo(pos, SIZE);
	}
	ctx.stroke();
	ctx.font = "bold 13px sans-serif";
	ctx.fillStyle = "#d9e2dc";
	for (let i = 0; i < 8; i++) {
		ctx.fillText(String.fromCharCode(65 + i), ((i + 0.5) * SIZE) / 8, 17);
		ctx.fillText(String(i + 1), 7, ((i + 0.5) * SIZE) / 8);
	}
	return map;
}

export function createTacticalMap(canvas) {
	const base = baseMap();
	const ctx = canvas.getContext("2d");
	canvas.width = canvas.height = SIZE;
	return function draw(state, player) {
		ctx.drawImage(base, 0, 0);
		const radius = (state.zone.radius * SIZE) / (WORLD_HALF * 2);
		ctx.beginPath();
		ctx.rect(0, 0, SIZE, SIZE);
		ctx.arc(toMap(state.zone.x), toMap(state.zone.z), radius, 0, 2 * Math.PI);
		ctx.fillStyle = "#192e556e";
		ctx.fill("evenodd");
		ctx.beginPath();
		ctx.arc(toMap(state.zone.x), toMap(state.zone.z), radius, 0, 2 * Math.PI);
		ctx.strokeStyle = "#89e6f1";
		ctx.lineWidth = 3;
		ctx.stroke();
		for (const item of state.loot || []) {
			const x = toMap(item.x),
				y = toMap(item.z);
			ctx.fillStyle = "#f8cd60";
			ctx.fillRect(x - 2.5, y - 2.5, 5, 5);
		}
		for (const box of state.ammoBoxes ?? []) {
			ctx.fillStyle = "#bdde8b";
			ctx.fillRect(toMap(box.x) - 1.5, toMap(box.z) - 1.5, 3, 3);
		}
		if (state.phase === "carrier") {
			ctx.setLineDash([9, 8]);
			ctx.strokeStyle = "#ece8db";
			ctx.beginPath();
			for (let step = 0; step <= 24; step++) {
				const point = carrierPosition(step / 24, state.route);
				if (step === 0) ctx.moveTo(toMap(point.x), toMap(point.z));
				else ctx.lineTo(toMap(point.x), toMap(point.z));
			}
			ctx.stroke();
			ctx.setLineDash([]);
			ctx.fillStyle = "#fff";
			ctx.fillRect(
				toMap(state.carrier.x) - 10,
				toMap(state.carrier.z) - 4,
				20,
				8,
			);
		}
		const symbolScale = Math.max(1, SIZE / Math.max(1, canvas.clientWidth));
		ctx.textAlign = "center";
		ctx.font = "bold " + Math.max(17, 10 * symbolScale) + "px sans-serif";
		ctx.strokeStyle = "#152021";
		ctx.lineWidth = 2 * symbolScale;
		ctx.fillStyle = "#e8eee8";
		for (const site of DISTRICTS) {
			ctx.strokeText(site.name, toMap(site.x), toMap(site.z));
			ctx.fillText(site.name, toMap(site.x), toMap(site.z));
		}
		if (!player?.alive) return;
		ctx.save();
		ctx.translate(toMap(player.x), toMap(player.z));
		ctx.rotate(-player.yaw);
		ctx.scale(Math.max(1, symbolScale * 0.65), Math.max(1, symbolScale * 0.65));
		ctx.beginPath();
		ctx.moveTo(0, 11);
		ctx.lineTo(-7, -7);
		ctx.lineTo(0, -4);
		ctx.lineTo(7, -7);
		ctx.closePath();
		ctx.strokeStyle = "#103c44";
		ctx.fillStyle = "#85eff4";
		ctx.lineWidth = 3;
		ctx.stroke();
		ctx.fill();
		ctx.restore();
	};
}
