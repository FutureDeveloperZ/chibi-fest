const layouts = new WeakMap(),
	observers = new WeakMap();
export function applyLobbyUI(root, layout) {
	layouts.set(root, layout);
	if (!observers.has(root)) {
		const observer = new ResizeObserver(() =>
			applyLobbyUI(root, layouts.get(root)),
		);
		observer.observe(root);
		const card = root.querySelector(".wv-ready-controls");
		if (card) observer.observe(card);
		observers.set(root, observer);
	}
	const cfg = layout.ui,
		nav = root.querySelector(".wv-lobby-nav"),
		intel = root.querySelector(".wv-lobby-intel"),
		ready = root.querySelector(".wv-ready-controls");
	if (!nav) return;
	Object.assign(nav.style, { left: cfg.navX + "%", top: cfg.navY + "%" });
	Object.assign(intel.style, {
		left: cfg.intelX + "%",
		top: cfg.intelY + "%",
		display: cfg.intelVisible ? "" : "none",
	});
	Object.assign(ready.style, {
		left: cfg.readyX + "%",
		top: cfg.readyY + "%",
		right: "auto",
		bottom: "auto",
		width: `min(${cfg.readyWidth}px, calc(100% - ${cfg.readyX}% - 8px))`,
	});
	const footer = root.querySelector(".wv-lobby-footer");
	footer.style.display = cfg.footerVisible ? "" : "none";
	const reservedHeight = ready.offsetHeight + footer.offsetHeight + 8;
	ready.style.top = `max(0px, min(${cfg.readyY}%, calc(100% - ${reservedHeight}px)))`;
	if (root.clientWidth < 760)
		Object.assign(ready.style, {
			left: "auto",
			right: "12px",
			top: "auto",
			bottom: "64px",
			width: "min(246px, calc(100% - 24px))",
		});
	intel.querySelector("h1").textContent = cfg.title;
	intel.querySelector("h1").style.whiteSpace = "pre-line";
	intel.querySelector("p").textContent = cfg.subtitle;

	root.style.setProperty("--lobby-accent", cfg.accent);
	const readyButton = root.querySelector('[data-act="ready"]');
	if (readyButton) {
		readyButton.style.removeProperty("background");
		readyButton.style.setProperty("--lobby-accent", cfg.accent);
	}
}
