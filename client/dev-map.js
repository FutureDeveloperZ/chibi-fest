import {
	ArcRotateCamera,
	Camera,
	Color3,
	FreeCamera,
	MeshBuilder,
	SceneInstrumentation,
	Vector3,
} from "@babylonjs/core";
import { getMapEdits } from "../shared/map-edit-state.js";
import { validateMapEdits } from "../shared/map-edit-validation.js";
import {
	getMapRoads,
	isWater,
	REGIONS,
	regionAt,
} from "../shared/region-map.js";
import {
	applyWorldEdits,
	isBlocked,
	OBSTACLES,
	terrainHeight,
	WORLD_HALF,
} from "../shared/world.js";
import { createBabylonEngine } from "./babylon-engine.js";
import "./dev-map.css";
import { readStartupDraft } from "./editor/core.js";
import { renderEnvironment } from "./editor/environment-render.js";
import { createMapEditor } from "./map-editor.js";
import { createWorld } from "./world.js";

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

function enableThinPicking(world) {
	const groups = world?.metadata?.cityAssetManager?.groupsByAsset;
	if (!groups) return;
	for (const group of groups.values()) {
		for (const m of group.getChildMeshes(true)) {
			if (m.metadata?.placements) {
				m.thinInstanceEnablePicking = true;
			}
		}
	}
}

export async function openMapDev(root) {
	const draft = await readStartupDraft("map", validateMapEdits);
	if (draft) applyWorldEdits(draft);

	root.className = "map-dev";
	root.innerHTML = `
		<header class="dev-header">
			<h1>WINGS OF VICTORY</h1>
			<small>MAP DEV / SURFACE 01</small>
			<a href="/dev/lobby">Lobby editor</a>
			<a href="/">Return to lobby</a>
		</header>
		<aside class="dev-controls">
			<p class="dev-eyebrow">Explore the surface</p>
			<div class="dev-mode">
				<button data-mode="fly" aria-pressed="true">Spectator</button>
				<button data-mode="walk" aria-pressed="false">Walking</button>
			</div>
			<div class="dev-regions">
				<button data-region="overview">Whole map<small>View the four-region layout</small></button>
				${REGIONS.map((r) => `<button data-region="${r.id}" style="--region:${r.color}">${r.name}<small>${r.description}</small></button>`).join("")}
			</div>
			<div class="dev-options">
				<label>Fly speed <input data-speed type="range" min="10" max="200" value="40"><output>40</output></label>
				<label><input data-bounds type="checkbox"> Show collision bounds</label>
				<label><input data-fog type="checkbox" checked> Distance haze</label>
				<button data-map>Open map · M</button>
			</div>
			<p class="dev-eyebrow">Placement inspector</p>
			<div class="dev-inspect">Press F2 to open the editor HUD.</div>
		</aside>
		<section class="dev-view">
			<canvas aria-label="Map development viewport" tabindex="0"></canvas>
			<div class="dev-loading" role="status">Preparing map…</div>
			<button class="dev-look">Capture mouse</button>
			<span class="dev-crosshair">+</span>
			<div class="dev-help">F2 Editor HUD · WASD move · Right-drag look · M map</div>
			<aside class="dev-stats-hud" hidden aria-label="Engine statistics">
				<div class="dev-stats-head">
					<span>BABYLON.JS 9 ENGINE STATS [F3]</span>
					<button type="button" data-close-stats>×</button>
				</div>
				<div class="dev-stats-grid" data-stats-body></div>
				<div class="dev-stats-toggles">
					<label><input type="checkbox" data-stats-bounds> Collision wireframes</label>
					<label><input type="checkbox" data-stats-fog checked> Distance haze</label>
					<label><input type="checkbox" data-stats-walk> Walk mode</label>
				</div>
			</aside>
		</section>
		<footer class="dev-footer">
			<span data-position>Loading surface</span>
			<span data-stats>Local inspection · no active match</span>
		</footer>
		<dialog class="dev-map-dialog">
			<header>
				<h2>Surface / Four Regions</h2>
				<button data-close-map>Close</button>
			</header>
			<canvas width="800" height="800" aria-label="Full development map"></canvas>
		</dialog>
	`;

	const q = (s) => root.querySelector(s);
	const canvas = q(".dev-view canvas");
	const statsHud = q(".dev-stats-hud");
	const statsBody = q("[data-stats-body]");

	const { engine, scene } = createBabylonEngine(canvas, {
		preserveDrawingBuffer: true,
	});
	const instrumentation = new SceneInstrumentation(scene);
	instrumentation.captureFrameTime = true;

	let world = createWorld(scene);
	let camera = new FreeCamera("devFlyCam", new Vector3(470, 575, 540), scene);
	camera.fov = (65 * Math.PI) / 180;
	camera.minZ = 0.2;
	camera.maxZ = 2500;
	scene.activeCamera = camera;

	let cameraMode = "fly"; // "fly" | "orbit" | "top"
	let savedEditorCamera = null;
	let editor = null;
	let editorBusy = false;
	let freecam = false;
	let mode = "fly"; // "fly" | "walk"
	let yaw = 0;
	let pitch = -0.65;
	let speed = 40;
	let last = performance.now();
	let look = false;
	let pan = false;
	let previous = null;
	let nextStatus = 0;
	let selected = null;
	let showBounds = false;
	let showFog = true;

	const keys = new Set();
	const forward = new Vector3();
	const right = new Vector3();
	const delta = new Vector3();
	const upAxis = Vector3.Up();

	const requestShadowUpdate = () => {
		scene.metadata?.shadowGenerator?.getShadowMap()?.resetRefreshCounter();
	};

	// ── Collision Wireframe Bounds (Babylon LineSystem) ─────────────────────
	let boundsMesh = null;
	function refreshCollisionLines() {
		if (boundsMesh && !boundsMesh.isDisposed()) boundsMesh.dispose();
		boundsMesh = null;
		if (!showBounds) return;
		boundsMesh = buildCollisionLines(scene, selected);
	}

	function setShowBounds(val) {
		showBounds = Boolean(val);
		q("[data-bounds]").checked = showBounds;
		q("[data-stats-bounds]").checked = showBounds;
		refreshCollisionLines();
	}

	function setShowFog(val) {
		showFog = Boolean(val);
		q("[data-fog]").checked = showFog;
		q("[data-stats-fog]").checked = showFog;
	}

	function setFreecam(next) {
		freecam = Boolean(next);
		keys.clear();
		if (freecam && cameraMode !== "fly") changeCamera("fly");
		editor?.adapter?.events.emit("freecam-change", freecam);
	}

	function toggleStats() {
		statsHud.hidden = !statsHud.hidden;
		if (!statsHud.hidden) updateStatsHud();
	}
	q("[data-close-stats]").onclick = () => {
		statsHud.hidden = true;
	};

	function safeSpot(x, z) {
		for (let radius = 0; radius < 100; radius += 3) {
			for (let i = 0; i < 24; i++) {
				const angle = (i * Math.PI) / 12;
				const nx = x + Math.cos(angle) * radius;
				const nz = z + Math.sin(angle) * radius;
				if (!isBlocked(nx, nz, 0.7)) return [nx, nz];
			}
		}
		return [0, 0];
	}

	function setMode(next) {
		mode = next;
		keys.clear();
		if (mode === "walk") {
			if (cameraMode !== "fly") changeCamera("fly");
			const [x, z] = safeSpot(camera.position.x, camera.position.z);
			camera.position.set(x, terrainHeight(x, z) + 1.65, z);
			pitch = clamp(pitch, -0.5, 0.5);
		}
		for (const b of root.querySelectorAll("[data-mode]")) {
			b.setAttribute("aria-pressed", String(b.dataset.mode === mode));
		}
		q("[data-stats-walk]").checked = mode === "walk";
	}

	const bookmarks = {
		overview: [
			[470, 575, 540],
			[0, 0, 0],
		],
		forest: [
			[-75, 45, -65],
			[-210, 6, -210],
		],
		harbor: [
			[55, 55, -80],
			[235, 3, -245],
		],
		crystal: [
			[-60, 45, 60],
			[-210, 5, 220],
		],
		ark: [
			[45, 65, 45],
			[195, 12, 195],
		],
	};

	function syncYawPitchFromCamera() {
		if (!camera || cameraMode !== "fly") return;
		const dir = camera.getForwardRay(1).direction;
		pitch = clamp(Math.asin(clamp(dir.y, -0.999, 0.999)), -1.5, 1.5);
		yaw = Math.atan2(-dir.x, -dir.z);
	}

	function jump(id) {
		const entry = bookmarks[id];
		if (!entry) return;
		const [pos, target] = entry;
		if (cameraMode !== "fly") changeCamera("fly");
		setMode("fly");
		camera.position.set(pos[0], pos[1], pos[2]);
		camera.setTarget(new Vector3(target[0], target[1], target[2]));
		syncYawPitchFromCamera();
		previous = null;
	}
	jump("overview");

	for (const b of root.querySelectorAll("[data-mode]")) {
		b.onclick = () => setMode(b.dataset.mode);
	}
	for (const b of root.querySelectorAll("[data-region]")) {
		b.onclick = () => jump(b.dataset.region);
	}

	q("[data-speed]").oninput = (e) => {
		speed = Number(e.target.value);
		q("output").value = String(speed);
		editor?.adapter?.events.emit("fly-speed", speed);
	};
	q("[data-bounds]").onchange = (e) => setShowBounds(e.target.checked);
	q("[data-stats-bounds]").onchange = (e) => setShowBounds(e.target.checked);
	q("[data-fog]").onchange = (e) => setShowFog(e.target.checked);
	q("[data-stats-fog]").onchange = (e) => setShowFog(e.target.checked);
	q("[data-stats-walk]").onchange = (e) =>
		setMode(e.target.checked ? "walk" : "fly");

	// Scroll wheel adjusts fly speed ONLY when in Freecam (or Closed mode)
	canvas.addEventListener(
		"wheel",
		(e) => {
			if (e.defaultPrevented || cameraMode !== "fly" || mode !== "fly") return;
			const inEditing = editor?.adapter?.state === "Editing";
			if (inEditing && !freecam && !look) return;
			e.preventDefault();
			speed = Math.round(
				clamp(speed + (e.deltaY < 0 ? 10 : -10), 10, 200),
			);
			q("[data-speed]").value = String(speed);
			q("output").value = String(speed);
			editor?.adapter?.events.emit("fly-speed", speed);
		},
		{ passive: false },
	);

	// ── Minimap Dialog ──────────────────────────────────────────────────────
	const mapDialog = q(".dev-map-dialog");
	for (const type of ["loot", "spawn", "storm"]) {
		const label = document.createElement("label");
		const input = document.createElement("input");
		input.type = "checkbox";
		input.checked = true;
		input.dataset.mapOverlay = type;
		input.onchange = () => drawMap(q(".dev-map-dialog canvas"), camera.position);
		label.append(input, document.createTextNode(type));
		mapDialog.querySelector("header").append(label);
	}
	q(".dev-map-dialog canvas").onclick = (e) => {
		const rect = e.target.getBoundingClientRect();
		const x = (((e.clientX - rect.left) / rect.width) * 2 - 1) * WORLD_HALF;
		const z = (((e.clientY - rect.top) / rect.height) * 2 - 1) * WORLD_HALF;
		camera.position.set(
			x,
			mode === "walk"
				? terrainHeight(x, z) + 1.65
				: Math.max(25, camera.position.y),
			z,
		);
		mapDialog.close();
	};
	q("[data-map]").onclick = () => toggleMap();
	q("[data-close-map]").onclick = () => mapDialog.close();

	function toggleMap() {
		keys.clear();
		if (mapDialog.open) {
			mapDialog.close();
			return;
		}
		if (document.pointerLockElement === canvas) document.exitPointerLock();
		drawMap(q(".dev-map-dialog canvas"), camera.position);
		mapDialog.showModal();
	}

	function clearInput() {
		keys.clear();
		look = false;
		pan = false;
		previous = null;
	}
	window.addEventListener("blur", clearInput);
	document.addEventListener("visibilitychange", () => {
		if (document.hidden) clearInput();
	});

	function canFlyMove() {
		if (mapDialog.open || editorBusy) return false;
		if (cameraMode !== "fly") return false;
		const state = editor?.adapter?.state ?? "Closed";
		if (state !== "Editing") return true;
		return freecam || look || mode === "walk";
	}

	window.addEventListener("keydown", (e) => {
		if (
			e.target instanceof HTMLInputElement ||
			e.target instanceof HTMLTextAreaElement ||
			e.target instanceof HTMLSelectElement ||
			root.querySelector("dialog[open]")
		) {
			return;
		}
		if (e.code === "KeyM" && !e.ctrlKey && !e.metaKey) {
			if (!e.repeat) toggleMap();
			e.preventDefault();
			return;
		}
		if (mapDialog.open) return;

		if (e.code === "KeyV" && !e.repeat && (!editor || editor.adapter.state !== "Editing" || freecam)) {
			setMode(mode === "fly" ? "walk" : "fly");
		}

		// Only intercept WASD / Space / Q / Ctrl / Shift when Freecam, RMB-look, Walk, or Closed!
		if (!canFlyMove()) return;

		if (
			[
				"KeyW",
				"KeyA",
				"KeyS",
				"KeyD",
				"KeyQ",
				"KeyE",
				"Space",
				"ControlLeft",
				"ShiftLeft",
				"ShiftRight",
				"ArrowUp",
				"ArrowDown",
				"ArrowLeft",
				"ArrowRight",
			].includes(e.code)
		) {
			keys.add(e.code);
			e.preventDefault();
		}
	});
	window.addEventListener("keyup", (e) => keys.delete(e.code));

	q(".dev-look").onclick = async () => {
		try {
			await canvas.requestPointerLock();
		} catch {
			q(".dev-look").textContent = "Capture unavailable · right-drag to look";
		}
	};
	document.addEventListener("pointerlockerror", () => {
		q(".dev-look").textContent = "Capture unavailable · right-drag to look";
	});
	document.addEventListener("pointerlockchange", () => {
		clearInput();
		q(".dev-look").textContent =
			document.pointerLockElement === canvas
				? "Esc releases mouse"
				: "Capture mouse";
	});

	canvas.oncontextmenu = (e) => e.preventDefault();
	canvas.addEventListener("pointerdown", (e) => {
		canvas.focus();
		if (e.button === 2) {
			look = true;
			previous = { x: e.clientX, y: e.clientY };
			canvas.setPointerCapture(e.pointerId);
		} else if (e.button === 1) {
			e.preventDefault();
			pan = true;
			previous = { x: e.clientX, y: e.clientY };
			canvas.setPointerCapture(e.pointerId);
		}
	});
	window.addEventListener("pointerup", () => {
		look = false;
		pan = false;
		previous = null;
		if (editor?.adapter?.state === "Editing" && !freecam) {
			keys.clear();
		}
	});
	canvas.addEventListener("pointercancel", clearInput);

	canvas.addEventListener("pointermove", (e) => {
		if (mapDialog.open || cameraMode !== "fly") return;
		if (document.pointerLockElement === canvas) {
			yaw -= e.movementX * 0.0025;
			pitch -= e.movementY * 0.0025;
		} else if (look && previous) {
			yaw -= (e.clientX - previous.x) * 0.0025;
			pitch -= (e.clientY - previous.y) * 0.0025;
		} else if (pan && previous) {
			const dx = e.clientX - previous.x;
			const dy = e.clientY - previous.y;
			const panScale = Math.max(0.05, speed * 0.006);
			camera.getForwardRay(1).direction.normalizeToRef(forward);
			Vector3.CrossToRef(forward, upAxis, right);
			right.normalize();
			const camUp = Vector3.Cross(right, forward).normalize();
			camera.position.addInPlace(right.scale(-dx * panScale));
			camera.position.addInPlace(camUp.scale(dy * panScale));
		}
		pitch = clamp(pitch, -1.5, 1.5);
		previous = { x: e.clientX, y: e.clientY };
	});

	world.metadata.assetsReady.then(() => {
		enableThinPicking(world);
		requestShadowUpdate();
	});

	async function rebuild() {
		const old = world;
		old.metadata.disposed = true;
		old.dispose();
		world = createWorld(scene);
		await world.metadata.assetsReady;
		enableThinPicking(world);
		refreshCollisionLines();
		requestShadowUpdate();
	}

	const nav = q(".dev-regions");
	const details = document.createElement("details");
	details.className = "dev-region-bookmarks";
	details.open = true;
	const summary = document.createElement("summary");
	summary.textContent = "Region bookmarks";
	nav.before(details);
	details.append(summary, nav);

	editor = createMapEditor({
		engine,
		renderer: { domElement: canvas },
		root,
		canvas,
		camera,
		scene,
		getWorld: () => world,
		rebuild,
		jumpRegion: jump,
		toggleMinimap: toggleMap,
		toggleStats,
		toggleFreecam: () => setFreecam(!freecam),
		refreshCollisionLines,
		requestShadowUpdate,
		onPlaytest: (state) => {
			clearInput();
			if (state === "Playtest") {
				setFreecam(false);
				if (cameraMode !== "fly") changeCamera("fly");
				savedEditorCamera = {
					position: camera.position.clone(),
					yaw,
					pitch,
					mode,
				};
				setMode("walk");
			} else if (savedEditorCamera) {
				camera.position.copyFrom(savedEditorCamera.position);
				yaw = savedEditorCamera.yaw;
				pitch = savedEditorCamera.pitch;
				setMode(savedEditorCamera.mode);
				savedEditorCamera = null;
			}
		},
		onBusy: (value) => {
			editorBusy = value;
			if (value) clearInput();
		},
		onSelect: (o) => {
			selected = o;
			if (showBounds) refreshCollisionLines();
		},
	});

	// ── Camera Mode Switcher (Fly / Orbit / Top Ortho) ──────────────────────
	function changeCamera(kind) {
		const position = camera.position.clone();
		camera.detachControl();
		camera.dispose();
		cameraMode = kind;

		const w = Math.max(1, canvas.clientWidth);
		const h = Math.max(1, canvas.clientHeight);
		const aspect = w / h;

		if (kind === "top") {
			camera = new FreeCamera(
				"devTopCam",
				new Vector3(position.x, 600, position.z),
				scene,
			);
			camera.mode = Camera.ORTHOGRAPHIC_CAMERA;
			camera.orthoLeft = -400 * aspect;
			camera.orthoRight = 400 * aspect;
			camera.orthoTop = 400;
			camera.orthoBottom = -400;
			camera.minZ = 0.5;
			camera.maxZ = 2500;
			camera.upVector.set(0, 0, -1);
			camera.setTarget(new Vector3(position.x, 0, position.z));
		} else if (kind === "orbit") {
			camera = new ArcRotateCamera(
				"devOrbitCam",
				Math.PI / 4,
				Math.PI / 3,
				Math.max(25, position.length()),
				new Vector3(position.x * 0.2, 0, position.z * 0.2),
				scene,
			);
			camera.minZ = 0.2;
			camera.maxZ = 2500;
			camera.attachControl(canvas, true);
		} else {
			camera = new FreeCamera("devFlyCam", position, scene);
			camera.fov = (65 * Math.PI) / 180;
			camera.minZ = 0.2;
			camera.maxZ = 2500;
			camera.rotation.set(pitch, yaw, 0);
		}

		scene.activeCamera = camera;
		editor.adapter.events.emit("camera", camera);
	}

	editor.adapter.tools.register("camera-top", () => changeCamera("top"));
	editor.adapter.tools.register("camera-orbit", () => changeCamera("orbit"));
	editor.adapter.tools.register("camera-fly", () => changeCamera("fly"));
	editor.adapter.events.on("camera-focus", (target) => {
		if (cameraMode === "orbit" && camera instanceof ArcRotateCamera) {
			camera.setTarget(new Vector3(target.x, target.y, target.z));
		} else if (cameraMode === "fly") {
			syncYawPitchFromCamera();
		}
	});

	const resize = new ResizeObserver(() => {
		engine.resize();
		if (cameraMode === "top" && camera.mode === Camera.ORTHOGRAPHIC_CAMERA) {
			const w = Math.max(1, canvas.clientWidth);
			const h = Math.max(1, canvas.clientHeight);
			const aspect = w / h;
			camera.orthoLeft = -400 * aspect;
			camera.orthoRight = 400 * aspect;
		}
	});
	resize.observe(q(".dev-view"));

	function updateStatsHud() {
		if (statsHud.hidden) return;
		const fps = Math.round(engine.getFps());
		const drawCalls = instrumentation.drawCallsCounter?.current ?? 0;
		const activeMeshes = scene.getActiveMeshes()?.length ?? 0;
		const totalMeshes = scene.meshes.length;
		const tris = Math.round((scene.getActiveIndices?.() ?? 0) / 3);
		const memMB = performance.memory?.usedJSHeapSize
			? `${(performance.memory.usedJSHeapSize / 1048576).toFixed(0)} MB`
			: "N/A";
		const status = world.metadata.cityAssets;
		const modelsTxt = status
			? `${status.loaded}/${status.total}${status.failed.length ? ` (${status.failed.length} err)` : ""}`
			: "…";
		const reg = regionAt(camera.position.x, camera.position.z).name;

		statsBody.innerHTML = `
			<div><span>FPS</span><strong>${fps}</strong></div>
			<div><span>Draw Calls</span><strong>${drawCalls}</strong></div>
			<div><span>Active Meshes</span><strong>${activeMeshes} / ${totalMeshes}</strong></div>
			<div><span>Triangles</span><strong>${tris.toLocaleString()}</strong></div>
			<div><span>Props</span><strong>${OBSTACLES.length} (${modelsTxt})</strong></div>
			<div><span>JS Heap</span><strong>${memMB}</strong></div>
			<div><span>Region</span><strong>${reg}</strong></div>
			<div><span>Camera</span><strong>${camera.position.x.toFixed(0)}, ${camera.position.y.toFixed(0)}, ${camera.position.z.toFixed(0)}</strong></div>
		`;
	}

	// ── Main Render Loop ────────────────────────────────────────────────────
	engine.runRenderLoop(() => {
		const now = performance.now();
		const dt = Math.min(0.05, (now - last) / 1000);
		last = now;

		const env = getMapEdits().editor?.environment;

		if (cameraMode === "fly") {
			camera.rotation.set(pitch, yaw, 0);
		}

		if (canFlyMove()) {
			const f =
				Number(keys.has("KeyW") || keys.has("ArrowUp")) -
				Number(keys.has("KeyS") || keys.has("ArrowDown"));
			const r =
				Number(keys.has("KeyD") || keys.has("ArrowRight")) -
				Number(keys.has("KeyA") || keys.has("ArrowLeft"));

			if (f !== 0 || r !== 0 || keys.has("Space") || keys.has("KeyQ") || keys.has("ControlLeft")) {
				camera.getForwardRay(1).direction.normalizeToRef(forward);
				if (mode === "walk") forward.y = 0;
				if (forward.lengthSquared() > 1e-6) forward.normalize();
				Vector3.CrossToRef(forward, upAxis, right);
				if (right.lengthSquared() > 1e-6) right.normalize();

				delta.set(
					forward.x * f + right.x * r,
					forward.y * f + right.y * r,
					forward.z * f + right.z * r,
				);
				if (delta.lengthSquared() > 1) delta.normalize();
				const boost = keys.has("ShiftLeft") || keys.has("ShiftRight");
				const moveSpeed = (mode === "fly" ? speed : 7.5) * (boost ? 2.5 : 1);
				delta.scaleInPlace(dt * moveSpeed);

				if (mode === "fly") {
					camera.position.addInPlace(delta);
					const vertical =
						Number(keys.has("Space")) -
						Number(keys.has("ControlLeft") || keys.has("KeyQ"));
					camera.position.y += dt * moveSpeed * vertical;
				} else {
					const x = camera.position.x + delta.x;
					const z = camera.position.z + delta.z;
					const curH = terrainHeight(camera.position.x, camera.position.z);
					if (
						!isBlocked(x, camera.position.z, 0.65) &&
						Math.abs(terrainHeight(x, camera.position.z) - curH) < 0.75
					) {
						camera.position.x = x;
					}
					if (
						!isBlocked(camera.position.x, z, 0.65) &&
						Math.abs(terrainHeight(camera.position.x, z) - curH) < 0.75
					) {
						camera.position.z = z;
					}
					camera.position.y =
						terrainHeight(camera.position.x, camera.position.z) + 1.65;
				}
			}
		}

		// Fog density respecting user toggle & environment setting
		const baseFog = showFog ? (mode === "fly" ? 0.00085 : 0.0028) : 0;
		scene.fogDensity = baseFog * (env?.fog ?? 1);

		const status = world.metadata.cityAssets;
		q(".dev-loading").textContent = status
			? `${status.loaded} / ${status.total} models · ${OBSTACLES.length} placements${status.failed.length ? ` · ${status.failed.length} failed` : ""}`
			: "Preparing map";

		if (now > nextStatus) {
			nextStatus = now + 500;
			updateStatsHud();
			q("[data-position]").textContent =
				`${mode.toUpperCase()} / ${regionAt(camera.position.x, camera.position.z).name} / X ${camera.position.x.toFixed(1)} Y ${camera.position.y.toFixed(1)} Z ${camera.position.z.toFixed(1)}`;
			q("[data-stats]").textContent =
				`${Math.round(engine.getFps())} FPS · ${instrumentation.drawCallsCounter?.current ?? 0} draws · ${OBSTACLES.length} props`;
		}

		renderEnvironment(engine, scene, camera);
	});

	window.mapDev = {
		get camera() {
			return camera;
		},
		scene,
		engine,
		renderer: { domElement: canvas },
		get world() {
			return world;
		},
		get editor() {
			return editor;
		},
		get mode() {
			return mode;
		},
		get freecam() {
			return freecam;
		},
		setFreecam,
		setMode,
		jump,
		get selected() {
			return selected;
		},
	};
}

function buildCollisionLines(scene, selected = null) {
	const lines = [];
	const edges = [
		[0, 1],
		[1, 3],
		[3, 2],
		[2, 0],
		[4, 5],
		[5, 7],
		[7, 6],
		[6, 4],
		[0, 4],
		[1, 5],
		[2, 6],
		[3, 7],
	];

	for (const o of selected ? [selected] : OBSTACLES) {
		if (!o.blocking) continue;
		if (selected && o.collisionBoxes) {
			const scale = o.assetScale;
			const yaw = o.assetYaw ?? 0;
			const c = Math.cos(yaw);
			const s = Math.sin(yaw);
			for (const [bx, by, bz, bw, bh, bd] of o.collisionBoxes) {
				const pts = [];
				for (const yy of [by - bh / 2, by + bh / 2]) {
					for (const zz of [bz - bd / 2, bz + bd / 2]) {
						for (const xx of [bx - bw / 2, bx + bw / 2]) {
							pts.push(
								new Vector3(
									o.x + scale * (xx * c + zz * s),
									(o.assetY ?? 0) + scale * yy,
									o.z + scale * (-xx * s + zz * c),
								),
							);
						}
					}
				}
				for (const [a, b] of edges) lines.push([pts[a], pts[b]]);
			}
			continue;
		}
		const pts = [];
		for (const y of [o.assetY ?? 0, o.h]) {
			for (const z of [o.z - o.d / 2, o.z + o.d / 2]) {
				for (const x of [o.x - o.w / 2, o.x + o.w / 2]) {
					pts.push(new Vector3(x, y, z));
				}
			}
		}
		for (const [a, b] of edges) lines.push([pts[a], pts[b]]);
	}

	if (!lines.length) return null;
	const mesh = MeshBuilder.CreateLineSystem(
		"devCollisionBounds",
		{ lines },
		scene,
	);
	mesh.color = Color3.FromHexString("#ff5cc6");
	mesh.alpha = 0.65;
	mesh.isPickable = false;
	return mesh;
}

function drawMap(canvas, position) {
	const ctx = canvas.getContext("2d");
	const size = canvas.width;
	const scale = size / (WORLD_HALF * 2);
	ctx.clearRect(0, 0, size, size);
	ctx.save();
	ctx.scale(scale, scale);
	ctx.translate(WORLD_HALF, WORLD_HALF);
	for (let z = -WORLD_HALF; z < WORLD_HALF; z += 5) {
		for (let x = -WORLD_HALF; x < WORLD_HALF; x += 5) {
			ctx.fillStyle = isWater(x, z) ? "#244a5b" : regionAt(x, z).color;
			ctx.fillRect(x, z, 5, 5);
		}
	}
	ctx.lineCap = "round";
	for (const road of getMapRoads()) {
		ctx.beginPath();
		road.points.forEach(([x, z], i) =>
			i ? ctx.lineTo(x, z) : ctx.moveTo(x, z),
		);
		ctx.lineWidth = road.width;
		ctx.strokeStyle = "#a4adb0";
		ctx.stroke();
	}
	ctx.fillStyle = "#d5dacf";
	for (const o of OBSTACLES) {
		if (o.blocking) ctx.fillRect(o.x - o.w / 2, o.z - o.d / 2, o.w, o.d);
	}
	ctx.font = "bold 17px Arial";
	ctx.textAlign = "center";
	ctx.fillStyle = "#f1f7ec";
	for (const r of REGIONS) ctx.fillText(r.name, r.x, r.z - 70);
	for (const o of getMapEdits().editor?.objects ?? []) {
		if (o.type === "prop" || o.type === "group") continue;
		const category = ["loot", "ammo", "chest", "supply"].includes(o.type)
			? "loot"
			: o.type === "spawn"
				? "spawn"
				: o.type === "storm"
					? "storm"
					: null;
		if (
			category &&
			canvas.parentElement.querySelector(`[data-map-overlay="${category}"]`)
				?.checked === false
		)
			continue;
		ctx.lineWidth = 1;
		if (category === "loot") {
			const gradient = ctx.createRadialGradient(o.x, o.z, 0, o.x, o.z, 30);
			gradient.addColorStop(0, "#ffb84c88");
			gradient.addColorStop(1, "#ffb84c00");
			ctx.fillStyle = gradient;
			ctx.fillRect(o.x - 30, o.z - 30, 60, 60);
		}
		ctx.strokeStyle =
			o.type === "storm"
				? "#b88aff"
				: o.type === "loot"
					? "#ffb84c"
					: "#38bdf8";
		ctx.fillStyle = ctx.strokeStyle;
		ctx.beginPath();
		ctx.arc(
			o.x,
			o.z,
			Math.max(2, Number(o.properties.radius) || 4),
			0,
			Math.PI * 2,
		);
		ctx.stroke();
		if (o.type === "poi") ctx.fillText(o.name, o.x, o.z);
	}
	ctx.beginPath();
	ctx.arc(position.x, position.z, 6, 0, Math.PI * 2);
	ctx.fillStyle = "#ffe375";
	ctx.fill();
	ctx.restore();
}
