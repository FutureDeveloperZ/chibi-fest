import { loadMap } from "./maps.js";
import { WEAPONS } from "../../shared/weapons.js";
import { STAMINA, canSprint, updateStamina } from "../../shared/stamina.js";
import { advanceReload, shotAngles, startReload } from "../../shared/combat.js";
import {
	BOARDS,
	PLAYER_RADIUS,
	ENEMY_RADIUS,
	racks,
	boardBox,
	doorBox,
	rayBox,
} from "./bunker.js";
import { createNavigation } from "./navigation.js";

export const STEP = 1 / 60;
const INTERACT_RADIUS = 2.25;
const STARTER = "c010_00";
const BOARD_DELAY = 1.55;
const MAX_ACTIVE = 20;
const REPAIR_CAP = 60;
const ENEMY_MODELS = ["c012_00", "c011_00", "c020_00"];
export const boosts = {
	ammo: { name: "Max ammo", color: "#5cdeff" },
	double: { name: "Double points", color: "#ffd066", duration: 25 },
	purge: { name: "Overcharge", color: "#ff626b", duration: 18 },
	repair: { name: "Emergency rebuild", color: "#83ffd0" },
};
const dropCycle = Object.keys(boosts);
const normalGuns = Object.fromEntries(
	racks
		.map((rack) => rack.weapon)
		.map((id) => [id, { ...WEAPONS[id], maxReserve: WEAPONS[id].magazine * 5 }]),
);
const upgradedGuns = Object.fromEntries(
	Object.entries(normalGuns).map(([id, gun]) => [
		id,
		{
			...gun,
			name: gun.name + " Mk II",
			damage: gun.damage * 2.45,
			magazine: Math.ceil(gun.magazine * 1.5),
			maxReserve: Math.ceil(gun.magazine * 1.5) * 5,
			reloadTime: gun.reloadTime * 0.8,
		},
	]),
);

export const weaponFor = (player) =>
	(player?.upgraded ? upgradedGuns : normalGuns)[player?.weapon];
export const eyeLevel = (player) => (player.y ?? 0) + (player.crouching ? 1 : 1.46);

export function createSurvival({
	random = Math.random,
	emit = () => {},
	map = loadMap("airfield"),
} = {}) {
	const { START, breaches, doors, racks, upgradeBench, moveOnFloor, props, roomAt, walls } =
		map;
	const player = {
		...START,
		id: "survivor",
		pitch: 0,
		hp: 100,
		alive: true,
		grounded: true,
		slot: 1,
		holstered: null,
		weapon: STARTER,
		upgraded: false,
		ammo: normalGuns[STARTER].magazine,
		reserve: normalGuns[STARTER].magazine * 3,
		stamina: STAMINA.max,
		staminaRest: 0,
		exhausted: false,
		crouching: false,
		scoped: false,
		cooldown: 0,
		reloadLeft: 0,
		points: 500,
		kills: 0,
	};
	const state = {
		phase: "break",
		player,
		round: 1,
		completed: 0,
		nextWave: 4,
		pending: 0,
		enemies: [],
		drops: [],
		buffs: {},
		opened: new Set(),
		rooms: new Set(["start"]),
		barriers: new Map(breaches.map((breach) => [breach.id, { boards: BOARDS, wear: 0 }])),
	};
	const navigation = createNavigation(map);
	const staticBlockers = [...walls, ...props];
	let blockers = [...staticBlockers, ...doors.map(doorBox)];
	let time = 0,
		lastHurt = -Infinity,
		lastRepair = -Infinity;
	let nextSpawn = 0,
		serial = 0,
		roundSpawned = 0,
		repairPoints = 0;
	const notice = (text) => emit("notice", text);
	const award = (amount) => {
		player.points += amount * (state.buffs.double > 0 ? 2 : 1);
	};

	function storeGun() {
		const { weapon, ammo, reserve, upgraded } = player;
		return { weapon, ammo, reserve, upgraded };
	}
	function swap() {
		if (!player.alive || !player.holstered) return;
		const next = player.holstered;
		player.holstered = storeGun();
		Object.assign(player, next);
		player.slot = 3 - player.slot;
		player.scoped = false;
		player.reloadLeft = 0;
		player.cooldown = Math.max(0.18, player.cooldown);
		emit("swap", weaponFor(player));
	}
	function offer() {
		if (!player.alive) return null;
		const room = roomAt(player.x, player.z, player.y);
		const gun = weaponFor(player);
		const targets = [
			...breaches
				.filter((breach) => breach.room === room)
				.map((site) => {
					const { boards } = state.barriers.get(site.id);
					return {
						site,
						kind: "repair",
						verb: "Repair",
						cost: 0,
						text:
							boards < BOARDS
								? "Hold to rebuild · " + boards + "/" + BOARDS
								: "Barrier intact · " + BOARDS + "/" + BOARDS,
					};
				}),
			...doors
				.filter((door) => !state.opened.has(door.id) && (!door.side || door.side === room))
				.map((site) => ({
					site,
					kind: "door",
					verb: site.kind === "debris" ? "Clear" : "Open",
					cost: site.cost,
					text: site.name,
				})),
			...racks.map((site) => {
				const owned = [player, player.holstered].find((item) => item?.weapon === site.weapon);
				const sameGun = Boolean(owned);
				return {
					site,
					kind: sameGun ? "ammo" : "weapon",
					verb: sameGun ? "Ammo" : "Buy",
					cost: sameGun ? (owned.upgraded ? 900 : Math.floor(site.cost / 2)) : site.cost,
					text: sameGun
						? "Refill " + weaponFor(owned).name
						: (player.holstered ? "Replace " + gun.name + " with " : "Buy ") +
							normalGuns[site.weapon].name,
				};
			}),
		];
		if (room === roomAt(upgradeBench.x, upgradeBench.z, upgradeBench.y))
			targets.push({
				site: upgradeBench,
				kind: "upgrade",
				verb: "Upgrade",
				cost: player.upgraded ? 0 : upgradeBench.cost,
				text: player.upgraded ? "Weapon already upgraded" : "Pack-a-Punch " + gun.name,
			});
		let selected = null,
			best = INTERACT_RADIUS;
		for (const target of targets) {
			if (Math.abs((target.site.y ?? 0) - (player.y ?? 0)) > 1.85) continue;
			const dx = target.site.x - player.x;
			const dz = target.site.z - player.z;
			const distance = Math.hypot(dx, dz);
			if (
				distance >= best ||
				dx * Math.sin(player.yaw) + dz * Math.cos(player.yaw) < distance * 0.22
			)
				continue;
			const origin = { x: player.x, y: eyeLevel(player), z: player.z };
			const toward = { x: dx, y: (target.site.y ?? 0) + 1.1 - origin.y, z: dz };
			if (
				blockers.some(
					(part) =>
						part.doorId !== target.site.id &&
						rayBox(origin, toward, part, 1) < 1 - 0.35 / distance,
				)
			)
				continue;
			best = distance;
			selected = target;
		}
		if (selected?.cost)
			selected.text += " · " + selected.cost.toLocaleString("en-US") + " pts";
		return selected;
	}

	function interact(held = false) {
		const target = offer();
		if (!target || (held && target.kind !== "repair")) return;
		const { site, kind, cost } = target;
		if (kind === "repair") {
			const barrier = state.barriers.get(site.id);
			if (barrier.boards === BOARDS || time - lastRepair < 0.65) return;
			barrier.boards++;
			lastRepair = time;
			if (repairPoints < REPAIR_CAP) {
				repairPoints += 10;
				award(10);
			}
			emit("repair", site);
			return;
		}
		if (kind === "upgrade" && player.upgraded) return;
		const recipient =
			kind === "ammo" && site.weapon !== player.weapon ? player.holstered : player;
		const gun = weaponFor(recipient);
		if (kind === "ammo" && recipient.reserve === gun.maxReserve) {
			notice("Reserve already full");
			return;
		}
		if (player.points < cost) {
			notice("Need " + (cost - player.points).toLocaleString("en-US") + " more points");
			return;
		}
		player.points -= cost;
		if (kind === "door") {
			state.opened.add(site.id);
			for (const roomId of site.unlocks ?? [site.id]) state.rooms.add(roomId);
			blockers = [
				...staticBlockers,
				...doors.filter((door) => !state.opened.has(door.id)).map(doorBox),
			];
			notice(site.name + " · clear");
			emit("open", site);
		} else if (kind === "ammo") {
			recipient.reserve = gun.maxReserve;
			notice("Ammo refilled");
		} else {
			if (kind === "weapon" && !player.holstered) {
				player.holstered = storeGun();
				player.slot = 2;
			}
			player.upgraded = kind === "upgrade";
			if (kind === "weapon") player.weapon = site.weapon;
			const newGun = weaponFor(player);
			player.ammo = newGun.magazine;
			player.reserve = newGun.maxReserve;
			player.reloadLeft = player.cooldown = 0;
			notice(kind === "upgrade" ? "Pack-a-Punch complete" : newGun.name + " equipped");
			emit("equip", newGun);
		}
	}

	function spawnEnemy() {
		const active = breaches.filter((breach) => state.rooms.has(breach.room));
		const breach = active[(roundSpawned + state.round - 1) % active.length];
		const lane = (random() - 0.5) * 1.0;
		const approach = 5 + random() * 3;
		state.enemies.push({
			id: serial,
			model: ENEMY_MODELS[serial++ % ENEMY_MODELS.length],
			breach,
			lane,
			approach,
			x: breach.x - breach.nx * approach + breach.nz * lane,
			z: breach.z - breach.nz * approach - breach.nx * lane,
			y: breach.y ?? 0,
			yaw: Math.atan2(breach.nx, breach.nz),
			hp: 54 + (state.round - 1) * 17 + Math.max(0, state.round - 8) * 12,
			speed: Math.min(2.8, 1.12 + state.round * 0.11) * (0.9 + random() * 0.2),
			stage: "approach",
			attack: 0,
			moving: true,
		});
		roundSpawned++;
		state.pending--;
	}

	function moveEnemy(enemy, dt) {
		const { breach } = enemy;
		const { nx, nz } = breach;
		enemy.moving = false;
		if (enemy.stage === "approach" || enemy.stage === "barrier") {
			enemy.approach = Math.max(0.71, enemy.approach - enemy.speed * dt);
			enemy.x = breach.x - nx * enemy.approach + nz * enemy.lane;
			enemy.z = breach.z - nz * enemy.approach - nx * enemy.lane;
			enemy.moving = enemy.approach > 0.71;
			if (enemy.moving) return;
			const barrier = state.barriers.get(breach.id);
			if (!barrier.boards) {
				barrier.wear = 0;
				enemy.stage = "vault";
			} else {
				enemy.stage = "barrier";
				barrier.wear += dt;
				if (barrier.wear >= BOARD_DELAY) {
					barrier.boards--;
					barrier.wear -= BOARD_DELAY;
					emit("break", breach);
				}
			}
			return;
		}
		if (enemy.stage === "vault") {
			enemy.moving = true;
			enemy.approach = Math.max(-0.86, enemy.approach - 2.05 * dt);
			enemy.x = breach.x - nx * enemy.approach + nz * enemy.lane;
			enemy.z = breach.z - nz * enemy.approach - nx * enemy.lane;
			enemy.y = (breach.y ?? 0) + Math.sin((Math.PI * (0.71 - enemy.approach)) / 1.57) * 0.76;
			if (enemy.approach === -0.86) {
				enemy.y = breach.y ?? 0;
				enemy.stage = "hunt";
			}
			return;
		}
		const towardPlayer = {
			x: player.x - enemy.x,
			y: (player.y ?? 0) - (enemy.y ?? 0),
			z: player.z - enemy.z,
		};
		const attackOrigin = { x: enemy.x, y: (enemy.y ?? 0) + 0.85, z: enemy.z };
		enemy.attack = Math.max(0, enemy.attack - dt);
		if (
			Math.abs(towardPlayer.y) < 1.1 &&
			Math.hypot(towardPlayer.x, towardPlayer.z) < 1.35 &&
			!blockers.some((part) => rayBox(attackOrigin, towardPlayer, part, 1) < 1)
		) {
			enemy.yaw = Math.atan2(towardPlayer.x, towardPlayer.z);
			if (!enemy.attack) {
				enemy.attack = 1.1 + random() * 0.3;
				lastHurt = time;
				player.hp = Math.max(0, player.hp - Math.min(30, 15 + state.round * 2));
				emit("hurt", enemy);
			}
			return;
		}
		const target = navigation.target(enemy, player, blockers);
		if (!target) return;
		const dx = target.x - enemy.x;
		const dz = target.z - enemy.z;
		const distance = Math.hypot(dx, dz);
		if (distance > 0.02) enemy.yaw = Math.atan2(dx, dz);
		const step = Math.min(distance, enemy.speed * dt) / Math.max(distance, 0.001);
		let moveX = dx * step,
			moveZ = dz * step;
		for (const other of state.enemies) {
			if (
				other === enemy ||
				other.stage !== "hunt" ||
				Math.abs((other.y ?? 0) - (enemy.y ?? 0)) > 1.0
			)
				continue;
			const ax = enemy.x - other.x,
				az = enemy.z - other.z;
			const gap = Math.hypot(ax, az);
			if (gap > 0.02 && gap < 0.69) {
				const push = (0.69 - gap) * dt * 2;
				moveX += (ax * push) / gap;
				moveZ += (az * push) / gap;
			}
		}
		const oldX = enemy.x,
			oldZ = enemy.z;
		moveOnFloor(enemy, moveX, moveZ, blockers, ENEMY_RADIUS);
		enemy.moving = Math.hypot(enemy.x - oldX, enemy.z - oldZ) > 0.002;
	}

	function dropBoost(enemy) {
		if (player.kills % 5 !== 0) return;
		const { breach } = enemy;
		const outside = enemy.stage !== "hunt";
		state.drops.push({
			id: enemy.id,
			type: dropCycle[(player.kills / 5 - 1) % dropCycle.length],
			x: outside ? breach.x + breach.nx * 1.35 : enemy.x,
			y: outside ? (breach.y ?? 0) : (enemy.y ?? 0),
			z: outside ? breach.z + breach.nz * 1.35 : enemy.z,
			life: 25,
		});
	}

	function collectBoost(drop) {
		const boost = boosts[drop.type];
		const gun = weaponFor(player);
		if (boost.duration) state.buffs[drop.type] = boost.duration;
		if (drop.type === "ammo") {
			if (player.holstered) {
				const second = weaponFor(player.holstered);
				Object.assign(player.holstered, { reserve: second.maxReserve, ammo: second.magazine });
			}
			player.reserve = gun.maxReserve;
			player.ammo = gun.magazine;
			player.reloadLeft = 0;
		}
		if (drop.type === "repair") {
			for (const barrier of state.barriers.values())
				Object.assign(barrier, { boards: BOARDS, wear: 0 });
		}
		notice(boost.name);
		emit("boost", drop);
	}

	function shoot(gun) {
		if (!player.ammo || player.reloadLeft || player.cooldown > 0) return;
		player.ammo--;
		player.cooldown += gun.interval;
		const from = { x: player.x, y: eyeLevel(player), z: player.z };
		const cover = [
			...blockers,
			...breaches.flatMap((site) =>
				Array.from({ length: state.barriers.get(site.id).boards }, (_, index) =>
					boardBox(site, index),
				),
			),
		];
		const rays = [];
		let hit = false,
			killed = false;
		for (const { yaw, pitch } of shotAngles(player, gun, random)) {
			const direction = {
				x: Math.sin(yaw) * Math.cos(pitch),
				y: Math.sin(pitch),
				z: Math.cos(yaw) * Math.cos(pitch),
			};
			let distance = gun.range;
			for (const part of cover)
				distance = Math.min(distance, rayBox(from, direction, part, distance));
			let victim;
			for (const enemy of state.enemies) {
				if (enemy.hp <= 0) continue;
				const target = {
					x: enemy.x,
					z: enemy.z,
					width: 1.04,
					depth: 0.9,
					bottom: enemy.y,
					top: enemy.y + 2.28,
				};
				const result = rayBox(from, direction, target, distance);
				if (result < distance) {
					distance = result;
					victim = enemy;
				}
			}
			rays.push({
				x: from.x + direction.x * distance,
				y: from.y + direction.y * distance,
				z: from.z + direction.z * distance,
			});
			if (!victim) continue;
			hit = true;
			const head = from.y + direction.y * distance - victim.y > 1.63;
			victim.hp -= state.buffs.purge > 0 ? victim.hp : gun.damage * (head ? 1.6 : 1);
			if (victim.hp <= 0) {
				killed = true;
				player.kills++;
				award(head ? 100 : 80);
				dropBoost(victim);
			}
		}
		if (hit) award(10);
		emit("shot", { from, rays, gun, hit, killed });
		state.enemies = state.enemies.filter((enemy) => enemy.hp > 0);
	}

	function tick(input, dt = STEP) {
		if (!player.alive) return;
		time += dt;
		player.yaw = input.yaw;
		player.pitch = input.pitch;
		player.crouching = Boolean(input.crouching);
		player.scoped = Boolean(input.scoped && weaponFor(player).weaponClass === "SR");
		const sprinting = canSprint(player, input, true);
		const speed = player.crouching
			? 2.25
			: sprinting
				? STAMINA.speed * 0.44
				: player.scoped
					? 2.8
					: 4.45;
		const scale = (speed * dt) / Math.max(1, Math.hypot(input.dx, input.dz));
		const oldX = player.x,
			oldZ = player.z;
		moveOnFloor(player, input.dx * scale, input.dz * scale, blockers, PLAYER_RADIUS);
		// Allow the survivor to peel away from an enemy in contact.
		for (const enemy of state.enemies) {
			if (enemy.stage !== "hunt" || Math.abs((enemy.y ?? 0) - (player.y ?? 0)) > 1.15)
				continue;
			const gap = Math.hypot(enemy.x - player.x, enemy.z - player.z);
			if (gap < 0.7 && gap < Math.hypot(enemy.x - oldX, enemy.z - oldZ)) {
				player.x = oldX;
				player.z = oldZ;
				break;
			}
		}
		player.moving = Math.hypot(player.x - oldX, player.z - oldZ) > 0.001;
		updateStamina(player, sprinting && player.moving, dt);
		for (const name of Object.keys(state.buffs)) {
			state.buffs[name] -= dt;
			if (state.buffs[name] <= 0) delete state.buffs[name];
		}
		if (input.interact) interact();
		else if (input.repair) interact(true);
		const equipped = weaponFor(player);
		if (input.reload || (input.firing && !player.ammo)) startReload(player, equipped);
		advanceReload(player, equipped, dt);
		player.cooldown = Math.max(-dt, player.cooldown - dt);
		if (input.firing && !sprinting) shoot(equipped);
		if (state.phase === "break") {
			state.nextWave -= dt;
			if (state.nextWave <= 0) {
				state.phase = "wave";
				state.round = state.completed + 1;
				state.pending = 6 + (state.round - 1) * 3;
				nextSpawn = time;
				roundSpawned = 0;
				repairPoints = 0;
				emit("round", state.round);
			}
		}
		if (state.phase === "wave") {
			if (state.pending && state.enemies.length < MAX_ACTIVE && time >= nextSpawn) {
				spawnEnemy();
				nextSpawn = time + Math.max(0.4, 1.8 - state.round * 0.14);
			}
			if (state.enemies.length) navigation.rebuild(player, blockers);
			for (const enemy of state.enemies) {
				moveEnemy(enemy, dt);
				if (player.hp <= 0) {
					player.alive = false;
					state.phase = "finished";
					emit("defeat");
					return;
				}
			}
			if (!state.pending && !state.enemies.length) {
				state.completed = state.round;
				state.phase = "break";
				state.nextWave = 6;
				notice("Round " + state.round + " cleared");
			}
		}
		state.drops = state.drops.filter((drop) => {
			if (
				Math.hypot(drop.x - player.x, drop.z - player.z) < 1 &&
				Math.abs((drop.y ?? 0) - (player.y ?? 0)) < 1.3
			) {
				collectBoost(drop);
				return false;
			}
			drop.life -= dt;
			return drop.life > 0;
		});
		if (time - lastHurt > 5) player.hp = Math.min(100, player.hp + 14 * dt);
	}

	return { state, tick, offer, swap };
}
