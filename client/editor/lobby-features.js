import * as THREE from "three";
export function createLobbyFeatures(scene, camera, canvas) {
	const group = new THREE.Group();
	scene.add(group);
	let applied = null;
	let dynamicKey = "";
	const sounds = new Map();
	const unlock = () => {
		for (const item of sounds.values()) void item.audio.play().catch(() => {});
	};
	window.addEventListener("pointerdown", unlock);
	function clear() {
		for (const child of [...group.children]) {
			child.geometry?.dispose();
			child.material?.map?.dispose();
			child.material?.dispose();
			group.remove(child);
		}
	}
	function update(layout, players = []) {
		for (const child of group.children) {
			const object = child.userData.lobbyFeature;
			if (!object) continue;
			const time = performance.now() / 1000;
			if (object.properties.animation === "float")
				child.position.y = object.y + 2 + Math.sin(time * 2) * 0.2;
			if (object.properties.animation === "pulse")
				child.material.opacity = 0.65 + 0.35 * Math.sin(time * 2);
		}
		for (const item of sounds.values())
			item.audio.volume =
				Math.max(0, Math.min(1, Number(item.object.properties.volume) || 0.5)) /
				(1 +
					camera.position.distanceTo(
						new THREE.Vector3(item.object.x, item.object.y, item.object.z),
					) *
						0.05);
		const nextDynamicKey =
			players.filter((p) => p.modelId).length +
			":" +
			(players.find((p) => p.local)?.name ?? "Commander");
		if (applied === layout && dynamicKey === nextDynamicKey) return;
		applied = layout;
		dynamicKey = nextDynamicKey;
		for (const [id, item] of sounds)
			if (
				!layout.editor?.objects.some(
					(o) => o.id === id && o.properties.source === item.source,
				)
			) {
				item.audio.pause();
				sounds.delete(id);
			}
		clear();
		for (const o of layout.editor?.objects ?? []) {
			if (
				o.type === "prop" ||
				o.type === "group" ||
				layout.editor.layers.some((l) => l.id === o.layer && !l.visible)
			)
				continue;
			if (o.type === "sound") {
				const source = String(o.properties.source ?? "");
				if (
					source.startsWith("/") &&
					!source.startsWith("//") &&
					!sounds.has(o.id)
				) {
					const audio = new Audio(source);
					audio.loop = o.properties.loop !== false;
					audio.volume = 0;
					sounds.set(o.id, { audio, source, object: o });
				}
				continue;
			}
			if (o.type === "light") {
				const light = new THREE.PointLight(
					o.properties.color ?? "#70c7ff",
					Math.min(100, Number(o.properties.intensity) || 3),
					Math.min(100, Number(o.properties.range) || 20),
				);
				light.position.set(o.x, o.y, o.z);
				group.add(light);
				continue;
			}
			const c = document.createElement("canvas");
			c.width = 512;
			c.height = 128;
			const ctx = c.getContext("2d");
			ctx.fillStyle = "#101722dd";
			ctx.fillRect(0, 0, 512, 128);
			ctx.strokeStyle = o.properties.color ?? "#70c7ff";
			ctx.lineWidth = 3;
			ctx.strokeRect(2, 2, 508, 124);
			ctx.fillStyle = o.properties.color ?? "#70c7ff";
			ctx.font = `${Math.max(16, Math.min(64, Number(o.properties.fontSize) || 30))}px ${String(o.properties.font ?? "sans-serif").slice(0, 80)}`;
			const text = String(o.properties.text ?? o.name)
				.replaceAll(
					"{online_players}",
					String(players.filter((p) => p.modelId).length),
				)
				.replaceAll(
					"{player_name}",
					players.find((p) => p.local)?.name ?? "Commander",
				)
				.replaceAll("{rank}", "Commander");
			if (o.properties.outline) {
				ctx.strokeStyle = o.properties.outlineColor ?? "#08101a";
				ctx.lineWidth = 4;
				ctx.strokeText(text.slice(0, 80), 16, 74, 480);
			}
			ctx.fillText(text.slice(0, 80), 16, 74, 480);
			const sprite = new THREE.Sprite(
				new THREE.SpriteMaterial({
					map: new THREE.CanvasTexture(c),
					transparent: true,
				}),
			);
			sprite.position.set(o.x, o.y + 2, o.z);
			sprite.scale.set(o.scale * 5, o.scale * 1.25, 1);
			sprite.userData.lobbyFeature = o;
			group.add(sprite);
		}
	}
	const ray = new THREE.Raycaster();
	const click = (e) => {
		const rect = canvas.getBoundingClientRect();
		ray.setFromCamera(
			new THREE.Vector2(
				((e.clientX - rect.left) / rect.width) * 2 - 1,
				(-(e.clientY - rect.top) / rect.height) * 2 + 1,
			),
			camera,
		);
		const o = ray
			.intersectObjects(group.children)
			.find((h) => h.object.userData.lobbyFeature)?.object
			.userData.lobbyFeature;
		if (!o) return;
		const action =
			o.properties.action ??
			{ portal: "maps", queue: "ready", shop: "roster", npc: "roster" }[o.type];
		if (["maps", "roster", "settings", "ready"].includes(action))
			canvas.closest(".wv")?.querySelector(`[data-act="${action}"]`)?.click();
	};
	canvas.addEventListener("click", click);
	return {
		update,
		dispose() {
			for (const item of sounds.values()) item.audio.pause();
			window.removeEventListener("pointerdown", unlock);
			clear();
			scene.remove(group);
			canvas.removeEventListener("click", click);
		},
	};
}
