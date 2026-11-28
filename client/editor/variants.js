export function mountLobbyVariants(shell, adapter, report) {
	if (adapter.profile !== "lobby") return;
	const panel = document.createElement("details");
	panel.innerHTML =
		"<summary>Lobby variants & schedules</summary><button data-save-variant>Save current as variant</button><div data-variants></div>";
	shell.append(panel);
	async function request(body) {
		const r = await fetch(
				"/api/lobby-variants",
				body
					? {
							method: "POST",
							headers: { "Content-Type": "application/json" },
							body: JSON.stringify(body),
						}
					: {},
			),
			v = await r.json();
		if (!r.ok) throw Error(v.error);
		return v;
	}
	async function refresh() {
		try {
			const variants = await request(),
				list = panel.querySelector("[data-variants]");
			list.replaceChildren();
			for (const v of variants) {
				const row = document.createElement("div"),
					name = document.createElement("strong");
				name.textContent = v.name;
				row.append(name);
				for (const key of ["start", "end"]) {
					const label = document.createElement("label");
					label.textContent = key;
					const input = document.createElement("input");
					input.type = "datetime-local";
					if (v[key]) {
						const date = new Date(v[key]);
						input.value = new Date(date - date.getTimezoneOffset() * 60000)
							.toISOString()
							.slice(0, 16);
					}
					input.onchange = async () => {
						v[key] = input.value ? new Date(input.value).toISOString() : null;
						try {
							await request(variants);
							report("Variant schedule saved");
						} catch (e) {
							report(e.message);
						}
					};
					label.append(input);
					row.append(label);
				}
				for (const [name, fn] of [
					["Load draft", () => adapter.loadMap(v.layout)],
					["Activate", () => request({ activate: v.id })],
					[
						"Delete",
						async () => {
							if (confirm("Delete variant " + v.name + "?")) {
								await request(variants.filter((x) => x.id !== v.id));
								await refresh();
							}
						},
					],
				]) {
					const button = document.createElement("button");
					button.textContent = name;
					button.onclick = async () => {
						try {
							await fn();
							report(name + " · " + v.name);
						} catch (e) {
							report(e.message);
						}
					};
					row.append(button);
				}
				list.append(row);
			}
		} catch (e) {
			report(e.message);
		}
	}
	panel.querySelector("[data-save-variant]").onclick = async () => {
		const name = prompt("Variant name");
		if (!name) return;
		try {
			const all = await request();
			all.push({
				id: crypto.randomUUID(),
				name,
				start: null,
				end: null,
				layout: adapter.exportMap(),
			});
			await request(all);
			await refresh();
			report("Lobby variant saved");
		} catch (e) {
			report(e.message);
		}
	};
	panel.ontoggle = () => {
		if (panel.open) void refresh();
	};
}
