import { installLiveEditor } from "./editor/live-entry.js";
import { getLobbyLayout, setLobbyLayout } from "../shared/lobby-layout.js";
import { applyLobbyUI } from "./lobby-layout-ui.js";
import { battleAudio } from "./battle-audio.js";
import { connectGame } from "./connection.js";
import { createUI } from "./ui.js";

window.addEventListener("pointerdown", battleAudio.unlock, { passive: true });
window.addEventListener("keydown", battleAudio.unlock);

let partyStage,
	pendingParty,
	partyEntries = [];
let connection, field, preview, pendingField, latest, activePreview;
installLiveEditor({
	pause: (open) => field?.map(open),
	profile: () => latest?.phase ?? "lobby",
});
function render(snapshot) {
	latest = snapshot;
	if (!connection) return;
	ui.update(snapshot);
	if (field) field.update(snapshot, connection.id);
	else if (snapshot.phase !== "lobby" && !pendingField) {
		pendingField = import("./field.js")
			.then(({ createField }) => {
				field = createField(ui.canvas, {
					input: (data) => connection?.input(data),
					drop: () => connection?.drop(),
					pickup: () => connection?.pickup(),
					reload: () => connection?.reload(),
					error: (text) => ui.error(text),
				});
				field.update(latest, connection.id);
			})
			.catch((e) => ui.error("The battlefield could not open. " + e.message));
	}
}
const ui = createUI(document.querySelector("#app"), {
	pickup: () => connection?.pickup(),
	reload: () => connection?.reload(),
	map: (open) => field?.map(open),
	fire: (active) => field?.fire(active),
	select: (id) => connection?.select(id),
	ready: () => connection?.ready(),
	mode: (value) => connection?.setMode(value),
	scope: () => field?.scope(),
	crouch: () => field?.crouch(),
	sprint: (value) => field?.sprint(value),
	drop: () => connection?.drop(),
	replay: () => connection?.replay(),
	async invite() {
		try {
			return await connection?.invite();
		} catch {
			ui.error("Could not open the invitation. Try again.");
		}
	},
	async party(entries) {
		partyEntries = entries;
		if (partyStage) {
			partyStage(entries);
			return;
		}
		if (!entries.length || pendingParty) return;
		pendingParty = import("./party-stage.js");
		try {
			const { createPartyStage } = await pendingParty;
			partyStage = createPartyStage(ui.partyCanvas, (text) => ui.error(text));
			partyStage(partyEntries);
		} finally {
			pendingParty = null;
		}
	},
	async preview(id) {
		activePreview = id;
		if (!ui.previewCanvas) return;
		if (!preview && id) {
			const { createPreview } = await import("./models.js");
			if (id !== activePreview) return;
			preview ??= createPreview(ui.previewCanvas, (text) => ui.error(text));
		}
		return preview?.(id);
	},
	retry: () => window.location.reload(),
});
async function openLobby() {
	try {
		connection = await connectGame({
			onState: render,
			onStatus: (text) => ui.status(text),
			onError: (text) => ui.error(text),
		});
		ui.setConnection(connection);
		render(connection.state);
	} catch (error) {
		ui.error(error.message);
	}
}
void openLobby();

applyLobbyUI(document.querySelector("#app"), getLobbyLayout());
setInterval(async () => {
	if (document.hidden || latest?.phase !== "lobby") return;
	try {
		const response = await fetch("/api/lobby-layout");
		if (response.ok) {
			const next = await response.json();
			if (JSON.stringify(next) !== JSON.stringify(getLobbyLayout())) {
				setLobbyLayout(next);
				applyLobbyUI(document.querySelector("#app"), next);
			}
		}
	} catch {}
}, 3000);
