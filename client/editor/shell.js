import { mountLobbyVariants } from "./variants.js";
import { makeDockablePanels } from "./panels.js";
import { mountAssetBrowser } from "./assets.js";
import { enhanceWorkspace } from "./workspace.js";
import { mountObjectTools } from "./objects.js";
import "./shell.css";
import { saveBackup, backups } from "./core.js";
export function mountEditorShell(root, adapter) {
	const shell = document.createElement("section");
	shell.className = "editor-workbench";
	shell.innerHTML = `<header><strong>${adapter.profile.toUpperCase()} WORKBENCH</strong><button data-action="undo">Undo</button><button data-action="redo">Redo</button><button data-action="export">Export</button><button data-action="backups">Backups</button><button data-action="palette">Commands · Ctrl K</button></header><details><summary>Activity & backups</summary><ol data-history></ol></details><output role="status">Ready · autosave every 30 seconds</output><dialog><form method="dialog"><input placeholder="Search commands…" aria-label="Search commands"><div data-commands></div><button>Close</button></form></dialog>`;
	root.append(shell);
	const selectionStatus = document.createElement("small");
	selectionStatus.style.cssText = "display:block;color:#9baabd;padding-top:6px";
	shell.append(selectionStatus);
	let selectionCount = 0;
	adapter.events.on("selection-count", (count) => (selectionCount = count));
	const statusTimer = setInterval(() => {
		selectionStatus.textContent = `${adapter.state} · ${selectionCount} selected · ${adapter.lastSnapshot.editor?.objects.length ?? 0} objects · grid 1 m · X ${adapter.cursor?.x.toFixed(1) ?? "—"} Z ${adapter.cursor?.z.toFixed(1) ?? "—"}`;
	}, 300);
	const status = shell.querySelector("output"),
		log = shell.querySelector("[data-history]"),
		dialog = shell.querySelector("dialog");
	const report = (text) => {
		status.textContent = text;
		const toast = document.createElement("div");
		toast.className = "editor-toast";
		toast.textContent = text;
		shell.append(toast);
		setTimeout(() => toast.remove(), 2500);
		const row = document.createElement("li");
		row.textContent = `${new Date().toLocaleTimeString()} · ${text}`;
		log.prepend(row);
	};
	const execute = async (name, fn) => {
		try {
			await fn();
			report(name);
		} catch (error) {
			report(error.message);
		}
	};
	const commands = {
		"Capture map thumbnail": () => adapter.tools.run("thumbnail"),
		"Snap selected to surface": () => adapter.tools.run("surface-snap"),
		"Preview storm phases": () => adapter.tools.run("storm-preview"),
		"Measure ruler": () => adapter.tools.run("measure"),
		"Customize hotkey": () => {
			const name = prompt("Command name: " + Object.keys(commands).join(", "));
			if (!commands[name]) return;
			const chord = prompt("Shortcut, e.g. Ctrl+KeyG or Shift+KeyL");
			if (chord) {
				hotkeys[chord] = name;
				localStorage.setItem("wv-editor-hotkeys", JSON.stringify(hotkeys));
				report("Hotkey saved");
			}
		},
		"Toggle editor": () =>
			adapter.setState(adapter.state === "Closed" ? "Editing" : "Closed"),
		Playtest: () => adapter.setState("Playtest"),
		"Stop playtest": () => adapter.setState("Editing"),
		"Focus selection": () => adapter.tools.run("focus"),
		"Top view": () =>
			adapter.tools.run(adapter.profile === "map" ? "camera-top" : "top"),
		"Orbit view": () => adapter.tools.run("camera-orbit"),
		"Fly view": () => adapter.tools.run("camera-fly"),
		"Toggle grid": () => adapter.tools.run("grid"),
		"Toggle snapping": () => adapter.tools.run("snap"),
		"Local/world gizmo": () => adapter.tools.run("space"),
		"Place selected at camera": () => adapter.tools.run("place-here"),
		Undo: () => adapter.undo(),
		Redo: () => adapter.redo(),
		"Export JSON": () => {
			const url = URL.createObjectURL(
				new Blob([JSON.stringify(adapter.exportMap(), null, 2)], {
					type: "application/json",
				}),
			);
			const a = document.createElement("a");
			a.href = url;
			a.download = `${adapter.profile}-draft.json`;
			a.click();
			setTimeout(() => URL.revokeObjectURL(url), 1000);
		},
		"Save backup": () => saveBackup(adapter.profile, adapter.exportMap()),
	};
	function palette() {
		const list = shell.querySelector("[data-commands]"),
			query = shell.querySelector("dialog input").value.toLowerCase();
		list.replaceChildren();
		for (const [name, fn] of Object.entries(commands)) {
			if (!name.toLowerCase().includes(query)) continue;
			const b = document.createElement("button");
			b.type = "button";
			b.textContent = name;
			b.onclick = () => {
				dialog.close();
				void execute(name, fn);
			};
			list.append(b);
		}
	}
	shell.querySelector("dialog input").oninput = palette;
	shell.onclick = async (e) => {
		const action = e.target.closest("[data-action]")?.dataset.action;
		if (action === "palette") {
			palette();
			dialog.showModal();
		} else if (action === "undo" || action === "redo")
			void execute(action, commands[action === "undo" ? "Undo" : "Redo"]);
		else if (action === "export")
			void execute("Exported JSON", commands["Export JSON"]);
		else if (action === "backups") {
			await execute("Backups loaded", async () => {
				const items = await backups(adapter.profile);
				log.replaceChildren();
				for (const item of items) {
					const li = document.createElement("li"),
						b = document.createElement("button");
					b.textContent = `Restore ${new Date(item.date).toLocaleString()}`;
					b.onclick = () =>
						execute("Backup restored", () => adapter.loadMap(item.data));
					li.append(b);
					log.append(li);
				}
			});
		}
	};
	adapter.events.on("state", (state) => {
		shell.classList.toggle("editor-closed", state === "Closed");
		root.dataset.editorState = state;
		if (
			state === "Closed" &&
			new URLSearchParams(location.search).has("embedded")
		)
			parent.postMessage({ type: "wv-editor-close" }, location.origin);
		report(state);
	});
	let hotkeys = {};
	try {
		hotkeys = JSON.parse(localStorage.getItem("wv-editor-hotkeys") ?? "{}");
	} catch {}
	const key = (e) => {
		const chord = [
			e.ctrlKey || e.metaKey ? "Ctrl" : null,
			e.shiftKey ? "Shift" : null,
			e.altKey ? "Alt" : null,
			e.code,
		]
			.filter(Boolean)
			.join("+");
		if (
			hotkeys[chord] &&
			commands[hotkeys[chord]] &&
			!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)
		) {
			e.preventDefault();
			void execute(hotkeys[chord], commands[hotkeys[chord]]);
			return;
		}
		if (e.code === "F2") {
			e.preventDefault();
			adapter.setState(adapter.state === "Closed" ? "Editing" : "Closed");
			return;
		}
		if (
			(e.ctrlKey || e.metaKey) &&
			e.code === "KeyY" &&
			!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)
		) {
			e.preventDefault();
			void execute("Redo", commands.Redo);
		}
		if ((e.ctrlKey || e.metaKey) && e.code === "KeyK") {
			e.preventDefault();
			palette();
			dialog.showModal();
		}
	};
	window.addEventListener("keydown", key);
	const timer = setInterval(
		() =>
			execute("Autosaved backup", () =>
				saveBackup(adapter.profile, adapter.exportMap()),
			),
		30000,
	);
	window.addEventListener(
		"pagehide",
		() => {
			clearInterval(timer);
			clearInterval(statusTimer);
			window.removeEventListener("keydown", key);
		},
		{ once: true },
	);
	adapter.events.on("command", report);
	const historyPanel = document.createElement("details");
	historyPanel.innerHTML = "<summary>Command history</summary><ol></ol>";
	shell.append(historyPanel);
	adapter.events.on("history", (entries) => {
		historyPanel.querySelector("ol").replaceChildren(
			...entries.map((label, index) => {
				const item = document.createElement("li");
				item.textContent = `${index + 1}. ${label}`;
				return item;
			}),
		);
		shell.querySelector('[data-action="undo"]').disabled =
			!adapter.timeline.done.length;
		shell.querySelector('[data-action="redo"]').disabled =
			!adapter.timeline.future.length;
	});
	mountObjectTools(shell, adapter, report);
	enhanceWorkspace(shell, adapter, report);
	mountAssetBrowser(shell, adapter, report);
	makeDockablePanels(shell, adapter.profile);
	mountLobbyVariants(shell, adapter, report);
	const cube = document.createElement("div");
	cube.className = "editor-view-cube";
	for (const [label, tool] of [
		["TOP", adapter.profile === "map" ? "camera-top" : "top"],
		["FRONT", "front-view"],
		["SIDE", "side-view"],
	]) {
		const button = document.createElement("button");
		button.textContent = label;
		button.title = label.toLowerCase() + " camera";
		button.onclick = () => execute(label, () => adapter.tools.run(tool));
		cube.append(button);
	}
	shell.append(cube);
	return { report };
}
