import { coverDistance } from "../shared/world.js";
import { WEAPONS, PICKUP_RADIUS } from "../shared/weapons.js";
import {
	WORLD_HALF,
	OBSTACLES,
	isBlocked,
	carrierPosition,
} from "../shared/world.js";

const FLIGHT = 16;
const CLOSING = 135;
const STEP = 0.05;
const BOUND = WORLD_HALF - 1;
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
		eliminatedBy: null,
		alive: true,
		weapon: null,
		ammo: 0,
		reserve: 0,
		ready: false,
		team: null,
		scoped: false,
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
		mode: "solo",
		winningTeam: null,
		nextLoot: 0,
		rockets: [],
		impacts: [],
		nextRocket: 0,
		elapsed: 0,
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
		if ([...room.players.values()].filter((v) => !v.bot).length >= 5)
			throw Error("This lobby is full.");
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
	let height = 0;
	for (const o of OBSTACLES) {
		if (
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
		p.y > 0 ||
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
	if (
		p.weapon &&
		p.alive &&
		p.reserve > 0 &&
		!p.reloadLeft &&
		p.ammo < WEAPONS[p.weapon].magazine
	)
		p.reloadLeft = WEAPONS[p.weapon].reloadTime;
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
			team: room.mode === "squads" && eligible.includes(p) ? "party" : null,
		});
	}
	for (let i = 0; i < 6 - eligible.length; i++) {
		const modelId = botModels[i % botModels.length] ?? eligible[0].modelId;
		const bot = makePlayer(
			"bot-" + i,
			"Training unit " + (i + 1),
			modelId,
			true,
		);
		bot.aboard = true;
		bot.team = room.mode === "squads" ? "opposition" : null;
		bot.dropAt = FLIGHT * (0.14 + i * 0.15);
		room.players.set(bot.id, bot);
	}
	room.route = {
		heading: Math.random() * 2 * Math.PI,
		bend: (Math.random() < 0.5 ? -1 : 1) * (14 + Math.random() * 16),
	};
	const keys = Object.keys(WEAPONS);
	for (let n = 0; n < 48; n++) {
		let x, z;
		do {
			x = (Math.random() * 2 - 1) * (BOUND - 1);
			z = (Math.random() * 2 - 1) * (BOUND - 1);
			if (n < 12) {
				const point = carrierPosition(Math.random(), room.route);
				x = point.x + (Math.random() - 0.5) * 9;
				z = point.z + (Math.random() - 0.5) * 9;
			}
		} while (!inBounds(x, z));
		dropLoot(room, x, z, keys[Math.floor(Math.random() * keys.length)]);
	}
	for (let id = 0; id < 36; id++) {
		const near = room.loot[id];
		let x, z;
		do {
			x = near.x + (Math.random() - 0.5) * 9;
			z = near.z + (Math.random() - 0.5) * 9;
		} while (!inBounds(x, z));
		room.ammoBoxes.push({ id, x, z, amount: 30 });
	}
	room.phase = "carrier";
	room.elapsed = 0;
	room.carrier = carrierPosition(0, room.route);
	for (const p of room.players.values())
		if (p.aboard) Object.assign(p, room.carrier);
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
				!["solo", "squads"].includes(msg.mode)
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
			if (p.alive && room.phase === "carrier") p.aboard = false;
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
	if (attacker && p.alive && amount > 0)
		attacker.hits = (attacker.hits ?? 0) + 1;
	p.hp = Math.max(0, p.hp - amount);
	if (p.hp === 0 && p.alive) {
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
			{ x: p.x, y: p.y + 1.55, z: p.z },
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
		const hitY = p.y + 1.55 + along * dy - other.y;
		if (
			hitY >= 0 &&
			hitY <= 2.4 &&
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
	room.impacts = [];
	room.rockets = room.rockets.filter((rocket) => {
		const { x, y, z, vx, vy, vz } = rocket;
		const planar = Math.hypot(vx, vz);
		const dx = vx / planar,
			dz = vz / planar,
			slope = vy / planar;
		const step = Math.min(planar * STEP, rocket.remaining);
		const ground = vy < 0 ? -y / slope : Infinity;
		let travel = Math.min(ground, coverDistance(rocket, dx, dz, slope, step));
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
			if (along >= 0 && entry < travel && hitY >= 0 && hitY <= 2.4) {
				travel = entry;
				impact = true;
			}
		}
		rocket.x += dx * travel;
		rocket.z += dz * travel;
		rocket.y += slope * travel;
		rocket.remaining -= travel;
		if (!impact) return true;
		room.impacts.push({ id: rocket.id, x: rocket.x, y: rocket.y, z: rocket.z });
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
				oy = target.y + 1.2 - blast.y;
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
	const spread =
		weapon.weaponClass === "SR" && p.scoped ? 0 : (weapon.spread ?? 0);
	if (weapon.weaponClass === "RL") {
		const speed = 34,
			planar = speed * Math.cos(p.pitch);
		room.rockets.push({
			id: room.nextRocket++,
			owner: p,
			x: p.x,
			y: p.y + 1.55,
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
			: Array.from({ length: weapon.pellets ?? 1 }, () => {
					const angle = Math.random() * Math.PI * 2;
					const radius = Math.sqrt(Math.random()) * spread;
					return fireRay(
						room,
						p,
						weapon,
						p.yaw + Math.cos(angle) * radius,
						clamp(p.pitch + Math.sin(angle) * radius, -1.4, 1.4),
					);
				});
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
	if (surfaceHeight(x, p.z) <= p.y) p.x = x;
	if (surfaceHeight(p.x, z) <= p.y) p.z = z;
}

const cellSize = 3;
const gridSize = Math.floor((2 * BOUND) / cellSize) + 1;
const cellPosition = (i) => ({
	x: (i % gridSize) * cellSize - BOUND,
	z: Math.floor(i / gridSize) * cellSize - BOUND,
});
const walkable = Array.from({ length: gridSize ** 2 }, (_, i) => {
	const { x, z } = cellPosition(i);
	return !isBlocked(x, z, 1);
});
const cellIndex = (x, z) => {
	const col = Math.round((x + BOUND) / cellSize),
		row = Math.round((z + BOUND) / cellSize);
	return row * gridSize + col;
};
const botPaths = new WeakMap();
function routeBot(room, p, target) {
	const start = cellIndex(p.x, p.z),
		goal = cellIndex(target.x, target.z);
	let route = botPaths.get(p);
	if (!route || route.until < room.elapsed || route.goal !== goal) {
		const previous = new Int16Array(walkable.length).fill(-1);
		const queue = [start];
		previous[start] = start;
		let closest = start,
			best = Infinity;
		for (let n = 0; n < queue.length; n++) {
			const at = queue[n],
				pos = cellPosition(at);
			const distance = (pos.x - target.x) ** 2 + (pos.z - target.z) ** 2;
			if (distance < best) {
				best = distance;
				closest = at;
			}
			if (at === goal) break;
			const col = at % gridSize;
			for (const next of [
				col > 0 ? at - 1 : -1,
				col < gridSize - 1 ? at + 1 : -1,
				at - gridSize,
				at + gridSize,
			]) {
				if (!walkable[next] || previous[next] !== -1) continue;
				const end = cellPosition(next);
				if (isBlocked((pos.x + end.x) / 2, (pos.z + end.z) / 2, 1)) continue;
				previous[next] = at;
				queue.push(next);
			}
		}
		const path = [];
		for (let at = closest; at !== start; at = previous[at])
			path.push(cellPosition(at));
		route = { path, goal, until: room.elapsed + 0.8 };
		botPaths.set(p, route);
	}
	while (
		route.path.length &&
		Math.hypot(route.path.at(-1).x - p.x, route.path.at(-1).z - p.z) < 0.75
	)
		route.path.pop();
	return route.path.at(-1) ?? target;
}

function steerBot(room, p) {
	// Alternate sides of the carrier route so squads land among the districts.
	if (p.y > surfaceHeight(p.x, p.z)) {
		const side = Number(p.id.slice(4)) % 2 === 0 ? -1 : 1;
		const yaw = room.route.heading + (side * Math.PI) / 2;
		return { dx: Math.sin(yaw), dz: Math.cos(yaw), yaw, firing: false };
	}
	let nearest,
		distance = Infinity;
	for (const v of room.players.values()) {
		if (
			v === p ||
			(p.team && p.team === v.team) ||
			!v.alive ||
			v.y > 0 ||
			v.aboard
		)
			continue;
		const d = Math.hypot(v.x - p.x, v.z - p.z);
		if (d < distance) {
			nearest = v;
			distance = d;
		}
	}
	const outside = Math.hypot(p.x, p.z) > room.zone.radius * 0.74;
	const gun = !p.weapon && nearestLoot(room, p);
	const ammo = p.weapon && !p.ammo && !p.reserve && nearestAmmo(room, p);
	const target = ammo || gun || (outside || !nearest ? room.zone : nearest);
	const yaw = Math.atan2(target.x - p.x, target.z - p.z);
	const pitch = Math.atan2((target.y ?? p.y) - p.y, distance);
	const visible =
		nearest &&
		target === nearest &&
		coverDistance(
			{ x: p.x, y: p.y + 1.55, z: p.z },
			Math.sin(yaw),
			Math.cos(yaw),
			Math.tan(pitch),
			distance,
		) >= distance;
	const fire = p.weapon && visible && distance < 33;
	const travel = !visible ? routeBot(room, p, target) : target;
	const heading = Math.atan2(travel.x - p.x, travel.z - p.z);
	const advancing = outside || !fire || distance > 8;
	return {
		dx: advancing ? Math.sin(heading) : 0,
		dz: advancing ? Math.cos(heading) : 0,
		yaw,
		pitch,
		firing: Boolean(fire),
	};
}

export function tick(room) {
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
				if (t === 1 || (p.bot && room.elapsed >= p.dropAt)) p.aboard = false;
			}
		if (t === 1) {
			room.phase = "battle";
			room.elapsed = 0;
		}
	} else {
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
		p.yaw = input.yaw;
		move(p, input, p.y > 0 ? 12 : p.bot ? 6 : 10);
		if (p.y > 0) {
			p.y = Math.max(surfaceHeight(p.x, p.z), p.y - 8 * STEP);
		}
		if (p.bot && (!p.weapon || (!p.ammo && !p.reserve))) pickup(room, p);
		if (p.bot && p.weapon && !p.ammo) reload(p);
		if (p.reloadLeft) {
			p.reloadLeft = Math.max(0, p.reloadLeft - STEP);
			if (!p.reloadLeft && p.weapon) {
				const rounds = Math.min(p.reserve, WEAPONS[p.weapon].magazine - p.ammo);
				p.ammo += rounds;
				p.reserve -= rounds;
			}
		}
		p.cooldown = Math.max(-STEP, p.cooldown - STEP);
		if (p.y === surfaceHeight(p.x, p.z) && input.firing && p.cooldown <= 0)
			shoot(room, p);
		if (Math.hypot(p.x, p.z) > room.zone.radius || room.zone.radius === 0)
			damage(p, STEP * 10);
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

export function snapshot(room) {
	const players = Array.from(room.players.values(), (p) => {
		const { input, cooldown, inputAge, away, dropAt, ...publicState } = p;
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
		loot: room.loot,
		ammoBoxes: room.ammoBoxes,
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
