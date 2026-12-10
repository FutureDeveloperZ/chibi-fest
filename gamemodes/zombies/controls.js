import { settings } from "../../client/settings.js";

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function createSurvivalControls(
	canvas,
	interactionButton,
	{ isPlaying, canScope, onSwap, onPause, onLook, unlock },
) {
	const keys = new Set();
	const pointers = new Map();
	const fine = matchMedia("(pointer: fine)");
	let yaw = 0,
		pitch = 0,
		firing = false,
		scoping = false;
	let crouched = false,
		sprintHeld = false,
		interact = false,
		repairHeld = false,
		reload = false;
	let locked = false,
		freeAim = false,
		previousMouse = null;
	let left = 0,
		forward = 0;

	function clear() {
		keys.clear();
		pointers.clear();
		firing = scoping = sprintHeld = interact = repairHeld = reload = false;
		left = forward = 0;
		previousMouse = null;
	}
	function reset(startYaw) {
		clear();
		yaw = startYaw;
		pitch = 0;
		crouched = false;
	}
	function turn(dx, dy) {
		if (Math.abs(dx) > 180 || Math.abs(dy) > 180) return;
		const speed = 0.003 * settings.sensitivity * (scoping && canScope() ? 0.48 : 1);
		yaw -= dx * speed;
		pitch = clamp(pitch - dy * speed, -1.38, 1.38);
		onLook(dx, dy);
	}
	function capture() {
		if (!fine.matches || locked) return;
		freeAim = true;
		try {
			void canvas.requestPointerLock?.()?.catch(() => {});
		} catch {
			// The unlocked cursor also works when the page is embedded.
		}
	}
	function release() {
		clear();
		freeAim = false;
		if (document.pointerLockElement === canvas) document.exitPointerLock();
	}
	document.addEventListener("pointerlockchange", () => {
		const captured = document.pointerLockElement === canvas;
		const lost = locked && !captured;
		locked = captured;
		previousMouse = null;
		if (captured) freeAim = false;
		if (lost && isPlaying()) onPause();
	});
	window.addEventListener("blur", () => {
		if (isPlaying()) onPause();
	});
	document.addEventListener("visibilitychange", () => {
		if (document.hidden && isPlaying()) onPause();
	});
	window.addEventListener("keydown", (event) => {
		if (!isPlaying() || event.metaKey || event.altKey) return;
		unlock();
		keys.add(event.code);
		if (
			event.code.startsWith("Arrow") ||
			["KeyE", "KeyR", "KeyC", "Escape"].includes(event.code)
		)
			event.preventDefault();
		if (event.repeat) return;
		if (event.code === "KeyQ") onSwap();
		if (event.code === "KeyE") interact = true;
		if (event.code === "KeyR") reload = true;
		if (event.code === "KeyC") crouched = !crouched;
		if (event.code === "Escape") onPause();
	});
	window.addEventListener("keyup", (event) => keys.delete(event.code));

	canvas.addEventListener("contextmenu", (event) => event.preventDefault());
	canvas.addEventListener("mousedown", (event) => {
		if (!isPlaying() || !fine.matches || ![0, 2].includes(event.button)) return;
		if (!locked && !freeAim) {
			capture();
			return;
		}
		event.preventDefault();
		unlock();
		if (event.button === 0) firing = true;
		else scoping = canScope();
	});
	window.addEventListener("mouseup", (event) => {
		if (event.button === 0) firing = false;
		if (event.button === 2) scoping = false;
	});
	document.addEventListener("mousemove", (event) => {
		if (!isPlaying()) return;
		if (locked) turn(event.movementX, event.movementY);
		else if (freeAim) {
			if (previousMouse && !event.altKey)
				turn(event.clientX - previousMouse.x, event.clientY - previousMouse.y);
			previousMouse = { x: event.clientX, y: event.clientY };
		}
	});
	canvas.addEventListener("pointerleave", () => {
		previousMouse = null;
	});
	canvas.addEventListener("pointerdown", (event) => {
		if (!isPlaying() || event.pointerType !== "touch") return;
		const movement = event.clientX < canvas.clientWidth * 0.48;
		if (movement && [...pointers.values()].some((point) => point.movement)) return;
		canvas.setPointerCapture(event.pointerId);
		pointers.set(event.pointerId, { movement, x: event.clientX, y: event.clientY });
	});
	canvas.addEventListener("pointermove", (event) => {
		const point = pointers.get(event.pointerId);
		if (!point) return;
		if (point.movement) {
			left = clamp((event.clientX - point.x) / 44, -1, 1);
			forward = clamp((point.y - event.clientY) / 44, -1, 1);
		} else {
			turn(event.clientX - point.x, event.clientY - point.y);
			point.x = event.clientX;
			point.y = event.clientY;
		}
	});
	function stopTouch(event) {
		if (pointers.get(event.pointerId)?.movement) left = forward = 0;
		pointers.delete(event.pointerId);
	}
	for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
		canvas.addEventListener(type, stopTouch);

	interactionButton.addEventListener("pointerdown", (event) => {
		if (event.button !== 0 || !isPlaying()) return;
		interactionButton.setPointerCapture(event.pointerId);
		interact = repairHeld = true;
	});
	for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
		interactionButton.addEventListener(type, () => {
			repairHeld = false;
		});
	interactionButton.addEventListener("click", (event) => {
		if (event.detail === 0 && isPlaying()) interact = true;
	});
	function sample() {
		const sideways =
			Number(keys.has("KeyD") || keys.has("ArrowRight")) -
			Number(keys.has("KeyA") || keys.has("ArrowLeft")) +
			left;
		const ahead =
			Number(keys.has("KeyW") || keys.has("ArrowUp")) -
			Number(keys.has("KeyS") || keys.has("ArrowDown")) +
			forward;
		const input = {
			dx: Math.sin(yaw) * ahead - Math.cos(yaw) * sideways,
			dz: Math.cos(yaw) * ahead + Math.sin(yaw) * sideways,
			yaw,
			pitch,
			firing,
			scoped: scoping && canScope(),
			crouching: crouched || keys.has("ControlLeft") || keys.has("ControlRight"),
			sprinting: sprintHeld || keys.has("ShiftLeft") || keys.has("ShiftRight"),
			interact,
			repair: repairHeld || keys.has("KeyE"),
			reload,
		};
		interact = reload = false;
		return input;
	}

	return {
		reset,
		release,
		capture,
		sample,
		look: () => ({ yaw, pitch }),
		fire: (value) => {
			firing = value;
		},
		sprint: (value) => {
			sprintHeld = value;
		},
		crouch: () => {
			crouched = !crouched;
		},
		scope: () => {
			scoping = !scoping;
		},
		reload: () => {
			reload = true;
		},
	};
}
