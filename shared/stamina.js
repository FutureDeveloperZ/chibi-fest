export const STAMINA = {
	max: 100,
	drain: 22,
	regen: 16,
	restDelay: 1.25,
	restart: 25,
	speed: 16,
};
export function canSprint(p, input, grounded) {
	return Boolean(
		p.alive &&
			grounded &&
			input.sprinting &&
			!p.crouching &&
			!input.scoped &&
			!input.firing &&
			!p.reloadLeft &&
			!p.exhausted &&
			p.stamina > 0 &&
			Math.hypot(input.dx, input.dz) > 0.05,
	);
}
export function updateStamina(p, sprinting, dt) {
	p.sprinting = sprinting;
	if (sprinting) {
		p.stamina = Math.max(0, p.stamina - STAMINA.drain * dt);
		p.staminaRest = STAMINA.restDelay;
		if (p.stamina === 0) {
			p.exhausted = true;
			p.sprinting = false;
		}
	} else {
		p.staminaRest = Math.max(0, p.staminaRest - dt);
		if (p.staminaRest === 0)
			p.stamina = Math.min(STAMINA.max, p.stamina + STAMINA.regen * dt);
		if (p.stamina >= STAMINA.restart) p.exhausted = false;
	}
}
