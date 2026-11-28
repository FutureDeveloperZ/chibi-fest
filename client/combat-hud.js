import { terrainHeight } from "../shared/world.js";
import { WEAPONS, PICKUP_RADIUS } from "../shared/weapons.js";

export function createCombatHud(root, actions) {
	const find = (selector) => root.querySelector(selector);
	const sprint = find('[data-act="sprint"]'),
		stamina = find(".wv-stamina");
	const fire = find('[data-act="fire"]');
	const crouch = find('[data-act="crouch"]');
	const scope = find('[data-act="scope"]');
	const reload = find('[data-act="reload"]');
	const equip = find('[data-act="pickup"]');
	const prompt = find(".wv-pickup");
	const panel = find(".wv-weapon");
	const title = find('[data-role="weapon"]');
	const ammo = find('[data-role="ammo"]');
	const note = find('[data-role="reload-note"]');
	const crosshair = find(".wv-crosshair");
	const focus = find(".wv-focus-hint");

	let sprintPointer = null;
	sprint.addEventListener("pointerdown", (e) => {
		if (e.button !== 0) return;
		e.preventDefault();
		sprintPointer = e.pointerId;
		sprint.setPointerCapture(e.pointerId);
		actions.sprint?.(true);
	});
	const stopSprint = () => {
		sprintPointer = null;
		actions.sprint?.(false);
	};
	for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
		sprint.addEventListener(type, stopSprint);
	window.addEventListener("blur", stopSprint);
	let firePointer = null,
		previousPlayer = null,
		ammoPulse;
	function stopFire(event) {
		if (
			firePointer === null ||
			(event?.pointerId != null && event.pointerId !== firePointer)
		)
			return;
		firePointer = null;
		actions.fire?.(false);
		fire.removeAttribute("data-held");
	}
	fire.addEventListener("pointerdown", (event) => {
		if (event.button !== 0 || firePointer !== null) return;
		event.preventDefault();
		firePointer = event.pointerId;
		fire.setPointerCapture(event.pointerId);
		fire.dataset.held = "true";
		actions.fire?.(true);
	});
	for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
		fire.addEventListener(type, stopFire);
	window.addEventListener("blur", stopFire);
	document.addEventListener("visibilitychange", () => {
		if (document.hidden) stopFire();
	});
	return function update(state, me, mapOpen) {
		const deployed =
			me?.alive && !me.aboard && ["carrier", "battle"].includes(state.phase);
		const grounded = deployed && me.grounded;
		stamina.hidden = !deployed;
		stamina.querySelector("progress").value = me?.stamina ?? 100;
		stamina.querySelector("small").textContent = me?.exhausted
			? "Recovering"
			: me?.sprinting
				? "Sprinting"
				: "Shift to sprint";
		stamina.dataset.exhausted = String(Boolean(me?.exhausted));
		sprint.hidden = !grounded;
		sprint.disabled = Boolean(me?.exhausted || me?.crouching);
		if (!grounded || sprint.disabled) stopSprint();
		crouch.hidden = !grounded;
		crouch.textContent = me?.crouching ? "Stand" : "Crouch";
		crouch.setAttribute("aria-pressed", String(Boolean(me?.crouching)));
		const definition = WEAPONS[me?.weapon];
		const reloading = me?.reloadLeft > 0;
		if (
			me &&
			previousPlayer?.id === me.id &&
			(me.weapon !== previousPlayer.weapon ||
				me.reserve > previousPlayer.reserve ||
				me.ammo > previousPlayer.ammo)
		) {
			ammoPulse?.cancel();
			ammoPulse = ammo.animate([{ color: "#71e3ec" }, { color: "#ffffff" }], {
				duration: 300,
			});
		}
		previousPlayer = me;
		const firingAllowed = grounded && definition && !mapOpen;
		crosshair.hidden = !deployed || mapOpen;
		panel.hidden = !deployed;
		focus.hidden = true;
		fire.hidden = !firingAllowed;
		scope.hidden = !grounded || definition?.weaponClass !== "SR";
		if (!firingAllowed) stopFire();
		reload.hidden =
			!grounded ||
			!definition ||
			reloading ||
			!me.reserve ||
			me.ammo >= definition.magazine;
		let nearby = null,
			distance = Infinity;
		if (grounded && me.y <= terrainHeight(me.x, me.z) + 0.2)
			for (const item of state.loot ?? []) {
				const range = Math.hypot(me.x - item.x, me.z - item.z);
				if (range <= PICKUP_RADIUS && range < distance) {
					nearby = item;
					distance = range;
				}
			}
		if (grounded && me.y <= terrainHeight(me.x, me.z) + 0.2 && me.reserve < 180)
			for (const box of state.ammoBoxes ?? []) {
				const range = Math.hypot(me.x - box.x, me.z - box.z);
				if (range <= PICKUP_RADIUS && range <= distance) {
					nearby = box;
					distance = range;
				}
			}
		equip.hidden = !nearby;
		prompt.hidden = !nearby;
		if (nearby) {
			const verb = nearby.weapon ? (definition ? "Swap" : "Equip") : "Collect";
			equip.textContent = verb;
			prompt.querySelector("strong").textContent =
				verb +
				" " +
				(nearby.weapon
					? WEAPONS[nearby.weapon].name
					: "ammo +" + nearby.amount);
		}
		if (!deployed) return;
		title.textContent = definition?.name ?? "Unarmed";
		ammo.textContent = definition ? me.ammo + " / " + me.reserve : "";
		note.textContent = reloading
			? "Reloading " + me.reloadLeft.toFixed(1) + "s"
			: definition
				? me.ammo < definition.magazine && me.reserve
					? "Reload"
					: ""
				: "Find a weapon on the surface";
		panel.classList.toggle(
			"can-reload",
			Boolean(
				definition && !reloading && me.reserve && me.ammo < definition.magazine,
			),
		);
	};
}
