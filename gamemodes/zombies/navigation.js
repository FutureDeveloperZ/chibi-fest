import {
	WIDTH,
	DEPTH,
	FLOOR_HEIGHT,
	ENEMY_RADIUS,
	stairs,
	floorHeightAt,
	crossesFloor,
	rayBox,
} from "./bunker.js";

const CELL = 0.5;
export function createNavigation(map = { WIDTH, DEPTH, stairs, floorHeightAt }) {
	const { WIDTH: width, DEPTH: depth, stairs: ramps, floorHeightAt: heightAt } = map;
	const layers = ramps.length ? 2 : 1;
	const columns = width / CELL;
	const rows = depth / CELL;
	const layerSize = columns * rows;
	const totalCells = layerSize * layers;

	const inStairs = (x, z) =>
		ramps.some((s) => x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1);

	const cells = Array.from({ length: totalCells }, (_, index) => {
		const layer = index >= layerSize ? 1 : 0;
		const local = index - layer * layerSize;
		const x = ((local % columns) + 0.5) * CELL;
		const z = (Math.floor(local / columns) + 0.5) * CELL;
		const onStair = inStairs(x, z);
		const y = layer === 0 ? heightAt(x, z, 0) : FLOOR_HEIGHT;
		return { x, y, z, layer, onStair };
	});

	function indexAt(x, z, y = 0) {
		const col = Math.max(0, Math.min(columns - 1, Math.floor(x / CELL)));
		const row = Math.max(0, Math.min(rows - 1, Math.floor(z / CELL)));
		const layer = !inStairs(x, z) && y >= FLOOR_HEIGHT * 0.5 ? 1 : 0;
		return layer * layerSize + col + row * columns;
	}

	const open = new Uint8Array(totalCells);
	const distance = new Int16Array(totalCells);
	const queue = new Uint16Array(totalCells);
	let lastBlockers,
		playerCell = -1;

	function rebuild(player, blockers) {
		const py = player.y ?? 0;
		const next = indexAt(player.x, player.z, py);
		if (lastBlockers === blockers && next === playerCell) return;
		if (lastBlockers !== blockers) {
			for (let index = 0; index < totalCells; index++) {
				const cell = cells[index];
				if (
					(map.roomAt && !map.roomAt(cell.x, cell.z, cell.y)) ||
					(cell.layer === 1 && cell.onStair)
				) {
					open[index] = 0;
					continue;
				}
				open[index] = Number(
					!blockers.some((part) => crossesFloor(cell.x, cell.z, part, ENEMY_RADIUS, cell.y)),
				);
			}
			lastBlockers = blockers;
		}
		playerCell = next;
		distance.fill(-1);
		let goal = next;
		if (!open[goal]) {
			let nearest = Infinity;
			for (let index = 0; index < totalCells; index++) {
				if (!open[index]) continue;
				const cell = cells[index];
				const range = Math.hypot(cell.x - player.x, cell.z - player.z, (cell.y - py) * 2);
				if (range < nearest) {
					nearest = range;
					goal = index;
				}
			}
		}
		if (!open[goal]) return;
		distance[goal] = 0;
		queue[0] = goal;
		let tail = 1;
		for (let head = 0; head < tail; head++) {
			const index = queue[head];
			const cur = cells[index];
			const local = index - cur.layer * layerSize;
			const col = local % columns;
			const row = Math.floor(local / columns);
			const nextDist = distance[index] + 1;

			for (const [dc, dr] of [
				[-1, 0],
				[1, 0],
				[0, -1],
				[0, 1],
			]) {
				const nc = col + dc;
				const nr = row + dr;
				if (nc < 0 || nc >= columns || nr < 0 || nr >= rows) continue;
				const base = nc + nr * columns;
				for (let nl = 0; nl < layers; nl++) {
					const candidate = nl * layerSize + base;
					if (!open[candidate] || distance[candidate] !== -1) continue;
					if (Math.abs(cells[candidate].y - cur.y) > 0.65) continue;
					distance[candidate] = nextDist;
					queue[tail++] = candidate;
				}
			}
		}
	}

	function target(enemy, player, blockers) {
		const ey = enemy.y ?? 0;
		const py = player.y ?? 0;
		const origin = { x: enemy.x, y: ey + 0.55, z: enemy.z };
		const clear = (point) => {
			const ptY = point.y ?? 0;
			if (Math.abs(ptY - ey) > 0.72) return false;
			const direction = {
				x: point.x - enemy.x,
				y: ptY - ey,
				z: point.z - enemy.z,
			};
			return !blockers.some((part) => rayBox(origin, direction, part, 1, ENEMY_RADIUS) < 1);
		};
		if (clear(player)) return player;
		let best,
			score = Infinity;
		const col0 = Math.floor(enemy.x / CELL);
		const row0 = Math.floor(enemy.z / CELL);
		for (let row = Math.max(0, row0 - 2); row <= Math.min(rows - 1, row0 + 2); row++) {
			for (let col = Math.max(0, col0 - 2); col <= Math.min(columns - 1, col0 + 2); col++) {
				const base = col + row * columns;
				for (let layer = 0; layer < layers; layer++) {
					const index = layer * layerSize + base;
					if (distance[index] < 0) continue;
					const candidate = cells[index];
					if (Math.abs(candidate.y - ey) > 0.65) continue;
					const rank =
						distance[index] + Math.hypot(candidate.x - enemy.x, candidate.z - enemy.z);
					if (rank < score && clear(candidate)) {
						score = rank;
						best = candidate;
					}
				}
			}
		}
		return best;
	}

	return { rebuild, target };
}
