import { parseEditorFile, parseEditorText } from "./import.js";
export function enhanceWorkspace(shell, adapter, report) {
	const bar = document.createElement("nav");
	bar.className = "editor-menu";
	bar.innerHTML = `<button data-menu="File">File</button><button data-menu="Edit">Edit</button><button data-menu="View">View</button><button data-menu="Tools">Tools</button><button data-menu="Window">Window</button><button data-menu="Help">Help</button><select aria-label="Dock position"><option value="right">Right dock</option><option value="left">Left dock</option><option value="float">Floating</option></select><label>UI <input type="range" min=".8" max="1.5" step=".1" value="1" aria-label="UI scale"></label><button data-theme>Light / dark</button>`;
	shell.prepend(bar);
	const menu = document.createElement("div");
	menu.className = "editor-context";
	menu.hidden = true;
	shell.append(menu);
	const storage = "wv-editor-layout-" + adapter.profile;
	let settings = { dock: "right", scale: 1, light: false };
	try {
		settings = {
			...settings,
			...JSON.parse(localStorage.getItem(storage) ?? "{}"),
		};
	} catch {}
	function apply() {
		shell.dataset.dock = settings.dock;
		shell.style.zoom = settings.scale;
		shell.classList.toggle("editor-light", settings.light);
		localStorage.setItem(storage, JSON.stringify(settings));
	}
	apply();
	bar.querySelector("select").value = settings.dock;
	bar.querySelector("select").onchange = (e) => {
		settings.dock = e.target.value;
		apply();
	};
	bar.querySelector("input").value = settings.scale;
	bar.querySelector("input").oninput = (e) => {
		settings.scale = Number(e.target.value);
		apply();
	};
	bar.querySelector("[data-theme]").onclick = () => {
		settings.light = !settings.light;
		apply();
	};
	const importFile = document.createElement("input");
	importFile.type = "file";
	importFile.accept = ".json";
	importFile.hidden = true;
	shell.append(importFile);
	importFile.onchange = async () => {
		try {
			if (importFile.files[0].size > 4e6) throw Error("Import exceeds 4 MB");
			await adapter.loadMap(
				await parseEditorFile(adapter.profile, importFile.files[0]),
			);
			report("Document imported");
		} catch (e) {
			report(e.message);
		}
	};
	const actions = {
		File: {
			"Import JSON": () => importFile.click(),
			"Copy share code": async () => {
				const bytes = new TextEncoder().encode(
					JSON.stringify(adapter.exportMap()),
				);
				const stream = new Blob([bytes])
					.stream()
					.pipeThrough(new CompressionStream("gzip"));
				const buffer = new Uint8Array(await new Response(stream).arrayBuffer());
				let binary = "";
				for (const byte of buffer) binary += String.fromCharCode(byte);
				await navigator.clipboard.writeText("WV1:" + btoa(binary));
				report("Share code copied");
			},
			"Load share code": async () => {
				const code = prompt("Paste WV1 share code");
				if (!code) return;
				if (!code.startsWith("WV1:") || code.length > 4e6)
					throw Error("Invalid share code");
				const bytes = Uint8Array.from(atob(code.slice(4)), (c) =>
					c.charCodeAt(0),
				);
				const stream = new Blob([bytes])
					.stream()
					.pipeThrough(new DecompressionStream("gzip"));
				await adapter.loadMap(
					await parseEditorText(
						adapter.profile,
						await new Response(stream).text(),
					),
				);
			},
			"Save preset": () => {
				const name = prompt("Preset name");
				if (name) {
					localStorage.setItem(
						"wv-editor-preset-" + adapter.profile + "-" + name,
						JSON.stringify(adapter.exportMap()),
					);
					report("Preset saved");
				}
			},
			"Load preset": async () => {
				const prefix = "wv-editor-preset-" + adapter.profile + "-",
					names = Object.keys(localStorage)
						.filter((k) => k.startsWith(prefix))
						.map((k) => k.slice(prefix.length));
				const name = prompt("Preset: " + names.join(", "));
				if (name) {
					const value = localStorage.getItem(prefix + name);
					if (!value) throw Error("Unknown preset");
					await adapter.loadMap(JSON.parse(value));
				}
			},
		},
		Edit: { Undo: () => adapter.undo(), Redo: () => adapter.redo() },
		View: {
			Grid: () => adapter.tools.run("grid"),
			"Focus selection": () => adapter.tools.run("focus"),
			"Top view": () => adapter.tools.run("top"),
		},
		Tools: {
			Snap: () => adapter.tools.run("snap"),
			"Local/world": () => adapter.tools.run("space"),
			Playtest: () => adapter.setState("Playtest"),
			"Stop playtest": () => adapter.setState("Editing"),
		},
		Window: {
			"Collapse panels": () =>
				shell
					.querySelectorAll(".editor-object-tools details")
					.forEach((d) => (d.open = false)),
			"Expand panels": () =>
				shell
					.querySelectorAll(".editor-object-tools details")
					.forEach((d) => (d.open = true)),
		},
		Help: {
			Shortcuts: () =>
				alert(
					"F2: toggle editor\nCtrl K: command palette\nCtrl Z / Ctrl Y: undo / redo\n1 / 2 / 3: move / rotate / scale\nF: focus selection\nShift/Ctrl click: multi-select\nWASD: fly\nV: walk/fly\nM: full map",
				),
		},
	};
	function open(name) {
		menu.replaceChildren();
		for (const [label, fn] of Object.entries(actions[name])) {
			const b = document.createElement("button");
			b.textContent = label;
			b.onclick = async () => {
				menu.hidden = true;
				try {
					await fn();
				} catch (e) {
					report(e.message);
				}
			};
			menu.append(b);
		}
		menu.hidden = false;
	}
	for (const button of bar.querySelectorAll("[data-menu]"))
		button.onclick = () => open(button.dataset.menu);
	adapter.events.on("context", (point) => {
		open("Edit");
		menu.style.position = "fixed";
		menu.style.left = point.x + "px";
		menu.style.top = point.y + "px";
	});
	shell.addEventListener("contextmenu", (e) => {
		e.preventDefault();
		open("Edit");
	});
	let drag = null;
	const header = shell.querySelector("header");
	header.onpointerdown = (e) => {
		if (e.target.closest("button,input,select")) return;
		const r = shell.getBoundingClientRect();
		drag = { x: e.clientX, y: e.clientY, left: r.left, top: r.top };
		header.setPointerCapture(e.pointerId);
	};
	header.onpointermove = (e) => {
		if (!drag) return;
		settings.dock = "float";
		shell.style.left = Math.max(0, drag.left + e.clientX - drag.x) + "px";
		shell.style.top = Math.max(0, drag.top + e.clientY - drag.y) + "px";
		shell.style.right = "auto";
		shell.style.bottom = "auto";
	};
	header.onpointerup = () => {
		drag = null;
	};
}
