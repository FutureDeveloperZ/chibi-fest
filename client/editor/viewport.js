import * as THREE from "three";
import { TransformControls } from "three/addons/controls/TransformControls.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { createEditorMarkers } from "./markers.js";
import { editorStorm } from "../../shared/editor-gameplay.js";
import { terrainHeight } from "../../shared/world.js";
export function attachEditorViewport(
	adapter,
	{ scene, camera, canvas, renderer, getPosition, onMode },
) {
	const markers = createEditorMarkers(scene, () => adapter.exportMap());
	const dummy = new THREE.Object3D();
	const ghost = new THREE.Mesh(
		new THREE.BoxGeometry(1, 1, 1),
		new THREE.MeshBasicMaterial({
			color: 0x70c7ff,
			transparent: true,
			opacity: 0.25,
			depthWrite: false,
		}),
	);
	ghost.visible = false;
	scene.add(ghost);
	let ghostAsset = null;
	adapter.events.on("asset-ghost", (asset) => {
		ghostAsset = asset;
		ghost.visible = Boolean(asset);
		if (asset) ghost.scale.set(asset.size.x, asset.size.y, asset.size.z);
	});
	let lobbyOrbit = null;
	if (adapter.profile === "lobby") {
		adapter.tools.register("camera-orbit", () => {
			camera.userData.editorOverride = true;
			lobbyOrbit ??= new OrbitControls(camera, canvas);
			lobbyOrbit.enabled = true;
			lobbyOrbit.target.set(0, 1, 0);
		});
		adapter.tools.register("camera-fly", () => {
			if (lobbyOrbit) lobbyOrbit.enabled = false;
			camera.userData.editorOverride = false;
		});
		adapter.events.on("camera-focus", (target) => {
			camera.userData.editorOverride = true;
			if (lobbyOrbit) {
				lobbyOrbit.target.set(target.x, target.y, target.z);
				lobbyOrbit.update();
			}
		});
	}
	scene.add(dummy);
	const gizmo = new TransformControls(camera, canvas);
	scene.add(gizmo.getHelper());
	let selected = null,
		frame = 0,
		editing = true;
	let boxStart = null;
	const stormPreview = new THREE.Mesh(
		new THREE.RingGeometry(0.993, 1, 96),
		new THREE.MeshBasicMaterial({
			color: 0xb88aff,
			side: THREE.DoubleSide,
			depthTest: false,
			transparent: true,
			opacity: 0.8,
		}),
	);
	stormPreview.rotation.x = -Math.PI / 2;
	stormPreview.visible = false;
	scene.add(stormPreview);
	let stormStart = 0;
	adapter.tools.register("storm-preview", () => {
		stormPreview.visible = !stormPreview.visible;
		stormStart = performance.now();
	});
	let measuring = false,
		measureStart = null;
	const ruler = new THREE.Line(
		new THREE.BufferGeometry(),
		new THREE.LineBasicMaterial({ color: 0xffd166, depthTest: false }),
	);
	scene.add(ruler);
	adapter.tools.register("measure", () => {
		measuring = !measuring;
		measureStart = null;
		adapter.events.emit(
			"command",
			measuring ? "Click two ground points to measure" : "Measure disabled",
		);
	});
	canvas.addEventListener(
		"pointerdown",
		(e) => {
			if (!measuring || e.button !== 0) return;
			e.stopImmediatePropagation();
			const rect = canvas.getBoundingClientRect(),
				ray = new THREE.Raycaster();
			ray.setFromCamera(
				new THREE.Vector2(
					((e.clientX - rect.left) / rect.width) * 2 - 1,
					(-(e.clientY - rect.top) / rect.height) * 2 + 1,
				),
				camera,
			);
			const p = new THREE.Vector3();
			if (
				!ray.ray.intersectPlane(
					new THREE.Plane(new THREE.Vector3(0, 1, 0), 0),
					p,
				)
			)
				return;
			if (!measureStart) measureStart = p;
			else {
				ruler.geometry.dispose();
				ruler.geometry = new THREE.BufferGeometry().setFromPoints([
					measureStart,
					p,
				]);
				adapter.events.emit(
					"command",
					`${measureStart.distanceTo(p).toFixed(2)} m`,
				);
				measureStart = null;
			}
		},
		true,
	);
	const box = document.createElement("div");
	box.style.cssText =
		"position:fixed;border:1px solid #70c7ff;background:#70c7ff22;pointer-events:none;z-index:100;display:none";
	document.body.append(box);
	const grid = new THREE.GridHelper(2400, 240, 0x526b82, 0x344352);
	canvas.addEventListener("pointermove", (e) => {
		const rect = canvas.getBoundingClientRect(),
			ray = new THREE.Raycaster();
		ray.setFromCamera(
			new THREE.Vector2(
				((e.clientX - rect.left) / rect.width) * 2 - 1,
				(-(e.clientY - rect.top) / rect.height) * 2 + 1,
			),
			camera,
		);
		const point = new THREE.Vector3();
		if (
			ray.ray.intersectPlane(
				new THREE.Plane(new THREE.Vector3(0, 1, 0), 0),
				point,
			)
		)
			adapter.cursor = { x: point.x, z: point.z };
	});
	canvas.addEventListener("contextmenu", (e) => {
		if (editing && e.ctrlKey) {
			e.preventDefault();
			adapter.events.emit("context", { x: e.clientX, y: e.clientY });
		}
	});
	grid.position.y = 0.04;
	grid.material.transparent = true;
	grid.material.opacity = 0.3;
	scene.add(grid);
	function select(id) {
		const document = adapter.exportMap().editor;
		const target = document?.objects.find((o) => o.id === id);
		if (
			target &&
			document.layers.some((l) => l.id === target.layer && l.locked)
		)
			return;
		selected = id;
		const o = adapter.exportMap().editor?.objects.find((o) => o.id === id);
		if (o) {
			dummy.position.set(o.x, o.y, o.z);
			dummy.rotation.set(0, o.yaw, 0);
			dummy.scale.setScalar(o.scale);
			gizmo.attach(dummy);
		} else gizmo.detach();
		adapter.events.emit("selection", id);
	}
	gizmo.addEventListener("mouseUp", async () => {
		if (!selected) return;
		const d = adapter.exportMap(),
			o = d.editor.objects.find((o) => o.id === selected);
		if (!o) return;
		Object.assign(o, {
			x: dummy.position.x,
			y: dummy.position.y,
			z: dummy.position.z,
			scale: Math.max(0.05, Math.min(12, dummy.scale.x)),
			yaw: dummy.rotation.y,
		});
		await adapter.loadMap(d, { propagateGroups: true });
	});
	canvas.addEventListener("dragover", (e) => {
		e.preventDefault();
		if (!ghostAsset) return;
		const rect = canvas.getBoundingClientRect(),
			ray = new THREE.Raycaster();
		ray.setFromCamera(
			new THREE.Vector2(
				((e.clientX - rect.left) / rect.width) * 2 - 1,
				(-(e.clientY - rect.top) / rect.height) * 2 + 1,
			),
			camera,
		);
		const point = new THREE.Vector3();
		if (
			ray.ray.intersectPlane(
				new THREE.Plane(new THREE.Vector3(0, 1, 0), 0),
				point,
			)
		)
			ghost.position.set(point.x, ghostAsset.size.y / 2, point.z);
	});
	canvas.addEventListener("drop", (e) => {
		ghost.visible = false;
		e.preventDefault();
		const id = e.dataTransfer.getData("application/x-wv-asset");
		if (!id) return;
		const rect = canvas.getBoundingClientRect(),
			ray = new THREE.Raycaster();
		ray.setFromCamera(
			new THREE.Vector2(
				((e.clientX - rect.left) / rect.width) * 2 - 1,
				(-(e.clientY - rect.top) / rect.height) * 2 + 1,
			),
			camera,
		);
		const point = new THREE.Vector3();
		if (
			ray.ray.intersectPlane(
				new THREE.Plane(new THREE.Vector3(0, 1, 0), 0),
				point,
			)
		)
			void adapter.tools.run("asset-place", id, point.x, point.z);
	});
	const ray = new THREE.Raycaster(),
		pointer = new THREE.Vector2();
	canvas.addEventListener("pointerdown", (e) => {
		if (!editing || e.button !== 0 || gizmo.axis) return;
		const r = canvas.getBoundingClientRect();
		pointer.set(
			((e.clientX - r.left) / r.width) * 2 - 1,
			(-(e.clientY - r.top) / r.height) * 2 + 1,
		);
		ray.setFromCamera(pointer, camera);
		const hit = ray
			.intersectObjects(scene.children, true)
			.find((h) => h.object.userData.editorObject);
		if (hit) select(hit.object.userData.editorObject);
	});
	adapter.tools.register("focus", () => {
		const o = adapter
			.exportMap()
			.editor?.objects.find((o) => o.id === selected);
		if (o) {
			camera.position.set(o.x + 12, o.y + 12, o.z + 12);
			camera.lookAt(o.x, o.y, o.z);
			adapter.events.emit("camera-focus", { x: o.x, y: o.y, z: o.z });
		}
	});
	adapter.tools.register("grid", () => (grid.visible = !grid.visible));
	adapter.tools.register("thumbnail", async () => {
		if (!renderer) throw Error("Viewport renderer unavailable");
		renderer.render(scene, camera);
		const thumbnail = document.createElement("canvas");
		thumbnail.width = 320;
		thumbnail.height = 180;
		thumbnail.getContext("2d").drawImage(canvas, 0, 0, 320, 180);
		const d = adapter.exportMap();
		d.editor.metadata.thumbnail = thumbnail.toDataURL("image/jpeg", 0.7);
		await adapter.loadMap(d);
	});
	adapter.tools.register("surface-snap", async () => {
		const d = adapter.exportMap(),
			o = d.editor.objects.find((o) => o.id === selected);
		if (o) {
			o.y = terrainHeight(o.x, o.z);
			await adapter.loadMap(d, { propagateGroups: true });
			select(selected);
		}
	});
	for (const [name, offset] of [
		["front-view", [0, 10, 35]],
		["side-view", [35, 10, 0]],
	])
		adapter.tools.register(name, () => {
			if (adapter.tools.tools.has("camera-orbit"))
				adapter.tools.run("camera-orbit");
			const target = adapter
				.exportMap()
				.editor.objects.find((o) => o.id === selected) ?? { x: 0, y: 0, z: 0 };
			camera.position.set(
				target.x + offset[0],
				target.y + offset[1],
				target.z + offset[2],
			);
			camera.lookAt(target.x, target.y, target.z);
			adapter.events.emit("camera-focus", target);
		});
	adapter.tools.register("top", () => {
		if (adapter.profile === "lobby") camera.userData.editorOverride = true;
		const p = getPosition?.() ?? camera.position;
		camera.position.set(p.x, 500, p.z + 0.01);
		camera.lookAt(p.x, 0, p.z);
	});
	adapter.tools.register("space", () =>
		gizmo.setSpace(gizmo.space === "world" ? "local" : "world"),
	);
	adapter.tools.register("snap", () => {
		const enabled = !gizmo.translationSnap;
		gizmo.setTranslationSnap(enabled ? 1 : null);
		gizmo.setRotationSnap(enabled ? Math.PI / 12 : null);
		gizmo.setScaleSnap(enabled ? 0.1 : null);
	});
	adapter.tools.register("place-here", async () => {
		if (!selected) return;
		const p = getPosition?.() ?? camera.position,
			d = adapter.exportMap(),
			o = d.editor.objects.find((o) => o.id === selected);
		Object.assign(o, { x: p.x, y: 0, z: p.z });
		await adapter.loadMap(d, { propagateGroups: true });
		select(selected);
	});
	canvas.addEventListener(
		"pointerdown",
		(e) => {
			if (!editing || !e.altKey || e.button !== 0) return;
			e.stopImmediatePropagation();
			boxStart = { x: e.clientX, y: e.clientY };
			box.style.display = "block";
			canvas.setPointerCapture(e.pointerId);
		},
		true,
	);
	canvas.addEventListener("pointermove", (e) => {
		if (!boxStart) return;
		Object.assign(box.style, {
			left: Math.min(e.clientX, boxStart.x) + "px",
			top: Math.min(e.clientY, boxStart.y) + "px",
			width: Math.abs(e.clientX - boxStart.x) + "px",
			height: Math.abs(e.clientY - boxStart.y) + "px",
		});
	});
	canvas.addEventListener("pointerup", (e) => {
		if (!boxStart) return;
		const rect = canvas.getBoundingClientRect(),
			minX = Math.min(boxStart.x, e.clientX),
			maxX = Math.max(boxStart.x, e.clientX),
			minY = Math.min(boxStart.y, e.clientY),
			maxY = Math.max(boxStart.y, e.clientY);
		const ids = [];
		for (const o of adapter.exportMap().editor.objects) {
			const p = new THREE.Vector3(o.x, o.y, o.z).project(camera),
				x = rect.left + ((p.x + 1) / 2) * rect.width,
				y = rect.top + ((1 - p.y) / 2) * rect.height;
			if (
				p.z >= -1 &&
				p.z <= 1 &&
				x >= minX &&
				x <= maxX &&
				y >= minY &&
				y <= maxY
			)
				ids.push(o.id);
		}
		adapter.events.emit("selection-set", ids);
		boxStart = null;
		box.style.display = "none";
	});
	adapter.events.on("select", select);
	adapter.events.on("camera", (next) => {
		camera = next;
		gizmo.camera = next;
	});
	adapter.events.on("state", (state) => {
		editing = state === "Editing";
		grid.visible = editing;
		gizmo.enabled = editing;
		onMode?.(state);
	});
	const key = (e) => {
		if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
		if (e.code === "KeyF") adapter.tools.run("focus");
		if (["Digit1", "Digit2", "Digit3"].includes(e.code))
			gizmo.setMode(
				{ Digit1: "translate", Digit2: "rotate", Digit3: "scale" }[e.code],
			);
	};
	window.addEventListener("keydown", key);
	let nextMarkerUpdate = 0;
	function draw(now) {
		if (lobbyOrbit?.enabled) lobbyOrbit.update();
		if (stormPreview.visible) {
			const phase = editorStorm(((now - stormStart) / 1000) * 5);
			if (phase) {
				stormPreview.position.set(phase.x, 1, phase.z);
				stormPreview.scale.setScalar(Math.max(0.1, phase.radius));
			}
		}
		if (now > nextMarkerUpdate) {
			markers.update();
			nextMarkerUpdate = now + 400;
		}
		frame = requestAnimationFrame(draw);
	}
	draw();
	return {
		select,
		dispose() {
			ghost.geometry.dispose();
			ghost.material.dispose();
			scene.remove(ghost);
			lobbyOrbit?.dispose();
			stormPreview.geometry.dispose();
			stormPreview.material.dispose();
			scene.remove(stormPreview);
			ruler.geometry.dispose();
			ruler.material.dispose();
			scene.remove(ruler);
			cancelAnimationFrame(frame);
			markers.dispose();
			gizmo.dispose();
			grid.geometry.dispose();
			grid.material.dispose();
			scene.remove(grid, dummy);
			window.removeEventListener("keydown", key);
			box.remove();
		},
	};
}
