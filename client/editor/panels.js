export function makeDockablePanels(shell, profile) {
	const key = "wv-editor-panels-" + profile;
	let saved = {};
	try {
		saved = JSON.parse(localStorage.getItem(key) ?? "{}");
	} catch {}
	const persist = () => localStorage.setItem(key, JSON.stringify(saved));
	for (const panel of shell.querySelectorAll(
		".editor-object-tools>details,.editor-assets",
	)) {
		const summary = panel.querySelector("summary");
		if (!summary) continue;
		const id = summary.textContent,
			state = saved[id] ?? {};
		if (state.open !== undefined) panel.open = state.open;
		const dock = document.createElement("button");
		dock.type = "button";
		dock.title = "Float or dock panel";
		dock.textContent = "↗";
		dock.style.float = "right";
		summary.append(dock);
		function apply() {
			panel.classList.toggle("editor-panel-floating", state.floating === true);
			if (state.floating) {
				panel.style.left = (state.x ?? 350) + "px";
				panel.style.top = (state.y ?? 100) + "px";
				panel.style.width = (state.width ?? 320) + "px";
				panel.style.height = (state.height ?? 300) + "px";
			} else
				for (const k of ["left", "top", "width", "height"]) panel.style[k] = "";
		}
		apply();
		dock.onclick = (e) => {
			e.preventDefault();
			e.stopPropagation();
			state.floating = !state.floating;
			saved[id] = state;
			apply();
			persist();
		};
		let start = null;
		summary.onpointerdown = (e) => {
			if (e.target === dock || !state.floating) return;
			const rect = panel.getBoundingClientRect();
			start = { x: e.clientX, y: e.clientY, left: rect.left, top: rect.top };
			summary.setPointerCapture(e.pointerId);
		};
		summary.onpointermove = (e) => {
			if (!start) return;
			state.x = Math.max(0, start.left + e.clientX - start.x);
			state.y = Math.max(0, start.top + e.clientY - start.y);
			apply();
		};
		summary.onpointerup = () => {
			start = null;
			saved[id] = state;
			persist();
		};
		const previousToggle = panel.ontoggle;
		panel.ontoggle = (e) => {
			previousToggle?.(e);
			state.open = panel.open;
			saved[id] = state;
			persist();
		};
		const resize = new ResizeObserver(() => {
			if (state.floating) {
				state.width = panel.offsetWidth;
				state.height = panel.offsetHeight;
				saved[id] = state;
				persist();
			}
		});
		resize.observe(panel);
		window.addEventListener("pagehide", () => resize.disconnect(), {
			once: true,
		});
	}
}
