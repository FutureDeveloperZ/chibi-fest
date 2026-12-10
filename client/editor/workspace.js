import { parseEditorFile, parseEditorText } from "./import.js";

export function enhanceWorkspace(shell, fileDrawerMount, adapter, report) {
	const menu = document.createElement("div");
	menu.className = "editor-context";
	menu.hidden = true;
	shell.append(menu);

	const storage = `wv-editor-layout-${adapter.profile}`;
	let settings = { scale: 1, light: false };
	try {
		settings = {
			...settings,
			...JSON.parse(localStorage.getItem(storage) ?? "{}"),
		};
	} catch {}

	function applySettings() {
		shell.style.zoom = String(settings.scale);
		shell.classList.toggle("editor-light", Boolean(settings.light));
		try {
			localStorage.setItem(storage, JSON.stringify(settings));
		} catch {}
	}
	applySettings();

	const importFile = document.createElement("input");
	importFile.type = "file";
	importFile.accept = ".json";
	importFile.hidden = true;
	shell.append(importFile);
	importFile.onchange = async () => {
		try {
			const file = importFile.files[0];
			if (!file) return;
			if (file.size > 4e6) throw Error("Import exceeds 4 MB");
			await adapter.loadMap(await parseEditorFile(adapter.profile, file));
			report("Document imported");
		} catch (e) {
			report(e.message);
		} finally {
			importFile.value = "";
		}
	};

	const exportJson = () => {
		const blob = new Blob([JSON.stringify(adapter.exportMap(), null, 2)], {
			type: "application/json",
		});
		const a = document.createElement("a");
		a.href = URL.createObjectURL(blob);
		a.download = `${adapter.profile}-${Date.now()}.json`;
		a.click();
		setTimeout(() => URL.revokeObjectURL(a.href), 1000);
		report("Exported JSON");
	};

	const copyShareCode = async () => {
		const bytes = new TextEncoder().encode(JSON.stringify(adapter.exportMap()));
		const stream = new Blob([bytes])
			.stream()
			.pipeThrough(new CompressionStream("gzip"));
		const buffer = new Uint8Array(await new Response(stream).arrayBuffer());
		let binary = "";
		for (const byte of buffer) binary += String.fromCharCode(byte);
		await navigator.clipboard.writeText(`WV1:${btoa(binary)}`);
		report("Share code copied to clipboard");
	};

	const loadShareCode = async () => {
		const code = prompt("Paste WV1 share code");
		if (!code) return;
		if (!code.startsWith("WV1:") || code.length > 4e6)
			throw Error("Invalid share code");
		const bytes = Uint8Array.from(atob(code.slice(4)), (c) => c.charCodeAt(0));
		const stream = new Blob([bytes])
			.stream()
			.pipeThrough(new DecompressionStream("gzip"));
		await adapter.loadMap(
			await parseEditorText(
				adapter.profile,
				await new Response(stream).text(),
			),
		);
		report("Share code loaded");
	};

	const savePreset = () => {
		const name = prompt("Preset name");
		if (!name) return;
		localStorage.setItem(
			`wv-editor-preset-${adapter.profile}-${name}`,
			JSON.stringify(adapter.exportMap()),
		);
		report(`Preset "${name}" saved`);
	};

	const loadPreset = async () => {
		const prefix = `wv-editor-preset-${adapter.profile}-`;
		const names = Object.keys(localStorage)
			.filter((k) => k.startsWith(prefix))
			.map((k) => k.slice(prefix.length));
		if (!names.length) {
			report("No saved presets yet");
			return;
		}
		const name = prompt(`Preset (${names.join(", ")})`);
		if (!name) return;
		const value = localStorage.getItem(prefix + name);
		if (!value) throw Error("Unknown preset");
		await adapter.loadMap(JSON.parse(value));
		report(`Preset "${name}" loaded`);
	};

	// Register workspace tools for Command Palette
	adapter.tools.register("import-json", () => importFile.click());
	adapter.tools.register("export-json", exportJson);
	adapter.tools.register("copy-share-code", copyShareCode);
	adapter.tools.register("load-share-code", loadShareCode);
	adapter.tools.register("save-preset", savePreset);
	adapter.tools.register("load-preset", loadPreset);

	// Mount File / Presets / UI controls into Scene & Env drawer
	if (fileDrawerMount) {
		const fileDetails = document.createElement("details");
		fileDetails.innerHTML = `
			<summary>📁 File, Presets & UI</summary>
			<div class="tool-btn-grid">
				<button type="button" data-ws="import">Import JSON</button>
				<button type="button" data-ws="export">Export JSON</button>
				<button type="button" data-ws="copy-code">Copy Share Code</button>
				<button type="button" data-ws="load-code">Load Share Code</button>
				<button type="button" data-ws="save-preset">Save Preset</button>
				<button type="button" data-ws="load-preset">Load Preset</button>
				${adapter.profile === "map" ? `<button type="button" data-ws="load-draft">Load Draft</button><button type="button" data-ws="measure">📏 Measure</button><button type="button" data-ws="storm">⛈ Storm Ring</button><button type="button" data-ws="thumb">📷 Snapshot PNG</button>` : ""}
			</div>
			<div class="ed-ws-prefs">
				<label>UI Scale <input type="range" min="0.85" max="1.25" step="0.05" data-ws-scale value="${settings.scale}"></label>
				<button type="button" data-ws-theme>${settings.light ? "☾ Dark Theme" : "☀ Light Theme"}</button>
			</div>
			${adapter.profile === "map" ? `<div class="ed-ws-links"><a href="/dev/lobby">Lobby Editor</a><a href="/">Return to Lobby</a></div>` : `<div class="ed-ws-links"><a href="/dev">Map Editor</a><a href="/">Return to Lobby</a></div>`}
		`;
		fileDrawerMount.append(fileDetails);

		const runSafe = (fn) =>
			Promise.resolve()
				.then(fn)
				.catch((e) => report(e.message));

		fileDetails.addEventListener("click", (e) => {
			const ws = e.target.closest("[data-ws]")?.dataset.ws;
			if (!ws) return;
			const handlers = {
				import: () => importFile.click(),
				export: exportJson,
				"copy-code": copyShareCode,
				"load-code": loadShareCode,
				"save-preset": savePreset,
				"load-preset": loadPreset,
				"load-draft": () => adapter.tools.run("load-draft"),
				measure: () => adapter.tools.run("measure"),
				storm: () => adapter.tools.run("storm-preview"),
				thumb: () => adapter.tools.run("thumbnail"),
			};
			if (handlers[ws]) void runSafe(handlers[ws]);
		});

		const scaleInput = fileDetails.querySelector("[data-ws-scale]");
		scaleInput.oninput = (e) => {
			settings.scale = Number(e.target.value);
			applySettings();
		};
		const themeBtn = fileDetails.querySelector("[data-ws-theme]");
		themeBtn.onclick = () => {
			settings.light = !settings.light;
			themeBtn.textContent = settings.light ? "☾ Dark Theme" : "☀ Light Theme";
			applySettings();
		};
	}

	// ── Right-click Context Menu on 3D objects ──────────────────────────────
	let openMenu = false;
	const contextActions = [
		["Translate [E]", () => adapter.tools.run("move")],
		["Rotate [R]", () => adapter.tools.run("rotate")],
		["Scale [S]", () => adapter.tools.run("scale")],
		["Snap To Ground [LALT]", () => adapter.tools.run("surface-snap")],
		["Focus Camera", () => adapter.tools.run("focus")],
		["Clone [C]", () => adapter.tools.run("clone-selected")],
		["Delete [Del]", () => adapter.tools.run("delete-selection")],
	];

	function closeMenu() {
		menu.hidden = true;
		openMenu = false;
	}

	adapter.events.on("context", ({ x, y }) => {
		menu.replaceChildren();
		for (const [label, fn] of contextActions) {
			const b = document.createElement("button");
			b.type = "button";
			b.textContent = label;
			b.onclick = async () => {
				closeMenu();
				try {
					await fn();
				} catch (e) {
					report(e.message);
				}
			};
			menu.append(b);
		}
		menu.hidden = false;
		openMenu = true;
		menu.style.left = "0px";
		menu.style.top = "0px";
		const { width, height } = menu.getBoundingClientRect();
		const zoom = settings.scale || 1;
		menu.style.left = `${Math.max(8, Math.min(x, innerWidth - width - 8)) / zoom}px`;
		menu.style.top = `${Math.max(8, Math.min(y, innerHeight - height - 8)) / zoom}px`;
		menu.querySelector("button")?.focus({ preventScroll: true });
	});

	document.addEventListener("click", (e) => {
		if (openMenu && !menu.contains(e.target)) closeMenu();
	});
	document.addEventListener("keydown", (e) => {
		if (e.key === "Escape" && openMenu) closeMenu();
	});
	adapter.events.on("state", closeMenu);
}
