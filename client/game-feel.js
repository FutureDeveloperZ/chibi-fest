// Presentation only: never changes authoritative aim, movement or simulation time.
const KICK = { AR: 0.5, SMG: 0.32, MG: 0.43, SG: 1, SR: 1.15, RL: 1.3 };
export function createGameFeel() {
	let time = 0,
		trauma = 0,
		kick = 0,
		bob = 0,
		stride = 0,
		landing = 0,
		equip = 0;
	let swayX = 0,
		swayY = 0;
	const result = {
		bob: 0,
		roll: 0,
		shakeX: 0,
		shakeY: 0,
		kick: 0,
		swayX: 0,
		swayY: 0,
		lower: 0,
		reloadRoll: 0,
		fov: 0,
	};
	return {
		shot(kind) {
			kick = Math.min(1.6, kick + (KICK[kind] ?? 0.5));
		},
		impact(amount) {
			trauma = Math.min(0.85, trauma + amount);
		},
		land() {
			landing = 1;
			trauma = Math.min(0.85, trauma + 0.16);
		},
		equip() {
			equip = 1;
		},
		look(dx, dy) {
			swayX = Math.max(-1, Math.min(1, swayX + dx * 0.02));
			swayY = Math.max(-1, Math.min(1, swayY + dy * 0.02));
		},
		reset() {
			time = trauma = kick = bob = stride = landing = equip = swayX = swayY = 0;
		},
		update(dt, { moving, grounded, scoped, reload, reduced }) {
			time += dt;
			trauma = Math.max(0, trauma - dt * 1.9);
			kick *= Math.exp(-dt * 17);
			equip *= Math.exp(-dt * 10);
			landing *= Math.exp(-dt * 13);
			swayX *= Math.exp(-dt * 12);
			swayY *= Math.exp(-dt * 12);
			bob += ((moving && grounded ? 1 : 0) - bob) * (1 - Math.exp(-dt * 10));
			stride += dt * 11;
			const motion = reduced ? 0 : scoped ? 0.12 : 1;
			const shake = trauma * trauma * motion;
			result.bob =
				(Math.sin(stride * 2) * 0.015 * bob - landing * 0.085) * motion;
			result.roll = Math.sin(time * 43 + 1.7) * shake * 0.014;
			result.shakeX = Math.sin(time * 53) * shake * 0.035;
			result.shakeY = Math.sin(time * 61 + 2) * shake * 0.025;
			result.kick = kick * (reduced ? 0.35 : 1);
			result.swayX = (swayX * 0.025 + Math.sin(stride) * bob * 0.008) * motion;
			result.swayY = swayY * 0.018 * motion;
			result.lower = equip * 0.24 + reload * 0.19;
			result.reloadRoll = reload * -0.38;
			result.fov = (bob * 1.3 + trauma * 1.8) * motion;
			return result;
		},
	};
}
