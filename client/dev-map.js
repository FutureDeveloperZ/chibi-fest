import { renderEnvironment } from "./editor/environment-render.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { getMapEdits } from "../shared/map-edit-state.js";
import { createMapEditor } from "./map-editor.js";
import * as THREE from "three";
import "./dev-map.css";
import { createWorld } from "./world.js";
import {
	OBSTACLES,
	WORLD_HALF,
	terrainHeight,
	isBlocked,
} from "../shared/world.js";
import {
	REGIONS,
	getMapRoads,
	regionAt,
	isWater,
} from "../shared/region-map.js";
import { CITY_ASSETS } from "../shared/city-assets.js";

export function openMapDev(root) {
	root.className = "map-dev";
	root.innerHTML = `<header class="dev-header"><h1>WINGS OF VICTORY</h1><small>MAP DEV / SURFACE 01</small><a href="/dev/lobby">Lobby editor</a><a href="/">Return to lobby</a></header>
 <aside class="dev-controls"><p class="dev-eyebrow">Explore the surface</p><div class="dev-mode"><button data-mode="fly" aria-pressed="true">Spectator</button><button data-mode="walk" aria-pressed="false">Walking</button></div><div class="dev-regions"><button data-region="overview">Whole map<small>View the four-region layout</small></button>${REGIONS.map((r) => `<button data-region="${r.id}" style="--region:${r.color}">${r.name}<small>${r.description}</small></button>`).join("")}</div>
 <div class="dev-options"><label>Fly speed <input data-speed type="range" min="10" max="160" value="40"><output>40</output></label><label><input data-bounds type="checkbox"> Show collision bounds</label><label><input data-fog type="checkbox" checked> Distance haze</label><button data-map>Open map · M</button></div><p class="dev-eyebrow">Placement inspector</p><div class="dev-inspect">Click a prop to inspect its model and placement. Pink bounds show solid collision proxies.</div></aside>
 <section class="dev-view"><canvas aria-label="Map development viewport" tabindex="0"></canvas><div class="dev-loading" role="status">Preparing map…</div><button class="dev-look">Capture mouse</button><span class="dev-crosshair">+</span><div class="dev-help">WASD move · Right-drag look · Shift faster · Space / Q fly up / down · V switch mode · Click inspect · M map · Esc release mouse</div></section>
 <footer class="dev-footer"><span data-position>Loading surface</span><span data-stats>Local inspection · no active match</span></footer>
 <dialog class="dev-map-dialog"><header><h2>Surface / four regions</h2><button data-close-map>Close</button></header><canvas width="800" height="800" aria-label="Full development map"></canvas></dialog>`;
	const q = (s) => root.querySelector(s),
		canvas = q(".dev-view canvas"),
		renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
	renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
	renderer.toneMapping = THREE.ACESFilmicToneMapping;
	renderer.toneMappingExposure = 1.05;
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.autoUpdate = false;
	renderer.shadowMap.needsUpdate = true;
	const scene = new THREE.Scene();
	let world = createWorld(scene);
	let camera = new THREE.PerspectiveCamera(65, 1, 0.1, 2200);
	camera.rotation.order = "YXZ";
	let orbit = null;
	let cameraMode = "fly";
	let savedEditorCamera = null;
	let editor,
		editorBusy = false;
	let mode = "fly",
		yaw = 0,
		pitch = -0.65,
		speed = 40,
		last = performance.now(),
		look = false,
		previous = null,
		frames = 0,
		fps = 0,
		nextStatus = 0,
		selected = null;
	const keys = new Set(),
		raycaster = new THREE.Raycaster(),
		pointer = new THREE.Vector2(),
		forward = new THREE.Vector3(),
		right = new THREE.Vector3(),
		delta = new THREE.Vector3();
	const data = new Map(CITY_ASSETS.map((a) => [a.id, a]));
	const highlight = new THREE.Box3Helper(new THREE.Box3(), 0xffd975);
	highlight.visible = false;
	scene.add(highlight);
	let bounds = collisionLines();
	bounds.visible = false;
	scene.add(bounds);
	function refreshCollisionLines() {
		const visible = bounds.visible;
		scene.remove(bounds);
		bounds.geometry.dispose();
		bounds.material.dispose();
		bounds = collisionLines(selected);
		bounds.visible = visible;
		scene.add(bounds);
	}
	function safeSpot(x, z) {
		for (let radius = 0; radius < 100; radius += 3)
			for (let i = 0; i < 24; i++) {
				const angle = (i * Math.PI) / 12,
					nx = x + Math.cos(angle) * radius,
					nz = z + Math.sin(angle) * radius;
				if (!isBlocked(nx, nz, 0.7)) return [nx, nz];
			}
		return [0, 0];
	}
	function setMode(next) {
		mode = next;
		keys.clear();
		if (mode === "walk") {
			const [x, z] = safeSpot(camera.position.x, camera.position.z);
			camera.position.set(x, terrainHeight(x, z) + 1.65, z);
			pitch = Math.max(-0.5, Math.min(0.5, pitch));
		}
		for (const b of root.querySelectorAll("[data-mode]"))
			b.setAttribute("aria-pressed", String(b.dataset.mode === mode));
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
	function jump(id) {
		const [pos, target] = bookmarks[id];
		setMode("fly");
		camera.position.fromArray(pos);
		camera.lookAt(...target);
		yaw = camera.rotation.y;
		pitch = camera.rotation.x;
		previous = null;
	}
	jump("overview");
	for (const b of root.querySelectorAll("[data-mode]"))
		b.onclick = () => setMode(b.dataset.mode);
	for (const b of root.querySelectorAll("[data-region]"))
		b.onclick = () => jump(b.dataset.region);
	q("[data-speed]").oninput = (e) => {
		speed = Number(e.target.value);
		q("output").value = String(speed);
	};
	q("[data-bounds]").onchange = (e) => {
		bounds.visible = e.target.checked;
		if (bounds.visible) refreshCollisionLines();
	};
	q("[data-fog]").onchange = () => {};
	const mapDialog = q("dialog");
	for (const type of ["loot", "spawn", "storm"]) {
		const label = document.createElement("label"),
			input = document.createElement("input");
		input.type = "checkbox";
		input.checked = true;
		input.dataset.mapOverlay = type;
		input.onchange = () => drawMap(q("dialog canvas"), camera.position);
		label.append(input, document.createTextNode(type));
		mapDialog.querySelector("header").append(label);
	}
	q("dialog canvas").onclick = (e) => {
		const rect = e.target.getBoundingClientRect();
		const x = (((e.clientX - rect.left) / rect.width) * 2 - 1) * WORLD_HALF,
			z = (((e.clientY - rect.top) / rect.height) * 2 - 1) * WORLD_HALF;
		camera.position.set(
			x,
			mode === "walk"
				? terrainHeight(x, z) + 1.65
				: Math.max(20, camera.position.y),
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
		drawMap(q("dialog canvas"), camera.position);
		mapDialog.showModal();
	}
	function clear() {
		keys.clear();
		look = false;
		previous = null;
	}
	window.addEventListener("blur", clear);
	document.addEventListener("visibilitychange", () => {
		if (document.hidden) clear();
	});
	window.addEventListener("keydown", (e) => {
		if (
			e.target instanceof HTMLInputElement ||
			e.target instanceof HTMLSelectElement
		)
			return;
		if (e.code === "KeyM") {
			if (!e.repeat) toggleMap();
			e.preventDefault();
			return;
		}
		if (mapDialog.open) return;
		if (e.code === "KeyV" && !e.repeat)
			setMode(mode === "fly" ? "walk" : "fly");
		if (
			[
				"KeyW",
				"KeyA",
				"KeyS",
				"KeyD",
				"KeyQ",
				"Space",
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
		clear();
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
		} else if (e.button === 0) inspect(e);
	});
	window.addEventListener("pointerup", () => {
		look = false;
		previous = null;
	});
	canvas.addEventListener("pointercancel", clear);
	canvas.addEventListener("pointermove", (e) => {
		if (mapDialog.open) return;
		if (document.pointerLockElement === canvas) {
			yaw -= e.movementX * 0.0025;
			pitch -= e.movementY * 0.0025;
		} else if (look && previous) {
			yaw -= (e.clientX - previous.x) * 0.0025;
			pitch -= (e.clientY - previous.y) * 0.0025;
		}
		pitch = THREE.MathUtils.clamp(pitch, -1.5, 1.5);
		previous = { x: e.clientX, y: e.clientY };
	});
	function inspect(event) {
		if (editor?.gizmoActive || editor?.busy) return;
		const rect = canvas.getBoundingClientRect();
		pointer.set(
			document.pointerLockElement === canvas
				? 0
				: ((event.clientX - rect.left) / rect.width) * 2 - 1,
			document.pointerLockElement === canvas
				? 0
				: -((event.clientY - rect.top) / rect.height) * 2 + 1,
		);
		raycaster.setFromCamera(pointer, camera);
		const hit = raycaster
			.intersectObject(world, true)
			.find((h) => h.object.userData.placements);
		if (!hit) return;
		selected = hit.object.userData.placements[hit.instanceId];
		if (bounds.visible) refreshCollisionLines();
		const a = data.get(selected.assetId);
		highlight.box.set(
			new THREE.Vector3(
				selected.x - selected.visualW / 2,
				selected.assetY,
				selected.z - selected.visualD / 2,
			),
			new THREE.Vector3(
				selected.x + selected.visualW / 2,
				selected.h,
				selected.z + selected.visualD / 2,
			),
		);
		highlight.visible = true;
		q(".dev-inspect").replaceChildren();
		const title = document.createElement("strong");
		title.textContent = a.id;
		q(".dev-inspect").append(title);
		for (const text of [
			a.sourceMap + " / " + a.category,
			`Position ${selected.x.toFixed(1)}, ${selected.assetY.toFixed(1)}, ${selected.z.toFixed(1)}`,
			`Uniform scale ${selected.assetScale.toFixed(2)}`,
			selected.blocking
				? `${selected.collisionBoxes?.length ?? 1} fitted collision shapes`
				: "Decorative / no collision",
		]) {
			const row = document.createElement("div");
			row.textContent = text;
			q(".dev-inspect").append(row);
		}
		editor?.select(selected, event.shiftKey);
	}
	world.userData.assetsReady.then(() => {
		renderer.shadowMap.needsUpdate = true;
	});
	async function rebuild() {
		const old = world;
		old.userData.disposed = true;
		scene.remove(old);
		old.traverse((node) => {
			if (node.userData.sharedEnvironment) {
				node.dispose?.();
				return;
			}
			if (node.isMesh) {
				node.geometry?.dispose();
				for (const m of [].concat(node.material ?? [])) {
					m.map?.dispose();
					m.dispose();
				}
			}
		});
		scene.remove(bounds);
		bounds.geometry.dispose();
		bounds.material.dispose();
		bounds = collisionLines(selected);
		bounds.visible = q("[data-bounds]").checked;
		scene.add(bounds);
		highlight.visible = false;
		world = createWorld(scene);
		await world.userData.assetsReady;
		renderer.shadowMap.needsUpdate = true;
	}
	const nav = q(".dev-regions"),
		details = document.createElement("details");
	details.className = "dev-region-bookmarks";
	details.open = true;
	const summary = document.createElement("summary");
	summary.textContent = "Region bookmarks";
	nav.before(details);
	details.append(summary, nav);
	editor = createMapEditor({
		renderer,
		root,
		canvas,
		camera,
		scene,
		getWorld: () => world,
		rebuild,
		onPlaytest: (state) => {
			clear();
			if (state === "Playtest") {
				if (cameraMode !== "fly") changeCamera("fly");
				savedEditorCamera = {
					position: camera.position.clone(),
					yaw,
					pitch,
					mode,
				};
				setMode("walk");
			} else if (savedEditorCamera) {
				camera.position.copy(savedEditorCamera.position);
				yaw = savedEditorCamera.yaw;
				pitch = savedEditorCamera.pitch;
				mode = savedEditorCamera.mode;
				savedEditorCamera = null;
			}
		},
		onBusy: (value) => {
			editorBusy = value;
			clear();
		},
		onSelect: (o) => {
			selected = o;
			if (bounds.visible) refreshCollisionLines();
			highlight.visible = Boolean(o);
			if (o)
				highlight.box.set(
					new THREE.Vector3(o.x - o.visualW / 2, o.assetY, o.z - o.visualD / 2),
					new THREE.Vector3(o.x + o.visualW / 2, o.h, o.z + o.visualD / 2),
				);
		},
	});

	function changeCamera(kind) {
		const position = camera.position.clone();
		orbit?.dispose();
		orbit = null;
		cameraMode = kind;
		const aspect = canvas.clientWidth / canvas.clientHeight;
		if (kind === "top") {
			camera = new THREE.OrthographicCamera(
				-400 * aspect,
				400 * aspect,
				400,
				-400,
				0.1,
				2500,
			);
			camera.position.set(position.x, 600, position.z);
			camera.up.set(0, 0, -1);
			camera.lookAt(position.x, 0, position.z);
		} else {
			camera = new THREE.PerspectiveCamera(65, aspect, 0.1, 2200);
			camera.position.copy(position);
			camera.rotation.set(pitch, yaw, 0, "YXZ");
		}
		if (kind !== "fly") {
			orbit = new OrbitControls(camera, canvas);
			orbit.target.set(position.x, 0, position.z);
			orbit.enableRotate = kind !== "top";
			orbit.update();
		}
		editor.adapter.events.emit("camera", camera);
	}
	editor.adapter.tools.register("camera-top", () => changeCamera("top"));
	editor.adapter.tools.register("camera-orbit", () => changeCamera("orbit"));
	editor.adapter.tools.register("camera-fly", () => changeCamera("fly"));
	editor.adapter.events.on("camera-focus", (target) => {
		yaw = camera.rotation.y;
		pitch = camera.rotation.x;
		if (orbit) {
			orbit.target.set(target.x, target.y, target.z);
			orbit.update();
		}
	});
	const resize = new ResizeObserver(() => {
		const w = canvas.clientWidth,
			h = canvas.clientHeight;
		renderer.setSize(w, h, false);
		camera.aspect = w / h;
		if (camera.isOrthographicCamera) {
			camera.left = (-400 * w) / h;
			camera.right = (400 * w) / h;
		}
		camera.updateProjectionMatrix();
	});
	resize.observe(q(".dev-view"));
	function draw(now) {
		const dt = Math.min(0.05, (now - last) / 1000);
		const env = getMapEdits().editor?.environment;
		if (env) {
			const lights = scene.userData.regionLights ?? [];
			if (lights[0]) lights[0].intensity = env.ambient * 1.8;
			if (lights[1]) {
				lights[1].intensity = env.sun * 2.1;
				const angle = ((env.time - 6) / 24) * Math.PI * 2;
				lights[1].position.set(
					Math.cos(angle) * 260,
					Math.sin(angle) * 260,
					-180,
				);
			}
		}
		last = now;
		if (cameraMode === "fly") camera.rotation.set(pitch, yaw, 0, "YXZ");
		else orbit?.update();
		if (cameraMode === "fly" && !mapDialog.open && !editorBusy) {
			const f =
					Number(keys.has("KeyW") || keys.has("ArrowUp")) -
					Number(keys.has("KeyS") || keys.has("ArrowDown")),
				r =
					Number(keys.has("KeyD") || keys.has("ArrowRight")) -
					Number(keys.has("KeyA") || keys.has("ArrowLeft"));
			camera.getWorldDirection(forward);
			if (mode === "walk") forward.y = 0;
			forward.normalize();
			right.crossVectors(forward, camera.up).normalize();
			delta.copy(forward).multiplyScalar(f).addScaledVector(right, r);
			if (delta.lengthSq() > 1) delta.normalize();
			const boost = keys.has("ShiftLeft") || keys.has("ShiftRight");
			delta.multiplyScalar(
				dt * (mode === "fly" ? speed : 7.5) * (boost ? 2.5 : 1),
			);
			if (mode === "fly") {
				camera.position.add(delta);
				camera.position.y +=
					dt * speed * (Number(keys.has("Space")) - Number(keys.has("KeyQ")));
			} else {
				const x = camera.position.x + delta.x,
					z = camera.position.z + delta.z;
				if (
					!isBlocked(x, camera.position.z, 0.65) &&
					Math.abs(
						terrainHeight(x, camera.position.z) -
							terrainHeight(camera.position.x, camera.position.z),
					) < 0.75
				)
					camera.position.x = x;
				if (
					!isBlocked(camera.position.x, z, 0.65) &&
					Math.abs(
						terrainHeight(camera.position.x, z) -
							terrainHeight(camera.position.x, camera.position.z),
					) < 0.75
				)
					camera.position.z = z;
				camera.position.y =
					terrainHeight(camera.position.x, camera.position.z) + 1.65;
			}
		}
		scene.fog.density = q("[data-fog]").checked
			? mode === "fly"
				? 0.00085
				: 0.0028
			: 0;
		const status = world.userData.cityAssets;
		q(".dev-loading").textContent = status
			? `${status.loaded} / ${status.total} models · ${OBSTACLES.length} placements${status.failed.length ? " · " + status.failed.length + " failed" : ""}`
			: "Preparing map";
		frames++;
		if (now > nextStatus) {
			fps = frames;
			frames = 0;
			nextStatus = now + 1000;
			q("[data-position]").textContent =
				`${mode.toUpperCase()} / ${regionAt(camera.position.x, camera.position.z).name} / X ${camera.position.x.toFixed(1)} Y ${camera.position.y.toFixed(1)} Z ${camera.position.z.toFixed(1)}`;
			q("[data-stats]").textContent =
				`${fps} FPS · ${renderer.info.render.calls} draws · ${renderer.info.render.triangles.toLocaleString()} triangles · ${OBSTACLES.length} props`;
		}
		if (env && scene.fog) scene.fog.density *= env.fog;
		renderEnvironment(renderer, scene, camera);
	}
	renderer.setAnimationLoop(draw);
	// Read-only diagnostics for local QA and placement inspection.
	window.mapDev = {
		get camera() {
			return camera;
		},
		scene,
		get world() {
			return world;
		},
		get editor() {
			return editor;
		},
		get mode() {
			return mode;
		},
		setMode,
		jump,
		get selected() {
			return selected;
		},
		renderer,
	};
}
function collisionLines(selected = null) {
	const positions = [],
		edges = [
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
			const scale = o.assetScale,
				yaw = o.assetYaw ?? 0;
			const c = Math.cos(yaw),
				s = Math.sin(yaw);
			for (const [bx, by, bz, bw, bh, bd] of o.collisionBoxes) {
				const points = [];
				for (const yy of [by - bh / 2, by + bh / 2])
					for (const zz of [bz - bd / 2, bz + bd / 2])
						for (const xx of [bx - bw / 2, bx + bw / 2])
							points.push([
								o.x + scale * (xx * c + zz * s),
								(o.assetY ?? 0) + scale * yy,
								o.z + scale * (-xx * s + zz * c),
							]);
				for (const [a, b] of edges) positions.push(...points[a], ...points[b]);
			}
			continue;
		}
		const points = [];
		for (const y of [0, o.h])
			for (const z of [o.z - o.d / 2, o.z + o.d / 2])
				for (const x of [o.x - o.w / 2, o.x + o.w / 2]) points.push([x, y, z]);
		for (const [a, b] of edges) positions.push(...points[a], ...points[b]);
	}
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute(
		"position",
		new THREE.Float32BufferAttribute(positions, 3),
	);
	return new THREE.LineSegments(
		geometry,
		new THREE.LineBasicMaterial({
			color: 0xff5cc6,
			transparent: true,
			opacity: 0.6,
			depthTest: true,
		}),
	);
}
function drawMap(canvas, position) {
	const ctx = canvas.getContext("2d"),
		size = canvas.width,
		scale = size / (WORLD_HALF * 2);
	ctx.clearRect(0, 0, size, size);
	ctx.save();
	ctx.scale(scale, scale);
	ctx.translate(WORLD_HALF, WORLD_HALF);
	for (let z = -WORLD_HALF; z < WORLD_HALF; z += 5)
		for (let x = -WORLD_HALF; x < WORLD_HALF; x += 5) {
			ctx.fillStyle = isWater(x, z) ? "#244a5b" : regionAt(x, z).color;
			ctx.fillRect(x, z, 5, 5);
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
	for (const o of OBSTACLES)
		if (o.blocking) ctx.fillRect(o.x - o.w / 2, o.z - o.d / 2, o.w, o.d);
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
					: "#70c7ff";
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
