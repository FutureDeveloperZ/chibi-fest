import { parseEditorFile } from "./editor/import.js";
import { attachEditorViewport } from "./editor/viewport.js";
import "./dev-map.css";
import "./lobby-editor.css";
import { EditorAdapter, readStartupDraft } from "./editor/core.js";
import { mountEditorShell } from "./editor/shell.js";
import { createUI } from "./ui.js";
import { createPartyStage } from "./party-stage.js";
import { createPreview } from "./models.js";
import { CITY_ASSETS } from "../shared/city-assets.js";
import {
	getLobbyLayout,
	setLobbyLayout,
	defaultLobbyLayout,
	validateLobbyLayout,
} from "../shared/lobby-layout.js";
import { applyLobbyUI } from "./lobby-layout-ui.js";

export async function openLobbyEditor(root) {
	root.className = "lobby-editor";
	root.innerHTML = `<header class="dev-header"><h1>LOBBY EDITOR</h1><small>LIVE LOBBY PREVIEW</small><a href="/dev">Map editor</a><a href="/">Return to lobby</a></header><aside class="lobby-editor-controls"><p class="lobby-editor-status" role="status">Loading the lobby…</p><div class="lobby-editor-actions"><button data-undo>Undo</button><button data-redo>Redo</button></div><div class="lobby-editor-actions"><button data-save>Save draft</button><button data-load>Load draft</button></div><div class="lobby-editor-actions"><button data-export>Export JSON</button><button data-import>Import JSON</button></div><input data-file type="file" accept=".json" hidden><button data-apply>Apply to lobby</button><p class="lobby-editor-help">Alt-drag the menu, title or Ready panel to reposition it. Scene and UI controls update the real lobby preview. Applying updates lobbies without resetting matches.</p><div data-fields></div><details><summary>Preview party</summary><label>Friends <input data-friends type="number" min="0" max="4" value="4"></label><label>Local character <select data-character></select></label></details><details><summary>Add / edit scene props</summary><input data-prop-search placeholder="Search available models…"><select data-prop-asset size="5"></select><button data-add-prop>Add prop</button><select data-prop-list></select><div data-prop-fields></div><button data-delete-prop>Remove chosen prop</button></details><button data-reset>Reset to default draft</button></aside><section class="lobby-editor-preview"><div data-lobby-preview></div></section>`;
	const q = (s) => root.querySelector(s),
		previewRoot = q("[data-lobby-preview]"),
		status = q(".lobby-editor-status");
	let adapter = null;
	let layout = (await readStartupDraft("lobby", validateLobbyLayout))
			?? structuredClone(getLobbyLayout()),
		ui,
		preview,
		party,
		selectedProp = null;
	const undo = [],
		redo = [];
	const catalog = await fetch("/api/model-catalog").then((r) => r.json());
	const roster = catalog.map((a) => ({ ...a, owned: true, copies: 1 }));
	const local = {
		id: "preview-local",
		name: "Commander",
		connected: true,
		modelId: "c010_00",
		ready: false,
		bot: false,
		alive: true,
		hp: 100,
	};
	const state = {
		phase: "lobby",
		hostId: local.id,
		mode: "squads",
		players: [local],
		zone: { x: 0, z: 0, radius: 500 },
		carrier: { x: 0, y: 96, z: 0, yaw: 0 },
		loot: [],
		ammoBoxes: [],
	};
	function notify(text) {
		status.textContent = text;
		adapter?.events.emit("command", text);
	}
	function sync() {
		setLobbyLayout(layout);
		applyLobbyUI(previewRoot, layout);
		try {
			localStorage.setItem("wv-lobby-draft", JSON.stringify(layout));
		} catch {}
		q("[data-undo]").disabled = !(adapter
			? adapter.timeline.done.length
			: undo.length);
		q("[data-redo]").disabled = !(adapter
			? adapter.timeline.future.length
			: redo.length);
		adapter?.observe("Lobby edit");
	}
	function remember() {
		undo.push(structuredClone(layout));
		redo.length = 0;
	}
	function change(fn, text) {
		remember();
		fn();
		try {
			layout = validateLobbyLayout(layout);
			sync();
			if (text) notify(text);
		} catch (error) {
			layout = undo.pop();
			sync();
			refreshFields();
			notify(error.message);
		}
	}
	function sampleParty() {
		state.players = [
			local,
			...Array.from({ length: Number(q("[data-friends]").value) }, (_, i) => ({
				id: "preview-" + i,
				name: "Friend " + (i + 1),
				modelId: ["c011_00", "c012_00", "c013_00", "c020_00"][i],
				connected: true,
				alive: true,
				hp: 100,
				ready: false,
				bot: false,
			})),
		];
		ui.update(state);
	}
	ui = createUI(previewRoot, {
		party: (entries) => {
			if (party) party(entries);
		},
		preview: async (id) => {
			preview ??= createPreview(ui.previewCanvas, notify);
			return preview(id);
		},
		select: (id) => {
			local.modelId = id;
			sampleParty();
		},
		mode: (value) => {
			state.mode = value;
			ui.update(state);
		},
		ready: () => {
			local.ready = !local.ready;
			ui.update(state);
			notify("Ready Up is preview-only here. No match was started.");
		},
		invite: () => {
			notify("This is a preview party. Invite friends from the actual lobby.");
		},
	});
	party = createPartyStage(ui.partyCanvas, notify);
	ui.setConnection({ id: local.id, mode: "practice", roster, state });
	sampleParty();
	sync();
	notify("Lobby preview ready. Changes are drafts until applied.");
	for (const a of roster) q("[data-character]").add(new Option(a.name, a.id));
	q("[data-character]").value = local.modelId;
	q("[data-character]").onchange = (e) => {
		local.modelId = e.target.value;
		sampleParty();
	};
	q("[data-friends]").onchange = sampleParty;
	const groups = {
		Camera: [
			["x", -30, 30, 0.1],
			["y", 1, 20, 0.1],
			["z", 5, 45, 0.1],
			["targetY", -3, 10, 0.1],
			["fov", 20, 75, 1],
		],
		Lighting: [
			["exposure", 0.2, 3, 0.05],
			["sun", 0, 8, 0.1],
			["ambient", 0, 8, 0.1],
		],
		Scene: [
			["waterY", -5, 1, 0.1],
			["cityVisible"],
			["cityX", -40, 40, 1],
			["cityY", -20, 20, 0.5],
			["cityZ", -60, 30, 1],
			["cityScale", 0.3, 2, 0.05],
			["waterVisible"],
			["carrierVisible"],
			["carrierX", -100, 100, 1],
			["carrierY", -20, 60, 1],
			["carrierZ", -140, 20, 1],
			["carrierScale", 0.1, 4, 0.05],
		],
		UI: [
			["navX", 0, 100, 1],
			["navY", 0, 90, 1],
			["intelX", 0, 90, 1],
			["intelY", 0, 90, 1],
			["readyX", 0, 95, 1],
			["readyY", 0, 90, 1],
			["readyWidth", 150, 450, 5],
			["intelVisible"],
			["footerVisible"],
			["title", "text"],
			["subtitle", "text"],
			["accent", "color"],
		],
	};
	function input(label, path, min, max, step) {
		const row = document.createElement("label");
		row.textContent = label;
		const element = document.createElement(
			min === "text" ? "textarea" : "input",
		);
		element.dataset.path = path;
		const [group, key] = path.split(".");
		if (min !== "text")
			element.type =
				min === "text"
					? "text"
					: min === "color"
						? "color"
						: min === undefined
							? "checkbox"
							: "number";
		if (element.type === "number") {
			element.min = min;
			element.max = max;
			element.step = step;
		}
		if (element.type === "checkbox") element.checked = layout[group][key];
		else element.value = layout[group][key];
		element.onchange = () =>
			change(() => {
				layout[group][key] =
					element.type === "checkbox"
						? element.checked
						: element.type === "number"
							? Number(element.value)
							: element.value;
			}, "Lobby draft updated.");
		row.append(element);
		return row;
	}
	for (const [name, fields] of Object.entries(groups)) {
		const detail = document.createElement("details"),
			summary = document.createElement("summary");
		summary.textContent = name;
		detail.append(summary);
		const key = name === "UI" ? "ui" : name.toLowerCase();
		for (const f of fields)
			detail.append(input(f[0], key + "." + f[0], ...f.slice(1)));
		q("[data-fields]").append(detail);
	}
	const slots = document.createElement("details");
	slots.innerHTML = "<summary>Character positions and scale</summary>";
	for (let i = 0; i < 5; i++) {
		const group = document.createElement("fieldset");
		const legend = document.createElement("legend");
		legend.textContent =
			i === 2
				? "Center / local character"
				: "Friend slot " + (i < 2 ? i + 1 : i);
		group.append(legend);
		for (const [key, min, max, step] of [
			["x", -12, 12, 0.1],
			["y", -1, 6, 0.05],
			["z", -10, 10, 0.1],
			["scale", 0.3, 2.5, 0.05],
			["yaw", -360, 360, 5],
		]) {
			const label = document.createElement("label");
			label.textContent = ["pitch", "yaw", "roll"].includes(key) ? key + " (°)" : key;
			const field = document.createElement("input");
			Object.assign(field, {
				type: "number",
				min,
				max,
				step,
				value: layout.slots[i][key],
			});
			field.dataset.slot = i;
			field.dataset.key = key;
			field.onchange = () =>
				change(
					() => (layout.slots[i][key] = Number(field.value)),
					"Character slot updated.",
				);
			label.append(field);
			group.append(label);
		}
		slots.append(group);
	}
	q("[data-fields]").append(slots);
	function refreshFields() {
		for (const f of root.querySelectorAll("[data-path]")) {
			const [g, k] = f.dataset.path.split(".");
			if (f.type === "checkbox") f.checked = layout[g][k];
			else f.value = layout[g][k];
		}
		for (const f of root.querySelectorAll("[data-slot]"))
			f.value = layout.slots[Number(f.dataset.slot)][f.dataset.key];
		refreshProps();
	}
	function history(from, to) {
		if (adapter) return from === undo ? adapter.undo() : adapter.redo();
		if (!from.length) return;
		to.push(structuredClone(layout));
		layout = from.pop();
		sync();
		refreshFields();
		notify("Lobby draft history restored.");
	}
	q("[data-undo]").onclick = () => history(undo, redo);
	q("[data-redo]").onclick = () => history(redo, undo);
	function assets() {
		const query = q("[data-prop-search]").value.toLowerCase();
		const previous = q("[data-prop-asset]").value;
		q("[data-prop-asset]").replaceChildren(
			...CITY_ASSETS.filter((a) => a.id.includes(query)).map(
				(a) => new Option(a.id, a.id),
			),
		);
		const select = q("[data-prop-asset]");
		if ([...select.options].some((o) => o.value === previous))
			select.value = previous;
		else select.selectedIndex = select.options.length ? 0 : -1;
	}
	assets();
	q("[data-prop-search]").oninput = assets;
	function refreshProps() {
		const select = q("[data-prop-list]");
		select.replaceChildren(
			new Option("Choose added prop…", ""),
			...layout.props.map((p) => new Option(p.assetId, p.id)),
		);
		if (layout.props.some((p) => p.id === selectedProp))
			select.value = selectedProp;
		const target = layout.props.find((p) => p.id === selectedProp);
		q("[data-prop-fields]").replaceChildren();
		q("[data-delete-prop]").disabled = !target;
		if (!target) return;
		for (const key of ["x", "y", "z", "scale", "pitch", "yaw", "roll"]) {
			const label = document.createElement("label");
			label.textContent = ["pitch", "yaw", "roll"].includes(key) ? key + " (°)" : key;
			const field = document.createElement("input");
			field.type = "number";
			field.step = key === "scale" ? ".05" : ".5";
			field.value = target[key] ?? 0;
			field.dataset.prop = key;
			field.onchange = () =>
				change(() => {
					layout.props.find((p) => p.id === selectedProp)[key] = Number(
						field.value,
					);
				}, "Scene prop updated.");
			label.append(field);
			q("[data-prop-fields]").append(label);
		}
	}
	q("[data-add-prop]").onclick = () => {
		const assetId = q("[data-prop-asset]").value;
		if (!assetId) return;
		const a = CITY_ASSETS.find((a) => a.id === assetId);
		selectedProp = crypto.randomUUID();
		change(
			() =>
				layout.props.push({
					id: selectedProp,
					assetId,
					x: 0,
					y: 0,
					z: -8,
					scale: Math.min(1, 6 / a.size.y, 8 / Math.max(a.size.x, a.size.z)),
					yaw: 0,
				}),
			"Scene prop added.",
		);
		refreshProps();
	};
	q("[data-prop-list]").onchange = (e) => {
		selectedProp = e.target.value;
		refreshProps();
	};
	q("[data-delete-prop]").onclick = () => {
		change(
			() => (layout.props = layout.props.filter((p) => p.id !== selectedProp)),
			"Scene prop removed.",
		);
		selectedProp = null;
		refreshProps();
	};
	refreshProps();
	let drag = null;
	previewRoot.addEventListener(
		"pointerdown",
		(e) => {
			const target = e.target.closest(
				".wv-lobby-nav,.wv-lobby-intel,.wv-ready-controls",
			);
			if (!e.altKey || !target) return;
			e.preventDefault();
			e.stopImmediatePropagation();
			const type = target.classList.contains("wv-lobby-nav")
				? "nav"
				: target.classList.contains("wv-lobby-intel")
					? "intel"
					: "ready";
			drag = {
				type,
				x: e.clientX,
				y: e.clientY,
				left: layout.ui[type + "X"],
				top: layout.ui[type + "Y"],
				before: structuredClone(layout),
			};
			previewRoot.setPointerCapture(e.pointerId);
		},
		true,
	);
	previewRoot.addEventListener("pointermove", (e) => {
		if (!drag) return;
		const rect = previewRoot.getBoundingClientRect();
		layout.ui[drag.type + "X"] = Math.max(
			0,
			Math.min(90, drag.left + ((e.clientX - drag.x) / rect.width) * 100),
		);
		layout.ui[drag.type + "Y"] = Math.max(
			0,
			Math.min(85, drag.top + ((e.clientY - drag.y) / rect.height) * 100),
		);
		sync();
		refreshFields();
	});
	previewRoot.addEventListener("pointerup", () => {
		if (!drag) return;
		undo.push(drag.before);
		redo.length = 0;
		drag = null;
		sync();
		notify("Panel repositioned.");
	});
	async function request(path, options) {
		const r = await fetch(path, options),
			value = await r.json();
		if (!r.ok) throw Error(value.error ?? "Lobby request failed");
		return value;
	}
	async function save() {
		await request("/api/lobby-draft", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(validateLobbyLayout(layout)),
		});
		notify("Lobby draft saved on this machine.");
	}
	async function load() {
		const draft =
			(await request("/api/lobby-draft")) ??
			JSON.parse(localStorage.getItem("wv-lobby-draft") ?? "null");
		if (!draft) return notify("No saved lobby draft yet.");
		remember();
		layout = validateLobbyLayout(draft);
		sync();
		refreshFields();
		notify("Lobby draft loaded.");
	}
	const report = (fn) => () =>
		Promise.resolve()
			.then(fn)
			.catch((error) => notify(error.message));
	q("[data-save]").onclick = report(save);
	q("[data-load]").onclick = report(load);
	q("[data-apply]").onclick = report(async () => {
		await save();
		await request("/api/lobby-apply", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: "{}",
		});
		notify(
			"Lobby applied. Existing lobbies update automatically; matches keep running.",
		);
	});
	q("[data-reset]").onclick = () => {
		remember();
		layout = defaultLobbyLayout();
		sync();
		refreshFields();
		notify("Default layout restored as a draft.");
	};
	q("[data-export]").onclick = () => {
		const url = URL.createObjectURL(
			new Blob([JSON.stringify(layout, null, 2)], { type: "application/json" }),
		);
		const a = document.createElement("a");
		a.href = url;
		a.download = "lobby-layout.json";
		a.click();
		setTimeout(() => URL.revokeObjectURL(url), 1000);
	};
	q("[data-import]").onclick = () => q("[data-file]").click();
	q("[data-file]").onchange = report(async () => {
		const file = q("[data-file]").files[0];
		if (!file) return;
		const next = await parseEditorFile("lobby", file);
		remember();
		layout = next;
		sync();
		refreshFields();
		notify("Lobby layout imported.");
	});
	adapter = new EditorAdapter({
		profile: "lobby",
		read: () => {
			const value = structuredClone(layout),
				known = new Set(value.editor.objects.map((o) => o.id));
			value.editor.objects = value.editor.objects.filter(
				(o) => o.type !== "prop" || value.props.some((p) => p.id === o.id),
			);
			for (const record of value.editor.objects) {
				const live = value.props.find((p) => p.id === record.id);
				if (record.type === "prop" && live)
					Object.assign(record, {
						x: live.x,
						y: live.y,
						z: live.z,
						scale: live.scale,
						pitch: ((live.pitch ?? 0) * Math.PI) / 180,
						yaw: (live.yaw * Math.PI) / 180,
						roll: ((live.roll ?? 0) * Math.PI) / 180,
					});
			}
			for (const p of value.props)
				if (!known.has(p.id))
					value.editor.objects.push({
						id: p.id,
						name: p.assetId,
						type: "prop",
						layer: "default",
						tags: [],
						x: p.x,
						y: p.y,
						z: p.z,
						scale: p.scale,
						pitch: ((p.pitch ?? 0) * Math.PI) / 180,
						yaw: (p.yaw * Math.PI) / 180,
						roll: ((p.roll ?? 0) * Math.PI) / 180,
						properties: { assetId: p.assetId },
					});
			return value;
		},
		validate: validateLobbyLayout,
		write: async (value) => {
			remember();
			value.props = value.editor.objects
				.filter((o) => o.type === "prop")
				.map((o) => ({
					id: o.id,
					assetId: o.properties.assetId,
					x: o.x,
					y: o.y,
					z: o.z,
					scale: o.scale,
					pitch: ((o.pitch ?? 0) * 180) / Math.PI,
					yaw: (o.yaw * 180) / Math.PI,
					roll: ((o.roll ?? 0) * 180) / Math.PI,
				}));
			value = validateLobbyLayout(value);
			layout = value;
			sync();
			refreshFields();
			refreshProps();
		},
		undo: () => history(undo, redo),
		redo: () => history(redo, undo),
	});
	attachEditorViewport(adapter, {
		...party.inspect,
		canvas: party.inspect.renderer.domElement,
	});
	adapter.events.on("history", () => {
		q("[data-undo]").disabled = !adapter.timeline.done.length;
		q("[data-redo]").disabled = !adapter.timeline.future.length;
	});
	mountEditorShell(root, adapter);
	window.editorAdapter = adapter;
	window.lobbyEditor = {
		get layout() {
			return structuredClone(layout);
		},
		party,
		ui,
		previewRoot,
		setLayout(value) {
			remember();
			layout = validateLobbyLayout(value);
			sync();
			refreshFields();
		},
		save,
		load,
	};
}
