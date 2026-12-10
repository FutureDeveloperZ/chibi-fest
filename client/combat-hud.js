import { WEAPONS } from "../shared/weapons.js";

export const combatHudMarkup = `
	<button class="wv-sprint" data-act="sprint" hidden>Sprint</button>
	<div class="wv-stamina" hidden><span>STAMINA</span><progress max="100" value="100" aria-label="Sprint stamina"></progress><small></small></div>
	<div class="wv-hp"><span data-role="hud-name"></span><b data-role="hp"></b><i><span></span></i></div>
	<div class="wv-scope" aria-hidden="true"></div>
	<div class="wv-crosshair" aria-hidden="true" hidden></div>
	<div class="wv-focus-hint" hidden>Click to capture the mouse · Esc releases it</div>
	<div class="wv-pickup" hidden><kbd>E</kbd><strong></strong></div>
	<div class="wv-weapon" hidden><strong data-role="weapon"></strong><b data-role="ammo"></b><span><kbd>R</kbd> <span data-role="reload-note"></span></span></div>
	<div id="touch-controls"><button data-act="pickup" hidden>Equip</button><button data-act="reload" hidden>Reload</button><button data-act="scope" hidden>Scope</button><button data-act="crouch" hidden>Crouch</button><button data-act="fire" hidden>Fire</button></div>`;

export function updateHealthHud(root, hp, label) {
	root.querySelector('[data-role="hud-name"]').textContent = label;
	root.querySelector('[data-role="hp"]').textContent = hp + " HP";
	root.querySelector(".wv-hp i span").style.width = hp + "%";
}

export function createCombatHud(root, actions, {
	interaction = () => null,
	weaponFor = (player) => WEAPONS[player?.weapon],
	deployedIn = (state) => ["carrier", "battle"].includes(state.phase),
} = {}) {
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
			me?.alive && !me.aboard && deployedIn(state);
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
		const definition = weaponFor(me);
		const reloading = me?.reloadLeft > 0;
		if (
			me &&
			previousPlayer?.id === me.id &&
			(me.weapon !== previousPlayer.weapon ||
				me.upgraded !== previousPlayer.upgraded ||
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
		const nearby = interaction(state, me, grounded);
		equip.hidden = !nearby;
		prompt.hidden = !nearby;
		if (nearby) {
			equip.textContent = nearby.verb;
			prompt.querySelector("strong").textContent = nearby.text;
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
