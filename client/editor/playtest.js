import {
	applyWorldEdits,
	terrainHeight,
	isBlocked,
} from "../../shared/world.js";
import { validateMapEdits } from "../../shared/map-edit-validation.js";
export async function openPlaytest(root) {
	const saved = JSON.parse(
		sessionStorage.getItem("wv-editor-playtest") ?? "null",
	);
	if (!saved) throw Error("Start playtest from the map editor");
	applyWorldEdits(validateMapEdits(saved.layout));
	const [
		{ createRoom, join, command, tick, snapshot },
		{ createField },
		{ createUI },
	] = await Promise.all([
		import("../../server/match.mjs"),
		import("../field.js"),
		import("../ui.js"),
	]);
	const roster = await fetch("/api/model-catalog").then((r) => r.json());
	const session = {
		id: "editor-player",
		name: "Developer",
		models: new Set(roster.map((a) => a.modelId ?? a.id)),
	};
	session.models.add("c010_00");
	const room = createRoom();
	join(room, session);
	let field;
	const send = (type, fields = {}) =>
		command(room, session, { ...fields, type }, ["c010_00"]);
	const ui = createUI(root, {
		input: () => {},
		pickup: () => send("pickup"),
		reload: () => send("reload"),
		map: (open) => field?.map(open),
		fire: (value) => field?.fire(value),
		scope: () => field?.scope(),
		crouch: () => field?.crouch(),
		sprint: (value) => field?.sprint(value),
		drop: () => send("drop"),
		select: () => {},
		ready: () => {},
		mode: () => {},
		party: () => {},
		replay: () => {},
		invite: () => {},
	});
	send("ready");
	room.phase = "battle";
	room.elapsed = 0;
	for (const p of room.players.values()) {
		p.aboard = false;
		const target = p.landing ?? saved.position;
		p.x = target.x;
		p.z = target.z;
		p.y = terrainHeight(p.x, p.z);
	}
	const p = room.players.get(session.id);
	let target = saved.position;
	if (isBlocked(target.x, target.z, 0.7)) {
		const loot = room.loot.find((l) => !isBlocked(l.x, l.z, 0.7));
		if (loot) target = loot;
	}
	p.x = target.x;
	p.z = target.z;
	p.y = terrainHeight(p.x, p.z);
	p.alive = true;
	if (room.loot[0]) Object.assign(room.loot[0], { x: p.x + 1, z: p.z });
	field = createField(ui.canvas, {
		input: (data) => send("input", data),
		pickup: () => send("pickup"),
		reload: () => send("reload"),
		drop: () => send("drop"),
		error: (text) => ui.error(text),
	});
	const stop = document.createElement("button");
	stop.textContent = "Stop playtest · Esc";
	stop.style.cssText =
		"position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:1000;padding:12px;background:#1b2635;color:white;border:1px solid #70c7ff";
	root.append(stop);
	const finish = () =>
		parent.postMessage({ type: "wv-playtest-stop" }, location.origin);
	stop.onclick = finish;
	window.addEventListener("keydown", (e) => {
		if (e.code === "Escape") finish();
	});
	const update = () => {
		tick(room);
		const state = snapshot(room, session.id);
		ui.update(state);
		field.update(state, session.id);
	};
	update();
	const timer = setInterval(update, 50);
	window.addEventListener("pagehide", () => clearInterval(timer), {
		once: true,
	});
	window.editorPlaytest = { room, session, field };
}
export function installPlaytest(adapter, getPosition) {
	let frame = null;
	adapter.events.on("state", (state) => {
		if (state === "Playtest" && adapter.profile === "map") {
			sessionStorage.setItem(
				"wv-editor-playtest",
				JSON.stringify({
					layout: adapter.exportMap(),
					position: getPosition(),
				}),
			);
			frame = document.createElement("iframe");
			frame.src = "/dev/playtest";
			frame.title = "Isolated combat playtest";
			frame.style.cssText =
				"position:fixed;inset:0;width:100vw;height:100vh;border:0;z-index:10000;background:#101722";
			document.body.append(frame);
		} else {
			frame?.remove();
			frame = null;
		}
	});
	window.addEventListener("message", (e) => {
		if (
			e.origin === location.origin &&
			e.source === frame?.contentWindow &&
			e.data?.type === "wv-playtest-stop"
		)
			adapter.setState("Editing");
	});
}
