import { battleAudio } from "../../client/battle-audio.js";
import { combatHudMarkup, createCombatHud, updateHealthHud } from "../../client/combat-hud.js";
import "../../client/ui.css";
import { findMap, loadMap, mapCatalog } from "./maps.js";
import { createRadar } from "./radar.js";
import { createSurvivalControls } from "./controls.js";
import { boosts, createSurvival, STEP, weaponFor } from "./survival.js";
import { createSurvivalView } from "./view.js";
import "./style.css";

export function openZombies(root) {
	const map = loadMap(new URLSearchParams(location.search).get("map"));
	const { roomAt, rooms, START } = map;
	document.title = "Zombies · " + map.name;
	root.classList.add("wv", "zombies");
	root.innerHTML = `
		<canvas id="field-canvas" aria-label="${map.name}"></canvas>
		<div class="wv-field-overlay" hidden>
			<canvas class="z-radar" width="160" height="160" aria-label="Nearby walls, hostile contacts and your heading"></canvas>
			<div class="wv-match-top">
				<div class="z-left">
					<button class="wv-map-button" data-act="pause" aria-label="Pause game">Pause</button>
					<span data-role="room"></span>
				</div>
				<div class="wv-match-summary">
					<strong data-role="round"></strong>
					<span data-role="remaining"></span>
					<b data-role="points"></b>
				</div>
			</div>
			<div class="z-notice" role="status" hidden></div>
			<div class="z-boosts" aria-label="Active boosts" hidden></div>
			${combatHudMarkup}
			<button class="z-swap" data-act="swap"></button>
		</div>
		<div class="wv-impact-feedback" aria-hidden="true"></div>
		<div class="wv-hitmarker" aria-hidden="true"></div>
		<section class="z-menu" aria-labelledby="z-title">
			<header class="z-menu-brand">
				<img src="/art/nikke.png" alt="Nikke">
				<a href="/">Lobby</a>
			</header>
			<div class="z-menu-panel">
				<p class="z-kicker">${map.name} <span> / </span> ${map.environment}</p>
				<h1 id="z-title">Zombies</h1>
				<p data-role="summary">${map.brief}</p>
				<label class="z-map-select">Survival map <select>${mapCatalog.map((item) => '<option value="' + item.id + '"' + (item.id === map.id ? " selected" : "") + ">" + item.name + "</option>").join("")}</select></label>
				<button class="wv-deploy" data-act="launch">Start survival</button>
				<dl class="z-controls z-keyboard">
					<div><dt>Move</dt><dd>WASD / arrows</dd></div>
					<div><dt>Fire</dt><dd>Left click</dd></div>
					<div><dt>Interact</dt><dd>E · hold to rebuild</dd></div>
					<div><dt>Reload</dt><dd>R</dd></div>
					<div><dt>Switch weapon</dt><dd>Q</dd></div><div><dt>Sprint</dt><dd>Shift</dd></div>
					<div><dt>Pause</dt><dd>Esc</dd></div>
				</dl>
				<p class="z-touch">Drag left to move and right to aim. Hold Repair at a breach.</p>
			</div>
		</section>`;
	const find = (selector) => root.querySelector(selector);
	const role = (name) => find('[data-role="' + name + '"]');
	const action = (name) => find('[data-act="' + name + '"]');
	const menu = find(".z-menu"),
		overlay = find(".wv-field-overlay");
	const canvas = find("#field-canvas"),
		launch = action("launch"),
		title = find("#z-title");
	const drawRadar = createRadar(find(".z-radar"), map);
	find(".z-map-select select").onchange = (event) => {
		location.assign("?map=" + encodeURIComponent(findMap(event.target.value).id));
	};
	const notice = find(".z-notice"),
		activeBoosts = find(".z-boosts");
	const damage = find(".wv-impact-feedback"),
		hitmarker = find(".wv-hitmarker");
	let screen = "intro",
		game,
		view,
		controls;
	let noticeUntil = 0,
		damageAnimation,
		hitAnimation,
		wasReloading = false;
	let lastFrame = performance.now(),
		accumulated = 0,
		hudTime = 0;
	const number = new Intl.NumberFormat("en-US");
	const isPlaying = () => screen === "playing";
	const hud = createCombatHud(
		root,
		{
			sprint: (value) => controls?.sprint(value),
			fire: (value) => controls?.fire(value),
		},
		{
			weaponFor,
			deployedIn: (state) => state.phase !== "finished",
			interaction: () => game.offer(),
		},
	);

	function notify(message) {
		notice.textContent = message;
		notice.hidden = false;
		noticeUntil = performance.now() + 2600;
	}
	function pulse(node, animation, duration) {
		animation?.cancel();
		return node.animate([{ opacity: 1 }, { opacity: 0 }], { duration });
	}
	function showScreen(next) {
		screen = next;
		find(".z-map-select").hidden = next === "paused";
		overlay.hidden = next !== "playing";
		menu.hidden = next === "playing";
		root.classList.toggle("z-playing", next === "playing");
		if (next === "playing") return;
		controls?.release();
		if (next === "paused") {
			title.textContent = "Paused";
			role("summary").textContent =
				"Round " +
				game.state.round +
				" · " +
				number.format(game.state.player.points) +
				" points";
			launch.textContent = "Resume";
		} else if (next === "finished") {
			title.textContent = "Relay lost";
			const { completed, player } = game.state;
			role("summary").textContent =
				completed +
				(completed === 1 ? " round cleared" : " rounds cleared") +
				" · " +
				player.kills +
				" corrupted Nikkes eliminated";
			launch.textContent = "Restart survival";
		}
		launch.focus();
	}

	const emit = (event, data) => {
		switch (event) {
			case "notice":
				notify(data);
				break;
			case "round":
				notify("Round " + data);
				battleAudio.round();
				break;
			case "shot":
				view.fire(data);
				if (data.hit) {
					battleAudio.hit(data.killed);
					hitmarker.classList.toggle("is-kill", data.killed);
					hitAnimation = pulse(hitmarker, hitAnimation, data.killed ? 280 : 150);
				}
				break;
			case "hurt":
				view.hurt();
				battleAudio.hurt();
				damageAnimation = pulse(damage, damageAnimation, 450);
				break;
			case "break":
				battleAudio.barricade();
				break;
			case "repair":
				battleAudio.barricade(true);
				break;
			case "boost":
				battleAudio.boost();
				break;
			case "open":
				battleAudio.door();
				break;
			case "swap":
				view.equip();
				battleAudio.equip();
				break;
			case "equip":
				view.equip();
				if (data?.name?.endsWith(" Mk II")) battleAudio.upgrade();
				else battleAudio.equip();
				break;
			case "defeat":
				battleAudio.defeat();
				showScreen("finished");
				break;
		}
	};
	try {
		view = createSurvivalView(canvas, notify, map);
	} catch (error) {
		role("summary").textContent = "The bunker renderer could not start. " + error.message;
		launch.disabled = true;
		return;
	}
	game = createSurvival({ emit, map });
	controls = createSurvivalControls(canvas, action("pickup"), {
		isPlaying,
		canScope: () => weaponFor(game.state.player).weaponClass === "SR",
		onSwap: () => game.swap(),
		onPause: () => showScreen("paused"),
		onLook: view.look,
		unlock: battleAudio.unlock,
	});
	controls.reset(START.yaw);

	launch.addEventListener("click", () => {
		battleAudio.unlock();
		battleAudio.uiDeploy();
		if (screen !== "paused") {
			game = createSurvival({ emit, map });
			view.reset();
			controls.reset(START.yaw);
			notice.hidden = true;
			wasReloading = false;
		}
		accumulated = 0;
		const now = performance.now();
		updateHud(now);
		hudTime = now + 66;
		showScreen("playing");
		controls.capture();
	});
	action("pause").addEventListener("click", () => {
		battleAudio.uiClick();
		showScreen("paused");
	});
	action("swap").onclick = () => {
		if (isPlaying()) game.swap();
	};
	action("reload").addEventListener("click", controls.reload);
	action("scope").addEventListener("click", controls.scope);
	action("crouch").addEventListener("click", controls.crouch);
	window.addEventListener("resize", view.resize);

	function updateHud(now) {
		const state = game.state;
		const player = state.player;
		drawRadar(state);
		action("swap").disabled = !player.holstered;
		action("swap").textContent = player.holstered
			? "Q  /  " + weaponFor(player.holstered).name
			: "Second slot empty";
		action("swap").setAttribute(
			"aria-label",
			player.holstered
				? "Switch to " + weaponFor(player.holstered).name
				: "Second weapon slot empty",
		);
		const reloading = player.reloadLeft > 0;
		if (reloading !== wasReloading) {
			battleAudio.reload(!reloading);
			wasReloading = reloading;
		}
		const room = rooms.find((item) => item.id === roomAt(player.x, player.z, player.y));
		hud(state, { ...player }, false);
		updateHealthHud(root, Math.ceil(player.hp), "Survivor");
		role("room").textContent = room?.name ?? "";
		role("points").textContent = number.format(player.points) + " pts";
		role("round").textContent = "Round " + (state.completed + 1);
		role("remaining").textContent =
			state.phase === "break"
				? "Starts in " + Math.max(1, Math.ceil(state.nextWave)) + "s"
				: state.pending + state.enemies.length + " remaining";
		activeBoosts.textContent = Object.entries(state.buffs)
			.map(([id, left]) => boosts[id].name + " " + Math.ceil(left) + "s")
			.join("   ·   ");
		activeBoosts.hidden = !activeBoosts.textContent;
		if (now > noticeUntil) notice.hidden = true;
		root.classList.toggle("wv-scoped", player.scoped);
	}

	function frame(now) {
		const dt = Math.min(0.05, (now - lastFrame) / 1000);
		lastFrame = now;
		if (isPlaying()) {
			accumulated += dt;
			while (accumulated >= STEP && isPlaying()) {
				game.tick(controls.sample());
				accumulated -= STEP;
			}
			if (now >= hudTime && isPlaying()) {
				updateHud(now);
				hudTime = now + 66;
			}
		}
		view.draw(game.state, controls.look(), isPlaying() ? dt : 0);
		requestAnimationFrame(frame);
	}
	requestAnimationFrame(frame);
}
