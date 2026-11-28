import { validateScene } from "./validate.js";
import {
	defaultEditorDocument,
	defaultObjectProperties,
	OBJECT_TYPES,
} from "../../shared/editor-document.js";
export function mountObjectTools(shell, adapter, report) {
	let selection = new Set(),
		clipboard = [];
	const panel = document.createElement("section");
	panel.className = "editor-object-tools";
	panel.innerHTML = `<details open><summary>Scene hierarchy</summary><input data-filter placeholder="Search scene"><select data-filter-type><option value="">All types</option></select><select data-filter-layer><option value="">All layers</option></select><button data-select-filter>Select filtered</button><div data-list></div><button data-invert>Invert selection</button><button data-copy>Copy</button><button data-paste>Paste</button><button data-delete>Delete</button><button data-group>Group</button><button data-ungroup>Ungroup</button></details><details><summary>Create gameplay object</summary><select data-type></select><button data-create>Create at origin</button></details><details><summary>Inspector</summary><div data-inspector></div><button data-mirror>Mirror X</button><button data-mirror-z>Mirror Z</button><button data-array>Linear array ×5</button><button data-radial>Radial array ×8</button></details><details><summary>Layers</summary><div data-layers></div><button data-layer>Add layer</button></details><details><summary>Metadata & environment</summary><div data-metadata></div></details><details><summary>Validation</summary><button data-validate>Validate document</button><ul data-warnings></ul></details>`;
	shell.append(panel);
	const q = (s) => panel.querySelector(s),
		doc = () => adapter.exportMap().editor ?? defaultEditorDocument();
	for (const t of OBJECT_TYPES) q("[data-type]").add(new Option(t, t));
	for (const t of ["prop", "group", ...OBJECT_TYPES])
		q("[data-filter-type]").add(new Option(t, t));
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
		const row = document.createElement("label"),
			input = document.createElement("input");
		row.append(document.createTextNode(label));
		input.type = type;
		if (type === "number") input.step = "any";
		if (type === "checkbox") input.checked = value;
		else input.value = value;
		input.onchange = () =>
			update(
				type === "checkbox"
					? input.checked
					: type === "number"
						? Number(input.value)
						: input.value,
			);
		row.append(input);
		parent.append(row);
	}
	function refresh() {
		adapter.events.emit("selection-count", selection.size);
		const d = doc();
		q("[data-list]").replaceChildren();
		for (const o of d.objects) {
			if (
				!o.name
					.toLowerCase()
					.includes(q("[data-filter]").value.toLowerCase()) ||
				(q("[data-filter-type]").value &&
					o.type !== q("[data-filter-type]").value) ||
				(q("[data-filter-layer]").value &&
					o.layer !== q("[data-filter-layer]").value)
			)
				continue;
			if (q("[data-list]").childElementCount >= 150) break;
			const b = document.createElement("button");
			b.draggable = true;
			b.ondragstart = (e) =>
				e.dataTransfer.setData("application/x-wv-object", o.id);
			b.ondragover = (e) => {
				if (o.type === "group") e.preventDefault();
			};
			b.ondrop = (e) => {
				e.preventDefault();
				const id = e.dataTransfer.getData("application/x-wv-object");
				if (o.type === "group" && id !== o.id)
					void change("Reparent object", (d) => {
						const child = d.objects.find((v) => v.id === id);
						if (child) child.parent = o.id;
					});
			};
			b.textContent = `${selection.has(o.id) ? "●" : "○"} ${o.name} · ${o.type}`;
			b.onclick = (e) => {
				if (d.layers.some((l) => l.id === o.layer && l.locked)) return;
				if (!e.shiftKey && !e.ctrlKey) selection.clear();
				selection.has(o.id) ? selection.delete(o.id) : selection.add(o.id);
				adapter.events.emit("select", o.id);
				refresh();
			};
			q("[data-list]").append(b);
		}
		const inspector = q("[data-inspector]");
		inspector.replaceChildren();
		const selected = d.objects.filter((o) => selection.has(o.id));
		if (selected.length) {
			field(inspector, "Tags", selected[0].tags.join(", "), (value) =>
				change("Edit tags", (d) => {
					for (const o of d.objects)
						if (selection.has(o.id))
							o.tags = value
								.split(",")
								.map((v) => v.trim())
								.filter(Boolean);
				}),
			);
			for (const k of ["name", "layer", "x", "y", "z", "scale", "yaw"])
				field(
					inspector,
					k,
					selected[0][k],
					(v) =>
						change("Edit " + k, (x) => {
							for (const o of x.objects) if (selection.has(o.id)) o[k] = v;
						}),
					["x", "y", "z", "scale", "yaw"].includes(k) ? "number" : "text",
				);
			const properties = {
				...defaultObjectProperties(selected[0].type),
				...selected[0].properties,
			};
			for (const [key, value] of Object.entries(properties))
				if (["string", "number", "boolean"].includes(typeof value))
					field(
						inspector,
						key,
						value,
						(v) =>
							change("Edit " + key, (d) => {
								for (const o of d.objects)
									if (selection.has(o.id)) o.properties[key] = v;
							}),
						typeof value === "number"
							? "number"
							: typeof value === "boolean"
								? "checkbox"
								: key === "color"
									? "color"
									: "text",
					);
			field(
				inspector,
				"Properties JSON",
				JSON.stringify(selected[0].properties),
				(v) =>
					change("Edit properties", (x) => {
						const p = JSON.parse(v);
						for (const o of x.objects)
							if (selection.has(o.id)) o.properties = p;
					}),
			);
		}
		const filter = q("[data-filter-layer]"),
			chosen = filter.value;
		filter.replaceChildren(
			new Option("All layers", ""),
			...d.layers.map((l) => new Option(l.name, l.id)),
		);
		filter.value = chosen;
		const layers = q("[data-layers]");
		layers.replaceChildren();
		for (const l of d.layers) {
			const row = document.createElement("div");
			field(row, "Name", l.name, (v) =>
				change(
					"Rename layer",
					(x) => (x.layers.find((a) => a.id === l.id).name = v),
				),
			);
			for (const k of ["visible", "locked"])
				field(
					row,
					k,
					l[k],
					(v) =>
						change(
							"Layer " + k,
							(x) => (x.layers.find((a) => a.id === l.id)[k] = v),
						),
					"checkbox",
				);
			field(
				row,
				"Color",
				l.color,
				(v) =>
					change(
						"Layer color",
						(x) => (x.layers.find((a) => a.id === l.id).color = v),
					),
				"color",
			);
			layers.append(row);
			for (const direction of [-1, 1]) {
				const button = document.createElement("button");
				button.textContent = direction < 0 ? "Move up" : "Move down";
				button.onclick = () =>
					change("Reorder layer", (d) => {
						const at = d.layers.findIndex((a) => a.id === l.id),
							next = at + direction;
						if (next >= 0 && next < d.layers.length)
							[d.layers[at], d.layers[next]] = [d.layers[next], d.layers[at]];
					});
				row.append(button);
			}
		}
		const metadata = q("[data-metadata]");
		metadata.replaceChildren();
		field(metadata, "Supported modes", d.metadata.modes.join(", "), (value) =>
			change(
				"Supported modes",
				(d) =>
					(d.metadata.modes = value
						.split(",")
						.map((v) => v.trim())
						.filter(Boolean)),
			),
		);
		for (const k of ["name", "author", "description", "maxPlayers"])
			field(
				metadata,
				k,
				d.metadata[k],
				(v) => change("Metadata " + k, (x) => (x.metadata[k] = v)),
				k === "maxPlayers" ? "number" : "text",
			);
		for (const k of [
			"sun",
			"ambient",
			"fog",
			"time",
			"waterLevel",
			"mapHalfSize",
			"exposure",
		])
			field(
				metadata,
				k,
				d.environment[k],
				(v) => change("Environment " + k, (x) => (x.environment[k] = v)),
				"number",
			);
		field(
			metadata,
			"bloom",
			d.environment.bloom,
			(v) => change("Bloom", (d) => (d.environment.bloom = v)),
			"checkbox",
		);
		field(
			metadata,
			"skyColor",
			d.environment.skyColor,
			(v) => change("Sky color", (d) => (d.environment.skyColor = v)),
			"color",
		);
		field(metadata, "weather", d.environment.weather, (v) =>
			change("Weather", (d) => (d.environment.weather = v)),
		);
		if (adapter.profile === "lobby")
			for (const [key, value] of Object.entries(d.rules))
				field(
					metadata,
					key,
					value,
					(v) => change("Lobby rule " + key, (d) => (d.rules[key] = v)),
					typeof value === "boolean" ? "checkbox" : "number",
				);
	}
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
		refresh();
	};
	q("[data-create]").onclick = () =>
		change("Create object", (d) => {
			const type = q("[data-type]").value;
			d.objects.push({
				id: crypto.randomUUID(),
				name: type,
				type,
				layer: d.layers[0]?.id ?? "default",
				tags: [],
				x: 0,
				y: 0,
				z: 0,
				scale: 1,
				yaw: 0,
				properties: defaultObjectProperties(type),
			});
		});
	q("[data-invert]").onclick = () => {
		selection = new Set(
			doc()
				.objects.filter((o) => !selection.has(o.id))
				.map((o) => o.id),
		);
		refresh();
	};
	q("[data-copy]").onclick = () => {
		clipboard = structuredClone(
			doc().objects.filter((o) => selection.has(o.id)),
		);
		report("Copied " + clipboard.length + " objects");
	};
	q("[data-paste]").onclick = () =>
		change("Paste objects", (d) => {
			for (const o of clipboard)
				d.objects.push({
					...structuredClone(o),
					id: crypto.randomUUID(),
					x: o.x + 3,
					z: o.z + 3,
				});
		});
	q("[data-delete]").onclick = () => {
		if (selection.size && confirm(`Delete ${selection.size} objects?`))
			void change(
				"Delete objects",
				(d) => (d.objects = d.objects.filter((o) => !selection.has(o.id))),
			);
	};
	q("[data-mirror-z]").onclick = () =>
		change("Mirror Z", (d) => {
			for (const o of d.objects)
				if (selection.has(o.id)) {
					o.z = -o.z;
					o.yaw = Math.PI - o.yaw;
				}
		});
	q("[data-mirror]").onclick = () =>
		change("Mirror X", (d) => {
			for (const o of d.objects)
				if (selection.has(o.id)) {
					o.x = -o.x;
					o.yaw = -o.yaw;
				}
		});
	for (const [selector, count, radial] of [
		["[data-array]", 5, false],
		["[data-radial]", 8, true],
	])
		q(selector).onclick = () =>
			change("Array objects", (d) => {
				for (const o of d.objects.filter((o) => selection.has(o.id)))
					for (let i = 1; i < count; i++) {
						const angle = (i / count) * Math.PI * 2;
						d.objects.push({
							...structuredClone(o),
							id: crypto.randomUUID(),
							x: o.x + (radial ? Math.cos(angle) * 10 : i * 5),
							z: o.z + (radial ? Math.sin(angle) * 10 : 0),
						});
					}
			});
	q("[data-group]").onclick = () =>
		change("Group", (d) => {
			const id = crypto.randomUUID();
			for (const o of d.objects) if (selection.has(o.id)) o.parent = id;
			d.objects.push({
				id,
				name: "Group",
				type: "group",
				layer: "default",
				tags: [],
				x: 0,
				y: 0,
				z: 0,
				scale: 1,
				yaw: 0,
				properties: {},
			});
		});
	q("[data-ungroup]").onclick = () =>
		change("Ungroup", (d) => {
			for (const o of d.objects)
				if (selection.has(o.id) || selection.has(o.parent)) o.parent = null;
		});
	q("[data-layer]").onclick = () =>
		change("Add layer", (d) =>
			d.layers.push({
				id: crypto.randomUUID(),
				name: "Layer " + d.layers.length,
				visible: true,
				locked: false,
				color: "#70c7ff",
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
			report(`Validation complete: ${warnings.length} warnings`);
		} catch (e) {
			report(e.message);
		}
	};

	adapter.events.on("selection-set", (ids) => {
		selection = new Set(ids);
		refresh();
	});
	adapter.events.on("change", refresh);
	refresh();
	return { refresh };
}
