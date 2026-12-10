import {
	defaultEditorDocument,
	defaultObjectProperties,
	OBJECT_TYPES,
} from "../../shared/editor-document.js";
import { validateScene } from "./validate.js";

const RAD_TO_DEG = 180 / Math.PI;
const DEG_TO_RAD = Math.PI / 180;
const round2 = (v) => Number((Number.isFinite(v) ? v : 0).toFixed(2));
const round1 = (v) => Number((Number.isFinite(v) ? v : 0).toFixed(1));

export function mountObjectTools(transformHost, sceneDrawerBody, adapter, report) {
	let selection = new Set();
	let clipboard = [];
	let gizmoState = { mode: "translate", space: "world", snap: false, grid: true };

	const doc = () =>
		adapter.lastSnapshot?.editor ??
		adapter.exportMap().editor ??
		defaultEditorDocument();

	async function change(name, fn) {
		try {
			const value = adapter.exportMap();
			value.editor ??= defaultEditorDocument();
			const locked = value.editor.objects
				.filter((o) =>
					value.editor.layers.some((l) => l.id === o.layer && l.locked),
				)
				.map((o) => structuredClone(o));
			fn(value.editor);
			for (const old of locked) {
				const at = value.editor.objects.findIndex((o) => o.id === old.id);
				if (at < 0) value.editor.objects.push(old);
				else value.editor.objects[at] = old;
			}
			await adapter.loadMap(value, { propagateGroups: true });
			refresh();
			report(name);
		} catch (e) {
			report(e.message);
		}
	}

	function field(parent, label, value, update, type = "text") {
		const row = document.createElement("label");
		const input = document.createElement("input");
		row.append(document.createTextNode(label));
		input.type = type;
		if (type === "number") input.step = "any";
		if (type === "checkbox") input.checked = Boolean(value);
		else input.value = value ?? "";
		input.onchange = () =>
			update(
				type === "checkbox"
					? input.checked
					: type === "number"
						? input.valueAsNumber
						: input.value,
			);
		row.append(input);
		parent.append(row);
	}

	function typeIcon(type) {
		const icons = {
			prop: "🧊",
			group: "📁",
			spawn: "🏁",
			storm: "⛈",
			poi: "📍",
			vehicle: "🚗",
			protection: "🛡",
			"kill-volume": "💀",
			"no-build": "🚫",
			"drop-route": "✈",
			hologram: "🔮",
			station: "🖥",
			light: "💡",
			sound: "🔊",
		};
		return icons[type] ?? "○";
	}

	// ═══════════════════════════════════════════════════════════════════════
	// BOTTOM-RIGHT COMPACT TRANSFORM CARD (.ed-transform-card)
	// ═══════════════════════════════════════════════════════════════════════
	const card = document.createElement("aside");
	card.className = "ed-transform-card";
	card.hidden = true;
	card.innerHTML = `
		<div class="ed-tc-header">
			<span class="ed-tc-title" data-tc-title>No Selection</span>
			<span class="ed-tc-badge" data-tc-badge>PROP</span>
			<button type="button" class="ed-tc-close" data-tc-deselect title="Done Editing (Enter)">×</button>
		</div>
		<div class="ed-tc-body" data-tc-single>
			<div class="ed-tc-grid3">
				<div class="ed-tc-axis">
					<span class="ed-tc-label axis-x">X Coords</span>
					<button type="button" class="ed-tc-step" data-step="x" data-dir="1">▲</button>
					<input type="number" step="0.5" data-field="x" aria-label="X Coordinate">
					<button type="button" class="ed-tc-step" data-step="x" data-dir="-1">▼</button>
				</div>
				<div class="ed-tc-axis">
					<span class="ed-tc-label axis-y">Y Coords</span>
					<button type="button" class="ed-tc-step" data-step="y" data-dir="1">▲</button>
					<input type="number" step="0.5" data-field="y" aria-label="Y Coordinate">
					<button type="button" class="ed-tc-step" data-step="y" data-dir="-1">▼</button>
				</div>
				<div class="ed-tc-axis">
					<span class="ed-tc-label axis-z">Z Coords</span>
					<button type="button" class="ed-tc-step" data-step="z" data-dir="1">▲</button>
					<input type="number" step="0.5" data-field="z" aria-label="Z Coordinate">
					<button type="button" class="ed-tc-step" data-step="z" data-dir="-1">▼</button>
				</div>
			</div>
			<div class="ed-tc-grid3">
				<div class="ed-tc-axis">
					<span class="ed-tc-label axis-x">X Rotation</span>
					<button type="button" class="ed-tc-step" data-step="pitch" data-dir="1">▲</button>
					<input type="number" step="5" data-field="pitch" aria-label="X Rotation (Pitch °)">
					<button type="button" class="ed-tc-step" data-step="pitch" data-dir="-1">▼</button>
				</div>
				<div class="ed-tc-axis">
					<span class="ed-tc-label axis-y">Y Rotation</span>
					<button type="button" class="ed-tc-step" data-step="yaw" data-dir="1">▲</button>
					<input type="number" step="5" data-field="yaw" aria-label="Y Rotation (Yaw °)">
					<button type="button" class="ed-tc-step" data-step="yaw" data-dir="-1">▼</button>
				</div>
				<div class="ed-tc-axis">
					<span class="ed-tc-label axis-z">Z Rotation</span>
					<button type="button" class="ed-tc-step" data-step="roll" data-dir="1">▲</button>
					<input type="number" step="5" data-field="roll" aria-label="Z Rotation (Roll °)">
					<button type="button" class="ed-tc-step" data-step="roll" data-dir="-1">▼</button>
				</div>
			</div>
			<div class="ed-tc-scale-row">
				<span class="ed-tc-scale-label">Scale</span>
				<button type="button" class="ed-tc-scale-btn" data-step="scale" data-dir="-1">−</button>
				<input type="number" step="0.1" min="0.05" max="12" data-field="scale" aria-label="Uniform Scale">
				<button type="button" class="ed-tc-scale-btn" data-step="scale" data-dir="1">+</button>
			</div>
			<div class="ed-tc-checks">
				<label><input type="checkbox" data-tc-collision> Collision</label>
				<label><input type="checkbox" data-tc-snap> Snap</label>
				<label><input type="checkbox" data-tc-grid checked> Grid</label>
			</div>
			<div class="ed-tc-actions">
				<button type="button" class="ed-btn-change" data-tc-change>Change Object</button>
				<button type="button" class="ed-btn-clone" data-tc-clone>Clone</button>
				<button type="button" class="ed-btn-delete" data-tc-delete>Delete</button>
			</div>
		</div>
		<div class="ed-tc-multi" data-tc-multi hidden>
			<p data-tc-multi-count>0 objects selected</p>
			<div class="ed-tc-actions">
				<button type="button" class="ed-btn-clone" data-tc-clone-multi>Clone All</button>
				<button type="button" class="ed-btn-delete" data-tc-delete-multi>Delete All</button>
			</div>
		</div>
	`;
	transformHost.append(card);

	const tcTitle = card.querySelector("[data-tc-title]");
	const tcBadge = card.querySelector("[data-tc-badge]");
	const tcSingle = card.querySelector("[data-tc-single]");
	const tcMulti = card.querySelector("[data-tc-multi]");
	const tcMultiCount = card.querySelector("[data-tc-multi-count]");
	const tcCollision = card.querySelector("[data-tc-collision]");
	const tcSnap = card.querySelector("[data-tc-snap]");
	const tcGrid = card.querySelector("[data-tc-grid]");
	const tcChangeBtn = card.querySelector("[data-tc-change]");

	const fieldInputs = {};
	for (const k of ["x", "y", "z", "pitch", "yaw", "roll", "scale"]) {
		fieldInputs[k] = card.querySelector(`[data-field="${k}"]`);
	}

	function getSingleSelected() {
		if (selection.size !== 1) return null;
		const [id] = selection;
		return doc().objects.find((o) => o.id === id) ?? null;
	}

	async function applyTransformPatch(o, patch) {
		const maxScale = adapter.profile === "lobby" ? 10 : 12;
		const next = {
			x: Math.max(-1200, Math.min(1200, patch.x ?? o.x)),
			y: Math.max(-1200, Math.min(1200, patch.y ?? o.y)),
			z: Math.max(-1200, Math.min(1200, patch.z ?? o.z)),
			pitch: patch.pitch ?? o.pitch ?? 0,
			yaw: patch.yaw ?? o.yaw ?? 0,
			roll: patch.roll ?? o.roll ?? 0,
			scale: Math.max(0.05, Math.min(maxScale, patch.scale ?? o.scale ?? 1)),
		};

		if (
			o.type === "prop" &&
			adapter.tools.tools.has("commit-prop-transform")
		) {
			try {
				await adapter.tools.run("commit-prop-transform", o.id, next);
				return;
			} catch (err) {
				report(err.message);
				return;
			}
		}

		await change("Update transform", (d) => {
			const obj = d.objects.find((item) => item.id === o.id);
			if (obj) Object.assign(obj, next);
		});
	}

	for (const key of ["x", "y", "z", "pitch", "yaw", "roll", "scale"]) {
		const isAngle = ["pitch", "yaw", "roll"].includes(key);
		fieldInputs[key].onchange = () => {
			const o = getSingleSelected();
			if (!o) return;
			const v = fieldInputs[key].valueAsNumber;
			if (!Number.isFinite(v)) return;
			void applyTransformPatch(o, {
				[key]: isAngle ? v * DEG_TO_RAD : v,
			});
		};
	}

	for (const btn of card.querySelectorAll("[data-step]")) {
		btn.onclick = (e) => {
			const o = getSingleSelected();
			if (!o) return;
			const key = btn.dataset.step;
			const dir = Number(btn.dataset.dir);
			const fine = e.shiftKey;
			if (["x", "y", "z"].includes(key)) {
				const delta = (fine ? 0.1 : 0.5) * dir;
				void applyTransformPatch(o, { [key]: (o[key] ?? 0) + delta });
			} else if (["pitch", "yaw", "roll"].includes(key)) {
				const deltaDeg = (fine ? 1 : 15) * dir;
				const currentDeg = (o[key] ?? 0) * RAD_TO_DEG;
				void applyTransformPatch(o, {
					[key]: (currentDeg + deltaDeg) * DEG_TO_RAD,
				});
			} else if (key === "scale") {
				const delta = (fine ? 0.02 : 0.1) * dir;
				void applyTransformPatch(o, { scale: (o.scale ?? 1) + delta });
			}
		};
	}

	tcCollision.onchange = () => {
		const o = getSingleSelected();
		if (!o || o.type !== "prop") return;
		if (adapter.tools.tools.has("set-prop-blocking")) {
			void adapter.tools.run("set-prop-blocking", o.id, tcCollision.checked);
		}
	};
	tcSnap.onchange = () => {
		if (adapter.tools.tools.has("snap")) void adapter.tools.run("snap");
	};
	tcGrid.onchange = () => {
		if (adapter.tools.tools.has("grid")) void adapter.tools.run("grid");
	};

	card.querySelector("[data-tc-deselect]").onclick = () => {
		adapter.events.emit("done-editing");
	};

	tcChangeBtn.onclick = () => {
		const o = getSingleSelected();
		if (!o || o.type !== "prop") return;
		adapter.events.emit("change-object-mode", { id: o.id, name: o.name });
	};

	const cloneSelected = async () => {
		if (!selection.size) return;
		if (
			selection.size === 1 &&
			adapter.tools.tools.has("clone-prop-selected")
		) {
			const o = getSingleSelected();
			if (o?.type === "prop") {
				await adapter.tools.run("clone-prop-selected");
				return;
			}
		}
		const newIds = [];
		await change("Clone selection", (d) => {
			for (const o of d.objects.filter((item) => selection.has(item.id))) {
				const nextId =
					adapter.profile === "map" && o.type === "prop"
						? `custom:${crypto.randomUUID()}`
						: crypto.randomUUID();
				newIds.push(nextId);
				d.objects.push({
					...structuredClone(o),
					id: nextId,
					x: o.x + 2,
					z: o.z + 2,
				});
			}
		});
		if (newIds.length) {
			selection = new Set(newIds);
			adapter.events.emit("select", newIds[0]);
			adapter.events.emit("selection-set", newIds);
		}
	};

	const deleteSelected = async () => {
		if (!selection.size) return;
		if (adapter.tools.tools.has("delete-map-selection")) {
			const hasNonProp = doc().objects.some(
				(o) => selection.has(o.id) && o.type !== "prop",
			);
			if (!hasNonProp) {
				await adapter.tools.run("delete-map-selection");
				selection.clear();
				adapter.events.emit("select", null);
				adapter.events.emit("selection-set", []);
				return;
			}
		}
		const toDelete = new Set(selection);
		selection.clear();
		await change("Delete selection", (d) => {
			d.objects = d.objects.filter((o) => !toDelete.has(o.id));
		});
		adapter.events.emit("select", null);
		adapter.events.emit("selection-set", []);
	};

	card.querySelector("[data-tc-clone]").onclick = () => void cloneSelected();
	card.querySelector("[data-tc-clone-multi]").onclick = () =>
		void cloneSelected();
	card.querySelector("[data-tc-delete]").onclick = () => void deleteSelected();
	card.querySelector("[data-tc-delete-multi]").onclick = () =>
		void deleteSelected();

	adapter.tools.register("clone-selected", cloneSelected);
	adapter.tools.register("delete-selection", deleteSelected);

	adapter.events.on("gizmo-state", (g) => {
		gizmoState = { ...gizmoState, ...g };
		tcSnap.checked = Boolean(gizmoState.snap);
		tcGrid.checked = Boolean(gizmoState.grid);
	});

	adapter.events.on("live-transform", (t) => {
		const o = getSingleSelected();
		if (!o || o.id !== t.id) return;
		fieldInputs.x.value = String(round2(t.x));
		fieldInputs.y.value = String(round2(t.y));
		fieldInputs.z.value = String(round2(t.z));
		fieldInputs.pitch.value = String(round1(t.pitch * RAD_TO_DEG));
		fieldInputs.yaw.value = String(round1(t.yaw * RAD_TO_DEG));
		fieldInputs.roll.value = String(round1(t.roll * RAD_TO_DEG));
		fieldInputs.scale.value = String(round2(t.scale));
	});

	// ═══════════════════════════════════════════════════════════════════════
	// ON-DEMAND SCENE & ENV DRAWER CONTENT
	// ═══════════════════════════════════════════════════════════════════════
	const scenePanel = document.createElement("div");
	scenePanel.className = "ed-scene-panel";
	scenePanel.innerHTML = `
		<details open>
			<summary>⊞ Scene Outliner</summary>
			<div class="outliner-search">
				<input data-filter placeholder="Search objects…" aria-label="Filter scene objects">
			</div>
			<div class="outliner-toolbar">
				<select data-filter-type aria-label="Filter by type"><option value="">All types</option></select>
				<select data-filter-layer aria-label="Filter by layer"><option value="">All layers</option></select>
				<button type="button" data-select-filter title="Select all filtered">☑</button>
			</div>
			<div class="outliner-list" data-list></div>
			<div class="outliner-footer">
				<button type="button" data-create-menu>+ Gameplay Object</button>
				<button type="button" data-copy title="Copy selection">⧉</button>
				<button type="button" data-paste title="Paste">⊞</button>
				<button type="button" data-group title="Group selection">⊟</button>
				<button type="button" data-ungroup title="Ungroup">⊞̸</button>
			</div>
			<div class="ed-mini-btn-row">
				<button type="button" data-mirror>Mirror X</button>
				<button type="button" data-mirror-z>Mirror Z</button>
				<button type="button" data-array>Array ×5</button>
				<button type="button" data-radial>Radial ×8</button>
			</div>
		</details>

		<details>
			<summary>◈ Object Properties</summary>
			<div class="ed-props-fields" data-obj-props></div>
		</details>

		<details>
			<summary>▤ Layers</summary>
			<div class="ed-layers-list" data-layers></div>
			<button type="button" data-layer style="width:100%;margin-top:6px">+ Add Layer</button>
		</details>

		<details open>
			<summary>☀ Environment & Atmosphere</summary>
			<div class="ed-env-fields" data-metadata></div>
		</details>

		<details>
			<summary>✓ Scene Validation</summary>
			<button type="button" data-validate style="width:100%">Run Validation</button>
			<ul class="ed-warnings" data-warnings></ul>
		</details>
	`;
	sceneDrawerBody.append(scenePanel);

	const createDialog = document.createElement("dialog");
	createDialog.className = "editor-create-dialog";
	createDialog.innerHTML = `<form method="dialog"><h3>Create Gameplay Object</h3><select data-type></select><div class="ed-dialog-actions"><button type="button" data-create>Create at origin</button><button>Cancel</button></div></form>`;
	transformHost.closest(".editor-workbench")?.append(createDialog);
	for (const t of OBJECT_TYPES) {
		createDialog.querySelector("[data-type]").add(new Option(t, t));
	}

	const q = (s) => scenePanel.querySelector(s);
	for (const t of ["prop", "group", ...OBJECT_TYPES]) {
		q("[data-filter-type]").add(new Option(t, t));
	}

	function refreshTransformCard(d) {
		const selectedObjs = d.objects.filter((o) => selection.has(o.id));
		if (!selectedObjs.length) {
			card.hidden = true;
			transformHost.classList.remove("has-selection");
			return;
		}
		card.hidden = false;
		transformHost.classList.add("has-selection");

		if (selectedObjs.length === 1) {
			const o = selectedObjs[0];
			tcSingle.hidden = false;
			tcMulti.hidden = true;
			tcTitle.textContent = o.name;
			tcTitle.title = o.name;
			tcBadge.textContent = o.type.toUpperCase();

			fieldInputs.x.value = String(round2(o.x));
			fieldInputs.y.value = String(round2(o.y));
			fieldInputs.z.value = String(round2(o.z));
			fieldInputs.pitch.value = String(round1((o.pitch ?? 0) * RAD_TO_DEG));
			fieldInputs.yaw.value = String(round1((o.yaw ?? 0) * RAD_TO_DEG));
			fieldInputs.roll.value = String(round1((o.roll ?? 0) * RAD_TO_DEG));
			fieldInputs.scale.value = String(round2(o.scale ?? 1));

			const isProp = o.type === "prop";
			tcChangeBtn.disabled = !isProp;
			tcCollision.disabled = !isProp || adapter.profile !== "map";
			if (isProp && adapter.tools.tools.has("get-prop-blocking")) {
				tcCollision.checked = Boolean(
					adapter.tools.run("get-prop-blocking", o.id),
				);
			} else {
				tcCollision.checked = true;
			}
			tcSnap.checked = Boolean(gizmoState.snap);
			tcGrid.checked = Boolean(gizmoState.grid);
		} else {
			tcSingle.hidden = true;
			tcMulti.hidden = false;
			tcTitle.textContent = "Multi-Selection";
			tcBadge.textContent = `${selectedObjs.length}`;
			tcMultiCount.textContent = `${selectedObjs.length} objects selected`;
		}
	}

	function refresh() {
		adapter.events.emit("selection-count", selection.size);
		const d = doc();

		refreshTransformCard(d);

		// Outliner list
		const list = q("[data-list]");
		list.replaceChildren();
		const filterText = q("[data-filter]").value.toLowerCase();
		const filterType = q("[data-filter-type]").value;
		const filterLayer = q("[data-filter-layer]").value;
		const parentOf = new Map();
		for (const o of d.objects) if (o.parent) parentOf.set(o.id, o.parent);
		function depth(id) {
			let n = 0;
			let p = parentOf.get(id);
			while (p && n < 20) {
				n++;
				p = parentOf.get(p);
			}
			return n;
		}
		let rendered = 0;
		for (const o of d.objects) {
			if (
				(filterText && !o.name.toLowerCase().includes(filterText)) ||
				(filterType && o.type !== filterType) ||
				(filterLayer && o.layer !== filterLayer)
			)
				continue;
			if (rendered >= 200) break;
			rendered++;
			const b = document.createElement("button");
			b.type = "button";
			b.draggable = true;
			b.className = selection.has(o.id) ? "selected" : "";
			b.style.paddingLeft = `${8 + depth(o.id) * 12}px`;
			b.ondragstart = (e) =>
				e.dataTransfer.setData("application/x-wv-object", o.id);
			b.ondragover = (e) => {
				if (o.type === "group") e.preventDefault();
			};
			b.ondrop = (e) => {
				e.preventDefault();
				const id = e.dataTransfer.getData("application/x-wv-object");
				if (o.type === "group" && id !== o.id)
					void change("Reparent object", (ed) => {
						const child = ed.objects.find((v) => v.id === id);
						if (child) child.parent = o.id;
					});
			};
			const isLocked = d.layers.some((l) => l.id === o.layer && l.locked);
			const isHidden = d.layers.some((l) => l.id === o.layer && !l.visible);
			b.innerHTML = `<span class="obj-icon">${typeIcon(o.type)}</span><span class="obj-name">${o.name}</span><span class="obj-type">${o.type}</span><span class="obj-vis">${isHidden ? "◌" : "●"}${isLocked ? " 🔒" : ""}</span>`;
			b.onclick = (e) => {
				if (isLocked) return;
				if (!e.shiftKey && !e.ctrlKey) selection.clear();
				if (selection.has(o.id)) selection.delete(o.id);
				else selection.add(o.id);
				adapter.events.emit("select", selection.has(o.id) ? o.id : null);
				adapter.events.emit("selection-set", [...selection]);
				refresh();
			};
			b.oncontextmenu = (e) => {
				e.preventDefault();
				e.stopPropagation();
				if (isLocked || isHidden) return;
				if (!selection.has(o.id)) selection = new Set([o.id]);
				adapter.events.emit("select", o.id);
				adapter.events.emit("selection-set", [...selection]);
				refresh();
				adapter.events.emit("context", { x: e.clientX, y: e.clientY });
			};
			list.append(b);
		}

		// Layer filter dropdown
		const layerSelect = q("[data-filter-layer]");
		const currentLayerFilter = layerSelect.value;
		layerSelect.replaceChildren(new Option("All layers", ""));
		for (const l of d.layers) layerSelect.add(new Option(l.name, l.id));
		layerSelect.value = currentLayerFilter;

		// Object extra properties
		const objProps = q("[data-obj-props]");
		objProps.replaceChildren();
		const single = getSingleSelected();
		if (single) {
			field(objProps, "Name", single.name, (v) =>
				change("Rename", (ed) => {
					const obj = ed.objects.find((x) => x.id === single.id);
					if (obj) obj.name = v;
				}),
			);
			const layerRow = document.createElement("label");
			layerRow.textContent = "Layer";
			const layerInput = document.createElement("select");
			for (const l of d.layers) {
				const opt = new Option(l.name, l.id);
				opt.selected = l.id === single.layer;
				layerInput.add(opt);
			}
			layerInput.onchange = () =>
				change("Set layer", (ed) => {
					const obj = ed.objects.find((x) => x.id === single.id);
					if (obj) obj.layer = layerInput.value;
				});
			layerRow.append(layerInput);
			objProps.append(layerRow);

			field(objProps, "Tags", (single.tags ?? []).join(", "), (v) =>
				change("Set tags", (ed) => {
					const obj = ed.objects.find((x) => x.id === single.id);
					if (obj) obj.tags = v ? v.split(",").map((t) => t.trim()) : [];
				}),
			);
			for (const [key, value] of Object.entries(single.properties ?? {})) {
				field(
					objProps,
					key,
					value,
					(v) =>
						change(`Set ${key}`, (ed) => {
							const obj = ed.objects.find((x) => x.id === single.id);
							if (obj) obj.properties[key] = v;
						}),
					typeof value === "boolean"
						? "checkbox"
						: typeof value === "number"
							? "number"
							: "text",
				);
			}
		} else {
			const hint = document.createElement("div");
			hint.className = "ed-muted-note";
			hint.textContent = "Select an object to inspect extra properties.";
			objProps.append(hint);
		}

		// Layers
		const layersEl = q("[data-layers]");
		layersEl.replaceChildren();
		for (const l of d.layers) {
			const row = document.createElement("div");
			row.className = "ed-layer-row";
			const vis = document.createElement("input");
			vis.type = "checkbox";
			vis.checked = l.visible;
			vis.title = "Visible";
			vis.onchange = () =>
				change("Toggle layer visibility", (ed) => {
					const layer = ed.layers.find((x) => x.id === l.id);
					if (layer) layer.visible = vis.checked;
				});
			const lock = document.createElement("input");
			lock.type = "checkbox";
			lock.checked = l.locked;
			lock.title = "Locked";
			lock.onchange = () =>
				change("Toggle layer lock", (ed) => {
					const layer = ed.layers.find((x) => x.id === l.id);
					if (layer) layer.locked = lock.checked;
				});
			const colorIn = document.createElement("input");
			colorIn.type = "color";
			colorIn.value = l.color;
			colorIn.onchange = () =>
				change("Layer color", (ed) => {
					const layer = ed.layers.find((x) => x.id === l.id);
					if (layer) layer.color = colorIn.value;
				});
			const name = document.createElement("span");
			name.textContent = l.name;
			row.append(vis, lock, colorIn, name);
			layersEl.append(row);
		}

		// Environment & Atmosphere
		const metadata = q("[data-metadata]");
		metadata.replaceChildren();
		field(
			metadata,
			"Sun",
			d.environment.sun,
			(v) => Number.isFinite(v) && change("Sun intensity", (ed) => (ed.environment.sun = v)),
			"number",
		);
		field(
			metadata,
			"Time (0-24)",
			d.environment.time,
			(v) => Number.isFinite(v) && change("Time of day", (ed) => (ed.environment.time = v)),
			"number",
		);
		field(
			metadata,
			"Ambient",
			d.environment.ambient,
			(v) => Number.isFinite(v) && change("Ambient", (ed) => (ed.environment.ambient = v)),
			"number",
		);
		field(
			metadata,
			"Fog (0-3)",
			d.environment.fog,
			(v) => Number.isFinite(v) && change("Fog", (ed) => (ed.environment.fog = v)),
			"number",
		);
		field(
			metadata,
			"Exposure",
			d.environment.exposure,
			(v) => Number.isFinite(v) && change("Exposure", (ed) => (ed.environment.exposure = v)),
			"number",
		);
		field(
			metadata,
			"Water Y",
			d.environment.waterLevel,
			(v) =>
				Number.isFinite(v) &&
				change("Water level", (ed) => (ed.environment.waterLevel = v)),
			"number",
		);
		field(
			metadata,
			"Map Half (m)",
			d.environment.mapHalfSize,
			(v) =>
				Number.isFinite(v) &&
				change("Map size", (ed) => (ed.environment.mapHalfSize = v)),
			"number",
		);
		field(
			metadata,
			"Bloom",
			d.environment.bloom,
			(v) => change("Bloom", (ed) => (ed.environment.bloom = v)),
			"checkbox",
		);
		field(
			metadata,
			"Sky Color",
			d.environment.skyColor,
			(v) => change("Sky color", (ed) => (ed.environment.skyColor = v)),
			"color",
		);
		const weatherRow = document.createElement("label");
		weatherRow.textContent = "Weather";
		const weatherSel = document.createElement("select");
		for (const w of ["clear", "rain", "snow"]) {
			const opt = new Option(w, w);
			opt.selected = d.environment.weather === w;
			weatherSel.add(opt);
		}
		weatherSel.onchange = () =>
			change("Weather", (ed) => (ed.environment.weather = weatherSel.value));
		weatherRow.append(weatherSel);
		metadata.append(weatherRow);

		if (adapter.profile === "lobby") {
			for (const [key, value] of Object.entries(d.rules ?? {})) {
				field(
					metadata,
					key,
					value,
					(v) => change(`Lobby rule ${key}`, (ed) => (ed.rules[key] = v)),
					typeof value === "boolean" ? "checkbox" : "number",
				);
			}
		}
	}

	// ── Outliner & Scene Handlers ───────────────────────────────────────────
	q("[data-filter]").oninput = refresh;
	q("[data-filter-type]").onchange = refresh;
	q("[data-filter-layer]").onchange = refresh;
	q("[data-select-filter]").onclick = () => {
		const d = doc();
		selection = new Set(
			d.objects
				.filter(
					(o) =>
						(!q("[data-filter-type]").value ||
							o.type === q("[data-filter-type]").value) &&
						(!q("[data-filter-layer]").value ||
							o.layer === q("[data-filter-layer]").value) &&
						o.name
							.toLowerCase()
							.includes(q("[data-filter]").value.toLowerCase()),
				)
				.map((o) => o.id),
		);
		adapter.events.emit("selection-set", [...selection]);
		refresh();
	};
	q("[data-create-menu]").onclick = () => createDialog.showModal();
	createDialog.querySelector("[data-create]").onclick = (e) => {
		e.preventDefault();
		const type = createDialog.querySelector("[data-type]").value;
		const newId = crypto.randomUUID();
		void change(`Create ${type}`, (d) => {
			d.objects.push({
				id: newId,
				name: type,
				type,
				layer: d.layers[0]?.id ?? "default",
				tags: [],
				x: adapter.cursor?.x ?? 0,
				y: 0,
				z: adapter.cursor?.z ?? 0,
				scale: 1,
				pitch: 0,
				yaw: 0,
				roll: 0,
				properties: defaultObjectProperties(type),
			});
		}).then(() => {
			adapter.events.emit("select", newId);
			adapter.events.emit("selection-set", [newId]);
		});
		createDialog.close();
	};

	const copy = () => {
		clipboard = structuredClone(
			doc().objects.filter((o) => selection.has(o.id)),
		);
		report(`Copied ${clipboard.length} object${clipboard.length === 1 ? "" : "s"}`);
	};
	const paste = () =>
		change("Paste objects", (d) => {
			for (const o of clipboard) {
				d.objects.push({
					...structuredClone(o),
					id:
						adapter.profile === "map" && o.type === "prop"
							? `custom:${crypto.randomUUID()}`
							: crypto.randomUUID(),
					x: o.x + 3,
					z: o.z + 3,
				});
			}
		});

	q("[data-copy]").onclick = copy;
	q("[data-paste]").onclick = paste;
	adapter.tools.register("copy-selection", copy);
	adapter.tools.register("paste-objects", paste);

	q("[data-group]").onclick = () =>
		change("Group", (d) => {
			const groupId = crypto.randomUUID();
			for (const o of d.objects) if (selection.has(o.id)) o.parent = groupId;
			d.objects.push({
				id: groupId,
				name: "Group",
				type: "group",
				layer: "default",
				tags: [],
				x: 0,
				y: 0,
				z: 0,
				scale: 1,
				pitch: 0,
				yaw: 0,
				roll: 0,
				properties: {},
			});
		});

	q("[data-ungroup]").onclick = () =>
		change("Ungroup", (d) => {
			for (const o of d.objects)
				if (selection.has(o.id) || selection.has(o.parent)) o.parent = null;
		});

	q("[data-mirror]").onclick = () =>
		change("Mirror X", (d) => {
			for (const o of d.objects) {
				if (selection.has(o.id)) {
					o.x = -o.x;
					o.yaw = -o.yaw;
				}
			}
		});

	q("[data-mirror-z]").onclick = () =>
		change("Mirror Z", (d) => {
			for (const o of d.objects) {
				if (selection.has(o.id)) {
					o.z = -o.z;
					o.yaw = Math.PI - o.yaw;
				}
			}
		});

	for (const [selector, count, radial] of [
		["[data-array]", 5, false],
		["[data-radial]", 8, true],
	]) {
		q(selector).onclick = () =>
			change("Array objects", (d) => {
				for (const o of d.objects.filter((item) => selection.has(item.id))) {
					for (let i = 1; i < count; i++) {
						const angle = (i / count) * Math.PI * 2;
						d.objects.push({
							...structuredClone(o),
							id:
								adapter.profile === "map" && o.type === "prop"
									? `custom:${crypto.randomUUID()}`
									: crypto.randomUUID(),
							x: o.x + (radial ? Math.cos(angle) * 10 : i * 5),
							z: o.z + (radial ? Math.sin(angle) * 10 : 0),
						});
					}
				}
			});
	}

	q("[data-layer]").onclick = () =>
		change("Add layer", (d) =>
			d.layers.push({
				id: crypto.randomUUID(),
				name: `Layer ${d.layers.length}`,
				visible: true,
				locked: false,
				color: "#38bdf8",
			}),
		);

	q("[data-validate]").onclick = async () => {
		report("Validating scene…");
		try {
			const warnings = await validateScene(doc(), adapter.profile);
			q("[data-warnings]").replaceChildren(
				...(warnings.length ? warnings : ["No scene warnings"]).map((text) => {
					const li = document.createElement("li");
					li.textContent = text;
					return li;
				}),
			);
			report(`Validation: ${warnings.length} warning${warnings.length === 1 ? "" : "s"}`);
		} catch (e) {
			report(e.message);
		}
	};

	adapter.events.on("selection-set", (ids) => {
		selection = new Set((ids ?? []).filter(Boolean));
		refresh();
	});
	adapter.events.on("change", refresh);
	refresh();

	return { refresh, card };
}
