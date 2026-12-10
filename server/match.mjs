import { advanceReload, shotAngles, startReload } from "../shared/combat.js";
import { getMapEdits } from "../shared/map-edit-state.js";
import { gameplayObjects, editorStorm } from "../shared/editor-gameplay.js";
import { STAMINA, canSprint, updateStamina } from "../shared/stamina.js";
import { isWater } from "../shared/region-map.js";
import { coverDistance } from "../shared/world.js";
import { WEAPONS, PICKUP_RADIUS } from "../shared/weapons.js";
import {
	WORLD_HALF,
	MAX_PLAYERS,
	SQUAD_SIZE,
	nearbyObstacles,
	terrainHeight,
	eyeHeight,
	bodyHeight,
	OBSTACLES,
	isBlocked,
	carrierPosition,
} from "../shared/world.js";

const FLIGHT = 30;
const CLOSING = 300;
const STEP = 0.05;
let BOUND = WORLD_HALF - 1;
const neutral = () => ({ dx: 0, dz: 0, yaw: 0, firing: false });
const clamp = (x, min, max) => Math.min(max, Math.max(min, x));

function makePlayer(id, name, modelId, bot = false) {
	return {
		id,
		name,
		modelId,
		bot,
		x: 0,
		y: 0,
		z: 0,
		yaw: 0,
		hp: 100,
		stamina: STAMINA.max,
		staminaRest: 0,
		exhausted: false,
		sprinting: false,
		eliminatedBy: null,
		alive: true,
		weapon: null,
		ammo: 0,
		reserve: 0,
		ready: false,
		team: null,
		scoped: false,
		crouching: false,
		reloadLeft: 0,
		pitch: 0,
		shotPitch: 0,
		shotYaw: 0,
		aboard: false,
		kills: 0,
		hits: 0,
		shots: 0,
		shotLength: 0,
		shotRays: [],
		shotWeapon: null,
		connected: true,
		input: neutral(),
		cooldown: 0,
		inputAge: 0,
		away: 0,
		dropAt: 0,
	};
}

export function createRoom() {
	return {
		phase: "lobby",
		players: new Map(),
		hostId: null,
		winnerId: null,
		loot: [],
		ammoBoxes: [],
		mode: getMapEdits().editor?.metadata.modes[0] ?? "solo",
		winningTeam: null,
		nextLoot: 0,
		rockets: [],
		impacts: [],
		nextRocket: 0,
		elapsed: 0,
		clock: 0,
		route: { heading: 0, bend: 0 },
		carrier: carrierPosition(0, { heading: 0, bend: 0 }),
		zone: { x: 0, z: 0, radius: WORLD_HALF * Math.SQRT2 },
	};
}

function defaultModel(models) {
	return models.has("c010_00")
		? "c010_00"
		: (models.values().next().value ?? null);
}

export function join(room, session) {
	let p = room.players.get(session.id);
	if (!p) {
		if (
			[...room.players.values()].filter((v) => !v.bot).length >=
			(getMapEdits().editor?.metadata.maxPlayers ?? MAX_PLAYERS)
		)
			throw Error("This room has reached its 100-player capacity.");
		p = makePlayer(session.id, session.name, defaultModel(session.models));
		p.alive = room.phase === "lobby";
		room.players.set(p.id, p);
	}
	if (!session.models.has(p.modelId)) {
		p.modelId = defaultModel(session.models);
		if (room.phase !== "lobby") p.alive = false;
	}
	p.connected = true;
	p.away = 0;
	if (!room.hostId || (p.modelId && !room.players.get(room.hostId)?.modelId))
		room.hostId = p.id;
}

export function disconnect(room, id) {
	const p = room.players.get(id);
	if (!p) return;
	p.connected = false;
	p.input = neutral();
	if (room.hostId === id) {
		const present = [...room.players.values()].filter(
			(v) => v.connected && !v.bot,
		);
		room.hostId = (present.find((v) => v.modelId) ?? present[0])?.id ?? null;
	}
}

function inBounds(x, z) {
	return Math.abs(x) <= BOUND && Math.abs(z) <= BOUND && !isBlocked(x, z, 0.65);
}

function surfaceHeight(x, z) {
	let height = terrainHeight(x, z);
	for (const o of nearbyObstacles(x, z, 1)) {
		if (
			!o.collisionBoxes &&
			Math.abs(x - o.x) < o.w / 2 + 0.65 &&
			Math.abs(z - o.z) < o.d / 2 + 0.65
		)
			height = Math.max(height, o.h);
	}
	return height;
}

function dropLoot(room, x, z, weapon, ammo = WEAPONS[weapon].magazine) {
	room.loot.push({ id: room.nextLoot++, x, z, weapon, ammo });
}
function nearestLoot(room, p) {
	let best,
		distance = Infinity;
	for (const item of room.loot) {
		const d = Math.hypot(item.x - p.x, item.z - p.z);
		if (d < distance) {
			distance = d;
			best = item;
		}
	}
	return best;
}
function nearestAmmo(room, p) {
	return room.ammoBoxes.reduce(
		(closest, box) =>
			!closest ||
			Math.hypot(box.x - p.x, box.z - p.z) <
				Math.hypot(closest.x - p.x, closest.z - p.z)
				? box
				: closest,
		null,
	);
}

function pickup(room, p) {
	if (
		!p.alive ||
		p.aboard ||
		p.y > terrainHeight(p.x, p.z) + 0.2 ||
		!["battle", "carrier"].includes(room.phase)
	)
		return;
	const item = nearestLoot(room, p);
	const box = nearestAmmo(room, p);
	if (
		box &&
		p.reserve < 180 &&
		Math.hypot(box.x - p.x, box.z - p.z) <= PICKUP_RADIUS &&
		(!item ||
			Math.hypot(box.x - p.x, box.z - p.z) <=
				Math.hypot(item.x - p.x, item.z - p.z))
	) {
		p.reserve = Math.min(180, p.reserve + box.amount);
		room.ammoBoxes.splice(room.ammoBoxes.indexOf(box), 1);
		return;
	}
	if (!item || Math.hypot(item.x - p.x, item.z - p.z) > PICKUP_RADIUS) return;
	room.loot.splice(room.loot.indexOf(item), 1);
	if (p.weapon) dropLoot(room, p.x, p.z, p.weapon, p.ammo);
	p.weapon = item.weapon;
	p.ammo = item.ammo;
	p.reloadLeft = 0;
}
function reload(p) {
	startReload(p, WEAPONS[p.weapon]);
}

function start(room, botModels) {
	const eligible = [...room.players.values()].filter(
		(v) => !v.bot && v.connected && v.modelId,
	);
	if (!eligible.length)
		throw Error("Recruit a Nikke with /wish-simulation before deploying.");
	for (const p of room.players.values()) {
		Object.assign(p, makePlayer(p.id, p.name, p.modelId), {
			connected: p.connected,
			alive: eligible.includes(p),
			aboard: eligible.includes(p),
			team:
				room.mode === "squads" && eligible.includes(p)
					? "squad-" + Math.floor(eligible.indexOf(p) / SQUAD_SIZE)
					: null,
		});
	}
	room.route = {
		heading: Math.random() * 2 * Math.PI,
		bend: (Math.random() < 0.5 ? -1 : 1) * (14 + Math.random() * 16),
	};
	const authoredRoute = gameplayObjects("drop-route")[0];
	if (authoredRoute)
		Object.assign(room.route, {
			start: { x: authoredRoute.x, z: authoredRoute.z },
			end: {
				x: Math.max(
					-BOUND,
					Math.min(BOUND, Number(authoredRoute.properties.endX) || 0),
				),
				z: Math.max(
					-BOUND,
					Math.min(BOUND, Number(authoredRoute.properties.endZ) || 0),
				),
			},
			height: Math.max(
				40,
				Math.min(200, Number(authoredRoute.properties.height) || 96),
			),
		});
	const matchPlayers = Math.max(
		eligible.length,
		getMapEdits().editor?.metadata.maxPlayers ?? MAX_PLAYERS,
	);
	for (let i = 0; i < matchPlayers - eligible.length; i++) {
		const modelId = botModels[i % botModels.length] ?? eligible[0].modelId;
		const bot = makePlayer(
			"bot-" + i,
			"Training unit " + (i + 1),
			modelId,
			true,
		);
		bot.aboard = true;
		bot.team =
			room.mode === "squads" ? "bot-squad-" + Math.floor(i / SQUAD_SIZE) : null;
		bot.dropAt =
			FLIGHT * (0.08 + ((i + 0.5) / (matchPlayers - eligible.length)) * 0.84);
		const launch = carrierPosition(bot.dropAt / FLIGHT, room.route);
		const angle = i * 2.3999632297 + Math.random() * 0.4;
		const radius = 50 + (i % 8) * 19;
		bot.landing = safeLanding(
			clamp(launch.x + Math.sin(angle) * radius, -BOUND + 8, BOUND - 8),
			clamp(launch.z + Math.cos(angle) * radius, -BOUND + 8, BOUND - 8),
		);
		room.players.set(bot.id, bot);
	}

	const keys = Object.keys(WEAPONS);
	for (let n = 0; n < 420; n++) {
		let x,
			z,
			attempts = 0;
		do {
			x = (Math.random() * 2 - 1) * (BOUND - 1);
			z = (Math.random() * 2 - 1) * (BOUND - 1);
			if (n < 120 && attempts++ < 120) {
				const point = carrierPosition(Math.random(), room.route);
				x = point.x + (Math.random() - 0.5) * 9;
				z = point.z + (Math.random() - 0.5) * 9;
			}
		} while (!inBounds(x, z));
		dropLoot(room, x, z, keys[Math.floor(Math.random() * keys.length)]);
	}
	for (let id = 0; id < 240; id++) {
		const near = room.loot[id];
		let x, z;
		do {
			x = near.x + (Math.random() - 0.5) * 9;
			z = near.z + (Math.random() - 0.5) * 9;
		} while (!inBounds(x, z));
		room.ammoBoxes.push({ id, x, z, amount: 30 });
	}
	for (const point of gameplayObjects()) {
		if (
			["loot", "chest", "supply"].includes(point.type) &&
			inBounds(point.x, point.z)
		) {
			const table = point.properties.tierTables?.[point.properties.tier];
			const pool = Array.isArray(table)
				? table.filter((id) => WEAPONS[id])
				: keys;
			const count = Math.max(
				1,
				Math.min(50, Math.round(Number(point.properties.density) || 1)),
			);
			for (let i = 0; i < count; i++) {
				const weapon = WEAPONS[point.properties.weapon]
					? point.properties.weapon
					: (pool.length ? pool : keys)[
							Math.floor(Math.random() * (pool.length || keys.length))
						];
				const x = point.x + (i ? Math.cos(i * 2.4) * Math.sqrt(i) * 2 : 0),
					z = point.z + (i ? Math.sin(i * 2.4) * Math.sqrt(i) * 2 : 0);
				if (inBounds(x, z)) dropLoot(room, x, z, weapon);
			}
		}
		if (point.type === "ammo" && inBounds(point.x, point.z))
			room.ammoBoxes.push({
				id: room.ammoBoxes.length,
				x: point.x,
				z: point.z,
				amount: Math.max(
					1,
					Math.min(500, Number(point.properties.amount) || 30),
				),
			});
	}
	room.phase = "carrier";
	room.elapsed = 0;
	room.carrier = carrierPosition(0, room.route);
	for (const p of room.players.values())
		if (p.aboard) Object.assign(p, room.carrier);
}

function safeLanding(x, z) {
	const zones = gameplayObjects("spawn");
	if (zones.length) {
		const zone = zones.reduce((best, o) =>
			Math.hypot(o.x - x, o.z - z) < Math.hypot(best.x - x, best.z - z)
				? o
				: best,
		);
		for (let i = 0; i < 8; i++) {
			const angle = Math.random() * Math.PI * 2,
				r =
					Math.sqrt(Math.random()) *
					Math.max(1, Math.min(100, Number(zone.properties.radius) || 10));
			const nx = zone.x + Math.cos(angle) * r,
				nz = zone.z + Math.sin(angle) * r;
			if (inBounds(nx, nz)) return { x: nx, z: nz };
		}
	}
	if (inBounds(x, z)) return { x, z };
	for (let radius = 3; radius < WORLD_HALF; radius += 3)
		for (let i = 0; i < 24; i++) {
			const angle = (i * Math.PI) / 12,
				nx = x + Math.cos(angle) * radius,
				nz = z + Math.sin(angle) * radius;
			if (inBounds(nx, nz)) return { x: nx, z: nz };
		}
	return { x: 0, z: 0 };
}

function deploy(room, p) {
	if (!p.aboard) return;
	p.aboard = false;
	p.x += Math.sin(room.carrier.yaw) * 7.5;
	p.z += Math.cos(room.carrier.yaw) * 7.5;
}

export function command(room, session, msg, botModels) {
	const p = room.players.get(session.id);
	if (!p || !msg || typeof msg !== "object") return;
	switch (msg.type) {
		case "select":
			if (room.phase !== "lobby") return;
			if (!session.models.has(msg.modelId))
				throw Error("This Nikke is locked in your inventory.");
			p.modelId = msg.modelId;
			p.ready = false;
			break;
		case "mode":
			if (
				room.phase !== "lobby" ||
				room.hostId !== p.id ||
				!["solo", "squads"].includes(msg.mode) ||
				!(getMapEdits().editor?.metadata.modes ?? ["solo", "squads"]).includes(
					msg.mode,
				)
			)
				return;
			room.mode = msg.mode;
			for (const member of room.players.values()) member.ready = false;
			break;
		case "ready": {
			if (room.phase !== "lobby" || !p.modelId) return;
			p.ready = !p.ready;
			const members = [...room.players.values()].filter(
				(member) => member.connected && !member.bot,
			);
			if (members.every((member) => member.ready)) start(room, botModels);
			break;
		}
		case "drop":
			if (p.alive && room.phase === "carrier") deploy(room, p);
			break;
		case "pickup":
			pickup(room, p);
			break;
		case "reload":
			reload(p);
			break;
		case "input":
			if (!p.alive || !["battle", "carrier"].includes(room.phase)) return;
			if (![msg.dx, msg.dz, msg.yaw].every(Number.isFinite)) return;
			p.input = {
				dx: clamp(msg.dx, -1, 1),
				dz: clamp(msg.dz, -1, 1),
				pitch: Number.isFinite(msg.pitch) ? clamp(msg.pitch, -1.4, 1.4) : 0,
				yaw: msg.yaw % (2 * Math.PI),
				firing: msg.firing === true,
				scoped: msg.scoped === true,
				sprinting: msg.sprinting === true,
				crouching: msg.crouching === true,
			};
			p.inputAge = 0;
			break;
		case "replay":
			if (room.phase !== "finished" || room.hostId !== p.id) return;
			for (const [id, v] of room.players) {
				if (v.bot || !v.connected) room.players.delete(id);
				else Object.assign(v, makePlayer(id, v.name, v.modelId));
			}
			Object.assign(room, createRoom(), {
				players: room.players,
				hostId: p.id,
			});
			break;
	}
}

function damage(p, amount, attacker) {
	if (
		gameplayObjects("protection").some(
			(o) =>
				Math.hypot(p.x - o.x, p.z - o.z) <
				Math.max(1, Number(o.properties.radius) || 10),
		)
	)
		return;
	if (attacker && p.alive && amount > 0)
		attacker.hits = (attacker.hits ?? 0) + 1;
	p.hp = Math.max(0, p.hp - amount);
	if (p.hp === 0 && p.alive) {
		p.sprinting = false;
		p.alive = false;
		p.eliminatedBy = attacker?.name ?? null;
		if (attacker) attacker.kills++;
	}
}

function fireRay(room, p, weapon, yaw, pitch) {
	const dx = Math.sin(yaw),
		dz = Math.cos(yaw),
		dy = Math.tan(pitch);
	let distance = coverDistance(
			{ x: p.x, y: p.y + eyeHeight(p), z: p.z },
			dx,
			dz,
			dy,
			weapon.range * Math.cos(pitch),
		),
		victim;
	for (const other of room.players.values()) {
		if (
			other === p ||
			(p.team && p.team === other.team) ||
			!other.alive ||
			other.aboard
		)
			continue;
		const x = other.x - p.x,
			z = other.z - p.z;
		const along = x * dx + z * dz,
			across = x * dz - z * dx;
		const hitY = p.y + eyeHeight(p) + along * dy - other.y;
		if (
			hitY >= 0 &&
			hitY <= bodyHeight(other) &&
			along > 0 &&
			along <= distance &&
			Math.abs(across) <= 1.1
		) {
			victim = other;
			distance = along;
		}
	}
	if (victim)
		damage(victim, p.bot ? Math.ceil(weapon.damage * 0.55) : weapon.damage, p);
	return { yaw, pitch, length: distance / Math.cos(pitch) };
}

function advanceRockets(room) {
	room.impacts = room.impacts.filter((impact) => impact.until > room.clock);
	room.rockets = room.rockets.filter((rocket) => {
		rocket.vy -= (4.5 * STEP) / 2;
		const { x, y, z, vx, vy, vz } = rocket;
		const planar = Math.hypot(vx, vz);
		const dx = vx / planar,
			dz = vz / planar,
			slope = vy / planar;
		const step = Math.min(planar * STEP, rocket.remaining);
		let travel = coverDistance(rocket, dx, dz, slope, step);
		let impact = travel < step || step === rocket.remaining;
		for (const target of room.players.values()) {
			if (!target.alive || target.aboard || target === rocket.owner) continue;
			const ox = target.x - x,
				oz = target.z - z;
			const along = ox * dx + oz * dz,
				across = ox * dz - oz * dx;
			if (Math.abs(across) >= 0.85) continue;
			const entry = Math.max(0, along - Math.sqrt(0.85 ** 2 - across ** 2));
			const hitY = y + entry * slope - target.y;
			if (
				along >= 0 &&
				entry < travel &&
				hitY >= 0 &&
				hitY <= bodyHeight(target)
			) {
				travel = entry;
				impact = true;
			}
		}
		rocket.x += dx * travel;
		rocket.z += dz * travel;
		rocket.y += slope * travel;
		rocket.remaining -= travel;
		rocket.vy -= (4.5 * STEP) / 2;
		if (!impact) return true;
		room.impacts.push({
			id: rocket.id,
			x: rocket.x,
			y: rocket.y,
			z: rocket.z,
			until: room.clock + 0.3,
		});
		// Sample from just before the impact face so a wall shields players behind it.
		const blast = {
			x: rocket.x - dx * 0.04,
			y: rocket.y - slope * 0.04,
			z: rocket.z - dz * 0.04,
		};
		for (const target of room.players.values()) {
			if (
				!target.alive ||
				target.aboard ||
				(target !== rocket.owner &&
					target.team &&
					target.team === rocket.owner.team)
			)
				continue;
			const ox = target.x - blast.x,
				oz = target.z - blast.z,
				oy = target.y + bodyHeight(target) * 0.5 - blast.y;
			const distance = Math.hypot(ox, oy, oz);
			if (distance >= 5) continue;
			const horizontal = Math.hypot(ox, oz);
			if (
				horizontal > 0.001 &&
				coverDistance(
					blast,
					ox / horizontal,
					oz / horizontal,
					oy / horizontal,
					horizontal,
				) < horizontal
			)
				continue;
			damage(
				target,
				Math.ceil(rocket.damage * (1 - distance / 5)),
				rocket.owner === target ? undefined : rocket.owner,
			);
		}
		return false;
	});
}

function shoot(room, p) {
	const weapon = WEAPONS[p.weapon];
	if (!weapon || !p.ammo || p.reloadLeft) return;
	if (weapon.weaponClass === "RL") {
		const speed = 42,
			planar = speed * Math.cos(p.pitch);
		room.rockets.push({
			id: room.nextRocket++,
			owner: p,
			x: p.x,
			y: p.y + eyeHeight(p),
			z: p.z,
			vx: Math.sin(p.yaw) * planar,
			vy: Math.sin(p.pitch) * speed,
			vz: Math.cos(p.yaw) * planar,
			remaining: weapon.range * Math.cos(p.pitch),
			damage: weapon.damage * (p.bot ? 0.55 : 1),
		});
	}
	p.shotRays =
		weapon.weaponClass === "RL"
			? []
			: shotAngles(p, weapon).map(({ yaw, pitch }) =>
					fireRay(room, p, weapon, yaw, pitch),
				);
	const first = p.shotRays[0];
	p.shots++;
	p.ammo--;
	p.shotYaw = first?.yaw ?? p.yaw;
	p.shotPitch = first?.pitch ?? p.pitch;
	p.shotLength = first?.length ?? 0;
	p.shotWeapon = p.weapon;
	p.cooldown += weapon.interval + (p.bot ? 0.45 : 0);
}

function move(p, input, speed) {
	const scale = (speed * STEP) / Math.max(1, Math.hypot(input.dx, input.dz));
	const x = clamp(p.x + input.dx * scale, -BOUND, BOUND);
	const z = clamp(p.z + input.dz * scale, -BOUND, BOUND);
	const grounded = Math.abs(p.y - surfaceHeight(p.x, p.z)) < 0.05;
	if (
		(!grounded || !isWater(x, p.z)) &&
		!isBlocked(x, p.z, 0.65, p.y) &&
		surfaceHeight(x, p.z) <= p.y + (grounded ? 0.5 : 0)
	)
		p.x = x;
	if (
		(!grounded || !isWater(p.x, z)) &&
		!isBlocked(p.x, z, 0.65, p.y) &&
		surfaceHeight(p.x, z) <= p.y + (grounded ? 0.5 : 0)
	)
		p.z = z;
	const ground = surfaceHeight(p.x, p.z);
	if (grounded && Math.abs(ground - p.y) <= 0.6) p.y = ground;
}

const cellSize = 3;
let gridSize = Math.floor((2 * BOUND) / cellSize) + 1;
const cellPosition = (i) => ({
	x: (i % gridSize) * cellSize - BOUND,
	z: Math.floor(i / gridSize) * cellSize - BOUND,
});
function buildWalkable() {
	return Array.from({ length: gridSize ** 2 }, (_, i) => {
		const { x, z } = cellPosition(i);
		return !isBlocked(x, z, 1);
	});
}
let walkable = buildWalkable();
const cellIndex = (x, z) => {
	const col = clamp(Math.round((x + BOUND) / cellSize), 0, gridSize - 1),
		row = clamp(Math.round((z + BOUND) / cellSize), 0, gridSize - 1);
	return row * gridSize + col;
};
let botPaths = new WeakMap();
function buildNeighbors() {
	return walkable.map((open, at) => {
		if (!open) return [];
		const col = at % gridSize,
			pos = cellPosition(at);
		return [
			col > 0 ? at - 1 : -1,
			col < gridSize - 1 ? at + 1 : -1,
			at - gridSize,
			at + gridSize,
		]
			.filter((next) => next >= 0 && next < walkable.length && walkable[next])
			.filter((next) => {
				const end = cellPosition(next);
				return (
					!isBlocked((pos.x + end.x) / 2, (pos.z + end.z) / 2, 1) &&
					Math.abs(terrainHeight(pos.x, pos.z) - terrainHeight(end.x, end.z)) <=
						2.1
				);
			});
	});
}
let neighbors = buildNeighbors();
export function rebuildNavigation() {
	BOUND = WORLD_HALF - 1;
	gridSize = Math.floor((2 * BOUND) / cellSize) + 1;
	walkable = buildWalkable();
	neighbors = buildNeighbors();
	previousCells = new Int32Array(walkable.length);
	routeQueue = new Int32Array(walkable.length);
	botPaths = new WeakMap();
	return walkable.filter(Boolean).length;
}
let previousCells = new Int32Array(walkable.length);
let routeQueue = new Int32Array(walkable.length);
let pathBudget = 0;

function nearestNavigationCell(point, footY) {
	const origin = cellIndex(point.x, point.z);
	if (walkable[origin]) return origin;
	let best = -1,
		distance = Infinity;
	const col = origin % gridSize,
		row = Math.floor(origin / gridSize);
	for (let z = Math.max(0, row - 2); z <= Math.min(gridSize - 1, row + 2); z++) {
		for (let x = Math.max(0, col - 2); x <= Math.min(gridSize - 1, col + 2); x++) {
			const index = z * gridSize + x;
			if (!walkable[index]) continue;
			const center = cellPosition(index);
			const dx = center.x - point.x,
				dz = center.z - point.z;
			const distanceSquared = dx * dx + dz * dz;
			if (distanceSquared < distance) {
				if (footY !== undefined) {
					const length = Math.sqrt(distanceSquared);
					if (
						coverDistance({ x: point.x, y: footY + 0.6, z: point.z }, dx / length, dz / length, 0, length) < length ||
						isBlocked(point.x + dx / 2, point.z + dz / 2, 0.65)
					)
						continue;
				}
				distance = distanceSquared;
				best = index;
			}
		}
	}
	return best;
}

function directBotRoute(p, target) {
	const dx = target.x - p.x,
		dz = target.z - p.z,
		distance = Math.hypot(dx, dz);
	if (distance < 0.1) return true;
	const steps = Math.ceil(distance / (cellSize / 2));
	for (let i = 1; i <= steps; i++) {
		if (!walkable[cellIndex(p.x + (dx * i) / steps, p.z + (dz * i) / steps)])
			return false;
	}
	return (
		coverDistance({ x: p.x, y: p.y + 0.6, z: p.z }, dx / distance, dz / distance, 0, distance) >= distance
	);
}

function routeBot(room, p, target) {
	if (directBotRoute(p, target)) {
		botPaths.delete(p);
		return target;
	}
	let route = botPaths.get(p);
	if (
		pathBudget > 0 &&
		(!route || route.until < room.clock || Math.hypot(target.x - route.x, target.z - route.z) > 9)
	) {
		pathBudget--;
		const start = nearestNavigationCell(p, p.y),
			goal = nearestNavigationCell(target);
		if (start < 0 || goal < 0) return p;
		const previous = previousCells.fill(-1);
		const queue = routeQueue;
		let count = 1;
		queue[0] = start;
		previous[start] = start;
		let closest = start,
			best = Infinity;
		for (let n = 0; n < count; n++) {
			const at = queue[n],
				pos = cellPosition(at);
			const distance = (pos.x - target.x) ** 2 + (pos.z - target.z) ** 2;
			if (distance < best) {
				best = distance;
				closest = at;
			}
			if (at === goal) break;
			for (const next of neighbors[at] ?? []) {
				if (previous[next] !== -1) continue;
				previous[next] = at;
				queue[count++] = next;
			}
		}
		const path = [];
		for (let at = closest; at !== start; at = previous[at])
			path.push(cellPosition(at));
		if (start !== cellIndex(p.x, p.z)) path.push(cellPosition(start));
		route = { path, x: target.x, z: target.z, until: room.clock + 1.8 };
		botPaths.set(p, route);
	}
	if (!route) return p;
	while (
		route.path.length &&
		Math.hypot(route.path.at(-1).x - p.x, route.path.at(-1).z - p.z) < 0.75
	)
		route.path.pop();
	return route.path.at(-1) ?? p;
}

function steerBot(room, p) {
	// Glide toward individual landing sectors instead of two crowded strips below the carrier.
	if (p.y > surfaceHeight(p.x, p.z) + 0.1) {
		const target = p.landing ?? room.zone;
		const distance = Math.hypot(target.x - p.x, target.z - p.z);
		const yaw = Math.atan2(target.x - p.x, target.z - p.z);
		const moving = distance > 3;
		return {
			dx: moving ? Math.sin(yaw) : 0,
			dz: moving ? Math.cos(yaw) : 0,
			yaw,
			firing: false,
		};
	}
	let nearest,
		distance = Infinity;
	for (const v of room.players.values()) {
		if (
			v === p ||
			(p.team && p.team === v.team) ||
			!v.alive ||
			v.y > surfaceHeight(v.x, v.z) + 0.1 ||
			v.aboard
		)
			continue;
		const d = Math.hypot(v.x - p.x, v.z - p.z);
		if (d < distance) {
			nearest = v;
			distance = d;
		}
	}
	const outside =
		Math.hypot(p.x - room.zone.x, p.z - room.zone.z) > room.zone.radius * 0.74;
	const gun = !p.weapon && nearestLoot(room, p);
	const ammo = p.weapon && !p.ammo && !p.reserve && nearestAmmo(room, p);
	const target = outside ? room.zone : ammo || gun || nearest || room.zone;
	const yaw = Math.atan2(target.x - p.x, target.z - p.z);
	const pitch = Math.atan2(
		nearest === target ? target.y + eyeHeight(target) - p.y - eyeHeight(p) : 0,
		distance,
	);
	const visible =
		p.weapon &&
		target === nearest &&
		distance < 33 &&
		coverDistance(
			{ x: p.x, y: p.y + eyeHeight(p), z: p.z },
			Math.sin(yaw),
			Math.cos(yaw),
			Math.tan(pitch),
			distance,
		) >= distance;
	const fire = Boolean(visible);
	const advancing = outside || !fire || distance > 8;
	const travel = advancing ? routeBot(room, p, target) : p;
	const heading = Math.atan2(travel.x - p.x, travel.z - p.z);
	const moving = Math.hypot(travel.x - p.x, travel.z - p.z) > 0.1;
	return {
		dx: moving ? Math.sin(heading) : 0,
		dz: moving ? Math.cos(heading) : 0,
		yaw: moving && !fire ? heading : yaw,
		pitch: fire ? pitch : 0,
		firing: fire,
	};
}

export function tick(room) {
	pathBudget = 6;
	room.clock += STEP;
	for (const p of room.players.values()) {
		if (!p.bot && !p.connected && (p.away += STEP) > 30) {
			if (room.phase === "lobby" || room.phase === "finished")
				room.players.delete(p.id);
			else damage(p, 100);
		}
	}
	if (room.phase !== "carrier" && room.phase !== "battle") return;
	room.elapsed += STEP;
	if (room.phase === "carrier") {
		const t = Math.min(1, room.elapsed / FLIGHT);
		room.carrier = carrierPosition(t, room.route);
		for (const p of room.players.values())
			if (p.aboard) {
				Object.assign(p, room.carrier);
				if (t === 1 || (p.bot && room.elapsed >= p.dropAt)) deploy(room, p);
			}
		if (t === 1) {
			room.phase = "battle";
			room.elapsed = 0;
		}
	} else {
		const authored = editorStorm(room.elapsed);
		if (authored) Object.assign(room.zone, authored);
		else
			room.zone.radius = Math.max(
				0,
				WORLD_HALF * Math.SQRT2 * (1 - room.elapsed / CLOSING),
			);
	}
	for (const p of room.players.values()) {
		if (!p.alive || p.aboard) continue;
		p.inputAge += STEP;
		const input = p.bot
			? steerBot(room, p)
			: p.inputAge > 0.5
				? { ...neutral(), yaw: p.yaw }
				: p.input;
		p.pitch = input.pitch ?? 0;
		p.scoped = input.scoped === true;
		p.crouching =
			input.crouching === true && Math.abs(p.y - surfaceHeight(p.x, p.z)) < 0.1;
		p.yaw = input.yaw;
		const grounded = Math.abs(p.y - surfaceHeight(p.x, p.z)) < 0.1;
		const sprint = canSprint(p, input, grounded),
			oldX = p.x,
			oldZ = p.z;
		move(
			p,
			input,
			p.y > surfaceHeight(p.x, p.z) + 0.1
				? 20
				: p.crouching
					? 4.5
					: sprint
						? STAMINA.speed
						: p.bot
							? 6
							: 10,
		);
		updateStamina(
			p,
			sprint && Math.hypot(p.x - oldX, p.z - oldZ) > 0.001,
			STEP,
		);
		if (p.y > surfaceHeight(p.x, p.z)) {
			const descent = p.bot && isWater(p.x, p.z) && p.y < 16 ? 2 : 8;
			p.y = Math.max(surfaceHeight(p.x, p.z), p.y - descent * STEP);
		}
		if (isWater(p.x, p.z) && p.y < -1) damage(p, STEP * 50);
		for (const volume of gameplayObjects("kill-volume"))
			if (
				Math.hypot(p.x - volume.x, p.z - volume.z) <
				Math.max(1, Number(volume.properties.radius) || 10)
			)
				damage(p, STEP * Math.max(1, Number(volume.properties.damage) || 100));
		if (p.bot && (!p.weapon || (!p.ammo && !p.reserve))) pickup(room, p);
		if (p.bot && p.weapon && !p.ammo) reload(p);
		advanceReload(p, WEAPONS[p.weapon], STEP);
		p.cooldown = Math.max(-STEP, p.cooldown - STEP);
		if (
			Math.abs(p.y - surfaceHeight(p.x, p.z)) < 0.01 &&
			input.firing &&
			p.cooldown <= 0
		)
			shoot(room, p);
		if (
			Math.hypot(p.x - room.zone.x, p.z - room.zone.z) > room.zone.radius ||
			room.zone.radius === 0
		)
			damage(p, STEP * (room.zone.damage ?? 10));
	}
	advanceRockets(room);
	for (const p of room.players.values())
		if (!p.alive && p.weapon) {
			dropLoot(room, p.x, p.z, p.weapon, p.ammo);
			p.weapon = null;
			p.ammo = 0;
			p.reloadLeft = 0;
		}
	const alive = [...room.players.values()].filter((p) => p.alive);
	const winningTeam =
		room.mode === "squads" &&
		alive.length &&
		alive.every((p) => p.team === alive[0].team)
			? alive[0].team
			: null;
	if (alive.length <= 1 || winningTeam) {
		room.winningTeam = winningTeam;
		room.phase = "finished";
		room.winnerId = alive[0]?.id ?? null;
	}
}

export function snapshot(room, observerId) {
	const everyone = [...room.players.values()];
	const observer = room.players.get(observerId);
	const active = observer && ["carrier", "battle"].includes(room.phase);
	const view = observer?.alive
		? observer
		: (everyone.find((p) => p.alive) ?? observer);
	const relevant = active
		? everyone.filter(
				(p) =>
					p === observer ||
					p === view ||
					(observer.team && p.team === observer.team) ||
					(!p.aboard && Math.hypot(view.x - p.x, view.z - p.z) < 150),
			)
		: everyone;
	const players = relevant.map((p) => {
		const {
			input,
			cooldown,
			inputAge,
			away,
			dropAt,
			landing,
			staminaRest,
			...publicState
		} = p;
		return {
			...publicState,
			hp: Math.ceil(p.hp),
			grounded: !p.aboard && p.y === surfaceHeight(p.x, p.z),
		};
	});
	return {
		phase: room.phase,
		hostId: room.hostId,
		winnerId: room.winnerId,
		playerCount: everyone.length,
		aliveCount: everyone.filter((p) => p.alive).length,
		loot: active
			? view.aboard
				? []
				: room.loot.filter(
						(item) => Math.hypot(item.x - view.x, item.z - view.z) < 80,
					)
			: room.loot,
		ammoBoxes: active
			? view.aboard
				? []
				: room.ammoBoxes.filter(
						(item) => Math.hypot(item.x - view.x, item.z - view.z) < 100,
					)
			: room.ammoBoxes,
		mode: room.mode,
		winningTeam: room.winningTeam,
		rockets: room.rockets.map(({ id, x, y, z, vx, vy, vz }) => ({
			id,
			x,
			y,
			z,
			vx,
			vy,
			vz,
		})),
		impacts: room.impacts,
		zone: room.zone,
		carrier: room.carrier,
		route: room.route,
		players,
		timeLeft: Math.max(
			0,
			Math.ceil(
				(room.phase === "carrier"
					? FLIGHT
					: room.phase === "battle"
						? CLOSING
						: 0) - room.elapsed,
			),
		),
	};
}
