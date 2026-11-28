import { renderEnvironment } from "./editor/environment-render.js";
import { createGameFeel } from "./game-feel.js";
import { settings } from "./settings.js";
import { createRockets } from "./rockets.js";
import { battleAudio } from "./battle-audio.js";
import { coverDistance, terrainHeight, eyeHeight } from "../shared/world.js";
import * as THREE from "three";
import { createCarrier, createWorld } from "./world.js";
import { WEAPONS } from "../shared/weapons.js";
import { loadGun } from "./guns.js";
import { loadCharacter } from "./models.js";

export function createField(canvas, actions) {
	const renderer = new THREE.WebGLRenderer({
		canvas,
		antialias: true,
		powerPreference: "high-performance",
	});
	renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = THREE.PCFShadowMap;
	renderer.shadowMap.autoUpdate = false;
	renderer.shadowMap.needsUpdate = true;
	const scene = new THREE.Scene();
	const fieldWorld = createWorld(scene);
	fieldWorld.userData.assetsReady.then(() => {
		renderer.shadowMap.needsUpdate = true;
	});
	const rocketEffects = createRockets(scene);
	const feel = createGameFeel();
	const feedback = document.createElement("div");
	feedback.className = "wv-impact-feedback";
	feedback.setAttribute("aria-hidden", "true");
	canvas.parentElement.append(feedback);
	const hitmarker = document.createElement("div");
	hitmarker.className = "wv-hitmarker";
	hitmarker.setAttribute("aria-hidden", "true");
	canvas.parentElement.append(hitmarker);
	let damageAnimation, hitAnimation;
	const mouseCapture = document.createElement("button");
	mouseCapture.className = "wv-capture-prompt";
	mouseCapture.textContent = "Click to aim · Esc releases the mouse";
	mouseCapture.hidden = true;
	canvas.parentElement.append(mouseCapture);
	const mouseDevice = matchMedia("(pointer: fine)");
	let capturing = false;
	let freeAim = false;
	function useFreeAim() {
		freeAim = true;
		previousMouse = null;
		mouseCapture.classList.add("wv-capture-fallback");
		mouseCapture.textContent =
			"Free cursor aiming · hold Alt to recenter · Retry capture";
	}
	async function captureMouse() {
		if (capturing || paused || !match || match.phase === "finished") return;
		capturing = true;
		try {
			if (!canvas.requestPointerLock)
				throw Error("Mouse capture is unavailable in this browser.");
			await canvas.requestPointerLock();
		} catch {
			useFreeAim();
		} finally {
			capturing = false;
		}
	}
	mouseCapture.addEventListener("click", captureMouse);
	function pulse(node, previous, duration) {
		previous?.cancel();
		return node.animate([{ opacity: 1 }, { opacity: 0 }], { duration });
	}
	const seenImpacts = new Set();
	const carrier = createCarrier();
	scene.add(carrier);
	const camera = new THREE.PerspectiveCamera(76, 1, 0.045, 1600);
	camera.rotation.order = "YXZ";
	scene.add(camera);
	const position = new THREE.Vector3();
	const muzzle = new THREE.Vector3();
	const shotEnd = new THREE.Vector3();
	function drawTracer(actor, from) {
		const positions = actor.shot.geometry.getAttribute("position");
		for (const [i, end] of actor.shotEnds.entries()) {
			const direction = shotEnd.subVectors(end, from);
			const planar = Math.hypot(direction.x, direction.z);
			if (planar > 0.0001) {
				const limit = coverDistance(
					from,
					direction.x / planar,
					direction.z / planar,
					direction.y / planar,
					planar,
				);
				direction.multiplyScalar(limit / planar);
			}
			direction.add(from);
			positions.setXYZ(i * 2, from.x, from.y, from.z);
			positions.setXYZ(i * 2 + 1, direction.x, direction.y, direction.z);
		}
		positions.needsUpdate = true;
		actor.shot.geometry.setDrawRange(0, actor.shotEnds.length * 2);
	}
	const sparkGeometry = new THREE.BufferGeometry().setFromPoints(
		Array.from(
			{ length: 9 },
			() =>
				new THREE.Vector3(
					(Math.random() - 0.5) * 0.23,
					(Math.random() - 0.5) * 0.23,
					-Math.random() * 0.38,
				),
		),
	);
	const sparkMaterial = new THREE.PointsMaterial({
		color: 0xffb74f,
		size: 0.105,
		transparent: true,
		opacity: 0.92,
		blending: THREE.AdditiveBlending,
		depthWrite: false,
	});
	function showMuzzle(actor, gun) {
		gun.barrel.getWorldPosition(muzzle);
		drawTracer(actor, muzzle);
		actor.sparks.position.copy(muzzle);
		gun.barrel.getWorldQuaternion(actor.sparks.quaternion);
		actor.sparks.visible = actor.flashing > 0.075;
	}

	const loot = new Map();
	const ammoMeshes = new Map();
	const ammoGeometry = new THREE.BoxGeometry(0.92, 0.46, 0.64);
	const ammoMaterial = new THREE.MeshStandardMaterial({
		color: 0xa8a953,
		roughness: 0.7,
	});
	function updateAmmo(boxes, observer) {
		const active = new Set();
		for (const box of boxes) {
			if (observer && Math.hypot(box.x - observer.x, box.z - observer.z) > 100)
				continue;
			active.add(box.id);
			if (ammoMeshes.has(box.id)) continue;
			const mesh = new THREE.Mesh(ammoGeometry, ammoMaterial);
			mesh.position.set(box.x, terrainHeight(box.x, box.z) + 0.24, box.z);
			scene.add(mesh);
			ammoMeshes.set(box.id, mesh);
		}
		for (const [id, mesh] of ammoMeshes)
			if (!active.has(id)) {
				mesh.removeFromParent();
				ammoMeshes.delete(id);
			}
	}
	function gunSlot(parent, x, y, z, scale, onReady) {
		const mount = new THREE.Group();
		mount.position.set(x, y, z);
		mount.scale.setScalar(scale);
		parent.add(mount);
		const barrel = new THREE.Object3D();
		barrel.position.z = -0.5;
		mount.add(barrel);
		let equipped, model;
		function equip(key) {
			if (key === equipped) return;
			equipped = key;
			model?.dispose();
			model = null;
			if (key)
				loadGun(WEAPONS[key].sourceId)
					.then((gun) => {
						if (equipped !== key || !mount.parent) return gun.dispose();
						model = gun;
						mount.add(gun.object);
						onReady?.();
					})
					.catch((e) => actions.error(e.message));
		}
		return {
			mount,
			barrel,
			get loaded() {
				return Boolean(model);
			},
			equip,
			dispose() {
				equip(null);
				mount.removeFromParent();
			},
		};
	}
	const hands = gunSlot(camera, 0.19, -0.23, -0.47, 0.73, () => feel.equip());
	const beacon = new THREE.MeshBasicMaterial({
		color: 0x71e3ec,
		transparent: true,
		opacity: 0.72,
	});
	const marker = new THREE.RingGeometry(0.64, 0.7, 24);
	function updateLoot(entries, observer) {
		const present = new Set();
		for (const item of entries) {
			if (observer && Math.hypot(observer.x - item.x, observer.z - item.z) > 46)
				continue;
			present.add(item.id);
			let slot = loot.get(item.id);
			if (!slot) {
				slot = gunSlot(scene, item.x, 0.16, item.z, 1.55);
				slot.mount.rotation.y = item.id * 2.4;
				loot.set(item.id, slot);
				const base = new THREE.Mesh(marker, beacon);
				base.rotation.x = -Math.PI / 2;
				base.position.y = -0.09;
				slot.mount.add(base);
			}
			slot.mount.position.set(
				item.x,
				terrainHeight(item.x, item.z) + 0.16,
				item.z,
			);
			slot.equip(item.weapon);
		}
		for (const [key, slot] of loot)
			if (!present.has(key)) {
				slot.dispose();
				loot.delete(key);
			}
	}
	const players = new Map(),
		keys = new Set(),
		touches = new Map();
	const ringGeometry = new THREE.RingGeometry(0.82, 0.96, 32);
	const ringMat = (color) =>
		new THREE.MeshBasicMaterial({
			color,
			depthWrite: false,
			transparent: true,
			opacity: 0.92,
		});
	const ownRing = ringMat(0x13dfff),
		otherRing = ringMat(0xf47953);
	const canopyGeometry = new THREE.SphereGeometry(
		1.8,
		12,
		6,
		0,
		Math.PI * 2,
		0,
		0.48 * Math.PI,
	);
	const canopyMat = new THREE.MeshStandardMaterial({
		color: 0xc3bc8f,
		side: THREE.DoubleSide,
	});
	const cordGeometry = new THREE.BufferGeometry().setFromPoints(
		[0, Math.PI / 2, Math.PI, 1.5 * Math.PI].flatMap((a) => [
			new THREE.Vector3(Math.sin(a) * 1.77, 3.25, Math.cos(a) * 1.77),
			new THREE.Vector3(0, 1.6, 0),
		]),
	);
	const cordsMat = new THREE.LineBasicMaterial({ color: 0x47484b });
	const zone = new THREE.Mesh(
		new THREE.CylinderGeometry(1, 1, 7, 128, 1, true),
		new THREE.MeshBasicMaterial({
			color: 0x328ddd,
			transparent: true,
			opacity: 0.24,
			side: THREE.DoubleSide,
			depthWrite: false,
		}),
	);
	const zoneFloor = new THREE.LineLoop(
		new THREE.BufferGeometry().setFromPoints(
			Array.from(
				{ length: 160 },
				(_, i) =>
					new THREE.Vector3(
						Math.cos((i * Math.PI) / 80),
						0,
						Math.sin((i * Math.PI) / 80),
					),
			),
		),
		new THREE.LineBasicMaterial({ color: 0x73e8ff }),
	);
	scene.add(zone, zoneFloor);
	const shotMat = new THREE.LineBasicMaterial({ color: 0xffe98b });
	let match,
		id,
		frame = 0,
		last = 0,
		lastInput = 0,
		yaw = 0,
		firing = false;
	const touchVector = { x: 0, y: 0 };
	let nextStep = 0;
	let width = 0,
		height = 0,
		pitch = 0,
		paused = false,
		previousMouse = null;
	function addPlayer(p) {
		const group = new THREE.Group();
		const ring = new THREE.Mesh(
			ringGeometry,
			p.id === id ? ownRing : otherRing,
		);
		ring.rotation.x = -Math.PI / 2;
		ring.position.y = 0.035;
		const chute = new THREE.Group();
		const cap = new THREE.Mesh(canopyGeometry, canopyMat);
		cap.position.y = 3.2;
		cap.scale.y = 0.48;
		chute.add(cap, new THREE.LineSegments(cordGeometry, cordsMat));
		group.add(ring, chute);
		const shotGeometry = new THREE.BufferGeometry();
		shotGeometry.setAttribute(
			"position",
			new THREE.BufferAttribute(new Float32Array(48), 3),
		);
		const shot = new THREE.LineSegments(shotGeometry, shotMat);
		shot.frustumCulled = false;
		const sparks = new THREE.Points(sparkGeometry, sparkMaterial);
		sparks.visible = false;
		shot.visible = false;
		scene.add(group, shot, sparks);
		group.position.set(p.x, p.y, p.z);
		const actor = {
			modelId: p.modelId,
			group,
			chute,
			shot,
			sparks,
			shotEnds: [],
			count: p.shots,
			flashing: 0,
			data: p,
			moving: false,
		};
		actor.gun = gunSlot(group, 0.32, 1.12, 0.46, 1);
		actor.gun.mount.rotation.y = Math.PI;
		players.set(p.id, actor);
		if (p.id !== id)
			loadCharacter(p.modelId, { unarmed: true })
				.then((model) => {
					if (players.get(p.id) !== actor) return model.dispose();
					actor.model = model;
					group.add(model.object);
					if (model.weaponSocket) {
						model.weaponSocket.add(actor.gun.mount);
						actor.gun.mount.position.set(0, 0, 0);
						actor.gun.mount.rotation.set(0, 0, 0);
					}
				})
				.catch((e) => {
					if (players.get(p.id) === actor) actions.error(e.message);
				});
		return actor;
	}
	function removePlayer(key, actor) {
		players.delete(key);
		actor.gun.dispose();
		scene.remove(actor.group, actor.shot, actor.sparks);
		actor.shot.geometry.dispose();
		actor.model?.dispose();
	}
	let sprintHeld = false;
	let scoped = false,
		crouched = false,
		cameraEye = 1.55;
	function setScope(active) {
		scoped = Boolean(
			active &&
				match?.phase !== "finished" &&
				!paused &&
				players.get(id)?.data.alive &&
				WEAPONS[players.get(id)?.data.weapon]?.weaponClass === "SR",
		);
		canvas.parentElement.classList.toggle("wv-scoped", scoped);
	}
	canvas.addEventListener("contextmenu", (event) => event.preventDefault());
	function clearInputs() {
		sprintHeld = false;
		setScope(false);
		crouched = false;
		previousMouse = null;
		keys.clear();
		touches.clear();
		firing = false;
		touchVector.x = touchVector.y = 0;
		if (match) actions.input({ dx: 0, dz: 0, yaw, pitch, firing: false });
	}
	const moveKeys = [
		"KeyW",
		"KeyA",
		"KeyS",
		"KeyD",
		"ArrowUp",
		"ArrowLeft",
		"ArrowDown",
		"ArrowRight",
		"ControlLeft",
		"ControlRight",
		"ShiftLeft",
		"ShiftRight",
	];
	window.addEventListener("keydown", (e) => {
		if (
			!match ||
			paused ||
			match.phase === "finished" ||
			document.querySelector("dialog[open]")
		)
			return;
		if (moveKeys.includes(e.code)) {
			keys.add(e.code);
			e.preventDefault();
		}
		if (e.repeat) return;
		if (e.code === "Space") {
			actions.drop();
			e.preventDefault();
		}
		if (e.code === "KeyE") {
			actions.pickup();
			e.preventDefault();
		}
		if (e.code === "KeyR") {
			actions.reload();
			e.preventDefault();
		}
		if (e.code === "KeyC") {
			crouched = !crouched;
			e.preventDefault();
		}
	});
	window.addEventListener("keyup", (e) => keys.delete(e.code));
	window.addEventListener("blur", clearInputs);
	document.addEventListener("visibilitychange", () => {
		if (document.hidden) clearInputs();
	});
	function turn(dx, dy) {
		if (Math.abs(dx) > 180 || Math.abs(dy) > 180) return;
		const speed = 0.003 * settings.sensitivity * (scoped ? 0.42 : 1);
		feel.look(dx, dy);
		yaw -= dx * speed;
		pitch = THREE.MathUtils.clamp(pitch - dy * speed, -1.38, 1.38);
	}
	canvas.style.touchAction = "none";
	// Pointer events emit pointerdown only for the first held mouse button.
	// Mouse events keep right-button scope and left-button fire independent.
	canvas.addEventListener("mousedown", (e) => {
		if (
			!match ||
			paused ||
			match.phase === "finished" ||
			![0, 2].includes(e.button)
		)
			return;
		e.preventDefault();
		if (document.pointerLockElement !== canvas && !freeAim) {
			void captureMouse();
			return;
		}
		if (e.button === 2) setScope(true);
		else firing = true;
	});
	window.addEventListener("mouseup", (e) => {
		if (e.button === 0) firing = false;
		if (e.button === 2) setScope(false);
	});
	canvas.addEventListener("pointerdown", (e) => {
		if (
			e.pointerType !== "touch" ||
			!match ||
			paused ||
			match.phase === "finished"
		)
			return;
		canvas.setPointerCapture(e.pointerId);
		touches.set(e.pointerId, {
			move: e.clientX < canvas.clientWidth * 0.48,
			x: e.clientX,
			y: e.clientY,
		});
	});
	canvas.addEventListener("pointerleave", (e) => {
		if (e.pointerType !== "touch" && document.pointerLockElement !== canvas) {
			previousMouse = null;
			firing = false;
		}
	});
	canvas.addEventListener("pointermove", (e) => {
		if (paused || !match || match.phase === "finished") return;
		if (e.pointerType !== "touch") {
			if (document.pointerLockElement === canvas)
				turn(e.movementX, e.movementY);
			else if (freeAim && previousMouse && !e.altKey)
				turn(e.clientX - previousMouse.x, e.clientY - previousMouse.y);

			previousMouse = { x: e.clientX, y: e.clientY };
			return;
		}
		const t = touches.get(e.pointerId);
		if (!t || paused) return;
		if (t.move) {
			touchVector.x = THREE.MathUtils.clamp((e.clientX - t.x) / 44, -1, 1);
			touchVector.y = THREE.MathUtils.clamp((e.clientY - t.y) / 44, -1, 1);
		} else {
			turn(e.clientX - t.x, e.clientY - t.y);
			t.x = e.clientX;
			t.y = e.clientY;
		}
	});
	function endPointer(e) {
		if (e.pointerType !== "touch") return;
		if (touches.get(e.pointerId)?.move) touchVector.x = touchVector.y = 0;
		touches.delete(e.pointerId);
	}
	window.addEventListener("pointerup", endPointer);
	canvas.addEventListener("pointercancel", endPointer);
	document.addEventListener("pointerlockerror", useFreeAim);
	document.addEventListener("pointerlockchange", () => {
		if (document.pointerLockElement === canvas) {
			freeAim = false;
			mouseCapture.classList.remove("wv-capture-fallback");
			mouseCapture.textContent = "Click to aim · Esc releases the mouse";
		}
		previousMouse = null;
		if (!document.pointerLockElement) clearInputs();
	});
	function draw(now) {
		const dt = Math.min(0.1, (now - last) / 1000);
		last = now;
		rocketEffects.draw(dt);
		mouseCapture.hidden =
			!mouseDevice.matches ||
			paused ||
			!match ||
			match.phase === "finished" ||
			document.pointerLockElement === canvas ||
			Boolean(document.querySelector("dialog[open]"));
		const self = players.get(id);
		const tracked = self?.data.alive
			? self
			: ([...players.values()].find((a) => a.data.alive) ?? self);
		if (!tracked) {
			frame = requestAnimationFrame(draw);
			return;
		}
		for (const a of players.values()) {
			const p = a.data;
			position.set(p.x, p.y, p.z);
			a.group.position.lerp(position, 1 - Math.exp(-dt * 17));
			a.group.visible = a !== tracked && !p.aboard && (p.alive || p.hp === 0);
			a.chute.visible = p.alive && !p.grounded && !p.aboard;
			if (a.model) {
				let action = a.moving ? "run" : "idle";
				if (a.flashing > 0) action = "shot";
				if (p.crouching) {
					action =
						a.moving && a.model.hasAnimation("crouchRun")
							? "crouchRun"
							: "crouch";
					if (a.flashing > 0 && a.model.hasAnimation("crouchShot"))
						action = "crouchShot";
				}
				if (!p.alive) action = "death";
				a.model.play(action);
				a.group.rotation.y = p.yaw;
				a.model.object.scale.y = THREE.MathUtils.damp(
					a.model.object.scale.y,
					p.crouching && !a.model.hasAnimation("crouch") ? 0.62 : 1,
					14,
					dt,
				);
				a.model.update(dt * (p.sprinting ? 1.3 : 1));
			}
			if (a.model?.weaponSocket) a.gun.mount.position.z = a.flashing * 0.38;
			a.flashing = Math.max(0, a.flashing - dt);
			a.shot.visible = a.flashing > 0.04;
			a.gun.equip(p.weapon);
			a.sparks.visible = false;
			if (a.shot.visible && a !== tracked) {
				if (a.gun.loaded) showMuzzle(a, a.gun);
				else drawTracer(a, a.shotFrom);
			}
		}
		carrier.visible = match.phase === "carrier";
		if (carrier.visible)
			carrier.position.lerp(
				position.set(match.carrier.x, match.carrier.y, match.carrier.z),
				1 - Math.exp(-dt * 18),
			);
		carrier.rotation.y = Math.PI / 2 - match.carrier.yaw;
		const aboard = tracked.data.aboard && carrier.visible;
		scene.fog.density = THREE.MathUtils.damp(
			scene.fog.density,
			aboard || !tracked.data.grounded ? 0.0035 : 0.009,
			3,
			dt,
		);
		camera.position.copy(aboard ? carrier.position : tracked.group.position);
		if (aboard) {
			camera.position.x += Math.sin(match.carrier.yaw) * 7.5;
			camera.position.z += Math.cos(match.carrier.yaw) * 7.5;
		}
		const localCrouch =
			tracked === self &&
			tracked.data.grounded &&
			(crouched || keys.has("ControlLeft") || keys.has("ControlRight"));
		cameraEye = THREE.MathUtils.damp(
			cameraEye,
			eyeHeight({
				...tracked.data,
				crouching: tracked === self ? localCrouch : tracked.data.crouching,
			}),
			14,
			dt,
		);
		camera.position.y += aboard ? 2.55 : cameraEye;
		camera.rotation.y = Math.PI + (tracked === self ? yaw : tracked.data.yaw);
		camera.rotation.x = tracked === self ? pitch : tracked.data.pitch || 0;
		camera.rotation.z = 0;
		const definition = WEAPONS[tracked.data.weapon];
		const reloadProgress =
			tracked.data.reloadLeft > 0 && definition
				? 1 - tracked.data.reloadLeft / definition.reloadTime
				: 0;
		const reloadMotion =
			tracked.data.reloadLeft > 0
				? Math.sin(Math.PI * Math.min(1, (reloadProgress + 0.08) / 0.95))
				: 0;
		const motion = feel.update(dt, {
			moving: !paused && !aboard && tracked.moving,
			grounded: tracked.data.grounded,
			scoped,
			reload: reloadMotion,
			reduced: settings.reducedMotion,
		});
		if (!aboard && tracked.data.alive) {
			camera.position.x += motion.shakeX;
			camera.position.y += motion.bob + motion.shakeY;
			camera.rotation.z = motion.roll;
		}
		hands.equip(aboard || !tracked.data.grounded ? null : tracked.data.weapon);
		hands.mount.position.set(
			0.19 + motion.swayX,
			-0.23 - motion.lower - motion.swayY + motion.bob * 0.35,
			-0.47 + motion.kick * 0.055,
		);
		hands.mount.rotation.set(
			motion.kick * 0.055,
			-motion.swayX * 0.7,
			motion.reloadRoll,
		);
		camera.updateMatrixWorld(true);
		if (tracked.shot.visible && hands.loaded) showMuzzle(tracked, hands);
		battleAudio.carrier(aboard);
		if (
			self?.data.alive &&
			self.data.grounded &&
			self.moving &&
			now >= nextStep
		) {
			battleAudio.step();
			nextStep = now + (self.data.sprinting ? 195 : 285);
		}

		const w = canvas.clientWidth,
			h = canvas.clientHeight;
		if (w && h) {
			if (w !== width || h !== height) {
				width = w;
				height = h;
				renderer.setSize(w, h, false);
				camera.aspect = w / h;
				camera.updateProjectionMatrix();
			}
			const targetFov = scoped
				? 28
				: 76 +
					motion.fov +
					(self?.data.sprinting && !settings.reducedMotion ? 5 : 0);
			const fov = THREE.MathUtils.damp(camera.fov, targetFov, 20, dt);
			if (camera.fov !== fov) {
				camera.fov = fov;
				camera.updateProjectionMatrix();
			}
			hands.mount.visible = !scoped;
			renderEnvironment(renderer, scene, camera);
		}
		if (
			!paused &&
			self?.data.alive &&
			!self.data.aboard &&
			match.phase !== "finished" &&
			now - lastInput >= 60
		) {
			const right =
				Number(keys.has("KeyD") || keys.has("ArrowRight")) -
				Number(keys.has("KeyA") || keys.has("ArrowLeft")) +
				touchVector.x;
			const forward =
				Number(keys.has("KeyW") || keys.has("ArrowUp")) -
				Number(keys.has("KeyS") || keys.has("ArrowDown")) -
				touchVector.y;
			actions.input({
				dx: Math.sin(yaw) * forward - Math.cos(yaw) * right,
				dz: Math.cos(yaw) * forward + Math.sin(yaw) * right,
				yaw,
				pitch,
				firing,
				scoped,
				sprinting:
					sprintHeld || keys.has("ShiftLeft") || keys.has("ShiftRight"),
				crouching:
					crouched || keys.has("ControlLeft") || keys.has("ControlRight"),
			});
			lastInput = now;
		}
		frame = requestAnimationFrame(draw);
	}
	function update(state, playerId) {
		id = playerId;
		updateAmmo(
			state.phase === "lobby" ? [] : (state.ammoBoxes ?? []),
			state.players.find((p) => p.id === id),
		);
		if (
			scoped &&
			(!state.players.find((p) => p.id === id)?.alive ||
				WEAPONS[state.players.find((p) => p.id === id)?.weapon]?.weaponClass !==
					"SR")
		)
			setScope(false);
		rocketEffects.update(state);
		if (
			(state.phase === "finished" || state.phase === "lobby") &&
			document.pointerLockElement === canvas
		)
			document.exitPointerLock();
		if (state.phase === "lobby") {
			if (match) {
				clearInputs();
				cancelAnimationFrame(frame);
			}
			match = null;
			mouseCapture.hidden = true;
			feel.reset();
			seenImpacts.clear();
			damageAnimation?.cancel();
			hitAnimation?.cancel();
			for (const [key, a] of players) removePlayer(key, a);
			hands.equip(null);
			battleAudio.carrier(false);
			updateLoot([]);
			return;
		}
		const starting = !match;
		match = state;
		const me = state.players.find((p) => p.id === id);
		if (me?.alive)
			for (const impact of state.impacts ?? []) {
				if (seenImpacts.has(impact.id)) continue;
				seenImpacts.add(impact.id);
				const distance = Math.hypot(
					me.x - impact.x,
					me.y - impact.y,
					me.z - impact.z,
				);
				if (distance < 24) feel.impact((1 - distance / 24) * 0.65);
			}
		if (seenImpacts.size > 512) seenImpacts.clear();
		updateLoot(
			state.loot ?? [],
			me?.alive ? me : state.players.find((p) => p.alive),
		);
		const observer = me?.alive
			? me
			: (state.players.find((p) => p.alive) ?? me);
		const nearby = state.players
			.filter(
				(p) =>
					p.id !== id &&
					(!p.aboard || p.id === observer?.id) &&
					observer &&
					Math.hypot(p.x - observer.x, p.z - observer.z) < 125,
			)
			.sort(
				(a, b) =>
					Math.hypot(a.x - observer.x, a.z - observer.z) -
					Math.hypot(b.x - observer.x, b.z - observer.z),
			)
			.slice(0, 32);
		const visiblePlayers = me ? [me, ...nearby] : nearby;
		const visibleIds = new Set(visiblePlayers.map((p) => p.id));
		for (const [key, a] of players)
			if (
				!visibleIds.has(key) ||
				!state.players.some((p) => p.id === key && p.modelId === a.modelId)
			)
				removePlayer(key, a);
		for (const p of visiblePlayers) {
			if (!p.modelId) continue;
			const a = players.get(p.id) ?? addPlayer(p);
			a.moving =
				!p.aboard && Math.hypot(p.x - a.data.x, p.z - a.data.z) > 0.035;
			if (p.shots > a.count) {
				a.flashing = 0.14;
				if (p.id === id && p.alive)
					feel.shot(WEAPONS[p.shotWeapon]?.weaponClass);
				a.count = p.shots;
				a.shotFrom = new THREE.Vector3(p.x, p.y + eyeHeight(p), p.z);
				a.shotEnds = (p.shotRays ?? []).map(({ yaw, pitch, length }) =>
					new THREE.Vector3(
						Math.sin(yaw) * Math.cos(pitch),
						Math.sin(pitch),
						Math.cos(yaw) * Math.cos(pitch),
					)
						.multiplyScalar(length)
						.add(a.shotFrom),
				);
				battleAudio.shot(
					WEAPONS[p.shotWeapon]?.weaponClass,
					p.id === id ? 0 : camera.position.distanceTo(a.shotFrom),
				);
			}
			if (p.id === id && !starting) {
				if (p.hp < a.data.hp) {
					feel.impact(Math.min(0.65, 0.22 + (a.data.hp - p.hp) * 0.008));
					damageAnimation = pulse(
						feedback,
						damageAnimation,
						settings.reducedMotion ? 160 : 340,
					);
				}
				if ((p.hits ?? 0) > (a.data.hits ?? 0)) {
					hitmarker.classList.toggle("is-kill", p.kills > a.data.kills);
					hitAnimation = pulse(
						hitmarker,
						hitAnimation,
						p.kills > a.data.kills ? 400 : 180,
					);
				}
				if (p.weapon !== a.data.weapon && p.weapon) feel.equip();
				if (p.grounded && !a.data.grounded && !a.data.aboard) {
					feel.land();
					battleAudio.step();
				}
			}
			a.data = p;
		}
		zone.position.set(state.zone.x, 3.5, state.zone.z);
		zone.scale.set(state.zone.radius, 1, state.zone.radius);
		zoneFloor.position.set(state.zone.x, 0.06, state.zone.z);
		zoneFloor.scale.set(state.zone.radius, 1, state.zone.radius);
		if (starting) {
			carrier.position.set(state.carrier.x, state.carrier.y, state.carrier.z);
			yaw = state.carrier.yaw;
			pitch = state.phase === "carrier" ? -0.62 : -0.16;
			last = performance.now();
			draw(last);
		}
	}
	return {
		update,
		sprint(value) {
			sprintHeld = Boolean(value);
		},
		scope() {
			setScope(!scoped);
		},
		crouch() {
			crouched = !crouched;
		},
		fire(value) {
			if (
				value &&
				mouseDevice.matches &&
				!freeAim &&
				document.pointerLockElement !== canvas
			) {
				void captureMouse();
				return;
			}
			if (!paused) firing = value;
		},
		map(open) {
			paused = open;
			if (open && document.pointerLockElement === canvas)
				document.exitPointerLock();
			clearInputs();
		},
	};
}
