async function open() {
	if (location.pathname.replace(/\/$/, "") === "/gamemodes/zombies") {
		const { openZombies } = await import("../gamemodes/zombies/mode.js");
		openZombies(document.querySelector("#app"));
		return;
	}
	const [{ applyWorldEdits }, { emptyMapEdits }] = await Promise.all([
		import("../shared/world.js"),
		import("../shared/map-edit-state.js"),
	]);
	const edits = await fetch("/api/map-layout")
		.then((r) => (r.ok ? r.json() : emptyMapEdits()))
		.catch(() => emptyMapEdits());
	applyWorldEdits(edits);
	const { setLobbyLayout, defaultLobbyLayout } = await import(
		"../shared/lobby-layout.js"
	);
	setLobbyLayout(
		await fetch("/api/lobby-layout")
			.then((r) => (r.ok ? r.json() : defaultLobbyLayout()))
			.catch(() => defaultLobbyLayout()),
	);
	if (location.pathname === "/dev/playtest") {
		const { openPlaytest } = await import("./editor/playtest.js");
		await openPlaytest(document.querySelector("#app"));
		return;
	}
	if (location.pathname === "/dev/lobby") {
		const { openLobbyEditor } = await import("./lobby-editor.js");
		await openLobbyEditor(document.querySelector("#app"));
		return;
	}

	if (location.pathname === "/dev") {
		import("./dev-map.js")
			.then(({ openMapDev }) => openMapDev(document.querySelector("#app")))
			.catch((error) => {
				document.querySelector("#app").textContent =
					"Map dev could not open: " + error.message;
			});
	} else void import("./main.js");
}
void open().catch((error) => {
	document.querySelector("#app").textContent = error.message;
});
