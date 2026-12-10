import { mapCatalog, findMap } from "../gamemodes/zombies/maps.js";
import { WEAPONS, PICKUP_RADIUS } from "../shared/weapons.js";
import { MAX_PLAYERS, terrainHeight } from "../shared/world.js";
import { settings, saveSettings } from "./settings.js";
import { battleAudio } from "./battle-audio.js";
import "./ui.css";
import { createTacticalMap } from "./tactical-map.js";
import { combatHudMarkup, createCombatHud, updateHealthHud } from "./combat-hud.js";

const paths = {
	people:
		'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2m1-15a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5"/>',
	user: '<circle cx="12" cy="8" r="3.5"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
	help: '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4.5 2.6c-1.1.6-1.5 1-1.5 2.4m0 2.8v.2"/>',
	invite:
		'<circle cx="9" cy="8" r="3"/><path d="M2 21v-2a7 7 0 0 1 13-3m4-8v8m-4-4h8"/>',
	arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
	grid: '<path d="M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z"/>',
	chevron: '<path d="m9 5 7 7-7 7"/>',
	cross: '<path d="m5 5 14 14m0-14L5 19"/>',
	check: '<path d="m4 12 5 5L20 6"/>',
	search: '<circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/>',
	wings: '<path d="m2 7 8 2 2 7 2-7 8-2-5 7-3 1-2 4-2-4-3-1z"/>',
	pin: '<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/>',
	lock: '<rect x="5" y="10" width="14" height="11" rx="1"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
};
function ico(key) {
	return (
		'<svg class="wv-ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
		paths[key] +
		"</svg>"
	);
}
function make(tag, cls, text) {
	const node = document.createElement(tag);
	if (cls) node.className = cls;
	if (text !== undefined) node.textContent = text;
	return node;
}
function portrait(entry, lazy = false) {
	if (!entry?.portraitUrl) {
		const fallback = make("span", "wv-fallback");
		fallback.innerHTML = ico("user");
		return fallback;
	}
	const img = make("img");
	img.alt = "";
	if (lazy) img.loading = "lazy";
	img.src = entry.portraitUrl;
	return img;
}
const formatClock = (seconds) =>
	Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");

function nearbyLoot(state, me, grounded) {
	let nearby = null,
		distance = Infinity;
	if (grounded && me.y <= terrainHeight(me.x, me.z) + 0.2)
		for (const item of state.loot ?? []) {
			const range = Math.hypot(me.x - item.x, me.z - item.z);
			if (range <= PICKUP_RADIUS && range < distance) {
				nearby = item;
				distance = range;
			}
		}
	if (grounded && me.y <= terrainHeight(me.x, me.z) + 0.2 && me.reserve < 180)
		for (const box of state.ammoBoxes ?? []) {
			const range = Math.hypot(me.x - box.x, me.z - box.z);
			if (range <= PICKUP_RADIUS && range <= distance) {
				nearby = box;
				distance = range;
			}
		}
	if (!nearby) return null;
	const verb = nearby.weapon ? (me.weapon ? "Swap" : "Equip") : "Collect";
	return {
		verb,
		text: verb + " " + (nearby.weapon ? WEAPONS[nearby.weapon].name : "ammo +" + nearby.amount),
	};
}

export function createUI(root, actions) {
	root.classList.add("wv");
	root.innerHTML = `
    <canvas id="field-canvas" aria-label="Battlefield"></canvas>
    <div class="wv-lobby">
      <header class="wv-bar">
        <div class="wv-brand"><img src="/art/nikke.png" alt="Nikke"><span>Wings of Victory</span></div>
        <div class="wv-bar-right"><span class="wv-mode">Connecting</span><button data-act="room" class="wv-icon-text" aria-label="Players in lobby">${ico("people")}<span data-role="count">0</span></button><button class="wv-icon-button" data-act="help" aria-label="How to play">${ico("help")}</button></div>
      </header>
      <div class="wv-body">
        <nav class="wv-lobby-nav" aria-label="Lobby"><button data-act="maps">Maps</button><button data-act="roster">Locker</button><button data-act="settings">Settings</button></nav>
        <aside class="wv-lobby-intel"><p>Wings of Victory</p><h1>Surface<br>operations.</h1><div class="wv-intel-rule"></div><span>Your Nikke</span><strong data-role="selected-name">Select in Locker</strong><button data-act="roster">Change Nikke</button></aside>
        <div class="wv-party-stage"><canvas class="wv-party-models" aria-hidden="true"></canvas><div class="wv-party" aria-label="Party slots"></div></div>
        <div class="wv-ready-controls" data-gamemode="br">
          <div class="wv-gamemode-tabs" role="tablist" aria-label="Game mode">
            <button type="button" role="tab" data-gamemode-pick="br" aria-selected="false" disabled>Battle Royale · WIP</button>
            <button type="button" role="tab" data-gamemode-pick="zombies" aria-selected="true">Zombies</button>
          </div>
          <button class="wv-location-card" data-act="maps"><span data-role="map-kicker">Current map</span><strong data-role="map-title">Surface</strong><small data-role="map-sub">City Forest · Harbor · Crystal · Ark</small></button>
          <div class="wv-match-mode-row" data-role="br-mode-row"><label>Match mode <select aria-label="Match mode" disabled><option value="solo">Solo</option><option value="squads">Squads</option></select></label></div>
          <div class="wv-match-mode-row wv-zombies-meta" data-role="zombies-mode-row" hidden><label>Survival map <select data-role="survival-map">${mapCatalog.map(map=>'<option value="'+map.id+'">'+map.name+'</option>').join("")}</select></label></div>
          <button class="wv-deploy" data-act="ready" disabled>Ready Up</button>
          <p data-role="host-note"></p>
        </div>
      </div>
      <footer class="wv-lobby-footer"><span>Surface operations</span><span>Room <b data-role="party-count">1 / 100</b></span><button data-act="invite">Invite friends +</button></footer>
    </div>
    <div class="wv-field-overlay" hidden>
      <div class="wv-match-top"><button class="wv-map-button" data-act="map" aria-label="Open field map"><kbd>M</kbd> Map</button>
      <div class="wv-match-summary"><strong data-role="phase"></strong><span data-role="timer"></span></div></div>

      <div class="wv-drop" hidden><strong>Wings of Victory</strong><button class="wv-deploy" data-act="drop">Drop now ${ico("arrow")}</button></div>
      ${combatHudMarkup}
    </div>
    <div class="wv-result" hidden><div class="wv-result-box"><p>Battle results</p><h2 data-role="result-title"></h2><p data-role="result-detail"></p><button class="wv-deploy" data-act="replay">Return to lobby ${ico("arrow")}</button></div></div>
    <dialog class="wv-map" aria-labelledby="wv-map-title"><div class="wv-dialog-bar"><h2 id="wv-map-title">Field map</h2><button class="wv-icon-button" data-act="close-map" aria-label="Close map">${ico("cross")}</button></div><div class="wv-map-stage"><canvas width="768" height="768" aria-label="Field map showing districts, weapon pickups, your position and the safe zone"></canvas></div><div class="wv-map-legend"><span class="map-me">You</span><span class="map-loot">Weapon</span><span class="map-ammo">Ammo</span><span class="map-zone">Safe zone</span></div></dialog>
    <dialog class="wv-roster">
      <div class="wv-dialog-bar"><div><span class="wv-mark">${ico("grid")}</span><h2>Locker</h2></div><button class="wv-icon-button" data-act="close-roster" aria-label="Close roster">${ico("cross")}</button></div>
      <div class="wv-roster-body">
        <div class="wv-library"><div class="wv-filters">
          <label class="wv-search">${ico("search")}<input type="search" aria-label="Search Nikkes" placeholder="Search Nikkes"></label>
          <select aria-label="Filter by rarity"><option value="">All rarities</option><option>SSR</option><option>SR</option><option>R</option></select>
          <select aria-label="Filter by ownership"><option value="">All models</option><option value="owned">Owned only</option></select>
        </div><span class="wv-matches"></span><div class="wv-grid"></div></div>
        <section class="wv-detail"><div class="wv-stage"><canvas aria-label="Selected Nikke model"></canvas></div><div class="wv-detail-info"><div><p class="wv-detail-meta"></p><h3></h3></div><button class="wv-deploy" data-act="equip">Select Nikke</button></div></section>
      </div>
    </dialog>
    <dialog class="wv-panel"><div class="wv-dialog-bar"><h2></h2><button class="wv-icon-button" data-act="close-panel" aria-label="Close">${ico("cross")}</button></div><div class="wv-panel-body"></div></dialog>
    <div class="wv-message" role="status" hidden><span></span><button data-act="retry" hidden>Reconnect</button><button class="wv-icon-button" data-act="dismiss" aria-label="Dismiss">${ico("cross")}</button></div>`;
	const el = (selector) => root.querySelector(selector);
	const role = (name) => el('[data-role="' + name + '"]');
	const act = (name) => el('[data-act="' + name + '"]');
	const roster = el(".wv-roster"),
		panel = el(".wv-panel");
	const canvas = el("#field-canvas"),
		previewCanvas = el(".wv-stage canvas");
	const grid = el(".wv-grid"),
		search = el(".wv-search input");
	const [rarity, ownership] = root.querySelectorAll(".wv-filters select");
	const map = el(".wv-map");
	const drawMap = createTacticalMap(map.querySelector("canvas"));
	const combatHud = createCombatHud(root, actions, { interaction: nearbyLoot });
	let connection, snapshot, activeId, viewed, messageTimer;
	const selectedGameMode = "zombies";
	let survivalMap=findMap(null);
	let items = new Map();
	const local = () => snapshot?.players.find((p) => p.id === connection?.id);
	const allowed = (unit) =>
		Boolean(unit && (connection?.mode === "practice" || unit.owned));
	const tell = (str, retry = false, persistent = false) => {
		clearTimeout(messageTimer);
		const box = el(".wv-message");
		box.hidden = !str;
		box.querySelector("span").textContent = str || "";
		act("retry").hidden = !retry;
		if (str && !persistent)
			messageTimer = setTimeout(() => {
				box.hidden = true;
			}, 4500);
	};
	const call = (name, ...args) => {
		try {
			Promise.resolve(actions[name]?.(...args)).catch((e) =>
				tell(e.message || "Action failed."),
			);
		} catch (e) {
			tell(e.message || "Action failed.");
		}
	};
	const readyControls = el(".wv-ready-controls");
	const modeSelect = el(".wv-ready-controls select");
	modeSelect.addEventListener("change", () => {
		battleAudio.uiSwitch();
		call("mode", modeSelect.value);
	});
	role("survival-map").onchange=event=>{survivalMap=findMap(event.target.value);syncReadyCard();battleAudio.uiSwitch();};
	function syncReadyCard() {
		const isZombies = selectedGameMode === "zombies";
		readyControls.dataset.gamemode = selectedGameMode;
		for (const tab of readyControls.querySelectorAll("[data-gamemode-pick]")) {
			tab.setAttribute(
				"aria-selected",
				String(tab.dataset.gamemodePick === selectedGameMode),
			);
		}
		role("map-kicker").textContent = isZombies ? "Survival map" : "Current map";
		role("map-title").textContent = isZombies ? survivalMap.name : "Surface";
		role("map-sub").textContent = isZombies
			? survivalMap.environment
			: "City Forest · Harbor · Crystal · Ark";
		role("br-mode-row").hidden = isZombies;
		role("zombies-mode-row").hidden = !isZombies;
		const me = local();
		const host = snapshot && connection && snapshot.hostId === connection.id;
		const readyBtn = act("ready");
		if (isZombies) {
			readyBtn.disabled = false;
			readyBtn.textContent = "Play Zombies";
			readyBtn.dataset.ready = "false";
			role("host-note").textContent =
				"Hold the breaches against corrupted Nikkes. Wall buys, doors & Pack-a-Punch.";
		} else {
			modeSelect.value = snapshot?.mode ?? "solo";
			modeSelect.disabled = !host;
			readyBtn.disabled = !activeId;
			readyBtn.textContent = me?.ready ? "Cancel Ready" : "Ready Up";
			readyBtn.dataset.ready = String(Boolean(me?.ready));
			role("host-note").textContent = !activeId
				? "Select a Nikke in the Locker."
				: me?.ready
					? "Waiting for players in this room to ready up."
					: snapshot?.mode === "squads"
						? "Players form squads of five in join order."
						: "Every player for themselves.";
		}
	}
	syncReadyCard();
	function renderParty(state, me) {
		const friends = state.players.filter(
			(p) => p.id !== me?.id && p.connected && !p.bot,
		);
		const models = [];
		el(".wv-party").replaceChildren(
			...Array.from({ length: 5 }, (_, i) => {
				const local = i === 2;
				const player = local ? me : friends[[2, 0, -1, 1, 3][i]];
				const unit = items.get(player?.modelId);
				const slot = make("button", "wv-party-slot");
				slot.dataset.act = local ? "roster" : player ? "room" : "invite";
				slot.append(
					...(unit ? [] : [make("i", "wv-party-plus", "+")]),
					make(
						"strong",
						"",
						unit?.name ??
							(local ? "Select a Nikke" : (player?.name ?? "Invite friend")),
					),
				);
				if (player)
					slot.append(
						make(
							"span",
							"",
							(local ? "You" : player.name) + (player.ready ? " · Ready" : ""),
						),
					);
				models.push({
					name: player?.name ?? "Commander",
					playerId: player?.id ?? "empty-" + i,
					modelId: unit?.id,
					element: slot,
					local,
					index: i,
				});
				return slot;
			}),
		);
		call("party", models);
	}
	function showDetail(id) {
		const unit = items.get(id);
		if (!unit) return;
		viewed = id;
		for (const card of grid.children)
			card.setAttribute("aria-pressed", String(card.dataset.unit === id));
		el(".wv-detail h3").textContent = unit.name;
		el(".wv-detail-meta").textContent = [
			unit.rarity,
			unit.corporation,
			unit.weapon ? "Class " + unit.weapon : "",
		]
			.filter(Boolean)
			.join("  /  ");
		act("equip").disabled = !allowed(unit);
		act("equip").textContent = allowed(unit)
			? activeId === id
				? "Equipped"
				: "Equip Nikke"
			: "Locked in inventory";
		call("preview", id);
	}
	function drawGrid() {
		const q = search.value.trim().toLowerCase();
		const list = [...items.values()].filter(
			(v) =>
				(!q || (v.name + " " + v.id).toLowerCase().includes(q)) &&
				(!rarity.value || v.rarity === rarity.value) &&
				(!ownership.value || v.owned),
		);
		el(".wv-matches").textContent =
			list.length + (list.length === 1 ? " model" : " models");
		grid.replaceChildren(
			...list.map((v) => {
				const card = make("button", "wv-card");
				card.dataset.unit = v.id;
				card.dataset.rarity = v.rarity || "";
				card.setAttribute(
					"aria-label",
					v.name + (allowed(v) ? "" : ", locked"),
				);
				card.setAttribute("aria-pressed", String(v.id === viewed));
				card.append(
					portrait(v, true),
					make("span", "wv-card-rarity", v.rarity || "—"),
					make("strong", "", v.name),
				);
				if (!allowed(v)) {
					const lock = make("i", "wv-card-lock");
					lock.innerHTML = ico("lock");
					card.append(lock);
				}
				return card;
			}),
		);
		if (!list.length)
			grid.append(make("p", "wv-no-match", "No Nikkes match these filters."));
		grid.scrollTop = 0;
	}
	function openRoster(id) {
		if (!items.size) return;
		search.value = rarity.value = ownership.value = "";
		drawGrid();
		roster.showModal();
		showDetail(id ?? activeId ?? items.keys().next().value);
	}
	roster.addEventListener("close", () => {
		viewed = null;
		call("preview", null);
	});
	for (const control of [search, rarity, ownership])
		control.addEventListener("input", drawGrid);
	function fillRoom() {
		const body = el(".wv-panel-body");
		body.replaceChildren(
			...(snapshot?.players || [])
				.filter((p) => !p.bot && p.connected)
				.map((p) => {
					const line = make("div", "wv-room-row");
					line.append(
						make("strong", "", p.name),
						make("span", "", p.id === snapshot.hostId ? "Host" : "Member"),
					);
					return line;
				}),
		);
	}
	function openPanel(name) {
		const help = name === "help";
		el(".wv-panel h2").textContent =
			{ help: "How to play", maps: "Maps", settings: "Settings" }[name] ??
			"Players in lobby";
		panel.dataset.panel = name;
		if (help) {
			if (selectedGameMode === "zombies") {
				el(".wv-panel-body").innerHTML = '<p>Survive each round against corrupted Nikkes. Earn points for repairs and eliminations, then spend them on wall guns, doors, or Pack-a-Punch.</p><dl><dt>Move and aim</dt><dd>WASD and mouse</dd><dt>Fire / reload</dt><dd>Left click / R</dd><dt>Switch weapon</dt><dd>Q</dd><dt>Buy or unlock</dt><dd>Face the object and press E</dd><dt>Rebuild</dt><dd>Hold E at a damaged window</dd><dt>Pause</dt><dd>Esc</dd></dl><p class="wv-touch-help">Drag left to move and right to aim. Tap the reserve weapon to switch.</p>';
			} else
			el(".wv-panel-body").innerHTML =
				'<p>Choose a Nikke and board Wings of Victory. You land unarmed. Find a weapon and stay inside the shrinking safe zone.</p><dl><dt>Drop</dt><dd>Space</dd><dt>Move</dt><dd>W A S D or arrow keys</dd><dt>Look</dt><dd>Click the field to capture the mouse. Press Escape to release it. If capture is blocked, move the cursor over the field to aim; hold Alt while recentering the cursor.</dd><dt>Fire</dt><dd>Hold the primary mouse button</dd><dt>Equip</dt><dd>E near a weapon to pick it up or swap</dd><dt>Scope</dt><dd>Hold right-click with a sniper rifle</dd><dt>Crouch</dt><dd>C to toggle, or hold Ctrl</dd><dt>Sprint</dt><dd>Hold Shift. Stamina regenerates after resting.</dd><dt>Reload</dt><dd>R. Collect ammo boxes with E.</dd><dt>Field map</dt><dd>M to open or close</dd></dl><p class="wv-touch-help">On touchscreens, drag on the left to move and the right to aim. Tap Equip near a weapon, hold Fire to shoot, and tap Reload to refill the magazine, and tap Crouch to lower your stance.</p>';
		} else if (name === "maps") {
			if (selectedGameMode === "zombies") {
				el(".wv-panel-body").innerHTML =
					'<h3>'+survivalMap.name+'</h3><p>'+survivalMap.brief+'</p><p>'+survivalMap.environment+'</p>';
			} else {
				el(".wv-panel-body").innerHTML =
					'<h3>Surface / four regions</h3><p>City Forest northwest · Harbor northeast · Crystal City southwest · Ark City southeast</p><canvas class="wv-map-preview" aria-label="Surface map preview"></canvas>' +
					(connection?.mode === "practice"
						? '<p><a href="/dev" target="_blank" rel="noopener" class="wv-panel-link">Open map dev · Spectator / Walking</a></p>'
						: "");
			}
		} else if (name === "settings") {
			const body = el(".wv-panel-body");
			body.innerHTML =
				'<label>Look sensitivity <input type="range" min=".3" max="2.5" step=".05"></label><label><input type="checkbox"> Game sound</label><label><input type="checkbox"> Reduce camera motion</label>';
			const [sensitivity, sound, reducedMotion] =
				body.querySelectorAll("input");
			sensitivity.value = settings.sensitivity;
			sound.checked = settings.sound;
			reducedMotion.checked = settings.reducedMotion;
			body.oninput = () => {
				settings.sensitivity = Number(sensitivity.value);
				settings.sound = sound.checked;
				settings.reducedMotion = reducedMotion.checked;
				saveSettings();
			};
		} else fillRoom();
		panel.showModal();
		if (name === "maps" && selectedGameMode !== "zombies" && snapshot)
			createTacticalMap(el(".wv-map-preview"))(snapshot);
	}
	root.addEventListener("click", (event) => {
		const target = event.target.closest?.("button");
		if (!target || target.disabled) return;
		battleAudio.unlock();
		if (target.dataset.gamemodePick) return;
		if (target.dataset.pick) {
			battleAudio.uiClick();
			return openRoster(target.dataset.pick);
		}
		if (target.dataset.unit) {
			battleAudio.uiClick();
			return showDetail(target.dataset.unit);
		}
		const action = target.dataset.act;
		switch (action) {
			case "room":
			case "help":
			case "maps":
			case "settings":
				battleAudio.uiClick();
				return openPanel(action);
			case "roster":
				battleAudio.uiClick();
				return openRoster();
			case "map":
				battleAudio.uiClick();
				return toggleMap();
			case "close-map":
				battleAudio.uiClick();
				return map.close();
			case "close-roster":
				battleAudio.uiClick();
				return roster.close();
			case "close-panel":
				battleAudio.uiClick();
				return panel.close();
			case "equip":
				if (allowed(items.get(viewed))) {
					battleAudio.uiDeploy();
					call("select", viewed);
					roster.close();
				}
				return;
			case "dismiss":
				battleAudio.uiClick();
				return tell("");
			case "retry":
				battleAudio.uiClick();
				tell("");
				return call("retry");
			case "invite":
				battleAudio.uiClick();
				Promise.resolve(actions.invite?.())
					.then((link) => {
						if (link && connection?.mode === "practice" && navigator.clipboard)
							tell("Room link copied.");
					})
					.catch((e) => tell(e.message || "Could not open the invitation."));
				return;
			case "ready":
				battleAudio.uiDeploy();
				if (selectedGameMode === "zombies") {
					window.location.assign("/gamemodes/zombies?map="+survivalMap.id);
					return;
				}
				return call("ready");
			case "drop":
			case "replay":
				battleAudio.uiDeploy();
				return call(action);
			case "pickup":
			case "reload":
			case "crouch":
			case "scope":
				return call(action);
		}
	});
	function toggleMap() {
		if (map.open) {
			map.close();
			return;
		}
		if (!snapshot || !["carrier", "battle"].includes(snapshot.phase)) return;
		actions.map?.(true);

		map.showModal();
		drawMap(snapshot, local());
		combatHud(snapshot, local(), true);
	}
	map.addEventListener("close", () => {
		actions.map?.(false);
		if (snapshot) combatHud(snapshot, local(), false);
	});
	window.addEventListener(
		"keydown",
		(e) => {
			if (
				e.code !== "KeyM" ||
				e.repeat ||
				e.altKey ||
				e.metaKey ||
				e.ctrlKey ||
				!snapshot ||
				!["carrier", "battle"].includes(snapshot.phase)
			)
				return;
			e.preventDefault();
			toggleMap();
		},
		true,
	);
	function update(state) {
		snapshot = state;
		if (!connection || !state) return;
		const me = local();
		const lobby = state.phase === "lobby";
		if (!lobby) call("party", []);
		const host = state.hostId === connection.id;
		if (!lobby && roster.open) roster.close();
		if (!lobby && panel.open) panel.close();
		el(".wv-lobby").hidden = !lobby;
		el(".wv-field-overlay").hidden = lobby;
		el(".wv-result").hidden = state.phase !== "finished";
		if ((lobby || state.phase === "finished") && map.open) map.close();
		combatHud(state, me, map.open);
		if (lobby) {
			activeId = me?.modelId;
			role("selected-name").textContent =
				items.get(activeId)?.name ?? "Select in Locker";
			role("party-count").textContent =
				state.players.filter((p) => !p.bot && p.connected).length +
				" / " +
				MAX_PLAYERS;
			renderParty(state, me);
			role("count").textContent = state.players.filter(
				(p) => !p.bot && p.connected,
			).length;
			syncReadyCard();
			if (panel.open && panel.dataset.panel === "room") fillRoom();
			return;
		}
		const alive =
			state.aliveCount ?? state.players.filter((p) => p.alive).length;
		role("phase").textContent =
			state.phase === "carrier"
				? "Carrier in flight"
				: state.phase === "finished"
					? "Operation complete"
					: !me?.alive
						? "Spectating"
						: "Safe zone closing";
		role("timer").textContent =
			formatClock(state.timeLeft) + "  /  " + alive + " alive";
		updateHealthHud(
			root,
			me?.hp ?? 0,
			me?.alive
				? items.get(me.modelId)?.name || me.name
				: me?.eliminatedBy
					? "Eliminated By " + me.eliminatedBy
					: me?.hp === 0
						? "Eliminated"
						: "Spectating",
		);
		el(".wv-drop").hidden = !(
			state.phase === "carrier" &&
			me?.alive &&
			me.aboard
		);
		if (map.open) drawMap(state, me);
		if (state.phase === "finished") {
			const winner = state.players.find((p) => p.id === state.winnerId);
			role("result-title").textContent =
				winner?.id === connection.id ||
				(state.winningTeam && me?.team === state.winningTeam)
					? "Victory"
					: me?.eliminatedBy
						? "Eliminated By " + me.eliminatedBy
						: "Operation complete";
			role("result-detail").textContent =
				(state.winningTeam
					? state.winningTeam === me?.team
						? "Your squad wins."
						: "The opposing squad wins."
					: winner
						? winner.name + " wins."
						: "No survivors.") +
				" Your eliminations: " +
				(me?.kills || 0) +
				".";
			act("replay").disabled = !host;
			act("replay").textContent = host ? "Return to lobby" : "Waiting for host";
		}
	}
	return {
		canvas,
		previewCanvas,
		partyCanvas: el(".wv-party-models"),
		update,
		setConnection(value) {
			connection = value;
			items = new Map(value.roster.map((v) => [v.id, v]));
			ownership.hidden = value.mode === "practice";
			el(".wv-mode").textContent =
				value.mode === "practice" ? "Practice room" : "Discord Activity";
			activeId = (value.state ?? snapshot)?.players.find(
				(p) => p.id === value.id,
			)?.modelId;
			tell("");
			if (value.state || snapshot) update(value.state || snapshot);
		},
		status(text) {
			tell(text);
		},
		error(text) {
			tell(text, true, true);
		},
	};
}
