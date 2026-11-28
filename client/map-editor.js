import { parseEditorFile } from "./editor/import.js";
import { installPlaytest } from "./editor/playtest.js";
import { attachEditorViewport } from "./editor/viewport.js";
import * as THREE from "three";
import { EditorAdapter } from "./editor/core.js";
import { mountEditorShell } from "./editor/shell.js";
import { TransformControls } from "three/addons/controls/TransformControls.js";
import { CITY_ASSETS } from "../shared/city-assets.js";
import { OBSTACLES, terrainHeight, applyWorldEdits } from "../shared/world.js";
import { getMapEdits, emptyMapEdits } from "../shared/map-edit-state.js";
import { validateMapEdits } from "../shared/map-edit-validation.js";
import { getMapRoads } from "../shared/region-map.js";

const clone = (value) => structuredClone(value);
export function createMapEditor({
	root,
	canvas,
	renderer,
	camera,
	scene,
	getWorld,
	rebuild,
	onSelect,
	onBusy,
	onPlaytest,
}) {
	const panel = document.createElement("section");
	panel.className = "dev-editor";
	panel.innerHTML = `<details><summary>Map editor</summary><p class="dev-editor-note" role="status">Draft edits stay separate until applied.</p>
 <div class="dev-editor-tools">${[
		["select", "Select"],
		["place", "Place"],
		["raise", "Raise"],
		["lower", "Lower"],
		["flatten", "Flatten"],
		["smooth", "Smooth"],
		["scatter", "Scatter"],
		["noise", "Noise"],
		["grass", "Grass"],
		["sand", "Sand"],
		["rock", "Rock"],
		["snow", "Snow"],
		["road", "Road"],
		["water", "Water"],
		["land", "Land"],
 ]
		.map(
			([id, label]) =>
				`<button data-tool="${id}" aria-pressed="${id === "select"}">${label}</button>`,
		)
		.join("")}</div>
 <div class="dev-editor-palette"><input data-search placeholder="Search models…" aria-label="Search map models"><select data-category aria-label="Model category"><option value="">All categories</option></select><select data-asset size="6" aria-label="Model to place"></select><small data-asset-name></small></div>
 <details class="dev-edit-options"><summary>Brush and drawing</summary><label>Brush radius <input data-radius type="number" min="2" max="120" value="24"></label><label>Brush strength <input data-strength type="number" min=".1" max="8" step=".1" value="2"></label><label>Flatten height <input data-level type="number" min="-1" max="45" step=".5" value="0"></label><label>Road width <input data-road-width type="number" min="3" max="40" value="11"></label><button data-finish>Finish road / area · Enter</button><button data-cancel-drawing>Cancel drawing · Esc</button><select data-road-list aria-label="Road to remove"></select><button data-remove-road>Remove chosen road</button><select data-water-list aria-label="Water area to remove"></select><button data-remove-water>Remove chosen water / land area</button></details>
 <details class="dev-edit-transform"><summary>Selected prop transform</summary><p data-selected>No prop selected</p><div class="dev-transform-values">${["x", "y", "z", "scale", "yaw"].map((k) => `<label>${k === "yaw" ? "Yaw °" : k}<input data-value="${k}" type="number" step="${k === "scale" ? ".05" : ".5"}" aria-label="Prop ${k}"></label>`).join("")}</div><div class="dev-editor-actions"><button data-gizmo="translate">Move · 1</button><button data-gizmo="rotate">Rotate · 2</button><button data-gizmo="scale">Scale · 3</button></div><label><input data-snap type="checkbox"> Snap to 1m / 15°</label><label><input data-solid type="checkbox"> Solid collision</label><div class="dev-editor-actions"><button data-duplicate>Duplicate</button><button data-delete>Delete selected</button></div><label>Row count <input data-row-count type="number" min="1" max="30" value="5"></label><label>Row spacing <input data-row-spacing type="number" min="1" max="100" value="8"></label><label>Row direction ° <input data-row-direction type="number" value="0"></label><button data-row>Create prop row</button></details>
 <div class="dev-editor-actions"><button data-undo>Undo</button><button data-redo>Redo</button></div><div class="dev-editor-actions"><button data-save>Save draft</button><button data-load>Load draft</button></div><div class="dev-editor-actions"><button data-export>Export JSON</button><button data-import>Import JSON</button></div><input data-file type="file" accept="application/json,.json" hidden><button class="dev-editor-apply" data-apply>Apply to local game</button><small>Applying resets local matches. Drafts and exports preserve your edits.</small></details>`;
	root.querySelector(".dev-mode").after(panel);
	const q = (s) => panel.querySelector(s),
		note = q(".dev-editor-note");
	let adapter = null;
	let edits = clone(getMapEdits()),
		tool = "select",
		assetId = CITY_ASSETS[0].id,
		selectedIds = new Set(),
		selected = null,
		brush = false,
		lastBrush = null,
		strokeBefore = null,
		points = [],
		busy = false;
	const undo = [],
		redo = [],
		dummy = new THREE.Object3D();
	scene.add(dummy);
	const controls = new TransformControls(camera, canvas);
	controls.setSize(0.8);
	scene.add(controls.getHelper());
	controls.detach();
	const ring = new THREE.Mesh(
		new THREE.RingGeometry(0.95, 1, 64),
		new THREE.MeshBasicMaterial({
			color: 0xffdc74,
			side: THREE.DoubleSide,
			depthTest: false,
			transparent: true,
			opacity: 0.8,
		}),
	);
	ring.rotation.x = -Math.PI / 2;
	ring.visible = false;
	ring.renderOrder = 10;
	scene.add(ring);
	let drawing = new THREE.Line(
		new THREE.BufferGeometry(),
		new THREE.LineBasicMaterial({ color: 0xffdc74, depthTest: false }),
	);
	drawing.renderOrder = 11;
	scene.add(drawing);
	const raycaster = new THREE.Raycaster(),
		pointer = new THREE.Vector2(),
		pickPoint = new THREE.Vector3();
	const id = (prefix) => prefix + ":" + crypto.randomUUID();
	const notify = (text) => {
		note.textContent = text;
		adapter?.events.emit("command", text);
	};
	function remember(previous = edits) {
		undo.push(clone(previous));
		redo.length = 0;
	}
	function autosave() {
		try {
			localStorage.setItem("wv-map-draft", JSON.stringify(edits));
		} catch {
			notify(
				"Draft is too large for browser storage. Use Save draft or Export JSON.",
			);
		}
	}
	function refreshLists() {
		const roads = q("[data-road-list]");
		roads.replaceChildren(new Option("Choose road…", ""));
		for (const r of getMapRoads()) roads.add(new Option(r.id, r.id));
		const water = q("[data-water-list]");
		water.replaceChildren(new Option("Choose water / land area…", ""));
		for (const [i, a] of edits.water.entries())
			water.add(
				new Option(`${a.water ? "Water" : "Land"} area ${i + 1}`, a.id),
			);
		q("[data-undo]").disabled = !(adapter
			? adapter.timeline.done.length
			: undo.length);
		q("[data-redo]").disabled = !(adapter
			? adapter.timeline.future.length
			: redo.length);
	}
	async function renderEdits() {
		busy = true;
		onBusy(true);
		controls.detach();
		try {
			applyWorldEdits(edits);
			await rebuild();
			selected = OBSTACLES.find((o) => selectedIds.has(o.id)) ?? null;
			updateSelection();
			refreshLists();
			autosave();
			adapter?.observe("Map edit");
		} finally {
			busy = false;
			onBusy(false);
		}
	}
	async function change(fn, message) {
		if (busy) return;
		remember();
		fn();
		await renderEdits();
		if (message) notify(message);
	}
	function select(o, additive = false) {
		if (adapter.state !== "Editing") return;
		if (!additive) selectedIds.clear();
		if (o) selectedIds.add(o.id);
		selected = o;
		updateSelection();
	}
	function updateSelection() {
		const record = edits.editor.objects.find((o) => o.id === selected?.id);
		if (
			record &&
			edits.editor.layers.some((l) => l.id === record.layer && l.locked)
		) {
			selected = null;
			selectedIds.clear();
		}
		onSelect(selected);
		q("[data-selected]").textContent = selected
			? `${selectedIds.size} selected · ${selected.assetId}`
			: "No prop selected";
		for (const field of panel.querySelectorAll(
			".dev-edit-transform input,.dev-edit-transform button",
		))
			field.disabled = !selected;
		if (!selected) {
			controls.detach();
			for (const field of panel.querySelectorAll("[data-value]"))
				field.value = "";
			return;
		}
		q(".dev-edit-transform").open = true;
		q("[data-solid]").checked = selected.blocking;
		for (const [key, value] of Object.entries({
			x: selected.x,
			y: selected.assetY,
			z: selected.z,
			scale: selected.assetScale,
			yaw: THREE.MathUtils.radToDeg(selected.assetYaw),
		}))
			q(`[data-value="${key}"]`).value = value.toFixed(2);
		dummy.position.set(selected.x, selected.assetY, selected.z);
		dummy.rotation.set(0, selected.assetYaw, 0);
		dummy.scale.setScalar(selected.assetScale);
		dummy.updateMatrixWorld();
		if (tool === "select") controls.attach(dummy);
		else controls.detach();
	}
	function setTool(value) {
		tool = value;
		ring.visible = false;
		points = [];
		updateDrawing();
		for (const b of panel.querySelectorAll("[data-tool]"))
			b.setAttribute("aria-pressed", String(b.dataset.tool === tool));
		updateSelection();
		notify(
			tool === "select"
				? "Click props to select. Shift-click selects several. Delete removes them."
				: tool === "place"
					? "Click the ground to place the chosen model."
					: ["road", "water", "land"].includes(tool)
						? "Click to draw points. Enter finishes; Escape cancels."
						: "Drag on the ground to sculpt. Undo restores the previous stroke.",
		);
	}
	for (const b of panel.querySelectorAll("[data-tool]"))
		b.onclick = () => setTool(b.dataset.tool);
	function palette() {
		const query = q("[data-search]").value.toLowerCase(),
			category = q("[data-category]").value;
		const options = CITY_ASSETS.filter(
			(a) =>
				(!category || a.category === category) &&
				(!query || (a.id + " " + a.sourceMap).toLowerCase().includes(query)),
		);
		const select = q("[data-asset]");
		select.replaceChildren(
			...options.map((a) => new Option(a.id.replace(/^f[cae]bg_/, ""), a.id)),
		);
		if (options.some((a) => a.id === assetId)) select.value = assetId;
		else assetId = options[0]?.id ?? null;
		q("[data-asset-name]").textContent = assetId ?? "No matching model";
	}
	for (const category of [
		...new Set(CITY_ASSETS.map((a) => a.category)),
	].sort())
		q("[data-category]").add(new Option(category, category));
	q("[data-search]").oninput = palette;
	q("[data-category]").onchange = palette;
	q("[data-asset]").onchange = (e) => {
		assetId = e.target.value;
		q("[data-asset-name]").textContent = assetId;
		setTool("place");
	};
	palette();
	for (const input of panel.querySelectorAll("[data-value]"))
		input.onchange = () => {
			if (!selected) return;
			const values = {};
			for (const field of panel.querySelectorAll("[data-value]"))
				values[field.dataset.value] = Number(field.value);
			values.yaw = THREE.MathUtils.degToRad(values.yaw);
			if (
				!Object.values(values).every(Number.isFinite) ||
				values.scale < 0.05 ||
				values.scale > 12
			)
				return notify("Enter a valid transform. Scale must be 0.05–12.");
			void change(() => {
				edits.props[selected.id] = { ...edits.props[selected.id], ...values };
			}, "Prop transform updated.");
		};
	for (const b of panel.querySelectorAll("[data-gizmo]"))
		b.onclick = () => {
			controls.setMode(b.dataset.gizmo);
			controls.showX = b.dataset.gizmo !== "rotate";
			controls.showZ = b.dataset.gizmo !== "rotate";
		};
	q("[data-snap]").onchange = (e) => {
		controls.setTranslationSnap(e.target.checked ? 1 : null);
		controls.setRotationSnap(e.target.checked ? Math.PI / 12 : null);
		controls.setScaleSnap(e.target.checked ? 0.1 : null);
	};
	q("[data-solid]").onchange = (e) => {
		if (selected)
			void change(() => {
				edits.props[selected.id] = {
					...edits.props[selected.id],
					blocking: e.target.checked,
				};
			}, "Collision setting updated.");
	};
	let beforeGizmo = null;
	const originalMatrices = new Map();
	controls.addEventListener("mouseDown", () => {
		beforeGizmo = clone(edits);
		originalMatrices.clear();
		for (const group of getWorld().children)
			for (const mesh of group.children) {
				if (!mesh.userData.placements) continue;
				const index = mesh.userData.placements.findIndex(
					(o) => o.id === selected?.id,
				);
				if (index >= 0) {
					const matrix = new THREE.Matrix4();
					mesh.getMatrixAt(index, matrix);
					originalMatrices.set(mesh, matrix);
				}
			}
		onBusy(true);
	});
	controls.addEventListener("objectChange", () => {
		if (!selected) return;
		const reference = selected.assetScale;
		const changed = dummy.scale
			.toArray()
			.reduce(
				(a, b) => (Math.abs(b - reference) > Math.abs(a - reference) ? b : a),
				reference,
			);
		const scale = Math.max(0.05, Math.min(12, changed));
		dummy.scale.setScalar(scale);
		dummy.updateMatrixWorld(true);
		for (const mesh of getWorld().children.flatMap((g) => g.children)) {
			if (!mesh.isInstancedMesh || !mesh.userData.placements) continue;
			const index = mesh.userData.placements.findIndex(
				(o) => o.id === selected.id,
			);
			if (index < 0) continue;
			// Move a temporary instance preview. A full shared rebuild commits on mouse-up.
			const matrix = originalMatrices.get(mesh);
			if (!matrix) continue;
			const original = new THREE.Matrix4().compose(
				new THREE.Vector3(selected.x, selected.assetY, selected.z),
				new THREE.Quaternion().setFromAxisAngle(
					new THREE.Vector3(0, 1, 0),
					selected.assetYaw,
				),
				new THREE.Vector3().setScalar(selected.assetScale),
			);
			const local = original.invert().multiply(matrix);
			mesh.setMatrixAt(index, dummy.matrix.clone().multiply(local));
			mesh.instanceMatrix.needsUpdate = true;
			mesh.computeBoundingSphere();
		}
	});
	controls.addEventListener("mouseUp", () => {
		onBusy(false);
		if (!selected || !beforeGizmo) return;
		remember(beforeGizmo);
		beforeGizmo = null;
		edits.props[selected.id] = {
			...edits.props[selected.id],
			x: dummy.position.x,
			y: dummy.position.y,
			z: dummy.position.z,
			scale: dummy.scale.x,
			yaw: dummy.rotation.y,
		};
		void renderEdits();
	});
	async function removeSelected() {
		if (!selectedIds.size) return;
		await change(() => {
			for (const id of selectedIds) {
				if (id.startsWith("custom:")) {
					edits.added = edits.added.filter((a) => a.id !== id);
					delete edits.props[id];
				} else edits.props[id] = { ...edits.props[id], removed: true };
			}
			selectedIds.clear();
			selected = null;
		}, "Selected props removed.");
	}
	async function copies(count, spacing, direction) {
		if (!selected) return;
		const source = { ...selected };
		await change(
			() => {
				for (let i = 1; i <= count; i++)
					edits.added.push({
						id: id("custom"),
						assetId: source.assetId,
						x: source.x + Math.cos(direction) * spacing * i,
						y: source.assetY,
						z: source.z + Math.sin(direction) * spacing * i,
						scale: source.assetScale,
						yaw: source.assetYaw,
						blocking: source.blocking,
					});
			},
			`${count} prop${count === 1 ? "" : "s"} added.`,
		);
	}
	q("[data-delete]").onclick = removeSelected;
	q("[data-duplicate]").onclick = () => copies(1, 3, 0);
	q("[data-row]").onclick = () =>
		copies(
			Math.max(1, Math.min(30, Number(q("[data-row-count]").value))),
			Math.max(1, Number(q("[data-row-spacing]").value)),
			THREE.MathUtils.degToRad(Number(q("[data-row-direction]").value)),
		);
	async function addAt(model, x, z) {
		if (!model) return;
		const a = CITY_ASSETS.find((a) => a.id === model);
		if (!a) return;
		const scale = Math.min(2, 25 / Math.max(a.size.x, a.size.z), 35 / a.size.y);
		const added = {
			id: id("custom"),
			assetId: model,
			x,
			z,
			scale,
			yaw: 0,
			blocking: !/grass|leaf|flower/.test(model),
		};
		await change(() => {
			edits.added.push(added);
			selectedIds = new Set([added.id]);
		}, "Prop placed. Select it to adjust the transform.");
	}
	function groundPoint(event) {
		const rect = canvas.getBoundingClientRect();
		pointer.set(
			document.pointerLockElement === canvas
				? 0
				: ((event.clientX - rect.left) / rect.width) * 2 - 1,
			document.pointerLockElement === canvas
				? 0
				: (-(event.clientY - rect.top) / rect.height) * 2 + 1,
		);
		raycaster.setFromCamera(pointer, camera);
		const ray = raycaster.ray;
		if (Math.abs(ray.direction.y) < 0.015) return null;
		let distance = -ray.origin.y / ray.direction.y;
		for (let i = 0; i < 6; i++) {
			ray.at(distance, pickPoint);
			distance =
				(terrainHeight(pickPoint.x, pickPoint.z) - ray.origin.y) /
				ray.direction.y;
		}
		if (distance < 0 || distance > 2200) return null;
		ray.at(distance, pickPoint);
		if (Math.max(Math.abs(pickPoint.x), Math.abs(pickPoint.z)) > 1100)
			return null;
		return pickPoint.clone();
	}
	function strokeAt(x, z) {
		const radius = Number(q("[data-radius]").value),
			strength = Number(q("[data-strength]").value);
		let level = Number(q("[data-level]").value);
		if (tool === "smooth")
			level =
				(terrainHeight(x - radius * 0.6, z) +
					terrainHeight(x + radius * 0.6, z) +
					terrainHeight(x, z - radius * 0.6) +
					terrainHeight(x, z + radius * 0.6)) /
				4;
		edits.terrain.push({
			x,
			z,
			radius: Math.max(2, Math.min(120, radius)),
			strength:
				tool === "lower"
					? -strength
					: tool === "smooth"
						? 0.35
						: tool === "flatten"
							? 1
							: strength,
			mode:
				tool === "noise"
					? "noise"
					: ["flatten", "smooth"].includes(tool)
						? "flatten"
						: "raise",
			level,
		});
		applyWorldEdits(edits);
		updateGroundPreview();
	}
	function updateGroundPreview() {
		const world = getWorld();
		for (const mesh of [
			world.getObjectByName("Shared height field"),
			...world.children.filter((o) => o.userData.terrainChunk),
		]) {
			const position = mesh.geometry.attributes.position;
			for (let i = 0; i < position.count; i++)
				position.setZ(
					i,
					terrainHeight(
						position.getX(i) + mesh.position.x,
						-position.getY(i) + mesh.position.z,
					),
				);
			position.needsUpdate = true;
			mesh.geometry.computeVertexNormals();
			mesh.geometry.computeBoundingSphere();
		}
	}

	canvas.addEventListener(
		"pointerdown",
		(event) => {
			if (
				adapter.state !== "Editing" ||
				event.button !== 0 ||
				tool === "select" ||
				busy
			)
				return;
			event.preventDefault();
			event.stopImmediatePropagation();
			const point = groundPoint(event);
			if (!point) return;
			if (["grass", "sand", "rock", "snow"].includes(tool)) {
				void change(
					() =>
						edits.paint.push({
							x: point.x,
							z: point.z,
							radius: Number(q("[data-radius]").value),
							texture: tool,
						}),
					"Terrain painted.",
				);
				return;
			}
			if (tool === "scatter") {
				const radius = Number(q("[data-radius]").value),
					count = Math.max(
						1,
						Math.min(100, Math.round(Number(q("[data-strength]").value) * 5)),
					);
				void change(() => {
					for (let i = 0; i < count; i++) {
						const angle = Math.random() * Math.PI * 2,
							r = Math.sqrt(Math.random()) * radius;
						edits.added.push({
							id: id("custom"),
							assetId,
							x: point.x + Math.cos(angle) * r,
							z: point.z + Math.sin(angle) * r,
							scale: 0.6 + Math.random() * 0.8,
							yaw: Math.random() * Math.PI * 2,
							blocking: !/grass|leaf|flower/.test(assetId),
						});
					}
				}, "Scatter placed.");
				return;
			}
			if (tool === "place") {
				void addAt(assetId, point.x, point.z);
				return;
			}
			if (["road", "water", "land"].includes(tool)) {
				points.push([point.x, point.z]);
				updateDrawing();
				return;
			}
			strokeBefore = clone(edits);
			brush = true;
			lastBrush = { x: point.x, z: point.z };
			canvas.setPointerCapture(event.pointerId);
			strokeAt(point.x, point.z);
		},
		true,
	);
	canvas.addEventListener("pointermove", (event) => {
		if (
			!["raise", "lower", "flatten", "smooth", "noise"].includes(tool) ||
			busy
		)
			return;
		const p = groundPoint(event);
		ring.visible = Boolean(p);
		if (!p) return;
		const radius = Number(q("[data-radius]").value);
		ring.position.set(p.x, p.y + 0.15, p.z);
		ring.scale.setScalar(radius);
		if (
			brush &&
			Math.hypot(p.x - lastBrush.x, p.z - lastBrush.z) >
				Math.max(2, radius * 0.25)
		) {
			strokeAt(p.x, p.z);
			lastBrush = { x: p.x, z: p.z };
		}
	});
	async function finishStroke() {
		if (!brush) return;
		brush = false;
		remember(strokeBefore);
		strokeBefore = null;
		await renderEdits();
		notify("Terrain stroke committed. Undo restores it.");
	}
	window.addEventListener("pointerup", finishStroke);
	canvas.addEventListener("pointercancel", finishStroke);
	function updateDrawing() {
		drawing.geometry.dispose();
		drawing.geometry = new THREE.BufferGeometry().setFromPoints(
			points.map(
				([x, z]) => new THREE.Vector3(x, terrainHeight(x, z) + 0.5, z),
			),
		);
	}
	async function drawRoad(points, width) {
		await change(
			() => edits.roads.push({ id: id("road"), points, width }),
			"Road added.",
		);
	}
	async function drawWater(points, water) {
		await change(
			() => edits.water.push({ id: id("area"), points, water }),
			water ? "Water area added." : "Land area added.",
		);
	}
	async function finishDrawing() {
		const min = tool === "road" ? 2 : 3;
		if (points.length < min) return notify(`Add at least ${min} points.`);
		const copy = clone(points);
		points = [];
		updateDrawing();
		if (tool === "road")
			await drawRoad(copy, Number(q("[data-road-width]").value));
		else await drawWater(copy, tool === "water");
	}
	q("[data-finish]").onclick = finishDrawing;
	q("[data-cancel-drawing]").onclick = () => {
		points = [];
		updateDrawing();
	};
	q("[data-remove-road]").onclick = () => {
		const value = q("[data-road-list]").value;
		if (!value) return;
		void change(() => {
			if (value.startsWith("base-road-")) edits.removedRoads.push(value);
			else edits.roads = edits.roads.filter((r) => r.id !== value);
		}, "Road removed.");
	};
	q("[data-remove-water]").onclick = () => {
		const value = q("[data-water-list]").value;
		if (value)
			void change(
				() => (edits.water = edits.water.filter((a) => a.id !== value)),
				"Area removed.",
			);
	};
	async function history(from, to) {
		if (adapter) return from === undo ? adapter.undo() : adapter.redo();
		if (!from.length || busy) return;
		to.push(clone(edits));
		edits = from.pop();
		selectedIds.clear();
		await renderEdits();
		notify("Draft history restored.");
	}
	q("[data-undo]").onclick = () => history(undo, redo);
	q("[data-redo]").onclick = () => history(redo, undo);
	async function request(path, options) {
		const response = await fetch(path, options);
		const value = await response.json();
		if (!response.ok) throw Error(value.error ?? "Map request failed");
		return value;
	}
	async function saveDraft() {
		const valid = validateMapEdits(edits);
		await request("/api/map-draft", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(valid),
		});
		notify("Draft saved on this machine.");
		return valid;
	}
	async function loadDraft() {
		const saved = await request("/api/map-draft");
		const value =
			saved ?? JSON.parse(localStorage.getItem("wv-map-draft") ?? "null");
		if (!value) return notify("No saved draft yet.");
		const valid = validateMapEdits(value);
		remember();
		edits = valid;
		selectedIds.clear();
		await renderEdits();
		notify("Saved draft loaded.");
	}
	async function applyLocal() {
		await saveDraft();
		await request("/api/map-apply", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: "{}",
		});
		notify("Applied to the local game. Local matches were reset.");
	}
	function report(action) {
		return () => {
			Promise.resolve()
				.then(action)
				.catch((error) => notify(error.message));
		};
	}
	q("[data-save]").onclick = report(saveDraft);
	q("[data-load]").onclick = report(loadDraft);
	q("[data-apply]").onclick = report(applyLocal);
	q("[data-export]").onclick = () => {
		const url = URL.createObjectURL(
				new Blob([JSON.stringify(edits, null, 2)], {
					type: "application/json",
				}),
			),
			link = document.createElement("a");
		link.href = url;
		link.download = "surface-map-draft.json";
		link.click();
		setTimeout(() => URL.revokeObjectURL(url), 1000);
	};
	q("[data-import]").onclick = () => q("[data-file]").click();
	q("[data-file]").onchange = report(async () => {
		const file = q("[data-file]").files[0];
		if (!file) return;
		const valid = await parseEditorFile("map", file);
		remember();
		edits = valid;
		selectedIds.clear();
		await renderEdits();
		notify("Layout JSON imported.");
		q("[data-file]").value = "";
	});
	window.addEventListener("keydown", (event) => {
		if (adapter.state !== "Editing") return;
		if (
			event.target instanceof HTMLInputElement ||
			event.target instanceof HTMLSelectElement ||
			root.querySelector("dialog[open]")
		)
			return;
		if (event.code === "Delete" || event.code === "Backspace") {
			event.preventDefault();
			void removeSelected();
		}
		if (event.code === "Enter" && ["road", "water", "land"].includes(tool)) {
			event.preventDefault();
			void finishDrawing();
		}
		if (event.code === "Escape") {
			points = [];
			updateDrawing();
		}
		if ((event.ctrlKey || event.metaKey) && event.code === "KeyZ") {
			event.preventDefault();
			void history(event.shiftKey ? redo : undo, event.shiftKey ? undo : redo);
		}
		if (["Digit1", "Digit2", "Digit3"].includes(event.code))
			controls.setMode(
				{ Digit1: "translate", Digit2: "rotate", Digit3: "scale" }[event.code],
			);
	});
	refreshLists();
	function editorDocument() {
		const value = clone(edits);
		value.editor.objects = value.editor.objects.filter(
			(o) => o.type !== "prop" || !value.props[o.id]?.removed,
		);
		const known = new Set(value.editor.objects.map((o) => o.id));
		for (const record of value.editor.objects) {
			const live = OBSTACLES.find((o) => o.id === record.id);
			if (record.type === "prop" && live)
				Object.assign(record, {
					x: live.x,
					y: live.assetY,
					z: live.z,
					scale: live.assetScale,
					yaw: live.assetYaw,
				});
		}
		for (const o of OBSTACLES)
			if (!known.has(o.id))
				value.editor.objects.push({
					id: o.id,
					name: o.assetId,
					type: "prop",
					layer: "default",
					tags: [],
					x: o.x,
					y: o.assetY,
					z: o.z,
					scale: o.assetScale,
					yaw: o.assetYaw,
					properties: { assetId: o.assetId },
				});
		return value;
	}
	adapter = new EditorAdapter({
		profile: "map",
		read: editorDocument,
		validate: validateMapEdits,
		write: async (value) => {
			remember();
			const previous = editorDocument();
			const retained = new Set(value.editor.objects.map((o) => o.id));
			for (const o of previous.editor.objects)
				if (o.type === "prop" && !retained.has(o.id))
					value.props[o.id] = { ...value.props[o.id], removed: true };
			for (const o of value.editor.objects)
				if (o.type === "prop" && !OBSTACLES.some((p) => p.id === o.id)) {
					const nextId = id("custom");
					o.id = nextId;
					value.added.push({
						id: nextId,
						assetId: o.properties.assetId,
						x: o.x,
						y: o.y,
						z: o.z,
						scale: o.scale,
						yaw: o.yaw,
						blocking: true,
					});
				}
			for (const o of value.editor.objects)
				if (o.type === "prop")
					value.props[o.id] = {
						...value.props[o.id],
						x: o.x,
						y: o.y,
						z: o.z,
						scale: o.scale,
						yaw: o.yaw,
					};
			edits = value;
			await renderEdits();
		},
		undo: () => history(undo, redo),
		redo: () => history(redo, undo),
	});
	adapter.events.on("camera", (next) => {
		camera = next;
		controls.camera = next;
	});
	attachEditorViewport(adapter, {
		scene,
		camera,
		canvas,
		renderer,
		onMode: onPlaytest,
	});
	adapter.events.on("history", () => {
		q("[data-undo]").disabled = !adapter.timeline.done.length;
		q("[data-redo]").disabled = !adapter.timeline.future.length;
	});
	installPlaytest(
		adapter,
		() => adapter.cursor ?? { x: camera.position.x, z: camera.position.z },
	);
	mountEditorShell(root, adapter);
	window.editorAdapter = adapter;
	return {
		adapter,
		select,
		setTool,
		addAt,
		removeSelected,
		saveDraft,
		loadDraft,
		applyLocal,
		drawRoad,
		drawWater,
		undo: () => history(undo, redo),
		redo: () => history(redo, undo),
		get edits() {
			return clone(edits);
		},
		get busy() {
			return busy;
		},
		get gizmoActive() {
			return Boolean(controls.axis) || controls.dragging;
		},
		sculptAt: async (x, z, strength = 2, radius = 24) => {
			await change(
				() =>
					edits.terrain.push({
						x,
						z,
						strength,
						radius,
						mode: "raise",
						level: 0,
					}),
				"Terrain updated.",
			);
		},
		moveSelected: async (values) => {
			if (selected)
				await change(() => {
					edits.props[selected.id] = { ...edits.props[selected.id], ...values };
				}, "Prop moved.");
		},
		reset: async () => {
			remember();
			edits = emptyMapEdits();
			selectedIds.clear();
			await renderEdits();
		},
	};
}
