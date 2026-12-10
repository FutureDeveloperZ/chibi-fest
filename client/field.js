import {
	Color3,
	Constants,
	FreeCamera,
	Matrix,
	Mesh,
	MeshBuilder,
	PBRMaterial,
	Quaternion,
	StandardMaterial,
	Tools,
	TransformNode,
	Vector3,
	VertexBuffer,
	VertexData,
} from "@babylonjs/core";
import { WEAPONS } from "../shared/weapons.js";
import { coverDistance, eyeHeight, terrainHeight } from "../shared/world.js";
import { createBabylonEngine } from "./babylon-engine.js";
import { battleAudio } from "./battle-audio.js";
import { renderEnvironment } from "./editor/environment-render.js";
import { createGameFeel } from "./game-feel.js";
import { createGunSlot } from "./guns.js";
import { loadCharacter } from "./models.js";
import { createRockets } from "./rockets.js";
import { settings } from "./settings.js";
import { createCarrier, createWorld } from "./world.js";

const MAX_TRACER_RAYS = 8;
const CARRIER_OVERVIEW_PITCH = -0.62;

function clamp(value, min, max) {
	return Math.max(min, Math.min(max, value));
}

function damp(current, target, lambda, dt) {
	return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

function createRingTemplate(name, innerRadius, outerRadius, segments, material, scene) {
	const positions = [];
	const normals = [];
	const indices = [];
	for (let i = 0; i <= segments; i++) {
		const angle = (i / segments) * Math.PI * 2;
		const cos = Math.cos(angle);
		const sin = Math.sin(angle);
		positions.push(cos * innerRadius, 0, sin * innerRadius);
		normals.push(0, 1, 0);
		positions.push(cos * outerRadius, 0, sin * outerRadius);
		normals.push(0, 1, 0);
	}
	for (let i = 0; i < segments; i++) {
		const a = i * 2;
		const b = a + 1;
		const c = a + 2;
		const d = a + 3;
		indices.push(a, b, c, b, d, c);
	}
	const vertexData = new VertexData();
	vertexData.positions = positions;
	vertexData.normals = normals;
	vertexData.indices = indices;
	const mesh = new Mesh(name, scene);
	vertexData.applyToMesh(mesh);
	mesh.material = material;
	mesh.isPickable = false;
	mesh.setEnabled(false);
	return mesh;
}

export function createField(canvas, actions) {
	const { engine, scene } = createBabylonEngine(canvas, { antialias: true });
	const fieldWorld = createWorld(scene);
	fieldWorld.metadata.assetsReady.then(() => {
		scene.metadata?.shadowGenerator?.getShadowMap()?.resetRefreshCounter();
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
	function syncAimCursor() {
		const active =
			!paused &&
			Boolean(match) &&
			match.phase !== "finished" &&
			(document.pointerLockElement === canvas || freeAim);
		canvas.classList.toggle("wv-aim-active", active);
	}
	let captureTimer = null;
	function useFreeAim() {
		clearTimeout(captureTimer);
		captureTimer = null;
		capturing = false;
		freeAim = true;
		previousMouse = null;
		mouseCapture.classList.add("wv-capture-fallback");
		mouseCapture.textContent =
			"Free cursor aiming · hold Alt to recenter · Retry capture";
		syncAimCursor();
	}
	function captureMouse() {
		if (capturing || paused || !match || match.phase === "finished") return;
		if (!canvas.requestPointerLock) {
			useFreeAim();
			return;
		}
		capturing = true;
		clearTimeout(captureTimer);
		captureTimer = setTimeout(() => {
			capturing = false;
			if (
				document.pointerLockElement !== canvas &&
				!paused &&
				match &&
				match.phase !== "finished"
			)
				useFreeAim();
		}, 150);
		try {
			const maybePromise = canvas.requestPointerLock();
			if (maybePromise && typeof maybePromise.then === "function") {
				maybePromise.then(
					() => {
						capturing = false;
						syncAimCursor();
					},
					() => useFreeAim(),
				);
			}
		} catch {
			useFreeAim();
		}
	}
	mouseCapture.addEventListener("click", captureMouse);
	function pulse(node, previous, duration) {
		previous?.cancel();
		return node.animate([{ opacity: 1 }, { opacity: 0 }], { duration });
	}
	const seenImpacts = new Set();

	const carrier = createCarrier(scene);
	const camera = new FreeCamera("fieldCamera", new Vector3(0, 2, 0), scene);
	camera.fov = Tools.ToRadians(76);
	camera.minZ = 0.045;
	camera.maxZ = 1600;
	scene.activeCamera = camera;

	const position = new Vector3();
	const muzzle = new Vector3();
	const muzzleQuat = new Quaternion();
	const tmpScale = new Vector3();
	const shotEnd = new Vector3();

	function drawTracer(actor, from) {
		const positions = actor.shotPositions;
		const count = Math.min(actor.shotEnds.length, MAX_TRACER_RAYS);
		for (let i = 0; i < MAX_TRACER_RAYS; i++) {
			const base = i * 6;
			if (i < count) {
				actor.shotEnds[i].subtractToRef(from, shotEnd);
				const planar = Math.hypot(shotEnd.x, shotEnd.z);
				if (planar > 0.0001) {
					const limit = coverDistance(
						from,
						shotEnd.x / planar,
						shotEnd.z / planar,
						shotEnd.y / planar,
						planar,
					);
					shotEnd.scaleInPlace(limit / planar);
				}
				shotEnd.addInPlace(from);
				positions[base] = from.x;
				positions[base + 1] = from.y;
				positions[base + 2] = from.z;
				positions[base + 3] = shotEnd.x;
				positions[base + 4] = shotEnd.y;
				positions[base + 5] = shotEnd.z;
			} else {
				positions[base] = from.x;
				positions[base + 1] = from.y;
				positions[base + 2] = from.z;
				positions[base + 3] = from.x;
				positions[base + 4] = from.y;
				positions[base + 5] = from.z;
			}
		}
		actor.shot.updateVerticesData(VertexBuffer.PositionKind, positions);
	}

	const sparkMaterial = new StandardMaterial("muzzleSparkMat", scene);
	sparkMaterial.emissiveColor = Color3.FromHexString("#ffb74f");
	sparkMaterial.disableLighting = true;
	sparkMaterial.alpha = 0.92;
	sparkMaterial.alphaMode = Constants.ALPHA_ADD;
	sparkMaterial.disableDepthWrite = true;

	const sparkTemplate = MeshBuilder.CreateIcoSphere(
		"muzzleSparkTemplate",
		{ radius: 0.052, subdivisions: 0 },
		scene,
	);
	sparkTemplate.setEnabled(false);

	const sparkMatrices = new Float32Array(9 * 16);
	{
		const offset = new Vector3();
		const unitScale = new Vector3(1, 1, 1);
		const identityQuat = Quaternion.Identity();
		const m = new Matrix();
		for (let i = 0; i < 9; i++) {
			offset.set(
				(Math.random() - 0.5) * 0.23,
				(Math.random() - 0.5) * 0.23,
				-Math.random() * 0.38,
			);
			Matrix.ComposeToRef(unitScale, identityQuat, offset, m);
			m.copyToArray(sparkMatrices, i * 16);
		}
	}

	function createSparks(name) {
		const mesh = new Mesh(name, scene);
		sparkTemplate.geometry.applyToMesh(mesh);
		mesh.material = sparkMaterial;
		mesh.rotationQuaternion = new Quaternion();
		mesh.thinInstanceSetBuffer("matrix", sparkMatrices, 16, true);
		mesh.alwaysSelectAsActiveMesh = true;
		mesh.isPickable = false;
		mesh.isVisible = false;
		return mesh;
	}

	function showMuzzle(actor, gun) {
		gun.barrel.computeWorldMatrix(true);
		gun.barrel.getWorldMatrix().decompose(tmpScale, muzzleQuat, muzzle);
		drawTracer(actor, muzzle);
		actor.sparks.position.copyFrom(muzzle);
		actor.sparks.rotationQuaternion.copyFrom(muzzleQuat);
		actor.sparks.isVisible = actor.flashing > 0.075;
	}

	const loot = new Map();
	const ammoMeshes = new Map();
	const ammoMaterial = new PBRMaterial("ammoBoxMat", scene);
	ammoMaterial.albedoColor = Color3.FromHexString("#a8a953");
	ammoMaterial.roughness = 0.7;
	ammoMaterial.metallic = 0;
	const ammoTemplate = MeshBuilder.CreateBox(
		"ammoBoxTemplate",
		{ width: 0.92, height: 0.46, depth: 0.64 },
		scene,
	);
	ammoTemplate.material = ammoMaterial;
	ammoTemplate.isPickable = false;
	ammoTemplate.setEnabled(false);

	function updateAmmo(boxes, observer) {
		const active = new Set();
		for (const box of boxes) {
			if (observer && Math.hypot(box.x - observer.x, box.z - observer.z) > 100)
				continue;
			active.add(box.id);
			if (ammoMeshes.has(box.id)) continue;
			const mesh = ammoTemplate.createInstance(`ammo_${box.id}`);
			mesh.position.set(box.x, terrainHeight(box.x, box.z) + 0.24, box.z);
			mesh.isPickable = false;
			ammoMeshes.set(box.id, mesh);
		}
		for (const [key, mesh] of ammoMeshes) {
			if (!active.has(key)) {
				mesh.dispose();
				ammoMeshes.delete(key);
			}
		}
	}

	const gunSlot = (parent, x, y, z, scale, onReady) =>
		createGunSlot(scene, parent, x, y, z, scale, actions.error, onReady);

	const hands = gunSlot(camera, 0.19, -0.23, -0.47, 0.73, () => feel.equip());

	const beaconMat = new StandardMaterial("lootBeaconMat", scene);
	beaconMat.emissiveColor = Color3.FromHexString("#71e3ec");
	beaconMat.disableLighting = true;
	beaconMat.alpha = 0.72;
	beaconMat.backFaceCulling = false;
	const lootRingTemplate = createRingTemplate(
		"lootRingTemplate",
		0.64,
		0.7,
		24,
		beaconMat,
		scene,
	);

	function updateLoot(entries, observer) {
		const present = new Set();
		for (const item of entries) {
			if (observer && Math.hypot(observer.x - item.x, observer.z - item.z) > 46)
				continue;
			present.add(item.id);
			let slot = loot.get(item.id);
			if (!slot) {
				slot = gunSlot(
					null, item.x, terrainHeight(item.x, item.z) + 0.16, item.z, 1.55,
				);
				slot.mount.rotation.y = item.id * 2.4;
				loot.set(item.id, slot);
				const base = lootRingTemplate.createInstance(`lootRing_${item.id}`);
				base.position.y = -0.09;
				base.parent = slot.mount;
			}
			if (slot.mount.position.x !== item.x || slot.mount.position.z !== item.z) {
				slot.mount.position.set(
					item.x, terrainHeight(item.x, item.z) + 0.16, item.z,
				);
			}
			slot.equip(item.weapon);
		}
		for (const [key, slot] of loot) {
			if (!present.has(key)) {
				slot.dispose();
				loot.delete(key);
			}
		}
	}

	const players = new Map(),
		keys = new Set(),
		touches = new Map();

	const makeRingMat = (name, hex) => {
		const mat = new StandardMaterial(name, scene);
		mat.emissiveColor = Color3.FromHexString(hex);
		mat.disableLighting = true;
		mat.alpha = 0.92;
		mat.disableDepthWrite = true;
		mat.backFaceCulling = false;
		return mat;
	};
	const ownRingTemplate = createRingTemplate(
		"ownRingTemplate",
		0.82,
		0.96,
		32,
		makeRingMat("ownRingMat", "#13dfff"),
		scene,
	);
	const otherRingTemplate = createRingTemplate(
		"otherRingTemplate",
		0.82,
		0.96,
		32,
		makeRingMat("otherRingMat", "#f47953"),
		scene,
	);

	const canopyMat = new PBRMaterial("canopyMat", scene);
	canopyMat.albedoColor = Color3.FromHexString("#c3bc8f");
	canopyMat.roughness = 0.85;
	canopyMat.metallic = 0;
	canopyMat.backFaceCulling = false;
	const canopyTemplate = MeshBuilder.CreateSphere(
		"canopyTemplate",
		{
			diameter: 3.6,
			segments: 12,
			slice: 0.48,
			sideOrientation: Mesh.DOUBLESIDE,
		},
		scene,
	);
	canopyTemplate.material = canopyMat;
	canopyTemplate.isPickable = false;
	canopyTemplate.setEnabled(false);

	const cordLines = [0, Math.PI / 2, Math.PI, 1.5 * Math.PI].map((a) => [
		new Vector3(Math.sin(a) * 1.77, 3.25, Math.cos(a) * 1.77),
		new Vector3(0, 1.6, 0),
	]);
	const cordColor = Color3.FromHexString("#47484b");

	const zoneMat = new StandardMaterial("stormZoneMat", scene);
	zoneMat.emissiveColor = Color3.FromHexString("#328ddd");
	zoneMat.disableLighting = true;
	zoneMat.alpha = 0.24;
	zoneMat.backFaceCulling = false;
	zoneMat.disableDepthWrite = true;
	const zone = MeshBuilder.CreateCylinder(
		"stormZone",
		{
			diameter: 2,
			height: 7,
			tessellation: 128,
			cap: Mesh.NO_CAP,
			sideOrientation: Mesh.DOUBLESIDE,
		},
		scene,
	);
	zone.material = zoneMat;
	zone.isPickable = false;

	const zoneFloor = MeshBuilder.CreateLines(
		"stormZoneFloor",
		{
			points: Array.from(
				{ length: 161 },
				(_, i) =>
					new Vector3(
						Math.cos((i * Math.PI) / 80),
						0,
						Math.sin((i * Math.PI) / 80),
					),
			),
		},
		scene,
	);
	zoneFloor.color = Color3.FromHexString("#73e8ff");
	zoneFloor.isPickable = false;

	const shotColor = Color3.FromHexString("#ffe98b");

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
		fovDeg = 76,
		paused = false,
		previousMouse = null;

	function addPlayer(p) {
		const group = new TransformNode(`player_${p.id}`, scene);
		const ring = (p.id === id ? ownRingTemplate : otherRingTemplate).createInstance(
			`playerRing_${p.id}`,
		);
		ring.position.y = 0.035;
		ring.parent = group;

		const chute = new TransformNode(`chute_${p.id}`, scene);
		chute.parent = group;
		const cap = canopyTemplate.createInstance(`chuteCap_${p.id}`);
		cap.position.y = 3.2;
		cap.scaling.y = 0.48;
		cap.parent = chute;
		const cords = MeshBuilder.CreateLineSystem(
			`chuteCords_${p.id}`,
			{ lines: cordLines },
			scene,
		);
		cords.color = cordColor;
		cords.isPickable = false;
		cords.parent = chute;

		const shotLines = Array.from({ length: MAX_TRACER_RAYS }, () => [
			Vector3.Zero(),
			Vector3.Zero(),
		]);
		const shot = MeshBuilder.CreateLineSystem(
			`shot_${p.id}`,
			{ lines: shotLines, updatable: true },
			scene,
		);
		shot.color = shotColor;
		shot.alwaysSelectAsActiveMesh = true;
		shot.isPickable = false;
		shot.isVisible = false;
		const shotPositions = new Float32Array(MAX_TRACER_RAYS * 6);

		const sparks = createSparks(`sparks_${p.id}`);

		group.position.set(p.x, p.y, p.z);
		const actor = {
			modelId: p.modelId,
			group,
			chute,
			shot,
			shotPositions,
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
			loadCharacter(p.modelId, { unarmed: true, scene })
				.then((model) => {
					if (players.get(p.id) !== actor) return model.dispose();
					actor.model = model;
					model.object.parent = group;
					if (model.weaponSocket) {
						actor.gun.mount.parent = model.weaponSocket;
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
		actor.model?.dispose();
		actor.shot.dispose();
		actor.sparks.dispose(false, false);
		actor.group.dispose();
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
		if (e.code === "Escape" && freeAim) {
			freeAim = false;
			previousMouse = null;
			syncAimCursor();
			return;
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
		pitch = clamp(pitch - dy * speed, -1.38, 1.38);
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
	document.addEventListener("mousemove", (e) => {
		if (paused || !match || match.phase === "finished") return;
		if (document.pointerLockElement === canvas) {
			turn(e.movementX, e.movementY);
			return;
		}
		if (freeAim && !e.altKey) {
			if (previousMouse)
				turn(e.clientX - previousMouse.x, e.clientY - previousMouse.y);
			previousMouse = { x: e.clientX, y: e.clientY };
		}
	});
	canvas.addEventListener("pointermove", (e) => {
		if (e.pointerType !== "touch" || paused || !match || match.phase === "finished")
			return;
		const t = touches.get(e.pointerId);
		if (!t || paused) return;
		if (t.move) {
			touchVector.x = clamp((e.clientX - t.x) / 44, -1, 1);
			touchVector.y = clamp((e.clientY - t.y) / 44, -1, 1);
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
		clearTimeout(captureTimer);
		captureTimer = null;
		capturing = false;
		if (document.pointerLockElement === canvas) {
			freeAim = false;
			mouseCapture.classList.remove("wv-capture-fallback");
			mouseCapture.textContent = "Click to aim · Esc releases the mouse";
		}
		previousMouse = null;
		if (!document.pointerLockElement) clearInputs();
		syncAimCursor();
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
		const blend = 1 - Math.exp(-dt * 17);
		for (const a of players.values()) {
			const p = a.data;
			position.set(p.x, p.y, p.z);
			Vector3.LerpToRef(a.group.position, position, blend, a.group.position);
			a.group.setEnabled(
				a !== tracked && !p.aboard && (p.alive || p.hp === 0),
			);
			a.chute.setEnabled(p.alive && !p.grounded && !p.aboard);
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
				a.model.object.scaling.y = damp(
					a.model.object.scaling.y,
					p.crouching && !a.model.hasAnimation("crouch") ? 0.62 : 1,
					14,
					dt,
				);
				a.model.update(dt * (p.sprinting ? 1.3 : 1));
			}
			if (a.model?.weaponSocket) a.gun.mount.position.z = a.flashing * 0.38;
			a.flashing = Math.max(0, a.flashing - dt);
			a.shot.isVisible = a.flashing > 0.04;
			a.gun.equip(p.weapon);
			a.sparks.isVisible = false;
			if (a.shot.isVisible && a !== tracked) {
				if (a.gun.loaded) showMuzzle(a, a.gun);
				else drawTracer(a, a.shotFrom);
			}
		}

		const carrierActive = match.phase === "carrier";
		carrier.setEnabled(carrierActive);
		if (carrierActive) {
			position.set(match.carrier.x, match.carrier.y, match.carrier.z);
			Vector3.LerpToRef(
				carrier.position,
				position,
				1 - Math.exp(-dt * 18),
				carrier.position,
			);
		}
		carrier.rotation.y = Math.PI / 2 - match.carrier.yaw;

		const aboard = tracked.data.aboard && carrierActive;
		scene.fogDensity = damp(
			scene.fogDensity,
			aboard || !tracked.data.grounded ? 0.0035 : 0.009,
			3,
			dt,
		);
		camera.position.copyFrom(aboard ? carrier.position : tracked.group.position);
		if (aboard) {
			camera.position.x += Math.sin(match.carrier.yaw) * 7.5;
			camera.position.z += Math.cos(match.carrier.yaw) * 7.5;
		}
		const localCrouch =
			tracked === self &&
			tracked.data.grounded &&
			(crouched || keys.has("ControlLeft") || keys.has("ControlRight"));
		cameraEye = damp(
			cameraEye,
			eyeHeight({
				...tracked.data,
				crouching: tracked === self ? localCrouch : tracked.data.crouching,
			}),
			14,
			dt,
		);
		camera.position.y += aboard ? 2.55 : cameraEye;
		const lookYaw = tracked === self ? yaw : tracked.data.yaw;
		const lookPitch = tracked === self ? pitch : tracked.data.pitch || 0;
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
		}
		camera.rotation.set(lookPitch, Math.PI + lookYaw, 0);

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
		camera.computeWorldMatrix(true);
		hands.mount.computeWorldMatrix(true);
		if (tracked.shot.isVisible && hands.loaded) showMuzzle(tracked, hands);
		battleAudio.carrier(aboard);
		if (
			self?.data.alive &&
			self.data.grounded &&
			self.moving &&
			now >= nextStep
		) {
			battleAudio.step(self.data.sprinting);
			nextStep = now + (self.data.sprinting ? 195 : 285);
		}

		const w = canvas.clientWidth,
			h = canvas.clientHeight;
		if (w && h) {
			if (w !== width || h !== height) {
				width = w;
				height = h;
				engine.resize();
			}
			const targetFov = scoped
				? 28
				: 76 +
					motion.fov +
					(self?.data.sprinting && !settings.reducedMotion ? 5 : 0);
			fovDeg = damp(fovDeg, targetFov, 20, dt);
			camera.fov = Tools.ToRadians(fovDeg);
			hands.mount.setEnabled(!scoped);
			renderEnvironment(engine, scene, camera);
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
			freeAim = false;
			syncAimCursor();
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
				a.shotFrom = new Vector3(p.x, p.y + eyeHeight(p), p.z);
				a.shotEnds = (p.shotRays ?? []).map(({ yaw: sy, pitch: sp, length }) =>
					new Vector3(
						Math.sin(sy) * Math.cos(sp),
						Math.sin(sp),
						Math.cos(sy) * Math.cos(sp),
					)
						.scaleInPlace(length)
						.addInPlace(a.shotFrom),
				);
				battleAudio.shot(
					WEAPONS[p.shotWeapon]?.weaponClass,
					p.id === id ? 0 : Vector3.Distance(camera.position, a.shotFrom),
				);
			}
			if (p.id === id && !starting) {
				if (a.data.aboard && !p.aboard && pitch === CARRIER_OVERVIEW_PITCH)
					pitch = 0;
				if (p.hp < a.data.hp) {
					feel.impact(Math.min(0.65, 0.22 + (a.data.hp - p.hp) * 0.008));
					battleAudio.hurt();
					damageAnimation = pulse(
						feedback,
						damageAnimation,
						settings.reducedMotion ? 160 : 340,
					);
				}
				if ((p.hits ?? 0) > (a.data.hits ?? 0)) {
					const killed = p.kills > a.data.kills;
					battleAudio.hit(killed);
					hitmarker.classList.toggle("is-kill", killed);
					hitAnimation = pulse(
						hitmarker,
						hitAnimation,
						killed ? 400 : 180,
					);
				}
				if (p.weapon !== a.data.weapon && p.weapon) {
					feel.equip();
					battleAudio.equip();
				}
				if (p.reloadLeft > 0 && !(a.data.reloadLeft > 0)) {
					battleAudio.reload(false);
				} else if (
					!(p.reloadLeft > 0) &&
					a.data.reloadLeft > 0 &&
					p.ammo > a.data.ammo
				) {
					battleAudio.reload(true);
				}
				if (p.grounded && !a.data.grounded && !a.data.aboard) {
					feel.land();
					battleAudio.step(true);
				}
			}
			a.data = p;
		}
		zone.position.set(state.zone.x, 3.5, state.zone.z);
		zone.scaling.set(state.zone.radius, 1, state.zone.radius);
		zoneFloor.position.set(state.zone.x, 0.06, state.zone.z);
		zoneFloor.scaling.set(state.zone.radius, 1, state.zone.radius);
		if (starting) {
			carrier.position.set(state.carrier.x, state.carrier.y, state.carrier.z);
			yaw = state.carrier.yaw;
			pitch = me?.aboard ? CARRIER_OVERVIEW_PITCH : 0;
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
			if (open) freeAim = false;
			syncAimCursor();
			clearInputs();
		},
	};
}
