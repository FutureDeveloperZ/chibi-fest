export function startReload(player, weapon) {
	if (
		weapon &&
		player.alive &&
		player.reserve > 0 &&
		!player.reloadLeft &&
		player.ammo < weapon.magazine
	)
		player.reloadLeft = weapon.reloadTime;
}

export function advanceReload(player, weapon, dt) {
	if (!player.reloadLeft) return;
	player.reloadLeft = Math.max(0, player.reloadLeft - dt);
	if (!player.reloadLeft && weapon) {
		const rounds = Math.min(player.reserve, weapon.magazine - player.ammo);
		player.ammo += rounds;
		player.reserve -= rounds;
	}
}

export function shotAngles(player, weapon, random = Math.random) {
	const spread = player.scoped && weapon.weaponClass === "SR" ? 0 : (weapon.spread ?? 0);
	return Array.from({ length: weapon.pellets ?? 1 }, () => {
		const angle = random() * Math.PI * 2;
		const radius = Math.sqrt(random()) * spread * (player.crouching ? 0.75 : 1);
		return {
			yaw: player.yaw + Math.cos(angle) * radius,
			pitch: Math.max(-1.4, Math.min(1.4, player.pitch + Math.sin(angle) * radius)),
		};
	});
}
