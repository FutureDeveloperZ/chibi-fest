import { mountAssetBrowser } from "./assets.js";
import { backups, saveBackup } from "./core.js";
import { mountObjectTools } from "./objects.js";
import "./shell.css";
import { mountLobbyVariants } from "./variants.js";
import { enhanceWorkspace } from "./workspace.js";

export function mountEditorShell(root, adapter) {
	const shell = document.createElement("section");
	shell.className = "editor-workbench";
	shell.innerHTML = `
		<!-- Top-Left Keybind HUD Card -->
		<aside class="ed-keybind-hud" aria-label="Editor keybinds">
			<div class="ed-kb-status">
				<span class="ed-kb-dot"></span>
				<span data-kb-mode>Current Mode: Translate | World</span>
			</div>
			<div class="ed-kb-list">
				<button type="button" class="ed-kb-row active" data-kb="move"><kbd>E</kbd><span>Translate Mode</span></button>
				<button type="button" class="ed-kb-row" data-kb="rotate"><kbd>R</kbd><span>Rotate Mode</span></button>
				<button type="button" class="ed-kb-row" data-kb="scale"><kbd>S</kbd><span>Scale Mode</span></button>
				<button type="button" class="ed-kb-row" data-kb="space"><kbd>Q</kbd><span data-kb-space>Relative / World</span></button>
				<button type="button" class="ed-kb-row" data-kb="surface-snap"><kbd>LALT</kbd><span>Snap To Ground</span></button>
				<button type="button" class="ed-kb-row" data-kb="clone-selected"><kbd>C</kbd><span>Clone Object</span></button>
				<button type="button" class="ed-kb-row" data-kb="toggle-freecam"><kbd>F</kbd><span data-kb-freecam>Enter Freecam Mode</span></button>
				<button type="button" class="ed-kb-row" data-kb="done"><kbd>ENTER</kbd><span>Done Editing</span></button>
			</div>
			<div class="ed-kb-foot" data-kb-foot>RMB Look · Wheel Speed (Freecam) · F3 Stats</div>
		</aside>

		<!-- Top-Center Floating Mode Pill Bar -->
		<header class="ed-topbar" role="toolbar" aria-label="Editor toolbar">
			<div class="ed-mode-tabs">
				<button type="button" data-mode="select" class="active">Props</button>
				${
					adapter.profile === "map"
						? `<button type="button" data-mode="terrain">Terrain</button>
				<button type="button" data-mode="paint">Paint</button>
				<button type="button" data-mode="parts">Map Parts</button>`
						: ""
				}
			</div>
			<span class="ed-bar-sep"></span>
			<div class="ed-bar-group">
				<button type="button" data-action="undo" title="Undo (Ctrl+Z)" disabled>↶</button>
				<button type="button" data-action="redo" title="Redo (Ctrl+Y)" disabled>↷</button>
			</div>
			<span class="ed-bar-sep"></span>
			<div class="ed-bar-group">
				<button type="button" data-action="playtest" class="ed-btn-play" title="Playtest map">▶ Play</button>
				<button type="button" data-action="save-draft" class="ed-btn-save" title="Save Draft (Ctrl+S)">💾 Save</button>
				<button type="button" data-action="apply-live" class="ed-btn-apply" title="Apply Draft to live local game">⚡ Apply</button>
				<button type="button" data-action="backups" title="Browser Snapshots & Backups">Backups</button>
			</div>
			<span class="ed-bar-sep"></span>
			<div class="ed-bar-group">
				<button type="button" data-action="scene-drawer" title="Outliner, Layers, Environment & File">Scene / Env</button>
				<button type="button" data-action="prop-drawer" class="active" title="Toggle Bottom Prop Drawer">Props Drawer</button>
			</div>
		</header>

		<!-- Top-Right Compact View / Stats Pill -->
		<div class="ed-quick-views">
			<button type="button" data-view="top" title="Top Camera">TOP</button>
			<button type="button" data-view="front" title="Front Camera">FRONT</button>
			<button type="button" data-view="side" title="Side Camera">SIDE</button>
			${adapter.profile === "map" ? `<button type="button" data-view="minimap" title="Full Map (M)">MAP</button><button type="button" data-view="stats" title="Engine Stats (F3)">F3</button>` : ""}
		</div>

		<!-- Center Placement / Drawing Hint Pill -->
		<div class="ed-action-hud" hidden></div>

		<!-- Contextual Right Side Drawer (Hidden in default Props mode!) -->
		<aside class="ed-side-drawer" hidden>
			<div class="ed-drawer-head">
				<span class="ed-drawer-title" data-drawer-title>Scene & Environment</span>
				<button type="button" class="ed-drawer-close" data-drawer-close title="Close drawer">×</button>
			</div>
			<div class="ed-drawer-body">
				<div class="ed-drawer-pane" data-pane="terrain" hidden></div>
				<div class="ed-drawer-pane" data-pane="paint" hidden></div>
				<div class="ed-drawer-pane" data-pane="parts" hidden></div>
				<div class="ed-drawer-pane" data-pane="scene" hidden></div>
			</div>
		</aside>

		<!-- Bottom Floating HUD (Prop Drawer + Compact Transform Card side-by-side) -->
		<div class="ed-bottom-hud">
			<div class="ed-bottom-drawer-slot"></div>
			<div class="ed-bottom-transform-slot"></div>
		</div>

		<!-- Subtle Bottom-Left Status Toast Anchor -->
		<div class="ed-toast-stack" aria-live="polite"></div>

		<!-- Command Palette Dialog (Ctrl+K) -->
		<dialog class="engine-palette-dialog">
			<form method="dialog">
				<input placeholder="Search editor commands…" aria-label="Search commands">
				<div data-commands></div>
				<button>Close</button>
			</form>
		</dialog>

		<!-- Backups Modal Dialog -->
		<dialog class="engine-backups-dialog">
			<form method="dialog">
				<div class="backups-header">
					<strong>Browser Snapshots & Backups (${adapter.profile})</strong>
					<button type="button" data-save-snapshot>+ Save Snapshot Now</button>
				</div>
				<p class="backups-help">Your work is auto-saved to browser storage automatically. Snapshots keep the last 5 restore points in IndexedDB.</p>
				<div class="backups-list" data-backups-list></div>
				<button class="backups-close-btn">Close</button>
			</form>
		</dialog>
	`;
	root.append(shell);
	root.dataset.editorState = adapter.state;

	const keybindHud = shell.querySelector(".ed-keybind-hud");
	const kbModeLabel = shell.querySelector("[data-kb-mode]");
	const kbSpaceLabel = shell.querySelector("[data-kb-space]");
	const kbFreecamLabel = shell.querySelector("[data-kb-freecam]");
	const kbFoot = shell.querySelector("[data-kb-foot]");
	const topbar = shell.querySelector(".ed-topbar");
	const quickViews = shell.querySelector(".ed-quick-views");
	const actionHud = shell.querySelector(".ed-action-hud");
	const sideDrawer = shell.querySelector(".ed-side-drawer");
	const drawerTitle = shell.querySelector("[data-drawer-title]");
	const drawerCloseBtn = shell.querySelector("[data-drawer-close]");
	const bottomHud = shell.querySelector(".ed-bottom-hud");
	const bottomDrawerSlot = shell.querySelector(".ed-bottom-drawer-slot");
	const bottomTransformSlot = shell.querySelector(".ed-bottom-transform-slot");
	const toastStack = shell.querySelector(".ed-toast-stack");
	const paletteDialog = shell.querySelector(".engine-palette-dialog");
	const backupsDialog = shell.querySelector(".engine-backups-dialog");
	const backupsList = shell.querySelector("[data-backups-list]");

	const sideDrawerPanes = {
		terrain: shell.querySelector('[data-pane="terrain"]'),
		paint: shell.querySelector('[data-pane="paint"]'),
		parts: shell.querySelector('[data-pane="parts"]'),
		scene: shell.querySelector('[data-pane="scene"]'),
	};

	let editorMode = "select"; // "select" | "terrain" | "paint" | "parts"
	let activeDrawer = null; // null | "terrain" | "paint" | "parts" | "scene"
	let gizmoState = { mode: "translate", space: "world", snap: false, grid: true };
	let freecam = false;
	let flySpeed = 40;
	let activePlacement = null;
	let drawingHint = null;
	let swapActive = false;

	const report = (text) => {
		if (!text) return;
		const toast = document.createElement("div");
		toast.className = "editor-toast";
		toast.textContent = text;
		toastStack.append(toast);
		while (toastStack.children.length > 3) toastStack.firstChild.remove();
		setTimeout(() => toast.remove(), 2600);
	};

	const execute = async (name, fn) => {
		try {
			await fn();
			if (name) report(name);
		} catch (error) {
			report(error?.message ?? String(error));
		}
	};

	function updateKeybindHud() {
		const modeNames = {
			translate: "Translate",
			rotate: "Rotate",
			scale: "Scale",
		};
		const spaceName = gizmoState.space === "local" ? "Local" : "World";

		if (freecam) {
			kbModeLabel.textContent = `Current Mode: Freecam ON (${flySpeed} m/s)`;
			keybindHud.classList.add("is-freecam");
			kbFreecamLabel.textContent = "Exit Freecam Mode";
			kbFoot.textContent = "WASD Fly · Space/Ctrl Up/Down · Shift Boost · Wheel Speed";
		} else {
			keybindHud.classList.remove("is-freecam");
			kbFreecamLabel.textContent = "Enter Freecam Mode";
			if (activePlacement) {
				kbModeLabel.textContent = `Placing: ${activePlacement.id}`;
			} else if (editorMode === "terrain") {
				kbModeLabel.textContent = "Current Mode: Terrain Sculpt";
			} else if (editorMode === "paint") {
				kbModeLabel.textContent = "Current Mode: Terrain Paint";
			} else if (editorMode === "parts") {
				kbModeLabel.textContent = "Current Mode: Map Parts";
			} else {
				kbModeLabel.textContent = `Current Mode: ${modeNames[gizmoState.mode] ?? "Translate"} | ${spaceName}`;
			}
			kbFoot.textContent = "RMB Look · Wheel Rotate (Ghost) · F3 Stats";
		}

		kbSpaceLabel.textContent =
			gizmoState.space === "local" ? "Relative (Local)" : "World Space";

		const mappedTool = {
			translate: "move",
			rotate: "rotate",
			scale: "scale",
		}[gizmoState.mode];

		for (const row of keybindHud.querySelectorAll(".ed-kb-row")) {
			const kb = row.dataset.kb;
			const isActive =
				(!freecam && editorMode === "select" && kb === mappedTool) ||
				(kb === "toggle-freecam" && freecam);
			row.classList.toggle("active", Boolean(isActive));
		}
	}

	function setDrawer(paneName) {
		activeDrawer = paneName;
		const titles = {
			terrain: "⛰ Terrain Sculpt",
			paint: "🎨 Terrain Paint",
			parts: "🧩 Map Parts & Regions",
			scene: "⊞ Scene & Environment",
		};
		sideDrawer.hidden = !activeDrawer;
		shell.classList.toggle("drawer-open", Boolean(activeDrawer));
		if (activeDrawer) {
			drawerTitle.textContent = titles[activeDrawer] ?? "Inspector";
		}
		for (const [key, el] of Object.entries(sideDrawerPanes)) {
			el.hidden = key !== activeDrawer;
		}
		topbar
			.querySelector('[data-action="scene-drawer"]')
			?.classList.toggle("active", activeDrawer === "scene");
	}

	function setMode(nextMode) {
		editorMode = nextMode;
		for (const b of topbar.querySelectorAll("[data-mode]")) {
			b.classList.toggle("active", b.dataset.mode === editorMode);
		}
		if (editorMode === "select") {
			if (activeDrawer !== "scene") setDrawer(null);
		} else {
			setDrawer(editorMode);
			adapter.events.emit("placement-mode", null);
		}
		adapter.events.emit("editor-mode", editorMode);
		updateKeybindHud();
	}

	drawerCloseBtn.onclick = () => {
		if (activeDrawer && activeDrawer !== "scene") {
			setMode("select");
		} else {
			setDrawer(null);
		}
	};

	function updateActionHud() {
		if (drawingHint) {
			actionHud.hidden = false;
			actionHud.textContent = drawingHint;
		} else if (activePlacement) {
			actionHud.hidden = false;
			actionHud.textContent = `Placing: ${activePlacement.id} (${activePlacement.size.x.toFixed(1)}×${activePlacement.size.y.toFixed(1)}×${activePlacement.size.z.toFixed(1)}m) · Click to place · Wheel to rotate · Right-click / Enter / Esc to stop`;
		} else {
			actionHud.hidden = true;
		}
	}

	// ── Keybind HUD Click Handlers ──────────────────────────────────────────
	keybindHud.addEventListener("click", (e) => {
		const row = e.target.closest("[data-kb]");
		if (!row) return;
		const kb = row.dataset.kb;
		if (kb === "done") {
			handleDoneEditing();
			return;
		}
		if (kb === "toggle-freecam") {
			if (adapter.tools.tools.has("toggle-freecam")) {
				void execute(null, () => adapter.tools.run("toggle-freecam"));
			} else if (adapter.tools.tools.has("focus")) {
				void execute(null, () => adapter.tools.run("focus"));
			}
			return;
		}
		if (["move", "rotate", "scale"].includes(kb) && editorMode !== "select") {
			setMode("select");
		}
		if (adapter.tools.tools.has(kb)) {
			void execute(null, () => adapter.tools.run(kb));
		}
	});

	function handleDoneEditing() {
		if (drawingHint) {
			adapter.events.emit("done-editing");
			return;
		}
		if (activePlacement) {
			adapter.events.emit("placement-mode", null);
			report("Exited placement mode");
			return;
		}
		if (swapActive) {
			adapter.events.emit("change-object-mode", null);
			return;
		}
		if (editorMode !== "select") {
			setMode("select");
			return;
		}
		adapter.events.emit("select", null);
		adapter.events.emit("selection-set", []);
		adapter.events.emit("done-editing");
	}

	// ── Top Bar Handlers ────────────────────────────────────────────────────
	topbar.addEventListener("click", async (e) => {
		const modeBtn = e.target.closest("[data-mode]");
		if (modeBtn) {
			setMode(modeBtn.dataset.mode);
			return;
		}
		const actionBtn = e.target.closest("[data-action]");
		if (!actionBtn) return;
		const action = actionBtn.dataset.action;

		if (action === "undo") {
			void execute("Undo", () => adapter.undo());
		} else if (action === "redo") {
			void execute("Redo", () => adapter.redo());
		} else if (action === "playtest") {
			const next = adapter.state === "Playtest" ? "Editing" : "Playtest";
			adapter.setState(next);
		} else if (action === "save-draft") {
			void execute("Draft saved", async () => {
				if (adapter.tools.tools.has("save-draft")) {
					await adapter.tools.run("save-draft");
				} else {
					const draft = adapter.exportMap();
					try {
						localStorage.setItem(
							`wv-${adapter.profile}-draft`,
							JSON.stringify(draft),
						);
					} catch {
						await saveBackup(adapter.profile, draft);
					}
					try {
						await fetch(`/api/${adapter.profile}-draft`, {
							method: "POST",
							headers: { "Content-Type": "application/json" },
							body: JSON.stringify(draft),
						});
					} catch {}
				}
			});
		} else if (action === "apply-live") {
			void execute("Applied live", async () => {
				if (adapter.tools.tools.has("apply-live")) {
					await adapter.tools.run("apply-live");
				} else {
					const draft = adapter.exportMap();
					await fetch(`/api/${adapter.profile}-draft`, {
						method: "POST",
						headers: { "Content-Type": "application/json" },
						body: JSON.stringify(draft),
					});
					const r = await fetch(`/api/${adapter.profile}-apply`, {
						method: "POST",
						headers: { "Content-Type": "application/json" },
						body: "{}",
					});
					if (!r.ok) throw Error((await r.json()).error ?? "Apply failed");
				}
			});
		} else if (action === "backups") {
			await openBackupsModal();
		} else if (action === "scene-drawer") {
			setDrawer(activeDrawer === "scene" ? null : "scene");
		} else if (action === "prop-drawer") {
			adapter.events.emit("toggle-prop-drawer");
		}
	});

	quickViews.addEventListener("click", (e) => {
		const view = e.target.closest("[data-view]")?.dataset.view;
		if (!view) return;
		if (view === "top") {
			void execute(null, () =>
				adapter.tools.run(adapter.profile === "map" ? "camera-top" : "top"),
			);
		} else if (view === "front") {
			void execute(null, () => adapter.tools.run("front-view"));
		} else if (view === "side") {
			void execute(null, () => adapter.tools.run("side-view"));
		} else if (view === "minimap" && adapter.tools.tools.has("toggle-minimap")) {
			void adapter.tools.run("toggle-minimap");
		} else if (view === "stats" && adapter.tools.tools.has("toggle-stats")) {
			void adapter.tools.run("toggle-stats");
		}
	});

	// ── Backups Modal ───────────────────────────────────────────────────────
	async function openBackupsModal() {
		backupsList.replaceChildren();
		const items = await backups(adapter.profile);
		if (!items.length) {
			const empty = document.createElement("p");
			empty.className = "ed-muted-note";
			empty.textContent =
				"No snapshots saved yet. Click '+ Save Snapshot Now' or wait 30s for autosave.";
			backupsList.append(empty);
		} else {
			for (const item of items) {
				const row = document.createElement("div");
				row.className = "backup-row";
				const count = item.data?.editor?.objects?.length ?? 0;
				row.innerHTML = `<span>${new Date(item.date).toLocaleString()} · ${count} objects</span><button type="button">Restore</button>`;
				row.querySelector("button").onclick = async () => {
					backupsDialog.close();
					await execute("Snapshot restored", () => adapter.loadMap(item.data));
				};
				backupsList.append(row);
			}
		}
		if (!backupsDialog.open) backupsDialog.showModal();
	}

	backupsDialog.querySelector("[data-save-snapshot]").onclick = async () => {
		await execute("Snapshot saved", () =>
			saveBackup(adapter.profile, adapter.exportMap()),
		);
		await openBackupsModal();
	};

	// ── Command Palette (Ctrl+K) ────────────────────────────────────────────
	const commands = {
		"Translate Mode [E]": () => adapter.tools.run("move"),
		"Rotate Mode [R]": () => adapter.tools.run("rotate"),
		"Scale Mode [S]": () => adapter.tools.run("scale"),
		"Toggle World / Local Space [Q]": () => adapter.tools.run("space"),
		"Toggle Snap": () => adapter.tools.run("snap"),
		"Toggle Ground Grid": () => adapter.tools.run("grid"),
		"Snap Selected To Ground [LALT]": () => adapter.tools.run("surface-snap"),
		"Clone Selected [C]": () => adapter.tools.run("clone-selected"),
		"Focus Selection": () => adapter.tools.run("focus"),
		"Place Selected At Camera": () => adapter.tools.run("place-here"),
		"Ruler / Measure": () => adapter.tools.run("measure"),
		"Storm Ring Preview": () => adapter.tools.run("storm-preview"),
		"Capture Snapshot PNG": () => adapter.tools.run("thumbnail"),
		"Toggle Engine Stats [F3]": () =>
			adapter.tools.tools.has("toggle-stats") && adapter.tools.run("toggle-stats"),
		"Toggle Scene & Env Drawer": () =>
			setDrawer(activeDrawer === "scene" ? null : "scene"),
		"Open Backups": () => openBackupsModal(),
		"Import JSON": () => adapter.tools.run("import-json"),
		"Export JSON": () => adapter.tools.run("export-json"),
		"Copy Share Code": () => adapter.tools.run("copy-share-code"),
		"Load Share Code": () => adapter.tools.run("load-share-code"),
		"Save Preset": () => adapter.tools.run("save-preset"),
		"Load Preset": () => adapter.tools.run("load-preset"),
		"Camera Orbit Mode": () =>
			adapter.tools.tools.has("camera-orbit") && adapter.tools.run("camera-orbit"),
		"Camera Fly Mode": () =>
			adapter.tools.tools.has("camera-fly") && adapter.tools.run("camera-fly"),
		Undo: () => adapter.undo(),
		Redo: () => adapter.redo(),
	};

	function renderPalette() {
		const container = paletteDialog.querySelector("[data-commands]");
		container.replaceChildren();
		const q = paletteDialog.querySelector("input").value.toLowerCase();
		for (const [name, fn] of Object.entries(commands)) {
			if (q && !name.toLowerCase().includes(q)) continue;
			const b = document.createElement("button");
			b.type = "button";
			b.textContent = name;
			b.onclick = () => {
				paletteDialog.close();
				void execute(null, fn);
			};
			container.append(b);
		}
	}
	paletteDialog.querySelector("input").oninput = renderPalette;

	// ── Adapter Event Subscriptions ─────────────────────────────────────────
	adapter.events.on("gizmo-state", (g) => {
		gizmoState = { ...gizmoState, ...g };
		updateKeybindHud();
	});

	adapter.events.on("freecam-change", (active) => {
		freecam = Boolean(active);
		updateKeybindHud();
	});

	adapter.events.on("fly-speed", (spd) => {
		flySpeed = spd;
		updateKeybindHud();
	});

	adapter.events.on("placement-mode", (asset) => {
		activePlacement = asset;
		updateActionHud();
		updateKeybindHud();
	});

	adapter.events.on("change-object-mode", (target) => {
		swapActive = Boolean(target);
	});

	adapter.events.on("drawing-hud", (text) => {
		drawingHint = text;
		updateActionHud();
	});

	adapter.events.on("prop-drawer-state", ({ collapsed }) => {
		topbar
			.querySelector('[data-action="prop-drawer"]')
			?.classList.toggle("active", !collapsed);
	});

	adapter.events.on("state", (state) => {
		shell.classList.toggle("editor-closed", state === "Closed");
		root.dataset.editorState = state;
		const playBtn = topbar.querySelector('[data-action="playtest"]');
		if (playBtn) {
			playBtn.textContent = state === "Playtest" ? "⏹ Stop" : "▶ Play";
			playBtn.classList.toggle("playing", state === "Playtest");
		}
		if (
			state === "Closed" &&
			new URLSearchParams(location.search).has("embedded")
		) {
			parent.postMessage({ type: "wv-editor-close" }, location.origin);
		}
		report(state);
	});

	adapter.events.on("history", () => {
		const undoBtn = topbar.querySelector('[data-action="undo"]');
		const redoBtn = topbar.querySelector('[data-action="redo"]');
		if (undoBtn) undoBtn.disabled = !adapter.timeline.done.length;
		if (redoBtn) redoBtn.disabled = !adapter.timeline.future.length;
	});

	adapter.events.on("command", report);

	// ── Keybind-Driven Shortcuts (Respects Freecam Mode!) ───────────────────
	const onKeyDown = (e) => {
		const inInput =
			e.target instanceof HTMLInputElement ||
			e.target instanceof HTMLTextAreaElement ||
			e.target instanceof HTMLSelectElement ||
			e.target?.isContentEditable;

		if (e.code === "F2") {
			e.preventDefault();
			adapter.setState(adapter.state === "Closed" ? "Editing" : "Closed");
			return;
		}
		if (e.code === "F3" && adapter.tools.tools.has("toggle-stats")) {
			e.preventDefault();
			void adapter.tools.run("toggle-stats");
			return;
		}

		if (adapter.state !== "Editing" || inInput || root.querySelector("dialog[open]")) {
			return;
		}

		// Global chords
		if (e.ctrlKey || e.metaKey) {
			if (e.code === "KeyK") {
				e.preventDefault();
				renderPalette();
				paletteDialog.showModal();
				return;
			}
			if (e.code === "KeyZ") {
				e.preventDefault();
				void execute(e.shiftKey ? "Redo" : "Undo", () =>
					e.shiftKey ? adapter.redo() : adapter.undo(),
				);
				return;
			}
			if (e.code === "KeyY") {
				e.preventDefault();
				void execute("Redo", () => adapter.redo());
				return;
			}
			if (e.code === "KeyS") {
				e.preventDefault();
				topbar.querySelector('[data-action="save-draft"]')?.click();
				return;
			}
			return;
		}

		// Toggle Freecam [F] works in both states!
		if (e.code === "KeyF" && !e.repeat) {
			e.preventDefault();
			if (adapter.tools.tools.has("toggle-freecam")) {
				void adapter.tools.run("toggle-freecam");
			} else if (adapter.tools.tools.has("focus")) {
				void adapter.tools.run("focus");
			}
			return;
		}

		if (e.code === "Escape") {
			if (freecam && adapter.tools.tools.has("toggle-freecam")) {
				void adapter.tools.run("toggle-freecam");
				return;
			}
			if (activePlacement) {
				adapter.events.emit("placement-mode", null);
				return;
			}
			if (swapActive) {
				adapter.events.emit("change-object-mode", null);
				return;
			}
			return;
		}

		// While Freecam is ON, let WASD/Q/Space/Shift drive camera movement freely!
		if (freecam) return;

		if (e.code === "KeyE" && !e.repeat) {
			e.preventDefault();
			if (editorMode !== "select") setMode("select");
			void adapter.tools.run("move");
		} else if (e.code === "KeyR" && !e.repeat) {
			e.preventDefault();
			if (editorMode !== "select") setMode("select");
			void adapter.tools.run("rotate");
		} else if (e.code === "KeyS" && !e.repeat) {
			e.preventDefault();
			if (editorMode !== "select") setMode("select");
			void adapter.tools.run("scale");
		} else if (e.code === "KeyQ" && !e.repeat) {
			e.preventDefault();
			void adapter.tools.run("space");
		} else if (e.code === "AltLeft" && !e.repeat && !e.shiftKey) {
			e.preventDefault();
			void adapter.tools.run("surface-snap");
		} else if (e.code === "KeyC" && !e.repeat) {
			e.preventDefault();
			void adapter.tools.run("clone-selected");
		} else if (e.code === "Enter" && !e.repeat) {
			e.preventDefault();
			handleDoneEditing();
		} else if (e.code === "Delete" || e.code === "Backspace") {
			e.preventDefault();
			void adapter.tools.run("delete-selection");
		} else if (e.code === "Digit1" && !e.repeat) {
			if (editorMode !== "select") setMode("select");
			void adapter.tools.run("move");
		} else if (e.code === "Digit2" && !e.repeat) {
			if (editorMode !== "select") setMode("select");
			void adapter.tools.run("rotate");
		} else if (e.code === "Digit3" && !e.repeat) {
			if (editorMode !== "select") setMode("select");
			void adapter.tools.run("scale");
		}
	};
	window.addEventListener("keydown", onKeyDown);

	// Autosave IndexedDB backup every 30s
	const backupTimer = setInterval(() => {
		void saveBackup(adapter.profile, adapter.exportMap()).catch(() => {});
	}, 30000);

	window.addEventListener(
		"pagehide",
		() => {
			clearInterval(backupTimer);
			window.removeEventListener("keydown", onKeyDown);
		},
		{ once: true },
	);

	// Mount sub-modules
	mountObjectTools(bottomTransformSlot, sideDrawerPanes.scene, adapter, report);
	enhanceWorkspace(shell, sideDrawerPanes.scene, adapter, report);
	mountAssetBrowser(bottomDrawerSlot, adapter, report);
	mountLobbyVariants(sideDrawerPanes.scene, adapter, report);

	updateKeybindHud();

	return {
		report,
		shell,
		bottomHud,
		sideDrawer,
		sideDrawerPanes,
		setMode,
		setDrawer,
	};
}
